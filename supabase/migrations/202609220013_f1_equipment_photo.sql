-- AlbaLift F1. Ejecutar después de las migraciones anteriores.
-- Foto opcional por equipo. El bucket es público de lectura (para servir la
-- imagen con una URL simple, sin firmar); solo miembros de la organización
-- pueden subir/reemplazar/borrar, validado por el prefijo de la ruta
-- (org_id/forklift_id/archivo).
begin;

alter table public.forklifts add column photo_path text;

insert into storage.buckets (id, name, public)
values ('equipment-photos', 'equipment-photos', true)
on conflict (id) do nothing;

create policy equipment_photos_write on storage.objects for insert to authenticated
 with check (
   bucket_id = 'equipment-photos'
   and app_private.can_write(((storage.foldername(name))[1])::uuid)
 );
create policy equipment_photos_update on storage.objects for update to authenticated
 using (
   bucket_id = 'equipment-photos'
   and app_private.can_write(((storage.foldername(name))[1])::uuid)
 );
create policy equipment_photos_delete on storage.objects for delete to authenticated
 using (
   bucket_id = 'equipment-photos'
   and app_private.can_write(((storage.foldername(name))[1])::uuid)
 );

commit;
