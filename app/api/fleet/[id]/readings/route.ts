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
import { notifyUrgent } from "@/lib/server/notify";
export const dynamic = "force-dynamic";
const readingInput = z
  .object({
    value: z.number().nonnegative(),
    observedAt: z.string().nullable().default(null),
  })
  .strict();
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { client } = await userClient();
    const { id } = await context.params;
    const { data, error } = await client
      .from("hour_readings")
      .select("id,value,observed_at,created_at")
      .eq("forklift_id", id)
      .order("observed_at", { ascending: false })
      .limit(50);
    if (error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ readings: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const { client, user } = await userClient();
    const { id } = await context.params;
    const input = readingInput.parse(await readBody(request));
    const org = await activeOrgId(client, user.id);
    const current = await client
      .from("forklifts")
      .select("hours_accumulated")
      .eq("id", id)
      .maybeSingle();
    if (!current.data)
      throw new AccessError(404, "El equipo no existe o no tienes acceso.");
    if (input.value < Number(current.data.hours_accumulated))
      throw new AccessError(
        400,
        `La lectura no puede ser menor a la actual (${current.data.hours_accumulated} h).`,
      );
    const { data, error } = await client
      .from("hour_readings")
      .insert({
        org_id: org,
        forklift_id: id,
        value: input.value,
        observed_at: input.observedAt ?? new Date().toISOString(),
        author: user.id,
      })
      .select("id,value,observed_at,created_at")
      .single();
    if (error)
      throw new AccessError(
        409,
        `No se pudo registrar la lectura: ${error.message} (${error.code ?? "sin código"})`,
      );
    const update = await client
      .from("forklifts")
      .update({ hours_accumulated: input.value })
      .eq("id", id);
    if (update.error)
      throw new AccessError(409, "No se pudo actualizar el horómetro.");
    await notifyUrgent(client, org);
    return reply({ readings: [data], message: "Lectura registrada." });
  } catch (error) {
    return failure(error);
  }
}
