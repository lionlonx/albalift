-- AlbaLift · un dato de demostración por módulo. Ejecutar en el SQL Editor de
-- Supabase DESPUÉS de las migraciones 001–020. Es re-ejecutable: si ya existe
-- el equipo MC-DEMO-01 no hace nada. Todo es ficticio (dominio .invalid).
do $$
declare
  org uuid; cli uuid; arch uuid; s1 uuid; s2 uuid; f uuid; plan uuid; tsk uuid := gen_random_uuid();
  done_tsk uuid := gen_random_uuid();
begin
  select o.id into org from public.organizations o
    join public.memberships m on m.org_id = o.id and m.active and m.role in ('owner','admin')
    order by o.created_at limit 1;
  if org is null then raise exception 'No hay una organización con propietario activo.'; end if;
  if exists (select 1 from public.forklifts where org_id = org and code = 'MC-DEMO-01') then
    raise notice 'El dato de demostración ya existe; no se repite.'; return;
  end if;

  -- Clientes y sedes
  insert into public.clients(org_id,name,tax_id,contact,email,phone)
    values (org,'Logística Andina','DEMO-100','Contacto de demostración','contacto@example.invalid','3000000000') returning id into cli;
  insert into public.sites(org_id,client_id,name,address,city,lat,lon)
    values (org,cli,'Centro Logístico Norte','Zona industrial norte (ejemplo)','Medellín',6.32,-75.55) returning id into s1;
  -- Segunda sede: necesaria como destino del traslado de ejemplo
  insert into public.sites(org_id,client_id,name,address,city,lat,lon)
    values (org,cli,'Planta Itagüí','Zona industrial Itagüí (ejemplo)','Itagüí',6.171,-75.615) returning id into s2;

  -- Equipos + Mapa
  insert into public.forklifts(org_id,code,brand,model,serial,year,energy,capacity,mast,tires,battery,ownership,
      supplier,purchased_at,warranty,cost,commercial,condition,notes,site_id,hours_accumulated)
    values (org,'MC-DEMO-01','Toyota','8FG25','DEMO-SERIE-001',2022,'GLP',2500,'Tríplex 4.5 m','Sólidas','','Propio',
      'Proveedor de ejemplo','2023-01-15','Hasta 2027-01-15',65000000,'Disponible','Operativo',
      'Equipo ficticio para demostración.',s1,1230) returning id into f;

  -- Lecturas del horómetro (Hoja de vida)
  insert into public.hour_readings(org_id,forklift_id,value,observed_at) values (org,f,1230,now());

  -- Mantenimiento: 250 h con base 1000 h -> queda "Próximo" (faltan 20 h)
  insert into public.maintenance_templates(org_id,name,version,energy,source,approved_by,tasks)
    values (org,'Plan preventivo de demostración',1,'Todos','Ejemplo editable. Validar con manual del fabricante.','',
      jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'name','Cambio de aceite y filtros','hours',250,'days',90,'critical',false),
                        jsonb_build_object('id',gen_random_uuid(),'name','Inspección del sistema hidráulico','hours',500,'days',180,'critical',true)));
  insert into public.maintenance_plans(org_id,forklift_id,task,interval_hours,interval_days,last_done_at,base_hours,critical,template_name,template_version,evidence,notes)
    values (org,f,'Cambio de aceite y filtros',250,90,current_date-30,1000,false,'Plan preventivo de demostración',1,'Historial ficticio precargado','Plan de demostración.') returning id into plan;

  -- Órdenes de trabajo: una programada con checklist (ligada al plan)...
  insert into public.work_orders(org_id,forklift_id,title,type,status,priority,assignee,due,requires_downtime,plan_ids,tasks,answers,notes)
    values (org,f,'Mantenimiento preventivo programado','Preventivo','Programada','Media','Andrés Ríos',current_date+3,false,
      array[plan],
      jsonb_build_array(jsonb_build_object('id',plan,'name','Cambio de aceite y filtros','critical',false)),
      jsonb_build_array(jsonb_build_object('taskId',plan,'result','Pendiente','note','')),
      'Orden de ejemplo creada sin cambiar la disponibilidad.');
  -- ...y una completada con acta (alimenta Reportes)
  insert into public.work_orders(org_id,forklift_id,title,type,status,priority,assignee,due,plan_ids,tasks,answers,notes,parts,cost,
      started_at,closed_at,close_hours,closed_by,snapshot)
    values (org,f,'Revisión de frenos','Correctivo','Completada','Alta','Camilo Torres',current_date-10,'{}',
      jsonb_build_array(jsonb_build_object('id',done_tsk,'name','Revisión de frenos','critical',false)),
      jsonb_build_array(jsonb_build_object('taskId',done_tsk,'result','Cumple','note','Sin desgaste anormal')),
      'Frenos ajustados y probados.','Pastillas delanteras',350000,
      now()-interval '10 days', now()-interval '10 days', 1180, 'demo@example.invalid',
      jsonb_build_object('code','MC-DEMO-01','brand','Toyota','model','8FG25','title','Revisión de frenos','type','Correctivo',
        'at',(now()-interval '10 days'),'hours',1180,
        'tasks',jsonb_build_array(jsonb_build_object('id',done_tsk,'name','Revisión de frenos','critical',false)),
        'answers',jsonb_build_array(jsonb_build_object('taskId',done_tsk,'result','Cumple','note','Sin desgaste anormal')),
        'assignee','Camilo Torres','closedBy','demo@example.invalid','notes','Frenos ajustados y probados.',
        'parts','Pastillas delanteras','cost',350000));

  -- Inspecciones y fallas (no crítica: no detiene el equipo)
  insert into public.issues(org_id,forklift_id,title,critical,status,resolution,evidence,assignee)
    values (org,f,'Fuga leve de aceite hidráulico',false,'Abierta','','Gotas visibles bajo el cilindro de inclinación.','Andrés Ríos');

  -- Pendientes
  insert into public.pending_items(org_id,forklift_id,title,kind,due_date,status,notes,assignee)
    values (org,f,'Aprobar compra de filtros hidráulicos','Repuesto',current_date+5,'Abierto','Esperando cotización del proveedor.','Camilo Torres');

  -- Historial de inspecciones
  insert into public.inspections(org_id,forklift_id,answers,notes,author)
    values (org,f,jsonb_build_array(
      jsonb_build_object('name','Frenos y dirección','result','Cumple','critical',true,'note',''),
      jsonb_build_object('name','Luces, alarma y bocina','result','No aplica','critical',false,'note','Equipo sin alarma instalada')),
      'Inspección de demostración.','demo@example.invalid');

  -- Traslado en tránsito (Mapa y traslados)
  insert into public.transfers(org_id,forklift_id,from_site_id,to_site_id,reason)
    values (org,f,s1,s2,'Apoyo por pico de demanda');

  -- Papelera: un cliente archivado
  insert into public.clients(org_id,name,contact,email,archived_at)
    values (org,'Cliente archivado (ejemplo)','Contacto de demostración','archivado@example.invalid',now());

  raise notice 'Listo: 1 dato de demostración por módulo. Alertas y Auditoría se llenan solas.';
end $$;
