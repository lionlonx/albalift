"use client";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { z } from "zod";
import { Dialog } from "@/components/ui/dialog";
import { planStatus } from "@/lib/real-app/status";
import { invalidateCache } from "@/lib/real-app/cache";
import type { Equipment } from "@/components/real-app/equipment-fields";
export type QuickKind = "reading" | "inspection" | "issue" | "order";
export type QuickPlan = {
  id: string;
  forklift_id: string;
  task: string;
  interval_hours: number | null;
  interval_days: number | null;
  last_done_at: string | null;
  base_hours: number | null;
};
const reply = z.object({ error: z.string().optional(), message: z.string().optional() });
const titles: Record<QuickKind, string> = {
  reading: "Registrar lectura",
  inspection: "Inspección breve",
  issue: "Reportar una falla",
  order: "Crear orden de trabajo",
};
const checklist = [
  { name: "Frenos y dirección", critical: true },
  { name: "Mástil, cadenas y horquillas", critical: true },
  { name: "Fugas y sistema hidráulico", critical: true },
  { name: "Luces, alarma y bocina", critical: false },
  { name: "Llantas y estado general", critical: false },
  { name: "Batería o sistema de combustible", critical: true },
];
type Answer = { name: string; critical: boolean; result: "Cumple" | "No cumple" | "No aplica"; note: string };
const localNow = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
const fmtDate = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("es-CO", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "Sin lectura";
async function send(url: string, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = reply.parse(await r.json());
  if (!r.ok) throw Error(data.error ?? "No se pudo guardar.");
  invalidateCache("/api/alerts");
  return data.message ?? "Guardado.";
}
export function QuickDialog({
  kind,
  equipment,
  plans,
  assignee,
  onClose,
  onDone,
}: {
  kind: QuickKind;
  equipment: Equipment[];
  plans: QuickPlan[];
  assignee: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [forkliftId, setForkliftId] = useState(equipment[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const eq = equipment.find((e) => e.id === forkliftId) ?? null;
  // lectura
  const [value, setValue] = useState("");
  const [observedAt, setObservedAt] = useState(localNow);
  // inspección
  const [answers, setAnswers] = useState<Answer[]>(() => checklist.map((t) => ({ ...t, result: "Cumple", note: "" })));
  const [notes, setNotes] = useState("");
  // falla
  const [severity, setSeverity] = useState("Normal");
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState(assignee);
  const [evidence, setEvidence] = useState("");
  // orden
  const [type, setType] = useState("Preventivo");
  const [status, setStatus] = useState("Programada");
  const [priority, setPriority] = useState("Normal");
  const [due, setDue] = useState(() => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }));
  const [description, setDescription] = useState("Mantenimiento preventivo programado");
  const [downtime, setDowntime] = useState(false);
  const [picked, setPicked] = useState<string[] | null>(null);
  const eqPlans = useMemo(() => plans.filter((p) => p.forklift_id === forkliftId), [plans, forkliftId]);
  const chosen = picked ?? eqPlans.map((p) => p.id);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      let message = "";
      if (kind === "reading") {
        const n = Number(value.replace(",", "."));
        if (!Number.isFinite(n) || n < 0) throw Error("Escribe una lectura válida.");
        message = await send(`/api/fleet/${forkliftId}/readings`, {
          value: n,
          observedAt: new Date(observedAt).toISOString(),
        });
      } else if (kind === "inspection") {
        message = await send("/api/inspections", { forkliftId, answers, notes });
      } else if (kind === "issue") {
        message = await send("/api/issues", {
          forkliftId,
          title,
          critical: severity === "Crítica",
          evidence,
          assignee: owner,
        });
      } else {
        message = await send("/api/orders", {
          forkliftId,
          title: description,
          type,
          status,
          priority: priority === "Normal" ? "Media" : priority,
          assignee: owner,
          due: due || null,
          requiresDowntime: downtime,
          planIds: type === "Preventivo" ? chosen : [],
        });
      }
      onDone(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }
  const picker: ReactNode = (
    <div className="field">
      <label htmlFor="q-eq">Equipo</label>
      <select
        id="q-eq"
        value={forkliftId}
        onChange={(e) => {
          setForkliftId(e.target.value);
          setPicked(null);
        }}
      >
        {equipment.map((x) => (
          <option key={x.id} value={x.id}>
            {x.code} · {x.brand} {x.model}
          </option>
        ))}
      </select>
    </div>
  );
  const label =
    kind === "reading" ? "Registrar lectura" : kind === "inspection" ? "Guardar inspección" : kind === "issue" ? "Registrar falla" : "Crear orden";
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()} title={titles[kind]} description="Se guarda en tu base de datos." wide>
      <form onSubmit={submit}>
        <div className="form-grid">
          {picker}
          {kind === "reading" && (
            <>
              <div className="reading-current">
                <small>Última lectura física</small>
                <strong>{(eq?.hours_accumulated ?? 0).toLocaleString("es-CO")} h</strong>
                <small>{fmtDate(eq?.last_reading_at)}</small>
              </div>
              <div className="field">
                <label htmlFor="q-value">Nueva lectura física (h)</label>
                <input id="q-value" type="text" inputMode="decimal" required value={value} onChange={(e) => setValue(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="q-at">Fecha y hora de observación</label>
                <input id="q-at" type="datetime-local" required value={observedAt} onChange={(e) => setObservedAt(e.target.value)} />
              </div>
              <p className="form-help span-2">
                Usa coma o punto decimal, sin separadores de miles. Acumulado actual:{" "}
                {(eq?.hours_accumulated ?? 0).toLocaleString("es-CO")} h. La lectura no puede ser menor a la actual.
              </p>
            </>
          )}
          {kind === "inspection" && (
            <>
              <p className="form-help">Checklist de ejemplo pendiente de aprobación técnica por modelo.</p>
              <div className="span-2">
                {answers.map((a, i) => (
                  <div className="checklist-item" key={a.name}>
                    <div>
                      <strong>{a.name}</strong>
                      {a.critical && <small>Ítem crítico</small>}
                    </div>
                    <div className="field">
                      <label htmlFor={`q-r-${i}`}>Resultado: {a.name}</label>
                      <select
                        id={`q-r-${i}`}
                        value={a.result}
                        onChange={(e) =>
                          setAnswers(answers.map((v, n) => (n === i ? { ...v, result: e.target.value as Answer["result"] } : v)))
                        }
                      >
                        {["Cumple", "No cumple", "No aplica"].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </div>
                    {a.result !== "Cumple" && (
                      <div className="field">
                        <label htmlFor={`q-n-${i}`}>Justificación: {a.name}</label>
                        <input
                          id={`q-n-${i}`}
                          required
                          value={a.note}
                          onChange={(e) => setAnswers(answers.map((v, n) => (n === i ? { ...v, note: e.target.value } : v)))}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="field span-2">
                <label htmlFor="q-notes">Observaciones generales</label>
                <textarea id="q-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <p className="message span-2">
                Los resultados críticos no conformes abren una incidencia y bloquean el equipo. La liberación requiere
                resolver la causa y registrar evidencia.
              </p>
            </>
          )}
          {kind === "issue" && (
            <>
              <div className="field">
                <label htmlFor="q-sev">Severidad</label>
                <select id="q-sev" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                  {["Normal", "Alta", "Crítica"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="field span-2">
                <label htmlFor="q-title">Descripción breve de la falla</label>
                <input id="q-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="q-owner">Responsable</label>
                <input id="q-owner" required value={owner} onChange={(e) => setOwner(e.target.value)} />
              </div>
              <div className="field span-2">
                <label htmlFor="q-ev">Evidencia / observaciones</label>
                <textarea id="q-ev" rows={3} value={evidence} onChange={(e) => setEvidence(e.target.value)} />
              </div>
              <p className="message span-2">
                Una falla crítica crea un bloqueo lógico en la aplicación. No inmoviliza físicamente la máquina ni
                sustituye el procedimiento de seguridad de la empresa.
              </p>
            </>
          )}
          {kind === "order" && (
            <>
              <div className="field">
                <label htmlFor="q-type">Tipo de orden</label>
                <select
                  id="q-type"
                  value={type}
                  onChange={(e) => {
                    setType(e.target.value);
                    setDescription(e.target.value === "Preventivo" ? "Mantenimiento preventivo programado" : "");
                  }}
                >
                  {["Preventivo", "Correctivo", "Inspección"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="q-status">Estado inicial</label>
                <select id="q-status" value={status} onChange={(e) => setStatus(e.target.value)}>
                  {["Programada", "Borrador"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="q-pri">Prioridad</label>
                <select id="q-pri" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  {["Normal", "Alta", "Crítica"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="q-owner">Responsable / proveedor</label>
                <input id="q-owner" required value={owner} onChange={(e) => setOwner(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="q-due">Fecha programada</label>
                <input id="q-due" type="date" required value={due} onChange={(e) => setDue(e.target.value)} />
              </div>
              <div className="field span-2">
                <label htmlFor="q-desc">Descripción del trabajo</label>
                <textarea id="q-desc" rows={3} required value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <label className="checkbox span-2">
                <input type="checkbox" checked={downtime} onChange={(e) => setDowntime(e.target.checked)} />
                Requiere parada al iniciar la intervención
              </label>
              {type === "Preventivo" && (
                <div className="span-2 task-picker">
                  <h3>Tareas incluidas</h3>
                  {eqPlans.map((p) => (
                    <label key={p.id} className="checkbox">
                      <input
                        type="checkbox"
                        checked={chosen.includes(p.id)}
                        onChange={() => setPicked(chosen.includes(p.id) ? chosen.filter((x) => x !== p.id) : [...chosen, p.id])}
                      />
                      {p.task} · {eq ? planStatus(p, eq.hours_accumulated) : "Sin datos"}
                    </label>
                  ))}
                  {!eqPlans.length && (
                    <p>Sin plan asignado. Se creará un checklist específico con la descripción.</p>
                  )}
                </div>
              )}
              <p className="form-help span-2">
                Programar esta orden no detiene el equipo. No se permiten órdenes activas duplicadas para el mismo ciclo
                de tarea.
              </p>
            </>
          )}
        </div>
        {error && (
          <p role="alert" className="message error">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn primary" disabled={busy || !forkliftId}>
            {busy ? "Guardando…" : label}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
