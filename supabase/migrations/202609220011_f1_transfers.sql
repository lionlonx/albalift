-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Ubicación de equipo (site_id) y traslados entre sedes. El destino no se
-- confirma hasta recibir (received_at), igual que la demo local.
begin;

alter table public.forklifts add column site_id uuid references public.sites(id);

create table public.transfers (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id),
 forklift_id uuid not null references public.forklifts(id),
 from_site_id uuid references public.sites(id), to_site_id uuid not null references public.sites(id),
 started_at timestamptz not null default now(), received_at timestamptz, reason text not null default '',
 created_at timestamptz not null default now()
);

alter table public.transfers enable row level security;

create policy transfers_read on public.transfers for select to authenticated
 using (app_private.has_permission(org_id,'read_equipment'));
create policy transfers_write_insert on public.transfers for insert to authenticated
 with check (app_private.can_write(org_id));

revoke all on public.transfers from anon, authenticated;
grant select, insert on public.transfers to authenticated;

create function public.app_receive_transfer(target_org uuid, target_transfer uuid)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare t record;
begin
 if not app_private.can_write(target_org) then raise exception 'access denied' using errcode='42501'; end if;
 select * into t from public.transfers where id=target_transfer and org_id=target_org and received_at is null;
 if not found then raise exception 'no pending transfer' using errcode='P0002'; end if;
 update public.transfers set received_at=now() where id=target_transfer;
 update public.forklifts set site_id=t.to_site_id where id=t.forklift_id and org_id=target_org;
end;
$$;
revoke all on function public.app_receive_transfer(uuid,uuid) from public,anon;
grant execute on function public.app_receive_transfer(uuid,uuid) to authenticated;

commit;
