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
const kindEnum = z.enum(["Repuesto", "Aprobación", "Tarea"]);
const itemInput = z
  .object({
    forkliftId: z.string().uuid().nullable().default(null),
    title: z.string().min(1).max(140),
    kind: kindEnum.default("Tarea"),
    dueDate: z.string().nullable().default(null),
    notes: z.string().max(500).default(""),
    assignee: z.string().max(120).default(""),
  })
  .strict();
export async function GET() {
  try {
    const { client } = await userClient();
    const { data, error } = await client
      .from("pending_items")
      .select("id,forklift_id,title,kind,due_date,status,notes,assignee,version")
      .limit(300);
    if (error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ items: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { client: db, user } = await userClient();
    const input = itemInput.parse(await readBody(request));
    const org = await activeOrgId(db, user.id);
    const { data, error } = await db
      .from("pending_items")
      .insert({
        org_id: org,
        forklift_id: input.forkliftId,
        title: input.title,
        kind: input.kind,
        due_date: input.dueDate,
        notes: input.notes,
        assignee: input.assignee,
      })
      .select("id,forklift_id,title,kind,due_date,status,notes,assignee,version")
      .single();
    if (error) throw new AccessError(409, `No se pudo crear el pendiente: ${error.message} (${error.code ?? "sin código"})`);
    return reply({ items: [data], message: "Pendiente creado." });
  } catch (error) {
    return failure(error);
  }
}
