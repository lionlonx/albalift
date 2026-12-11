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
const fields =
  "id,forklift_id,task,interval_hours,interval_days,last_done_at,base_hours,critical,template_name,template_version,evidence,notes,version";
const planInput = z
  .object({
    forkliftId: z.string().uuid(),
    task: z.string().min(1).max(120),
    intervalHours: z.number().int().positive().nullable().default(null),
    intervalDays: z.number().int().positive().nullable().default(null),
    lastDoneAt: z.string().nullable().default(null),
    baseHours: z.number().nonnegative().nullable().default(null),
    critical: z.boolean().default(false),
    notes: z.string().max(500).default(""),
  })
  .strict();
export async function GET() {
  try {
    const { client } = await userClient();
    const { data, error } = await client
      .from("maintenance_plans")
      .select(fields)
      .limit(300);
    if (error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ plans: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { client: db, user } = await userClient();
    const input = planInput.parse(await readBody(request));
    const org = await activeOrgId(db, user.id);
    const { data, error } = await db
      .from("maintenance_plans")
      .insert({
        org_id: org,
        forklift_id: input.forkliftId,
        task: input.task,
        interval_hours: input.intervalHours,
        interval_days: input.intervalDays,
        last_done_at: input.lastDoneAt,
        base_hours: input.baseHours,
        critical: input.critical,
        notes: input.notes,
      })
      .select(fields)
      .single();
    if (error)
      throw new AccessError(
        409,
        `No se pudo crear el plan: ${error.message} (${error.code ?? "sin código"})`,
      );
    return reply({ plans: [data], message: "Plan creado." });
  } catch (error) {
    return failure(error);
  }
}
