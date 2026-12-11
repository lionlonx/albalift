import { z } from "zod";
import {
  failure,
  reply,
  userClient,
  assertOrigin,
  readBody,
  AccessError,
} from "@/lib/server/auth";
import { templateInput } from "@/lib/server/template-shared";
export const dynamic = "force-dynamic";
const fields = "id,name,version,energy,source,approved_by,tasks";
const update = templateInput.extend({ version: z.number().int().min(1) });
// Editar una plantilla crea una nueva versión; los planes ya asignados
// conservan la versión con la que se crearon.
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
      .from("maintenance_templates")
      .update({
        name: input.name,
        energy: input.energy,
        source: input.source,
        approved_by: input.approvedBy,
        tasks: input.tasks,
        version: input.version + 1,
      })
      .eq("id", id)
      .eq("version", input.version)
      .select(fields)
      .maybeSingle();
    if (error) throw new AccessError(409, "No se pudo guardar la plantilla.");
    if (!data)
      throw new AccessError(409, "Otra persona ya cambió esta plantilla. Vuelve a consultar la lista.");
    return reply({ templates: [data], message: `Plantilla actualizada · versión ${data.version}.` });
  } catch (error) {
    return failure(error);
  }
}
