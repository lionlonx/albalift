-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
begin;

create table public.pending_items (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id),
 forklift_id uuid references public.forklifts(id),
 title text not null check(length(title) between 1 and 140),
 kind text not null default 'Tarea' check(kind in ('Repuesto','Aprobación','Tarea')),
 due_date date, status text not null default 'Abierto' check(status in ('Abierto','Resuelto')),
 notes text not null default '',
 version integer not null default 1 check(version>0), created_at timestamptz not null default now()
);

alter table public.pending_items enable row level security;

create policy pending_read on public.pending_items for select to authenticated
 using (app_private.has_permission(org_id,'read_equipment'));
create policy pending_write_insert on public.pending_items for insert to authenticated
 with check (app_private.can_write(org_id));
create policy pending_write_update on public.pending_items for update to authenticated
 using (app_private.can_write(org_id)) with check (app_private.can_write(org_id));
create policy pending_write_delete on public.pending_items for delete to authenticated
 using (app_private.can_write(org_id));

revoke all on public.pending_items from anon, authenticated;
grant select, insert, update, delete on public.pending_items to authenticated;

commit;
