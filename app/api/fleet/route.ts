import { z } from "zod";
import {
  failure,
  reply,
  userClient,
  activeOrgId,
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
const forklift = z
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
  })
  .strict();
export async function GET() {
  try {
    const { client } = await userClient();
    const { data, error } = await client
      .from("forklifts")
      .select(fields)
      .is("archived_at", null)
      .limit(200);
    if (error) throw new AccessError(403, "Acceso no disponible.");
    const { data: readings } = await client
      .from("hour_readings")
      .select("forklift_id,observed_at")
      .order("observed_at", { ascending: false })
      .limit(2000);
    const lastReading = new Map<string, string>();
    for (const r of readings ?? [])
      if (!lastReading.has(r.forklift_id)) lastReading.set(r.forklift_id, r.observed_at);
    return reply({
      equipment: (data ?? []).map((row) => ({
        ...withPhotoUrl(row),
        last_reading_at: lastReading.get(row.id) ?? null,
      })),
    });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { client, user } = await userClient();
    const input = forklift.parse(await readBody(request));
    const org = await activeOrgId(client, user.id);
    const { data, error } = await client
      .from("forklifts")
      .insert({
        org_id: org,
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
      })
      .select(fields)
      .single();
    if (error)
      throw new AccessError(
        409,
        `No se pudo crear el equipo: ${error.message} (${error.code ?? "sin código"})`,
      );
    return reply({ equipment: [withPhotoUrl(data)], message: "Equipo creado." });
  } catch (error) {
    return failure(error);
  }
}
