-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Campos de evidencia y responsable para incidencias, alineados con el
-- checklist de órdenes (que ya puede abrir fallas automáticamente).
begin;

alter table public.issues
  add column if not exists evidence text not null default '',
  add column if not exists assignee text not null default '';

commit;
