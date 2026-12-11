import { z } from "zod";
import {
  failure,
  reply,
  userClient,
  assertOrigin,
  readBody,
  AccessError,
} from "@/lib/server/auth";
export const dynamic = "force-dynamic";
const fields =
  "id,forklift_id,task,interval_hours,interval_days,last_done_at,base_hours,critical,template_name,template_version,evidence,notes,version";
const update = z
  .object({
    task: z.string().min(1).max(120),
    intervalHours: z.number().int().positive().nullable().default(null),
    intervalDays: z.number().int().positive().nullable().default(null),
    lastDoneAt: z.string().nullable().default(null),
    baseHours: z.number().nonnegative().nullable().default(null),
    critical: z.boolean().default(false),
    notes: z.string().max(500).default(""),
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
      .from("maintenance_plans")
      .update({
        task: input.task,
        interval_hours: input.intervalHours,
        interval_days: input.intervalDays,
        last_done_at: input.lastDoneAt,
        base_hours: input.baseHours,
        critical: input.critical,
        notes: input.notes,
        version: input.version + 1,
      })
      .eq("id", id)
      .eq("version", input.version)
      .select(fields)
      .maybeSingle();
    if (error) throw new AccessError(409, "No se pudo guardar el plan.");
    if (!data)
      throw new AccessError(
        409,
        "Otra persona ya cambió este plan. Vuelve a consultar la lista.",
      );
    return reply({ plans: [data], message: "Plan actualizado." });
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
      .from("maintenance_plans")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new AccessError(403, "No se pudo eliminar.");
    if (!data)
      throw new AccessError(404, "El plan ya no existe o no tienes acceso.");
    return reply({ message: "Plan eliminado." });
  } catch (error) {
    return failure(error);
  }
}
