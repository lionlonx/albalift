-- AlbaLift F1. Ejecutar en la misma base de prueba donde ya corrió
-- 202609220001_f1_access.sql. Agrega la capacidad de crear/editar/eliminar
-- equipos, ausente en la migración inicial (que era solo de lectura).
-- Simplificado a propósito para una demo temporal ante cliente: cualquier
-- miembro activo (incluido 'advisor') puede escribir, sin exigir MFA/AAL2.
-- Antes de una aprobación productiva real, volver a restringir a
-- owner/admin + AAL2 según docs/PRODUCCION.md.
begin;

create or replace function app_private.can_write(target_org uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select app_private.session_active() and exists(
   select 1 from public.memberships m where m.org_id=target_org and m.user_id=auth.uid() and m.active
 );
$$;

drop policy if exists forklifts_write_insert on public.forklifts;
drop policy if exists forklifts_write_update on public.forklifts;
drop policy if exists forklifts_write_delete on public.forklifts;
create policy forklifts_write_insert on public.forklifts for insert to authenticated
 with check (app_private.can_write(org_id));
create policy forklifts_write_update on public.forklifts for update to authenticated
 using (app_private.can_write(org_id)) with check (app_private.can_write(org_id));
create policy forklifts_write_delete on public.forklifts for delete to authenticated
 using (app_private.can_write(org_id));

revoke all on function app_private.can_write(uuid) from public,anon;
grant execute on function app_private.can_write(uuid) to authenticated;
grant insert,update,delete on public.forklifts to authenticated;

commit;
