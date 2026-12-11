"use client";
import { useState, useEffect, lazy, Suspense } from "react";
import {
  Plus,
  Gauge,
  FileDown,
  QrCode,
  Paperclip,
  Truck,
  Wrench,
  ShieldCheck,
  Forklift,
  ArrowUpRight,
} from "lucide-react";
import {
  type State,
  type Task,
  type Order,
  permissions,
  roles,
} from "@/lib/demo/schema";
import {
  hours,
  latestReading,
  condition,
  maintenance,
  transit,
  taskStatus,
  usage,
  stopHours,
  uid,
  dateCO,
  addCalendar,
} from "@/lib/demo/engine";
import {
  prepareAttachment,
  downloadAttachment,
  assetPdf,
  qrData,
  pdf,
} from "@/lib/demo/files";
import {
  useApp,
  type Modal,
  Form,
  Input,
  Textarea,
  Select,
  Field,
  Button,
  Empty,
  Badge,
  Permit,
  AssetSelect,
  val,
  num,
  bool,
  fmt,
  money,
  when,
} from "./context";
const MapView = lazy(() => import("./map"));
const titles: Record<string, string> = {
  asset: "Equipo",
  client: "Cliente",
  site: "Sede",
  reading: "Registrar lectura",
  meter: "Cambio de horómetro",
  correction: "Corregir lectura",
  transfer: "Iniciar traslado",
  template: "Plantilla de mantenimiento",
  "plan-assign": "Asignar plan a un equipo",
  "order-new": "Crear orden de trabajo",
  order: "Orden de trabajo",
  issue: "Reportar una falla",
  inspection: "Inspección breve",
  resolve: "Resolver incidencia",
  pending: "Nuevo pendiente",
  attachment: "Añadir archivo",
  qr: "Etiqueta QR",
  archive: "Archivar registro",
  condition: "Estado técnico",
  commercial: "Situación comercial",
  user: "Perfil de demostración",
  guide: "Un recorrido por AlbaLift",
};
export function modalTitle(m: Modal, s: State) {
  if (m.type === "detail")
    return s.assets.find((a) => a.id === m.id)?.code ?? "Equipo";
  return titles[m.type] ?? "AlbaLift";
}
export function ModalContent({ modal: m }: { modal: Modal }) {
  switch (m.type) {
    case "detail":
      return <AssetDetail id={m.id!} />;
    case "asset":
      return <AssetForm id={m.id} />;
    case "client":
      return <ClientForm id={m.id} />;
    case "site":
      return <SiteForm id={m.id} />;
    case "reading":
      return <ReadingForm id={m.id} />;
    case "meter":
      return <MeterForm id={m.id!} />;
    case "correction":
      return <ReadingForm id={m.id} correction />;
    case "transfer":
      return <TransferForm id={m.id} />;
    case "template":
      return <TemplateForm id={m.id} />;
    case "plan-assign":
      return <PlanForm id={m.id} assetId={m.kind} />;
    case "order-new":
      return <OrderNew id={m.id} />;
    case "order":
      return <OrderForm id={m.id!} />;
    case "issue":
      return <IssueForm id={m.id} />;
    case "inspection":
      return <InspectionForm id={m.id} />;
    case "resolve":
      return <ResolveForm id={m.id!} />;
    case "pending":
      return <PendingForm id={m.id} />;
    case "attachment":
      return <AttachmentForm id={m.id!} />;
    case "qr":
      return <QR id={m.id!} />;
    case "archive":
      return <ArchiveForm id={m.id!} kind={m.kind!} />;
    case "condition":
      return <ConditionForm id={m.id!} />;
    case "commercial":
      return <CommercialForm id={m.id!} />;
    case "user":
      return <UserForm id={m.id} />;
    case "guide":
      return <Guide />;
    default:
      return null;
  }
}
function AssetDetail({ id }: { id: string }) {
  const { s, open, can, notify } = useApp();
  const [tab, setTab] = useState("Resumen");
  const a = s.assets.find((a) => a.id === id);
  if (!can("equipos"))
    return <Empty>Este perfil no tiene permiso para consultar equipos.</Empty>;
  if (!a)
    return <Empty>Este equipo no existe en los datos de este navegador.</Empty>;
  const site = s.sites.find((t) => t.id === a.siteId);
  const reading = latestReading(s, a),
    tr = transit(s, a),
    use = usage(s, a);
  const attached = s.attachments.filter(
    (f) =>
      can("archivos") &&
      f.assetId === id &&
      (f.classification === "Operativo" ||
        (f.classification === "Financiero" && can("costos")) ||
        (f.classification === "Personal" && can("contactos"))),
  );
  const runPdf = () => {
    void assetPdf(s, a).catch((e) => notify(e.message));
  };
  return (
    <div className="asset-detail">
      <div className="asset-hero">
        <div className="asset-image">
          {attached.find((f) => f.mime === "image/jpeg") ? (
            <img
              alt={`Equipo ${a.code}`}
              src={attached.find((f) => f.mime === "image/jpeg")!.data}
            />
          ) : (
            <Forklift size={64} />
          )}
        </div>
        <div className="grow">
          <div className="card-kicker">
            {a.energy} · {fmt(a.capacity)} KG
          </div>
          <h2>
            {a.brand} {a.model}
          </h2>
          <p>{site?.name ?? "Ubicación pendiente"}</p>
          <div className="row-actions">
            <Badge>{condition(s, a)}</Badge>
            <Badge>{tr ? "En tránsito" : a.commercial}</Badge>
          </div>
        </div>
        <div className="hours-display">
          <strong>
            {fmt(hours(s, a))}
            <small> h</small>
          </strong>
          <span>Acumuladas del equipo</span>
          <small>Contador: {fmt(reading?.value ?? 0)} h</small>
        </div>
      </div>
      <div className="detail-actions">
        <Permit p="lecturas">
          <Button kind="primary" onClick={() => open({ type: "reading", id })}>
            <Gauge size={16} />
            Registrar lectura
          </Button>
        </Permit>
        <Permit p="inspecciones">
          <Button onClick={() => open({ type: "inspection", id })}>
            <ShieldCheck size={16} />
            Revisar equipo
          </Button>
        </Permit>
        <Permit p="ordenes">
          <Button onClick={() => open({ type: "order-new", id })}>
            <Wrench size={16} />
            Crear orden
          </Button>
        </Permit>
        <Permit p="traslados">
          <Button onClick={() => open({ type: "transfer", id })}>
            <Truck size={16} />
            Trasladar
          </Button>
        </Permit>
        <Permit p="exportar">
          <Button onClick={runPdf}>
            <FileDown size={16} />
            Ficha PDF
          </Button>
          <Button onClick={() => open({ type: "qr", id })}>
            <QrCode size={16} />
            QR
          </Button>
        </Permit>
      </div>
      <div className="filter-chips" aria-label="Secciones de la ficha">
        {[
          "Resumen",
          "Hoja de vida",
          "Mantenimiento",
          "Datos",
          "Archivos",
          "Ubicaciones",
        ].map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            className={tab === t ? "selected" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Resumen" && (
        <>
          <dl className="facts">
            <div>
              <dt>Condición técnica</dt>
              <dd>{condition(s, a)}</dd>
            </div>
            <div>
              <dt>Mantenimiento</dt>
              <dd>{maintenance(s, a)}</dd>
            </div>
            <div>
              <dt>Cliente</dt>
              <dd>
                {s.clients.find((c) => c.id === site?.clientId)?.name ??
                  "Sin asignar"}
              </dd>
            </div>
            <div>
              <dt>Ubicación confirmada</dt>
              <dd>
                {tr ? "En tránsito: " + tr.toName : (site?.name ?? "Pendiente")}
              </dd>
            </div>
            <div>
              <dt>Última lectura</dt>
              <dd>{when(reading?.observedAt ?? "")}</dd>
            </div>
            <div>
              <dt>Uso estimado</dt>
              <dd>
                {use
                  ? `${fmt(use.daily)} h/día · ventana ${fmt(use.days)} días`
                  : "No calculable: se necesitan 3 lecturas en al menos 7 días"}
              </dd>
            </div>
            <div>
              <dt>Parada registrada</dt>
              <dd>{fmt(stopHours(s, id))} h</dd>
            </div>
            <div>
              <dt>Próxima revisión documental</dt>
              <dd>{a.warranty || "Sin dato"}</dd>
            </div>
          </dl>
          {s.issues
            .filter((i) => i.assetId === id && i.status === "Abierta")
            .map((i) => (
              <div key={i.id} className="message error">
                <b>
                  {i.severity}: {i.title}
                </b>
                <p>{i.evidence}</p>
                {can(i.severity === "Crítica" ? "liberar" : "inspecciones") && (
                  <Button onClick={() => open({ type: "resolve", id: i.id })}>
                    Resolver incidencia
                  </Button>
                )}
              </div>
            ))}
          <div className="row-actions">
            <Permit p="editar">
              <Button onClick={() => open({ type: "condition", id })}>
                Cambiar estado técnico
              </Button>
              <Button onClick={() => open({ type: "commercial", id })}>
                Situación comercial
              </Button>
            </Permit>
          </div>
        </>
      )}
      {tab === "Hoja de vida" && (
        <div className="timeline">
          {s.audit
            .filter(
              (e) =>
                e.entityId === id ||
                s.orders.some((o) => o.id === e.entityId && o.assetId === id),
            )
            .map((e) => (
              <article key={e.id}>
                <span />
                <div>
                  <strong>{e.detail || e.action}</strong>
                  <small>
                    {when(e.at)} · {e.author}
                  </small>
                </div>
              </article>
            ))}
          {s.readings
            .filter((r) => r.assetId === id)
            .slice()
            .reverse()
            .map((r) => (
              <article key={r.id}>
                <span />
                <div>
                  <strong>
                    {r.corrects
                      ? "Corrección de lectura"
                      : "Lectura registrada"}{" "}
                    · {fmt(r.value)} h físicas
                  </strong>
                  <small>
                    Observada {when(r.observedAt)} · registrada{" "}
                    {when(r.recordedAt)}
                  </small>
                  {r.reason && <p>{r.reason}</p>}
                </div>
              </article>
            ))}
        </div>
      )}
      {tab === "Mantenimiento" && (
        <>
          <div className="row-actions">
            <Permit p="ordenes">
              <Button onClick={() => open({ type: "plan-assign", kind: id })}>
                Asignar o actualizar plan
              </Button>
            </Permit>
            <Permit p="editar">
              <Button onClick={() => open({ type: "meter", id })}>
                Cambiar horómetro
              </Button>
              <Button onClick={() => open({ type: "correction", id })}>
                Corregir última lectura
              </Button>
            </Permit>
          </div>
          {s.plans
            .filter((p) => p.assetId === id)
            .map((p) => {
              const status = taskStatus(s, p);
              return (
                <div className="plan-task" key={p.id}>
                  <div>
                    <h3>{p.task.name}</h3>
                    <p>
                      Versión {p.templateVersion} · {p.task.hours ?? "—"} h /{" "}
                      {p.task.calendar ?? "—"} {p.task.unit}
                    </p>
                    <small>{p.evidence || "Línea base pendiente"}</small>
                  </div>
                  <div>
                    <Badge>{status.state}</Badge>
                    <p>
                      {status.target === null
                        ? "Sin base de horas"
                        : `${fmt(status.target)} h`}{" "}
                      · {status.date ?? "Sin fecha"}
                    </p>
                  </div>
                </div>
              );
            })}
          {!s.plans.some((p) => p.assetId === id) && (
            <Empty>
              El equipo necesita un plan y una línea base documentada.
            </Empty>
          )}
          {s.orders
            .filter((o) => o.assetId === id)
            .map((o) => (
              <button
                className="list-row clickable"
                key={o.id}
                onClick={() => open({ type: "order", id: o.id })}
              >
                <strong className="grow">
                  {o.number} · {o.notes}
                </strong>
                <Badge>{o.status}</Badge>
              </button>
            ))}
        </>
      )}
      {tab === "Datos" && (
        <>
          <dl className="facts">
            {Object.entries({
              Código: a.code,
              Serie: a.serial || "Pendiente",
              Año: a.year ?? "Sin dato",
              Mástil: a.mast,
              Altura: a.height + " m",
              Llantas: a.tires,
              Batería: a.battery || "No aplica / sin dato",
              Propiedad: a.ownership,
              Proveedor: a.supplier,
              Compra: a.purchasedAt,
              "Garantía hasta": a.warranty,
              ...(can("costos") ? { "Costo de compra": money(a.cost) } : {}),
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v || "Sin dato"}</dd>
              </div>
            ))}
          </dl>
          <p>{a.notes}</p>
          <div className="row-actions">
            <Permit p="editar">
              <Button onClick={() => open({ type: "asset", id })}>
                Editar ficha
              </Button>
            </Permit>
            <Permit p="archivar">
              <Button
                onClick={() => open({ type: "archive", id, kind: "assets" })}
              >
                Archivar equipo
              </Button>
            </Permit>
          </div>
        </>
      )}
      {tab === "Archivos" && (
        <>
          <Permit p="archivos">
            <Button
              kind="primary"
              onClick={() => open({ type: "attachment", id })}
            >
              <Paperclip size={16} />
              Subir foto o PDF
            </Button>
          </Permit>
          <div className="cards-grid">
            {attached.map((f) => (
              <article key={f.id} className="file-card">
                {f.mime === "image/jpeg" ? (
                  <img src={f.data} alt={f.name} />
                ) : (
                  <FileDown size={40} />
                )}
                <h3>{f.name}</h3>
                <p>
                  {f.classification} · {fmt(f.size / 1024)} KB
                </p>
                {f.expires && <small>Vence {f.expires}</small>}
                <Button onClick={() => downloadAttachment(f)}>Descargar</Button>
              </article>
            ))}
          </div>
          {!attached.length && (
            <Empty>No hay archivos visibles para tu perfil.</Empty>
          )}
        </>
      )}
      {tab === "Ubicaciones" && (
        <>
          {s.transfers
            .filter((t) => t.assetId === id)
            .slice()
            .reverse()
            .map((t) => (
              <div key={t.id} className="list-row">
                <Truck />
                <div className="grow">
                  <strong>
                    {t.fromName} → {t.toName}
                  </strong>
                  <small>
                    Salida: {when(t.startedAt)} · Recepción:{" "}
                    {t.receivedAt ? when(t.receivedAt) : "Pendiente"}
                  </small>
                  <p>{t.reason}</p>
                </div>
              </div>
            ))}
          <p className="message">
            Última confirmación: {when(a.locationAt)} ·{" "}
            {site?.name ?? "Sin sede"}. Las ubicaciones históricas conservan el
            nombre registrado en el movimiento.
          </p>
        </>
      )}
    </div>
  );
}
function AssetForm({ id }: { id?: string }) {
  const { s, act, can } = useApp();
  const [a] = useState(() => s.assets.find((a) => a.id === id));
  return (
    <Form
      onSubmit={(d) =>
        act({
          type: "asset.save",
          data: {
            ...a,
            id: a?.id,
            version: a?.version,
            code: val(d, "code"),
            brand: val(d, "brand"),
            model: val(d, "model"),
            serial: val(d, "serial"),
            year: val(d, "year") ? num(d, "year") : null,
            energy: val(d, "energy"),
            capacity: num(d, "capacity"),
            mast: val(d, "mast"),
            height: num(d, "height"),
            tires: val(d, "tires"),
            battery: val(d, "battery"),
            ownership: val(d, "ownership"),
            supplier: val(d, "supplier"),
            purchasedAt: val(d, "purchasedAt"),
            warranty: val(d, "warranty"),
            cost: can("costos") ? num(d, "cost") : (a?.cost ?? 0),
            notes: val(d, "notes"),
            siteId: a?.siteId ?? (val(d, "siteId") || null),
            reading: num(d, "reading"),
          },
        })
      }
    >
      <Input label="Código del equipo" name="code" value={a?.code} required />
      <Input label="Marca" name="brand" value={a?.brand} required />
      <Input label="Modelo" name="model" value={a?.model} required />
      <Input label="Número de serie" name="serial" value={a?.serial} />
      <Input
        label="Año"
        name="year"
        value={a?.year ?? ""}
        type="number"
        min={1950}
        max={2100}
      />
      <Select
        label="Energía"
        name="energy"
        value={a?.energy}
        options={["GLP", "Diésel", "Eléctrico", "Otro"]}
      />
      <Input
        label="Capacidad (kg)"
        name="capacity"
        value={a?.capacity ?? 2500}
        required
        type="number"
        min={1}
      />
      <Input
        label="Altura de elevación (m)"
        name="height"
        value={a?.height ?? 0}
        type="number"
        min={0}
        step="0.1"
      />
      <Input label="Tipo de mástil" name="mast" value={a?.mast} />
      <Input label="Llantas" name="tires" value={a?.tires} />
      <Input label="Batería" name="battery" value={a?.battery} />
      <Select
        label="Vínculo"
        name="ownership"
        value={a?.ownership}
        options={["Propio", "Tercero"]}
      />
      <Input label="Proveedor" name="supplier" value={a?.supplier} />
      <Input
        label="Fecha de compra"
        name="purchasedAt"
        value={a?.purchasedAt}
        type="date"
      />
      <Input
        label="Garantía hasta"
        name="warranty"
        value={a?.warranty}
        type="date"
      />
      {can("costos") && (
        <Input
          label="Costo de compra (COP)"
          name="cost"
          value={a?.cost ?? 0}
          type="number"
          min={0}
          step="1"
        />
      )}
      {!a && (
        <>
          <Select
            label="Sede inicial"
            name="siteId"
            required={false}
            options={[
              { value: "", label: "Ubicación pendiente" },
              ...s.sites
                .filter((t) => !t.archived)
                .map((t) => ({ value: t.id, label: t.name })),
            ]}
          />
          <Input
            label="Lectura inicial / acumulado conocido (h)"
            name="reading"
            value={0}
            type="number"
            min={0}
            step="0.1"
          />
        </>
      )}
      <Textarea label="Observaciones" name="notes" value={a?.notes} />
      <p className="form-help span-2">
        La ficha conserva su historial. Un equipo nuevo queda sin plan hasta
        registrar una línea base conocida.
      </p>
    </Form>
  );
}
function ClientForm({ id }: { id?: string }) {
  const { s, act, can } = useApp();
  const [c] = useState(() => s.clients.find((x) => x.id === id));
  return (
    <Form
      onSubmit={(d) =>
        act({
          type: "client.save",
          data: {
            ...c,
            name: val(d, "name"),
            taxId: val(d, "taxId"),
            contact: val(d, "contact"),
            email: val(d, "email"),
            phone: val(d, "phone"),
          },
        })
      }
    >
      <Input
        label="Nombre de la empresa"
        name="name"
        value={c?.name}
        required
      />
      <Input label="NIT / identificación" name="taxId" value={c?.taxId} />
      {can("contactos") && (
        <>
          <Input label="Contacto" name="contact" value={c?.contact} />
          <Input
            label="Correo de contacto"
            name="email"
            value={c?.email}
            type="email"
          />
          <Input label="Teléfono" name="phone" value={c?.phone} />
        </>
      )}
    </Form>
  );
}
function SiteForm({ id }: { id?: string }) {
  const { s, act } = useApp();
  const [site] = useState(() => s.sites.find((t) => t.id === id));
  const [lat, setLat] = useState(String(site?.lat ?? "")),
    [lon, setLon] = useState(String(site?.lon ?? "")),
    [map, setMap] = useState(false),
    [error, setError] = useState("");
  return (
    <Form
      onSubmit={(d) =>
        act({
          type: "site.save",
          data: {
            ...site,
            name: val(d, "name"),
            clientId: val(d, "clientId"),
            address: val(d, "address"),
            city: val(d, "city"),
            lat: lat ? Number(lat) : null,
            lon: lon ? Number(lon) : null,
          },
        })
      }
    >
      <Input
        label="Nombre de la sede"
        name="name"
        value={site?.name}
        required
      />
      <Select
        label="Cliente"
        name="clientId"
        value={site?.clientId}
        options={s.clients
          .filter((c) => !c.archived)
          .map((c) => ({ value: c.id, label: c.name }))}
      />
      <Input label="Dirección" name="address" value={site?.address} required />
      <Input label="Ciudad" name="city" value={site?.city} required />
      <Field label="Latitud">
        <input
          type="number"
          value={lat}
          onChange={(e) => setLat(e.target.value)}
          step="any"
          min={-90}
          max={90}
        />
      </Field>
      <Field label="Longitud">
        <input
          type="number"
          value={lon}
          onChange={(e) => setLon(e.target.value)}
          step="any"
          min={-180}
          max={180}
        />
      </Field>
      <div className="span-2 row-actions">
        <Button onClick={() => setMap(!map)}>
          {map ? "Cerrar mapa" : "Elegir punto en mapa"}
        </Button>
        <Button
          onClick={() => {
            if (!navigator.geolocation) {
              setError("Este navegador no ofrece geolocalización.");
              return;
            }
            navigator.geolocation.getCurrentPosition(
              (p) => {
                setLat(p.coords.latitude.toFixed(6));
                setLon(p.coords.longitude.toFixed(6));
                setError("");
              },
              () =>
                setError(
                  "No se pudo obtener tu ubicación. Puedes escribir las coordenadas.",
                ),
            );
          }}
        >
          Usar mi ubicación
        </Button>
      </div>
      {error && <p className="message span-2">{error}</p>}
      {map && (
        <div className="span-2">
          <Suspense fallback={<p>Cargando mapa…</p>}>
            <MapView
              sites={
                site
                  ? [
                      {
                        ...site,
                        lat: lat ? Number(lat) : null,
                        lon: lon ? Number(lon) : null,
                      },
                    ]
                  : []
              }
              onPick={(a, b) => {
                setLat(String(a));
                setLon(String(b));
              }}
            />
          </Suspense>
        </div>
      )}
      <p className="form-help span-2">
        Confirma el pin manualmente. La demo no envía direcciones a un servicio
        de geocodificación.
      </p>
    </Form>
  );
}
function AssetPicker({
  id,
  onChange,
}: {
  id: string;
  onChange: (s: string) => void;
}) {
  const { s } = useApp();
  return (
    <Field label="Equipo">
      <select value={id} onChange={(e) => onChange(e.target.value)}>
        {s.assets
          .filter((a) => !a.archived)
          .map((a) => (
            <option key={a.id} value={a.id}>
              {a.code} · {a.brand} {a.model}
            </option>
          ))}
      </select>
    </Field>
  );
}
const datetime = (at = new Date().toISOString()) => {
  const d = new Date(at);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
function ReadingForm({
  id,
  correction = false,
}: {
  id?: string;
  correction?: boolean;
}) {
  const { s, act, online } = useApp();
  const [selected, setSelected] = useState(
    id ?? s.assets.find((a) => !a.archived)!.id,
  );
  const a = s.assets.find((a) => a.id === selected)!;
  const r = latestReading(s, a);
  return (
    <Form
      label={online ? "Registrar lectura" : "Guardar borrador local"}
      onSubmit={(d) =>
        act({
          type: correction ? "reading.correct" : "reading.add",
          data: {
            assetId: a.id,
            version: a.version,
            segmentId: a.segmentId,
            value: num(d, "value"),
            observedAt: new Date(val(d, "observedAt")).toISOString(),
            ...(correction
              ? { readingId: r?.id, reason: val(d, "reason") }
              : {}),
          },
        })
      }
    >
      <AssetPicker id={selected} onChange={setSelected} />
      <div className="reading-current">
        <small>Última lectura física</small>
        <strong>{fmt(r?.value ?? 0)} h</strong>
        <small>{when(r?.observedAt ?? "")}</small>
      </div>
      <Input
        label="Nueva lectura física (h)"
        name="value"
        required
        type="text"
      />
      <Input
        label="Fecha y hora de observación"
        name="observedAt"
        value={datetime(correction ? r?.observedAt : undefined)}
        required
        type="datetime-local"
      />
      {correction && (
        <Textarea label="Motivo de la corrección" name="reason" required />
      )}
      <p className="form-help span-2">
        Usa coma o punto decimal, sin separadores de miles. Acumulado actual:{" "}
        {fmt(hours(s, a))} h. Las correcciones conservan el original y no
        alteran actas cerradas.
      </p>
    </Form>
  );
}
function MeterForm({ id }: { id: string }) {
  const { s, act } = useApp();
  const a = s.assets.find((a) => a.id === id)!;
  return (
    <Form
      onSubmit={(d) =>
        act({
          type: "meter.replace",
          data: {
            assetId: id,
            version: a.version,
            initial: num(d, "initial"),
            reason: val(d, "reason"),
          },
        })
      }
    >
      <p className="message span-2">
        Se conservarán {fmt(hours(s, a))} horas acumuladas. El nuevo contador
        abre un segmento independiente.
      </p>
      <Input
        label="Lectura inicial del nuevo contador"
        name="initial"
        value={0}
        required
        type="number"
        min={0}
        step="0.1"
      />
      <Textarea
        label="Motivo y evidencia del reemplazo"
        name="reason"
        required
      />
    </Form>
  );
}
function TransferForm({ id }: { id?: string }) {
  const { s, act } = useApp();
  return (
    <Form
      label="Registrar salida"
      onSubmit={(d) =>
        act({
          type: "transfer.start",
          data: {
            assetId: val(d, "assetId"),
            toId: val(d, "toId"),
            reason: val(d, "reason"),
          },
        })
      }
    >
      <AssetSelect value={id} />
      <Select
        label="Sede de destino"
        name="toId"
        options={s.sites
          .filter((t) => !t.archived)
          .map((t) => ({ value: t.id, label: t.name }))}
      />
      <Textarea label="Motivo del traslado" name="reason" required />
      <p className="form-help span-2">
        El equipo quedará en tránsito hasta confirmar su recepción desde Mapa y
        traslados.
      </p>
    </Form>
  );
}
function ConditionForm({ id }: { id: string }) {
  const { s, act } = useApp();
  const a = s.assets.find((a) => a.id === id)!;
  return (
    <Form
      onSubmit={(d) =>
        act({
          type: "asset.condition",
          data: {
            assetId: id,
            version: a.version,
            condition: val(d, "condition"),
            reason: val(d, "reason"),
          },
        })
      }
    >
      <Select
        label="Condición propuesta"
        name="condition"
        value={a.manualCondition}
        options={["Operativo", "Fuera de servicio"]}
      />
      <Textarea label="Motivo del cambio" name="reason" required />
      <p className="form-help span-2">
        Un bloqueo crítico o intervención activa prevalece sobre este estado.
        Esta acción no libera fallas críticas.
      </p>
    </Form>
  );
}
function CommercialForm({ id }: { id: string }) {
  const { s, act } = useApp();
  const a = s.assets.find((a) => a.id === id)!;
  return (
    <Form
      onSubmit={(d) =>
        act({
          type: "asset.commercial",
          data: {
            assetId: id,
            version: a.version,
            commercial: val(d, "commercial"),
            reason: val(d, "reason"),
          },
        })
      }
    >
      <Select
        label="Situación comercial"
        name="commercial"
        value={a.commercial}
        options={["Disponible", "Asignado", "Vendido", "Dado de baja"]}
      />
      <Textarea label="Motivo" name="reason" required />
      <p className="form-help span-2">
        Para vender o dar de baja se deben resolver asignaciones, órdenes y
        fallas pendientes.
      </p>
    </Form>
  );
}
function TemplateForm({ id }: { id?: string }) {
  const { s, act } = useApp();
  const [t] = useState(() => s.templates.find((t) => t.id === id));
  const [tasks, setTasks] = useState<Task[]>(
    t
      ? structuredClone(t.tasks)
      : [
          {
            id: uid(),
            name: "",
            hours: 250,
            calendar: 3,
            unit: "meses",
            critical: false,
          },
        ],
  );
  const edit = (i: number, patch: Partial<Task>) =>
    setTasks(tasks.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  return (
    <Form
      onSubmit={(d) =>
        act({
          type: "template.save",
          data: {
            ...t,
            name: val(d, "name"),
            energy: val(d, "energy"),
            source: val(d, "source"),
            approvedBy: val(d, "approvedBy"),
            tasks,
          },
        })
      }
    >
      <Input
        label="Nombre de la plantilla"
        name="name"
        value={t?.name}
        required
      />
      <Select
        label="Tipo de energía"
        name="energy"
        value={t?.energy}
        options={["Todos", "GLP", "Diésel", "Eléctrico", "Otro"]}
      />
      <Input
        label="Fuente / manual del fabricante"
        name="source"
        value={t?.source}
        required
      />
      <Input
        label="Responsable de aprobación técnica"
        name="approvedBy"
        value={t?.approvedBy}
      />
      <div className="span-2">
        <h3>Tareas e intervalos</h3>
        {tasks.map((task, i) => (
          <div className="task-editor" key={task.id}>
            <Field label={`Tarea ${i + 1}`}>
              <input
                value={task.name}
                required
                onChange={(e) => edit(i, { name: e.target.value })}
              />
            </Field>
            <div className="form-grid">
              <Field label="Intervalo en horas">
                <input
                  type="number"
                  min={1}
                  value={task.hours ?? ""}
                  onChange={(e) =>
                    edit(i, {
                      hours: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </Field>
              <Field label="Intervalo calendario">
                <input
                  type="number"
                  min={1}
                  value={task.calendar ?? ""}
                  onChange={(e) =>
                    edit(i, {
                      calendar: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </Field>
              <Field label="Unidad calendario">
                <select
                  value={task.unit}
                  onChange={(e) =>
                    edit(i, { unit: e.target.value as Task["unit"] })
                  }
                >
                  <option>días</option>
                  <option>meses</option>
                </select>
              </Field>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={task.critical}
                  onChange={(e) => edit(i, { critical: e.target.checked })}
                />
                Ítem crítico si no cumple
              </label>
            </div>
            {tasks.length > 1 && (
              <Button onClick={() => setTasks(tasks.filter((_, n) => n !== i))}>
                Quitar tarea
              </Button>
            )}
          </div>
        ))}
        <Button
          onClick={() =>
            setTasks([
              ...tasks,
              {
                id: uid(),
                name: "",
                hours: null,
                calendar: null,
                unit: "meses",
                critical: false,
              },
            ])
          }
        >
          <Plus size={16} />
          Añadir tarea
        </Button>
      </div>
      <p className="form-help span-2">
        Guardar crea una nueva versión. Los planes ya asignados y las actas
        cerradas conservan la versión anterior.
      </p>
    </Form>
  );
}
function PlanForm({ id, assetId }: { id?: string; assetId?: string }) {
  const { s, act } = useApp();
  const [asset, setAsset] = useState(
      assetId ?? s.assets.find((a) => !a.archived)!.id,
    ),
    [template, setTemplate] = useState(id ?? s.templates[0]?.id ?? ""),
    [base, setBase] = useState(""),
    [day, setDay] = useState("");
  const t = s.templates.find((t) => t.id === template);
  return (
    <Form
      onSubmit={(d) =>
        act({
          type: "plan.assign",
          data: {
            assetId: asset,
            templateId: template,
            baseHours: base ? Number(base.replace(",", ".")) : null,
            baseDate: day || null,
            evidence: val(d, "evidence"),
          },
        })
      }
    >
      <AssetPicker id={asset} onChange={setAsset} />
      <Field label="Plantilla">
        <select value={template} onChange={(e) => setTemplate(e.target.value)}>
          {s.templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} · v{t.version}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Horas acumuladas en última ejecución">
        <input
          value={base}
          onChange={(e) => setBase(e.target.value)}
          placeholder="Vacío si se desconoce"
        />
      </Field>
      <Field label="Fecha de última ejecución">
        <input
          type="date"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
      </Field>
      <Textarea
        label="Evidencia de la última ejecución / motivo"
        name="evidence"
      />
      <div className="span-2 message">
        <b>Vista previa de próximos límites</b>
        {t?.tasks.map((task) => (
          <p key={task.id}>
            {task.name}:{" "}
            {base && task.hours !== null
              ? `${Number(base.replace(",", ".")) + task.hours} h`
              : "Línea base de horas pendiente"}{" "}
            ·{" "}
            {day && task.calendar
              ? addCalendar(day, task.calendar, task.unit)
              : "Línea base calendario pendiente"}
          </p>
        ))}
      </div>
      <p className="form-help span-2">
        Reemplaza el plan vigente para trabajos futuros. No establece una
        ejecución que no esté documentada.
      </p>
    </Form>
  );
}
function OrderNew({ id }: { id?: string }) {
  const { s, act, user } = useApp();
  const [asset, setAsset] = useState(
      id ?? s.assets.find((a) => !a.archived)!.id,
    ),
    [type, setType] = useState("Preventivo");
  const plans = s.plans.filter((p) => p.assetId === asset);
  return (
    <Form
      label="Crear orden"
      onSubmit={(d) =>
        act({
          type: "order.create",
          data: {
            assetId: asset,
            type,
            status: val(d, "status"),
            priority: val(d, "priority"),
            assignee: val(d, "assignee"),
            due: val(d, "due"),
            description: val(d, "description"),
            requiresDowntime: bool(d, "requiresDowntime"),
            planIds: type === "Preventivo" ? d.getAll("planIds") : [],
          },
        })
      }
    >
      <AssetPicker id={asset} onChange={setAsset} />
      <Field label="Tipo de orden">
        <select value={type} onChange={(e) => setType(e.target.value)}>
          {["Preventivo", "Correctivo", "Inspección"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Field>
      <Select
        label="Estado inicial"
        name="status"
        options={["Programada", "Borrador"]}
      />
      <Select
        label="Prioridad"
        name="priority"
        options={["Normal", "Alta", "Crítica"]}
      />
      <Input
        label="Responsable / proveedor"
        name="assignee"
        value={user.name}
        required
      />
      <Input
        label="Fecha programada"
        name="due"
        value={dateCO()}
        type="date"
        required
      />
      <Textarea
        label="Descripción del trabajo"
        name="description"
        value={
          type === "Preventivo" ? "Mantenimiento preventivo programado" : ""
        }
        required
      />
      <label className="checkbox span-2">
        <input type="checkbox" name="requiresDowntime" />
        Requiere parada al iniciar la intervención
      </label>
      {type === "Preventivo" && (
        <div className="span-2 task-picker">
          <h3>Tareas incluidas</h3>
          {plans.map((p) => (
            <label key={p.id} className="checkbox">
              <input
                type="checkbox"
                name="planIds"
                value={p.id}
                defaultChecked
              />
              {p.task.name} · {taskStatus(s, p).state}
            </label>
          ))}
          {!plans.length && (
            <p>
              Sin plan asignado. Se creará un checklist específico con la
              descripción.
            </p>
          )}
        </div>
      )}
      <p className="form-help span-2">
        Programar esta orden no detiene el equipo. No se permiten órdenes
        activas duplicadas para el mismo ciclo de tarea.
      </p>
    </Form>
  );
}
function OrderForm({ id }: { id: string }) {
  const { s, act, can, notify } = useApp();
  const [o] = useState(() => s.orders.find((o) => o.id === id)!);
  const [answers, setAnswers] = useState(structuredClone(o.answers));
  const completed = ["Completada", "Cancelada"].includes(o.status);
  const statuses: Record<string, string[]> = {
    Borrador: ["Borrador", "Programada", "Cancelada"],
    Programada: ["Programada", "En curso", "Cancelada"],
    "En curso": ["En curso", "En espera", "Completada", "Cancelada"],
    "En espera": ["En espera", "En curso", "Cancelada"],
  };
  const acta = () => {
    if (!o.snapshot) return;
    const snap = JSON.parse(o.snapshot) as {
      code: string;
      brand: string;
      model: string;
      number: string;
      at: string;
      hours: number;
      tasks: Task[];
      answers: Order["answers"];
      assignee: string;
      closedBy: string;
      version: string;
      notes: string;
      parts: string;
      residual: string[];
    };
    void pdf(
      `Acta ${snap.number} · ${snap.code}`,
      [
        `${snap.brand} ${snap.model}`,
        `Cierre: ${when(snap.at)} · Horas acumuladas: ${snap.hours}`,
        `Responsable: ${snap.assignee} · Confirmó: ${snap.closedBy}`,
        `Plan/checklist: ${snap.version}`,
        ...snap.tasks.map((t) => {
          const r = snap.answers.find((a) => a.taskId === t.id);
          return `${t.name}: ${r?.result} · ${r?.note || "Sin observación"}`;
        }),
        `Repuestos: ${snap.parts || "No registrados"}`,
        `Observaciones: ${snap.notes}`,
        `Pendientes residuales: ${snap.residual.join(", ") || "Sin incidencias abiertas al cerrar"}`,
      ],
      `${o.number}-acta.pdf`,
    ).catch((e) => notify(e.message));
  };
  return (
    <>
      <div className="order-summary">
        <h2>
          {o.number} · {s.assets.find((a) => a.id === o.assetId)?.code}
        </h2>
        <Badge>{o.status}</Badge>
        <p>
          {o.type} · {o.assignee} · {when(o.due)}
        </p>
        <p>
          {o.requiresDowntime
            ? "Requiere parada durante la intervención"
            : "No requiere parada"}
        </p>
      </div>
      {completed || !can("ordenes") ? (
        <>
          <p>{o.notes}</p>
          {o.tasks.map((t) => {
            const answer = o.answers.find((a) => a.taskId === t.id)!;
            return (
              <div key={t.id} className="list-row">
                <div className="grow">
                  <strong>{t.name}</strong>
                  <small>{answer.note}</small>
                </div>
                <Badge>{answer.result}</Badge>
              </div>
            );
          })}
          {can("costos") && <p>Costo registrado: {money(o.cost)}</p>}
          {o.snapshot && (
            <Permit p="exportar">
              <Button kind="primary" onClick={acta}>
                <FileDown size={16} />
                Descargar acta PDF
              </Button>
            </Permit>
          )}
        </>
      ) : (
        <Form
          label="Guardar orden"
          onSubmit={(d) =>
            act({
              type: "order.update",
              data: {
                id: o.id,
                version: o.version,
                status: val(d, "status"),
                answers,
                notes: val(d, "notes"),
                parts: val(d, "parts"),
                cost: can("costos") ? num(d, "cost") : o.cost,
                reason: val(d, "reason"),
              },
            })
          }
        >
          <Select
            label="Estado de la orden"
            name="status"
            value={o.status}
            options={statuses[o.status]}
          />
          <div className="reading-current">
            <small>Horas de cierre si se completa</small>
            <strong>
              {fmt(
                hours(
                  s,
                  s.assets.find((a) => a.id === o.assetId)!,
                ),
              )}{" "}
              h
            </strong>
          </div>
          <div className="span-2">
            <h3>Checklist de ejecución</h3>
            {o.tasks.map((t, i) => (
              <div className="checklist-item" key={t.id}>
                <div>
                  <strong>{t.name}</strong>
                  {t.critical && (
                    <Badge tone="danger">Crítico si no cumple</Badge>
                  )}
                </div>
                <Field label={`Resultado: ${t.name}`}>
                  <select
                    value={answers[i].result}
                    onChange={(e) =>
                      setAnswers(
                        answers.map((a, n) =>
                          n === i
                            ? {
                                ...a,
                                result: e.target
                                  .value as Order["answers"][number]["result"],
                              }
                            : a,
                        ),
                      )
                    }
                  >
                    {["Pendiente", "Cumple", "No cumple", "No aplica"].map(
                      (x) => (
                        <option key={x}>{x}</option>
                      ),
                    )}
                  </select>
                </Field>
                <Field label={`Observación: ${t.name}`}>
                  <input
                    value={answers[i].note}
                    onChange={(e) =>
                      setAnswers(
                        answers.map((a, n) =>
                          n === i ? { ...a, note: e.target.value } : a,
                        ),
                      )
                    }
                  />
                </Field>
              </div>
            ))}
          </div>
          <Textarea
            label="Resultados y observaciones"
            name="notes"
            value={o.notes}
          />
          <Textarea label="Repuestos utilizados" name="parts" value={o.parts} />
          {can("costos") && (
            <Input
              label="Costo de la orden (COP)"
              name="cost"
              value={o.cost}
              type="number"
              min={0}
              step="1"
            />
          )}
          <Textarea
            label="Motivo de espera o cancelación"
            name="reason"
            value={o.waitReason}
          />
          <p className="form-help span-2">
            Solo «Cumple» renueva una tarea. «No cumple» genera una incidencia;
            si el ítem es crítico, bloquea el equipo. Cerrar esta orden no
            libera otras causas de parada.
          </p>
        </Form>
      )}
    </>
  );
}
function IssueForm({ id }: { id?: string }) {
  const { user, act } = useApp();
  return (
    <Form
      label="Registrar falla"
      onSubmit={(d) =>
        act({
          type: "issue.create",
          data: {
            assetId: val(d, "assetId"),
            title: val(d, "title"),
            severity: val(d, "severity"),
            assignee: val(d, "assignee"),
            evidence: val(d, "evidence"),
          },
        })
      }
    >
      <AssetSelect value={id} />
      <Select
        label="Severidad"
        name="severity"
        options={["Normal", "Alta", "Crítica"]}
      />
      <Input label="Descripción breve de la falla" name="title" required wide />
      <Input label="Responsable" name="assignee" value={user.name} required />
      <Textarea label="Evidencia / observaciones" name="evidence" />
      <p className="message span-2">
        Una falla crítica crea un bloqueo lógico en la aplicación. No inmoviliza
        físicamente la máquina ni sustituye el procedimiento de seguridad de la
        empresa.
      </p>
    </Form>
  );
}
const inspectionItems = [
  { name: "Frenos y dirección", critical: true },
  { name: "Mástil, cadenas y horquillas", critical: true },
  { name: "Fugas y sistema hidráulico", critical: true },
  { name: "Luces, alarma y bocina", critical: false },
  { name: "Llantas y estado general", critical: false },
  { name: "Batería o sistema de combustible", critical: true },
];
function InspectionForm({ id }: { id?: string }) {
  const { act } = useApp();
  const [answers, setAnswers] = useState(
    inspectionItems.map((t) => ({
      ...t,
      result: "Cumple" as "Cumple" | "No cumple" | "No aplica",
      note: "",
    })),
  );
  return (
    <Form
      label="Guardar inspección"
      onSubmit={(d) =>
        act({
          type: "inspection.create",
          data: { assetId: val(d, "assetId"), answers, notes: val(d, "notes") },
        })
      }
    >
      <AssetSelect value={id} />
      <p className="form-help">
        Checklist de ejemplo pendiente de aprobación técnica por modelo.
      </p>
      <div className="span-2">
        {answers.map((a, i) => (
          <div className="checklist-item" key={a.name}>
            <div>
              <strong>{a.name}</strong>
              {a.critical && <small>Ítem crítico</small>}
            </div>
            <Field label={`Resultado: ${a.name}`}>
              <select
                value={a.result}
                onChange={(e) =>
                  setAnswers(
                    answers.map((v, n) =>
                      n === i
                        ? { ...v, result: e.target.value as typeof a.result }
                        : v,
                    ),
                  )
                }
              >
                {["Cumple", "No cumple", "No aplica"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
            {a.result !== "Cumple" && (
              <Field label={`Justificación: ${a.name}`}>
                <input
                  required
                  value={a.note}
                  onChange={(e) =>
                    setAnswers(
                      answers.map((v, n) =>
                        n === i ? { ...v, note: e.target.value } : v,
                      ),
                    )
                  }
                />
              </Field>
            )}
          </div>
        ))}
      </div>
      <Textarea label="Observaciones generales" name="notes" />
      <p className="message span-2">
        Los resultados críticos no conformes abren una incidencia y bloquean el
        equipo. La liberación requiere resolver la causa y registrar evidencia.
      </p>
    </Form>
  );
}
function ResolveForm({ id }: { id: string }) {
  const { s, act } = useApp();
  const i = s.issues.find((i) => i.id === id)!;
  return (
    <Form
      label={
        i.severity === "Crítica"
          ? "Confirmar resolución y liberación"
          : "Resolver incidencia"
      }
      onSubmit={(d) =>
        act({
          type: "issue.resolve",
          data: {
            id,
            resolution: val(d, "resolution"),
            evidence: val(d, "evidence"),
          },
        })
      }
    >
      <p className="message span-2">
        <b>{i.title}</b> · {i.severity}. La operación seguirá bloqueada si
        existe otra falla crítica o intervención activa.
      </p>
      <Textarea
        label="Causa resuelta y trabajo realizado"
        name="resolution"
        required
      />
      <Textarea
        label="Evidencia de verificación / referencia"
        name="evidence"
        required
      />
      <label className="checkbox span-2">
        <input type="checkbox" required />
        Confirmo que la causa fue resuelta y verificada (demostración).
      </label>
    </Form>
  );
}
function PendingForm({ id }: { id?: string }) {
  const { act, user } = useApp();
  return (
    <Form
      onSubmit={(d) =>
        act({
          type: "pending.save",
          data: {
            assetId: val(d, "assetId"),
            title: val(d, "title"),
            assignee: val(d, "assignee"),
            due: val(d, "due"),
            reason: val(d, "reason"),
          },
        })
      }
    >
      <AssetSelect value={id} />
      <Input
        label="Fecha objetivo"
        name="due"
        value={dateCO()}
        type="date"
        required
      />
      <Input label="Pendiente" name="title" required wide />
      <Input label="Responsable" name="assignee" value={user.name} required />
      <Textarea label="Motivo / seguimiento" name="reason" />
    </Form>
  );
}
function AttachmentForm({ id }: { id: string }) {
  const { act, can } = useApp();
  const [file, setFile] = useState<File | null>(null);
  return (
    <Form
      label="Procesar y guardar archivo"
      onSubmit={async (d) => {
        if (!file) throw Error("Selecciona un archivo.");
        const processed = await prepareAttachment(file);
        await act({
          type: "attachment.add",
          data: {
            assetId: id,
            ...processed,
            classification: val(d, "classification"),
            expires: val(d, "expires"),
          },
        });
      }}
    >
      <Field label="Foto JPEG/PNG o documento PDF" wide>
        <input
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          required
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </Field>
      <Select
        label="Clasificación"
        name="classification"
        options={[
          "Operativo",
          ...(can("contactos") ? ["Personal"] : []),
          ...(can("costos") ? ["Financiero"] : []),
        ]}
      />
      <Input
        label="Fecha de vencimiento (opcional)"
        name="expires"
        type="date"
      />
      <p className="form-help span-2">
        Máximo 10 MB. Las fotos se comprimen y se eliminan sus metadatos al
        recodificarlas. PDF de hasta 200 páginas, entregados como descarga. No
        hay análisis antivirus en esta demo: usa archivos de prueba.
      </p>
    </Form>
  );
}
function QR({ id }: { id: string }) {
  const { s, notify } = useApp();
  const a = s.assets.find((a) => a.id === id)!;
  const [data, setData] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    qrData(id)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [id]);
  return (
    <div className="qr-view">
      {data ? (
        <img src={data} alt={`QR para ${a.code}`} width={256} height={256} />
      ) : (
        <p>{error || "Generando QR…"}</p>
      )}
      <h2>{a.code}</h2>
      <p>
        {a.brand} {a.model}
      </p>
      <p>
        Abre la ficha en la dirección donde está alojada esta demo. Otro
        navegador tendrá su propia copia de datos.
      </p>
      <div className="row-actions">
        <Button
          disabled={!data}
          onClick={() => {
            const link = document.createElement("a");
            link.href = data;
            link.download = a.code + "-QR.png";
            link.click();
          }}
        >
          Descargar PNG
        </Button>
        <Button
          kind="primary"
          disabled={!data}
          onClick={() => {
            void pdf(
              "Etiqueta de equipo",
              [
                a.code,
                `${a.brand} ${a.model}`,
                "Escanea para consultar la ficha. No contiene credenciales.",
              ],
              `${a.code}-etiqueta.pdf`,
              data,
            ).catch((e) => notify(e.message));
          }}
        >
          Etiqueta PDF
        </Button>
      </div>
    </div>
  );
}
function ArchiveForm({ id, kind }: { id: string; kind: string }) {
  const { act } = useApp();
  return (
    <Form
      label="Archivar registro"
      onSubmit={(d) =>
        act({ type: "archive", data: { id, kind, reason: val(d, "reason") } })
      }
    >
      <p className="message span-2">
        El registro se retirará de las listas activas. Su historia se conserva y
        podrás restaurarlo desde Papelera.
      </p>
      <Textarea label="Motivo para archivar" name="reason" required />
    </Form>
  );
}
function UserForm({ id }: { id?: string }) {
  const { s, act, user } = useApp();
  const target = s.users.find((u) => u.id === id);
  const [selected, setSelected] = useState<string[]>(
    target?.permissions ?? ["equipos"],
  );
  const [profile, setProfile] = useState(target?.profile ?? "Consulta");
  function changeProfile(p: string) {
    setProfile(p as typeof profile);
    setSelected(
      p === "Consulta"
        ? ["equipos"]
        : p === "Operativo"
          ? ["equipos", "lecturas", "inspecciones", "ordenes", "archivos"]
          : permissions.filter(
              (p) => !["costos", "contactos", "archivar"].includes(p),
            ),
    );
  }
  return (
    <Form
      label={target ? "Guardar perfil" : "Crear invitación de demostración"}
      onSubmit={(d) =>
        act({
          type: "user.save",
          data: {
            ...target,
            name: val(d, "name"),
            email: val(d, "email"),
            role: val(d, "role"),
            profile,
            permissions: selected,
            active: bool(d, "active"),
          },
        })
      }
    >
      <Input label="Nombre" name="name" value={target?.name} required />
      <Input
        label="Correo de ejemplo"
        name="email"
        value={target?.email ?? "usuario@example.invalid"}
        required
        type="email"
      />
      <Select
        label="Rol"
        name="role"
        value={target?.role ?? "Asesor"}
        options={roles.filter(
          (r) =>
            r !== "Propietario" &&
            (user.role === "Propietario" || r !== "Administrador"),
        )}
      />
      <Field label="Perfil de permisos">
        <select value={profile} onChange={(e) => changeProfile(e.target.value)}>
          {["Consulta", "Operativo", "Supervisor"].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </Field>
      <div className="span-2 permission-grid">
        {permissions.map((p) => (
          <label key={p} className="checkbox">
            <input
              type="checkbox"
              checked={selected.includes(p)}
              onChange={(e) =>
                setSelected(
                  e.target.checked
                    ? [...selected, p]
                    : selected.filter((x) => x !== p),
                )
              }
            />
            {p}
          </label>
        ))}
      </div>
      <label className="checkbox span-2">
        <input
          type="checkbox"
          name="active"
          defaultChecked={target?.active ?? true}
        />
        Perfil activo
      </label>
      <p className="message span-2">
        Invitación y permisos de demostración. No se envía correo ni se crea una
        cuenta de acceso real. Propietario y administrador tienen permisos
        operativos completos.
      </p>
    </Form>
  );
}
function Guide() {
  const { go, close } = useApp();
  return (
    <div className="guide">
      <p className="lead">
        Una demo para recorrer la operación completa de una flota.
      </p>
      <ol>
        <li>
          <b>Inicio:</b> revisa lo urgente y entra a MC-014 desde Equipos.
        </li>
        <li>
          <b>Horómetro:</b> registra una lectura unos pocos puntos superior a la
          actual. Revisa cómo cambian las horas restantes.
        </li>
        <li>
          <b>Inspecciones:</b> crea un hallazgo crítico. El equipo queda
          bloqueado y aparece en Alertas.
        </li>
        <li>
          <b>Órdenes:</b> crea un correctivo, inicia el trabajo, completa el
          checklist y ciérralo. Descarga el acta PDF.
        </li>
        <li>
          <b>Resolver falla:</b> documenta la causa y la evidencia. La
          liberación es una acción independiente del cierre de la orden.
        </li>
        <li>
          <b>Mapa:</b> inicia un traslado y confirma su recepción en la sede de
          destino.
        </li>
        <li>
          <b>Archivos y QR:</b> añade una foto de prueba desde la ficha y
          descarga la etiqueta.
        </li>
        <li>
          <b>Datos y roles:</b> importa la plantilla, prueba el perfil Asesor y
          prepara un correo simulado.
        </li>
        <li>
          <b>Sin conexión:</b> pulsa el indicador de conexión, guarda una
          lectura, vuelve a conectar y revisa la cola.
        </li>
        <li>
          <b>Respaldo:</b> descarga un JSON desde Configuración para conservar
          la sesión de demostración.
        </li>
      </ol>
      <p className="message">
        Los datos y archivos quedan en este navegador. El selector de perfiles y
        el correo son simulaciones. Para uso real con usuarios y datos
        compartidos, consulta CLAUDE.md y GUIA_ALBALIFT.md incluidos en el ZIP.
      </p>
      <Button
        kind="primary"
        onClick={() => {
          close();
          go("Equipos");
        }}
      >
        Empezar por los equipos <ArrowUpRight size={16} />
      </Button>
    </div>
  );
}
