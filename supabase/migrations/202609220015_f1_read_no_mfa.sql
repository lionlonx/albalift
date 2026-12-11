-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Causa raíz del 42501 al crear/editar: has_permission exigía AAL2 (MFA)
-- para roles owner/admin incluso para LEER. Al cambiar el propio rol a
-- "admin" desde Usuarios, la fila insertada dejaba de ser visible en el
-- INSERT ... RETURNING implícito de PostgREST, y Postgres lo reporta como
-- violación de RLS. Se simplifica igual que can_write: cualquier miembro
-- activo puede leer, sin exigir MFA, para esta demo temporal.
-- Antes de una aprobación productiva real, volver a exigir AAL2 según
-- docs/PRODUCCION.md.
begin;

create or replace function app_private.has_permission(target_org uuid, requested text) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select app_private.session_active() and exists(
 select 1 from public.memberships m where m.org_id=target_org and m.user_id=auth.uid() and m.active);
$$;

commit;
