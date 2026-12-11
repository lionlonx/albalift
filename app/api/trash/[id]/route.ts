import {
  failure,
  reply,
  userClient,
  assertOrigin,
  AccessError,
} from "@/lib/server/auth";
export const dynamic = "force-dynamic";
// Restaura un registro archivado: POST /api/trash/[id]?kind=equipment|clients|sites
// Invariante 10: restaurar valida dependencias (una sede exige su cliente activo).
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const { client } = await userClient();
    const { id } = await context.params;
    const kind = new URL(request.url).searchParams.get("kind") ?? "equipment";
    if (kind === "sites") {
      const { data: site } = await client
        .from("sites")
        .select("client_id")
        .eq("id", id)
        .maybeSingle();
      if (!site) throw new AccessError(404, "La sede ya no existe o no tienes acceso.");
      if (site.client_id) {
        const { data: owner } = await client
          .from("clients")
          .select("archived_at")
          .eq("id", site.client_id)
          .maybeSingle();
        if (owner?.archived_at)
          throw new AccessError(409, "Restaura primero el cliente de esta sede.");
      }
    }
    if (kind === "equipment") {
      const { data: eq } = await client
        .from("forklifts")
        .select("site_id")
        .eq("id", id)
        .maybeSingle();
      if (eq?.site_id) {
        const { data: site } = await client
          .from("sites")
          .select("archived_at")
          .eq("id", eq.site_id)
          .maybeSingle();
        if (site?.archived_at)
          throw new AccessError(409, "Restaura primero la sede de este equipo.");
      }
    }
    const table = kind === "clients" ? "clients" : kind === "sites" ? "sites" : "forklifts";
    const { data, error } = await client
      .from(table)
      .update({ archived_at: null })
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new AccessError(403, "No se pudo restaurar.");
    if (!data) throw new AccessError(404, "El registro ya no existe o no tienes acceso.");
    return reply({ message: "Registro restaurado." });
  } catch (error) {
    return failure(error);
  }
}
