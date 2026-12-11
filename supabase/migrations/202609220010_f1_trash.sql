-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Papelera para Equipos: en vez de borrar directo, "archived_at" marca el
-- equipo como archivado y se puede restaurar. Por ahora solo cubre Equipos;
-- extender a los demás módulos queda para una iteración posterior.
begin;

alter table public.forklifts add column archived_at timestamptz;

commit;
