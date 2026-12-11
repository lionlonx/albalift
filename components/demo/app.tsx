"use client";
import { useState, useEffect, useRef, type ComponentType } from "react";
import {
  LayoutDashboard,
  Forklift,
  Building2,
  MapPinned,
  Wrench,
  ClipboardList,
  ShieldCheck,
  ListTodo,
  Bell,
  ChartNoAxesCombined,
  Upload,
  Users,
  History,
  Trash2,
  Settings,
  CloudOff,
  Menu,
  ArrowUpRight,
  ChevronRight,
  Wifi,
  Download,
} from "lucide-react";
import { type State, type Command, type User } from "@/lib/demo/schema";
import { loadState, transact, replaceState, listen } from "@/lib/demo/storage";
import { can, alerts } from "@/lib/demo/engine";
import { Context, type View, type Modal, Button } from "./context";
import {
  Home,
  Fleet,
  Clients,
  Locations,
  Plans,
  Orders,
  Issues,
  Pending,
  Notifications,
  Reports,
} from "./views";
import {
  Imports,
  UserAdmin,
  Audit,
  Trash,
  Configuration,
  OfflineQueue,
} from "./admin";
import { ModalContent, modalTitle } from "./forms";
import { Dialog } from "../ui/dialog";
const navigation: [View, ComponentType<{ size?: number }>][] = [
  ["Inicio", LayoutDashboard],
  ["Equipos", Forklift],
  ["Clientes y sedes", Building2],
  ["Mapa y traslados", MapPinned],
  ["Mantenimiento", Wrench],
  ["Órdenes de trabajo", ClipboardList],
  ["Inspecciones y fallas", ShieldCheck],
  ["Pendientes", ListTodo],
  ["Alertas y correo", Bell],
  ["Reportes", ChartNoAxesCombined],
  ["Importar datos", Upload],
  ["Usuarios", Users],
  ["Auditoría", History],
  ["Papelera", Trash2],
  ["Cola sin conexión", CloudOff],
  ["Configuración", Settings],
];
type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export default function DemoApp() {
  const [s, setS] = useState<State | null>(null),
    [error, setError] = useState(""),
    [actor, setActor] = useState("owner"),
    [view, setView] = useState<View>("Inicio"),
    [filter, setFilter] = useState("Todos"),
    [modal, setModal] = useState<Modal | null>(null),
    [toast, setToast] = useState(""),
    [mobile, setMobile] = useState(false),
    [online, setOnline] = useState(true),
    [simulate, setSimulate] = useState(false),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState(""),
    [install, setInstall] = useState<InstallPrompt | null>(null);
  const locked = useRef(false);
  const connected = online && !simulate;
  useEffect(() => {
    loadState()
      .then(setS)
      .catch((e) => setError(String(e)));
    const stop = listen(() =>
      loadState()
        .then(setS)
        .catch((e) => setError(String(e))),
    );
    const change = () => setOnline(navigator.onLine);
    change();
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    const showInstall = (event: Event) => {
      event.preventDefault();
      setInstall(event as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", showInstall);
    return () => {
      stop();
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
      window.removeEventListener("beforeinstallprompt", showInstall);
    };
  }, []);
  useEffect(() => {
    const read = () => {
      const id = decodeURIComponent(location.hash.replace(/^#equipo\//, ""));
      if (location.hash.startsWith("#equipo/"))
        setModal({ type: "detail", id });
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 6500);
    return () => clearTimeout(t);
  }, [toast]);
  if (error)
    return (
      <div className="boot">
        <h1>AlbaLift</h1>
        <p>No pudimos abrir los datos de este navegador.</p>
        <p>{error}</p>
        <p>
          Prueba una ventana normal con almacenamiento habilitado. Los datos
          existentes no se han eliminado.
        </p>
        <Button onClick={() => location.reload()}>Volver a intentar</Button>
      </div>
    );
  if (!s)
    return (
      <div className="boot">
        <div className="brand-symbol">A↗</div>
        <h1>Preparando tu operación…</h1>
        <p>AlbaLift · Gestión de Montacargas</p>
      </div>
    );
  const user = s.users.find((u) => u.id === actor) ?? s.users[0];
  const active = user.active && !user.invited;
  const go = (v: View, f = "Todos") => {
    setView(v);
    setFilter(f);
    setSearch("");
    setMobile(false);
  };
  const close = () => {
    setModal(null);
    if (location.hash.startsWith("#equipo/"))
      history.replaceState(null, "", location.pathname + location.search);
  };
  const open = (m: Modal) => {
    setModal(m);
  };
  async function act(command: Command) {
    if (!s || locked.current)
      throw Error("Espera a que termine la operación actual.");
    let c = command;
    if (!connected) {
      if (
        ["reading.add", "issue.create", "asset.condition"].includes(
          command.type,
        )
      )
        c = { type: "queue.add", data: { command } };
      else if (!["queue.discard", "queue.add"].includes(command.type))
        throw Error(
          "Esta acción requiere conexión. Puedes guardar lecturas, fallas y solicitudes de estado en la cola.",
        );
    }
    locked.current = true;
    setBusy(true);
    try {
      const next = await transact(s.revision, c, user.id);
      setS(next);
      setToast(
        c.type === "queue.add"
          ? "Borrador en este dispositivo. Pendiente de aplicar a la demo."
          : next.audit[0]?.detail || "Cambio guardado en este navegador.",
      );
    } catch (e) {
      await loadState().then(setS);
      throw e;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  const run = (c: Command) => {
    void act(c).catch((e) =>
      setToast(e instanceof Error ? e.message : "No se pudo completar."),
    );
  };
  async function replace(next: State) {
    if (!s) return;
    setS(await replaceState(s.revision, next));
    setToast("Datos de la demo actualizados en este navegador.");
  }
  const ctx = {
    s,
    user,
    online: connected,
    busy,
    act,
    run,
    open,
    close,
    go,
    notify: setToast,
    replace,
    setActor: (id: string) => {
      setActor(id);
      setModal(null);
      go("Inicio");
    },
    can: (p: Parameters<typeof can>[1]) => can(user, p),
  };
  const admin = ["Propietario", "Administrador"].includes(user.role);
  const support = user.role === "Soporte";
  const restricted: View[] = ["Usuarios", "Auditoría", "Configuración"];
  const visible = navigation.filter(([v]) =>
    support
      ? ["Inicio", "Configuración"].includes(v)
      : (can(user, "equipos") || v === "Inicio") &&
        (!restricted.includes(v) || admin) &&
        (!["Reportes", "Importar datos", "Papelera"].includes(v) ||
          can(
            user,
            v === "Reportes"
              ? "exportar"
              : v === "Papelera"
                ? "archivar"
                : "editar",
          )),
  );
  let body;
  if (!active)
    body = (
      <div className="panel">
        <h2>Perfil inactivo o invitación pendiente</h2>
        <p>Selecciona otro perfil para continuar la demostración.</p>
      </div>
    );
  else if (support) body = <Support s={s} user={user} />;
  else if (!can(user, "equipos"))
    body = (
      <div className="panel">
        <h2>Sin permiso de consulta</h2>
        <p>
          Este perfil de demostración no tiene habilitada la consulta de
          equipos.
        </p>
      </div>
    );
  else if (
    !connected &&
    [
      "Usuarios",
      "Reportes",
      "Importar datos",
      "Mapa y traslados",
      "Configuración",
      "Papelera",
    ].includes(view)
  )
    body = (
      <div className="panel">
        <h2>Este módulo requiere conexión</h2>
        <p>
          Las lecturas, los reportes de fallas y las solicitudes de estado
          pueden guardarse en la cola.
        </p>
        <Button onClick={() => go("Cola sin conexión")}>Ver borradores</Button>
      </div>
    );
  else
    switch (view) {
      case "Inicio":
        body = <Home />;
        break;
      case "Equipos":
        body = (
          <Fleet
            filter={filter}
            setFilter={setFilter}
            query={search}
            setQuery={setSearch}
          />
        );
        break;
      case "Clientes y sedes":
        body = <Clients />;
        break;
      case "Mapa y traslados":
        body = <Locations />;
        break;
      case "Mantenimiento":
        body = <Plans />;
        break;
      case "Órdenes de trabajo":
        body = <Orders />;
        break;
      case "Inspecciones y fallas":
        body = <Issues />;
        break;
      case "Pendientes":
        body = <Pending />;
        break;
      case "Alertas y correo":
        body = <Notifications />;
        break;
      case "Reportes":
        body = <Reports />;
        break;
      case "Importar datos":
        body = <Imports />;
        break;
      case "Usuarios":
        body = <UserAdmin />;
        break;
      case "Auditoría":
        body = <Audit />;
        break;
      case "Papelera":
        body = <Trash />;
        break;
      case "Configuración":
        body = <Configuration />;
        break;
      case "Cola sin conexión":
        body = <OfflineQueue />;
        break;
    }
  return (
    <Context.Provider value={ctx}>
      <a className="skip-link" href="#main">
        Saltar al contenido
      </a>
      <div className="app-shell">
        <aside className={"sidebar " + (mobile ? "open" : "")}>
          <a
            className="brand"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              go("Inicio");
            }}
          >
            <span className="brand-symbol">
              A<ArrowUpRight size={20} />
            </span>
            <span>
              Alba<b>Lift</b>
              <small>GESTIÓN DE MONTACARGAS</small>
            </span>
          </a>
          <div className="workspace-label">
            <span className="org-dot" />
            {s.settings.company}
            <small>Espacio de demostración</small>
          </div>
          <nav aria-label="Navegación principal">
            {visible.map(([name, Icon]) => (
              <button
                key={name}
                aria-label={name}
                className={view === name ? "active" : ""}
                aria-current={view === name ? "page" : undefined}
                onClick={() => go(name)}
              >
                <Icon size={18} />
                <span>{name}</span>
                {name === "Alertas y correo" && (
                  <small>{alerts(s).length}</small>
                )}
                {name === "Cola sin conexión" && s.queue.length > 0 && (
                  <small>{s.queue.length}</small>
                )}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="avatar">
              {user.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")}
            </div>
            <div>
              <strong>{user.name}</strong>
              <small>{user.role} · demo</small>
            </div>
          </div>
        </aside>
        {mobile && (
          <button
            className="mobile-scrim"
            aria-label="Cerrar menú"
            onClick={() => setMobile(false)}
          />
        )}
        <div className="main-shell">
          <header className="topbar">
            <div className="breadcrumbs">
              <button
                className="icon-button mobile-menu"
                aria-label="Abrir menú"
                onClick={() => setMobile(!mobile)}
              >
                <Menu />
              </button>
              <span>Mi operación</span>
              <ChevronRight size={15} />
              <strong>{view}</strong>
            </div>
            <div className="top-actions">
              {install && (
                <Button
                  onClick={() => {
                    void install.prompt().then(() => setInstall(null));
                  }}
                >
                  <Download size={16} />
                  Instalar
                </Button>
              )}
              <button
                className={"connection " + (!connected ? "offline" : "")}
                onClick={() => setSimulate(!simulate)}
                title="Cambiar conectividad simulada"
              >
                {connected ? <Wifi size={15} /> : <CloudOff size={15} />}
                <span>{connected ? "Conectado" : "Sin conexión"}</span>
              </button>
              <label className="profile-selector">
                <span className="sr-only">Perfil de demostración</span>
                <select
                  aria-label="Perfil de demostración"
                  value={actor}
                  onChange={(e) => ctx.setActor(e.target.value)}
                >
                  {s.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} · {u.role}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </header>
          <div className="demo-bar">
            <span>
              <b>DEMO INTERACTIVA</b> · Datos de ejemplo · Cambios guardados en
              este navegador
            </span>
            <button onClick={() => open({ type: "guide" })}>
              Guion para mostrarla <ArrowUpRight size={14} />
            </button>
          </div>
          {!connected && (
            <div className="offline-banner">
              Modo sin conexión: las nuevas lecturas y fallas quedarán como
              borradores. Las incidencias críticas deben comunicarse por el
              canal operativo.
            </div>
          )}
          <main id="main" tabIndex={-1}>
            <div className="page-heading">
              <div>
                <p className="eyebrow">
                  ALBALIFT /{" "}
                  {view === "Inicio"
                    ? "CENTRO DE OPERACIONES"
                    : view.toUpperCase()}
                </p>
                <h1>{view === "Inicio" ? "Tu flota, bajo control." : view}</h1>
                <p>
                  {view === "Inicio"
                    ? "Una vista clara de lo que necesita atención y de lo que ya está en marcha."
                    : descriptions[view]}
                </p>
              </div>
              <span className="date-chip">
                {new Date().toLocaleDateString("es-CO", {
                  weekday: "short",
                  day: "numeric",
                  month: "long",
                })}
              </span>
            </div>
            {body}
          </main>
          <footer>
            Programa realizado por AlbaVision · 3142832950
            <span>
              AlbaLift Demo 1.0 · {busy ? "Guardando…" : "Almacenamiento local"}
            </span>
          </footer>
        </div>
      </div>
      {toast && (
        <div className="toast" role="status">
          {toast}
          <button aria-label="Cerrar aviso" onClick={() => setToast("")}>
            ×
          </button>
        </div>
      )}
      <Dialog
        open={!!modal}
        onOpenChange={(v) => {
          if (!v) close();
        }}
        title={modal ? modalTitle(modal, s) : ""}
        description={
          modal?.type === "detail"
            ? "Información operativa, acciones e historial del equipo."
            : "Entorno de demostración · los cambios se guardan en este navegador."
        }
        wide
      >
        {modal && <ModalContent key={modal.type + modal.id} modal={modal} />}
      </Dialog>
    </Context.Provider>
  );
}
const descriptions: Partial<Record<View, string>> = {
  Equipos:
    "Encuentra cada equipo, revisa su condición y registra lo que ocurre en campo.",
  "Clientes y sedes":
    "Organiza las empresas y los lugares donde trabaja tu flota.",
  "Mapa y traslados":
    "Últimas ubicaciones confirmadas. Los equipos en tránsito se muestran por separado.",
  Mantenimiento:
    "Planes versionados y vencimientos por tarea, horas y calendario.",
  "Órdenes de trabajo": "Programa, ejecuta y documenta cada intervención.",
  "Inspecciones y fallas":
    "Revisa los equipos y gestiona hallazgos hasta su resolución.",
  Pendientes:
    "Responsables, fechas y seguimiento de lo que falta por resolver.",
  "Alertas y correo": "Avisos operativos y bandeja de correo simulado.",
  Reportes: "Resultados de la operación y archivos para compartir.",
  "Importar datos":
    "Carga equipos desde CSV o Excel y revisa los datos antes de confirmar.",
  Usuarios: "Perfiles y permisos simulados para recorrer los distintos roles.",
  Auditoría: "Una trazabilidad legible de las acciones realizadas en la demo.",
  Papelera: "Registros archivados, con su historia conservada.",
  Configuración: "Preferencias, respaldo y herramientas de demostración.",
  "Cola sin conexión":
    "Borradores locales pendientes de aplicar al estado de la demo.",
};
function Support({ s, user }: { s: State; user: User }) {
  const granted =
    s.settings.supportUntil && Date.parse(s.settings.supportUntil) > Date.now();
  return (
    <div className="panel">
      <h2>Diagnóstico de soporte</h2>
      <p>Perfil: {user.name}. Solo información técnica de demostración.</p>
      {granted ? (
        <dl className="facts">
          <div>
            <dt>Esquema local</dt>
            <dd>v{s.schema}</dd>
          </div>
          <div>
            <dt>Revisión</dt>
            <dd>{s.revision}</dd>
          </div>
          <div>
            <dt>Concesión hasta</dt>
            <dd>{new Date(s.settings.supportUntil).toLocaleString("es-CO")}</dd>
          </div>
        </dl>
      ) : (
        <p>
          Sin concesión de soporte vigente. El propietario puede habilitarla en
          Configuración.
        </p>
      )}
      <p className="muted">
        La selección de perfiles es una simulación de interfaz. La demo no
        implementa una frontera de seguridad entre personas.
      </p>
    </div>
  );
}
