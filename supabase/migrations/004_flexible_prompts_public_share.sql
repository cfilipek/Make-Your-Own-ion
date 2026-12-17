-- Shorter concept step, 3-7 prompts per game, and opt-in public sharing with Maker staff.
begin;

alter table public.games
  add column share_consent boolean not null default false,
  add column public_token text unique,
  add column public_shared_at timestamptz;

alter table public.play_sessions alter column player_id drop not null;
alter table public.play_sessions drop constraint play_sessions_mode_check;
alter table public.play_sessions
  add constraint play_sessions_mode_check check (mode in ('published', 'playtest', 'preview', 'public'));
alter table public.play_sessions
  add constraint play_sessions_player_required check (player_id is not null or mode = 'public');

-- Students give (or withdraw) consent. Withdrawing consent revokes any public link immediately.
create or replace function public.set_share_consent(p_game_id uuid, p_consent boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.games
     set share_consent = p_consent,
         public_token = case when p_consent then public_token else null end,
         public_shared_at = case when p_consent then public_shared_at else null end
   where id = p_game_id and owner_id = auth.uid() and not is_demo;
  if not found then raise exception 'FORBIDDEN'; end if;
end;
$$;
revoke execute on function public.set_share_consent(uuid, boolean) from public, anon;
grant execute on function public.set_share_consent(uuid, boolean) to authenticated, service_role;

create or replace function public.publish_game(p_game_id uuid, p_checklist jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_game public.games%rowtype;
  v_draft public.game_drafts%rowtype;
  v_snapshot jsonb;
  v_version int;
  v_vid uuid;
  v_slug text;
  v_creator text;
  v_band text;
  v_prompt_count int;
  k text;
begin
  select * into v_game from public.games
   where id = p_game_id and owner_id = v_uid and not is_demo for update;
  if not found then raise exception 'FORBIDDEN'; end if;
  if v_game.hidden then raise exception 'GAME_HIDDEN_BY_TEACHER'; end if;

  select * into v_draft from public.game_drafts where game_id = p_game_id;
  foreach k in array array['title', 'tagline', 'topic', 'audience', 'description'] loop
    if coalesce(btrim(v_draft.concept->>k), '') = '' then raise exception 'CONCEPT_INCOMPLETE'; end if;
  end loop;
  if not v_draft.design_confirmed then raise exception 'DESIGN_INCOMPLETE'; end if;

  select count(*) into v_prompt_count from public.prompts where game_id = p_game_id;
  if v_prompt_count < 3 or v_prompt_count > 7
     or exists (select 1 from public.prompts where game_id = p_game_id and btrim(question) = '') then
    raise exception 'PROMPTS_INCOMPLETE';
  end if;
  if exists (
    select 1 from public.prompts p where p.game_id = p_game_id
      and (select count(distinct a.normalized) from public.accepted_answers a where a.prompt_id = p.id) < 5
  ) then
    raise exception 'ANSWERS_INCOMPLETE';
  end if;
  if not exists (select 1 from public.playtests where game_id = p_game_id and user_id = v_uid) then
    raise exception 'PLAYTEST_REQUIRED';
  end if;
  if jsonb_typeof(p_checklist) <> 'array' or jsonb_array_length(p_checklist) < 5
     or exists (select 1 from jsonb_array_elements(p_checklist) e where e <> 'true'::jsonb) then
    raise exception 'CHECKLIST_INCOMPLETE';
  end if;

  v_snapshot := public.build_game_snapshot(p_game_id);
  select coalesce(max(version), 0) + 1 into v_version from public.game_versions where game_id = p_game_id;
  insert into public.game_versions (game_id, version, snapshot, published_by)
  values (p_game_id, v_version, v_snapshot, v_uid) returning id into v_vid;

  select p.display_name, c.band into v_creator, v_band
    from public.profiles p left join public.classes c on c.id = p.class_id
   where p.id = v_uid;

  v_slug := coalesce(
    v_game.slug,
    coalesce(nullif(btrim(lower(left(regexp_replace(v_draft.concept->>'title', '[^a-zA-Z0-9]+', '-', 'g'), 30)), '-'), ''), 'ion')
      || '-' || substr(md5(gen_random_uuid()::text), 1, 6)
  );

  update public.games set
    status = 'published',
    published_version_id = v_vid,
    slug = v_slug,
    title = left(v_draft.concept->>'title', 60),
    tagline = left(v_draft.concept->>'tagline', 120),
    theme = v_draft.design->>'preset',
    icon = left(v_draft.design->>'icon', 8),
    creator_name = v_creator,
    band = v_band,
    published_at = coalesce(published_at, now()),
    updated_at = now()
  where id = p_game_id;

  return v_slug;
end;
$$;

commit;
