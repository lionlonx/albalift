"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import {
  ArrowUpRight,
  Check,
  Clock3,
  Forklift,
  ShieldAlert,
  Wrench,
  ClipboardCheck,
  Gauge,
  MapPin,
  Truck,
} from "lucide-react";
import { AppShell } from "@/components/real-app/shell";
import { Tag } from "@/components/real-app/tag";
import { equipmentSchema, siteSchema, type Equipment, type Site } from "@/components/real-app/equipment-fields";
import { orderSchema, type Order } from "@/components/real-app/order-detail";
import { planStatus } from "@/lib/real-app/status";
import { cachedJson } from "@/lib/real-app/cache";
import { QuickDialog, type QuickKind } from "@/components/real-app/quick-dialogs";
const planSchema = z.object({
  id: z.string(),
  task: z.string(),
  forklift_id: z.string(),
  interval_hours: z.number().nullable(),
  interval_days: z.number().nullable(),
  last_done_at: z.string().nullable(),
  base_hours: z.number().nullable(),
});
const alertSchema = z.object({
  type: z.string(),
  severity: z.string(),
  code: z.string(),
  title: z.string(),
  detail: z.string(),
});
const pendingSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.string(),
  due_date: z.string().nullable(),
});
const transferSchema = z.object({ forklift_id: z.string(), received_at: z.string().nullable() });
type Plan = z.infer<typeof planSchema>;
type Alert = z.infer<typeof alertSchema>;
type Pending = z.infer<typeof pendingSchema>;
async function get<T extends z.ZodType>(url: string, schema: T): Promise<z.infer<T> | "401"> {
  const r = await fetch(url);
  if (r.status === 401) return "401";
  return schema.parse(await r.json());
}
export default function HomePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [inTransit, setInTransit] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<QuickKind | null>(null);
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    void load();
  }, []);
  async function load() {
    try {
      cachedJson("/api/auth/session", 300000)
        .then((d: unknown) => {
          const parsed = z.object({ email: z.string().optional() }).safeParse(d);
          if (parsed.success) setEmail(parsed.data.email ?? "");
        })
        .catch(() => undefined);
      const [f, s, o, p, a, pd, t] = await Promise.all([
        get("/api/fleet", z.object({ equipment: z.array(equipmentSchema).optional() })),
        get("/api/sites", z.object({ sites: z.array(siteSchema).optional() })),
        get("/api/orders", z.object({ orders: z.array(orderSchema).optional() })),
        get("/api/maintenance", z.object({ plans: z.array(planSchema).optional() })),
        cachedJson("/api/alerts", 30000).then((d) => (d === null ? "401" : z.object({ alerts: z.array(alertSchema).optional() }).parse(d))),
        get("/api/pending", z.object({ items: z.array(pendingSchema).optional() })),
        get("/api/transfers", z.object({ transfers: z.array(transferSchema).optional() })),
      ]);
      if ([f, s, o, p, a, pd, t].includes("401")) {
        router.replace("/login");
        return;
      }
      if (f === "401" || s === "401" || o === "401" || p === "401" || a === "401" || pd === "401" || t === "401")
        return;
      setEquipment(f.equipment ?? []);
      setSites(s.sites ?? []);
      setOrders(o.orders ?? []);
      setPlans(p.plans ?? []);
      setAlerts(a.alerts ?? []);
      setPending(pd.items ?? []);
      setInTransit(new Set((t.transfers ?? []).filter((x) => !x.received_at).map((x) => x.forklift_id)));
    } catch {
      /* si algo falla las tarjetas quedan en cero */
    } finally {
      setLoading(false);
    }
  }
  const total = equipment.length;
  const needsAttention = new Set(
    equipment
      .filter((e) => {
        const bad = plans
          .filter((pl) => pl.forklift_id === e.id)
          .some((pl) => ["Vencido", "Próximo"].includes(planStatus(pl, e.hours_accumulated)));
        return e.condition !== "Operativo" || bad;
      })
      .map((e) => e.id),
  ).size;
  const openOrders = orders
    .filter((o) => !["Completada", "Cancelada"].includes(o.status))
    .sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
  const stopped = new Set(openOrders.filter((o) => o.status === "En curso" && o.requires_downtime).map((o) => o.forklift_id))
    .size;
  const openPending = pending.filter((p) => p.status === "Abierto");
  const codeOf = (id: string) => equipment.find((e) => e.id === id)?.code ?? "Equipo";
  const confirmedAt = (siteId: string) =>
    equipment.filter((e) => e.site_id === siteId && !inTransit.has(e.id)).length;
  const quality = [
    ["Con ubicación confirmada", equipment.filter((e) => e.site_id && !inTransit.has(e.id)).length],
    ["Con plan registrado", equipment.filter((e) => plans.some((p) => p.forklift_id === e.id)).length],
    ["Con horómetro registrado", equipment.filter((e) => e.hours_accumulated > 0).length],
  ] as const;
  const metrics = [
    { label: "Equipos activos", value: total, sub: "En la operación", Icon: Forklift },
    { label: "Operativos", value: equipment.filter((e) => e.condition === "Operativo").length, sub: "Por condición técnica", Icon: Check },
    { label: "Necesitan atención", value: needsAttention, sub: "Mantenimiento o condición", Icon: ShieldAlert },
    { label: "En intervención", value: stopped, sub: "Con parada registrada", Icon: Wrench },
  ];
  const quick = [
    { label: "Registrar lectura", sub: "Actualizar el horómetro", Icon: Gauge, kind: "reading" as QuickKind },
    { label: "Revisar equipo", sub: "Inspección breve", Icon: ClipboardCheck, kind: "inspection" as QuickKind },
    { label: "Reportar falla", sub: "Seguimiento y bloqueo crítico", Icon: ShieldAlert, kind: "issue" as QuickKind },
    { label: "Crear orden", sub: "Programar una intervención", Icon: Wrench, kind: "order" as QuickKind },
  ];
  const pct = (n: number) => Math.round((n / Math.max(total, 1)) * 100);
  return (
    <AppShell active="Inicio">
      {notice && (
        <p role="status" className="notice neutral">
          {notice}
        </p>
      )}
      {dialog && (
        <QuickDialog
          kind={dialog}
          equipment={equipment}
          plans={plans}
          assignee={email}
          onClose={() => setDialog(null)}
          onDone={(m) => {
            setDialog(null);
            setNotice(m);
            void load();
          }}
        />
      )}
      <div className="stat-grid">
        {metrics.map((m, i) => (
          <button key={m.label} className={"stat-card " + (i === 1 ? "accent" : "")} onClick={() => router.push("/fleet")}>
            <div>
              <span>{m.label}</span>
              <m.Icon size={20} />
            </div>
            <strong>{loading ? "…" : m.value.toString().padStart(2, "0")}</strong>
            <p>
              {m.sub}
              <ArrowUpRight size={16} />
            </p>
          </button>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Requiere atención</h2>
              <p>Lo urgente primero. Cada aviso tiene un siguiente paso.</p>
            </div>
            <button className="btn" onClick={() => router.push("/alerts")}>
              Ver todos <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="attention-list">
            {alerts.slice(0, 5).map((n, i) => (
              <button key={i} className="attention-row" onClick={() => router.push("/alerts")}>
                <span className={"alert-icon " + n.severity}>
                  {n.type.startsWith("Falla") ? <ShieldAlert size={20} /> : <Wrench size={20} />}
                </span>
                <span>
                  <b>{n.code}</b>
                  <strong>{n.title}</strong>
                  <small>{n.detail}</small>
                </span>
                <ArrowUpRight size={18} />
              </button>
            ))}
            {!loading && !alerts.length && (
              <div className="empty-state">
                <h3>La flota no tiene alertas activas.</h3>
              </div>
            )}
          </div>
        </section>
        <section className="panel quick-panel">
          <div className="panel-head">
            <div>
              <h2>Acciones de campo</h2>
              <p>Registra un cambio en pocos pasos.</p>
            </div>
          </div>
          <div className="quick-actions">
            {quick.map(({ label, sub, Icon, kind }) => (
              <button key={label} disabled={!equipment.length} onClick={() => setDialog(kind)}>
                <Icon />
                <span>
                  {label}
                  <small>{sub}</small>
                </span>
                <ArrowUpRight size={17} />
              </button>
            ))}
          </div>
        </section>
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Mi día</h2>
              <p>Trabajos abiertos y pendientes por atender</p>
            </div>
            <button className="btn" onClick={() => router.push("/pending")}>
              Pendientes <ArrowUpRight size={15} />
            </button>
          </div>
          {openOrders.slice(0, 4).map((o) => (
            <button key={o.id} className="list-row clickable" onClick={() => router.push("/orders")}>
              <div className="square-icon">
                <Wrench size={18} />
              </div>
              <div className="grow">
                <strong>
                  {codeOf(o.forklift_id)} · {o.title}
                </strong>
                <small>
                  {o.type} · {o.assignee || "Sin responsable"} · {o.due ?? "Sin fecha"}
                </small>
              </div>
              <Tag>{o.status}</Tag>
            </button>
          ))}
          {openPending.slice(0, 3).map((p) => (
            <div className="list-row" key={p.id}>
              <Clock3 size={18} />
              <div className="grow">
                <strong>{p.title}</strong>
                <small>{p.due_date ?? "Sin fecha"}</small>
              </div>
              <button className="btn" onClick={() => router.push("/pending")}>
                Revisar
              </button>
            </div>
          ))}
          {!loading && !openOrders.length && !openPending.length && (
            <div className="empty-state">
              <h3>Todo en orden por aquí</h3>
              <p>No hay trabajos abiertos. Puedes programarlos desde Órdenes.</p>
            </div>
          )}
        </section>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Tu flota, en el territorio</h2>
              <p>Sedes confirmadas · sin seguimiento GPS</p>
            </div>
            <button className="btn" onClick={() => router.push("/map")}>
              Abrir mapa <MapPin size={15} />
            </button>
          </div>
          <div className="site-bars">
            {sites.map((t) => (
              <div key={t.id}>
                <div>
                  <span>{t.name}</span>
                  <b>{confirmedAt(t.id)}</b>
                </div>
                <div className="bar-track">
                  <span style={{ width: `${pct(confirmedAt(t.id))}%` }} />
                </div>
              </div>
            ))}
            {!loading && !sites.length && <p className="muted">Agrega sedes en Clientes y sedes.</p>}
            <p className="muted">
              <Truck size={15} />
              {inTransit.size} equipo(s) en tránsito, sin ubicación confirmada.
            </p>
          </div>
        </section>
      </div>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Salud de los datos</h2>
            <p>La calidad de la información también forma parte de la operación.</p>
          </div>
        </div>
        <div className="quality-grid">
          {quality.map(([label, count]) => (
            <div key={label}>
              <b>{pct(count)}%</b>
              <span>{label}</span>
              <small>
                {count} de {total} equipos activos
              </small>
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
