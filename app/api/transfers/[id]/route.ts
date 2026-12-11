import {
  failure,
  reply,
  userClient,
  activeOrgId,
  assertOrigin,
  AccessError,
} from "@/lib/server/auth";
export const dynamic = "force-dynamic";
// Confirma recepción. Sin cuerpo JSON: solo POST /api/transfers/[id].
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const { client, user } = await userClient();
    const { id } = await context.params;
    const org = await activeOrgId(client, user.id);
    const { error } = await client.rpc("app_receive_transfer", {
      target_org: org,
      target_transfer: id,
    });
    if (error)
      throw new AccessError(
        409,
        "No se pudo confirmar la recepción (puede que ya esté recibido).",
      );
    return reply({ message: "Recepción confirmada." });
  } catch (error) {
    return failure(error);
  }
}
