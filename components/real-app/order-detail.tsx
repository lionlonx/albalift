"use client";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { Dialog } from "@/components/ui/dialog";
import { Tag } from "@/components/real-app/tag";
import { pdf } from "@/lib/real-app/files";
import type { Equipment } from "@/components/real-app/equipment-fields";
const taskSchema = z.object({ id: z.string(), name: z.string(), critical: z.boolean() });
const answerSchema = z.object({
  taskId: z.string(),
  result: z.enum(["Pendiente", "Cumple", "No cumple", "No aplica"]),
  note: z.string(),
});
const snapshotSchema = z.object({
  code: z.string().optional(),
  brand: z.string().optional(),
  model: z.string().optional(),
  at: z.string(),
  hours: z.number().nullable(),
  tasks: z.array(taskSchema),
  answers: z.array(answerSchema),
  assignee: z.string(),
  closedBy: z.string(),
  notes: z.string(),
  parts: z.string(),
  cost: z.number().nullable(),
});
export const orderSchema = z.object({
  id: z.string(),
  number: z.number(),
  forklift_id: z.string(),
  title: z.string(),
  type: z.enum(["Preventivo", "Correctivo", "Inspección"]),
  status: z.enum(["Borrador", "Programada", "En curso", "En espera", "Completada", "Cancelada"]),
  priority: z.enum(["Baja", "Media", "Alta", "Crítica"]),
  assignee: z.string(),
  due: z.string().nullable(),
  requires_downtime: z.boolean(),
  plan_ids: z.array(z.string()),
  tasks: z.array(taskSchema),
  answers: z.array(answerSchema),
  notes: z.string(),
  parts: z.string(),
  cost: z.number().nullable(),
  started_at: z.string().nullable(),
  closed_at: z.string().nullable(),
  close_hours: z.number().nullable(),
  closed_by: z.string(),
  wait_reason: z.string(),
  snapshot: snapshotSchema.nullable(),
  version: z.number(),
  created_at: z.string(),
});
export type Order = z.infer<typeof orderSchema>;
const orderResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  orders: z.array(orderSchema).optional(),
});
const allowedTransitions: Record<string, string[]> = {
  Borrador: ["Borrador", "Programada", "Cancelada"],
  Programada: ["Programada", "En curso", "Cancelada"],
  "En curso": ["En curso", "En espera", "Completada", "Cancelada"],
  "En espera": ["En espera", "En curso", "Cancelada"],
};
export function OrderDetail({
  order,
  equipment,
  open,
  onOpenChange,
  onUpdated,
}: {
  order: Order;
  equipment: Equipment | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onUpdated: (o: Order) => void;
}) {
  const [status, setStatus] = useState(order.status);
  const [answers, setAnswers] = useState(order.answers);
  const [notes, setNotes] = useState(order.notes);
  const [parts, setParts] = useState(order.parts);
  const [cost, setCost] = useState(order.cost?.toString() ?? "");
  const [waitReason, setWaitReason] = useState(order.wait_reason);
  const [assignee, setAssignee] = useState(order.assignee);
  const [due, setDue] = useState(order.due ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    setStatus(order.status);
    setAnswers(order.answers);
    setNotes(order.notes);
    setParts(order.parts);
    setCost(order.cost?.toString() ?? "");
    setWaitReason(order.wait_reason);
    setAssignee(order.assignee);
    setDue(order.due ?? "");
    setMessage("");
  }, [order]);
  const completed = ["Completada", "Cancelada"].includes(order.status);
  const options = allowedTransitions[order.status] ?? [order.status];
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          answers,
          notes,
          parts,
          cost: cost ? Number(cost) : null,
          waitReason,
          assignee,
          due: due || null,
          version: order.version,
        }),
      });
      const data = orderResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok && data.orders?.[0]) onUpdated(data.orders[0]);
    } catch {
      setMessage("No se pudo guardar la orden.");
    } finally {
      setBusy(false);
    }
  }
  function downloadActa() {
    const snap = order.snapshot;
    if (!snap) return;
    void pdf(
      `Acta · ${order.title}`,
      [
        `${snap.brand ?? equipment?.brand ?? ""} ${snap.model ?? equipment?.model ?? ""}`,
        `Cierre: ${new Date(snap.at).toLocaleString("es-CO")} · Horas acumuladas: ${snap.hours ?? "Sin dato"}`,
        `Responsable: ${snap.assignee} · Confirmó: ${snap.closedBy}`,
        ...snap.tasks.map((t) => {
          const a = snap.answers.find((x) => x.taskId === t.id);
          return `${t.name}: ${a?.result} · ${a?.note || "Sin observación"}`;
        }),
        `Repuestos: ${snap.parts || "No registrados"}`,
        `Observaciones: ${snap.notes || "Sin observaciones"}`,
      ],
      `${(snap.code ?? equipment?.code ?? "orden")}-${order.id.slice(0, 8)}-acta.pdf`,
    );
  }
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`OT-${String(order.number).padStart(4, "0")} · ${equipment?.code ?? "Equipo"}`}
      description={`Orden de ${order.type.toLowerCase()}`}
      wide
    >
      <div className="order-summary">
        <h2>
          {order.title}
        </h2>
        <Tag>{order.status}</Tag>
        <p>
          {order.type} · {order.assignee || "Sin responsable"} · {order.due ?? "Sin fecha"}
        </p>
        <p>
          {order.requires_downtime
            ? "Requiere parada durante la intervención"
            : "No requiere parada"}
        </p>
      </div>
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      {completed ? (
        <>
          <p>{order.notes || "Sin observaciones."}</p>
          {order.tasks.map((t) => {
            const answer = order.answers.find((a) => a.taskId === t.id);
            return (
              <div key={t.id} className="list-row">
                <div className="grow">
                  <strong>{t.name}</strong>
                  <small>{answer?.note || "Sin observación"}</small>
                </div>
                <Tag>{answer?.result ?? "Sin dato"}</Tag>
              </div>
            );
          })}
          {order.cost !== null && (
            <p>
              Costo registrado:{" "}
              {new Intl.NumberFormat("es-CO", {
                style: "currency",
                currency: "COP",
                maximumFractionDigits: 0,
              }).format(order.cost)}
            </p>
          )}
          {order.wait_reason && <p>Motivo: {order.wait_reason}</p>}
          {order.snapshot && (
            <button className="btn primary" onClick={downloadActa}>
              Descargar acta PDF
            </button>
          )}
        </>
      ) : (
        <form className="form-grid" onSubmit={save}>
          <div className="field">
            <label htmlFor="ord-status">Estado de la orden</label>
            <select
              id="ord-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as Order["status"])}
            >
              {options.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ord-assignee">Responsable</label>
            <input id="ord-assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ord-due">Fecha programada</label>
            <input id="ord-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </div>
          <div className="reading-current">
            <small>Horas actuales del equipo</small>
            <strong>{equipment?.hours_accumulated ?? "—"} h</strong>
          </div>
          <div className="span-2">
            <h3>Checklist de ejecución</h3>
            {order.tasks.map((t) => {
              const idx = answers.findIndex((a) => a.taskId === t.id);
              const answer = answers[idx];
              return (
                <div className="checklist-item" key={t.id}>
                  <div>
                    <strong>{t.name}</strong>
                    {t.critical && <Tag tone="danger">Crítico si no cumple</Tag>}
                  </div>
                  <div className="field">
                    <label htmlFor={`res-${t.id}`}>Resultado</label>
                    <select
                      id={`res-${t.id}`}
                      value={answer?.result ?? "Pendiente"}
                      onChange={(e) =>
                        setAnswers((prev) =>
                          prev.map((a, n) =>
                            n === idx
                              ? { ...a, result: e.target.value as Order["answers"][number]["result"] }
                              : a,
                          ),
                        )
                      }
                    >
                      {["Pendiente", "Cumple", "No cumple", "No aplica"].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`note-${t.id}`}>Observación</label>
                    <input
                      id={`note-${t.id}`}
                      value={answer?.note ?? ""}
                      onChange={(e) =>
                        setAnswers((prev) =>
                          prev.map((a, n) => (n === idx ? { ...a, note: e.target.value } : a)),
                        )
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="field span-2">
            <label htmlFor="ord-notes">Resultados y observaciones</label>
            <textarea id="ord-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
          <div className="field span-2">
            <label htmlFor="ord-parts">Repuestos utilizados</label>
            <textarea id="ord-parts" value={parts} onChange={(e) => setParts(e.target.value)} rows={2} />
          </div>
          <div className="field">
            <label htmlFor="ord-cost">Costo de la orden (COP)</label>
            <input id="ord-cost" type="number" min={0} value={cost} onChange={(e) => setCost(e.target.value)} />
          </div>
          <div className="field span-2">
            <label htmlFor="ord-reason">Motivo de espera o cancelación</label>
            <textarea
              id="ord-reason"
              value={waitReason}
              onChange={(e) => setWaitReason(e.target.value)}
              rows={2}
            />
          </div>
          <p className="form-help span-2">
            Solo «Cumple» renueva una tarea. «No cumple» genera una incidencia; si
            el ítem es crítico, bloquea el equipo. Cerrar esta orden no libera
            otras causas de parada.
          </p>
          <button className="btn primary" disabled={busy} type="submit">
            Guardar orden
          </button>
        </form>
      )}
    </Dialog>
  );
}
