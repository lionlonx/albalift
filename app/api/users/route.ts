import {
  failure,
  reply,
  userClient,
  activeOrgId,
  AccessError,
} from "@/lib/server/auth";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { client, user } = await userClient();
    const org = await activeOrgId(client, user.id);
    const { data, error } = await client.rpc("app_list_members", {
      target_org: org,
    });
    if (error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ members: data });
  } catch (error) {
    return failure(error);
  }
}
