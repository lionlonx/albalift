import type { newClient } from "@/lib/server/auth";
import { config } from "@/lib/server/auth";
import { collectAlerts, renderAlertEmail } from "@/lib/server/alerts";
type Client = ReturnType<typeof newClient>;
// Envío automático: cuando existe al menos un aviso que exige revisión (falla
// crítica o mantenimiento vencido) y ese conjunto de avisos no se había
// enviado antes, se manda el resumen a propietario y administradores. La
// tabla notification_log evita repetir el mismo correo. Nunca interrumpe la
// operación que lo dispara: cualquier fallo se ignora.
export async function notifyUrgent(client: Client, orgId: string) {
  try {
    const key = process.env.RESEND_API_KEY;
    if (!key) return;
    const alerts = await collectAlerts(client);
    const urgent = alerts.filter((a) => a.severity === "danger");
    if (!urgent.length) return;
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
    const signature = urgent
      .map((a) => `${a.code}|${a.title}`)
      .sort()
      .join(";");
    let hash = 0;
    for (const ch of signature) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
    const dedupeKey = `urgent:${today}:${hash}`;
    const claimed = await client
      .from("notification_log")
      .upsert({ org_id: orgId, dedupe_key: dedupeKey }, { onConflict: "org_id,dedupe_key", ignoreDuplicates: true })
      .select("id");
    if (claimed.error || !claimed.data?.length) return;
    const members = await client.rpc("app_list_members", { target_org: orgId });
    const emails = ((members.data ?? []) as { email: string; role: string; active: boolean }[])
      .filter((m) => m.active && ["owner", "admin"].includes(m.role) && m.email)
      .map((m) => m.email);
    if (!emails.length) return;
    const subject = `AlbaLift · Requiere revisión · ${alerts.length} ${alerts.length === 1 ? "aviso" : "avisos"} · ${today}`;
    const html = renderAlertEmail(alerts, subject, new URL(config().APP_ORIGIN).origin);
    const sent: string[] = [];
    for (const to of emails) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: process.env.MAIL_FROM || "AlbaLift <onboarding@resend.dev>", to, subject, html }),
          signal: AbortSignal.timeout(6000),
        });
        if (res.ok) sent.push(to);
      } catch {
        /* un destinatario fallido no detiene a los demás */
      }
    }
    await client
      .from("notification_log")
      .update({ recipients: sent.join(", ") })
      .eq("org_id", orgId)
      .eq("dedupe_key", dedupeKey);
    if (!sent.length)
      await client.from("notification_log").delete().eq("org_id", orgId).eq("dedupe_key", dedupeKey);
  } catch {
    /* el correo automático es best-effort */
  }
}
