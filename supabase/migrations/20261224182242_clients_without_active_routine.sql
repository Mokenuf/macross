-- Una fase es de quien la creó: si un manager se la arma al cliente de otro trainer, la RLS se la oculta
-- a ese trainer y el dashboard lo daría por "sin fase". Devuelve solo ids, sin exponer la fase ajena.
create function public.clients_without_active_routine()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id
  from clients c
  where c.deleted_at is null
    and is_my_client(c.id)
    and not exists (
      select 1
      from routines r
      where r.client_id = c.id
        and r.active
        and not r.is_template
        and r.deleted_at is null
    );
$$;

revoke all on function public.clients_without_active_routine() from public, anon;
grant execute on function public.clients_without_active_routine() to authenticated;
