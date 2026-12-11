-- AlbaLift · Plantilla de mantenimiento de ejemplo. Ejecutar en el SQL Editor
-- de Supabase después de las migraciones 001–020. Es re-ejecutable: no repite
-- la plantilla si ya existe con el mismo nombre.
insert into public.maintenance_templates (org_id, name, version, energy, source, approved_by, tasks)
select o.id,
       'Plan preventivo de demostración',
       1,
       'Todos',
       'Ejemplo editable. Validar con el manual del fabricante.',
       '',
       jsonb_build_array(
         jsonb_build_object('id', gen_random_uuid(), 'name', 'Revisión general y lubricación',   'hours', 250, 'days', 90,  'critical', false),
         jsonb_build_object('id', gen_random_uuid(), 'name', 'Inspección del sistema hidráulico', 'hours', 500, 'days', 180, 'critical', true),
         jsonb_build_object('id', gen_random_uuid(), 'name', 'Cambio de aceite y filtros',        'hours', 250, 'days', 90,  'critical', false),
         jsonb_build_object('id', gen_random_uuid(), 'name', 'Revisión de frenos y dirección',    'hours', 500, 'days', 180, 'critical', true)
       )
from public.organizations o
join public.memberships m on m.org_id = o.id and m.active and m.role in ('owner','admin')
where not exists (
  select 1 from public.maintenance_templates t
  where t.org_id = o.id and t.name = 'Plan preventivo de demostración'
)
order by o.created_at
limit 1;
