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
const update = z
  .object({
    role: z.enum(["owner", "admin", "advisor", "support"]),
    active: z.boolean(),
  })
  .strict();
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const { client, user } = await userClient();
    const { id } = await context.params;
    const input = update.parse(await readBody(request));
    const org = await activeOrgId(client, user.id);
    const { error } = await client.rpc("app_set_member", {
      target_org: org,
      target_user: id,
      new_role: input.role,
      new_active: input.active,
    });
    if (error)
      throw new AccessError(
        409,
        "No se pudo actualizar (recuerda que solo puede haber un owner activo).",
      );
    return reply({ message: "Usuario actualizado." });
  } catch (error) {
    return failure(error);
  }
}
