-- AlbaLift F1. Ejecutar después de 202609220001_f1_access.sql y
-- 202609220002_f1_forklift_writes.sql. Agrega clientes y sedes, siguiendo el
-- mismo patrón de permisos que forklifts (lectura/escritura para cualquier
-- miembro activo de la organización, simplificado para la demo temporal).
begin;

create table public.clients (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id),
 name text not null check(length(name) between 1 and 120),
 contact text not null default '', email text not null default '', phone text not null default '',
 version integer not null default 1 check(version>0), created_at timestamptz not null default now()
);
create table public.sites (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id),
 client_id uuid references public.clients(id),
 name text not null check(length(name) between 1 and 120),
 address text not null default '', city text not null default '',
 lat double precision check(lat between -90 and 90), lon double precision check(lon between -180 and 180),
 version integer not null default 1 check(version>0), created_at timestamptz not null default now()
);

alter table public.clients enable row level security;
alter table public.sites enable row level security;

create policy clients_read on public.clients for select to authenticated
 using (app_private.has_permission(org_id,'read_equipment'));
create policy clients_write_insert on public.clients for insert to authenticated
 with check (app_private.can_write(org_id));
create policy clients_write_update on public.clients for update to authenticated
 using (app_private.can_write(org_id)) with check (app_private.can_write(org_id));
create policy clients_write_delete on public.clients for delete to authenticated
 using (app_private.can_write(org_id));

create policy sites_read on public.sites for select to authenticated
 using (app_private.has_permission(org_id,'read_equipment'));
create policy sites_write_insert on public.sites for insert to authenticated
 with check (app_private.can_write(org_id));
create policy sites_write_update on public.sites for update to authenticated
 using (app_private.can_write(org_id)) with check (app_private.can_write(org_id));
create policy sites_write_delete on public.sites for delete to authenticated
 using (app_private.can_write(org_id));

revoke all on public.clients, public.sites from anon, authenticated;
grant select, insert, update, delete on public.clients, public.sites to authenticated;

commit;
