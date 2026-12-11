"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { AppShell } from "@/components/real-app/shell";
import { Tag } from "@/components/real-app/tag";
import { Empty } from "@/components/real-app/panel";
const roleEnum = z.enum(["owner", "admin", "advisor", "support"]);
const memberSchema = z.object({
  user_id: z.string(),
  email: z.string(),
  role: roleEnum,
  active: z.boolean(),
});
const membersResponse = z.object({
  error: z.string().optional(),
  members: z.array(memberSchema).optional(),
});
const actionResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
});
type Member = z.infer<typeof memberSchema>;
const roles = roleEnum.options;
const roleLabel: Record<Member["role"], string> = {
  owner: "Propietario",
  admin: "Administrador",
  advisor: "Asesor",
  support: "Soporte",
};
const roleNote: Record<Member["role"], string> = {
  owner: "Permisos operativos completos",
  admin: "Permisos operativos completos",
  advisor: "Consulta y registro operativo",
  support: "Diagnóstico mínimo",
};
export default function UsersPage() {
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    void load();
  }, []);
  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/users");
      if (r.status === 401) {
        router.replace("/login");
        return;
      }
      const data = membersResponse.parse(await r.json());
      if (data.error) setMessage(data.error);
      setMembers(data.members ?? []);
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  async function update(m: Member, role: Member["role"], active: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/users/${m.user_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, active }),
      });
      const data = actionResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) await load();
    } catch {
      setMessage("No se pudo actualizar el usuario.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AppShell active="Usuarios">
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      <div className="panel">
        <div className="panel-head">
          <div>
            <h2>Personas y permisos</h2>
            <p>Propietario, administradores, asesores y soporte.</p>
          </div>
        </div>
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : members.length ? (
          <div className="cards-grid">
            {members.map((m) => (
              <article className="entity-card" key={m.user_id}>
                <div className="order-top">
                  <div className="avatar">{m.email.slice(0, 2).toUpperCase()}</div>
                  <Tag>{m.active ? "Activo" : "Inactivo"}</Tag>
                </div>
                <h3>
                  {m.email
                    .split("@")[0]
                    .replace(/[._-]+/g, " ")
                    .replace(/\b\w/g, (c) => c.toUpperCase())}
                </h3>
                <p>{m.email}</p>
                <p>
                  <strong>{roleLabel[m.role]}</strong>
                </p>
                <small>{roleNote[m.role]}</small>
                <div className="field">
                  <label htmlFor={`role-${m.user_id}`}>Rol</label>
                  <select
                    id={`role-${m.user_id}`}
                    value={m.role}
                    disabled={busy}
                    onChange={(e) => void update(m, e.target.value as Member["role"], m.active)}
                  >
                    {roles.map((r) => (
                      <option key={r} value={r}>
                        {roleLabel[r]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="row-actions">
                  <button className="btn" disabled={busy} onClick={() => void update(m, m.role, !m.active)}>
                    {m.active ? "Desactivar" : "Reactivar"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty>Tu cuenta necesita permisos de escritura para ver esta lista.</Empty>
        )}
      </div>
      <div className="panel">
        <div className="panel-head">
          <div>
            <h2>Acceso y seguridad</h2>
            <p>Estado actual de la autenticación de esta cuenta.</p>
          </div>
        </div>
        <p>
          El acceso usa Supabase Auth con sesión por cookie y permisos por fila en la base de datos. La verificación
          en dos pasos (MFA) está desactivada por decisión del propietario para simplificar el ingreso.
        </p>
        <p className="muted">Para crear cuentas nuevas, agrégalas en Supabase Auth y asígnales su membresía aquí.</p>
      </div>
    </AppShell>
  );
}
