import { z } from "zod";
import {
  failure,
  reply,
  userClient,
  activeOrgId,
  assertOrigin,
  readBody,
  AccessError,
} from "@/lib/server/auth";
import { geocode } from "@/lib/server/geocode";
export const dynamic = "force-dynamic";
const siteInput = z
  .object({
    clientId: z.string().uuid().nullable().default(null),
    name: z.string().min(1).max(120),
    address: z.string().max(200).default(""),
    city: z.string().max(80).default(""),
    lat: z.number().min(-90).max(90).nullable().default(null),
    lon: z.number().min(-180).max(180).nullable().default(null),
  })
  .strict();
export async function GET() {
  try {
    const { client: db } = await userClient();
    const { data, error } = await db
      .from("sites")
      .select("id,client_id,name,address,city,lat,lon,version")
      .is("archived_at", null)
      .limit(200);
    if (error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ sites: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { client: db, user } = await userClient();
    const input = siteInput.parse(await readBody(request));
    const org = await activeOrgId(db, user.id);
    const found =
      input.lat === null || input.lon === null
        ? await geocode(input.address, input.city)
        : null;
    const lat = found ? found.lat : input.lat;
    const lon = found ? found.lon : input.lon;
    const { data, error } = await db
      .from("sites")
      .insert({
        org_id: org,
        client_id: input.clientId,
        name: input.name,
        address: input.address,
        city: input.city,
        lat,
        lon,
      })
      .select("id,client_id,name,address,city,lat,lon,version")
      .single();
    if (error) throw new AccessError(409, `No se pudo crear la sede: ${error.message} (${error.code ?? "sin código"})`);
    return reply({
      sites: [data],
      message:
        lat === null
          ? "Sede creada. No se encontró la dirección en el mapa; puedes escribir las coordenadas al editarla."
          : found?.approximate
            ? "Sede creada. La ubicación es aproximada (no se halló el número exacto); ajusta las coordenadas si lo necesitas."
            : "Sede creada y ubicada en el mapa.",
    });
  } catch (error) {
    return failure(error);
  }
}
