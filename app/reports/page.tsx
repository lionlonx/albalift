"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { FileDown } from "lucide-react";
import { AppShell } from "@/components/real-app/shell";
import { Panel, Empty } from "@/components/real-app/panel";
import { equipmentSchema } from "@/components/real-app/equipment-fields";
import { orderSchema, type Order } from "@/components/real-app/order-detail";
import { download, pdf } from "@/lib/real-app/files";
const fleetResponse = z.object({
  error: z.string().optional(),
  equipment: z.array(equipmentSchema).optional(),
});
const orderResponse = z.object({
  error: z.string().optional(),
  orders: z.array(orderSchema).optional(),
});
const issueResponse = z.object({
  issues: z.array(z.object({ status: z.string(), critical: z.boolean() })).optional(),
});
// Protege contra inyección de fórmulas al abrir el CSV en Excel.
function csvCell(v: string | number | null) {
  const s = v === null ? "" : String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return `"${safe.replace(/"/g, '""')}"`;
}
function csv(rows: (string | number | null)[][]) {
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\n");
}
const money = (n: number) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
export default function ReportsPage() {
  const router = useRouter();
  const [equipment, setEquipment] = useState<z.infer<typeof equipmentSchema>[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [openIssues, setOpenIssues] = useState(0);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  useEffect(() => {
    void load();
  }, []);
  async function load() {
    try {
      const [rf, ro, ri] = await Promise.all([fetch("/api/fleet"), fetch("/api/orders"), fetch("/api/issues")]);
      if (rf.status === 401) {
        router.replace("/login");
        return;
      }
      const f = fleetResponse.parse(await rf.json());
      const o = orderResponse.parse(await ro.json());
      const i = issueResponse.parse(await ri.json());
      if (f.error) setMessage(f.error);
      setEquipment(f.equipment ?? []);
      setOrders(o.orders ?? []);
      setOpenIssues((i.issues ?? []).filter((x) => x.status === "Abierta").length);
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  const completed = orders.filter((o) => o.status === "Completada");
  const stopHours = orders
    .filter((o) => o.requires_downtime && o.started_at)
    .reduce((n, o) => {
      const end = o.closed_at ? Date.parse(o.closed_at) : o.status === "En curso" ? Date.now() : Date.parse(o.started_at ?? "");
      return n + Math.max(0, end - Date.parse(o.started_at ?? "")) / 3600000;
    }, 0);
  const totalCost = completed.reduce((n, o) => n + (o.cost ?? 0), 0);
  const codeOf = (id: string) => equipment.find((e) => e.id === id)?.code ?? "Equipo";
  function inventoryCsv(financial: boolean) {
    download(
      csv([
        ["Código", "Marca", "Modelo", "Serie", "Año", "Energía", "Condición", "Estado comercial", "Horas", ...(financial ? ["Costo compra COP"] : [])],
        ...equipment.map((e) => [
          e.code, e.brand, e.model, e.serial, e.year, e.energy, e.condition, e.commercial, e.hours_accumulated,
          ...(financial ? [e.cost] : []),
        ]),
      ]),
      financial ? "AlbaLift-inventario-financiero.csv" : "AlbaLift-inventario.csv",
      "text/csv;charset=utf-8",
    );
  }
  function ordersCsv() {
    download(
      csv([
        ["Equipo", "Título", "Tipo", "Estado", "Costo COP"],
        ...orders.map((o) => [codeOf(o.forklift_id), o.title, o.type, o.status, o.cost]),
      ]),
      "AlbaLift-costos-ordenes.csv",
      "text/csv;charset=utf-8",
    );
  }
  async function summaryPdf() {
    try {
      await pdf(
        "Resumen operativo",
        [
          `Equipos: ${equipment.length}`,
          `Órdenes completadas: ${completed.length}`,
          `Fallas abiertas: ${openIssues}`,
          ...equipment.map((e) => `${e.code} · ${e.condition} · ${e.hours_accumulated} h`),
        ],
        "AlbaLift-resumen.pdf",
      );
    } catch {
      setMessage("No se pudo generar el PDF.");
    }
  }
  async function actaPdf(o: Order) {
    const s = o.snapshot;
    if (!s) return;
    try {
      await pdf(
        `Acta · ${o.title}`,
        [
          `${s.brand ?? ""} ${s.model ?? ""} · ${s.code ?? ""}`,
          `Cierre: ${new Date(s.at).toLocaleString("es-CO")} · Horas: ${s.hours ?? "Sin dato"}`,
          `Responsable: ${s.assignee} · Confirmó: ${s.closedBy}`,
          ...s.tasks.map((t) => {
            const a = s.answers.find((x) => x.taskId === t.id);
            return `${t.name}: ${a?.result} · ${a?.note || "Sin observación"}`;
          }),
          `Repuestos: ${s.parts || "No registrados"}`,
          `Observaciones: ${s.notes || "Sin observaciones"}`,
        ],
        `${s.code ?? "orden"}-${o.id.slice(0, 8)}-acta.pdf`,
      );
    } catch {
      setMessage("No se pudo generar el acta.");
    }
  }
  return (
    <AppShell active="Reportes">
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      <div className="stat-grid three">
        <div className="stat-card">
          <span>Órdenes completadas</span>
          <strong>{loading ? "…" : completed.length}</strong>
          <p>Todo el historial</p>
        </div>
        <div className="stat-card">
          <span>Parada registrada</span>
          <strong>
            {loading ? "…" : stopHours.toLocaleString("es-CO", { maximumFractionDigits: 1 })} <small>h</small>
          </strong>
          <p>Órdenes con parada, de inicio a cierre</p>
        </div>
        <div className="stat-card">
          <span>Costos de órdenes cerradas</span>
          <strong>{loading ? "…" : money(totalCost)}</strong>
          <p>COP · valores registrados</p>
        </div>
      </div>
      <Panel
        title="Exportaciones"
        subtitle="Los CSV incluyen protección contra fórmulas. Los PDF conservan caracteres en español."
      >
        <div className="cards-grid">
          <div className="entity-card">
            <FileDown />
            <h3>Inventario operativo</h3>
            <p>Equipos, condición, horas y estado comercial.</p>
            <button className="btn primary" disabled={!equipment.length} onClick={() => inventoryCsv(false)}>
              Descargar CSV
            </button>
          </div>
          <div className="entity-card">
            <FileDown />
            <h3>Resumen de operación</h3>
            <p>Totales, paradas y estado actual de la flota.</p>
            <button className="btn" disabled={!equipment.length} onClick={() => void summaryPdf()}>
              Descargar PDF
            </button>
          </div>
          <div className="entity-card">
            <FileDown />
            <h3>Informe de costos</h3>
            <p>Valores de compra y costos registrados de órdenes.</p>
            <div className="row-actions">
              <button className="btn" disabled={!equipment.length} onClick={() => inventoryCsv(true)}>
                Inventario financiero CSV
              </button>
              <button className="btn" disabled={!orders.length} onClick={ordersCsv}>
                Costos de órdenes CSV
              </button>
            </div>
          </div>
        </div>
      </Panel>
      <Panel
        title="Actas de mantenimiento"
        subtitle="Cada acta cerrada conserva una instantánea de tareas, resultados y responsable."
      >
        {completed.map((o) => (
          <div key={o.id} className="list-row">
            <FileDown />
            <div className="grow">
              <strong>
                OT-{String(o.number).padStart(4, "0")} · {codeOf(o.forklift_id)}
              </strong>
              <small>{o.closed_at ? new Date(o.closed_at).toLocaleString("es-CO") : "Sin fecha"}</small>
            </div>
            <button className="btn" disabled={!o.snapshot} onClick={() => void actaPdf(o)}>
              Consultar y descargar
            </button>
          </div>
        ))}
        {!completed.length && <Empty>Completa una orden para generar su acta.</Empty>}
      </Panel>
    </AppShell>
  );
}
