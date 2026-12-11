import { z } from "zod";
import {
  failure,
  reply,
  userClient,
  assertOrigin,
  readBody,
  publicPhotoUrl,
  AccessError,
} from "@/lib/server/auth";
export const dynamic = "force-dynamic";
const fields =
  "id,code,brand,model,serial,year,energy,capacity,mast,tires,battery,ownership,supplier,purchased_at,warranty,cost,commercial,condition,notes,version,site_id,photo_path,hours_accumulated";
function withPhotoUrl<T extends { photo_path: string | null }>(row: T) {
  const { photo_path, ...rest } = row;
  return { ...rest, photo_url: photo_path ? publicPhotoUrl(photo_path) : null };
}
const update = z
  .object({
    code: z.string().min(1).max(40),
    brand: z.string().min(1).max(60),
    model: z.string().min(1).max(60),
    serial: z.string().max(60).default(""),
    year: z.number().int().min(1950).max(2100).nullable().default(null),
    energy: z.enum(["GLP", "Diésel", "Eléctrico", "Otro"]).default("GLP"),
    capacity: z.number().nonnegative().nullable().default(null),
    mast: z.string().max(60).default(""),
    tires: z.string().max(60).default(""),
    battery: z.string().max(60).default(""),
    ownership: z.enum(["Propio", "Tercero"]).default("Propio"),
    supplier: z.string().max(120).default(""),
    purchasedAt: z.string().nullable().default(null),
    warranty: z.string().max(120).default(""),
    cost: z.number().nonnegative().nullable().default(null),
    commercial: z
      .enum(["Disponible", "Asignado", "Vendido", "Dado de baja"])
      .default("Disponible"),
    condition: z.enum(["Operativo", "Fuera de servicio"]).default("Operativo"),
    notes: z.string().max(1000).default(""),
    siteId: z.string().uuid().nullable().default(null),
    version: z.number().int().min(1),
  })
  .strict();
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const { client } = await userClient();
    const { id } = await context.params;
    const input = update.parse(await readBody(request));
    const { data, error } = await client
      .from("forklifts")
      .update({
        code: input.code,
        brand: input.brand,
        model: input.model,
        serial: input.serial,
        year: input.year,
        energy: input.energy,
        capacity: input.capacity,
        mast: input.mast,
        tires: input.tires,
        battery: input.battery,
        ownership: input.ownership,
        supplier: input.supplier,
        purchased_at: input.purchasedAt,
        warranty: input.warranty,
        cost: input.cost,
        commercial: input.commercial,
        condition: input.condition,
        notes: input.notes,
        site_id: input.siteId,
        version: input.version + 1,
      })
      .eq("id", id)
      .eq("version", input.version)
      .select(fields)
      .maybeSingle();
    if (error)
      throw new AccessError(
        409,
        `No se pudo guardar: ${error.message} (${error.code ?? "sin código"})`,
      );
    if (!data)
      throw new AccessError(
        409,
        "Otra persona ya cambió este equipo. Vuelve a consultar la lista.",
      );
    return reply({
      equipment: [withPhotoUrl(data)],
      message: "Equipo actualizado.",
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
    const { data, error } = await client
      .from("forklifts")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new AccessError(403, "No se pudo archivar.");
    if (!data)
      throw new AccessError(404, "El equipo ya no existe o no tienes acceso.");
    return reply({ message: "Equipo archivado." });
  } catch (error) {
    return failure(error);
  }
}
