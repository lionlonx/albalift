import {
  failure,
  reply,
  userClient,
  assertOrigin,
  AccessError,
  config,
} from "@/lib/server/auth";
import { collectAlerts, renderAlertEmail } from "@/lib/server/alerts";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { client, user } = await userClient();
    if (!user.email) throw new AccessError(400, "Tu cuenta no tiene correo.");
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey)
      throw new AccessError(503, "Falta configurar RESEND_API_KEY en el servidor.");
    const alerts = await collectAlerts(client);
    if (!alerts.length) return reply({ message: "No hay alertas pendientes para enviar." });
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
    const subject = `AlbaLift · ${alerts.length} ${alerts.length === 1 ? "aviso" : "avisos"} · ${today}`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || "AlbaLift <onboarding@resend.dev>",
        to: user.email,
        subject,
        html: renderAlertEmail(alerts, subject, new URL(config().APP_ORIGIN).origin),
      }),
    });
    if (!res.ok) throw new AccessError(502, "Resend rechazó el envío (revisa que tu correo sea el de la cuenta de Resend).");
    return reply({ message: `Correo enviado a ${user.email}.` });
  } catch (error) {
    return failure(error);
  }
}
