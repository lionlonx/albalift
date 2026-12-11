"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
const responseSchema = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
});
export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function call(action: string, body: unknown) {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(`/api/auth/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = responseSchema.parse(await res.json());
      if (res.ok && (action === "login" || action === "accept")) {
        router.push("/home");
        return;
      }
      setMessage(data.error ?? data.message ?? "Operación completada.");
    } catch {
      setMessage("No fue posible conectar. Verifica el entorno de prueba.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-page">
      <div className="auth-shell">
        <section className="auth-form-pane">
          <div className="auth-card">
            <div className="auth-logo">
              Alba<span>Lift</span>
            </div>
            <h1>Accede a tu operación</h1>
            <p>Inicia sesión para administrar tu flota.</p>
            <div className="auth-tabs">
              <button
                className={mode === "login" ? "active" : ""}
                onClick={() => setMode("login")}
              >
                Ingresar
              </button>
              <button
                className={mode === "recover" ? "active" : ""}
                onClick={() => setMode("recover")}
              >
                Recuperar acceso
              </button>
              <button
                className={mode === "accept" ? "active" : ""}
                onClick={() => setMode("accept")}
              >
                Aceptar invitación
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (mode === "accept") {
                  const params = new URLSearchParams(location.search);
                  void call("accept", {
                    token_hash: params.get("token_hash") ?? "",
                    type: params.get("type") ?? "invite",
                    password,
                  });
                } else
                  void call(
                    mode,
                    mode === "recover" ? { email } : { email, password },
                  );
              }}
            >
              {mode !== "accept" && (
                <>
                  <label className="form-label" htmlFor="email">
                    Correo
                  </label>
                  <input
                    id="email"
                    className="form-input"
                    type="email"
                    placeholder="tu@empresa.com"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </>
              )}
              {mode !== "recover" && (
                <>
                  <label className="form-label" htmlFor="password">
                    Contraseña
                  </label>
                  <input
                    id="password"
                    className="form-input"
                    type="password"
                    placeholder="••••••••••••"
                    autoComplete={
                      mode === "accept" ? "new-password" : "current-password"
                    }
                    minLength={mode === "accept" ? 12 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </>
              )}
              <button className="button primary full" disabled={busy}>
                {busy
                  ? "Un momento…"
                  : mode === "login"
                    ? "Ingresar"
                    : mode === "recover"
                      ? "Solicitar recuperación"
                      : "Establecer contraseña"}
              </button>
            </form>
            {message && (
              <p role="status" className="notice neutral">
                {message}
              </p>
            )}
            <p className="auth-credit">
              Programa realizado por AlbaVision · 3142832950
            </p>
          </div>
        </section>
        <aside className="auth-hero" aria-hidden="true">
          <div className="auth-hero-content">
            <div className="auth-hero-mock">
              <div className="auth-hero-mock-head">
                <span>Equipos activos</span>
                <span className="auth-hero-mock-badge">12</span>
              </div>
              <div className="auth-hero-mock-bars">
                <span style={{ height: "38%" }} />
                <span style={{ height: "64%" }} />
                <span style={{ height: "52%" }} />
                <span style={{ height: "88%" }} />
                <span style={{ height: "60%" }} />
                <span style={{ height: "74%" }} />
              </div>
              <div className="auth-hero-mock-ring">
                <div className="auth-hero-mock-ring-inner">
                  <strong>92%</strong>
                  <small>Operativos</small>
                </div>
              </div>
            </div>
            <h2>Tu flota, bajo control</h2>
            <p>
              Equipos, mantenimiento, traslados y alertas desde cualquier
              dispositivo, en un solo lugar.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
