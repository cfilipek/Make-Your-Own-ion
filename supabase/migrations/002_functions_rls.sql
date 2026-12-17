-- Make-Your-Own-ion: helper functions, RPCs and Row Level Security
begin;

-- ---------- Authorization helpers ----------
create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher');
$$;

create or replace function public.teaches_user(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    join public.classes c on c.id = p.class_id
    where p.id = p_user and c.teacher_id = auth.uid()
  );
$$;

create or replace function public.can_manage_game(p_game uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.games g
    where g.id = p_game
      and (g.owner_id = auth.uid() or (g.owner_id is not null and public.teaches_user(g.owner_id)))
  );
$$;

-- ---------- Game limit (3 per student) ----------
create or replace function public.enforce_game_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.owner_id is not null then
    perform 1 from public.profiles where id = new.owner_id for update;
    if (select role from public.profiles where id = new.owner_id) = 'student'
       and (select count(*) from public.games where owner_id = new.owner_id) >= 3 then
      raise exception 'GAME_LIMIT' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger games_enforce_limit
  before insert on public.games
  for each row execute function public.enforce_game_limit();

-- ---------- Snapshot builder (internal) ----------
create or replace function public.build_game_snapshot(p_game_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'concept', d.concept,
    'design', d.design,
    'prompts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'question', p.question,
        'category', p.category,
        'hint', p.hint,
        'answers', coalesce((
          select jsonb_agg(jsonb_build_object(
            'answer', a.answer,
            'normalized', a.normalized,
            'rarity', a.rarity,
            'aliases', coalesce((
              select jsonb_agg(al.normalized) from public.answer_aliases al where al.answer_id = a.id
            ), '[]'::jsonb)
          ) order by a.position)
          from public.accepted_answers a where a.prompt_id = p.id
        ), '[]'::jsonb)
      ) order by p.position)
      from public.prompts p where p.game_id = d.game_id
    ), '[]'::jsonb)
  )
  from public.game_drafts d where d.game_id = p_game_id;
$$;

-- ---------- Student RPCs (run as definer, verify auth.uid()) ----------
create or replace function public.create_game()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  insert into public.games (owner_id) values (v_uid) returning id into v_id;
  insert into public.game_drafts (game_id) values (v_id);
  return v_id;
end;
$$;

create or replace function public.duplicate_game(p_game_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_new uuid;
  v_new_prompt uuid;
  v_new_answer uuid;
  r_prompt record;
  r_answer record;
  v_draft public.game_drafts%rowtype;
begin
  if not exists (select 1 from public.games where id = p_game_id and owner_id = v_uid) then
    raise exception 'FORBIDDEN';
  end if;
  select * into v_draft from public.game_drafts where game_id = p_game_id;

  insert into public.games (owner_id, title)
  select v_uid, left('Copy of ' || title, 60) from public.games where id = p_game_id
  returning id into v_new;

  insert into public.game_drafts (game_id, concept, design, design_confirmed)
  values (
    v_new,
    jsonb_set(coalesce(v_draft.concept, '{}'::jsonb), '{title}',
      to_jsonb(left('Copy of ' || coalesce(v_draft.concept->>'title', 'Untitled'), 60))),
    coalesce(v_draft.design, '{}'::jsonb),
    coalesce(v_draft.design_confirmed, false)
  );

  for r_prompt in select * from public.prompts where game_id = p_game_id order by position loop
    insert into public.prompts (game_id, position, question, category, hint)
    values (v_new, r_prompt.position, r_prompt.question, r_prompt.category, r_prompt.hint)
    returning id into v_new_prompt;
    for r_answer in select * from public.accepted_answers where prompt_id = r_prompt.id order by position loop
      insert into public.accepted_answers (prompt_id, position, answer, normalized, rarity)
      values (v_new_prompt, r_answer.position, r_answer.answer, r_answer.normalized, r_answer.rarity)
      returning id into v_new_answer;
      insert into public.answer_aliases (answer_id, alias, normalized)
      select v_new_answer, alias, normalized from public.answer_aliases where answer_id = r_answer.id;
    end loop;
  end loop;
  return v_new;
end;
$$;

create or replace function public.save_game_draft(
  p_game_id uuid, p_concept jsonb, p_design jsonb, p_design_confirmed boolean
)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  v_now timestamptz := now();
begin
  if not exists (
    select 1 from public.games where id = p_game_id and owner_id = auth.uid() and not is_demo
  ) then
    raise exception 'FORBIDDEN';
  end if;
  update public.game_drafts
     set concept = p_concept, design = p_design, design_confirmed = p_design_confirmed, updated_at = v_now
   where game_id = p_game_id;
  update public.games
     set title = left(coalesce(nullif(btrim(p_concept->>'title'), ''), 'Untitled -ion'), 60),
         updated_at = v_now
   where id = p_game_id;
  return v_now;
end;
$$;

create or replace function public.save_game_prompts(p_game_id uuid, p_prompts jsonb)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  v_prompt jsonb;
  v_answer jsonb;
  v_pid uuid;
  v_aid uuid;
  v_pos int := 0;
  v_apos int;
  v_now timestamptz := now();
begin
  if not exists (
    select 1 from public.games where id = p_game_id and owner_id = auth.uid() and not is_demo
  ) then
    raise exception 'FORBIDDEN';
  end if;
  if jsonb_typeof(p_prompts) <> 'array' or jsonb_array_length(p_prompts) > 7 then
    raise exception 'INVALID_PROMPTS';
  end if;

  delete from public.prompts where game_id = p_game_id;

  for v_prompt in select value from jsonb_array_elements(p_prompts) loop
    insert into public.prompts (game_id, position, question, category, hint)
    values (
      p_game_id, v_pos,
      coalesce(v_prompt->>'question', ''),
      nullif(v_prompt->>'category', ''),
      nullif(v_prompt->>'hint', '')
    )
    returning id into v_pid;

    v_apos := 0;
    for v_answer in select value from jsonb_array_elements(coalesce(v_prompt->'answers', '[]'::jsonb)) loop
      insert into public.accepted_answers (prompt_id, position, answer, normalized, rarity)
      values (v_pid, v_apos, v_answer->>'answer', v_answer->>'normalized', v_answer->>'rarity')
      returning id into v_aid;
      insert into public.answer_aliases (answer_id, alias, normalized)
      select v_aid, a->>'alias', a->>'normalized'
      from jsonb_array_elements(coalesce(v_answer->'aliases', '[]'::jsonb)) a;
      v_apos := v_apos + 1;
    end loop;
    v_pos := v_pos + 1;
  end loop;

  update public.games set updated_at = v_now where id = p_game_id;
  update public.game_drafts set updated_at = v_now where game_id = p_game_id;
  return v_now;
end;
$$;

-- Transactional publish: validates the draft, snapshots it into game_versions,
-- and points the live game at the new version in one statement.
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
  k text;
begin
  select * into v_game from public.games
   where id = p_game_id and owner_id = v_uid and not is_demo for update;
  if not found then raise exception 'FORBIDDEN'; end if;
  if v_game.hidden then raise exception 'GAME_HIDDEN_BY_TEACHER'; end if;

  select * into v_draft from public.game_drafts where game_id = p_game_id;
  foreach k in array array['title', 'tagline', 'topic', 'audience', 'description', 'changes', 'appeal'] loop
    if coalesce(btrim(v_draft.concept->>k), '') = '' then raise exception 'CONCEPT_INCOMPLETE'; end if;
  end loop;
  if not v_draft.design_confirmed then raise exception 'DESIGN_INCOMPLETE'; end if;
  if (select count(*) from public.prompts where game_id = p_game_id and btrim(question) <> '') <> 7 then
    raise exception 'PROMPTS_INCOMPLETE';
  end if;
  if exists (
    select 1 from public.prompts p where p.game_id = p_game_id
      and (select count(distinct a.normalized) from public.accepted_answers a where a.prompt_id = p.id) < 5
  ) then
    raise exception 'ANSWERS_INCOMPLETE';
  end if;
  if not exists (
    select 1 from public.playtests where game_id = p_game_id and user_id = v_uid
  ) then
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

-- ---------- Server-only helpers ----------
create or replace function public.check_rate_limit(p_key text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
begin
  insert into public.rate_limits as r (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update set
    count = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.count + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning count into v_count;
  return v_count <= p_max;
end;
$$;

create or replace function public.increment_play_count(p_game_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.games set play_count = play_count + 1 where id = p_game_id;
$$;

-- ---------- Function privileges ----------
revoke execute on function public.build_game_snapshot(uuid) from public, anon, authenticated;
revoke execute on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
revoke execute on function public.increment_play_count(uuid) from public, anon, authenticated;
revoke execute on function public.enforce_game_limit() from public, anon, authenticated;
grant execute on function public.build_game_snapshot(uuid) to service_role;
grant execute on function public.check_rate_limit(text, int, int) to service_role;
grant execute on function public.increment_play_count(uuid) to service_role;

revoke execute on function public.create_game() from public, anon;
revoke execute on function public.duplicate_game(uuid) from public, anon;
revoke execute on function public.save_game_draft(uuid, jsonb, jsonb, boolean) from public, anon;
revoke execute on function public.save_game_prompts(uuid, jsonb) from public, anon;
revoke execute on function public.publish_game(uuid, jsonb) from public, anon;
grant execute on function public.create_game() to authenticated, service_role;
grant execute on function public.duplicate_game(uuid) to authenticated, service_role;
grant execute on function public.save_game_draft(uuid, jsonb, jsonb, boolean) to authenticated, service_role;
grant execute on function public.save_game_prompts(uuid, jsonb) to authenticated, service_role;
grant execute on function public.publish_game(uuid, jsonb) to authenticated, service_role;

-- ---------- Table grants + RLS policies ----------
-- Students read their own data through RLS. All writes go through the RPCs
-- above or through server code that verifies the session first.
grant select on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.teaches_user(id));

grant select on public.classes to authenticated;
create policy classes_select on public.classes for select to authenticated
  using (teacher_id = auth.uid());

grant select on public.class_memberships to authenticated;
create policy class_memberships_select on public.class_memberships for select to authenticated
  using (user_id = auth.uid() or public.teaches_user(user_id));

grant select, delete on public.games to authenticated;
create policy games_select on public.games for select to authenticated
  using (
    owner_id = auth.uid()
    or (status = 'published' and not hidden)
    or (owner_id is not null and public.teaches_user(owner_id))
  );
create policy games_delete_own_draft on public.games for delete to authenticated
  using (owner_id = auth.uid() and status <> 'published');

grant select on public.game_drafts to authenticated;
create policy game_drafts_select on public.game_drafts for select to authenticated
  using (public.can_manage_game(game_id));

grant select on public.prompts to authenticated;
create policy prompts_select on public.prompts for select to authenticated
  using (public.can_manage_game(game_id));

grant select on public.accepted_answers to authenticated;
create policy accepted_answers_select on public.accepted_answers for select to authenticated
  using (exists (
    select 1 from public.prompts p where p.id = accepted_answers.prompt_id and public.can_manage_game(p.game_id)
  ));

grant select on public.answer_aliases to authenticated;
create policy answer_aliases_select on public.answer_aliases for select to authenticated
  using (exists (
    select 1 from public.accepted_answers a
    join public.prompts p on p.id = a.prompt_id
    where a.id = answer_aliases.answer_id and public.can_manage_game(p.game_id)
  ));

grant select on public.playtests to authenticated;
create policy playtests_select on public.playtests for select to authenticated
  using (user_id = auth.uid() or public.teaches_user(user_id));

grant select on public.feedback to authenticated;
create policy feedback_select on public.feedback for select to authenticated
  using (
    reviewer_id = auth.uid()
    or (not hidden and exists (select 1 from public.games g where g.id = feedback.game_id and g.owner_id = auth.uid()))
    or exists (
      select 1 from public.games g
      where g.id = feedback.game_id and g.owner_id is not null and public.teaches_user(g.owner_id)
    )
  );

-- game_versions, play_sessions, round_results, auth_identities and rate_limits
-- have RLS enabled with no client policies: they hold answer banks, scoring
-- state or credentials and are only reachable from server code.

commit;
