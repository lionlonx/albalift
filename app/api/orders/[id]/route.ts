import { z } from "zod";
import {
  failure,
  reply,
  userClient,
  assertOrigin,
  readBody,
  AccessError,
} from "@/lib/server/auth";
import {
  statusEnum,
  answerSchema,
  orderFields,
  orderFieldsWithOrg,
  allowedTransitions,
} from "@/lib/server/order-shared";
import { recomputeStop } from "@/lib/server/downtime";
import { notifyUrgent } from "@/lib/server/notify";
export const dynamic = "force-dynamic";
const update = z
  .object({
    status: statusEnum,
    answers: z.array(answerSchema),
    notes: z.string().max(500).default(""),
    parts: z.string().max(300).default(""),
    cost: z.number().nonnegative().nullable().default(null),
    waitReason: z.string().max(300).default(""),
    assignee: z.string().max(120).default(""),
    due: z.string().nullable().default(null),
    version: z.number().int().min(1),
  })
  .strict();
type Task = { id: string; name: string; critical: boolean };
type Answer = { taskId: string; result: string; note: string };
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const { client, user } = await userClient();
    const { id } = await context.params;
    const input = update.parse(await readBody(request));
    const { data: current, error: readError } = await client
      .from("work_orders")
      .select(orderFieldsWithOrg)
      .eq("id", id)
      .maybeSingle();
    if (readError || !current)
      throw new AccessError(404, "La orden ya no existe o no tienes acceso.");
    if (current.version !== input.version)
      throw new AccessError(
        409,
        "Otra persona ya cambió esta orden. Vuelve a consultar la lista.",
      );
    if (!["Borrador", "Programada", "En curso", "En espera"].includes(current.status))
      throw new AccessError(409, "La orden ya está cerrada.");
    if (!allowedTransitions[current.status]?.includes(input.status))
      throw new AccessError(
        409,
        "Transición no permitida. Inicia o reanuda la orden primero.",
      );
    const tasks = current.tasks as Task[];
    if (
      input.answers.length !== tasks.length ||
      tasks.some((t) => input.answers.filter((x) => x.taskId === t.id).length !== 1)
    )
      throw new AccessError(400, "Checklist incompleto.");
    if (["En espera", "Cancelada"].includes(input.status) && !input.waitReason.trim())
      throw new AccessError(400, "Indica el motivo antes de cambiar el estado.");
    const patch: Record<string, unknown> = {
      status: input.status,
      answers: input.answers,
      notes: input.notes,
      parts: input.parts,
      cost: input.cost,
      wait_reason: input.waitReason,
      assignee: input.assignee,
      due: input.due,
      version: input.version + 1,
    };
    if (input.status === "En curso" && !current.started_at)
      patch.started_at = new Date().toISOString();
    let closeHours: number | null = null;
    if (input.status === "Completada") {
      if (input.answers.some((x) => x.result === "Pendiente"))
        throw new AccessError(400, "Completa el checklist antes de cerrar.");
      if (
        input.answers.some(
          (x) => x.result === "No aplica" && x.note.trim().length < 5,
        )
      )
        throw new AccessError(400, "Justifica cada 'No aplica' con al menos 5 caracteres.");
      const { data: eq } = await client
        .from("forklifts")
        .select("hours_accumulated,code,brand,model")
        .eq("id", current.forklift_id)
        .maybeSingle();
      closeHours = eq?.hours_accumulated ?? null;
      patch.closed_at = new Date().toISOString();
      patch.close_hours = closeHours;
      patch.closed_by = user.email ?? "Usuario";
      patch.snapshot = {
        code: eq?.code,
        brand: eq?.brand,
        model: eq?.model,
        title: current.title,
        type: current.type,
        at: patch.closed_at,
        hours: closeHours,
        tasks,
        answers: input.answers,
        assignee: input.assignee,
        closedBy: patch.closed_by,
        notes: input.notes,
        parts: input.parts,
        cost: input.cost,
      };
    }
    const { data, error } = await client
      .from("work_orders")
      .update(patch)
      .eq("id", id)
      .eq("version", input.version)
      .select(orderFields)
      .maybeSingle();
    if (error) throw new AccessError(409, "No se pudo guardar la orden.");
    if (!data)
      throw new AccessError(
        409,
        "Otra persona ya cambió esta orden. Vuelve a consultar la lista.",
      );
    if (input.status === "Completada" && closeHours !== null) {
      const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
      for (const ans of input.answers as Answer[]) {
        const task = tasks.find((t) => t.id === ans.taskId);
        if (!task) continue;
        if (ans.result === "Cumple" && (current.plan_ids as string[]).includes(task.id))
          await client
            .from("maintenance_plans")
            .update({ base_hours: closeHours, last_done_at: today })
            .eq("id", task.id);
        if (ans.result === "No cumple") {
          const { data: openDup } = await client
            .from("issues")
            .select("id")
            .eq("forklift_id", current.forklift_id)
            .eq("title", task.name)
            .eq("status", "Abierta")
            .maybeSingle();
          if (!openDup)
            await client.from("issues").insert({
              org_id: current.org_id,
              forklift_id: current.forklift_id,
              title: task.name,
              critical: task.critical,
              status: "Abierta",
              resolution: "",
              evidence: ans.note || `Detectado en orden · ${current.title}`,
              assignee: input.assignee,
            });
        }
      }
    }
    if (["En curso", "Completada", "Cancelada"].includes(input.status))
      await recomputeStop(client, current.forklift_id as string);
    if (input.status === "Completada") await notifyUrgent(client, current.org_id as string);
    return reply({ orders: [data], message: `Orden actualizada · ${input.status}.` });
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
      .from("work_orders")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new AccessError(403, "No se pudo eliminar.");
    if (!data)
      throw new AccessError(404, "La orden ya no existe o no tienes acceso.");
    return reply({ message: "Orden eliminada." });
  } catch (error) {
    return failure(error);
  }
}
