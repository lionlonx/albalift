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
const input = z
  .object({
    forkliftId: z.string().uuid(),
    baseHours: z.number().nonnegative().nullable().default(null),
    baseDate: z.string().nullable().default(null),
  })
  .strict();
const task = z.object({
  id: z.string(),
  name: z.string(),
  hours: z.number().nullable(),
  days: z.number().nullable(),
  critical: z.boolean(),
});
// Asignar crea un plan por tarea desde la línea base declarada. Sin base, el
// vencimiento queda "Sin datos": no se inventa un calendario.
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const { client, user } = await userClient();
    const { id } = await context.params;
    const body = input.parse(await readBody(request));
    const org = await activeOrgId(client, user.id);
    const { data: tpl, error } = await client
      .from("maintenance_templates")
      .select("name,version,tasks")
      .eq("id", id)
      .maybeSingle();
    if (error || !tpl) throw new AccessError(404, "La plantilla ya no existe.");
    const tasks = z.array(task).parse(tpl.tasks);
    const { data: existing } = await client
      .from("maintenance_plans")
      .select("task")
      .eq("forklift_id", body.forkliftId);
    const have = new Set((existing ?? []).map((p) => p.task.toLowerCase()));
    const fresh = tasks.filter((t) => !have.has(t.name.toLowerCase()));
    if (!fresh.length) throw new AccessError(409, "Este equipo ya tiene todas las tareas de la plantilla.");
    const rows = fresh.map((t) => ({
      org_id: org,
      forklift_id: body.forkliftId,
      task: t.name,
      interval_hours: t.hours,
      interval_days: t.days,
      last_done_at: body.baseDate,
      base_hours: body.baseHours,
      critical: t.critical,
      template_name: tpl.name,
      template_version: tpl.version,
      evidence: "Línea base declarada al asignar",
    }));
    const { error: insertError } = await client.from("maintenance_plans").insert(rows);
    if (insertError) throw new AccessError(409, `No se pudo asignar: ${insertError.message}`);
    return reply({ message: `${rows.length} tareas asignadas al equipo.` });
  } catch (error) {
    return failure(error);
  }
}
