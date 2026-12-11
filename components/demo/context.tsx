"use client";
import {
  createContext,
  useContext,
  useState,
  useId,
  isValidElement,
  cloneElement,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  type State,
  type User,
  type Permission,
  type Command,
} from "@/lib/demo/schema";
import { can } from "@/lib/demo/engine";
export type View =
  | "Inicio"
  | "Equipos"
  | "Clientes y sedes"
  | "Mapa y traslados"
  | "Mantenimiento"
  | "Órdenes de trabajo"
  | "Inspecciones y fallas"
  | "Pendientes"
  | "Alertas y correo"
  | "Reportes"
  | "Importar datos"
  | "Usuarios"
  | "Auditoría"
  | "Papelera"
  | "Configuración"
  | "Cola sin conexión";
export type Modal = { type: string; id?: string; kind?: string };
export type AppContext = {
  s: State;
  user: User;
  online: boolean;
  busy: boolean;
  act: (c: Command) => Promise<void>;
  run: (c: Command) => void;
  open: (m: Modal) => void;
  close: () => void;
  go: (v: View, filter?: string) => void;
  notify: (s: string) => void;
  replace: (s: State) => Promise<void>;
  setActor: (id: string) => void;
  can: (p: Permission) => boolean;
};
export const Context = createContext<AppContext | null>(null);
export function useApp() {
  const c = useContext(Context);
  if (!c) throw Error("Contexto no disponible.");
  return c;
}
export const fmt = (n: number) =>
  new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }).format(n);
export const money = (n: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(n);
export const when = (s: string) =>
  s
    ? new Date(s.length === 10 ? s + "T12:00:00-05:00" : s).toLocaleString(
        "es-CO",
        {
          timeZone: "America/Bogota",
          year: "numeric",
          month: "short",
          day: "numeric",
          ...(s.length === 10 ? {} : { hour: "2-digit", minute: "2-digit" }),
        },
      )
    : "Sin dato";
export function Badge({
  children,
  tone,
}: {
  children: ReactNode;
  tone?: string;
}) {
  const t =
    tone ??
    (/Bloqueado|Vencido|Fuera de servicio|Crítica|Conflicto|Rechazado/.test(
      String(children),
    )
      ? "danger"
      : /Próximo|En espera|En curso|En intervención|En tránsito|Pendiente/.test(
            String(children),
          )
        ? "warning"
        : /Operativo|Al día|Completada|Resuelta|Resuelto|Disponible/.test(
              String(children),
            )
          ? "success"
          : "neutral");
  return <span className={"tag " + t}>{children}</span>;
}
export function Empty({
  children = "Todavía no hay registros para mostrar.",
}: {
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span>↗</span>
      <h3>Todo en orden por aquí</h3>
      <p>{children}</p>
    </div>
  );
}
export function Panel({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"panel " + className}>
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Button({
  children,
  onClick,
  kind = "",
  disabled = false,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  kind?: string;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      className={"btn " + kind}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
export function Field({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const id = useId();
  return (
    <div className={"field " + (wide ? "span-2" : "")}>
      <label htmlFor={id}>{label}</label>
      {isValidElement<{ id?: string }>(children)
        ? cloneElement(children, { id })
        : children}
    </div>
  );
}
export function Input({
  label,
  name,
  value = "",
  required = false,
  type = "text",
  min,
  max,
  step,
  wide = false,
}: {
  label: string;
  name: string;
  value?: string | number;
  required?: boolean;
  type?: string;
  min?: number;
  max?: number;
  step?: string;
  wide?: boolean;
}) {
  return (
    <Field label={label} wide={wide}>
      <input
        name={name}
        defaultValue={value}
        required={required}
        type={type}
        min={min}
        max={max}
        step={step}
        maxLength={4000}
      />
    </Field>
  );
}
export function Textarea({
  label,
  name,
  value = "",
  required = false,
}: {
  label: string;
  name: string;
  value?: string;
  required?: boolean;
}) {
  return (
    <Field label={label} wide>
      <textarea
        name={name}
        defaultValue={value}
        required={required}
        maxLength={4000}
        rows={3}
      />
    </Field>
  );
}
export function Select({
  label,
  name,
  value,
  options,
  required = true,
}: {
  label: string;
  name: string;
  value?: string;
  options: (string | { value: string; label: string })[];
  required?: boolean;
}) {
  return (
    <Field label={label}>
      <select name={name} defaultValue={value} required={required}>
        {options.map((o) => (
          <option
            key={typeof o === "string" ? o : o.value}
            value={typeof o === "string" ? o : o.value}
          >
            {typeof o === "string" ? o : o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}
export function Form({
  children,
  onSubmit,
  label = "Guardar cambios",
  stay = false,
}: {
  children: ReactNode;
  onSubmit: (d: FormData) => Promise<void>;
  label?: string;
  stay?: boolean;
}) {
  const { close } = useApp();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setError("");
    setBusy(true);
    try {
      await onSubmit(data);
      if (!stay) close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <div className="form-grid">{children}</div>
      {error && (
        <p role="alert" className="message error">
          {error}
        </p>
      )}
      <div className="form-actions">
        <Button onClick={close}>Cancelar</Button>
        <Button type="submit" kind="primary" disabled={busy}>
          {busy ? "Guardando…" : label}
        </Button>
      </div>
    </form>
  );
}
export const val = (d: FormData, k: string) => String(d.get(k) ?? "").trim();
export const num = (d: FormData, k: string) =>
  Number(val(d, k).replace(",", "."));
export const bool = (d: FormData, k: string) => d.has(k);
export function Permit({
  p,
  children,
}: {
  p: Permission;
  children: ReactNode;
}) {
  const { user } = useApp();
  return can(user, p) ? children : null;
}
export function AssetSelect({
  value,
  name = "assetId",
}: {
  value?: string;
  name?: string;
}) {
  const { s } = useApp();
  return (
    <Select
      label="Equipo"
      name={name}
      value={value}
      options={s.assets
        .filter((a) => !a.archived)
        .map((a) => ({
          value: a.id,
          label: a.code + " · " + a.brand + " " + a.model,
        }))}
    />
  );
}
