-- AlbaLift F1. Registro de correos automáticos enviados, para no repetir el
-- mismo aviso urgente (clave única por organización + conjunto de alertas).
begin;

create table if not exists public.notification_log (
 id uuid primary key default gen_random_uuid(),
 org_id uuid not null references public.organizations(id),
 dedupe_key text not null,
 recipients text not null default '',
 sent_at timestamptz not null default now(),
 unique (org_id, dedupe_key)
);
alter table public.notification_log enable row level security;
create policy notification_log_read on public.notification_log for select to authenticated
 using (app_private.has_permission(org_id,'read_equipment'));
create policy notification_log_insert on public.notification_log for insert to authenticated
 with check (app_private.can_write(org_id));
create policy notification_log_delete on public.notification_log for delete to authenticated
 using (app_private.can_write(org_id));
revoke all on public.notification_log from anon, authenticated;
grant select, insert, delete on public.notification_log to authenticated;

commit;
