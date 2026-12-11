-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Lista y administra miembros YA existentes (memberships). No crea cuentas
-- nuevas de Supabase Auth: eso requiere una clave service_role, que esta
-- entrega no incluye a propósito. Invitar usuarios reales queda para una
-- iteración posterior con el flujo /api/auth/accept ya construido.
begin;

create function public.app_list_members(target_org uuid)
returns table(user_id uuid, email text, role text, active boolean)
language sql stable security definer set search_path=pg_catalog as $$
 select m.user_id, u.email::text, m.role, m.active
 from public.memberships m join auth.users u on u.id=m.user_id
 where m.org_id=target_org and app_private.can_write(target_org);
$$;

create function public.app_set_member(target_org uuid, target_user uuid, new_role text, new_active boolean)
returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not app_private.can_write(target_org) then raise exception 'access denied' using errcode='42501'; end if;
 if new_role not in ('owner','admin','advisor','support') then raise exception 'invalid role' using errcode='22023'; end if;
 update public.memberships set role=new_role, active=new_active
 where org_id=target_org and user_id=target_user;
end;
$$;

revoke all on function public.app_list_members(uuid), public.app_set_member(uuid,uuid,text,boolean) from public,anon;
grant execute on function public.app_list_members(uuid), public.app_set_member(uuid,uuid,text,boolean) to authenticated;

commit;
