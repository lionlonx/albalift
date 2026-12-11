"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Download, Upload } from "lucide-react";
import { AppShell } from "@/components/real-app/shell";
import { Panel, Empty } from "@/components/real-app/panel";
import { download, readImport } from "@/lib/real-app/files";
const columns = ["codigo", "marca", "modelo", "serie", "energia", "capacidad_kg", "sede_id", "horometro"] as const;
type Column = (typeof columns)[number];
const fleetResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  equipment: z.array(z.object({ id: z.string(), code: z.string() })).optional(),
});
const sitesResponse = z.object({
  sites: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
});
const batchSchema = z.object({
  id: z.string(),
  forklift_ids: z.array(z.string()),
  created_by: z.string(),
  created_at: z.string(),
  undone_at: z.string().nullable(),
});
const importsResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  imports: z.array(batchSchema).optional(),
});
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
function csvCell(v: string | number) {
  const s = String(v);
  return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
}
function toCsv(rows: (string | number)[][]) {
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\n");
}
type Parsed = { headers: string[]; rows: string[][] };
type Result = { code: string; ok: boolean; note: string };
export default function ImportPage() {
  const router = useRouter();
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [mapping, setMapping] = useState<Record<string, number>>({});
  const [existing, setExisting] = useState<string[]>([]);
  const [sites, setSites] = useState<{ id: string; name: string }[]>([]);
  const [batches, setBatches] = useState<z.infer<typeof batchSchema>[]>([]);
  const [duplicates, setDuplicates] = useState<"skip" | "reject">("skip");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  useEffect(() => {
    void refresh();
  }, []);
  async function refresh() {
    try {
      const [rf, rs, rb] = await Promise.all([fetch("/api/fleet"), fetch("/api/sites"), fetch("/api/imports")]);
      if (rf.status === 401) {
        router.replace("/login");
        return;
      }
      const f = fleetResponse.parse(await rf.json());
      const s = sitesResponse.parse(await rs.json());
      const b = importsResponse.parse(await rb.json());
      setExisting((f.equipment ?? []).map((e) => norm(e.code)));
      setSites(s.sites ?? []);
      setBatches(b.imports ?? []);
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    }
  }
  async function upload(file: File) {
    setMessage("");
    setResults([]);
    setBusy(true);
    try {
      const data = await readImport(file);
      setParsed(data);
      setMapping(Object.fromEntries(columns.map((c) => [c, data.headers.findIndex((h) => norm(h) === c)])));
    } catch (e) {
      setParsed(null);
      setMessage(e instanceof Error ? e.message : "No se pudo leer el archivo.");
    } finally {
      setBusy(false);
    }
  }
  const preview = (parsed?.rows ?? []).map((r, i) => {
    const get = (k: Column) => (mapping[k] >= 0 ? (r[mapping[k]]?.trim() ?? "") : "");
    const data = {
      code: get("codigo"),
      brand: get("marca"),
      model: get("modelo"),
      serial: get("serie"),
      energy: get("energia") || "Otro",
      capacity: get("capacidad_kg") ? Number(get("capacidad_kg").replace(",", ".")) : null,
      siteId: get("sede_id"),
      reading: get("horometro") ? Number(get("horometro").replace(",", ".")) : 0,
    };
    const errors: string[] = [];
    if (!data.code || !data.brand || !data.model) errors.push("Código, marca y modelo obligatorios");
    if (data.capacity !== null && (!Number.isFinite(data.capacity) || data.capacity < 0)) errors.push("Capacidad no válida");
    if (!Number.isFinite(data.reading) || data.reading < 0) errors.push("Horómetro no válido");
    if (!["GLP", "Diésel", "Eléctrico", "Otro"].includes(data.energy)) errors.push("Energía no válida");
    if (data.siteId && !sites.some((s) => s.id === data.siteId)) errors.push("sede_id no coincide");
    return { line: i + 2, data, errors, duplicate: existing.includes(norm(data.code)) };
  });
  const invalid = preview.filter((r) => r.errors.length);
  const duplicateCount = preview.filter((r) => r.duplicate).length;
  async function confirmImport() {
    if (invalid.length) return;
    if (duplicates === "reject" && duplicateCount) {
      setMessage("Hay códigos ya existentes; importación rechazada.");
      return;
    }
    setBusy(true);
    setMessage("");
    const outcomes: Result[] = [];
    const createdIds: string[] = [];
    for (const r of preview) {
      if (r.duplicate) {
        outcomes.push({ code: r.data.code, ok: false, note: "Omitido: el código ya existe." });
        continue;
      }
      try {
        const res = await fetch("/api/fleet", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: r.data.code,
            brand: r.data.brand,
            model: r.data.model,
            serial: r.data.serial,
            energy: r.data.energy,
            capacity: r.data.capacity,
            siteId: r.data.siteId || null,
          }),
        });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const body = fleetResponse.parse(await res.json());
        const created = body.equipment?.[0];
        if (res.ok && created) {
          createdIds.push(created.id);
          if (r.data.reading > 0)
            await fetch(`/api/fleet/${created.id}/readings`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ value: r.data.reading, observedAt: null }),
            });
        }
        outcomes.push({ code: r.data.code, ok: res.ok, note: body.error ?? "Creado" });
      } catch {
        outcomes.push({ code: r.data.code, ok: false, note: "Error de red." });
      }
    }
    if (createdIds.length)
      await fetch("/api/imports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forkliftIds: createdIds }),
      });
    setResults(outcomes);
    setParsed(null);
    setBusy(false);
    await refresh();
  }
  async function undo(id: string) {
    if (!confirm("¿Archivar los equipos de esta importación que no hayan cambiado?")) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/imports/${id}`, { method: "POST", headers: { "Content-Type": "application/json" } });
      const data = importsResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      await refresh();
    } catch {
      setMessage("No se pudo deshacer la importación.");
    } finally {
      setBusy(false);
    }
  }
  function template() {
    download(
      toCsv([[...columns], ["MC-101", "Toyota", "8FG25", "SERIE-101", "GLP", 2500, sites[0]?.id ?? "", 100]]),
      "AlbaLift-plantilla.csv",
      "text/csv;charset=utf-8",
    );
  }
  return (
    <AppShell active="Importar datos">
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      <Panel
        title="Importar equipos"
        subtitle="1. Plantilla → 2. Archivo → 3. Columnas → 4. Revisión y confirmación"
        action={
          <button className="btn" onClick={template}>
            <Download size={16} />
            Plantilla CSV
          </button>
        }
      >
        <div className="upload-zone">
          <Upload size={32} />
          <h3>Selecciona tu archivo CSV o Excel</h3>
          <p>Una hoja, máximo 500 filas y 5 MB. Solo valores; sin fórmulas, macros ni vínculos externos.</p>
          <label className="btn primary">
            Elegir archivo
            <input
              aria-label="Archivo para importar"
              type="file"
              accept=".csv,.xlsx"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
              }}
            />
          </label>
          {busy && <p role="status">Procesando…</p>}
        </div>
        {parsed && (
          <>
            <h3>Relaciona las columnas</h3>
            <div className="form-grid">
              {columns.map((c) => (
                <div className="field" key={c}>
                  <label htmlFor={`map-${c}`}>{c}</label>
                  <select
                    id={`map-${c}`}
                    value={mapping[c] ?? -1}
                    onChange={(e) => setMapping({ ...mapping, [c]: Number(e.target.value) })}
                  >
                    <option value={-1}>Sin columna</option>
                    {parsed.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <div className="toolbar">
              <span>
                {preview.length} filas · {invalid.length} con errores · {duplicateCount} códigos existentes
              </span>
              <div className="field">
                <label htmlFor="dup">Códigos ya existentes</label>
                <select id="dup" value={duplicates} onChange={(e) => setDuplicates(e.target.value as "skip" | "reject")}>
                  <option value="skip">Omitir duplicados</option>
                  <option value="reject">Rechazar importación si hay duplicados</option>
                </select>
              </div>
            </div>
            <div className="table-wrap">
              <table className="stack-table">
                <thead>
                  <tr>
                    <th>Fila</th>
                    <th>Código</th>
                    <th>Marca / modelo</th>
                    <th>Serie</th>
                    <th>Horas</th>
                    <th>Validación</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((r) => (
                    <tr key={r.line}>
                      <td>{r.line}</td>
                      <td>{r.data.code}</td>
                      <td>
                        {r.data.brand} {r.data.model}
                      </td>
                      <td>{r.data.serial}</td>
                      <td>{r.data.reading}</td>
                      <td>{r.errors.length ? r.errors.join(" · ") : r.duplicate ? "Duplicado" : "Lista para crear"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row-actions">
              <button className="btn primary" disabled={busy || !!invalid.length} onClick={() => void confirmImport()}>
                Confirmar importación
              </button>
              <button
                className="btn"
                disabled={!invalid.length}
                onClick={() =>
                  download(
                    toCsv([["Fila", "Código", "Error"], ...invalid.map((r) => [r.line, r.data.code, r.errors.join(" · ")])]),
                    "AlbaLift-errores.csv",
                    "text/csv;charset=utf-8",
                  )
                }
              >
                Descargar errores
              </button>
              <button className="btn" onClick={() => setParsed(null)}>
                Cancelar carga
              </button>
            </div>
          </>
        )}
        {results.length > 0 && (
          <>
            <h3>Resultado de la importación</h3>
            {results.map((r, idx) => (
              <div className="list-row" key={idx}>
                <div className="grow">
                  <strong>{r.code}</strong>
                  <small>{r.note}</small>
                </div>
                <span className={"tag " + (r.ok ? "success" : "danger")}>{r.ok ? "Creado" : "No creado"}</span>
              </div>
            ))}
          </>
        )}
        <details>
          <summary>Identificadores de sedes para la plantilla</summary>
          {sites.map((t) => (
            <p key={t.id}>
              <code>{t.id}</code> · {t.name}
            </p>
          ))}
          <p>
            Deja sede_id vacío si no hay ubicación confirmada. La lectura importada no establece una ejecución de
            mantenimiento.
          </p>
        </details>
      </Panel>
      <Panel
        title="Importaciones realizadas"
        subtitle="Deshacer archiva solo equipos sin cambios posteriores y conserva su trazabilidad."
      >
        {batches.map((b) => (
          <div className="list-row" key={b.id}>
            <Upload size={20} />
            <div className="grow">
              <strong>
                {b.forklift_ids.length} equipos ·{" "}
                {new Date(b.created_at).toLocaleString("es-CO", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </strong>
              <small>
                {b.undone_at
                  ? "Reversión aplicada; revisa Auditoría para ver conflictos"
                  : "Reversión disponible durante 24 horas"}
              </small>
            </div>
            {!b.undone_at && (
              <button className="btn" disabled={busy} onClick={() => void undo(b.id)}>
                Deshacer
              </button>
            )}
          </div>
        ))}
        {!batches.length && <Empty />}
      </Panel>
    </AppShell>
  );
}
