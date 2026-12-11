-- AlbaLift F1. Ejecutar exclusivamente en una base de prueba vacía y autorizada.
-- Auth es administrado por Supabase: esta migración no modifica auth.users.
begin;
create schema if not exists app_private;
revoke all on schema app_private from public;
grant usage on schema app_private to authenticated;

create table public.organizations (
 id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 1 and 120), created_at timestamptz not null default now()
);
create table public.memberships (
 org_id uuid not null references public.organizations(id), user_id uuid not null references auth.users(id),
 role text not null check(role in ('owner','admin','advisor','support')), active boolean not null default true,
 primary key(org_id,user_id), created_at timestamptz not null default now()
);
create unique index one_active_owner on public.memberships(org_id) where role='owner' and active;
create table public.user_permissions (
 org_id uuid not null, user_id uuid not null, permission text not null check(permission in ('read_equipment','read_costs','read_contacts','read_audit')),
 primary key(org_id,user_id,permission), foreign key(org_id,user_id) references public.memberships(org_id,user_id)
);
create table app_private.app_sessions (
 session_id uuid primary key, user_id uuid not null references auth.users(id), created_at timestamptz not null default now(),
 expires_at timestamptz not null default(now()+interval '8 hours'), revoked_at timestamptz
);
create table public.support_grants (
 id uuid primary key default gen_random_uuid(), org_id uuid not null, user_id uuid not null, granted_by uuid not null,
 expires_at timestamptz not null, reason text not null, revoked_at timestamptz,
 foreign key(org_id,user_id) references public.memberships(org_id,user_id),
 foreign key(org_id,granted_by) references public.memberships(org_id,user_id)
);
create table public.forklifts (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id), code text not null,
 brand text not null, model text not null, version integer not null default 1 check(version>0), created_at timestamptz not null default now(),
 unique(org_id,code), unique(org_id,id)
);
create table public.asset_financials (
 org_id uuid not null, forklift_id uuid not null, purchase_cost numeric(14,2) not null check(purchase_cost>=0), currency text not null default 'COP' check(currency='COP'),
 primary key(org_id,forklift_id), foreign key(org_id,forklift_id) references public.forklifts(org_id,id)
);
create table public.asset_contacts (
 org_id uuid not null, forklift_id uuid not null, contact_name text not null, contact_email text,
 primary key(org_id,forklift_id), foreign key(org_id,forklift_id) references public.forklifts(org_id,id)
);
create table public.audit_log (
 id bigint generated always as identity primary key, org_id uuid not null references public.organizations(id), actor_id uuid references auth.users(id),
 action text not null, object_id uuid, occurred_at timestamptz not null default now()
);

create function app_private.session_active() returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from app_private.app_sessions s where s.session_id::text=auth.jwt()->>'session_id' and s.user_id=auth.uid() and s.revoked_at is null and s.expires_at>now());
$$;
create function app_private.has_permission(target_org uuid, requested text) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select app_private.session_active() and exists(
 select 1 from public.memberships m where m.org_id=target_org and m.user_id=auth.uid() and m.active
 and (case when m.role in ('owner','admin') then (auth.jwt()->>'aal'='aal2' and requested in ('read_equipment','read_costs','read_contacts','read_audit'))
 when m.role='advisor' then (requested='read_equipment' or exists(select 1 from public.user_permissions p where p.org_id=m.org_id and p.user_id=m.user_id and p.permission=requested))
 else false end));
$$;

create function public.app_register_session() returns void language plpgsql security definer set search_path=pg_catalog as $$
declare sid uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.memberships where user_id=auth.uid() and active) then raise exception 'access denied' using errcode='42501'; end if;
 sid := nullif(auth.jwt()->>'session_id','')::uuid;
 if sid is null then raise exception 'access denied' using errcode='42501'; end if;
 insert into app_private.app_sessions(session_id,user_id) values(sid,auth.uid()) on conflict(session_id) do nothing;
 -- Nunca rehabilitar una sesión revocada, ni extender su vencimiento con un replay.
 if not app_private.session_active() then raise exception 'session unavailable' using errcode='42501'; end if;
end;
$$;
create function public.app_revoke_session() returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
 update app_private.app_sessions set revoked_at=coalesce(revoked_at,now()) where user_id=auth.uid() and session_id::text=auth.jwt()->>'session_id';
end;
$$;
create function public.app_session_status() returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select app_private.session_active() and exists(select 1 from public.memberships where user_id=auth.uid() and active);
$$;

-- Registro de acceso mínimo, sin PII, facturas ni texto libre para Soporte.
create function public.app_support_status(target_org uuid) returns table(organization_id uuid,access_expires_at timestamptz) language sql stable security definer set search_path=pg_catalog as $$
 select g.org_id,g.expires_at from public.support_grants g join public.memberships m on m.org_id=g.org_id and m.user_id=g.user_id
 where g.org_id=target_org and g.user_id=auth.uid() and g.revoked_at is null and g.expires_at>now() and m.active and m.role='support'
 and auth.jwt()->>'aal'='aal2' and app_private.session_active();
$$;

alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.user_permissions enable row level security;
alter table public.support_grants enable row level security;
alter table public.forklifts enable row level security;
alter table public.asset_financials enable row level security;
alter table public.asset_contacts enable row level security;
alter table public.audit_log enable row level security;
alter table app_private.app_sessions enable row level security;

create policy organizations_read on public.organizations for select to authenticated using(app_private.has_permission(id,'read_equipment'));
create policy memberships_self on public.memberships for select to authenticated using(user_id=auth.uid() and active and app_private.session_active());
create policy user_permissions_self on public.user_permissions for select to authenticated using(user_id=auth.uid() and app_private.has_permission(org_id,'read_equipment'));
create policy forklifts_read on public.forklifts for select to authenticated using(app_private.has_permission(org_id,'read_equipment'));
create policy financials_read on public.asset_financials for select to authenticated using(app_private.has_permission(org_id,'read_costs'));
create policy contacts_read on public.asset_contacts for select to authenticated using(app_private.has_permission(org_id,'read_contacts'));
create policy audit_read on public.audit_log for select to authenticated using(app_private.has_permission(org_id,'read_audit'));
create view public.fleet_summary with(security_invoker=true) as select org_id,count(*) as equipment_count from public.forklifts group by org_id;

revoke all on public.organizations,public.memberships,public.user_permissions,public.support_grants,public.forklifts,public.asset_financials,public.asset_contacts,public.audit_log,public.fleet_summary from anon,authenticated;
grant select on public.organizations,public.memberships,public.user_permissions,public.forklifts,public.asset_financials,public.asset_contacts,public.audit_log,public.fleet_summary to authenticated;
revoke all on app_private.app_sessions from public,anon,authenticated;
revoke all on function app_private.session_active(),app_private.has_permission(uuid,text),public.app_register_session(),public.app_revoke_session(),public.app_session_status(),public.app_support_status(uuid) from public,anon;
grant execute on function app_private.session_active(),app_private.has_permission(uuid,text),public.app_register_session(),public.app_revoke_session(),public.app_session_status(),public.app_support_status(uuid) to authenticated;
-- Las mutaciones de negocio se agregan con RPCs y pruebas en su fase. Sin CRUD genérico ni autoalta pública.
commit;
