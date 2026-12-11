import { planStatus, type PlanStatus } from "@/lib/real-app/status";
type Plan = {
  forklift_id: string;
  interval_hours: number | null;
  interval_days: number | null;
  last_done_at: string | null;
  base_hours: number | null;
};
const worstFirst: PlanStatus[] = ["Vencido", "Sin datos", "Próximo", "Al día"];
// Estado de mantenimiento de un equipo: el peor entre sus planes.
export function maintenanceOf(equipmentId: string, hours: number, plans: Plan[]): PlanStatus {
  const own = plans.filter((p) => p.forklift_id === equipmentId);
  if (!own.length) return "Sin datos";
  const statuses = own.map((p) => planStatus(p, hours));
  return worstFirst.find((s) => statuses.includes(s)) ?? "Al día";
}
// Invariantes 2 y 4: solo una falla crítica abierta bloquea; solo una orden
// en curso con parada pone "En intervención"; una programada no cambia nada.
export function conditionOf(
  e: { id: string; condition: string },
  issues: { forklift_id: string; status: string; critical: boolean }[],
  orders: { forklift_id: string; status: string; requires_downtime: boolean }[],
): string {
  if (issues.some((i) => i.forklift_id === e.id && i.status === "Abierta" && i.critical)) return "Bloqueado";
  if (orders.some((o) => o.forklift_id === e.id && o.status === "En curso" && o.requires_downtime))
    return "En intervención";
  return e.condition === "Fuera de servicio" ? "Fuera de servicio" : "Operativo";
}
