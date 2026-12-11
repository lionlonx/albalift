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
const update = z
  .object({
    title: z.string().min(1).max(140),
    kind: z.enum(["Repuesto", "Aprobación", "Tarea"]),
    dueDate: z.string().nullable().default(null),
    status: z.enum(["Abierto", "Resuelto"]),
    notes: z.string().max(500).default(""),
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
    const { data, error } = await client
      .from("pending_items")
      .update({
        title: input.title,
        kind: input.kind,
        due_date: input.dueDate,
        status: input.status,
        notes: input.notes,
        assignee: input.assignee,
        version: input.version + 1,
      })
      .eq("id", id)
      .eq("version", input.version)
      .select("id,forklift_id,title,kind,due_date,status,notes,assignee,version")
      .maybeSingle();
    if (error) throw new AccessError(409, "No se pudo guardar el pendiente.");
    if (!data)
      throw new AccessError(
        409,
        "Otra persona ya cambió este pendiente. Vuelve a consultar la lista.",
      );
    return reply({ items: [data], message: "Pendiente actualizado." });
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
      .from("pending_items")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new AccessError(403, "No se pudo eliminar.");
    if (!data)
      throw new AccessError(
        404,
        "El pendiente ya no existe o no tienes acceso.",
      );
    return reply({ message: "Pendiente eliminado." });
  } catch (error) {
    return failure(error);
  }
}
