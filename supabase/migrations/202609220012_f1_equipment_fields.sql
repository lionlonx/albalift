-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Agrega a forklifts los campos de la ficha completa (igual a assetSchema en
-- lib/demo/schema.ts), para que Equipos deje de ser solo código/marca/modelo.
begin;

alter table public.forklifts
  add column serial text not null default '',
  add column year integer check(year is null or year between 1950 and 2100),
  add column energy text not null default 'GLP' check(energy in ('GLP','Diésel','Eléctrico','Otro')),
  add column capacity numeric(10,2),
  add column mast text not null default '',
  add column tires text not null default '',
  add column battery text not null default '',
  add column ownership text not null default 'Propio' check(ownership in ('Propio','Tercero')),
  add column supplier text not null default '',
  add column purchased_at date,
  add column warranty text not null default '',
  add column cost numeric(14,2),
  add column commercial text not null default 'Disponible' check(commercial in ('Disponible','Asignado','Vendido','Dado de baja')),
  add column condition text not null default 'Operativo' check(condition in ('Operativo','Fuera de servicio')),
  add column notes text not null default '';

commit;
