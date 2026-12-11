-- AlbaLift F1. Diagnóstico temporal: expone can_write/session_active vía RPC
-- pública para depurar el 42501 en forklifts. Seguro de correr varias veces.
begin;

create or replace function public.app_debug_write(target_org uuid)
returns table(can_write boolean, session_active boolean, uid uuid, jwt_session_id text)
language sql stable security definer set search_path=pg_catalog as $$
 select app_private.can_write(target_org), app_private.session_active(), auth.uid(), auth.jwt()->>'session_id';
$$;
revoke all on function public.app_debug_write(uuid) from public,anon;
grant execute on function public.app_debug_write(uuid) to authenticated;

commit;
