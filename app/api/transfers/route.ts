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
export const dynamic = "force-dynamic";
const transferInput = z
  .object({
    forkliftId: z.string().uuid(),
    fromSiteId: z.string().uuid().nullable().default(null),
    toSiteId: z.string().uuid(),
    reason: z.string().min(1).max(200),
  })
  .strict();
export async function GET() {
  try {
    const { client } = await userClient();
    const { data, error } = await client
      .from("transfers")
      .select(
        "id,forklift_id,from_site_id,to_site_id,started_at,received_at,reason",
      )
      .order("started_at", { ascending: false })
      .limit(200);
    if (error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ transfers: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { client: db, user } = await userClient();
    const input = transferInput.parse(await readBody(request));
    const org = await activeOrgId(db, user.id);
    if (input.fromSiteId === input.toSiteId)
      throw new AccessError(400, "Selecciona una sede de destino diferente.");
    const { data, error } = await db
      .from("transfers")
      .insert({
        org_id: org,
        forklift_id: input.forkliftId,
        from_site_id: input.fromSiteId,
        to_site_id: input.toSiteId,
        reason: input.reason,
      })
      .select(
        "id,forklift_id,from_site_id,to_site_id,started_at,received_at,reason",
      )
      .single();
    if (error) throw new AccessError(409, "No se pudo registrar la salida.");
    return reply({ transfers: [data], message: "Salida registrada." });
  } catch (error) {
    return failure(error);
  }
}
