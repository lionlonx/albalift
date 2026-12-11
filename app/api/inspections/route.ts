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
const fields = "id,forklift_id,answers,notes,author,created_at";
const answer = z.object({
  name: z.string().min(1).max(120),
  result: z.enum(["Cumple", "No cumple", "No aplica"]),
  critical: z.boolean(),
  note: z.string().max(300),
});
const input = z
  .object({
    forkliftId: z.string().uuid(),
    answers: z.array(answer).min(1).max(30),
    notes: z.string().max(500).default(""),
  })
  .strict();
export async function GET() {
  try {
    const { client } = await userClient();
    const { data, error } = await client
      .from("inspections")
      .select(fields)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ inspections: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { client, user } = await userClient();
    const body = input.parse(await readBody(request));
    if (body.answers.some((a) => a.result !== "Cumple" && a.note.trim().length < 5))
      throw new AccessError(400, "Justifica los ítems no conformes o no aplicables.");
    const org = await activeOrgId(client, user.id);
    const author = user.email ?? "Usuario";
    const { data, error } = await client
      .from("inspections")
      .insert({
        org_id: org,
        forklift_id: body.forkliftId,
        answers: body.answers,
        notes: body.notes,
        author,
      })
      .select(fields)
      .single();
    if (error) throw new AccessError(409, `No se pudo guardar la inspección: ${error.message}`);
    let opened = 0;
    let critical = false;
    for (const a of body.answers.filter((x) => x.result === "No cumple")) {
      const { data: dup } = await client
        .from("issues")
        .select("id")
        .eq("forklift_id", body.forkliftId)
        .eq("title", a.name)
        .eq("status", "Abierta")
        .maybeSingle();
      if (dup) continue;
      const { error: issueError } = await client.from("issues").insert({
        org_id: org,
        forklift_id: body.forkliftId,
        title: a.name,
        critical: a.critical,
        status: "Abierta",
        evidence: a.note,
        assignee: author,
      });
      if (!issueError) {
        opened++;
        if (a.critical) critical = true;
      }
    }
    if (critical) {
      await recomputeStop(client, body.forkliftId);
      await notifyUrgent(client, org);
    }
    return reply({
      inspections: [data],
      message: `Inspección registrada · ${opened} hallazgos abiertos.`,
    });
  } catch (error) {
    return failure(error);
  }
}
