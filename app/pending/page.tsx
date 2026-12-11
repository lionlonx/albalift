"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Check, Clock3, Plus } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { AppShell } from "@/components/real-app/shell";
import { Tag } from "@/components/real-app/tag";
const kindEnum = z.enum(["Repuesto", "Aprobación", "Tarea"]);
const itemSchema = z.object({
  id: z.string(),
  forklift_id: z.string().nullable(),
  title: z.string(),
  kind: kindEnum,
  due_date: z.string().nullable(),
  status: z.enum(["Abierto", "Resuelto"]),
  notes: z.string(),
  assignee: z.string(),
  version: z.number(),
});
const equipmentSchema = z.object({ id: z.string(), code: z.string() });
const itemResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  items: z.array(itemSchema).optional(),
});
const fleetResponse = z.object({
  equipment: z.array(equipmentSchema).optional(),
});
type Item = z.infer<typeof itemSchema>;
const kinds = kindEnum.options;
export default function PendingPage() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [equipment, setEquipment] = useState<z.infer<typeof equipmentSchema>[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newKind, setNewKind] = useState<Item["kind"]>("Tarea");
  const [newDue, setNewDue] = useState("");
  const [newForklift, setNewForklift] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newAssignee, setNewAssignee] = useState("");
  useEffect(() => {
    void load();
  }, []);
  async function load() {
    setLoading(true);
    try {
      const [r, rf] = await Promise.all([fetch("/api/pending"), fetch("/api/fleet")]);
      if (r.status === 401) {
        router.replace("/login");
        return;
      }
      const data = itemResponse.parse(await r.json());
      const fleet = fleetResponse.parse(await rf.json());
      if (data.error) setMessage(data.error);
      setItems(data.items ?? []);
      setEquipment(fleet.equipment ?? []);
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  async function createItem(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/pending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          forkliftId: newForklift || null,
          title: newTitle,
          kind: newKind,
          dueDate: newDue || null,
          notes: newNotes,
          assignee: newAssignee,
        }),
      });
      const data = itemResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) {
        setItems((prev) => [...prev, ...(data.items ?? [])]);
        setNewTitle("");
        setNewKind("Tarea");
        setNewDue("");
        setNewForklift("");
        setNewNotes("");
        setNewAssignee("");
        setCreating(false);
      }
    } catch {
      setMessage("No se pudo crear el pendiente.");
    } finally {
      setBusy(false);
    }
  }
  async function toggleItem(i: Item) {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/pending/${i.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: i.title,
          kind: i.kind,
          dueDate: i.due_date,
          status: i.status === "Abierto" ? "Resuelto" : "Abierto",
          notes: i.notes,
          assignee: i.assignee,
          version: i.version,
        }),
      });
      const data = itemResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok && data.items?.[0]) {
        const updated = data.items[0];
        setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      }
    } catch {
      setMessage("No se pudo actualizar el pendiente.");
    } finally {
      setBusy(false);
    }
  }
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const sorted = items
    .slice()
    .sort(
      (a, b) =>
        a.status.localeCompare(b.status) ||
        (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"),
    );
  return (
    <AppShell active="Pendientes">
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      {creating && (
        <>
          <Dialog open onOpenChange={(v) => !v && setCreating(false)} title="Nuevo pendiente" description="Se guarda en tu base de datos." wide>
          {message && (
            <p role="alert" className="message error">
              {message}
            </p>
          )}
          <form className="form-grid" onSubmit={createItem}>
            <div className="field">
              <label htmlFor="pd-title">Título</label>
              <input id="pd-title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="pd-kind">Tipo</label>
              <select id="pd-kind" value={newKind} onChange={(e) => setNewKind(e.target.value as Item["kind"])}>
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="pd-forklift">Equipo (opcional)</label>
              <select id="pd-forklift" value={newForklift} onChange={(e) => setNewForklift(e.target.value)}>
                <option value="">Operación general</option>
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.code}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="pd-assignee">Responsable</label>
              <input id="pd-assignee" value={newAssignee} onChange={(e) => setNewAssignee(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="pd-due">Fecha objetivo</label>
              <input id="pd-due" type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} />
            </div>
            <div className="field span-2">
              <label htmlFor="pd-notes">Motivo / notas</label>
              <textarea id="pd-notes" value={newNotes} onChange={(e) => setNewNotes(e.target.value)} rows={2} />
            </div>
            <button className="btn primary" disabled={busy} type="submit">
              Guardar pendiente
            </button>
          </form>
          </Dialog>
        </>
      )}
      <div className="panel">
        <div className="panel-head">
          <div>
            <h2>Seguimiento de pendientes</h2>
            <p>Repuestos, aprobaciones y tareas administrativas.</p>
          </div>
          <button className="btn primary" onClick={() => {
              setMessage("");
              setCreating((v) => !v);
            }}>
            <Plus size={16} />
            {creating ? "Cancelar" : "Nuevo pendiente"}
          </button>
        </div>
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : sorted.length ? (
          sorted.map((i) => {
            const overdue = i.status === "Abierto" && i.due_date !== null && i.due_date < today;
            return (
              <div className="list-row" key={i.id}>
                <span className="square-icon">
                  {i.status === "Resuelto" ? <Check size={18} /> : <Clock3 size={18} />}
                </span>
                <div className="grow">
                  <strong>{i.title}</strong>
                  <small>
                    {equipment.find((e) => e.id === i.forklift_id)?.code ?? "Operación"} · {i.assignee || i.kind} ·{" "}
                    {i.due_date ? new Date(i.due_date + "T12:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" }) : "Sin fecha"}
                  </small>
                  {i.notes && <p>{i.notes}</p>}
                </div>
                <Tag>{overdue ? "Vencido" : i.status === "Abierto" ? "Pendiente" : "Resuelto"}</Tag>
                <button className="btn" disabled={busy} onClick={() => void toggleItem(i)}>
                  {i.status === "Abierto" ? "Marcar resuelto" : "Reabrir"}
                </button>
              </div>
            );
          })
        ) : (
          <div className="empty-state">
            <span>↗</span>
            <h3>Todavía no hay pendientes</h3>
            <p>Agrega el primero con el botón de arriba.</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
