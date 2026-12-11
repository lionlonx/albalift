import type { newClient } from "@/lib/server/auth";
import { AccessError } from "@/lib/server/auth";
import { planStatus } from "@/lib/real-app/status";
export type AlertRow = {
  type: string;
  severity: "danger" | "warning";
  forklift_id: string | null;
  code: string;
  title: string;
  detail: string;
};
// Alertas operativas calculadas en vivo: fallas abiertas, mantenimientos
// vencidos o próximos y pendientes atrasados. Las usan la pantalla de Alertas
// y el correo de resumen para que ambos digan lo mismo.
export async function collectAlerts(client: ReturnType<typeof newClient>): Promise<AlertRow[]> {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const [issues, pending, plans, forklifts] = await Promise.all([
    client.from("issues").select("id,forklift_id,title,critical").eq("status", "Abierta"),
    client.from("pending_items").select("id,title,due_date").eq("status", "Abierto").lt("due_date", today),
    client
      .from("maintenance_plans")
      .select("id,forklift_id,task,interval_hours,interval_days,last_done_at,base_hours"),
    client.from("forklifts").select("id,code,hours_accumulated").is("archived_at", null),
  ]);
  if (issues.error || pending.error || plans.error || forklifts.error)
    throw new AccessError(403, "Acceso no disponible.");
  const byId = new Map((forklifts.data ?? []).map((f) => [f.id, f]));
  const alerts: AlertRow[] = [
    ...(issues.data ?? []).map((i) => ({
      type: i.critical ? "Falla crítica" : "Falla abierta",
      severity: (i.critical ? "danger" : "warning") as AlertRow["severity"],
      forklift_id: i.forklift_id as string,
      code: byId.get(i.forklift_id)?.code ?? "Equipo",
      title: i.title as string,
      detail: i.critical ? "Requiere resolución y liberación autorizada." : "Falla abierta pendiente de resolución.",
    })),
    ...(plans.data ?? []).flatMap((p): AlertRow[] => {
      const f = byId.get(p.forklift_id);
      if (!f) return [];
      const status = planStatus(p, f.hours_accumulated);
      if (status !== "Vencido" && status !== "Próximo") return [];
      const parts = [
        p.interval_hours !== null && p.base_hours !== null
          ? `${(p.base_hours + p.interval_hours - f.hours_accumulated).toFixed(0)} h restantes`
          : null,
        p.interval_days !== null && p.last_done_at
          ? `fecha límite ${new Date(new Date(p.last_done_at).getTime() + p.interval_days * 86400000).toISOString().slice(0, 10)}`
          : null,
      ].filter(Boolean);
      return [
        {
          type: status === "Vencido" ? "Mantenimiento vencido" : "Mantenimiento próximo",
          severity: status === "Vencido" ? "danger" : "warning",
          forklift_id: f.id as string,
          code: f.code as string,
          title: `${p.task} · ${status}`,
          detail: parts.join(" · ") || `Horas actuales: ${f.hours_accumulated} h.`,
        },
      ];
    }),
    ...(pending.data ?? []).map((p) => ({
      type: "Pendiente atrasado",
      severity: "warning" as const,
      forklift_id: null,
      code: "Pendiente",
      title: p.title as string,
      detail: `Fecha objetivo: ${p.due_date}`,
    })),
  ];
  return alerts.sort((a, b) => Number(b.severity === "danger") - Number(a.severity === "danger"));
}
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
// Mismo diseño del correo de la demo: encabezado navy, avisos con código en
// etiqueta verde, botón "Abrir AlbaLift" y pie con el crédito.
export function renderAlertEmail(alerts: AlertRow[], subject: string, origin: string): string {
  const rows = alerts
    .map(
      (a) => `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid #eef1f0;">
          <tr>
            <td valign="top" style="padding:12px 12px 12px 0;width:86px;">
              <span style="display:inline-block;background:${a.severity === "danger" ? "#fdeaea" : "#eef6e2"};color:${a.severity === "danger" ? "#9b2c2c" : "#3c6b1f"};font-weight:700;font-size:11px;padding:4px 8px;border-radius:6px;white-space:nowrap;">${esc(a.code)}</span>
            </td>
            <td valign="top" style="padding:12px 0;">
              <div style="font-size:13px;font-weight:600;color:#19353e;">${esc(a.title)}</div>
              <div style="font-size:12px;color:#5b7076;margin-top:2px;">${esc(a.detail)}</div>
            </td>
          </tr>
        </table>`,
    )
    .join("");
  return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:0;background:#f4f6f5;font-family:'Segoe UI',Arial,sans-serif;color:#19353e;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f5;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #dfe6e3;">
            <tr>
              <td style="background:#12343e;padding:24px 32px;">
                <span style="font-size:20px;font-weight:700;color:#ffffff;">Alba<span style="color:#c2f38c;">Lift</span></span>
                <div style="font-size:11px;letter-spacing:.08em;color:#9fb3ba;text-transform:uppercase;margin-top:2px;">Gestión de Montacargas</div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px 4px;">
                <h1 style="margin:0 0 4px;font-size:18px;color:#12343e;">${esc(subject)}</h1>
                <p style="margin:0;font-size:13px;color:#5b7076;">Resumen automático de avisos operativos.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:8px 32px 20px;">
                ${rows || '<p style="font-size:13px;color:#5b7076;">Sin avisos pendientes.</p>'}
              </td>
            </tr>
            <tr>
              <td style="padding:0 32px 28px;">
                <a href="${esc(origin)}/alerts" style="display:inline-block;background:#12343e;color:#c2f38c;text-decoration:none;font-size:13px;font-weight:600;padding:10px 18px;border-radius:8px;">Abrir AlbaLift →</a>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px;background:#f4f6f5;border-top:1px solid #dfe6e3;">
                <p style="margin:0;font-size:11px;color:#8a9a9e;">Programa realizado por AlbaVision · 3142832950</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
