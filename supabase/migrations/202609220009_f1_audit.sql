-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Rellena audit_log automáticamente con un trigger genérico sobre las
-- tablas de negocio ya creadas, y expone una lectura con el correo del
-- autor (auth.users no es consultable directo desde el cliente).
begin;

create function app_private.audit_change() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare act text; obj uuid; org uuid;
begin
 if tg_op='INSERT' then act:='creado'; obj:=new.id; org:=new.org_id;
 elsif tg_op='UPDATE' then act:='actualizado'; obj:=new.id; org:=new.org_id;
 else act:='eliminado'; obj:=old.id; org:=old.org_id;
 end if;
 insert into public.audit_log(org_id,actor_id,action,object_id)
 values(org, auth.uid(), tg_table_name||' '||act, obj);
 return coalesce(new,old);
end;
$$;

do $$
declare t text;
begin
 foreach t in array array['forklifts','clients','sites','work_orders','issues','pending_items','maintenance_plans'] loop
  execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
  execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function app_private.audit_change()', t);
 end loop;
end $$;

create function public.app_list_audit(target_org uuid)
returns table(id bigint, occurred_at timestamptz, actor_email text, action text, object_id uuid)
language sql stable security definer set search_path=pg_catalog as $$
 select a.id, a.occurred_at, u.email::text, a.action, a.object_id
 from public.audit_log a left join auth.users u on u.id=a.actor_id
 where a.org_id=target_org and app_private.can_write(target_org)
 order by a.occurred_at desc limit 200;
$$;

revoke all on function public.app_list_audit(uuid) from public,anon;
grant execute on function public.app_list_audit(uuid) to authenticated;

commit;
