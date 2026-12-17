-- Make-Your-Own-ion: core schema
begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  role text not null default 'student' check (role in ('student', 'teacher')),
  class_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  band text not null check (band in ('C', 'E', 'F')),
  join_code text not null unique check (join_code ~ '^[A-Z0-9]{6,10}$'),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index classes_teacher_idx on public.classes(teacher_id);

alter table public.profiles
  add constraint profiles_class_fk foreign key (class_id) references public.classes(id) on delete set null;
create index profiles_class_idx on public.profiles(class_id);

create table public.class_memberships (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (class_id, user_id)
);
create index class_memberships_user_idx on public.class_memberships(user_id);

-- Private username -> internal auth identifier mapping. Never exposed to clients.
create table public.auth_identities (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  auth_email text not null unique,
  created_at timestamptz not null default now()
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  is_demo boolean not null default false,
  title text not null default 'Untitled -ion' check (char_length(title) <= 60),
  status text not null default 'draft' check (status in ('draft', 'published', 'unpublished')),
  slug text unique,
  published_version_id uuid,
  hidden boolean not null default false,
  featured boolean not null default false,
  play_count integer not null default 0,
  creator_name text,
  band text check (band in ('C', 'E', 'F')),
  theme text,
  tagline text,
  icon text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint games_owner_or_demo check (owner_id is not null or is_demo)
);
create index games_owner_idx on public.games(owner_id);
create index games_arcade_idx on public.games(status, hidden, published_at desc);
create index games_band_idx on public.games(band);
create index games_theme_idx on public.games(theme);
create index games_featured_idx on public.games(featured) where featured;
create index games_title_lower_idx on public.games(lower(title));

create table public.game_drafts (
  game_id uuid primary key references public.games(id) on delete cascade,
  concept jsonb not null default '{}'::jsonb,
  design jsonb not null default '{}'::jsonb,
  design_confirmed boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint drafts_concept_size check (pg_column_size(concept) < 20000),
  constraint drafts_design_size check (pg_column_size(design) < 20000)
);

create table public.prompts (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  position smallint not null check (position between 0 and 6),
  question text not null default '' check (char_length(question) <= 200),
  category text check (char_length(category) <= 40),
  hint text check (char_length(hint) <= 120),
  created_at timestamptz not null default now(),
  unique (game_id, position)
);

create table public.accepted_answers (
  id uuid primary key default gen_random_uuid(),
  prompt_id uuid not null references public.prompts(id) on delete cascade,
  position smallint not null default 0,
  answer text not null check (char_length(answer) between 1 and 60),
  normalized text not null check (char_length(normalized) between 1 and 60),
  rarity text not null check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary')),
  unique (prompt_id, normalized)
);
create index accepted_answers_prompt_idx on public.accepted_answers(prompt_id);

create table public.answer_aliases (
  id uuid primary key default gen_random_uuid(),
  answer_id uuid not null references public.accepted_answers(id) on delete cascade,
  alias text not null check (char_length(alias) between 1 and 60),
  normalized text not null check (char_length(normalized) between 1 and 60)
);
create index answer_aliases_answer_idx on public.answer_aliases(answer_id);

create table public.game_versions (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  version integer not null,
  snapshot jsonb not null,
  published_by uuid references public.profiles(id) on delete set null,
  published_at timestamptz not null default now(),
  unique (game_id, version)
);

alter table public.games
  add constraint games_published_version_fk foreign key (published_version_id)
  references public.game_versions(id) on delete set null;

create table public.play_sessions (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  version_id uuid references public.game_versions(id) on delete set null,
  player_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null check (mode in ('published', 'playtest', 'preview')),
  timed boolean not null default true,
  snapshot jsonb not null,
  status text not null default 'active' check (status in ('active', 'completed', 'abandoned')),
  current_round smallint not null default 0,
  round_started_at timestamptz,
  round_attempts smallint not null default 0,
  score integer not null default 0,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index play_sessions_player_idx on public.play_sessions(player_id, created_at desc);
create index play_sessions_game_idx on public.play_sessions(game_id, status);

create table public.round_results (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.play_sessions(id) on delete cascade,
  round_index smallint not null check (round_index between 0 and 6),
  submitted_answer text,
  matched_answer text,
  rarity text,
  points integer not null default 0,
  outcome text not null check (outcome in ('correct', 'timeout', 'skipped')),
  attempts smallint not null default 0,
  elapsed_ms integer,
  created_at timestamptz not null default now(),
  unique (session_id, round_index)
);

create table public.playtests (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid references public.play_sessions(id) on delete set null,
  checklist jsonb not null default '[]'::jsonb,
  completed_at timestamptz not null default now(),
  unique (game_id, user_id)
);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  worked_well text not null check (char_length(worked_well) between 1 and 500),
  suggestion text not null check (char_length(suggestion) between 1 and 500),
  theme_match smallint not null check (theme_match between 1 and 5),
  play_again text not null check (play_again in ('yes', 'maybe', 'no')),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (game_id, reviewer_id)
);
create index feedback_game_idx on public.feedback(game_id);

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 0
);

-- Enable RLS on every table before granting anything.
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_memberships enable row level security;
alter table public.auth_identities enable row level security;
alter table public.games enable row level security;
alter table public.game_drafts enable row level security;
alter table public.prompts enable row level security;
alter table public.accepted_answers enable row level security;
alter table public.answer_aliases enable row level security;
alter table public.game_versions enable row level security;
alter table public.play_sessions enable row level security;
alter table public.round_results enable row level security;
alter table public.playtests enable row level security;
alter table public.feedback enable row level security;
alter table public.rate_limits enable row level security;

revoke all on
  public.profiles, public.classes, public.class_memberships, public.auth_identities,
  public.games, public.game_drafts, public.prompts, public.accepted_answers,
  public.answer_aliases, public.game_versions, public.play_sessions,
  public.round_results, public.playtests, public.feedback, public.rate_limits
from anon, authenticated;

grant all on
  public.profiles, public.classes, public.class_memberships, public.auth_identities,
  public.games, public.game_drafts, public.prompts, public.accepted_answers,
  public.answer_aliases, public.game_versions, public.play_sessions,
  public.round_results, public.playtests, public.feedback, public.rate_limits
to service_role;

commit;
