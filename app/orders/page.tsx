"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Dialog } from "@/components/ui/dialog";
import { AppShell } from "@/components/real-app/shell";
import { ArrowRight, Clock3, Plus } from "lucide-react";
import { Panel, Empty } from "@/components/real-app/panel";
import { Tag } from "@/components/real-app/tag";
import { equipmentSchema, type Equipment } from "@/components/real-app/equipment-fields";
import { OrderDetail, orderSchema, type Order } from "@/components/real-app/order-detail";
const planSchema = z.object({
  id: z.string(),
  forklift_id: z.string(),
  task: z.string(),
  version: z.number(),
});
const fleetResponse = z.object({
  error: z.string().optional(),
  equipment: z.array(equipmentSchema).optional(),
});
const planResponse = z.object({
  error: z.string().optional(),
  plans: z.array(planSchema).optional(),
});
const orderResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  orders: z.array(orderSchema).optional(),
});
const typeOptions = ["Preventivo", "Correctivo", "Inspección"] as const;
const priorityOptions = ["Baja", "Media", "Alta", "Crítica"] as const;
const filters = ["Todas", "Borrador", "Programada", "En curso", "En espera", "Completada", "Cancelada"];
export default function OrdersPage() {
  const router = useRouter();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [plans, setPlans] = useState<z.infer<typeof planSchema>[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("Todas");
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState("");
  const [forkliftId, setForkliftId] = useState("");
  const [type, setType] = useState<(typeof typeOptions)[number]>("Correctivo");
  const [priority, setPriority] = useState<(typeof priorityOptions)[number]>("Media");
  const [assignee, setAssignee] = useState("");
  const [due, setDue] = useState("");
  const [description, setDescription] = useState("");
  const [requiresDowntime, setRequiresDowntime] = useState(false);
  const [planIds, setPlanIds] = useState<string[]>([]);
  useEffect(() => {
    void load();
  }, []);
  async function load() {
    setLoading(true);
    try {
      const [rf, rp, ro] = await Promise.all([
        fetch("/api/fleet"),
        fetch("/api/maintenance"),
        fetch("/api/orders"),
      ]);
      if (rf.status === 401 || rp.status === 401 || ro.status === 401) {
        router.replace("/login");
        return;
      }
      const df = fleetResponse.parse(await rf.json());
      const dp = planResponse.parse(await rp.json());
      const doo = orderResponse.parse(await ro.json());
      if (df.error) setMessage(df.error);
      else if (dp.error) setMessage(dp.error);
      else if (doo.error) setMessage(doo.error);
      setEquipment(df.equipment ?? []);
      setPlans(dp.plans ?? []);
      setOrders(doo.orders ?? []);
      const q = new URLSearchParams(window.location.search);
      const pre = q.get("new");
      if (pre) {
        setForkliftId(pre);
        setType("Preventivo");
        const plan = q.get("plan");
        if (plan) setPlanIds([plan]);
        setDescription("Mantenimiento preventivo programado");
        setCreating(true);
      }
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  function equipmentOf(id: string) {
    return equipment.find((x) => x.id === id) ?? null;
  }
  const plansForForklift = useMemo(
    () => plans.filter((p) => p.forklift_id === forkliftId),
    [plans, forkliftId],
  );
  function togglePlan(id: string) {
    setPlanIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }
  async function createOrder(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          forkliftId,
          title: description,
          type,
          priority,
          assignee,
          due: due || null,
          requiresDowntime,
          planIds: type === "Preventivo" ? planIds : [],
        }),
      });
      const data = orderResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) {
        setOrders((prev) => [...(data.orders ?? []), ...prev]);
        setForkliftId("");
        setType("Correctivo");
        setPriority("Media");
        setAssignee("");
        setDue("");
        setDescription("");
        setRequiresDowntime(false);
        setPlanIds([]);
        setCreating(false);
      }
    } catch {
      setMessage("No se pudo crear la orden.");
    } finally {
      setBusy(false);
    }
  }
  const rows = orders.filter((o) => filter === "Todas" || o.status === filter);
  const openOrder = orders.find((o) => o.id === openId) ?? null;
  return (
    <AppShell active="Órdenes de trabajo">
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      {creating && (
        <>
          <Dialog open onOpenChange={(v) => !v && setCreating(false)} title="Crear orden de trabajo" description="Se guarda en tu base de datos." wide>
          {message && (
            <p role="alert" className="message error">
              {message}
            </p>
          )}
          <form className="form-grid" onSubmit={createOrder}>
            <div className="field">
              <label htmlFor="o-forklift">Equipo</label>
              <select
                id="o-forklift"
                value={forkliftId}
                onChange={(e) => {
                  setForkliftId(e.target.value);
                  setPlanIds([]);
                }}
                required
              >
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
            <div className="field">
              <label htmlFor="o-type">Tipo de orden</label>
              <select id="o-type" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
                {typeOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="o-priority">Prioridad</label>
              <select id="o-priority" value={priority} onChange={(e) => setPriority(e.target.value as typeof priority)}>
                {priorityOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="o-assignee">Responsable / proveedor</label>
              <input id="o-assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="o-due">Fecha programada</label>
              <input id="o-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </div>
            <div className="field span-2">
              <label htmlFor="o-desc">Descripción del trabajo</label>
              <textarea id="o-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} required />
            </div>
            <label className="checkbox span-2">
              <input type="checkbox" checked={requiresDowntime} onChange={(e) => setRequiresDowntime(e.target.checked)} />
              Requiere parada al iniciar la intervención
            </label>
            {type === "Preventivo" && forkliftId && (
              <div className="span-2 task-picker">
                <h3>Tareas incluidas</h3>
                {plansForForklift.map((p) => (
                  <label key={p.id} className="checkbox">
                    <input type="checkbox" checked={planIds.includes(p.id)} onChange={() => togglePlan(p.id)} />
                    {p.task}
                  </label>
                ))}
                {!plansForForklift.length && (
                  <p className="muted">Sin plan asignado. Se creará un checklist específico con la descripción.</p>
                )}
              </div>
            )}
            <p className="form-help span-2">
              Programar esta orden no detiene el equipo. No se permiten órdenes activas duplicadas para el mismo ciclo de
              tarea.
            </p>
            <button className="btn primary" disabled={busy} type="submit">
              Guardar orden
            </button>
          </form>
          </Dialog>
        </>
      )}
      <Panel
        title="Órdenes de trabajo"
        subtitle={`${orders.filter((o) => !["Completada", "Cancelada"].includes(o.status)).length} abiertas · ${orders.filter((o) => o.status === "Completada").length} completadas`}
        action={
          <button className="btn primary" onClick={() => {
              setMessage("");
              setCreating((v) => !v);
            }} disabled={!equipment.length}>
            <Plus size={16} />
            {creating ? "Cancelar" : "Crear orden"}
          </button>
        }
      >
        <div className="filter-chips">
          {filters.map((x) => (
            <button key={x} className={filter === x ? "selected" : ""} onClick={() => setFilter(x)}>
              {x}
            </button>
          ))}
        </div>
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : rows.length ? (
          <div className="cards-grid">
            {rows.map((o) => {
              const eq = equipmentOf(o.forklift_id);
              const doneCount = o.answers.filter((a) => a.result === "Cumple").length;
              return (
                <article className="order-card" key={o.id}>
                  <div className="order-top">
                    <b>OT-{String(o.number).padStart(4, "0")}</b>
                    <Tag>{o.status}</Tag>
                  </div>
                  <h3>
                    {eq?.code ?? "Equipo"} <span>· {o.type}</span>
                  </h3>
                  <p>{o.notes || o.title}</p>
                  <div className="order-meta">
                    <span>
                      <Clock3 size={14} />
                      {o.due
                        ? new Date(o.due + "T12:00:00").toLocaleDateString("es-CO", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : "Sin fecha"}
                    </span>
                    <span>{o.assignee || "Sin responsable"}</span>
                  </div>
                  <div className="progress-track">
                    <span style={{ width: `${(doneCount / Math.max(o.tasks.length, 1)) * 100}%` }} />
                  </div>
                  <div className="order-bottom">
                    <small>
                      {doneCount}/{o.tasks.length} tareas cumplidas
                    </small>
                    <button className="btn" onClick={() => setOpenId(o.id)}>
                      Abrir orden <ArrowRight size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <Empty>Crea una orden para programar el próximo trabajo.</Empty>
        )}
      </Panel>
      {openOrder && (
        <OrderDetail
          order={openOrder}
          equipment={equipmentOf(openOrder.forklift_id)}
          open={!!openId}
          onOpenChange={(v) => !v && setOpenId("")}
          onUpdated={(updated) => setOrders((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))}
        />
      )}
    </AppShell>
  );
}
