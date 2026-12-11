"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { AppShell } from "@/components/real-app/shell";
const entrySchema = z.object({
  id: z.number(),
  occurred_at: z.string(),
  actor_email: z.string().nullable(),
  action: z.string(),
  object_id: z.string().nullable(),
  detail: z.string().nullable(),
});
const response = z.object({
  error: z.string().optional(),
  entries: z.array(entrySchema).optional(),
});
export default function AuditPage() {
  const router = useRouter();
  const [entries, setEntries] = useState<z.infer<typeof entrySchema>[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    void load();
  }, []);
  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/audit");
      if (r.status === 401) {
        router.replace("/login");
        return;
      }
      const data = response.parse(await r.json());
      if (data.error) setMessage(data.error);
      setEntries(data.entries ?? []);
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  const rows = entries.filter((e) =>
    `${e.actor_email ?? ""} ${e.action} ${e.detail ?? ""}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <AppShell active="Auditoría">
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      <div className="panel">
        <div className="panel-head">
          <div>
            <h2>Registro de auditoría</h2>
            <p>Acciones, autor y fecha. Los eventos se añaden sin edición desde la interfaz.</p>
          </div>
          <input
            aria-label="Buscar en auditoría"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar acción o persona…"
          />
        </div>
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : rows.length ? (
          <div className="table-wrap">
            <table className="stack-table">
              <thead>
                <tr>
                  <th>Fecha (Bogotá)</th>
                  <th>Autor</th>
                  <th>Acción</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 1000).map((e) => (
                  <tr key={e.id}>
                    <td>
                      {new Date(e.occurred_at).toLocaleString("es-CO", { timeZone: "America/Bogota" })}
                    </td>
                    <td>{e.actor_email ?? "Desconocido"}</td>
                    <td>
                      <code>{e.action}</code>
                    </td>
                    <td>
                      {e.detail || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <span>↗</span>
            <h3>Sin actividad registrada</h3>
            <p>Crea, edita o elimina algo en cualquier módulo y aparecerá aquí.</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
