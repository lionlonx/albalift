-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Completa las órdenes de trabajo con checklist real (tareas ligadas a
-- planes de mantenimiento, respuestas Cumple/No cumple/No aplica), ciclo de
-- vida con paradas y acta congelada al cierre. Marca tareas de
-- mantenimiento como críticas para poder abrir fallas críticas desde un
-- "No cumple".
begin;

alter table public.maintenance_plans
  add column if not exists critical boolean not null default false;

alter table public.work_orders
  add column if not exists type text not null default 'Correctivo'
    check (type in ('Preventivo','Correctivo','Inspección')),
  add column if not exists assignee text not null default '',
  add column if not exists due date,
  add column if not exists requires_downtime boolean not null default false,
  add column if not exists plan_ids uuid[] not null default '{}',
  add column if not exists tasks jsonb not null default '[]',
  add column if not exists answers jsonb not null default '[]',
  add column if not exists started_at timestamptz,
  add column if not exists closed_at timestamptz,
  add column if not exists close_hours numeric,
  add column if not exists closed_by text not null default '',
  add column if not exists wait_reason text not null default '',
  add column if not exists parts text not null default '',
  add column if not exists cost numeric,
  add column if not exists snapshot jsonb;

commit;
