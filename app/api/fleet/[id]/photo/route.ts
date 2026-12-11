import {
  failure,
  reply,
  userClient,
  activeOrgId,
  assertOriginForUpload,
  assertOrigin,
  publicPhotoUrl,
  AccessError,
} from "@/lib/server/auth";
export const dynamic = "force-dynamic";
const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
const maxBytes = 8 * 1024 * 1024;
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOriginForUpload(request);
    const { client, user } = await userClient();
    const { id } = await context.params;
    const form = await request.formData();
    const file = form.get("photo");
    if (!(file instanceof File))
      throw new AccessError(400, "Falta el archivo de la foto.");
    if (!allowedTypes.includes(file.type))
      throw new AccessError(415, "Usa JPEG, PNG o WebP.");
    if (file.size > maxBytes)
      throw new AccessError(413, "La foto no puede superar 8 MB.");
    const org = await activeOrgId(client, user.id);
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${org}/${id}/${Date.now()}.${ext}`;
    const upload = await client.storage
      .from("equipment-photos")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upload.error)
      throw new AccessError(502, "No se pudo subir la foto.");
    const { data, error } = await client
      .from("forklifts")
      .update({ photo_path: path })
      .eq("id", id)
      .select("id,photo_path")
      .maybeSingle();
    if (error || !data) {
      await client.storage.from("equipment-photos").remove([path]);
      throw new AccessError(403, "No se pudo asociar la foto al equipo.");
    }
    return reply({
      message: "Foto subida.",
      photoUrl: publicPhotoUrl(path),
    });
  } catch (error) {
    return failure(error);
  }
}
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const { client } = await userClient();
    const { id } = await context.params;
    const current = await client
      .from("forklifts")
      .select("photo_path")
      .eq("id", id)
      .maybeSingle();
    const path = current.data?.photo_path;
    const { error } = await client
      .from("forklifts")
      .update({ photo_path: null })
      .eq("id", id);
    if (error) throw new AccessError(403, "No se pudo quitar la foto.");
    if (path) await client.storage.from("equipment-photos").remove([path]);
    return reply({ message: "Foto eliminada." });
  } catch (error) {
    return failure(error);
  }
}
