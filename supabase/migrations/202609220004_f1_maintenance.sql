-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Mantenimiento simplificado: un plan por tarea y equipo, con intervalo por
-- horas y/o días y la fecha del último cumplimiento. No reproduce todavía
-- las reglas completas de docs/SPEC.md (plantillas versionadas, línea base
-- por evidencia, reinicio de intervalo solo por tarea cumplida): eso queda
-- para una iteración posterior según docs/PRODUCCION.md.
begin;

create table public.maintenance_plans (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id),
 forklift_id uuid not null references public.forklifts(id),
 task text not null check(length(task) between 1 and 120),
 interval_hours integer check(interval_hours is null or interval_hours>0),
 interval_days integer check(interval_days is null or interval_days>0),
 last_done_at date, notes text not null default '',
 version integer not null default 1 check(version>0), created_at timestamptz not null default now()
);

alter table public.maintenance_plans enable row level security;

create policy maintenance_read on public.maintenance_plans for select to authenticated
 using (app_private.has_permission(org_id,'read_equipment'));
create policy maintenance_write_insert on public.maintenance_plans for insert to authenticated
 with check (app_private.can_write(org_id));
create policy maintenance_write_update on public.maintenance_plans for update to authenticated
 using (app_private.can_write(org_id)) with check (app_private.can_write(org_id));
create policy maintenance_write_delete on public.maintenance_plans for delete to authenticated
 using (app_private.can_write(org_id));

revoke all on public.maintenance_plans from anon, authenticated;
grant select, insert, update, delete on public.maintenance_plans to authenticated;

commit;
