-- VP2_M2L3_2 "Additional task. Artist": server-side grading.
-- Only creates NEW functions. Does not alter or drop any existing object,
-- policy, table or row. `create function` (no "or replace") fails instead of
-- overwriting if a function with the same signature already exists.
--
-- Layout (Supabase-recommended to avoid lint 0029):
--   public.check_vp2_artist_answer      SECURITY INVOKER, the only RPC the client calls
--   app_private.vp2_artist_grade        SECURITY DEFINER, reads answer keys, writes progress
--   app_private.vp2_artist_flatten      pure: block tree -> flat command list
--   app_private.vp2_artist_num          pure: safe number parsing
--   app_private.vp2_artist_covered      pure: segment coverage check
--   app_private.vp2_artist_is_correct   pure: program vs answer key -> boolean

-- 1. Safe number parsing -----------------------------------------------------
create function app_private.vp2_artist_num(p_value jsonb, p_default numeric)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is null or jsonb_typeof(p_value) = 'null' then
    return p_default;
  end if;
  if jsonb_typeof(p_value) = 'number' then
    return (p_value #>> '{}')::numeric;
  end if;
  if jsonb_typeof(p_value) = 'string' and (p_value #>> '{}') ~ '^\s*-?[0-9]+(\.[0-9]+)?\s*$' then
    return trim(p_value #>> '{}')::numeric;
  end if;
  raise exception 'Invalid number' using errcode = '22023';
end;
$$;

-- 2. Block tree -> flat list of {"t":"move","d":±dist} / {"t":"turn","a":±deg}
--    Mirrors artistCommands() in the client: repeat / artist_move / artist_turn,
--    other block types ignored. Budget caps the total number of commands.
create function app_private.vp2_artist_flatten(p_list jsonb, p_depth integer, p_budget integer)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_out jsonb := '[]'::jsonb;
  v_block jsonb;
  v_child jsonb;
  v_times numeric;
  v_value numeric;
  v_dir text;
  i integer;
begin
  if p_depth > 20 then
    raise exception 'Too many nested repeats' using errcode = '22023';
  end if;
  if jsonb_typeof(p_list) is distinct from 'array' then
    return v_out;
  end if;

  for v_block in select e.value from jsonb_array_elements(p_list) as e(value) loop
    case v_block->>'type'
      when 'repeat' then
        v_times := app_private.vp2_artist_num(v_block->'params'->'times', 4);
        if v_times <> trunc(v_times) or v_times < 1 or v_times > 100 then
          raise exception 'Invalid repeat count' using errcode = '22023';
        end if;
        v_child := app_private.vp2_artist_flatten(v_block->'children', p_depth + 1, p_budget);
        for i in 1..v_times::integer loop
          v_out := v_out || v_child;
          if jsonb_array_length(v_out) > p_budget then
            raise exception 'Too many commands' using errcode = '22023';
          end if;
        end loop;
      when 'artist_move' then
        v_value := app_private.vp2_artist_num(v_block->'params'->'distance', 100);
        v_dir := coalesce(v_block->'params'->>'direction', 'forward');
        if abs(v_value) > 1000 then
          raise exception 'Invalid distance' using errcode = '22023';
        end if;
        v_out := v_out || jsonb_build_array(jsonb_build_object(
          't', 'move',
          'd', case when v_dir in ('backward', 'back') then -v_value else v_value end));
      when 'artist_turn' then
        v_value := app_private.vp2_artist_num(v_block->'params'->'angle', 90);
        v_dir := coalesce(v_block->'params'->>'direction', 'right');
        if abs(v_value) > 3600 then
          raise exception 'Invalid angle' using errcode = '22023';
        end if;
        v_out := v_out || jsonb_build_array(jsonb_build_object(
          't', 'turn',
          'a', case when v_dir = 'left' then -v_value else v_value end));
      else
        null; -- unknown block types are ignored, like the client
    end case;
    if jsonb_array_length(v_out) > p_budget then
      raise exception 'Too many commands' using errcode = '22023';
    end if;
  end loop;
  return v_out;
end;
$$;

-- 3. Every sampled point of every segment in p_a lies within p_tol of some
--    segment in p_b. Segments are packed 4 floats each: x1,y1,x2,y2.
create function app_private.vp2_artist_covered(p_a float8[], p_b float8[], p_tol float8, p_step float8)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  na integer := coalesce(array_length(p_a, 1), 0) / 4;
  nb integer := coalesce(array_length(p_b, 1), 0) / 4;
  i integer; j integer; k integer; n integer;
  px float8; py float8; qx float8; qy float8;
  sx float8; sy float8;
  ax float8; ay float8; dx float8; dy float8; l2 float8; t float8; ex float8; ey float8;
  found boolean;
begin
  for i in 0..na - 1 loop
    px := p_a[i * 4 + 1]; py := p_a[i * 4 + 2]; qx := p_a[i * 4 + 3]; qy := p_a[i * 4 + 4];
    n := greatest(1, ceil(sqrt((qx - px) * (qx - px) + (qy - py) * (qy - py)) / p_step)::integer);
    for k in 0..n loop
      sx := px + (qx - px) * k::float8 / n;
      sy := py + (qy - py) * k::float8 / n;
      found := false;
      for j in 0..nb - 1 loop
        ax := p_b[j * 4 + 1]; ay := p_b[j * 4 + 2];
        dx := p_b[j * 4 + 3] - ax; dy := p_b[j * 4 + 4] - ay;
        l2 := dx * dx + dy * dy;
        t := case when l2 > 0
                  then greatest(0, least(1, ((sx - ax) * dx + (sy - ay) * dy) / l2))
                  else 0 end;
        ex := sx - ax - t * dx; ey := sy - ay - t * dy;
        if ex * ex + ey * ey < p_tol * p_tol then
          found := true;
          exit;
        end if;
      end loop;
      if not found then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end;
$$;

-- 4. Program (block list incl. start_hat) vs answer key -> correct?
--    answer_key:     {"start":{"x","y","heading"}, "target":[[[x,y],...], ...]}
--    grading_config: {"tolerance","sampleStep","minSegmentLength","maxCommands","maxDrawLength"}
--    Raises 22023 for an invalid program (caller treats it as incorrect).
create function app_private.vp2_artist_is_correct(p_answer_key jsonb, p_config jsonb, p_blocks jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_tol float8 := coalesce((p_config->>'tolerance')::float8, 2);
  v_step float8 := coalesce((p_config->>'sampleStep')::float8, 2);
  v_min float8 := coalesce((p_config->>'minSegmentLength')::float8, 0.01);
  v_max_cmd integer := coalesce((p_config->>'maxCommands')::integer, 5000);
  v_max_len float8 := coalesce((p_config->>'maxDrawLength')::float8, 20000);
  v_start_ord bigint;
  v_program jsonb;
  v_cmd jsonb;
  x float8; y float8; h float8; nx float8; ny float8; d float8;
  v_total float8 := 0;
  v_drawn float8[] := '{}';
  v_target float8[] := '{}';
  v_path jsonb;
  j integer;
begin
  if jsonb_typeof(p_blocks) is distinct from 'array' then
    raise exception 'Invalid program' using errcode = '22023';
  end if;

  -- only blocks after "When Start clicked" run (same as the client)
  select min(e.ord) into v_start_ord
  from jsonb_array_elements(p_blocks) with ordinality as e(value, ord)
  where e.value->>'type' = 'start_hat';

  select coalesce(jsonb_agg(e.value order by e.ord), '[]'::jsonb) into v_program
  from jsonb_array_elements(p_blocks) with ordinality as e(value, ord)
  where e.ord > coalesce(v_start_ord, 0);

  x := coalesce((p_answer_key->'start'->>'x')::float8, 0);
  y := coalesce((p_answer_key->'start'->>'y')::float8, 0);
  h := coalesce((p_answer_key->'start'->>'heading')::float8, 0);

  for v_cmd in
    select e.value from jsonb_array_elements(app_private.vp2_artist_flatten(v_program, 0, v_max_cmd)) as e(value)
  loop
    if v_cmd->>'t' = 'turn' then
      h := h + (v_cmd->>'a')::float8;
    else
      d := (v_cmd->>'d')::float8;
      nx := x + d * cosd(h);
      ny := y + d * sind(h);
      v_total := v_total + abs(d);
      if v_total > v_max_len then
        return false;
      end if;
      if abs(d) > v_min then
        v_drawn := v_drawn || array[x, y, nx, ny];
      end if;
      x := nx; y := ny;
    end if;
  end loop;

  for v_path in select e.value from jsonb_array_elements(p_answer_key->'target') as e(value) loop
    for j in 0..jsonb_array_length(v_path) - 2 loop
      v_target := v_target || array[
        (v_path->j->>0)::float8, (v_path->j->>1)::float8,
        (v_path->(j + 1)->>0)::float8, (v_path->(j + 1)->>1)::float8];
    end loop;
  end loop;

  return coalesce(array_length(v_drawn, 1), 0) > 0
     and coalesce(array_length(v_target, 1), 0) > 0
     and app_private.vp2_artist_covered(v_target, v_drawn, v_tol, v_step)
     and app_private.vp2_artist_covered(v_drawn, v_target, v_tol, v_step);
end;
$$;

-- 5. Grade for the signed-in student; on a correct answer, record completion
--    in activity_progress exactly like saveTaskCompletionToSupabase() does.
create function app_private.vp2_artist_grade(p_lesson_id text, p_page_id text, p_task_id text, p_blocks jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(auth.jwt()->>'email', '')));
  v_key record;
  v_correct boolean;
begin
  if auth.uid() is null or v_email = '' or not app_private.is_member_of_course_reference('VP2') then
    raise exception 'VP2 membership required' using errcode = '42501';
  end if;
  if nullif(trim(p_lesson_id), '') is null or nullif(trim(p_page_id), '') is null
     or nullif(trim(p_task_id), '') is null then
    raise exception 'Invalid task' using errcode = '22023';
  end if;
  if p_blocks is null or pg_column_size(p_blocks) > 200000 then
    raise exception 'Invalid program' using errcode = '22023';
  end if;

  select k.answer_key, k.grading_config into v_key
  from public.activity_answer_keys k
  where k.course_id = 'VP2'
    and k.lesson_id = p_lesson_id
    and k.page_id = p_page_id
    and k.task_id = p_task_id
    and k.activity_type = 'artist-drawing';

  if not found then
    return jsonb_build_object('ok', false, 'status', 'missing_answer_key');
  end if;

  begin
    v_correct := app_private.vp2_artist_is_correct(v_key.answer_key, v_key.grading_config, p_blocks);
  exception when invalid_parameter_value then
    v_correct := false;
  end;

  if v_correct then
    insert into public.activity_progress
      (session_id, user_id, course_id, lesson_id, page_id, task_id, activity_type,
       status, is_completed, completion_type, completed_at, updated_at)
    values
      ('user:' || v_email, v_email, 'VP2', p_lesson_id, p_page_id, p_task_id, 'artist-task',
       'completed', true, 'completed', now(), now())
    on conflict (session_id, course_id, lesson_id, page_id, task_id) do update
      set status = 'completed',
          is_completed = true,
          completion_type = 'completed',
          completed_at = coalesce(public.activity_progress.completed_at, excluded.completed_at),
          updated_at = excluded.updated_at;
  end if;

  return jsonb_build_object('ok', true, 'isCorrect', v_correct);
end;
$$;

-- 6. Public RPC (SECURITY INVOKER) -------------------------------------------
create function public.check_vp2_artist_answer(p_lesson_id text, p_page_id text, p_task_id text, p_blocks jsonb)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select app_private.vp2_artist_grade(p_lesson_id, p_page_id, p_task_id, p_blocks);
$$;

-- 7. Privileges on the NEW functions only (default privileges in public and
--    app_private would otherwise grant EXECUTE to anon).
revoke all on function app_private.vp2_artist_num(jsonb, numeric) from public, anon, authenticated;
revoke all on function app_private.vp2_artist_flatten(jsonb, integer, integer) from public, anon, authenticated;
revoke all on function app_private.vp2_artist_covered(float8[], float8[], float8, float8) from public, anon, authenticated;
revoke all on function app_private.vp2_artist_is_correct(jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke all on function app_private.vp2_artist_grade(text, text, text, jsonb) from public, anon;
grant execute on function app_private.vp2_artist_grade(text, text, text, jsonb) to authenticated;
revoke all on function public.check_vp2_artist_answer(text, text, text, jsonb) from public, anon;
grant execute on function public.check_vp2_artist_answer(text, text, text, jsonb) to authenticated;
