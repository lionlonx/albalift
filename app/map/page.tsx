"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { AppShell } from "@/components/real-app/shell";
import { ArrowUpRight, MapPin, Plus, Truck } from "lucide-react";
import { Panel, Empty } from "@/components/real-app/panel";
import { Tag } from "@/components/real-app/tag";
import { ModalForm } from "@/components/real-app/modal-form";
import dynamic from "next/dynamic";
const RealMap = dynamic(() => import("@/components/real-app/map"), {
  ssr: false,
  loading: () => <p className="muted">Cargando mapa…</p>,
});
const equipmentSchema = z.object({
  id: z.string(),
  code: z.string(),
  brand: z.string(),
  model: z.string(),
  site_id: z.string().nullable().optional(),
});
const siteSchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  city: z.string(),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
  client_id: z.string().nullable(),
  version: z.number(),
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
const fleetResponse = z.object({
  error: z.string().optional(),
  equipment: z.array(equipmentSchema).optional(),
});
const sitesResponse = z.object({
  error: z.string().optional(),
  sites: z.array(siteSchema).optional(),
});
const transferResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  transfers: z.array(transferSchema).optional(),
});
type Equipment = z.infer<typeof equipmentSchema>;
type Site = z.infer<typeof siteSchema>;
type Transfer = z.infer<typeof transferSchema>;
export default function MapPage() {
  const router = useRouter();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showMap, setShowMap] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [starting, setStarting] = useState(false);
  const [newForklift, setNewForklift] = useState("");
  const [newTo, setNewTo] = useState("");
  const [newReason, setNewReason] = useState("");
  useEffect(() => {
    void load();
  }, []);
  async function load() {
    setLoading(true);
    try {
      const [rf, rs, rt] = await Promise.all([
        fetch("/api/fleet"),
        fetch("/api/sites"),
        fetch("/api/transfers"),
      ]);
      if (rf.status === 401 || rs.status === 401 || rt.status === 401) {
        router.replace("/login");
        return;
      }
      const df = fleetResponse.parse(await rf.json());
      const ds = sitesResponse.parse(await rs.json());
      const dt = transferResponse.parse(await rt.json());
      if (df.error) setMessage(df.error);
      setEquipment(df.equipment ?? []);
      setSites(ds.sites ?? []);
      setTransfers(dt.transfers ?? []);
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  const pendingTransferByForklift = useMemo(() => {
    const map = new Map<string, Transfer>();
    for (const t of transfers) if (!t.received_at) map.set(t.forklift_id, t);
    return map;
  }, [transfers]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const e of equipment) {
      if (!e.site_id) continue;
      if (pendingTransferByForklift.has(e.id)) continue;
      c[e.site_id] = (c[e.site_id] ?? 0) + 1;
    }
    return c;
  }, [equipment, pendingTransferByForklift]);
  async function locateSite(s: Site) {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/sites/${s.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: s.client_id,
          name: s.name,
          address: s.address,
          city: s.city,
          lat: null,
          lon: null,
          version: s.version,
        }),
      });
      const data = z
        .object({ error: z.string().optional(), sites: z.array(siteSchema).optional() })
        .parse(await r.json());
      const updated = data.sites?.[0];
      if (!r.ok || !updated) setMessage(data.error ?? "No se pudo ubicar la sede.");
      else {
        setSites((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        setMessage(
          updated.lat === null
            ? "No se encontró la dirección. Escribe las coordenadas en Clientes y sedes."
            : "Sede ubicada en el mapa.",
        );
      }
    } catch {
      setMessage("No se pudo ubicar la sede.");
    } finally {
      setBusy(false);
    }
  }
  function siteName(id: string | null) {
    return sites.find((s) => s.id === id)?.name ?? "Sin sede";
  }
  function equipmentLabel(id: string) {
    const e = equipment.find((x) => x.id === id);
    return e ? `${e.code} · ${e.brand} ${e.model}` : "Equipo eliminado";
  }
  async function startTransfer(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const forklift = equipment.find((eq) => eq.id === newForklift);
      const r = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          forkliftId: newForklift,
          fromSiteId: forklift?.site_id ?? null,
          toSiteId: newTo,
          reason: newReason,
        }),
      });
      const data = transferResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) {
        setTransfers((prev) => [...(data.transfers ?? []), ...prev]);
        setNewForklift("");
        setNewTo("");
        setNewReason("");
        setStarting(false);
      }
    } catch {
      setMessage("No se pudo registrar la salida.");
    } finally {
      setBusy(false);
    }
  }
  async function receiveTransfer(id: string) {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/transfers/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = transferResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) await load();
    } catch {
      setMessage("No se pudo confirmar la recepción.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AppShell active="Mapa y traslados">
      {starting && (
        <ModalForm title="Iniciar traslado" submitLabel="Registrar salida" busy={busy} error={message} onClose={() => setStarting(false)} onSubmit={startTransfer}>
          <div className="field">
            <label htmlFor="t-forklift">Equipo</label>
            <select id="t-forklift" value={newForklift} onChange={(e) => setNewForklift(e.target.value)} required>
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
            <label htmlFor="t-to">Sede de destino</label>
            <select id="t-to" value={newTo} onChange={(e) => setNewTo(e.target.value)} required>
              <option value="" disabled>
                Selecciona una sede
              </option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field span-2">
            <label htmlFor="t-reason">Motivo del traslado</label>
            <textarea id="t-reason" rows={3} value={newReason} onChange={(e) => setNewReason(e.target.value)} required />
          </div>
          <p className="form-help span-2">El equipo quedará en tránsito hasta confirmar su recepción desde Mapa y traslados.</p>
        </ModalForm>
      )}
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      <Panel
        title="Mapa de sedes"
        subtitle="Ubicaciones asignadas a cada sede. Confirma cada dirección antes de usarla."
        action={
          <button className="btn" onClick={() => setShowMap((v) => !v)}>
            {showMap ? "Cerrar mapa" : "Cargar mapa"}
            <MapPin size={16} />
          </button>
        }
      >
        {showMap && <RealMap sites={sites} counts={counts} />}
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : sites.length ? (
          <div className="cards-grid">
            {sites.map((s) => (
              <div className="entity-card" key={s.id}>
                <h3>{s.name}</h3>
                <p>
                  {s.address} · {s.city}
                </p>
                <strong>{counts[s.id] ?? 0} equipos confirmados</strong>
                {(s.lat === null || s.lon === null) && (
                  <button className="btn" disabled={busy} onClick={() => void locateSite(s)}>
                    Ubicar en el mapa
                  </button>
                )}
                {s.lat !== null && s.lon !== null && (
                  <a
                    className="text-link"
                    target="_blank"
                    rel="noreferrer"
                    href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.lat + "," + s.lon)}`}
                  >
                    Cómo llegar <ArrowUpRight size={16} />
                  </a>
                )}
              </div>
            ))}
          </div>
        ) : (
          <Empty>Agrega sedes en Clientes y sedes para verlas aquí.</Empty>
        )}
      </Panel>
      <Panel
        title="Traslados"
        subtitle="Salida y recepción son dos pasos distintos."
        action={
          <button
            className="btn primary"
            onClick={() => {
              setMessage("");
              setStarting(true);
            }}
            disabled={!equipment.length || !sites.length}
          >
            <Plus size={16} />
            Iniciar traslado
          </button>
        }
      >
        {transfers.map((t) => (
          <div className="list-row" key={t.id}>
            <Truck size={22} />
            <div className="grow">
              <strong>
                {equipmentLabel(t.forklift_id)} · {siteName(t.from_site_id)} → {siteName(t.to_site_id)}
              </strong>
              <small>
                {new Date(t.started_at).toLocaleString("es-CO", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                · {t.reason}
              </small>
            </div>
            <Tag>{t.received_at ? "Recibido" : "En tránsito"}</Tag>
            {!t.received_at && (
              <button className="btn" disabled={busy} onClick={() => void receiveTransfer(t.id)}>
                Confirmar recepción
              </button>
            )}
          </div>
        ))}
        {!transfers.length && <Empty />}
      </Panel>
    </AppShell>
  );
}
