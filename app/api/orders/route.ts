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
import {
  priorityEnum,
  typeEnum,
  orderFields,
} from "@/lib/server/order-shared";
export const dynamic = "force-dynamic";
const orderInput = z
  .object({
    forkliftId: z.string().uuid(),
    title: z.string().min(1).max(140),
    type: typeEnum.default("Correctivo"),
    status: z.enum(["Borrador", "Programada"]).default("Programada"),
    priority: priorityEnum.default("Media"),
    assignee: z.string().max(120).default(""),
    due: z.string().nullable().default(null),
    requiresDowntime: z.boolean().default(false),
    planIds: z.array(z.string().uuid()).max(20).default([]),
    notes: z.string().max(500).default(""),
  })
  .strict();
export async function GET() {
  try {
    const { client } = await userClient();
    const { data, error } = await client
      .from("work_orders")
      .select(orderFields)
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ orders: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { client: db, user } = await userClient();
    const input = orderInput.parse(await readBody(request));
    const org = await activeOrgId(db, user.id);
    let tasks: { id: string; name: string; critical: boolean }[] = [];
    if (input.planIds.length) {
      const { data: plans, error: planError } = await db
        .from("maintenance_plans")
        .select("id,task,critical")
        .eq("forklift_id", input.forkliftId)
        .in("id", input.planIds);
      if (planError || !plans?.length)
        throw new AccessError(400, "No se pudieron cargar los planes seleccionados.");
      const { data: clashes } = await db
        .from("work_orders")
        .select("id,plan_ids")
        .eq("forklift_id", input.forkliftId)
        .in("status", ["Borrador", "Programada", "En curso", "En espera"]);
      if (
        clashes?.some((o) =>
          (o.plan_ids as string[]).some((id) => input.planIds.includes(id)),
        )
      )
        throw new AccessError(
          409,
          "Ya hay una orden activa para alguna de las tareas seleccionadas.",
        );
      tasks = plans.map((p) => ({ id: p.id, name: p.task, critical: p.critical }));
    } else {
      tasks = [{ id: crypto.randomUUID(), name: input.title, critical: false }];
    }
    const answers = tasks.map((t) => ({ taskId: t.id, result: "Pendiente", note: "" }));
    const { data, error } = await db
      .from("work_orders")
      .insert({
        org_id: org,
        forklift_id: input.forkliftId,
        title: input.title,
        type: input.type,
        status: input.status,
        priority: input.priority,
        assignee: input.assignee,
        due: input.due,
        requires_downtime: input.requiresDowntime,
        plan_ids: input.planIds,
        tasks,
        answers,
        notes: input.notes,
      })
      .select(orderFields)
      .single();
    if (error)
      throw new AccessError(
        409,
        `No se pudo crear la orden: ${error.message} (${error.code ?? "sin código"})`,
      );
    return reply({ orders: [data], message: "Orden creada sin cambiar la disponibilidad." });
  } catch (error) {
    return failure(error);
  }
}
