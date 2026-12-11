export type Condition = "Operativo" | "En intervención" | "Bloqueado";
export type PlanState = "Vencido" | "Próximo" | "Al día" | "Sin datos";
export type FleetItem = {
  id: string;
  code: string;
  brand: string;
  model: string;
  energy: string;
  capacity: number;
  serial: string;
  site: string;
  client: string;
  city: string;
  condition: Condition;
  logistics: "En sede" | "En tránsito" | "En bodega";
  commercial: "Asignado" | "Disponible";
  reading: number;
  readingAt: string;
  readingKnown: boolean;
  target: number | null;
  plan: string;
  due: string | null;
  owner: string;
  issue: string | null;
  initial: number;
  accumulatedAtStart: number;
  version: number;
  history: { at: string; title: string; detail: string }[];
};
export const DEMO_DATE = "2026-09-22";
export const numberFormat = new Intl.NumberFormat("es-CO", {
  maximumFractionDigits: 1,
});
export function accumulated(
  item: Pick<FleetItem, "reading" | "initial" | "accumulatedAtStart">,
) {
  return (
    Math.round((item.accumulatedAtStart + item.reading - item.initial) * 10) /
    10
  );
}
export function planState(item: FleetItem): PlanState {
  if (item.target === null || !item.readingKnown) return "Sin datos";
  if (
    accumulated(item) >= item.target ||
    (item.due !== null && item.due < DEMO_DATE)
  )
    return "Vencido";
  if (item.target - accumulated(item) <= 50 || item.due === DEMO_DATE)
    return "Próximo";
  return "Al día";
}
export function parseReading(input: string) {
  const clean = input.trim();
  if (!/^\d+(?:[.,]\d)?$/.test(clean))
    throw new Error(
      "Escribe horas sin separador de miles y con máximo un decimal.",
    );
  const n = Number(clean.replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 9999999)
    throw new Error("La lectura está fuera del rango permitido.");
  return n;
}
export function validateReading(
  item: FleetItem,
  value: number,
  observedAt: string,
) {
  if (value < item.reading)
    throw new Error(
      `La lectura no puede ser menor que ${numberFormat.format(item.reading)} h. Un cambio de horómetro requiere otro procedimiento.`,
    );
  const date = new Date(observedAt).getTime();
  const previous = new Date(item.readingAt).getTime();
  if (!Number.isFinite(date) || date < previous)
    throw new Error("La fecha debe ser posterior a la última lectura.");
  if (date > new Date("2026-09-22T23:59:59-05:00").getTime())
    throw new Error("La fecha supera el día de referencia de esta demo.");
  if (value - item.reading > (date - previous) / 3600000 + 0.1)
    throw new Error(
      "El incremento supera las horas transcurridas. Revisa la lectura o la fecha.",
    );
}
export function searchItems(items: FleetItem[], query: string) {
  const norm = (v: string) =>
    v
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  const q = norm(query);
  return items.filter((a) =>
    [a.code, a.brand, a.model, a.site, a.client, a.serial].some((v) =>
      norm(v).includes(q),
    ),
  );
}
