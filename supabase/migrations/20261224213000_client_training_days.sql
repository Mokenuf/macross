-- Los días que entrenó cada cliente, por fase. Una fila por fase y no por día: PostgREST corta en 1000.
-- `security definer` porque una fase es de quien la creó y la RLS se la oculta al trainer del cliente.
-- No filtra el deleted_at del árbol: lo entrenado antes de editar o borrar una fase también cuenta.
-- Usa created_at y no logged_at: corregir un peso pisa logged_at y mudaría el día de semana.
create function public.client_training_days(_client_id uuid default null, _since date default null)
returns table (
  client_id uuid,
  routine_id uuid,
  routine_name text,
  routine_created_at timestamptz,
  days_per_week integer,
  active boolean,
  training_days date[]
)
language sql
stable
security definer
set search_path = public
as $$
  with days as (
    select distinct
      l.client_id,
      d.routine_id,
      (l.created_at at time zone 'America/Argentina/Buenos_Aires')::date as trained_on
    from workout_logs l
    join routine_exercise_schemes s on s.id = l.routine_exercise_scheme_id
    join routine_exercises e on e.id = s.routine_exercise_id
    join routine_blocks b on b.id = e.routine_block_id
    join routine_days d on d.id = b.routine_day_id
    where l.completed
      and l.deleted_at is null
      and (_client_id is null or l.client_id = _client_id)
  )
  select
    days.client_id,
    r.id,
    r.name,
    r.created_at,
    r.days_per_week,
    r.active and r.deleted_at is null,
    array_agg(days.trained_on order by days.trained_on)
  from days
  join routines r on r.id = days.routine_id
  where is_my_client(days.client_id)
    and (_since is null or days.trained_on >= _since)
  group by days.client_id, r.id;
$$;

revoke all on function public.client_training_days(uuid, date) from public, anon;
grant execute on function public.client_training_days(uuid, date) to authenticated;
