"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { cachedJson } from "@/lib/real-app/cache";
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
  Menu,
  ArrowUpRight,
  ChevronRight,
  Wifi,
} from "lucide-react";
// href === null: módulo aún no construido contra Supabase (se muestra "Pronto").
export const modules = [
  { name: "Inicio", Icon: LayoutDashboard, href: "/home" },
  { name: "Equipos", Icon: Forklift, href: "/fleet" },
  { name: "Clientes y sedes", Icon: Building2, href: "/clients" },
  { name: "Mapa y traslados", Icon: MapPinned, href: "/map" },
  { name: "Mantenimiento", Icon: Wrench, href: "/maintenance" },
  { name: "Órdenes de trabajo", Icon: ClipboardList, href: "/orders" },
  { name: "Inspecciones y fallas", Icon: ShieldCheck, href: "/issues" },
  { name: "Pendientes", Icon: ListTodo, href: "/pending" },
  { name: "Alertas y correo", Icon: Bell, href: "/alerts" },
  { name: "Reportes", Icon: ChartNoAxesCombined, href: "/reports" },
  { name: "Importar datos", Icon: Upload, href: "/import" },
  { name: "Usuarios", Icon: Users, href: "/users" },
  { name: "Auditoría", Icon: History, href: "/audit" },
  { name: "Papelera", Icon: Trash2, href: "/trash" },
] as const;
// Los 4 destinos más usados van en la barra inferior de móvil; el resto se
// alcanza con "Más", que abre el mismo menú completo del sidebar.
const tabBarItems = [
  { name: "Inicio", label: "Inicio", Icon: LayoutDashboard, href: "/home" },
  { name: "Equipos", label: "Equipos", Icon: Forklift, href: "/fleet" },
  { name: "Mapa y traslados", label: "Mapa", Icon: MapPinned, href: "/map" },
  { name: "Alertas y correo", label: "Alertas", Icon: Bell, href: "/alerts" },
] as const;
const descriptions: Record<string, string> = {
  Inicio: "Una vista clara de lo que necesita atención y de lo que ya está en marcha.",
  Equipos: "Encuentra cada equipo, revisa su condición y registra lo que ocurre en campo.",
  "Clientes y sedes": "Organiza las empresas y los lugares donde trabaja tu flota.",
  "Mapa y traslados": "Últimas ubicaciones confirmadas. Los equipos en tránsito se muestran por separado.",
  Mantenimiento: "Planes versionados y vencimientos por tarea, horas y calendario.",
  "Órdenes de trabajo": "Programa, ejecuta y documenta cada intervención.",
  "Inspecciones y fallas": "Revisa los equipos y gestiona hallazgos hasta su resolución.",
  Pendientes: "Responsables, fechas y seguimiento de lo que falta por resolver.",
  "Alertas y correo": "Avisos operativos y resumen por correo.",
  Reportes: "Resultados de la operación y archivos para compartir.",
  "Importar datos": "Carga equipos desde CSV o Excel y revisa los datos antes de confirmar.",
  Usuarios: "Personas y permisos de tu organización.",
  Auditoría: "Una trazabilidad legible de las acciones realizadas.",
  Papelera: "Registros archivados, con su historia conservada.",
};
const roleLabel: Record<string, string> = {
  owner: "Propietario",
  admin: "Administrador",
  advisor: "Asesor",
  support: "Soporte",
};
const sessionSchema = z.object({
  email: z.string().optional(),
  memberships: z.array(z.object({ role: z.string() })).optional(),
});
export function AppShell({
  active,
  children,
}: {
  active: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [mobile, setMobile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [alertCount, setAlertCount] = useState(0);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  useEffect(() => {
    void (async () => {
      try {
        const raw = await cachedJson("/api/auth/session", 300000);
        if (!raw) return;
        const data = sessionSchema.parse(raw);
        setEmail(data.email ?? "");
        setRole(roleLabel[data.memberships?.[0]?.role ?? ""] ?? "");
      } catch {
        /* el perfil es opcional */
      }
    })();
  }, []);
  useEffect(() => {
    void (async () => {
      try {
        const data = await cachedJson("/api/alerts", 30000);
        if (!data) return;
        const parsed = z.object({ alerts: z.array(z.unknown()).optional() }).parse(data);
        setAlertCount(parsed.alerts?.length ?? 0);
      } catch {
        /* el contador es opcional */
      }
    })();
  }, []);
  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
    } catch {
      /* seguimos al login aunque falle la revocación remota */
    }
    router.replace("/login");
  }
  return (
    <>
      <a className="skip-link" href="#main">
        Saltar al contenido
      </a>
      <div className="app-shell">
        <aside className={"sidebar " + (mobile ? "open" : "")}>
          <div className="brand">
            <span className="brand-symbol">
              A<ArrowUpRight size={20} />
            </span>
            <span>
              Alba<b>Lift</b>
              <small>GESTIÓN DE MONTACARGAS</small>
            </span>
          </div>
          <div className="workspace-label">
            <span className="org-dot" />
            Operación AlbaLift
            <small>Cuenta real</small>
          </div>
          <nav aria-label="Navegación principal">
            {modules.map(({ name, Icon, href }) => {
              const enabled = href !== null;
              const isActive = name === active;
              return (
                <button
                  key={name}
                  aria-label={name}
                  className={isActive ? "active" : ""}
                  aria-current={isActive ? "page" : undefined}
                  disabled={!enabled}
                  title={enabled ? undefined : "Próximamente"}
                  onClick={() => {
                    setMobile(false);
                    if (enabled && !isActive) router.push(href);
                  }}
                >
                  <Icon size={18} />
                  <span>{name}</span>
                  {!enabled && <small>Pronto</small>}
                  {name === "Alertas y correo" && alertCount > 0 && (
                    <small>{alertCount}</small>
                  )}
                </button>
              );
            })}
          </nav>
          <div className="sidebar-bottom">
            <div className="avatar">{(email || "AL").slice(0, 2).toUpperCase()}</div>
            <div>
              <strong>{email || "Cargando…"}</strong>
              <small>{role || "Usuario"}</small>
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
              <span>Mi operación</span>
              <ChevronRight size={15} />
              <strong>{active}</strong>
            </div>
            <div className="top-actions real-top-actions">
              <span className="connection">
                <Wifi size={15} />
                <span>Conectado</span>
              </span>
              <label className="profile-selector">
                <span className="sr-only">Perfil</span>
                <select aria-label="Perfil" value="me" onChange={() => undefined}>
                  <option value="me">
                    {email || "Usuario"} · {role || "Usuario"}
                  </option>
                </select>
              </label>
              <button
                className="btn"
                disabled={busy}
                onClick={() => void logout()}
              >
                Cerrar sesión
              </button>
            </div>
          </header>
          <div className="demo-bar">
            <span>
              <b>CUENTA REAL</b> · Conectado a Supabase
            </span>
          </div>
          <main id="main" tabIndex={-1}>
            <div className="page-heading">
              <div>
                <p className="eyebrow">
                  ALBALIFT / {active === "Inicio" ? "CENTRO DE OPERACIONES" : active.toUpperCase()}
                </p>
                <h1>{active === "Inicio" ? "Tu flota, bajo control." : active}</h1>
                <p>{descriptions[active]}</p>
              </div>
              <span className="date-chip">
                {new Date().toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "long" })}
              </span>
            </div>
            {children}
          </main>
          <footer>
            Programa realizado por AlbaVision · 3142832950
            <span>AlbaLift · Cuenta real</span>
          </footer>
        </div>
      </div>
      <nav className="tabbar" aria-label="Navegación principal (móvil)">
        {tabBarItems.map(({ name, label, Icon, href }) => {
          const isActive = name === active;
          return (
            <button
              key={name}
              className={isActive ? "active" : ""}
              aria-current={isActive ? "page" : undefined}
              onClick={() => {
                if (!isActive) router.push(href);
              }}
            >
              <Icon size={21} />
              <span>{label}</span>
            </button>
          );
        })}
        <button
          className={mobile ? "active" : ""}
          aria-expanded={mobile}
          onClick={() => setMobile(!mobile)}
        >
          <Menu size={21} />
          <span>Más</span>
        </button>
      </nav>
    </>
  );
}
