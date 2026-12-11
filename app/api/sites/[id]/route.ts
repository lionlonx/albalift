import { z } from "zod";
import {
  failure,
  reply,
  userClient,
  assertOrigin,
  readBody,
  AccessError,
} from "@/lib/server/auth";
import { geocode } from "@/lib/server/geocode";
export const dynamic = "force-dynamic";
const update = z
  .object({
    clientId: z.string().uuid().nullable().default(null),
    name: z.string().min(1).max(120),
    address: z.string().max(200).default(""),
    city: z.string().max(80).default(""),
    lat: z.number().min(-90).max(90).nullable().default(null),
    lon: z.number().min(-180).max(180).nullable().default(null),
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
    const found =
      input.lat === null || input.lon === null
        ? await geocode(input.address, input.city)
        : null;
    const { data, error } = await client
      .from("sites")
      .update({
        client_id: input.clientId,
        name: input.name,
        address: input.address,
        city: input.city,
        lat: found ? found.lat : input.lat,
        lon: found ? found.lon : input.lon,
        version: input.version + 1,
      })
      .eq("id", id)
      .eq("version", input.version)
      .select("id,client_id,name,address,city,lat,lon,version")
      .maybeSingle();
    if (error) throw new AccessError(409, "No se pudo guardar la sede.");
    if (!data)
      throw new AccessError(
        409,
        "Otra persona ya cambió esta sede. Vuelve a consultar la lista.",
      );
    return reply({ sites: [data], message: "Sede actualizada." });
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
      .from("sites")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new AccessError(403, "No se pudo archivar.");
    if (!data)
      throw new AccessError(404, "La sede ya no existe o no tienes acceso.");
    return reply({ message: "Sede archivada. Puedes restaurarla desde Papelera." });
  } catch (error) {
    return failure(error);
  }
}
