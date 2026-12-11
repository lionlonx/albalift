import {
  failure,
  reply,
  userClient,
  activeOrgId,
  assertOrigin,
  readBody,
  AccessError,
} from "@/lib/server/auth";
import { templateInput } from "@/lib/server/template-shared";
export const dynamic = "force-dynamic";
const fields = "id,name,version,energy,source,approved_by,tasks";
export async function GET() {
  try {
    const { client } = await userClient();
    const { data, error } = await client
      .from("maintenance_templates")
      .select(fields)
      .order("created_at", { ascending: true })
      .limit(100);
    if (error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ templates: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { client, user } = await userClient();
    const input = templateInput.parse(await readBody(request));
    const org = await activeOrgId(client, user.id);
    const { data, error } = await client
      .from("maintenance_templates")
      .insert({
        org_id: org,
        name: input.name,
        energy: input.energy,
        source: input.source,
        approved_by: input.approvedBy,
        tasks: input.tasks,
      })
      .select(fields)
      .single();
    if (error) throw new AccessError(409, `No se pudo crear la plantilla: ${error.message}`);
    return reply({ templates: [data], message: "Plantilla creada." });
  } catch (error) {
    return failure(error);
  }
}
