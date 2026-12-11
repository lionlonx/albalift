import type { newClient } from "@/lib/server/auth";
// Invariante 2: una OT programada no implica parada; solo una intervención
// iniciada que requiere parada, o una falla crítica abierta, detiene el
// equipo. Invariante 4: una falla crítica solo se libera al resolverla;
// cerrar otra OT no la libera. Este helper recalcula el estado a partir de
// las causas activas reales, en vez de dejar que cada endpoint lo declare.
export async function recomputeStop(
  client: ReturnType<typeof newClient>,
  forkliftId: string,
) {
  const [orders, issues] = await Promise.all([
    client
      .from("work_orders")
      .select("id")
      .eq("forklift_id", forkliftId)
      .eq("status", "En curso")
      .eq("requires_downtime", true)
      .limit(1),
    client
      .from("issues")
      .select("id")
      .eq("forklift_id", forkliftId)
      .eq("status", "Abierta")
      .eq("critical", true)
      .limit(1),
  ]);
  const stopped = !!orders.data?.length || !!issues.data?.length;
  if (stopped) {
    await client
      .from("forklifts")
      .update({ condition: "Fuera de servicio" })
      .eq("id", forkliftId)
      .neq("condition", "Fuera de servicio");
  } else {
    await client
      .from("forklifts")
      .update({ condition: "Operativo" })
      .eq("id", forkliftId)
      .eq("condition", "Fuera de servicio");
  }
}
