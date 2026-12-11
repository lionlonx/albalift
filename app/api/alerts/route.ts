import { failure, reply, userClient, activeOrgId } from "@/lib/server/auth";
import { notifyUrgent } from "@/lib/server/notify";
import { collectAlerts } from "@/lib/server/alerts";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { client, user } = await userClient();
    const alerts = await collectAlerts(client);
    if (alerts.some((a) => a.severity === "danger")) await notifyUrgent(client, await activeOrgId(client, user.id));
    return reply({ alerts });
  } catch (error) {
    return failure(error);
  }
}
