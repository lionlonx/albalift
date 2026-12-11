import { failure, reply, userClient, AccessError } from "@/lib/server/auth";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { client } = await userClient();
    const [equipment, clients, sites] = await Promise.all([
      client
        .from("forklifts")
        .select("id,code,brand,model,archived_at")
        .not("archived_at", "is", null)
        .order("archived_at", { ascending: false })
        .limit(200),
      client
        .from("clients")
        .select("id,name,archived_at")
        .not("archived_at", "is", null)
        .order("archived_at", { ascending: false })
        .limit(200),
      client
        .from("sites")
        .select("id,name,archived_at")
        .not("archived_at", "is", null)
        .order("archived_at", { ascending: false })
        .limit(200),
    ]);
    if (equipment.error || clients.error || sites.error)
      throw new AccessError(403, "Acceso no disponible.");
    return reply({
      items: [
        ...(equipment.data ?? []).map((e) => ({
          id: e.id,
          kind: "equipment",
          label: `${e.code} · ${e.brand} ${e.model}`,
          archived_at: e.archived_at,
        })),
        ...(clients.data ?? []).map((c) => ({
          id: c.id,
          kind: "clients",
          label: c.name,
          archived_at: c.archived_at,
        })),
        ...(sites.data ?? []).map((s) => ({
          id: s.id,
          kind: "sites",
          label: s.name,
          archived_at: s.archived_at,
        })),
      ].sort((a, b) => b.archived_at.localeCompare(a.archived_at)),
    });
  } catch (error) {
    return failure(error);
  }
}
