-- AlbaLift F1. Archivar en vez de borrar clientes y sedes (Papelera).
begin;

alter table public.clients add column if not exists archived_at timestamptz;
alter table public.sites add column if not exists archived_at timestamptz;

commit;
