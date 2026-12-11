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
import { recomputeStop } from "@/lib/server/downtime";
import { notifyUrgent } from "@/lib/server/notify";
export const dynamic = "force-dynamic";
const fields = "id,forklift_id,title,critical,status,resolution,evidence,assignee,version,created_at";
const issueInput = z
  .object({
    forkliftId: z.string().uuid(),
    title: z.string().min(1).max(140),
    critical: z.boolean().default(false),
    evidence: z.string().max(300).default(""),
    assignee: z.string().max(120).default(""),
  })
  .strict();
export async function GET() {
  try {
    const { client } = await userClient();
    const { data, error } = await client
      .from("issues")
      .select(fields)
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ issues: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { client: db, user } = await userClient();
    const input = issueInput.parse(await readBody(request));
    const org = await activeOrgId(db, user.id);
    const { data, error } = await db
      .from("issues")
      .insert({
        org_id: org,
        forklift_id: input.forkliftId,
        title: input.title,
        critical: input.critical,
        evidence: input.evidence,
        assignee: input.assignee,
      })
      .select(fields)
      .single();
    if (error) throw new AccessError(409, `No se pudo crear la incidencia: ${error.message} (${error.code ?? "sin código"})`);
    if (input.critical) {
      await recomputeStop(db, input.forkliftId);
      await notifyUrgent(db, org);
    }
    return reply({ issues: [data], message: "Incidencia creada." });
  } catch (error) {
    return failure(error);
  }
}
