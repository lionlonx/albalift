// Estado de una tarea de mantenimiento, simplificado frente al motor
// completo de la demo (sin segmentos por cambio de contador).
export type PlanStatus = "Vencido" | "Próximo" | "Al día" | "Sin datos";
export function planStatus(
  plan: {
    interval_hours: number | null;
    interval_days: number | null;
    last_done_at: string | null;
    base_hours: number | null;
  },
  currentHours: number,
  today = new Date(),
): PlanStatus {
  if (!plan.last_done_at && plan.base_hours === null) return "Sin datos";
  const hoursTarget =
    plan.interval_hours !== null && plan.base_hours !== null
      ? plan.base_hours + plan.interval_hours
      : null;
  const dateTarget =
    plan.interval_days !== null && plan.last_done_at
      ? addDays(plan.last_done_at, plan.interval_days)
      : null;
  if (plan.interval_hours !== null && hoursTarget === null) return "Sin datos";
  if (plan.interval_days !== null && dateTarget === null) return "Sin datos";
  if (hoursTarget !== null && currentHours >= hoursTarget) return "Vencido";
  if (dateTarget !== null && today >= dateTarget) return "Vencido";
  if (hoursTarget !== null && hoursTarget - currentHours <= 50) return "Próximo";
  if (dateTarget !== null && daysBetween(today, dateTarget) <= 7) return "Próximo";
  return "Al día";
}
function addDays(iso: string, days: number) {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d;
}
function daysBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}
