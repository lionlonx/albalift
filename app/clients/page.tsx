"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/real-app/shell";
import { Panel, Empty } from "@/components/real-app/panel";
import { ModalForm } from "@/components/real-app/modal-form";
const clientSchema = z.object({
  id: z.string(),
  name: z.string(),
  tax_id: z.string(),
  contact: z.string(),
  email: z.string(),
  phone: z.string(),
  version: z.number(),
});
const siteSchema = z.object({
  id: z.string(),
  client_id: z.string().nullable(),
  name: z.string(),
  address: z.string(),
  city: z.string(),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
  version: z.number(),
});
const clientsResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  clients: z.array(clientSchema).optional(),
});
const sitesResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  sites: z.array(siteSchema).optional(),
});
type ClientRow = z.infer<typeof clientSchema>;
type SiteRow = z.infer<typeof siteSchema>;
type ClientForm = { name: string; taxId: string; contact: string; email: string; phone: string };
type SiteForm = { clientId: string; name: string; address: string; city: string; lat: string; lon: string };
const emptyClient: ClientForm = { name: "", taxId: "", contact: "", email: "", phone: "" };
const emptySite: SiteForm = { clientId: "", name: "", address: "", city: "", lat: "", lon: "" };
function ClientFields({
  id,
  form,
  setForm,
}: {
  id: string;
  form: ClientForm;
  setForm: (f: ClientForm) => void;
}) {
  return (
    <>
      <div className="field">
        <label htmlFor={`${id}-name`}>Nombre de la empresa</label>
        <input id={`${id}-name`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
      </div>
      <div className="field">
        <label htmlFor={`${id}-tax`}>NIT / identificación</label>
        <input id={`${id}-tax`} value={form.taxId} onChange={(e) => setForm({ ...form, taxId: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-contact`}>Contacto</label>
        <input id={`${id}-contact`} value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-email`}>Correo de contacto</label>
        <input id={`${id}-email`} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-phone`}>Teléfono</label>
        <input id={`${id}-phone`} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      </div>
    </>
  );
}
function SiteFields({
  id,
  form,
  setForm,
  clients,
}: {
  id: string;
  form: SiteForm;
  setForm: (f: SiteForm) => void;
  clients: ClientRow[];
}) {
  return (
    <>
      <div className="field">
        <label htmlFor={`${id}-client`}>Cliente</label>
        <select id={`${id}-client`} value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
          <option value="">Sin cliente asignado</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${id}-name`}>Nombre de la sede</label>
        <input id={`${id}-name`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
      </div>
      <div className="field">
        <label htmlFor={`${id}-address`}>Dirección</label>
        <input id={`${id}-address`} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-city`}>Ciudad</label>
        <input id={`${id}-city`} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-lat`}>Latitud</label>
        <input id={`${id}-lat`} value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-lon`}>Longitud</label>
        <input id={`${id}-lon`} value={form.lon} onChange={(e) => setForm({ ...form, lon: e.target.value })} />
      </div>
      <p className="form-help span-2">Si dejas latitud y longitud vacías, se buscan a partir de la dirección.</p>
    </>
  );
}
const coord = (v: string) => (v.trim() ? Number(v.replace(",", ".")) : null);
export default function ClientsPage() {
  const router = useRouter();
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [sites, setSites] = useState<SiteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [creatingClient, setCreatingClient] = useState(false);
  const [clientForm, setClientForm] = useState<ClientForm>(emptyClient);
  const [editingClientId, setEditingClientId] = useState("");
  const [editClient, setEditClient] = useState<ClientForm>(emptyClient);
  const [creatingSite, setCreatingSite] = useState(false);
  const [siteForm, setSiteForm] = useState<SiteForm>(emptySite);
  const [editingSiteId, setEditingSiteId] = useState("");
  const [editSite, setEditSite] = useState<SiteForm>(emptySite);
  useEffect(() => {
    void load();
  }, []);
  async function load() {
    setLoading(true);
    try {
      const [rc, rs] = await Promise.all([fetch("/api/clients"), fetch("/api/sites")]);
      if (rc.status === 401 || rs.status === 401) {
        router.replace("/login");
        return;
      }
      const dc = clientsResponse.parse(await rc.json());
      const ds = sitesResponse.parse(await rs.json());
      if (dc.error) setMessage(dc.error);
      else if (ds.error) setMessage(ds.error);
      setClients(dc.clients ?? []);
      setSites(ds.sites ?? []);
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  async function saveClient(e: FormEvent, existing?: ClientRow) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const form = existing ? editClient : clientForm;
    try {
      const r = await fetch(existing ? `/api/clients/${existing.id}` : "/api/clients", {
        method: existing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(existing ? { ...form, version: existing.version } : form),
      });
      const data = clientsResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok && data.clients?.[0]) {
        const saved = data.clients[0];
        setClients((prev) => (existing ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved]));
        if (existing) setEditingClientId("");
        else {
          setClientForm(emptyClient);
          setCreatingClient(false);
        }
      }
    } catch {
      setMessage("No se pudo guardar el cliente.");
    } finally {
      setBusy(false);
    }
  }
  async function archiveClient(id: string) {
    if (!confirm("¿Archivar este cliente? Podrás restaurarlo desde Papelera.")) return;
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/clients/${id}`, { method: "DELETE", headers: { "Content-Type": "application/json" } });
      const data = clientsResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) setClients((prev) => prev.filter((x) => x.id !== id));
    } catch {
      setMessage("No se pudo archivar el cliente.");
    } finally {
      setBusy(false);
    }
  }
  async function saveSite(e: FormEvent, existing?: SiteRow) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const form = existing ? editSite : siteForm;
    const payload = {
      clientId: form.clientId || null,
      name: form.name,
      address: form.address,
      city: form.city,
      lat: coord(form.lat),
      lon: coord(form.lon),
    };
    try {
      const r = await fetch(existing ? `/api/sites/${existing.id}` : "/api/sites", {
        method: existing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(existing ? { ...payload, version: existing.version } : payload),
      });
      const data = sitesResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok && data.sites?.[0]) {
        const saved = data.sites[0];
        setSites((prev) => (existing ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved]));
        if (existing) setEditingSiteId("");
        else {
          setSiteForm(emptySite);
          setCreatingSite(false);
        }
      }
    } catch {
      setMessage("No se pudo guardar la sede.");
    } finally {
      setBusy(false);
    }
  }
  async function archiveSite(id: string) {
    if (!confirm("¿Archivar esta sede? Podrás restaurarla desde Papelera.")) return;
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/sites/${id}`, { method: "DELETE", headers: { "Content-Type": "application/json" } });
      const data = sitesResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) setSites((prev) => prev.filter((x) => x.id !== id));
    } catch {
      setMessage("No se pudo archivar la sede.");
    } finally {
      setBusy(false);
    }
  }
  const editingClient = clients.find((c) => c.id === editingClientId);
  const editingSite = sites.find((s) => s.id === editingSiteId);
  return (
    <AppShell active="Clientes y sedes">
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      {creatingClient && (
        <ModalForm title="Cliente" submitLabel="Guardar cliente" busy={busy} error={message} onClose={() => setCreatingClient(false)} onSubmit={(e) => saveClient(e)}>
          <ClientFields id="c" form={clientForm} setForm={setClientForm} />
        </ModalForm>
      )}
      {editingClient && (
        <ModalForm title="Cliente" submitLabel="Guardar cambios" busy={busy} error={message} onClose={() => setEditingClientId("")} onSubmit={(e) => saveClient(e, editingClient)}>
          <ClientFields id={`ec-${editingClient.id}`} form={editClient} setForm={setEditClient} />
        </ModalForm>
      )}
      {creatingSite && (
        <ModalForm title="Sede" submitLabel="Guardar sede" busy={busy} error={message} onClose={() => setCreatingSite(false)} onSubmit={(e) => saveSite(e)}>
          <SiteFields id="s" form={siteForm} setForm={setSiteForm} clients={clients} />
        </ModalForm>
      )}
      {editingSite && (
        <ModalForm title="Sede" submitLabel="Guardar cambios" busy={busy} error={message} onClose={() => setEditingSiteId("")} onSubmit={(e) => saveSite(e, editingSite)}>
          <SiteFields id={`es-${editingSite.id}`} form={editSite} setForm={setEditSite} clients={clients} />
        </ModalForm>
      )}
      <Panel
        title="Clientes"
        subtitle="Empresas y vínculos de tu operación"
        action={
          <button className="btn primary" onClick={() => {
              setMessage("");
              setCreatingClient(true);
            }}>
            <Plus size={16} />
            Nuevo cliente
          </button>
        }
      >
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : clients.length ? (
          <div className="cards-grid">
            {clients.map((c) => (
              <article className="entity-card" key={c.id}>
                <div className="card-kicker">CLIENTE · {c.tax_id || "Sin identificación"}</div>
                <h3>{c.name}</h3>
                <p>{sites.filter((t) => t.client_id === c.id).length} sedes registradas</p>
                <p className="muted">
                  {c.contact}
                  <br />
                  {c.email} {c.phone}
                </p>
                <div className="row-actions">
                  <button
                    className="btn"
                    onClick={() => {
                      setEditingClientId(c.id);
                      setEditClient({ name: c.name, taxId: c.tax_id, contact: c.contact, email: c.email, phone: c.phone });
                    }}
                  >
                    Editar
                  </button>
                  <button className="btn" disabled={busy} onClick={() => void archiveClient(c.id)}>
                    Archivar
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty>Agrega tu primer cliente con el botón de arriba.</Empty>
        )}
      </Panel>
      <Panel
        title="Sedes"
        subtitle="Las coordenadas representan una ubicación asignada, no GPS en vivo."
        action={
          <button className="btn primary" onClick={() => {
              setMessage("");
              setCreatingSite(true);
            }}>
            <Plus size={16} />
            Nueva sede
          </button>
        }
      >
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : sites.length ? (
          <div className="cards-grid">
            {sites.map((s) => (
              <article className="entity-card" key={s.id}>
                <div className="card-kicker">{clients.find((c) => c.id === s.client_id)?.name ?? "Sin cliente"}</div>
                <h3>{s.name}</h3>
                <p>
                  {s.address}
                  <br />
                  {s.city}
                </p>
                <p className="muted">
                  {s.lat === null || s.lon === null ? "Coordenadas pendientes" : `${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}`}
                </p>
                <div className="row-actions">
                  <button
                    className="btn"
                    onClick={() => {
                      setEditingSiteId(s.id);
                      setEditSite({
                        clientId: s.client_id ?? "",
                        name: s.name,
                        address: s.address,
                        city: s.city,
                        lat: s.lat?.toString() ?? "",
                        lon: s.lon?.toString() ?? "",
                      });
                    }}
                  >
                    Editar sede
                  </button>
                  <button className="btn" disabled={busy} onClick={() => void archiveSite(s.id)}>
                    Archivar
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty>Agrega tu primera sede con el botón de arriba.</Empty>
        )}
      </Panel>
    </AppShell>
  );
}
