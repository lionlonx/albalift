"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Forklift, FileDown, Gauge, QrCode, ShieldCheck, Truck, Wrench } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Tag } from "@/components/real-app/tag";
import { QuickDialog, type QuickKind } from "@/components/real-app/quick-dialogs";
import { conditionOf } from "@/lib/real-app/derive";
import { compressImage } from "@/lib/real-app/image";
import { invalidateCache } from "@/lib/real-app/cache";
import {
  EquipmentFields,
  type Equipment,
  type Site,
  type FormState,
  fromEquipment,
  toPayload,
  commercialEnum,
  conditionEnum,
} from "./equipment-fields";
import { planStatus, type PlanStatus } from "@/lib/real-app/status";
import { pdf, qrData, equipmentTechnicalSheet } from "@/lib/real-app/files";

const planSchema = z.object({
  id: z.string(),
  forklift_id: z.string(),
  task: z.string(),
  interval_hours: z.number().nullable(),
  interval_days: z.number().nullable(),
  last_done_at: z.string().nullable(),
  base_hours: z.number().nullable(),
  notes: z.string(),
  version: z.number(),
});
const readingSchema = z.object({
  id: z.string(),
  value: z.number(),
  observed_at: z.string(),
});
const transferSchema = z.object({
  id: z.string(),
  forklift_id: z.string(),
  from_site_id: z.string().nullable(),
  to_site_id: z.string(),
  started_at: z.string(),
  received_at: z.string().nullable(),
  reason: z.string(),
});
const clientSchema = z.object({ id: z.string(), name: z.string() });
const orderLite = z.object({ forklift_id: z.string(), status: z.string(), requires_downtime: z.boolean(), started_at: z.string().nullable(), closed_at: z.string().nullable() });
const issueLite = z.object({ id: z.string(), forklift_id: z.string(), title: z.string(), critical: z.boolean(), status: z.string(), evidence: z.string() });
const planResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  plans: z.array(planSchema).optional(),
});
const readingResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  readings: z.array(readingSchema).optional(),
});
const transferResponse = z.object({
  error: z.string().optional(),
  transfers: z.array(transferSchema).optional(),
});
const clientResponse = z.object({
  error: z.string().optional(),
  clients: z.array(clientSchema).optional(),
});
const equipmentResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  equipment: z.array(z.unknown()).optional(),
});
type Tab = "Resumen" | "Hoja de vida" | "Mantenimiento" | "Datos" | "Archivos" | "Ubicaciones";
const tabs: Tab[] = ["Resumen", "Hoja de vida", "Mantenimiento", "Datos", "Archivos", "Ubicaciones"];
const overallOrder: PlanStatus[] = ["Vencido", "Sin datos", "Próximo", "Al día"];

export function EquipmentDetail({
  equipment,
  sites,
  open,
  onOpenChange,
  onUpdated,
  onArchive,
}: {
  equipment: Equipment;
  sites: Site[];
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onUpdated: (e: Equipment) => void;
  onArchive?: () => void;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("Resumen");
  const [plans, setPlans] = useState<z.infer<typeof planSchema>[]>([]);
  const [readings, setReadings] = useState<z.infer<typeof readingSchema>[]>([]);
  const [transfers, setTransfers] = useState<z.infer<typeof transferSchema>[]>([]);
  const [clients, setClients] = useState<z.infer<typeof clientSchema>[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [editForm, setEditForm] = useState<FormState>(fromEquipment(equipment));
  const [newReading, setNewReading] = useState("");
  const [planForm, setPlanForm] = useState({
    task: "",
    intervalHours: "",
    intervalDays: "",
    lastDoneAt: "",
  });
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [editingData, setEditingData] = useState(false);
  const [quick, setQuick] = useState<QuickKind | null>(null);
  const [editing, setEditing] = useState<"condition" | "commercial" | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [orders, setOrders] = useState<z.infer<typeof orderLite>[]>([]);
  const [issues, setIssues] = useState<z.infer<typeof issueLite>[]>([]);

  useEffect(() => {
    if (!open) return;
    setEditForm(fromEquipment(equipment));
    setEditingData(false);
    void loadAll();
  }, [open, equipment.id]);

  async function loadAll() {
    setBusy(true);
    try {
      const [rp, rr, rt, rc] = await Promise.all([
        fetch("/api/maintenance"),
        fetch(`/api/fleet/${equipment.id}/readings`),
        fetch("/api/transfers"),
        fetch("/api/clients"),
      ]);
      if ([rp, rr, rt, rc].some((r) => r.status === 401)) {
        router.replace("/login");
        return;
      }
      const dp = planResponse.parse(await rp.json());
      const dr = readingResponse.parse(await rr.json());
      const dt = transferResponse.parse(await rt.json());
      const dc = clientResponse.parse(await rc.json());
      setPlans((dp.plans ?? []).filter((p) => p.forklift_id === equipment.id));
      setReadings(dr.readings ?? []);
      setTransfers((dt.transfers ?? []).filter((t) => t.forklift_id === equipment.id));
      setClients(dc.clients ?? []);
      const [ro, ri, rs] = await Promise.all([fetch("/api/orders"), fetch("/api/issues"), fetch("/api/auth/session")]);
      setOrders(z.object({ orders: z.array(orderLite).optional() }).parse(await ro.json()).orders ?? []);
      setIssues(z.object({ issues: z.array(issueLite).optional() }).parse(await ri.json()).issues ?? []);
      if (rs.ok) setEmail(z.object({ email: z.string().optional() }).parse(await rs.json()).email ?? "");
    } catch {
      setMessage("No se pudo cargar la información completa.");
    } finally {
      setBusy(false);
    }
  }

  const site = sites.find((s) => s.id === equipment.site_id);
  const overall =
    plans.length === 0
      ? null
      : overallOrder.find((s) =>
          plans.some((p) => planStatus(p, equipment.hours_accumulated) === s),
        )!;
  const lastReading = readings[0];
  const condition = conditionOf(equipment, issues, orders);
  const openTransfer = transfers.find((t) => !t.received_at);
  const transitTo = openTransfer ? (sites.find((x) => x.id === openTransfer.to_site_id)?.name ?? "destino") : "";
  const openIssues = issues.filter((i) => i.forklift_id === equipment.id && i.status === "Abierta");
  const stopHours = orders
    .filter((o) => o.forklift_id === equipment.id && o.requires_downtime && o.started_at)
    .reduce((n, o) => {
      const start = Date.parse(o.started_at ?? "");
      const end = o.closed_at ? Date.parse(o.closed_at) : o.status === "En curso" ? Date.now() : start;
      return n + Math.max(0, end - start) / 3600000;
    }, 0);
  const usage = (() => {
    const pts = readings
      .map((r) => ({ t: Date.parse(r.observed_at), v: r.value }))
      .filter((p) => p.t >= Date.now() - 30 * 86400000)
      .sort((a, b) => a.t - b.t);
    if (pts.length < 3) return null;
    const span = (pts[pts.length - 1].t - pts[0].t) / 86400000;
    if (span < 7) return null;
    return { daily: (pts[pts.length - 1].v - pts[0].v) / span, days: Math.round(span) };
  })();
  const fmtWhen = (iso: string) =>
    new Date(iso).toLocaleString("es-CO", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  async function refreshEquipment() {
    try {
      const r = await fetch("/api/fleet");
      const data = z.object({ equipment: z.array(z.unknown()).optional() }).parse(await r.json());
      const fresh = (data.equipment ?? []).find((x) => typeof x === "object" && x !== null && "id" in x && (x as { id: string }).id === equipment.id);
      if (fresh) onUpdated(fresh as Equipment);
    } catch {
      /* la ficha se actualizará en la próxima carga */
    }
  }

  async function saveField(patch: Partial<FormState>) {
    setBusy(true);
    setMessage("");
    try {
      const merged = { ...fromEquipment(equipment), ...patch };
      const r = await fetch(`/api/fleet/${equipment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...toPayload(merged), version: equipment.version }),
      });
      const data = z
        .object({
          error: z.string().optional(),
          message: z.string().optional(),
          equipment: z.array(z.record(z.string(), z.unknown())).optional(),
        })
        .parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok && data.equipment?.[0]) onUpdated(data.equipment[0] as unknown as Equipment);
    } catch {
      setMessage("No se pudo guardar el cambio.");
    } finally {
      setBusy(false);
    }
  }

  async function saveDatos(e: FormEvent) {
    e.preventDefault();
    await saveField(editForm);
  }

  async function registerReading(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/fleet/${equipment.id}/readings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value: Number(newReading) }),
      });
      const data = readingResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok && data.readings?.[0]) {
        setReadings((prev) => [data.readings![0], ...prev]);
        onUpdated({ ...equipment, hours_accumulated: Number(newReading) });
        setNewReading("");
      }
    } catch {
      setMessage("No se pudo registrar la lectura.");
    } finally {
      setBusy(false);
    }
  }

  async function createPlan(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          forkliftId: equipment.id,
          task: planForm.task,
          intervalHours: planForm.intervalHours ? Number(planForm.intervalHours) : null,
          intervalDays: planForm.intervalDays ? Number(planForm.intervalDays) : null,
          lastDoneAt: planForm.lastDoneAt || null,
          baseHours: planForm.lastDoneAt ? equipment.hours_accumulated : null,
        }),
      });
      const data = planResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) {
        setPlans((prev) => [...prev, ...(data.plans ?? [])]);
        setPlanForm({ task: "", intervalHours: "", intervalDays: "", lastDoneAt: "" });
        setShowPlanForm(false);
      }
    } catch {
      setMessage("No se pudo crear el plan.");
    } finally {
      setBusy(false);
    }
  }

  async function completePlan(p: z.infer<typeof planSchema>) {
    setBusy(true);
    setMessage("");
    try {
      const today = new Date().toISOString().slice(0, 10);
      const r = await fetch(`/api/maintenance/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task: p.task,
          intervalHours: p.interval_hours,
          intervalDays: p.interval_days,
          lastDoneAt: today,
          baseHours: equipment.hours_accumulated,
          notes: p.notes,
          version: p.version,
        }),
      });
      const data = planResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok && data.plans?.[0]) {
        const updated = data.plans[0];
        setPlans((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      }
    } catch {
      setMessage("No se pudo cumplir la tarea.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadPhoto(file: File) {
    setBusy(true);
    setMessage("");
    try {
      const form = new FormData();
      form.append("photo", await compressImage(file));
      const r = await fetch(`/api/fleet/${equipment.id}/photo`, {
        method: "POST",
        body: form,
      });
      const data = z
        .object({ error: z.string().optional(), photoUrl: z.string().optional() })
        .parse(await r.json());
      if (data.error) setMessage(data.error);
      else if (data.photoUrl) onUpdated({ ...equipment, photo_url: data.photoUrl });
    } catch {
      setMessage("No se pudo subir la foto.");
    } finally {
      setBusy(false);
    }
  }
  async function removePhoto() {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/fleet/${equipment.id}/photo`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
      });
      const data = equipmentResponse.parse(await r.json());
      if (data.error) setMessage(data.error);
      else onUpdated({ ...equipment, photo_url: null });
    } catch {
      setMessage("No se pudo quitar la foto.");
    } finally {
      setBusy(false);
    }
  }

  async function downloadPdf() {
    const clientName = clients.find((c) => c.id === site?.client_id)?.name;
    const money = (n: number | null) =>
      n === null
        ? "Sin dato"
        : new Intl.NumberFormat("es-CO", {
            style: "currency",
            currency: "COP",
            maximumFractionDigits: 0,
          }).format(n);
    await equipmentTechnicalSheet({
      code: equipment.code,
      title: `${equipment.brand} ${equipment.model}`,
      badges: [equipment.condition, equipment.commercial, equipment.energy],
      photoUrl: equipment.photo_url,
      fileName: `${equipment.code}-ficha.pdf`,
      rows: [
        { label: "Serie", value: equipment.serial || "Sin dato" },
        { label: "Año", value: equipment.year?.toString() ?? "Sin dato" },
        { label: "Capacidad de carga", value: equipment.capacity ? `${equipment.capacity} kg` : "Sin dato" },
        { label: "Mástil", value: equipment.mast || "Sin dato" },
        { label: "Llantas", value: equipment.tires || "Sin dato" },
        { label: "Batería", value: equipment.battery || "No aplica / sin dato" },
        { label: "Propiedad", value: equipment.ownership },
        { label: "Proveedor", value: equipment.supplier || "Sin dato" },
        { label: "Fecha de compra", value: equipment.purchased_at ?? "Sin dato" },
        { label: "Garantía", value: equipment.warranty || "Sin dato" },
        { label: "Costo de compra", value: money(equipment.cost) },
        { label: "Cliente", value: clientName ?? "Sin dato" },
        { label: "Sede actual", value: site?.name ?? "Sin ubicación confirmada" },
        { label: "Horas acumuladas", value: `${equipment.hours_accumulated} h` },
        { label: "Mantenimiento", value: overall ?? "Sin planes asignados" },
        ...plans.map((p) => ({
          label: p.task,
          value: `cada ${p.interval_hours ?? "—"} h / ${p.interval_days ?? "—"} días · base ${p.base_hours ?? "pendiente"} h · último ${p.last_done_at ?? "pendiente"}`,
        })),
        ...(equipment.notes ? [{ label: "Notas", value: equipment.notes, span: true }] : []),
      ],
    });
  }
  async function openQr() {
    setQr("");
    try {
      setQr(await qrData(equipment.id));
    } catch {
      setQr(null);
      setMessage("No se pudo generar el QR.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={equipment.code}
      description="Información operativa, acciones e historial del equipo."
      wide
    >
      <div className="asset-detail">
        <div className="asset-hero">
          <div className="asset-image">
            {equipment.photo_url ? (
              <img src={equipment.photo_url} alt={`Equipo ${equipment.code}`} decoding="async" />
            ) : (
              <Forklift size={64} />
            )}
          </div>
          <div className="grow">
            <div className="card-kicker">
              {equipment.energy} · {equipment.capacity ? equipment.capacity.toLocaleString("es-CO") : "—"} KG
            </div>
            <h2>
              {equipment.brand} {equipment.model}
            </h2>
            <p>{site?.name ?? "Ubicación pendiente"}</p>
            <div className="row-actions">
              <Tag>{condition}</Tag>
              <Tag>{transitTo ? "En tránsito" : equipment.commercial}</Tag>
            </div>
          </div>
          <div className="hours-display">
            <strong>
              {equipment.hours_accumulated.toLocaleString("es-CO")}
              <small> h</small>
            </strong>
            <span>Acumuladas del equipo</span>
            <small>Contador: {(lastReading?.value ?? equipment.hours_accumulated).toLocaleString("es-CO")} h</small>
          </div>
        </div>
        <div className="detail-actions">
          <button className="btn primary" onClick={() => setQuick("reading")}>
            <Gauge size={16} />
            Registrar lectura
          </button>
          <button className="btn" onClick={() => setQuick("inspection")}>
            <ShieldCheck size={16} />
            Revisar equipo
          </button>
          <button className="btn" onClick={() => setQuick("order")}>
            <Wrench size={16} />
            Crear orden
          </button>
          <button className="btn" onClick={() => router.push("/map")}>
            <Truck size={16} />
            Trasladar
          </button>
          <button className="btn" onClick={() => void downloadPdf()}>
            <FileDown size={16} />
            Ficha PDF
          </button>
          <button className="btn" onClick={() => void openQr()}>
            <QrCode size={16} />
            QR
          </button>
        </div>
      <div className="filter-chips">
        {tabs.map((t) => (
          <button key={t} className={tab === t ? "selected" : ""} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      {tab === "Resumen" && (
        <>
          <dl className="facts">
            <div>
              <dt>Condición técnica</dt>
              <dd>{condition}</dd>
            </div>
            <div>
              <dt>Mantenimiento</dt>
              <dd>{overall ?? "Sin planes"}</dd>
            </div>
            <div>
              <dt>Cliente</dt>
              <dd>{clients.find((c) => c.id === site?.client_id)?.name ?? "Sin asignar"}</dd>
            </div>
            <div>
              <dt>Ubicación confirmada</dt>
              <dd>{transitTo ? `En tránsito: ${transitTo}` : (site?.name ?? "Pendiente")}</dd>
            </div>
            <div>
              <dt>Última lectura</dt>
              <dd>{lastReading ? fmtWhen(lastReading.observed_at) : "Sin lecturas"}</dd>
            </div>
            <div>
              <dt>Uso estimado</dt>
              <dd>
                {usage
                  ? `${usage.daily.toLocaleString("es-CO", { maximumFractionDigits: 1 })} h/día · ventana ${usage.days} días`
                  : "No calculable: se necesitan 3 lecturas en al menos 7 días"}
              </dd>
            </div>
            <div>
              <dt>Parada registrada</dt>
              <dd>{stopHours.toLocaleString("es-CO", { maximumFractionDigits: 1 })} h</dd>
            </div>
            <div>
              <dt>Próxima revisión documental</dt>
              <dd>{equipment.warranty || "Sin dato"}</dd>
            </div>
          </dl>
          {openIssues.map((i) => (
            <div key={i.id} className="message error">
              <b>
                {i.critical ? "Crítica" : "Normal"}: {i.title}
              </b>
              <p>{i.evidence}</p>
              <button className="btn" onClick={() => router.push("/issues")}>
                Resolver incidencia
              </button>
            </div>
          ))}
          <div className="row-actions">
            <button className="btn" onClick={() => setEditing("condition")}>
              Cambiar estado técnico
            </button>
            <button className="btn" onClick={() => setEditing("commercial")}>
              Situación comercial
            </button>
          </div>
        </>
      )}
      {tab === "Hoja de vida" && (
        <div>
          <form className="page-actions" onSubmit={registerReading}>
            <input
              type="number"
              step="0.1"
              placeholder="Nueva lectura (h)"
              value={newReading}
              onChange={(e) => setNewReading(e.target.value)}
              required
            />
            <button className="btn primary" disabled={busy} type="submit">
              Registrar lectura
            </button>
          </form>
          {readings.length ? (
            readings.map((r) => (
              <div className="list-row" key={r.id}>
                <div className="grow">
                  <strong>Lectura registrada · {r.value} h físicas</strong>
                  <small>
                    Observada {new Date(r.observed_at).toLocaleString("es-CO")}
                  </small>
                </div>
              </div>
            ))
          ) : (
            <p className="muted">Sin lecturas registradas todavía.</p>
          )}
        </div>
      )}
      {tab === "Mantenimiento" && (
        <div>
          <div className="page-actions">
            <button className="btn primary" onClick={() => setShowPlanForm((v) => !v)}>
              {showPlanForm ? "Cancelar" : "Asignar o actualizar plan"}
            </button>
          </div>
          {showPlanForm && (
            <form className="form-grid" onSubmit={createPlan}>
              <div className="field">
                <label htmlFor="pl-task">Tarea</label>
                <input
                  id="pl-task"
                  value={planForm.task}
                  onChange={(e) => setPlanForm({ ...planForm, task: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="pl-hours">Intervalo (horas)</label>
                <input
                  id="pl-hours"
                  type="number"
                  value={planForm.intervalHours}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, intervalHours: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="pl-days">Intervalo (días)</label>
                <input
                  id="pl-days"
                  type="number"
                  value={planForm.intervalDays}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, intervalDays: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="pl-last">Último cumplimiento</label>
                <input
                  id="pl-last"
                  type="date"
                  value={planForm.lastDoneAt}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, lastDoneAt: e.target.value })
                  }
                />
              </div>
              <button className="btn primary" disabled={busy} type="submit">
                Guardar plan
              </button>
            </form>
          )}
          {plans.length ? (
            plans.map((p) => {
              const st = planStatus(p, equipment.hours_accumulated);
              return (
                <div className="list-row" key={p.id}>
                  <div className="grow">
                    <strong>{p.task}</strong>
                    <small>
                      Intervalo: {p.interval_hours ? `${p.interval_hours} h` : "—"} /{" "}
                      {p.interval_days ? `${p.interval_days} días` : "—"} · Base:{" "}
                      {p.base_hours ?? "Pendiente"} h · {p.last_done_at ?? "Pendiente"}
                    </small>
                  </div>
                  <span className="tag">{st}</span>
                  <button className="btn" disabled={busy} onClick={() => void completePlan(p)}>
                    Marcar cumplida
                  </button>
                </div>
              );
            })
          ) : (
            <p className="muted">Sin planes de mantenimiento todavía.</p>
          )}
        </div>
      )}
      {tab === "Datos" &&
        (editingData ? (
          <form
            className="form-grid"
            onSubmit={async (e) => {
              await saveDatos(e);
              setEditingData(false);
            }}
          >
            <EquipmentFields idPrefix="detail" form={editForm} setForm={setEditForm} sites={sites} />
            <div className="row-actions span-2">
              <button className="btn primary" disabled={busy} type="submit">
                Guardar cambios
              </button>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  setEditForm(fromEquipment(equipment));
                  setEditingData(false);
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <>
            <dl className="facts">
              <div>
                <dt>Código</dt>
                <dd>{equipment.code}</dd>
              </div>
              <div>
                <dt>Serie</dt>
                <dd>{equipment.serial || "Sin dato"}</dd>
              </div>
              <div>
                <dt>Año</dt>
                <dd>{equipment.year ?? "Sin dato"}</dd>
              </div>
              <div>
                <dt>Mástil</dt>
                <dd>{equipment.mast || "Sin dato"}</dd>
              </div>
              <div>
                <dt>Llantas</dt>
                <dd>{equipment.tires || "Sin dato"}</dd>
              </div>
              <div>
                <dt>Batería</dt>
                <dd>{equipment.battery || "No aplica / sin dato"}</dd>
              </div>
              <div>
                <dt>Propiedad</dt>
                <dd>{equipment.ownership}</dd>
              </div>
              <div>
                <dt>Proveedor</dt>
                <dd>{equipment.supplier || "Sin dato"}</dd>
              </div>
              <div>
                <dt>Compra</dt>
                <dd>{equipment.purchased_at ?? "Sin dato"}</dd>
              </div>
              <div>
                <dt>Garantía hasta</dt>
                <dd>{equipment.warranty || "Sin dato"}</dd>
              </div>
              <div>
                <dt>Costo de compra</dt>
                <dd>{equipment.cost === null ? "Sin dato" : new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(equipment.cost)}</dd>
              </div>
              <div>
                <dt>Capacidad</dt>
                <dd>{equipment.capacity ? `${equipment.capacity.toLocaleString("es-CO")} kg` : "Sin dato"}</dd>
              </div>
            </dl>
            <p>{equipment.notes || "Sin notas."}</p>
            <div className="row-actions">
              <button className="btn" onClick={() => setEditingData(true)}>
                Editar ficha
              </button>
              {onArchive && (
                <button className="btn" onClick={onArchive}>
                  Archivar equipo
                </button>
              )}
            </div>
          </>
        ))}
      {tab === "Archivos" && (
        <div>
          <div className="field">
            <label htmlFor="detail-photo">
              {equipment.photo_url ? "Cambiar foto" : "Subir foto"}
            </label>
            <input
              id="detail-photo"
              type="file"
              accept="image/*"
              capture="environment"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadPhoto(file);
                e.target.value = "";
              }}
            />
          </div>
          {equipment.photo_url ? (
            <>
              <img src={equipment.photo_url} alt="" className="equipment-photo" />
              <button className="btn danger-btn" disabled={busy} onClick={() => void removePhoto()}>
                Quitar foto
              </button>
            </>
          ) : (
            <div className="empty-state">
              <span>↗</span>
              <h3>Todo en orden por aquí</h3>
              <p>No hay archivos para este equipo todavía.</p>
            </div>
          )}
        </div>
      )}
      {tab === "Ubicaciones" && (
        <div>
          <p className="notice neutral">
            Última confirmación:{" "}
            {site ? `${site.name} · ${site.address ?? ""}` : "Sin ubicación confirmada"}
          </p>
          {transfers.length ? (
            transfers.map((t) => (
              <div className="list-row" key={t.id}>
                <div className="grow">
                  <strong>
                    {sites.find((s) => s.id === t.from_site_id)?.name ?? "Sin sede"} →{" "}
                    {sites.find((s) => s.id === t.to_site_id)?.name}
                  </strong>
                  <small>
                    {t.reason} · {new Date(t.started_at).toLocaleDateString("es-CO")}
                  </small>
                </div>
                <span className="tag">{t.received_at ? "Recibido" : "En tránsito"}</span>
              </div>
            ))
          ) : (
            <p className="muted">Sin traslados registrados.</p>
          )}
        </div>
      )}
      </div>
      {quick && (
        <QuickDialog
          kind={quick}
          equipment={[equipment]}
          plans={plans}
          assignee={email}
          onClose={() => setQuick(null)}
          onDone={(m) => {
            invalidateCache("/api/alerts");
            setQuick(null);
            setMessage(m);
            void loadAll();
            void refreshEquipment();
          }}
        />
      )}
      {editing && (
        <Dialog
          open
          onOpenChange={(v) => !v && setEditing(null)}
          title={editing === "condition" ? "Cambiar estado técnico" : "Situación comercial"}
          description="Se guarda en tu base de datos."
        >
          <div className="form-grid">
            <div className="field span-2">
              <label htmlFor="ed-sel">{editing === "condition" ? "Condición técnica" : "Situación comercial"}</label>
              <select
                id="ed-sel"
                value={editing === "condition" ? equipment.condition : equipment.commercial}
                disabled={busy}
                onChange={(e) => {
                  const v = e.target.value;
                  void saveField(editing === "condition" ? { condition: v as FormState["condition"] } : { commercial: v as FormState["commercial"] });
                  setEditing(null);
                }}
              >
                {(editing === "condition" ? conditionEnum.options : commercialEnum.options).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <p className="form-help span-2">
              La condición técnica cambia sola con fallas críticas y órdenes con parada; aquí solo se define el estado
              manual.
            </p>
          </div>
        </Dialog>
      )}
      {qr !== null && (
        <Dialog open onOpenChange={(v) => !v && setQr(null)} title="Etiqueta QR" description="Escanéalo para abrir la ficha del equipo.">
          <div className="qr-view">
            {qr ? <img src={qr} alt={`QR para ${equipment.code}`} width={256} height={256} /> : <p>Generando QR…</p>}
            <h2>{equipment.code}</h2>
            <p>
              {equipment.brand} {equipment.model}
            </p>
            <p>Abre la ficha en la dirección donde está alojada esta aplicación. Requiere iniciar sesión.</p>
            <div className="row-actions">
              <button
                className="btn"
                disabled={!qr}
                onClick={() => {
                  const link = document.createElement("a");
                  link.href = qr;
                  link.download = `${equipment.code}-QR.png`;
                  link.click();
                }}
              >
                Descargar PNG
              </button>
              <button
                className="btn primary"
                disabled={!qr}
                onClick={() =>
                  void pdf(
                    "Etiqueta de equipo",
                    [equipment.code, `${equipment.brand} ${equipment.model}`, "Escanea para consultar la ficha. No contiene credenciales."],
                    `${equipment.code}-etiqueta.pdf`,
                    qr,
                  )
                }
              >
                Etiqueta PDF
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </Dialog>
  );
}
