interface Env {
  RESEND_API_KEY: string;
  MAIL_TO?: string;
  MAIL_FROM?: string;
}

interface SendMailBody {
  subject: string;
  body: string;
  demoRecipient?: string;
}

function isSendMailBody(v: unknown): v is SendMailBody {
  return (
    typeof v === "object" &&
    v !== null &&
    typeof (v as Record<string, unknown>).subject === "string" &&
    typeof (v as Record<string, unknown>).body === "string"
  );
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Cada línea del resumen viene como "CODIGO: Título. Detalle" (ver lib/demo/engine.ts, case "mail.run").
function parseAlertLine(line: string): {
  code: string;
  title: string;
  detail: string;
} {
  const codeSplit = line.match(/^([^:]+):\s*(.*)$/);
  const code = codeSplit ? codeSplit[1] : "";
  const rest = codeSplit ? codeSplit[2] : line;
  const titleSplit = rest.match(/^([^.]+)\.\s*(.*)$/);
  return {
    code,
    title: titleSplit ? titleSplit[1] : rest,
    detail: titleSplit ? titleSplit[2] : "",
  };
}

function renderEmailHtml(
  subject: string,
  body: string,
  demoRecipient: string | undefined,
  origin: string,
): string {
  const rows = body
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map(parseAlertLine)
    .map(
      ({ code, title, detail }) => `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid #eef1f0;">
          <tr>
            <td valign="top" style="padding:12px 12px 12px 0;width:78px;">
              <span style="display:inline-block;background:#eef6e2;color:#3c6b1f;font-weight:700;font-size:11px;padding:4px 8px;border-radius:6px;white-space:nowrap;">${escapeHtml(code)}</span>
            </td>
            <td valign="top" style="padding:12px 0;">
              <div style="font-size:13px;font-weight:600;color:#19353e;">${escapeHtml(title)}</div>
              ${detail ? `<div style="font-size:12px;color:#5b7076;margin-top:2px;">${escapeHtml(detail)}</div>` : ""}
            </td>
          </tr>
        </table>`,
    )
    .join("");

  const contextNote = demoRecipient
    ? `<p style="margin:0 0 6px;font-size:12px;color:#5b7076;">Demostración interactiva — este envío simula el aviso que AlbaLift entregaría a <strong>${escapeHtml(demoRecipient)}</strong> dentro de la operación real.</p>`
    : "";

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
                <h1 style="margin:0 0 4px;font-size:18px;color:#12343e;">${escapeHtml(subject)}</h1>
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
                <a href="${origin}" style="display:inline-block;background:#12343e;color:#c2f38c;text-decoration:none;font-size:13px;font-weight:600;padding:10px 18px;border-radius:8px;">Abrir AlbaLift →</a>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px;background:#f4f6f5;border-top:1px solid #dfe6e3;">
                ${contextNote}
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

export async function onRequestPost(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;

  if (!env.RESEND_API_KEY) {
    return Response.json(
      { error: "Falta configurar RESEND_API_KEY en el host." },
      { status: 500 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Cuerpo inválido." }, { status: 400 });
  }
  if (!isSendMailBody(payload)) {
    return Response.json(
      { error: "Faltan subject o body." },
      { status: 400 },
    );
  }

  const to = env.MAIL_TO || "santiago.leonalba.1001@gmail.com";
  const from = env.MAIL_FROM || "AlbaLift Demo <onboarding@resend.dev>";
  const origin = new URL(request.url).origin;
  const textNote = payload.demoRecipient
    ? `\n\n— Este correo simula el aviso que AlbaLift enviaría a: ${payload.demoRecipient}`
    : "";

  const resendRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to,
      subject: payload.subject,
      html: renderEmailHtml(
        payload.subject,
        payload.body,
        payload.demoRecipient,
        origin,
      ),
      text: payload.body + textNote,
    }),
  });

  if (!resendRes.ok) {
    const detail = await resendRes.text().catch(() => "");
    return Response.json(
      { error: `Resend rechazó el envío (${resendRes.status}): ${detail}` },
      { status: 502 },
    );
  }

  return Response.json({ ok: true });
}

export async function onRequestGet(): Promise<Response> {
  return Response.json({ error: "Usa POST." }, { status: 405 });
}
