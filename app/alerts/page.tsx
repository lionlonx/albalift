"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Mail, ShieldAlert, Wrench, Clock3 } from "lucide-react";
import { AppShell } from "@/components/real-app/shell";
import { Panel, Empty } from "@/components/real-app/panel";
import { Tag } from "@/components/real-app/tag";
const alertSchema = z.object({
  type: z.string(),
  severity: z.string(),
  forklift_id: z.string().nullable().optional(),
  code: z.string(),
  title: z.string(),
  detail: z.string(),
});
const response = z.object({
  error: z.string().optional(),
  alerts: z.array(alertSchema).optional(),
});
const sendResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
});
const sessionResponse = z.object({ email: z.string().optional() });
type Alert = z.infer<typeof alertSchema>;
const keyOf = (a: Alert) => `${a.type}|${a.code}|${a.title}`;
const READ_KEY = "albalift-alerts-read";
function loadRead(): string[] {
  try {
    const parsed = z.array(z.string()).safeParse(JSON.parse(localStorage.getItem(READ_KEY) ?? "[]"));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}
export default function AlertsPage() {
  const router = useRouter();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [email, setEmail] = useState("");
  const [read, setRead] = useState<string[]>([]);
  const [tab, setTab] = useState("Bandeja");
  const [unread, setUnread] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    setRead(loadRead());
    void load();
  }, []);
  async function load() {
    setLoading(true);
    try {
      const [r, rs] = await Promise.all([fetch("/api/alerts"), fetch("/api/auth/session")]);
      if (r.status === 401) {
        router.replace("/login");
        return;
      }
      const data = response.parse(await r.json());
      if (data.error) setMessage(data.error);
      setAlerts(data.alerts ?? []);
      if (rs.ok) setEmail(sessionResponse.parse(await rs.json()).email ?? "");
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  function markRead(a: Alert) {
    const next = Array.from(new Set([...read, keyOf(a)]));
    setRead(next);
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(next));
    } catch {
      /* sin almacenamiento local: el aviso queda leído solo en esta vista */
    }
  }
  async function sendDigest() {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/alerts/send-mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = sendResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
    } catch {
      setMessage("No se pudo enviar el correo.");
    } finally {
      setBusy(false);
    }
  }
  const shown = alerts.filter((a) => !unread || !read.includes(keyOf(a)));
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const digest = [
    `Resumen operativo · ${today}`,
    "",
    ...alerts.map((a) => `- ${a.type}: ${a.code} · ${a.title} (${a.detail})`),
  ].join("\n");
  return (
    <AppShell active="Alertas y correo">
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      <div className="filter-chips">
        {["Bandeja", "Correo"].map((x) => (
          <button key={x} className={tab === x ? "selected" : ""} onClick={() => setTab(x)}>
            {x}
          </button>
        ))}
      </div>
      {tab === "Bandeja" ? (
        <Panel
          title="Alertas operativas"
          subtitle="Leer un aviso no resuelve la causa ni cambia el vencimiento."
          action={
            <label className="checkbox">
              <input type="checkbox" checked={unread} onChange={(e) => setUnread(e.target.checked)} />
              Solo sin leer
            </label>
          }
        >
          {loading ? (
            <p className="muted">Cargando…</p>
          ) : shown.length ? (
            shown.map((a) => (
              <div className="list-row" key={keyOf(a)}>
                <span className={"alert-icon " + a.severity}>
                  {a.type.startsWith("Falla") ? (
                    <ShieldAlert size={19} />
                  ) : a.type.startsWith("Mantenimiento") ? (
                    <Wrench size={19} />
                  ) : (
                    <Clock3 size={19} />
                  )}
                </span>
                <div className="grow">
                  <strong>
                    {a.code} · {a.title}
                  </strong>
                  <small>{a.detail}</small>
                </div>
                {a.forklift_id && (
                  <button className="btn" onClick={() => router.push(`/fleet?open=${a.forklift_id}`)}>
                    Ver equipo
                  </button>
                )}
                {!read.includes(keyOf(a)) ? (
                  <button className="btn" onClick={() => markRead(a)}>
                    Marcar leído
                  </button>
                ) : (
                  <Tag>Leído</Tag>
                )}
              </div>
            ))
          ) : (
            <Empty>No hay alertas activas.</Empty>
          )}
        </Panel>
      ) : (
        <Panel
          title="Resumen por correo"
          subtitle="Se envía solo a propietario y administradores cuando hay una falla crítica o un mantenimiento vencido, sin repetir el mismo aviso. También puedes enviarlo ahora."
          action={
            <button className="btn primary" disabled={busy || !alerts.length} onClick={() => void sendDigest()}>
              <Mail size={16} />
              {busy ? "Enviando…" : "Enviar resumen a mi correo"}
            </button>
          }
        >
          {alerts.length ? (
            <details className="mail-card" open>
              <summary>
                <strong>AlbaLift · {alerts.length} alertas</strong>
                <span>{email || "Tu correo"}</span>
                <Tag>Listo para enviar</Tag>
              </summary>
              <pre>{digest}</pre>
            </details>
          ) : (
            <Empty>No hay alertas para resumir.</Empty>
          )}
        </Panel>
      )}
    </AppShell>
  );
}
