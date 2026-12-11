"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { ClipboardCheck, Plus, ShieldAlert } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { AppShell } from "@/components/real-app/shell";
import { Panel, Empty } from "@/components/real-app/panel";
import { Tag } from "@/components/real-app/tag";
const equipmentSchema = z.object({
  id: z.string(),
  code: z.string(),
  brand: z.string(),
  model: z.string(),
});
const issueSchema = z.object({
  id: z.string(),
  forklift_id: z.string(),
  title: z.string(),
  critical: z.boolean(),
  status: z.enum(["Abierta", "Resuelta"]),
  resolution: z.string(),
  evidence: z.string(),
  assignee: z.string(),
  version: z.number(),
  created_at: z.string(),
});
const answerSchema = z.object({
  name: z.string(),
  result: z.enum(["Cumple", "No cumple", "No aplica"]),
  critical: z.boolean(),
  note: z.string(),
});
const inspectionSchema = z.object({
  id: z.string(),
  forklift_id: z.string(),
  answers: z.array(answerSchema),
  notes: z.string(),
  author: z.string(),
  created_at: z.string(),
});
const fleetResponse = z.object({
  error: z.string().optional(),
  equipment: z.array(equipmentSchema).optional(),
});
const issueResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  issues: z.array(issueSchema).optional(),
});
const inspectionResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  inspections: z.array(inspectionSchema).optional(),
});
type Equipment = z.infer<typeof equipmentSchema>;
type Issue = z.infer<typeof issueSchema>;
const checklist = [
  { name: "Frenos y dirección", critical: true },
  { name: "Mástil, cadenas y horquillas", critical: true },
  { name: "Fugas y sistema hidráulico", critical: true },
  { name: "Luces, alarma y bocina", critical: false },
  { name: "Llantas y estado general", critical: false },
  { name: "Batería o sistema de combustible", critical: true },
];
type Answer = z.infer<typeof answerSchema>;
const freshAnswers = (): Answer[] => checklist.map((t) => ({ ...t, result: "Cumple", note: "" }));
const when = (iso: string) =>
  new Date(iso).toLocaleString("es-CO", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export default function IssuesPage() {
  const router = useRouter();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [inspections, setInspections] = useState<z.infer<typeof inspectionSchema>[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"" | "falla" | "inspeccion">("");
  const [showClosed, setShowClosed] = useState(false);
  const [newForklift, setNewForklift] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newCritical, setNewCritical] = useState(false);
  const [newEvidence, setNewEvidence] = useState("");
  const [newAssignee, setNewAssignee] = useState("");
  const [answers, setAnswers] = useState<Answer[]>(freshAnswers);
  const [inspNotes, setInspNotes] = useState("");
  const [resolvingId, setResolvingId] = useState("");
  const [resolutionText, setResolutionText] = useState("");
  const [verification, setVerification] = useState("");
  useEffect(() => {
    void load();
  }, []);
  async function load() {
    setLoading(true);
    try {
      const [rf, ri, rn] = await Promise.all([fetch("/api/fleet"), fetch("/api/issues"), fetch("/api/inspections")]);
      if (rf.status === 401 || ri.status === 401) {
        router.replace("/login");
        return;
      }
      const df = fleetResponse.parse(await rf.json());
      const di = issueResponse.parse(await ri.json());
      const dn = inspectionResponse.parse(await rn.json());
      setMessage(df.error ?? di.error ?? dn.error ?? "");
      setEquipment(df.equipment ?? []);
      setIssues(di.issues ?? []);
      setInspections(dn.inspections ?? []);
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  async function createIssue(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          forkliftId: newForklift,
          title: newTitle,
          critical: newCritical,
          evidence: newEvidence,
          assignee: newAssignee,
        }),
      });
      const data = issueResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) {
        setIssues((prev) => [...(data.issues ?? []), ...prev]);
        setNewForklift("");
        setNewTitle("");
        setNewCritical(false);
        setNewEvidence("");
        setNewAssignee("");
        setMode("");
      }
    } catch {
      setMessage("No se pudo crear la incidencia.");
    } finally {
      setBusy(false);
    }
  }
  async function saveInspection(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/inspections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forkliftId: newForklift, answers, notes: inspNotes }),
      });
      const data = inspectionResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) {
        setAnswers(freshAnswers());
        setInspNotes("");
        setNewForklift("");
        setMode("");
        await load();
      }
    } catch {
      setMessage("No se pudo guardar la inspección.");
    } finally {
      setBusy(false);
    }
  }
  async function resolveIssue(i: Issue) {
    if (!resolutionText.trim() || !verification.trim()) {
      setMessage("Escribe la causa resuelta y la evidencia de verificación.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/issues/${i.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: i.title,
          critical: i.critical,
          status: "Resuelta",
          resolution: resolutionText,
          evidence: verification,
          assignee: i.assignee,
          version: i.version,
        }),
      });
      const data = issueResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok && data.issues?.[0]) {
        const updated = data.issues[0];
        setIssues((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        setResolvingId("");
        setResolutionText("");
        setVerification("");
      }
    } catch {
      setMessage("No se pudo resolver la incidencia.");
    } finally {
      setBusy(false);
    }
  }
  const codeOf = (id: string) => equipment.find((x) => x.id === id)?.code ?? "Equipo";
  const rows = issues.filter((i) => showClosed || i.status === "Abierta");
  const equipmentSelect = (
    <div className="field">
      <label htmlFor="i-forklift">Equipo</label>
      <select id="i-forklift" value={newForklift} onChange={(e) => setNewForklift(e.target.value)} required>
        <option value="" disabled>
          Selecciona un equipo
        </option>
        {equipment.map((eq) => (
          <option key={eq.id} value={eq.id}>
            {eq.code} · {eq.brand} {eq.model}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <AppShell active="Inspecciones y fallas">
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      <div className="page-actions">
        <button className="btn primary" disabled={!equipment.length} onClick={() => {
            setMessage("");
            setMode("inspeccion");
          }}>
          <ClipboardCheck size={17} />
          Nueva inspección
        </button>
        <button className="btn" disabled={!equipment.length} onClick={() => {
            setMessage("");
            setMode("falla");
          }}>
          <Plus size={17} />
          Reportar falla
        </button>
      </div>
      {mode === "falla" && (
        <>
          <Dialog open onOpenChange={(v) => !v && setMode("")} title="Reportar una falla" description="Se guarda en tu base de datos." wide>
          {message && (
            <p role="alert" className="message error">
              {message}
            </p>
          )}
          <form className="form-grid" onSubmit={createIssue}>
            {equipmentSelect}
            <div className="field">
              <label htmlFor="i-title">Descripción breve de la falla</label>
              <input id="i-title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="i-assignee">Responsable</label>
              <input id="i-assignee" value={newAssignee} onChange={(e) => setNewAssignee(e.target.value)} required />
            </div>
            <div className="field span-2">
              <label htmlFor="i-evidence">Evidencia / observaciones</label>
              <textarea id="i-evidence" value={newEvidence} onChange={(e) => setNewEvidence(e.target.value)} rows={2} />
            </div>
            <label className="checkbox span-2">
              <input type="checkbox" checked={newCritical} onChange={(e) => setNewCritical(e.target.checked)} />
              Es crítica (bloquea el equipo de inmediato)
            </label>
            <p className="message span-2">
              Una falla crítica crea un bloqueo lógico en la aplicación. No inmoviliza físicamente la máquina ni sustituye
              el procedimiento de seguridad de la empresa.
            </p>
            <button className="btn primary" disabled={busy} type="submit">
              Registrar falla
            </button>
          </form>
          </Dialog>
        </>
      )}
      {mode === "inspeccion" && (
        <>
          <Dialog open onOpenChange={(v) => !v && setMode("")} title="Inspección breve" description="Se guarda en tu base de datos." wide>
          {message && (
            <p role="alert" className="message error">
              {message}
            </p>
          )}
          <form className="form-grid" onSubmit={saveInspection}>
            {equipmentSelect}
            <div className="span-2">
              {answers.map((a, i) => (
                <div className="checklist-item" key={a.name}>
                  <div>
                    <strong>{a.name}</strong>
                    {a.critical && <small>Ítem crítico</small>}
                  </div>
                  <div className="field">
                    <label htmlFor={`ir-${i}`}>Resultado: {a.name}</label>
                    <select
                      id={`ir-${i}`}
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
                      <label htmlFor={`in-${i}`}>Justificación: {a.name}</label>
                      <input
                        id={`in-${i}`}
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
              <label htmlFor="insp-notes">Observaciones generales</label>
              <textarea id="insp-notes" value={inspNotes} onChange={(e) => setInspNotes(e.target.value)} rows={2} />
            </div>
            <p className="message span-2">
              Los resultados críticos no conformes abren una incidencia y bloquean el equipo. La liberación requiere
              resolver la causa y registrar evidencia.
            </p>
            <button className="btn primary" disabled={busy} type="submit">
              Guardar inspección
            </button>
          </form>
          </Dialog>
        </>
      )}
      <Panel
        title="Incidencias"
        subtitle="Una falla crítica bloquea lógicamente el equipo hasta documentar su resolución."
        action={
          <label className="checkbox">
            <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
            Incluir resueltas
          </label>
        }
      >
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : rows.length ? (
          rows.map((i) => (
            <article className="issue-row" key={i.id}>
              <div className={"alert-icon " + (i.critical ? "danger" : "warning")}>
                <ShieldAlert size={22} />
              </div>
              <div className="grow">
                <h3>
                  {codeOf(i.forklift_id)} · {i.title}
                </h3>
                <p>{i.evidence}</p>
                <small>
                  {i.assignee || "Sin responsable"} · {when(i.created_at)}
                </small>
                {i.status === "Resuelta" && <p>Resolución: {i.resolution}</p>}
                {resolvingId === i.id && (
                  <Dialog open onOpenChange={(v) => !v && setResolvingId("")} title={i.critical ? "Confirmar resolución y liberación" : "Resolver incidencia"} description="Se guarda en tu base de datos." wide>
                  <div className="form-grid">
                    {message && (
                      <p role="alert" className="message error span-2">
                        {message}
                      </p>
                    )}
                    <div className="field span-2">
                      <label htmlFor={`res-${i.id}`}>Causa resuelta y trabajo realizado</label>
                      <textarea id={`res-${i.id}`} value={resolutionText} onChange={(e) => setResolutionText(e.target.value)} rows={2} />
                    </div>
                    <div className="field span-2">
                      <label htmlFor={`ver-${i.id}`}>Evidencia de verificación / referencia</label>
                      <textarea id={`ver-${i.id}`} value={verification} onChange={(e) => setVerification(e.target.value)} rows={2} />
                    </div>
                    <p className="message span-2">
                      La operación seguirá bloqueada si existe otra falla crítica o intervención activa.
                    </p>
                    <div className="row-actions">
                      <button className="btn primary" disabled={busy} onClick={() => void resolveIssue(i)}>
                        {i.critical ? "Confirmar resolución y liberación" : "Resolver incidencia"}
                      </button>
                      <button className="btn" onClick={() => setResolvingId("")}>
                        Cancelar
                      </button>
                    </div>
                  </div>
                  </Dialog>
                )}
              </div>
              <div className="issue-actions">
                <Tag>{i.status === "Resuelta" ? i.status : i.critical ? "Crítica" : "Normal"}</Tag>
                {i.status === "Abierta" && resolvingId !== i.id && (
                  <>
                    <button className="btn" onClick={() => router.push(`/orders?new=${i.forklift_id}`)}>
                      Crear trabajo
                    </button>
                    <button
                      className="btn"
                      onClick={() => {
                        setResolvingId(i.id);
                        setResolutionText("");
                        setVerification("");
                      }}
                    >
                      {i.critical ? "Resolver y liberar" : "Resolver"}
                    </button>
                  </>
                )}
              </div>
            </article>
          ))
        ) : (
          <Empty>No hay fallas abiertas.</Empty>
        )}
      </Panel>
      <Panel title="Historial de inspecciones" subtitle="Checklists registrados en tu operación.">
        {inspections.map((i) => (
          <details key={i.id} className="inspection-record">
            <summary>
              {codeOf(i.forklift_id)} · {when(i.created_at)} · {i.answers.filter((a) => a.result === "No cumple").length} hallazgos
            </summary>
            {i.answers.map((a) => (
              <div key={a.name} className="list-row">
                <span className="grow">
                  {a.name}
                  <small>{a.note}</small>
                </span>
                <Tag>{a.result}</Tag>
              </div>
            ))}
            <p>{i.notes}</p>
          </details>
        ))}
        {!inspections.length && <Empty>Usa «Nueva inspección» para revisar el primer equipo.</Empty>}
      </Panel>
    </AppShell>
  );
}
