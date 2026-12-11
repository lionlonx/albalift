-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Órdenes de trabajo simplificadas: estado, prioridad y notas por equipo.
-- No reproduce todavía checklist, repuestos, costos, paradas ni acta PDF de
-- docs/SPEC.md: eso queda para una iteración posterior.
begin;

create table public.work_orders (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id),
 forklift_id uuid not null references public.forklifts(id),
 title text not null check(length(title) between 1 and 140),
 status text not null default 'Borrador' check(status in ('Borrador','Programada','En curso','En espera','Completada','Cancelada')),
 priority text not null default 'Media' check(priority in ('Baja','Media','Alta','Crítica')),
 notes text not null default '',
 version integer not null default 1 check(version>0), created_at timestamptz not null default now()
);

alter table public.work_orders enable row level security;

create policy work_orders_read on public.work_orders for select to authenticated
 using (app_private.has_permission(org_id,'read_equipment'));
create policy work_orders_write_insert on public.work_orders for insert to authenticated
 with check (app_private.can_write(org_id));
create policy work_orders_write_update on public.work_orders for update to authenticated
 using (app_private.can_write(org_id)) with check (app_private.can_write(org_id));
create policy work_orders_write_delete on public.work_orders for delete to authenticated
 using (app_private.can_write(org_id));

revoke all on public.work_orders from anon, authenticated;
grant select, insert, update, delete on public.work_orders to authenticated;

commit;
