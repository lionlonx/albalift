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
const fields = "id,forklift_ids,created_by,created_at,undone_at";
const input = z.object({ forkliftIds: z.array(z.string().uuid()).min(1).max(500) }).strict();
export async function GET() {
  try {
    const { client } = await userClient();
    const { data, error } = await client
      .from("import_batches")
      .select(fields)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ imports: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { client, user } = await userClient();
    const body = input.parse(await readBody(request));
    const org = await activeOrgId(client, user.id);
    const { data, error } = await client
      .from("import_batches")
      .insert({ org_id: org, forklift_ids: body.forkliftIds, created_by: user.email ?? "" })
      .select(fields)
      .single();
    if (error) throw new AccessError(409, `No se pudo registrar la importación: ${error.message}`);
    return reply({ imports: [data] });
  } catch (error) {
    return failure(error);
  }
}
