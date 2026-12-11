"use client";
import { useState, lazy, Suspense } from "react";
import {
  ArrowUpRight,
  Plus,
  Search,
  Forklift,
  Gauge,
  MapPin,
  Wrench,
  ShieldAlert,
  ArrowRight,
  FileDown,
  Clock3,
  Check,
  Truck,
  ClipboardCheck,
  Mail,
} from "lucide-react";
import {
  useApp,
  Badge,
  Empty,
  Panel,
  Button,
  Permit,
  fmt,
  money,
  when,
} from "./context";
import {
  alerts,
  condition,
  hours,
  latestReading,
  maintenance,
  transit,
  taskStatus,
  stopHours,
  can,
} from "@/lib/demo/engine";
import { exportFleet, pdf, csv, download } from "@/lib/demo/files";
const MapView = lazy(() => import("./map"));
export function Home() {
  const { s, user, go, open } = useApp();
  const assets = s.assets.filter((a) => !a.archived),
    notices = alerts(s);
  const metrics = [
    {
      label: "Equipos activos",
      value: assets.length,
      sub: "En la operación",
      icon: Forklift,
      filter: "Todos",
    },
    {
      label: "Operativos",
      value: assets.filter((a) => condition(s, a) === "Operativo").length,
      sub: "Por condición técnica",
      icon: Check,
      filter: "Operativo",
    },
    {
      label: "Necesitan atención",
      value: assets.filter(
        (a) =>
          condition(s, a) !== "Operativo" || maintenance(s, a) !== "Al día",
      ).length,
      sub: "Mantenimiento o condición",
      icon: ShieldAlert,
      filter: "Atención",
    },
    {
      label: "En intervención",
      value: assets.filter((a) => condition(s, a) === "En intervención").length,
      sub: "Con parada registrada",
      icon: Wrench,
      filter: "En intervención",
    },
  ];
  const day = s.orders.filter(
    (o) =>
      !["Completada", "Cancelada"].includes(o.status) &&
      o.assignee === user.name,
  );
  return (
    <>
      <div className="stat-grid">
        {metrics.map((m, i) => (
          <button
            key={m.label}
            className={"stat-card " + (i === 1 ? "accent" : "")}
            onClick={() => go("Equipos", m.filter)}
          >
            <div>
              <span>{m.label}</span>
              <m.icon size={20} />
            </div>
            <strong>{m.value.toString().padStart(2, "0")}</strong>
            <p>
              {m.sub}
              <ArrowUpRight size={16} />
            </p>
          </button>
        ))}
      </div>
      <div className="dashboard-grid">
        <Panel
          title="Requiere atención"
          subtitle="Lo urgente primero. Cada aviso tiene un siguiente paso."
          action={
            <Button onClick={() => go("Alertas y correo")}>
              Ver todos <ArrowUpRight size={15} />
            </Button>
          }
        >
          <div className="attention-list">
            {notices.slice(0, 5).map((n) => (
              <button
                key={n.id}
                className="attention-row"
                onClick={() => open({ type: "detail", id: n.assetId })}
              >
                <span className={"alert-icon " + n.tone}>
                  {n.tone === "danger" ? (
                    <ShieldAlert size={20} />
                  ) : (
                    <Wrench size={20} />
                  )}
                </span>
                <span>
                  <b>{s.assets.find((a) => a.id === n.assetId)?.code}</b>
                  <strong>{n.title}</strong>
                  <small>{n.detail}</small>
                </span>
                <ArrowUpRight size={18} />
              </button>
            ))}
            {!notices.length && (
              <Empty>La flota no tiene alertas activas.</Empty>
            )}
          </div>
        </Panel>
        <Panel
          title="Acciones de campo"
          subtitle="Registra un cambio en pocos pasos."
          className="quick-panel"
        >
          <div className="quick-actions">
            <Permit p="lecturas">
              <button onClick={() => open({ type: "reading" })}>
                <Gauge />
                <span>
                  Registrar lectura<small>Actualizar el horómetro</small>
                </span>
                <ArrowUpRight size={17} />
              </button>
            </Permit>
            <Permit p="inspecciones">
              <button onClick={() => open({ type: "inspection" })}>
                <ClipboardCheck />
                <span>
                  Revisar equipo<small>Inspección breve</small>
                </span>
                <ArrowUpRight size={17} />
              </button>
              <button onClick={() => open({ type: "issue" })}>
                <ShieldAlert />
                <span>
                  Reportar falla<small>Seguimiento y bloqueo crítico</small>
                </span>
                <ArrowUpRight size={17} />
              </button>
            </Permit>
            <Permit p="ordenes">
              <button onClick={() => open({ type: "order-new" })}>
                <Wrench />
                <span>
                  Crear orden<small>Programar una intervención</small>
                </span>
                <ArrowUpRight size={17} />
              </button>
            </Permit>
          </div>
        </Panel>
      </div>
      <div className="dashboard-grid">
        <Panel
          title="Mi día"
          subtitle={`Asignado a ${user.name} · trabajos abiertos`}
          action={
            <Button onClick={() => go("Pendientes")}>
              Pendientes <ArrowUpRight size={15} />
            </Button>
          }
        >
          {day.map((o) => (
            <button
              key={o.id}
              className="list-row clickable"
              onClick={() => open({ type: "order", id: o.id })}
            >
              <div className="square-icon">
                <Wrench size={18} />
              </div>
              <div className="grow">
                <strong>
                  {o.number} · {s.assets.find((a) => a.id === o.assetId)?.code}
                </strong>
                <small>
                  {o.notes} · {when(o.due)}
                </small>
              </div>
              <Badge>{o.status}</Badge>
            </button>
          ))}
          {s.pending
            .filter((p) => p.assignee === user.name && p.status === "Pendiente")
            .map((p) => (
              <div className="list-row" key={p.id}>
                <Clock3 size={18} />
                <div className="grow">
                  <strong>{p.title}</strong>
                  <small>{when(p.due)}</small>
                </div>
                <Button onClick={() => go("Pendientes")}>Revisar</Button>
              </div>
            ))}
          {!day.length &&
            !s.pending.some(
              (p) => p.assignee === user.name && p.status === "Pendiente",
            ) && (
              <Empty>
                No tienes trabajos asignados. Puedes programarlos desde Órdenes.
              </Empty>
            )}
        </Panel>
        <Panel
          title="Tu flota, en el territorio"
          subtitle="Sedes confirmadas · sin seguimiento GPS"
          action={
            <Button onClick={() => go("Mapa y traslados")}>
              Abrir mapa <MapPin size={15} />
            </Button>
          }
        >
          <div className="site-bars">
            {s.sites
              .filter((t) => !t.archived)
              .map((t) => {
                const count = assets.filter(
                  (a) => a.siteId === t.id && !transit(s, a),
                ).length;
                return (
                  <div key={t.id}>
                    <div>
                      <span>{t.name}</span>
                      <b>{count}</b>
                    </div>
                    <div className="bar-track">
                      <span
                        style={{
                          width:
                            (count / Math.max(assets.length, 1)) * 100 + "%",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            <p className="muted">
              <Truck size={15} />
              {assets.filter((a) => transit(s, a)).length} equipo(s) en
              tránsito, sin ubicación confirmada.
            </p>
          </div>
        </Panel>
      </div>
      <Panel
        title="Salud de los datos"
        subtitle="La calidad de la información también forma parte de la operación."
      >
        <div className="quality-grid">
          {[
            [
              "Con ubicación confirmada",
              assets.filter((a) => a.siteId && !transit(s, a)).length,
            ],
            [
              "Con plan registrado",
              assets.filter((a) => s.plans.some((p) => p.assetId === a.id))
                .length,
            ],
            [
              "Con lectura reciente",
              assets.filter((a) => {
                const r = latestReading(s, a);
                return (
                  r &&
                  Date.now() - Date.parse(r.observedAt) <=
                    s.settings.staleDays * 86400000
                );
              }).length,
            ],
          ].map(([label, count]) => (
            <div key={String(label)}>
              <b>
                {Math.round((Number(count) / Math.max(assets.length, 1)) * 100)}
                %
              </b>
              <span>{label}</span>
              <small>
                {count} de {assets.length} equipos activos
              </small>
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}
export function Fleet({
  filter,
  setFilter,
  query,
  setQuery,
}: {
  filter: string;
  setFilter: (s: string) => void;
  query: string;
  setQuery: (s: string) => void;
}) {
  const { s, open } = useApp();
  const [site, setSite] = useState("");
  const norm = (v: string) =>
    v
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f\W_]/g, "");
  const rows = s.assets.filter(
    (a) =>
      !a.archived &&
      (!site || a.siteId === site) &&
      [
        a.code,
        a.brand,
        a.model,
        a.serial,
        s.sites.find((t) => t.id === a.siteId)?.name ?? "",
      ].some((v) => norm(v).includes(norm(query))) &&
      (filter === "Todos" ||
        condition(s, a) === filter ||
        maintenance(s, a) === filter ||
        (filter === "Atención" &&
          (condition(s, a) !== "Operativo" || maintenance(s, a) !== "Al día"))),
  );
  return (
    <Panel
      title="Inventario de equipos"
      subtitle={`${rows.length} equipos en esta vista`}
      action={
        <Permit p="editar">
          <Button kind="primary" onClick={() => open({ type: "asset" })}>
            <Plus size={16} />
            Nuevo equipo
          </Button>
        </Permit>
      }
    >
      <div className="toolbar">
        <label className="search-box">
          <Search size={18} />
          <input
            aria-label="Buscar equipo"
            placeholder="Buscar código, marca, serie o sede…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Filtrar condición"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {[
            "Todos",
            "Operativo",
            "Bloqueado",
            "En intervención",
            "Fuera de servicio",
            "Vencido",
            "Próximo",
            "Al día",
            "Sin datos",
            "Atención",
          ].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Filtrar sede"
          value={site}
          onChange={(e) => setSite(e.target.value)}
        >
          <option value="">Todas las sedes</option>
          {s.sites
            .filter((t) => !t.archived)
            .map((t) => (
              <option value={t.id} key={t.id}>
                {t.name}
              </option>
            ))}
        </select>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Equipo</th>
              <th>Ubicación</th>
              <th>Condición</th>
              <th>Horómetro</th>
              <th>Mantenimiento</th>
              <th>
                <span className="sr-only">Acción</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td>
                  <button
                    className="asset-link"
                    onClick={() => open({ type: "detail", id: a.id })}
                  >
                    <span className="equipment-icon">
                      <Forklift size={22} />
                    </span>
                    <span>
                      <b>{a.code}</b>
                      <small>
                        {a.brand} {a.model}
                      </small>
                    </span>
                  </button>
                </td>
                <td>
                  <strong>
                    {transit(s, a)
                      ? "En tránsito"
                      : (s.sites.find((t) => t.id === a.siteId)?.name ??
                        "Pendiente")}
                  </strong>
                  <small>
                    {a.energy} · {fmt(a.capacity)} kg
                  </small>
                </td>
                <td>
                  <Badge>{condition(s, a)}</Badge>
                </td>
                <td>
                  <strong>{fmt(hours(s, a))} h</strong>
                  <small>{when(latestReading(s, a)?.observedAt ?? "")}</small>
                </td>
                <td>
                  <Badge>{maintenance(s, a)}</Badge>
                </td>
                <td>
                  <button
                    aria-label={`Abrir ${a.code}`}
                    className="icon-button"
                    onClick={() => open({ type: "detail", id: a.id })}
                  >
                    <ArrowUpRight size={18} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <Empty>No hay equipos que coincidan con estos filtros.</Empty>
      )}
    </Panel>
  );
}
export function Clients() {
  const { s, open, can } = useApp();
  return (
    <>
      <Panel
        title="Clientes"
        subtitle="Empresas y vínculos de tu operación"
        action={
          <Permit p="editar">
            <Button kind="primary" onClick={() => open({ type: "client" })}>
              <Plus size={16} />
              Nuevo cliente
            </Button>
          </Permit>
        }
      >
        <div className="cards-grid">
          {s.clients
            .filter((c) => !c.archived)
            .map((c) => (
              <article className="entity-card" key={c.id}>
                <div className="card-kicker">
                  CLIENTE · {c.taxId || "Sin identificación"}
                </div>
                <h3>{c.name}</h3>
                <p>
                  {
                    s.sites.filter((t) => t.clientId === c.id && !t.archived)
                      .length
                  }{" "}
                  sedes registradas
                </p>
                {can("contactos") && (
                  <p className="muted">
                    {c.contact}
                    <br />
                    {c.email} {c.phone}
                  </p>
                )}
                <div className="row-actions">
                  <Permit p="editar">
                    <Button onClick={() => open({ type: "client", id: c.id })}>
                      Editar
                    </Button>
                  </Permit>
                  <Permit p="archivar">
                    <Button
                      onClick={() =>
                        open({ type: "archive", id: c.id, kind: "clients" })
                      }
                    >
                      Archivar
                    </Button>
                  </Permit>
                </div>
              </article>
            ))}
        </div>
      </Panel>
      <Panel
        title="Sedes"
        subtitle="Las coordenadas representan una ubicación asignada, no GPS en vivo."
        action={
          <Permit p="editar">
            <Button kind="primary" onClick={() => open({ type: "site" })}>
              <Plus size={16} />
              Nueva sede
            </Button>
          </Permit>
        }
      >
        <div className="cards-grid">
          {s.sites
            .filter((t) => !t.archived)
            .map((t) => (
              <article className="entity-card" key={t.id}>
                <div className="card-kicker">
                  {s.clients.find((c) => c.id === t.clientId)?.name}
                </div>
                <h3>{t.name}</h3>
                <p>
                  {t.address}
                  <br />
                  {t.city}
                </p>
                <p className="muted">
                  {t.lat === null
                    ? "Coordenadas pendientes"
                    : `${t.lat}, ${t.lon}`}
                </p>
                <div className="row-actions">
                  <Permit p="editar">
                    <Button onClick={() => open({ type: "site", id: t.id })}>
                      Editar sede
                    </Button>
                  </Permit>
                  <Permit p="archivar">
                    <Button
                      onClick={() =>
                        open({ type: "archive", id: t.id, kind: "sites" })
                      }
                    >
                      Archivar
                    </Button>
                  </Permit>
                </div>
              </article>
            ))}
        </div>
      </Panel>
    </>
  );
}
export function Locations() {
  const { s, open, run } = useApp();
  const [showMap, setShowMap] = useState(false);
  return (
    <>
      <Panel
        title="Mapa de sedes"
        subtitle="Ubicaciones de ejemplo en el área de Medellín. Confirma cada dirección antes de usarla."
        action={
          <Button onClick={() => setShowMap(!showMap)}>
            {showMap ? "Cerrar mapa" : "Cargar mapa"}
            <MapPin size={16} />
          </Button>
        }
      >
        {showMap && (
          <Suspense fallback={<p>Cargando mapa…</p>}>
            <MapView
              sites={s.sites.filter((t) => !t.archived)}
              assets={s.assets.filter((a) => !a.archived && !transit(s, a))}
            />
          </Suspense>
        )}
        <div className="cards-grid">
          {s.sites
            .filter((t) => !t.archived)
            .map((t) => (
              <div key={t.id} className="entity-card">
                <h3>{t.name}</h3>
                <p>
                  {t.address} · {t.city}
                </p>
                <strong>
                  {
                    s.assets.filter(
                      (a) => !a.archived && a.siteId === t.id && !transit(s, a),
                    ).length
                  }{" "}
                  equipos confirmados
                </strong>
                {t.lat !== null && t.lon !== null && (
                  <a
                    className="text-link"
                    target="_blank"
                    rel="noreferrer"
                    href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(t.lat + "," + t.lon)}`}
                  >
                    Cómo llegar <ArrowUpRight size={16} />
                  </a>
                )}
              </div>
            ))}
        </div>
      </Panel>
      <Panel
        title="Traslados"
        subtitle="Salida y recepción son dos pasos distintos."
        action={
          <Permit p="traslados">
            <Button kind="primary" onClick={() => open({ type: "transfer" })}>
              <Plus size={16} />
              Iniciar traslado
            </Button>
          </Permit>
        }
      >
        {s.transfers
          .slice()
          .reverse()
          .map((t) => (
            <div className="list-row" key={t.id}>
              <Truck size={22} />
              <div className="grow">
                <strong>
                  {s.assets.find((a) => a.id === t.assetId)?.code} ·{" "}
                  {t.fromName} → {t.toName}
                </strong>
                <small>
                  {when(t.startedAt)} · {t.reason}
                </small>
              </div>
              <Badge>{t.receivedAt ? "Recibido" : "En tránsito"}</Badge>
              {!t.receivedAt && (
                <Permit p="traslados">
                  <Button
                    onClick={() =>
                      run({
                        type: "transfer.receive",
                        data: {
                          assetId: t.assetId,
                          version: s.assets.find((a) => a.id === t.assetId)
                            ?.version,
                        },
                      })
                    }
                  >
                    Confirmar recepción
                  </Button>
                </Permit>
              )}
            </div>
          ))}
        {!s.transfers.length && <Empty />}
      </Panel>
    </>
  );
}
export function Plans() {
  const { s, open } = useApp();
  const [filter, setFilter] = useState("Todos");
  const ps = s.plans.filter(
    (p) =>
      s.assets.some((a) => a.id === p.assetId && !a.archived) &&
      (filter === "Todos" || taskStatus(s, p).state === filter),
  );
  return (
    <>
      <Panel
        title="Planes y plantillas"
        subtitle="Intervalos de demostración. El responsable técnico debe aprobar las fuentes del fabricante."
        action={
          <Permit p="ordenes">
            <Button kind="primary" onClick={() => open({ type: "template" })}>
              <Plus size={16} />
              Nueva plantilla
            </Button>
          </Permit>
        }
      >
        <div className="cards-grid">
          {s.templates.map((t) => (
            <article key={t.id} className="entity-card">
              <div className="card-kicker">
                VERSIÓN {t.version} · {t.energy}
              </div>
              <h3>{t.name}</h3>
              <p>{t.source}</p>
              <p className="muted">Aprobación: {t.approvedBy || "Pendiente"}</p>
              {t.tasks.map((task) => (
                <p key={task.id}>
                  <b>{task.name}</b>
                  <br />
                  {task.hours ?? "—"} h / {task.calendar ?? "—"} {task.unit}
                </p>
              ))}
              <div className="row-actions">
                <Permit p="ordenes">
                  <Button onClick={() => open({ type: "template", id: t.id })}>
                    Editar versión
                  </Button>
                  <Button
                    onClick={() => open({ type: "plan-assign", id: t.id })}
                  >
                    Asignar a equipo
                  </Button>
                </Permit>
              </div>
            </article>
          ))}
        </div>
      </Panel>
      <Panel
        title="Próximos vencimientos"
        subtitle="Solo las tareas cumplidas renuevan su intervalo."
        action={
          <select
            aria-label="Filtrar vencimientos"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {["Todos", "Vencido", "Próximo", "Sin datos", "Al día"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        }
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Equipo / tarea</th>
                <th>Próximo límite</th>
                <th>Calendario</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {ps.map((p) => {
                const st = taskStatus(s, p),
                  a = s.assets.find((a) => a.id === p.assetId)!;
                return (
                  <tr key={p.id}>
                    <td>
                      <strong>
                        {a.code} · {p.task.name}
                      </strong>
                      <small>
                        Plan v{p.templateVersion} ·{" "}
                        {p.evidence || "Sin evidencia"}
                      </small>
                    </td>
                    <td>
                      {st.target === null
                        ? "Base pendiente"
                        : `${fmt(st.target)} h`}
                      <small>
                        {st.remain !== null
                          ? `${fmt(st.remain)} h restantes`
                          : ""}
                      </small>
                    </td>
                    <td>{st.date ?? "Sin fecha"}</td>
                    <td>
                      <Badge>{st.state}</Badge>
                    </td>
                    <td>
                      <Permit p="ordenes">
                        <Button
                          onClick={() => open({ type: "order-new", id: a.id })}
                        >
                          Programar
                        </Button>
                      </Permit>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!ps.length && <Empty />}
      </Panel>
    </>
  );
}
export function Orders() {
  const { s, open } = useApp();
  const [status, setStatus] = useState("Todas");
  const rows = s.orders.filter(
    (o) => status === "Todas" || o.status === status,
  );
  return (
    <Panel
      title="Órdenes de trabajo"
      subtitle={`${s.orders.filter((o) => !["Completada", "Cancelada"].includes(o.status)).length} abiertas · ${s.orders.filter((o) => o.status === "Completada").length} completadas`}
      action={
        <Permit p="ordenes">
          <Button kind="primary" onClick={() => open({ type: "order-new" })}>
            <Plus size={16} />
            Crear orden
          </Button>
        </Permit>
      }
    >
      <div className="filter-chips">
        {[
          "Todas",
          "Borrador",
          "Programada",
          "En curso",
          "En espera",
          "Completada",
          "Cancelada",
        ].map((x) => (
          <button
            key={x}
            className={status === x ? "selected" : ""}
            onClick={() => setStatus(x)}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="cards-grid">
        {rows
          .slice()
          .reverse()
          .map((o) => (
            <article className="order-card" key={o.id}>
              <div className="order-top">
                <b>{o.number}</b>
                <Badge>{o.status}</Badge>
              </div>
              <h3>
                {s.assets.find((a) => a.id === o.assetId)?.code}{" "}
                <span>· {o.type}</span>
              </h3>
              <p>{o.notes}</p>
              <div className="order-meta">
                <span>
                  <Clock3 size={14} />
                  {when(o.due)}
                </span>
                <span>{o.assignee}</span>
              </div>
              <div className="progress-track">
                <span
                  style={{
                    width:
                      (o.answers.filter((a) => a.result === "Cumple").length /
                        Math.max(o.tasks.length, 1)) *
                        100 +
                      "%",
                  }}
                />
              </div>
              <div className="order-bottom">
                <small>
                  {o.answers.filter((a) => a.result === "Cumple").length}/
                  {o.tasks.length} tareas cumplidas
                </small>
                <Button onClick={() => open({ type: "order", id: o.id })}>
                  Abrir orden <ArrowRight size={15} />
                </Button>
              </div>
            </article>
          ))}
      </div>
      {!rows.length && (
        <Empty>Crea una orden para programar el próximo trabajo.</Empty>
      )}
    </Panel>
  );
}
export function Issues() {
  const { s, open, can } = useApp();
  const [showClosed, setShowClosed] = useState(false);
  const issues = s.issues.filter((i) => showClosed || i.status === "Abierta");
  return (
    <>
      <div className="page-actions">
        <Permit p="inspecciones">
          <Button kind="primary" onClick={() => open({ type: "inspection" })}>
            <ClipboardCheck size={17} />
            Nueva inspección
          </Button>
          <Button onClick={() => open({ type: "issue" })}>
            <Plus size={17} />
            Reportar falla
          </Button>
        </Permit>
      </div>
      <Panel
        title="Incidencias"
        subtitle="Una falla crítica bloquea lógicamente el equipo hasta documentar su resolución."
        action={
          <label className="checkbox">
            <input
              type="checkbox"
              checked={showClosed}
              onChange={(e) => setShowClosed(e.target.checked)}
            />
            Incluir resueltas
          </label>
        }
      >
        {issues
          .slice()
          .reverse()
          .map((i) => (
            <article className="issue-row" key={i.id}>
              <div
                className={
                  "alert-icon " +
                  (i.severity === "Crítica" ? "danger" : "warning")
                }
              >
                <ShieldAlert size={22} />
              </div>
              <div className="grow">
                <h3>
                  {s.assets.find((a) => a.id === i.assetId)?.code} · {i.title}
                </h3>
                <p>{i.evidence}</p>
                <small>
                  {i.assignee} · {when(i.createdAt)}
                </small>
                {i.status === "Resuelta" && <p>Resolución: {i.resolution}</p>}
              </div>
              <div className="issue-actions">
                <Badge>{i.status === "Resuelta" ? i.status : i.severity}</Badge>
                {i.status === "Abierta" && (
                  <>
                    <Permit p="ordenes">
                      <Button
                        onClick={() =>
                          open({ type: "order-new", id: i.assetId })
                        }
                      >
                        Crear trabajo
                      </Button>
                    </Permit>
                    {can(
                      i.severity === "Crítica" ? "liberar" : "inspecciones",
                    ) && (
                      <Button
                        onClick={() => open({ type: "resolve", id: i.id })}
                      >
                        {i.severity === "Crítica"
                          ? "Resolver y liberar"
                          : "Resolver"}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </article>
          ))}
        {!issues.length && <Empty>No hay fallas abiertas.</Empty>}
      </Panel>
      <Panel
        title="Historial de inspecciones"
        subtitle="Checklists registrados por los perfiles de demostración."
      >
        {s.inspections
          .slice()
          .reverse()
          .map((i) => (
            <details key={i.id} className="inspection-record">
              <summary>
                {s.assets.find((a) => a.id === i.assetId)?.code} · {when(i.at)}{" "}
                · {i.answers.filter((a) => a.result === "No cumple").length}{" "}
                hallazgos
              </summary>
              {i.answers.map((a) => (
                <div key={a.name} className="list-row">
                  <span className="grow">
                    {a.name}
                    <small>{a.note}</small>
                  </span>
                  <Badge>{a.result}</Badge>
                </div>
              ))}
              <p>{i.notes}</p>
            </details>
          ))}
        {!s.inspections.length && (
          <Empty>Usa «Nueva inspección» para revisar el primer equipo.</Empty>
        )}
      </Panel>
    </>
  );
}
export function Pending() {
  const { s, open, run } = useApp();
  return (
    <Panel
      title="Seguimiento de pendientes"
      subtitle="Repuestos, aprobaciones y tareas administrativas."
      action={
        <Permit p="ordenes">
          <Button kind="primary" onClick={() => open({ type: "pending" })}>
            <Plus size={16} />
            Nuevo pendiente
          </Button>
        </Permit>
      }
    >
      {s.pending
        .slice()
        .sort(
          (a, b) =>
            a.status.localeCompare(b.status) || a.due.localeCompare(b.due),
        )
        .map((p) => (
          <div className="list-row" key={p.id}>
            <ListIcon done={p.status === "Resuelto"} />
            <div className="grow">
              <strong>{p.title}</strong>
              <small>
                {s.assets.find((a) => a.id === p.assetId)?.code ?? "Operación"}{" "}
                · {p.assignee} · {when(p.due)}
              </small>
              <p>{p.reason}</p>
            </div>
            <Badge>{p.status}</Badge>
            <Permit p="ordenes">
              <Button
                onClick={() =>
                  run({
                    type: "pending.save",
                    data: {
                      id: p.id,
                      status:
                        p.status === "Pendiente" ? "Resuelto" : "Pendiente",
                      reason: p.reason,
                    },
                  })
                }
              >
                {p.status === "Pendiente" ? "Marcar resuelto" : "Reabrir"}
              </Button>
            </Permit>
          </div>
        ))}
      {!s.pending.length && <Empty />}
    </Panel>
  );
}
function ListIcon({ done }: { done: boolean }) {
  return (
    <span className="square-icon">
      {done ? <Check size={18} /> : <Clock3 size={18} />}
    </span>
  );
}
export function Notifications() {
  const { s, user, open, run, notify } = useApp();
  const [tab, setTab] = useState("Bandeja"),
    [unread, setUnread] = useState(false),
    [sendingId, setSendingId] = useState<string | null>(null);
  async function sendReal(m: (typeof s.mails)[number]) {
    setSendingId(m.id);
    try {
      const res = await fetch("/api/send-mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: m.subject,
          body: m.body,
          demoRecipient: m.recipient,
        }),
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        throw Error(detail?.error || "No se pudo enviar el correo real.");
      }
      notify("Correo real enviado a tu bandeja de entrada.");
    } catch (e) {
      notify(
        e instanceof Error ? e.message : "No se pudo enviar el correo real.",
      );
    } finally {
      setSendingId(null);
    }
  }
  const notices = alerts(s).filter(
    (a) => !unread || !s.readAlerts.includes(a.id),
  );
  const admin = ["Propietario", "Administrador"].includes(user.role);
  return (
    <>
      <div className="filter-chips">
        {["Bandeja", ...(admin ? ["Correo simulado"] : [])].map((x) => (
          <button
            key={x}
            className={tab === x ? "selected" : ""}
            onClick={() => setTab(x)}
          >
            {x}
          </button>
        ))}
      </div>
      {tab === "Bandeja" ? (
        <Panel
          title="Alertas operativas"
          subtitle="Leer un aviso no resuelve la causa ni cambia el vencimiento."
          action={
            <label className="checkbox">
              <input
                type="checkbox"
                checked={unread}
                onChange={(e) => setUnread(e.target.checked)}
              />
              Solo sin leer
            </label>
          }
        >
          {notices.map((n) => (
            <div className="list-row" key={n.id}>
              <span className={"alert-icon " + n.tone}>
                <ShieldAlert size={19} />
              </span>
              <div className="grow">
                <strong>
                  {s.assets.find((a) => a.id === n.assetId)?.code} · {n.title}
                </strong>
                <small>{n.detail}</small>
              </div>
              <Button onClick={() => open({ type: "detail", id: n.assetId })}>
                Ver equipo
              </Button>
              {!s.readAlerts.includes(n.id) ? (
                <Button
                  onClick={() =>
                    run({ type: "alert.read", data: { id: n.id } })
                  }
                >
                  Marcar leído
                </Button>
              ) : (
                <Badge>Leído</Badge>
              )}
            </div>
          ))}
          {!notices.length && <Empty />}
        </Panel>
      ) : (
        <Panel
          title="Bandeja de correo simulado"
          subtitle="Permite mostrar resumen, deduplicación, fallos y reintentos. El envío automático es simulado; cada tarjeta tiene un botón opcional para enviarla de verdad a tu correo de prueba."
          action={
            <Button
              kind="primary"
              onClick={() => run({ type: "mail.run", data: {} })}
            >
              <Mail size={16} />
              Preparar resumen diario
            </Button>
          }
        >
          <div className="page-actions">
            <Button
              onClick={() =>
                run({ type: "mail.process", data: { fail: false } })
              }
            >
              Simular aceptación / reintentar
            </Button>
            <Button
              onClick={() =>
                run({ type: "mail.process", data: { fail: true } })
              }
            >
              Simular fallo del proveedor
            </Button>
          </div>
          {s.mails
            .slice()
            .reverse()
            .map((m) => (
              <details className="mail-card" key={m.id}>
                <summary>
                  <strong>{m.subject}</strong>
                  <span>{m.recipient}</span>
                  <Badge>{m.status}</Badge>
                </summary>
                <p className="muted">
                  {m.attempts} intentos · {when(m.at)}
                </p>
                <pre>{m.body}</pre>
                <Button
                  onClick={() => sendReal(m)}
                  disabled={sendingId === m.id}
                >
                  <Mail size={16} />
                  {sendingId === m.id
                    ? "Enviando…"
                    : "Enviar real a mi correo (prueba)"}
                </Button>
              </details>
            ))}
          {!s.mails.length && (
            <Empty>Prepara un resumen para revisar su contenido.</Empty>
          )}
        </Panel>
      )}
    </>
  );
}
export function Reports() {
  const { s, user, open, notify } = useApp();
  const assets = s.assets.filter((a) => !a.archived),
    completed = s.orders.filter((o) => o.status === "Completada");
  const total = completed.reduce((n, o) => n + o.cost, 0);
  const action = (fn: () => Promise<void> | void) => {
    try {
      Promise.resolve(fn()).catch((e) => notify(e.message));
    } catch (e) {
      notify(e instanceof Error ? e.message : "Error");
    }
  };
  return (
    <>
      <div className="stat-grid three">
        <div className="stat-card">
          <span>Órdenes completadas</span>
          <strong>{completed.length}</strong>
          <p>Todo el historial de la demo</p>
        </div>
        <div className="stat-card">
          <span>Parada registrada</span>
          <strong>
            {fmt(s.assets.reduce((n, a) => n + stopHours(s, a.id), 0))}{" "}
            <small>h</small>
          </strong>
          <p>Unión de intervalos por equipo</p>
        </div>
        <div className="stat-card">
          <span>
            {can(user, "costos")
              ? "Costos de órdenes cerradas"
              : "Cumplimiento de tareas"}
          </span>
          <strong>
            {can(user, "costos")
              ? money(total)
              : completed.reduce(
                  (n, o) =>
                    n + o.answers.filter((a) => a.result === "Cumple").length,
                  0,
                )}
          </strong>
          <p>
            {can(user, "costos")
              ? "COP · datos de demostración"
              : "Tareas ejecutadas registradas"}
          </p>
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
            <p>Equipos, ubicación, condición, horas y mantenimiento.</p>
            <Button
              kind="primary"
              onClick={() => action(() => exportFleet(s, user.id))}
            >
              Descargar CSV
            </Button>
          </div>
          <div className="entity-card">
            <FileDown />
            <h3>Resumen de operación</h3>
            <p>Totales, paradas y estado actual de la flota.</p>
            <Button
              onClick={() =>
                action(() =>
                  pdf(
                    "Resumen operativo",
                    [
                      `Equipos activos: ${assets.length}`,
                      `Órdenes completadas: ${completed.length}`,
                      ...assets.map(
                        (a) =>
                          `${a.code} · ${condition(s, a)} · ${fmt(hours(s, a))} h · parada registrada ${fmt(stopHours(s, a.id))} h`,
                      ),
                      "Disponibilidad porcentual y costo/hora: no calculables sin periodo y denominador verificados.",
                    ],
                    "AlbaLift-resumen.pdf",
                  ),
                )
              }
            >
              Descargar PDF
            </Button>
          </div>
          <Permit p="costos">
            <div className="entity-card">
              <FileDown />
              <h3>Informe de costos</h3>
              <p>Valores de compra y costos registrados de órdenes.</p>
              <Button
                onClick={() => action(() => exportFleet(s, user.id, true))}
              >
                Inventario financiero CSV
              </Button>
              <Button
                onClick={() =>
                  download(
                    csv([
                      ["Orden", "Equipo", "Estado", "Costo COP"],
                      ...s.orders.map((o) => [
                        o.number,
                        s.assets.find((a) => a.id === o.assetId)?.code,
                        o.status,
                        o.cost,
                      ]),
                    ]),
                    "AlbaLift-costos-ordenes.csv",
                    "text/csv;charset=utf-8",
                  )
                }
              >
                Costos de órdenes CSV
              </Button>
            </div>
          </Permit>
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
                {o.number} · {s.assets.find((a) => a.id === o.assetId)?.code}
              </strong>
              <small>{when(o.closedAt ?? "")}</small>
            </div>
            <Button onClick={() => open({ type: "order", id: o.id })}>
              Consultar y descargar
            </Button>
          </div>
        ))}
        {!completed.length && (
          <Empty>Completa una orden para generar su acta.</Empty>
        )}
      </Panel>
    </>
  );
}
