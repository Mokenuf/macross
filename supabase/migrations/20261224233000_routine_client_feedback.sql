alter table public.routines
  add column client_feedback text check (char_length(client_feedback) <= 1000),
  add column client_feedback_at timestamptz;

-- El cliente escribe por acá y no con una policy de update sobre `routines`: comparte el rol
-- `authenticated` con el trainer, así que un grant por columna no podría limitarlo a esta.
-- Recibe el id para que una pantalla vieja no escriba sobre la fase nueva.
create function public.save_routine_feedback(_routine_id uuid, _feedback text)
returns table (client_feedback text, client_feedback_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  _text text := nullif(btrim(_feedback), '');
begin
  return query
    update routines r
    set client_feedback = _text,
        client_feedback_at = case when _text is null then null else now() end
    where r.id = _routine_id
      and r.client_id = auth.uid()
      and r.active
      and r.deleted_at is null
      and is_active_client()
    returning r.client_feedback, r.client_feedback_at;

  if not found then
    raise exception 'routine not writable' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.save_routine_feedback(uuid, text) from public, anon;
grant execute on function public.save_routine_feedback(uuid, text) to authenticated;
