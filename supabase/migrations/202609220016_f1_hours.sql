-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Horómetro real: lecturas acumuladas por equipo, para la Hoja de vida y el
-- estado de mantenimiento (Vencido/Próximo/Al día), simplificado frente al
-- motor completo de la demo (sin segmentos por cambio de contador todavía).
begin;

alter table public.forklifts add column hours_accumulated numeric(10,1) not null default 0;
alter table public.maintenance_plans add column base_hours numeric(10,1);

create table public.hour_readings (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id),
 forklift_id uuid not null references public.forklifts(id),
 value numeric(10,1) not null check(value>=0),
 observed_at timestamptz not null default now(),
 author uuid references auth.users(id),
 created_at timestamptz not null default now()
);

alter table public.hour_readings enable row level security;

create policy hour_readings_read on public.hour_readings for select to authenticated
 using (app_private.has_permission(org_id,'read_equipment'));
create policy hour_readings_write_insert on public.hour_readings for insert to authenticated
 with check (app_private.can_write(org_id));

revoke all on public.hour_readings from anon, authenticated;
grant select, insert on public.hour_readings to authenticated;

commit;
