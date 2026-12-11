"use client";
import { useState } from "react";
import {
  Upload,
  Download,
  Plus,
  RotateCcw,
  CloudOff,
  Trash2,
} from "lucide-react";
import { type State, stateSchema } from "@/lib/demo/schema";
import { seed } from "@/lib/demo/seed";
import { normalize, dateCO } from "@/lib/demo/engine";
import {
  readImport,
  importColumns,
  mapImport,
  csv,
  download,
} from "@/lib/demo/files";
import {
  useApp,
  Panel,
  Button,
  Empty,
  Badge,
  Field,
  Input,
  Form,
  Permit,
  when,
  val,
  num,
  bool,
} from "./context";
export function Imports() {
  const { s, act, run } = useApp();
  const [parsed, setParsed] = useState<Awaited<
      ReturnType<typeof readImport>
    > | null>(null),
    [mapping, setMapping] = useState<Record<string, number>>({}),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [duplicates, setDuplicates] = useState("skip");
  const preview = parsed ? mapImport(parsed.rows, mapping, s) : [];
  const invalid = preview.filter((r) => r.errors.length);
  const duplicateCount = preview.filter((r) =>
    s.assets.some((a) => normalize(a.code) === normalize(r.data.code)),
  ).length;
  async function upload(file: File) {
    setError("");
    setBusy(true);
    try {
      const data = await readImport(file);
      setParsed(data);
      setMapping(
        Object.fromEntries(
          importColumns.map((c) => [
            c,
            data.headers.findIndex((h) => normalize(h) === normalize(c)),
          ]),
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo leer.");
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (!parsed) return;
    setError("");
    setBusy(true);
    try {
      if (invalid.length)
        throw Error("Corrige las filas con errores antes de confirmar.");
      await act({
        type: "import.apply",
        data: {
          rows: preview.map((r) => r.data),
          hash: parsed.hash,
          duplicates,
        },
      });
      setParsed(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de importación");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Panel
        title="Importar equipos"
        subtitle="1. Plantilla → 2. Archivo → 3. Columnas → 4. Revisión y confirmación"
        action={
          <Button
            onClick={() =>
              download(
                csv([
                  Array.from(importColumns),
                  [
                    "MC-101",
                    "Toyota",
                    "8FG25",
                    "DEMO-IMPORT-101",
                    "GLP",
                    2500,
                    s.sites[0]?.id ?? "",
                    100,
                  ],
                ]),
                "AlbaLift-plantilla.csv",
                "text/csv;charset=utf-8",
              )
            }
          >
            <Download size={16} />
            Plantilla CSV
          </Button>
        }
      >
        <div className="upload-zone">
          <Upload size={32} />
          <h3>Selecciona tu archivo CSV o Excel</h3>
          <p>
            Una hoja, máximo 500 filas y 5 MB. Solo valores; sin fórmulas,
            macros ni vínculos externos.
          </p>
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
          {busy && <p role="status">Procesando archivo…</p>}
        </div>
        {error && (
          <p className="message error" role="alert">
            {error}
          </p>
        )}
        {parsed && (
          <>
            <h3>Relaciona las columnas</h3>
            <div className="form-grid">
              {importColumns.map((c) => (
                <Field key={c} label={c}>
                  <select
                    value={mapping[c] ?? -1}
                    onChange={(e) =>
                      setMapping({ ...mapping, [c]: Number(e.target.value) })
                    }
                  >
                    <option value={-1}>Sin columna</option>
                    {parsed.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
            </div>
            <div className="toolbar">
              <span>
                {preview.length} filas · {invalid.length} con errores ·{" "}
                {duplicateCount} códigos existentes
              </span>
              <Field label="Códigos ya existentes">
                <select
                  value={duplicates}
                  onChange={(e) => setDuplicates(e.target.value)}
                >
                  <option value="skip">Omitir duplicados</option>
                  <option value="reject">
                    Rechazar importación si hay duplicados
                  </option>
                </select>
              </Field>
            </div>
            <div className="table-wrap">
              <table>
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
                  {preview.slice(0, 500).map((r) => (
                    <tr key={r.line}>
                      <td>{r.line}</td>
                      <td>{r.data.code}</td>
                      <td>
                        {r.data.brand} {r.data.model}
                      </td>
                      <td>{r.data.serial}</td>
                      <td>{r.data.reading}</td>
                      <td>
                        {r.errors.length
                          ? r.errors.join(" · ")
                          : s.assets.some(
                                (a) =>
                                  normalize(a.code) === normalize(r.data.code),
                              )
                            ? "Duplicado"
                            : "Lista para crear"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row-actions">
              <Button
                kind="primary"
                disabled={busy || !!invalid.length}
                onClick={() => void confirm()}
              >
                Confirmar importación
              </Button>
              <Button
                onClick={() =>
                  download(
                    csv([
                      ["Fila", "Código", "Error"],
                      ...invalid.map((r) => [
                        r.line,
                        r.data.code,
                        r.errors.join(" · "),
                      ]),
                    ]),
                    "AlbaLift-errores.csv",
                    "text/csv;charset=utf-8",
                  )
                }
              >
                Descargar errores
              </Button>
              <Button onClick={() => setParsed(null)}>Cancelar carga</Button>
            </div>
          </>
        )}
        <details>
          <summary>Identificadores de sedes para la plantilla</summary>
          {s.sites
            .filter((t) => !t.archived)
            .map((t) => (
              <p key={t.id}>
                <code>{t.id}</code> · {t.name}
              </p>
            ))}
          <p>
            Deja sede_id vacío si no hay ubicación confirmada. La lectura
            importada no establece una ejecución de mantenimiento.
          </p>
        </details>
      </Panel>
      <Panel
        title="Importaciones realizadas"
        subtitle="Deshacer archiva solo equipos sin cambios posteriores y conserva su trazabilidad."
      >
        {s.imports
          .slice()
          .reverse()
          .map((i) => (
            <div className="list-row" key={i.id}>
              <Upload size={20} />
              <div className="grow">
                <strong>
                  {i.assetIds.length} equipos · {when(i.at)}
                </strong>
                <small>
                  {i.undone
                    ? "Reversión aplicada; revisa Auditoría para ver conflictos"
                    : "Reversión disponible durante 24 horas"}
                </small>
              </div>
              {!i.undone && (
                <Permit p="archivar">
                  <Button
                    onClick={() => {
                      if (
                        confirmWindow(
                          "¿Archivar los equipos de esta importación que no hayan cambiado?",
                        )
                      )
                        run({ type: "import.undo", data: { id: i.id } });
                    }}
                  >
                    Deshacer
                  </Button>
                </Permit>
              )}
            </div>
          ))}
        {!s.imports.length && <Empty />}
      </Panel>
    </>
  );
}
const confirmWindow = (text: string) => window.confirm(text);
export function UserAdmin() {
  const { s, user, open, run } = useApp();
  return (
    <>
      <p className="message">
        El selector superior permite demostrar los roles. No es un inicio de
        sesión. Todos los datos de esta demo residen en el mismo navegador; no
        uses información confidencial.
      </p>
      <Panel
        title="Personas y permisos"
        subtitle="Propietario, administradores, asesores y soporte de demostración."
        action={
          <Button kind="primary" onClick={() => open({ type: "user" })}>
            <Plus size={16} />
            Invitar usuario demo
          </Button>
        }
      >
        <div className="cards-grid">
          {s.users.map((u) => (
            <article className="entity-card" key={u.id}>
              <div className="order-top">
                <div className="avatar">
                  {u.name
                    .split(" ")
                    .map((x) => x[0])
                    .slice(0, 2)
                    .join("")}
                </div>
                <Badge>
                  {u.invited
                    ? "Invitación pendiente"
                    : u.active
                      ? "Activo"
                      : "Inactivo"}
                </Badge>
              </div>
              <h3>{u.name}</h3>
              <p>{u.email}</p>
              <p>
                <strong>{u.role}</strong> · {u.profile}
              </p>
              <small>
                {u.role === "Soporte"
                  ? "Diagnóstico mínimo con concesión temporal"
                  : u.role === "Asesor"
                    ? u.permissions.join(" · ")
                    : "Permisos operativos completos"}
              </small>
              <div className="row-actions">
                {u.id !== user.id && u.role !== "Propietario" && (
                  <Button onClick={() => open({ type: "user", id: u.id })}>
                    Editar permisos
                  </Button>
                )}
                {u.invited && (
                  <Button
                    onClick={() =>
                      run({ type: "user.accept", data: { id: u.id } })
                    }
                  >
                    Simular aceptación
                  </Button>
                )}
                {user.role === "Propietario" &&
                  u.id !== user.id &&
                  u.active &&
                  !u.invited &&
                  u.role !== "Soporte" && (
                    <Button
                      onClick={() => {
                        if (
                          confirmWindow(
                            "¿Transferir la propiedad de la demo a " +
                              u.name +
                              "? Tu perfil pasará a Administrador.",
                          )
                        )
                          run({ type: "user.transfer", data: { id: u.id } });
                      }}
                    >
                      Transferir propiedad demo
                    </Button>
                  )}
              </div>
            </article>
          ))}
        </div>
      </Panel>
      <Panel
        title="Acceso real y MFA"
        subtitle="Ruta de conexión para la versión con servidor."
      >
        <p>
          La demo se abre sin contraseña para facilitar su presentación. El
          código incluye una base de integración con Supabase Auth para
          invitaciones, recuperación y TOTP, separada de esta demo.
        </p>
        <p>
          La autenticación real, MFA, sesiones por dispositivo y envío de
          invitaciones requieren completar y validar esa integración. El
          documento CLAUDE.md explica los puntos de conexión y pruebas
          pendientes.
        </p>
      </Panel>
    </>
  );
}
export function Audit() {
  const { s } = useApp();
  const [q, setQ] = useState("");
  const rows = s.audit.filter((e) =>
    `${e.author} ${e.action} ${e.detail}`
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <Panel
      title="Registro de auditoría"
      subtitle="Acciones de la demo, autor y fecha. Los eventos se añaden sin edición desde la interfaz."
      action={
        <input
          aria-label="Buscar en auditoría"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar acción o persona…"
        />
      }
    >
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Fecha (Bogotá)</th>
              <th>Autor</th>
              <th>Acción</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 1000).map((e) => (
              <tr key={e.id}>
                <td>{when(e.at)}</td>
                <td>{e.author}</td>
                <td>
                  <code>{e.action}</code>
                </td>
                <td>{e.detail || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <Empty />}
    </Panel>
  );
}
export function Trash() {
  const { s, run } = useApp();
  return (
    <Panel
      title="Registros archivados"
      subtitle="Restaurar recupera el registro y conserva toda su historia."
    >
      {(["assets", "clients", "sites"] as const).flatMap((kind) =>
        s[kind]
          .filter((x) => x.archived)
          .map((x) => (
            <div className="list-row" key={x.id}>
              <Trash2 size={20} />
              <div className="grow">
                <strong>{"code" in x ? x.code : x.name}</strong>
                <small>
                  {kind === "assets"
                    ? "Equipo"
                    : kind === "clients"
                      ? "Cliente"
                      : "Sede"}
                </small>
              </div>
              <Button
                onClick={() =>
                  run({ type: "restore", data: { kind, id: x.id } })
                }
              >
                Restaurar
              </Button>
            </div>
          )),
      )}
      {![...s.assets, ...s.clients, ...s.sites].some((x) => x.archived) && (
        <Empty>No hay registros archivados.</Empty>
      )}
    </Panel>
  );
}
export function OfflineQueue() {
  const { s, user, run, open, online } = useApp();
  const queue = s.queue.filter((q) => q.actor === user.id);
  return (
    <Panel
      title="Borradores de este dispositivo"
      subtitle="Se revalidan al aplicarlos al estado de la demo. No existe sincronización con un servidor en esta entrega."
      action={
        <Button
          kind="primary"
          disabled={!online || !queue.length}
          onClick={() => run({ type: "queue.sync", data: {} })}
        >
          <CloudOff size={16} />
          Aplicar borradores
        </Button>
      }
    >
      {queue.map((q) => (
        <div className="queue-card" key={q.id}>
          <div className="order-top">
            <strong>
              {s.assets.find((a) => a.id === q.assetId)?.code} ·{" "}
              {q.command.type === "reading.add"
                ? "Lectura"
                : q.command.type === "issue.create"
                  ? "Falla"
                  : "Solicitud de estado"}
            </strong>
            <Badge>{q.status}</Badge>
          </div>
          <p>
            {when(q.at)} · versión de equipo {q.baseVersion}
          </p>
          <pre>{JSON.stringify(q.command.data, null, 2)}</pre>
          {q.error && <p className="message error">{q.error}</p>}
          <div className="row-actions">
            <Button onClick={() => open({ type: "detail", id: q.assetId })}>
              Revisar equipo actual
            </Button>
            <Button
              onClick={() => {
                if (confirmWindow("¿Descartar este borrador local?"))
                  run({ type: "queue.discard", data: { id: q.id } });
              }}
            >
              Descartar borrador
            </Button>
          </div>
        </div>
      ))}
      {!queue.length && <Empty>No tienes borradores pendientes.</Empty>}
      <p className="form-help">
        Los conflictos conservan el borrador. Revisa los valores, registra una
        nueva operación y descarta el original cuando esté resuelto.
      </p>
    </Panel>
  );
}
function validateReferences(s: State) {
  const unique = (rows: { id: string }[]) => {
    if (new Set(rows.map((x) => x.id)).size !== rows.length)
      throw Error("El respaldo contiene identificadores duplicados.");
  };
  [
    s.assets,
    s.clients,
    s.sites,
    s.segments,
    s.readings,
    s.orders,
    s.plans,
  ].forEach(unique);
  if (s.users.filter((u) => u.active && u.role === "Propietario").length !== 1)
    throw Error("El respaldo debe contener un propietario activo.");
  for (const a of s.assets) {
    if (!s.segments.some((g) => g.id === a.segmentId && g.assetId === a.id))
      throw Error("Segmento de horómetro inválido.");
    if (a.siteId && !s.sites.some((t) => t.id === a.siteId))
      throw Error("Sede referenciada inexistente.");
  }
  for (const p of [
    ...s.plans,
    ...s.readings,
    ...s.orders,
    ...s.issues,
    ...s.attachments,
  ])
    if (!s.assets.some((a) => a.id === p.assetId))
      throw Error("El respaldo tiene referencias a equipos inexistentes.");
  for (const t of s.sites)
    if (!s.clients.some((c) => c.id === t.clientId))
      throw Error("Cliente referenciado inexistente.");
  for (const f of s.attachments)
    if (!f.data.startsWith(`data:${f.mime};base64,`))
      throw Error("El respaldo contiene un adjunto inválido.");
  return s;
}
export function Configuration() {
  const { s, user, act, run, replace, notify, close, setActor } = useApp();
  const [backup, setBackup] = useState<State | null>(null),
    [error, setError] = useState("");
  const owner = user.role === "Propietario";
  return (
    <>
      <Panel
        title="Preferencias de operación"
        subtitle="Zona horaria: Bogotá · Moneda: COP · Idioma: español Colombia"
      >
        <Form
          stay
          label="Guardar preferencias"
          onSubmit={(d) =>
            act({
              type: "settings.save",
              data: {
                company: val(d, "company"),
                nearHours: num(d, "nearHours"),
                nearDays: num(d, "nearDays"),
                staleDays: num(d, "staleDays"),
                digestTime: val(d, "digestTime"),
                criticalMail: bool(d, "criticalMail"),
                offlineEnabled: bool(d, "offlineEnabled"),
              },
            })
          }
        >
          <Input
            label="Nombre de la operación"
            name="company"
            value={s.settings.company}
            required
          />
          <Input
            label="Avisar a estas horas del límite"
            name="nearHours"
            value={s.settings.nearHours}
            type="number"
            min={0}
          />
          <Input
            label="Avisar a estos días del límite"
            name="nearDays"
            value={s.settings.nearDays}
            type="number"
            min={0}
          />
          <Input
            label="Lectura desactualizada después de (días)"
            name="staleDays"
            value={s.settings.staleDays}
            type="number"
            min={1}
          />
          <Input
            label="Hora del resumen diario (Bogotá, simulación)"
            name="digestTime"
            value={s.settings.digestTime}
            type="time"
          />
          <label className="checkbox">
            <input
              name="criticalMail"
              type="checkbox"
              defaultChecked={s.settings.criticalMail}
            />
            Preparar avisos críticos simulados
          </label>
          <label className="checkbox span-2">
            <input
              name="offlineEnabled"
              type="checkbox"
              defaultChecked={s.settings.offlineEnabled}
            />
            Habilitar borradores locales sin conexión en este dispositivo
          </label>
        </Form>
      </Panel>
      <Panel
        title="Respaldo portable"
        subtitle="Conserva datos y adjuntos de demostración en un archivo JSON. No contiene credenciales."
      >
        <div className="page-actions">
          <Button
            kind="primary"
            onClick={() =>
              download(
                JSON.stringify(
                  {
                    format: "AlbaLift-demo-backup",
                    exportedAt: new Date().toISOString(),
                    state: s,
                  },
                  null,
                  2,
                ),
                `AlbaLift-respaldo-${dateCO()}.json`,
                "application/json",
              )
            }
          >
            <Download size={16} />
            Descargar respaldo completo
          </Button>
          <label className="btn">
            Restaurar desde archivo
            <input
              type="file"
              accept=".json"
              aria-label="Archivo de respaldo"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setError("");
                setBackup(null);
                try {
                  if (file.size > 50 * 1024 * 1024)
                    throw Error("Máximo 50 MB para un respaldo.");
                  const raw: unknown = JSON.parse(await file.text());
                  if (
                    !raw ||
                    typeof raw !== "object" ||
                    !("format" in raw) ||
                    raw.format !== "AlbaLift-demo-backup" ||
                    !("state" in raw)
                  )
                    throw Error("Este no es un respaldo AlbaLift.");
                  setBackup(validateReferences(stateSchema.parse(raw.state)));
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Respaldo inválido.",
                  );
                }
              }}
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="message error">
            {error}
          </p>
        )}
        {backup && (
          <div className="message">
            <h3>Respaldo listo para revisar</h3>
            <p>
              {backup.assets.length} equipos · {backup.orders.length} órdenes ·{" "}
              {backup.attachments.length} archivos · {backup.audit.length}{" "}
              eventos
            </p>
            <p>
              Reemplazará los datos de esta demo en este navegador. Descarga la
              copia actual antes de continuar.
            </p>
            <Button
              onClick={() => {
                if (
                  confirmWindow(
                    "¿Reemplazar los datos locales por este respaldo?",
                  )
                )
                  void replace(backup)
                    .then(() => {
                      setActor(
                        backup.users.find((u) => u.role === "Propietario")!.id,
                      );
                      setBackup(null);
                    })
                    .catch((e) => setError(e.message));
              }}
            >
              Confirmar restauración
            </Button>
            <Button onClick={() => setBackup(null)}>Cancelar</Button>
          </div>
        )}
        <p className="form-help">
          Cambiar de dirección web o de navegador crea un almacén independiente.
          Restaura el JSON allí si quieres conservar tu presentación. El
          navegador puede borrar datos locales; descarga copias antes de una
          presentación importante.
        </p>
      </Panel>
      {owner && (
        <Panel
          title="Soporte temporal de demostración"
          subtitle="El perfil Soporte solo muestra un diagnóstico mínimo."
        >
          <p>
            {s.settings.supportUntil &&
            Date.parse(s.settings.supportUntil) > Date.now()
              ? `Concesión vigente hasta ${when(s.settings.supportUntil)}`
              : "Sin concesión vigente"}
          </p>
          <div className="row-actions">
            <Button
              onClick={() =>
                run({
                  type: "settings.save",
                  data: {
                    supportUntil: new Date(Date.now() + 3600000).toISOString(),
                  },
                })
              }
            >
              Habilitar soporte por 1 hora
            </Button>
            <Button
              onClick={() =>
                run({ type: "settings.save", data: { supportUntil: "" } })
              }
            >
              Revocar soporte
            </Button>
          </div>
        </Panel>
      )}
      <Panel
        title="Estado y reinicio de la demo"
        subtitle="Herramientas para preparar una nueva presentación."
      >
        <dl className="facts">
          <div>
            <dt>Último procesamiento de resumen</dt>
            <dd>
              {s.settings.lastRun ? when(s.settings.lastRun) : "No ejecutado"}
            </dd>
          </div>
          <div>
            <dt>Cola local</dt>
            <dd>{s.queue.length} borradores</dd>
          </div>
          <div>
            <dt>Revisión de datos</dt>
            <dd>{s.revision}</dd>
          </div>
          <div>
            <dt>Versión del esquema</dt>
            <dd>{s.schema}</dd>
          </div>
        </dl>
        <div className="row-actions">
          <Button
            onClick={() => {
              void navigator.storage
                ?.persist?.()
                .then((ok) =>
                  notify(
                    ok
                      ? "El navegador autorizó almacenamiento persistente."
                      : "El navegador no autorizó persistencia; conserva un respaldo.",
                  ),
                );
            }}
          >
            Solicitar almacenamiento persistente
          </Button>
          {owner && (
            <Button
              kind="danger-btn"
              onClick={() => {
                if (
                  confirmWindow(
                    "¿Restablecer todos los datos locales de demostración? Se eliminarán tus cambios y borradores. Descarga un respaldo antes.",
                  )
                ) {
                  void replace(seed())
                    .then(() => {
                      setActor("owner");
                      close();
                    })
                    .catch((e) => notify(e.message));
                }
              }}
            >
              <RotateCcw size={16} />
              Restablecer datos de ejemplo
            </Button>
          )}
        </div>
      </Panel>
    </>
  );
}
