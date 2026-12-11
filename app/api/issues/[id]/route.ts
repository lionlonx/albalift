import { z } from "zod";
import {
  failure,
  reply,
  userClient,
  assertOrigin,
  readBody,
  AccessError,
} from "@/lib/server/auth";
import { recomputeStop } from "@/lib/server/downtime";
export const dynamic = "force-dynamic";
const fields = "id,forklift_id,title,critical,status,resolution,evidence,assignee,version,created_at";
const update = z
  .object({
    title: z.string().min(1).max(140),
    critical: z.boolean(),
    status: z.enum(["Abierta", "Resuelta"]),
    resolution: z.string().max(500).default(""),
    evidence: z.string().max(300).default(""),
    assignee: z.string().max(120).default(""),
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
    if (input.status === "Resuelta" && !input.resolution.trim())
      throw new AccessError(
        400,
        "Escribe la resolución (con evidencia) antes de marcarla como resuelta.",
      );
    const { data, error } = await client
      .from("issues")
      .update({
        title: input.title,
        critical: input.critical,
        status: input.status,
        resolution: input.resolution,
        evidence: input.evidence,
        assignee: input.assignee,
        version: input.version + 1,
      })
      .eq("id", id)
      .eq("version", input.version)
      .select(fields)
      .maybeSingle();
    if (error) throw new AccessError(409, "No se pudo guardar la incidencia.");
    if (!data)
      throw new AccessError(
        409,
        "Otra persona ya cambió esta incidencia. Vuelve a consultar la lista.",
      );
    if (input.critical) await recomputeStop(client, data.forklift_id as string);
    return reply({ issues: [data], message: "Incidencia actualizada." });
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
      .from("issues")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new AccessError(403, "No se pudo eliminar.");
    if (!data)
      throw new AccessError(
        404,
        "La incidencia ya no existe o no tienes acceso.",
      );
    return reply({ message: "Incidencia eliminada." });
  } catch (error) {
    return failure(error);
  }
}
