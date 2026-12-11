"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { ArrowUpRight, Camera, Forklift, ImageUp, Plus, Search, X } from "lucide-react";
import { AppShell } from "@/components/real-app/shell";
import { Panel, Empty } from "@/components/real-app/panel";
import { ModalForm } from "@/components/real-app/modal-form";
import { Tag } from "@/components/real-app/tag";
import { EquipmentDetail } from "@/components/real-app/equipment-detail";
import {
  EquipmentFields,
  equipmentSchema,
  siteSchema,
  emptyForm,
  toPayload,
  type Equipment,
  type Site,
  type FormState,
} from "@/components/real-app/equipment-fields";
import { conditionOf, maintenanceOf } from "@/lib/real-app/derive";
import { compressImage } from "@/lib/real-app/image";
const planSchema = z.object({
  forklift_id: z.string(),
  interval_hours: z.number().nullable(),
  interval_days: z.number().nullable(),
  last_done_at: z.string().nullable(),
  base_hours: z.number().nullable(),
});
const issueSchema = z.object({ forklift_id: z.string(), status: z.string(), critical: z.boolean() });
const orderLite = z.object({ forklift_id: z.string(), status: z.string(), requires_downtime: z.boolean() });
const transferLite = z.object({ forklift_id: z.string(), received_at: z.string().nullable() });
const responseSchema = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  equipment: z.array(equipmentSchema).optional(),
});
async function get<T extends z.ZodType>(url: string, schema: T): Promise<z.infer<T> | "401"> {
  const r = await fetch(url);
  if (r.status === 401) return "401";
  return schema.parse(await r.json());
}
const norm = (v: string) =>
  v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ\W_]/g, "");
const filters = [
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
];
export default function FleetPage() {
  const router = useRouter();
  const [items, setItems] = useState<Equipment[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [plans, setPlans] = useState<z.infer<typeof planSchema>[]>([]);
  const [issues, setIssues] = useState<z.infer<typeof issueSchema>[]>([]);
  const [orders, setOrders] = useState<z.infer<typeof orderLite>[]>([]);
  const [transit, setTransit] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [newForm, setNewForm] = useState<FormState>(emptyForm);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [openId, setOpenId] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Todos");
  const [siteFilter, setSiteFilter] = useState("");
  useEffect(() => {
    void load();
  }, []);
  async function load() {
    setLoading(true);
    try {
      const [f, s, p, i, o, t] = await Promise.all([
        get("/api/fleet", responseSchema),
        get("/api/sites", z.object({ sites: z.array(siteSchema).optional() })),
        get("/api/maintenance", z.object({ plans: z.array(planSchema).optional() })),
        get("/api/issues", z.object({ issues: z.array(issueSchema).optional() })),
        get("/api/orders", z.object({ orders: z.array(orderLite).optional() })),
        get("/api/transfers", z.object({ transfers: z.array(transferLite).optional() })),
      ]);
      if (f === "401" || s === "401" || p === "401" || i === "401" || o === "401" || t === "401") {
        router.replace("/login");
        return;
      }
      if (f.error) setMessage(f.error);
      setItems(f.equipment ?? []);
      setSites(s.sites ?? []);
      setPlans(p.plans ?? []);
      setIssues(i.issues ?? []);
      setOrders(o.orders ?? []);
      setTransit(new Set((t.transfers ?? []).filter((x) => !x.received_at).map((x) => x.forklift_id)));
      const open = new URLSearchParams(window.location.search).get("open");
      if (open) setOpenId(open);
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  }
  function clearPhoto() {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhoto(null);
    setPhotoPreview("");
  }
  async function createForklift(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/fleet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(newForm)),
      });
      const data = responseSchema.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) {
        let created = data.equipment?.[0];
        if (created && photo) {
          const form = new FormData();
          form.append("photo", await compressImage(photo));
          const up = await fetch(`/api/fleet/${created.id}/photo`, { method: "POST", body: form });
          const upData = z.object({ error: z.string().optional(), photoUrl: z.string().optional() }).parse(await up.json());
          if (upData.photoUrl) created = { ...created, photo_url: upData.photoUrl };
          else setMessage(`Equipo creado, pero la foto no se pudo subir: ${upData.error ?? "error desconocido"}`);
        }
        if (created) setItems((prev) => [...prev, created]);
        setNewForm(emptyForm);
        clearPhoto();
        setCreating(false);
      }
    } catch {
      setMessage("No se pudo crear el equipo.");
    } finally {
      setBusy(false);
    }
  }
  async function archive(id: string) {
    if (!confirm("¿Archivar este equipo? Podrás restaurarlo desde Papelera.")) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/fleet/${id}`, { method: "DELETE", headers: { "Content-Type": "application/json" } });
      const data = responseSchema.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) {
        setItems((prev) => prev.filter((x) => x.id !== id));
        setOpenId("");
      }
    } catch {
      setMessage("No se pudo archivar el equipo.");
    } finally {
      setBusy(false);
    }
  }
  const rows = useMemo(
    () =>
      items
        .map((e) => ({
          e,
          condition: conditionOf(e, issues, orders),
          maintenance: maintenanceOf(e.id, e.hours_accumulated, plans),
        }))
        .filter(
          ({ e, condition, maintenance }) =>
            (!siteFilter || e.site_id === siteFilter) &&
            [e.code, e.brand, e.model, e.serial, sites.find((t) => t.id === e.site_id)?.name ?? ""].some((v) =>
              norm(v).includes(norm(query)),
            ) &&
            (filter === "Todos" ||
              condition === filter ||
              maintenance === filter ||
              (filter === "Atención" && (condition !== "Operativo" || maintenance !== "Al día"))),
        ),
    [items, sites, plans, issues, orders, transit, query, filter, siteFilter],
  );
  const openEquipment = items.find((x) => x.id === openId);
  return (
    <AppShell active="Equipos">
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      {creating && (
        <ModalForm
          title="Nuevo equipo"
          submitLabel="Guardar equipo"
          busy={busy}
          error={message}
          onClose={() => {
            setCreating(false);
            clearPhoto();
          }}
          onSubmit={createForklift}
        >
          <EquipmentFields idPrefix="new" form={newForm} setForm={setNewForm} sites={sites} />
            <div className="field span-2">
              <label>Foto del equipo (opcional)</label>
              <div className="row-actions">
                <label className="btn">
                  <Camera size={16} />
                  Tomar foto
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    hidden
                    onChange={(e) => {
                      pickPhoto(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                <label className="btn">
                  <ImageUp size={16} />
                  Subir desde galería
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    onChange={(e) => {
                      pickPhoto(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {photo && (
                  <button type="button" className="btn" onClick={clearPhoto}>
                    <X size={16} />
                    Quitar
                  </button>
                )}
              </div>
              {photoPreview && <img src={photoPreview} alt="Vista previa de la foto" className="equipment-photo" />}
              <small className="muted">JPG, PNG o WEBP de hasta 8 MB. Si no agregas foto se muestra el ícono del montacargas.</small>
            </div>
        </ModalForm>
      )}
      <Panel
        title="Inventario de equipos"
        subtitle={`${rows.length} equipos en esta vista`}
        action={
          <button
            className="btn primary"
            onClick={() => {
              setMessage("");
              setCreating(true);
            }}
          >
            <Plus size={16} />
            Nuevo equipo
          </button>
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
          <select aria-label="Filtrar condición" value={filter} onChange={(e) => setFilter(e.target.value)}>
            {filters.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <select aria-label="Filtrar sede" value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)}>
            <option value="">Todas las sedes</option>
            {sites.map((t) => (
              <option value={t.id} key={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : (
          <div className="table-wrap">
            <table className="stack-table">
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
                {rows.map(({ e, condition, maintenance }) => (
                  <tr key={e.id}>
                    <td>
                      <button className="asset-link" onClick={() => setOpenId(e.id)}>
                        <span className="equipment-icon" style={{ overflow: "hidden" }}>
                          {e.photo_url ? (
                            <img src={e.photo_url} alt="" loading="lazy" decoding="async" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          ) : (
                            <Forklift size={22} />
                          )}
                        </span>
                        <span>
                          <b>{e.code}</b>
                          <small>
                            {e.brand} {e.model}
                          </small>
                        </span>
                      </button>
                    </td>
                    <td>
                      <strong>
                        {transit.has(e.id) ? "En tránsito" : (sites.find((t) => t.id === e.site_id)?.name ?? "Pendiente")}
                      </strong>
                      <small>
                        {e.energy} · {e.capacity ? e.capacity.toLocaleString("es-CO") : "—"} kg
                      </small>
                    </td>
                    <td>
                      <Tag>{condition}</Tag>
                    </td>
                    <td>
                      <strong>{e.hours_accumulated.toLocaleString("es-CO")} h</strong>
                      <small>
                        {e.last_reading_at
                          ? new Date(e.last_reading_at).toLocaleString("es-CO", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "Sin lectura"}
                      </small>
                    </td>
                    <td>
                      <Tag>{maintenance}</Tag>
                    </td>
                    <td>
                      <button aria-label={`Abrir ${e.code}`} className="icon-button" onClick={() => setOpenId(e.id)}>
                        <ArrowUpRight size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && !rows.length && <Empty>No hay equipos que coincidan con estos filtros.</Empty>}
      </Panel>
      {openEquipment && (
        <EquipmentDetail
          equipment={openEquipment}
          sites={sites}
          open={!!openId}
          onOpenChange={(v) => !v && setOpenId("")}
          onUpdated={(updated) => setItems((prev) => prev.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)))}
          onArchive={() => void archive(openEquipment.id)}
        />
      )}
    </AppShell>
  );
}
