"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Trash2 } from "lucide-react";
import { AppShell } from "@/components/real-app/shell";
import { Empty } from "@/components/real-app/panel";
const itemSchema = z.object({
  id: z.string(),
  kind: z.enum(["equipment", "clients", "sites"]),
  label: z.string(),
  archived_at: z.string(),
});
const response = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  items: z.array(itemSchema).optional(),
});
type Item = z.infer<typeof itemSchema>;
const kindLabel = { equipment: "Equipo", clients: "Cliente", sites: "Sede" } as const;
export default function TrashPage() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    void load();
  }, []);
  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/trash");
      if (r.status === 401) {
        router.replace("/login");
        return;
      }
      const data = response.parse(await r.json());
      if (data.error) setMessage(data.error);
      setItems(data.items ?? []);
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  async function restore(i: Item) {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/trash/${i.id}?kind=${i.kind}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = response.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) setItems((prev) => prev.filter((x) => x.id !== i.id));
    } catch {
      setMessage("No se pudo restaurar el registro.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AppShell active="Papelera">
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      <div className="panel">
        <div className="panel-head">
          <div>
            <h2>Registros archivados</h2>
            <p>Equipos, clientes y sedes. Una sede exige su cliente activo; un equipo, su sede activa.</p>
          </div>
        </div>
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : items.length ? (
          items.map((i) => (
            <div className="list-row" key={i.kind + i.id}>
              <Trash2 size={20} />
              <div className="grow">
                <strong>{i.label}</strong>
                <small>
                  {kindLabel[i.kind]} · archivado {new Date(i.archived_at).toLocaleString("es-CO")}
                </small>
              </div>
              <button className="btn" disabled={busy} onClick={() => void restore(i)}>
                Restaurar
              </button>
            </div>
          ))
        ) : (
          <Empty>No hay registros archivados.</Empty>
        )}
      </div>
    </AppShell>
  );
}
