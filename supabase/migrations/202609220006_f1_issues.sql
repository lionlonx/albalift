-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Inspecciones y fallas simplificadas en una sola tabla de incidencias:
-- título, si es crítica, estado y resolución. No reproduce todavía el
-- bloqueo automático del equipo ni el checklist de inspección de
-- docs/SPEC.md: eso queda para una iteración posterior.
begin;

create table public.issues (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id),
 forklift_id uuid not null references public.forklifts(id),
 title text not null check(length(title) between 1 and 140),
 critical boolean not null default false,
 status text not null default 'Abierta' check(status in ('Abierta','Resuelta')),
 resolution text not null default '',
 version integer not null default 1 check(version>0), created_at timestamptz not null default now()
);

alter table public.issues enable row level security;

create policy issues_read on public.issues for select to authenticated
 using (app_private.has_permission(org_id,'read_equipment'));
create policy issues_write_insert on public.issues for insert to authenticated
 with check (app_private.can_write(org_id));
create policy issues_write_update on public.issues for update to authenticated
 using (app_private.can_write(org_id)) with check (app_private.can_write(org_id));
create policy issues_write_delete on public.issues for delete to authenticated
 using (app_private.can_write(org_id));

revoke all on public.issues from anon, authenticated;
grant select, insert, update, delete on public.issues to authenticated;

commit;
