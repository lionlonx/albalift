"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Plus } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { AppShell } from "@/components/real-app/shell";
import { Panel, Empty } from "@/components/real-app/panel";
import { Tag } from "@/components/real-app/tag";
import { equipmentSchema, type Equipment } from "@/components/real-app/equipment-fields";
import { planStatus } from "@/lib/real-app/status";
const planSchema = z.object({
  id: z.string(),
  forklift_id: z.string(),
  task: z.string(),
  interval_hours: z.number().nullable(),
  interval_days: z.number().nullable(),
  last_done_at: z.string().nullable(),
  base_hours: z.number().nullable(),
  critical: z.boolean(),
  template_name: z.string(),
  template_version: z.number().nullable(),
  evidence: z.string(),
  notes: z.string(),
  version: z.number(),
});
const taskSchema = z.object({
  id: z.string(),
  name: z.string(),
  hours: z.number().nullable(),
  days: z.number().nullable(),
  critical: z.boolean(),
});
const templateSchema = z.object({
  id: z.string(),
  name: z.string(),
  version: z.number(),
  energy: z.string(),
  source: z.string(),
  approved_by: z.string(),
  tasks: z.array(taskSchema),
});
const fleetResponse = z.object({ error: z.string().optional(), equipment: z.array(equipmentSchema).optional() });
const planResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  plans: z.array(planSchema).optional(),
});
const templateResponse = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  templates: z.array(templateSchema).optional(),
});
type Plan = z.infer<typeof planSchema>;
type Template = z.infer<typeof templateSchema>;
type TaskRow = { id: string; name: string; hours: string; days: string; critical: boolean };
type TemplateForm = { id: string; version: number; name: string; energy: string; source: string; approvedBy: string; tasks: TaskRow[] };
const newTask = (): TaskRow => ({ id: crypto.randomUUID(), name: "", hours: "", days: "", critical: false });
const emptyTemplate = (): TemplateForm => ({
  id: "",
  version: 0,
  name: "",
  energy: "Todos",
  source: "",
  approvedBy: "",
  tasks: [newTask()],
});
type PlanForm = { forkliftId: string; task: string; intervalHours: string; intervalDays: string; lastDoneAt: string; baseHours: string; critical: boolean };
const emptyPlan: PlanForm = { forkliftId: "", task: "", intervalHours: "", intervalDays: "", lastDoneAt: "", baseHours: "", critical: false };
const fmtDays = (d: number | null) => (d === null ? "—" : d % 30 === 0 ? `${d / 30} meses` : `${d} días`);
export default function MaintenancePage() {
  const router = useRouter();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("Todos");
  const [tpl, setTpl] = useState<TemplateForm | null>(null);
  const [assigning, setAssigning] = useState<Template | null>(null);
  const [assignForklift, setAssignForklift] = useState("");
  const [assignHours, setAssignHours] = useState("");
  const [assignDate, setAssignDate] = useState("");
  const [planForm, setPlanForm] = useState<PlanForm | null>(null);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  useEffect(() => {
    void load();
  }, []);
  async function load() {
    setLoading(true);
    try {
      const [rf, rp, rt] = await Promise.all([fetch("/api/fleet"), fetch("/api/maintenance"), fetch("/api/templates")]);
      if (rf.status === 401 || rp.status === 401) {
        router.replace("/login");
        return;
      }
      const df = fleetResponse.parse(await rf.json());
      const dp = planResponse.parse(await rp.json());
      const dt = templateResponse.parse(await rt.json());
      setMessage(df.error ?? dp.error ?? dt.error ?? "");
      setEquipment(df.equipment ?? []);
      setPlans(dp.plans ?? []);
      setTemplates(dt.templates ?? []);
    } catch {
      setMessage("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  const equipmentOf = (id: string) => equipment.find((x) => x.id === id) ?? null;
  async function saveTemplate(e: FormEvent) {
    e.preventDefault();
    if (!tpl) return;
    setBusy(true);
    setMessage("");
    const payload = {
      name: tpl.name,
      energy: tpl.energy,
      source: tpl.source,
      approvedBy: tpl.approvedBy,
      tasks: tpl.tasks.map((t) => ({
        id: t.id,
        name: t.name,
        hours: t.hours ? Number(t.hours) : null,
        days: t.days ? Number(t.days) : null,
        critical: t.critical,
      })),
    };
    try {
      const r = await fetch(tpl.id ? `/api/templates/${tpl.id}` : "/api/templates", {
        method: tpl.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tpl.id ? { ...payload, version: tpl.version } : payload),
      });
      const data = templateResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      const saved = data.templates?.[0];
      if (r.ok && saved) {
        setTemplates((prev) => (tpl.id ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved]));
        setTpl(null);
      }
    } catch {
      setMessage("No se pudo guardar la plantilla.");
    } finally {
      setBusy(false);
    }
  }
  async function assign(e: FormEvent) {
    e.preventDefault();
    if (!assigning) return;
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(`/api/templates/${assigning.id}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          forkliftId: assignForklift,
          baseHours: assignHours ? Number(assignHours) : null,
          baseDate: assignDate || null,
        }),
      });
      const data = planResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) {
        setAssigning(null);
        await load();
      }
    } catch {
      setMessage("No se pudo asignar la plantilla.");
    } finally {
      setBusy(false);
    }
  }
  async function savePlan(e: FormEvent) {
    e.preventDefault();
    if (!planForm) return;
    setBusy(true);
    setMessage("");
    const payload = {
      task: planForm.task,
      intervalHours: planForm.intervalHours ? Number(planForm.intervalHours) : null,
      intervalDays: planForm.intervalDays ? Number(planForm.intervalDays) : null,
      lastDoneAt: planForm.lastDoneAt || null,
      baseHours: planForm.baseHours ? Number(planForm.baseHours) : null,
      critical: planForm.critical,
      notes: editingPlan?.notes ?? "",
    };
    try {
      const r = await fetch(editingPlan ? `/api/maintenance/${editingPlan.id}` : "/api/maintenance", {
        method: editingPlan ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingPlan ? { ...payload, version: editingPlan.version } : { ...payload, forkliftId: planForm.forkliftId },
        ),
      });
      const data = planResponse.parse(await r.json());
      setMessage(data.error ?? data.message ?? "");
      if (r.ok) {
        setPlanForm(null);
        setEditingPlan(null);
        await load();
      }
    } catch {
      setMessage("No se pudo guardar el plan.");
    } finally {
      setBusy(false);
    }
  }
  const rows = useMemo(
    () =>
      plans
        .map((p) => {
          const eq = equipmentOf(p.forklift_id);
          const status = eq ? planStatus(p, eq.hours_accumulated) : "Sin datos";
          const target = p.interval_hours !== null && p.base_hours !== null ? p.base_hours + p.interval_hours : null;
          const remain = target !== null && eq ? target - eq.hours_accumulated : null;
          const date =
            p.interval_days !== null && p.last_done_at
              ? new Date(new Date(p.last_done_at).getTime() + p.interval_days * 86400000).toISOString().slice(0, 10)
              : null;
          return { p, eq, status, target, remain, date };
        })
        .filter((r) => r.eq && (filter === "Todos" || r.status === filter)),
    [plans, equipment, filter],
  );
  return (
    <AppShell active="Mantenimiento">
      {message && (
        <p role="status" className="notice neutral">
          {message}
        </p>
      )}
      <Panel
        title="Planes y plantillas"
        subtitle="Plantillas versionadas. El responsable técnico debe aprobar las fuentes del fabricante."
        action={
          <button className="btn primary" onClick={() => setTpl(tpl ? null : emptyTemplate())}>
            <Plus size={16} />
            {tpl ? "Cancelar" : "Nueva plantilla"}
          </button>
        }
      >
        {tpl && (
          <Dialog open onOpenChange={(v) => !v && setTpl(null)} title="Plantilla de mantenimiento" description="Se guarda en tu base de datos." wide>
          {message && (
            <p role="alert" className="message error">
              {message}
            </p>
          )}
          <form className="form-grid" onSubmit={saveTemplate}>
            <div className="field">
              <label htmlFor="t-name">Nombre de la plantilla</label>
              <input id="t-name" value={tpl.name} onChange={(e) => setTpl({ ...tpl, name: e.target.value })} required />
            </div>
            <div className="field">
              <label htmlFor="t-energy">Energía</label>
              <select id="t-energy" value={tpl.energy} onChange={(e) => setTpl({ ...tpl, energy: e.target.value })}>
                {["Todos", "GLP", "Diésel", "Eléctrico", "Otro"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="t-source">Fuente / manual del fabricante</label>
              <input id="t-source" value={tpl.source} onChange={(e) => setTpl({ ...tpl, source: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="t-approved">Aprobado por</label>
              <input id="t-approved" value={tpl.approvedBy} onChange={(e) => setTpl({ ...tpl, approvedBy: e.target.value })} />
            </div>
            <div className="span-2 task-picker">
              <h3>Tareas de la plantilla</h3>
              {tpl.tasks.map((t, i) => (
                <div className="checklist-item" key={t.id}>
                  <div className="field">
                    <label htmlFor={`tt-name-${t.id}`}>Tarea</label>
                    <input
                      id={`tt-name-${t.id}`}
                      value={t.name}
                      required
                      onChange={(e) => setTpl({ ...tpl, tasks: tpl.tasks.map((x, n) => (n === i ? { ...x, name: e.target.value } : x)) })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`tt-h-${t.id}`}>Cada (horas)</label>
                    <input
                      id={`tt-h-${t.id}`}
                      type="number"
                      min={1}
                      value={t.hours}
                      onChange={(e) => setTpl({ ...tpl, tasks: tpl.tasks.map((x, n) => (n === i ? { ...x, hours: e.target.value } : x)) })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`tt-d-${t.id}`}>Cada (días)</label>
                    <input
                      id={`tt-d-${t.id}`}
                      type="number"
                      min={1}
                      value={t.days}
                      onChange={(e) => setTpl({ ...tpl, tasks: tpl.tasks.map((x, n) => (n === i ? { ...x, days: e.target.value } : x)) })}
                    />
                  </div>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={t.critical}
                      onChange={(e) => setTpl({ ...tpl, tasks: tpl.tasks.map((x, n) => (n === i ? { ...x, critical: e.target.checked } : x)) })}
                    />
                    Crítica
                  </label>
                  {tpl.tasks.length > 1 && (
                    <button type="button" className="btn" onClick={() => setTpl({ ...tpl, tasks: tpl.tasks.filter((_, n) => n !== i) })}>
                      Quitar
                    </button>
                  )}
                </div>
              ))}
              <button type="button" className="btn" onClick={() => setTpl({ ...tpl, tasks: [...tpl.tasks, newTask()] })}>
                <Plus size={14} /> Agregar tarea
              </button>
            </div>
            <p className="form-help span-2">
              {tpl.id
                ? "Guardar crea una nueva versión; los planes ya asignados conservan la versión con la que se crearon."
                : "Cada tarea necesita horas, días o ambos."}
            </p>
            <button className="btn primary" disabled={busy} type="submit">
              {tpl.id ? "Guardar nueva versión" : "Guardar plantilla"}
            </button>
          </form>
          </Dialog>
        )}
        {assigning && (
          <Dialog open onOpenChange={(v) => !v && setAssigning(null)} title="Asignar plantilla a un equipo" description="Se guarda en tu base de datos." wide>
          {message && (
            <p role="alert" className="message error">
              {message}
            </p>
          )}
          <form className="form-grid" onSubmit={assign}>
            <p className="span-2">
              <b>{assigning.name}</b> · versión {assigning.version}. Declara la línea base: sin ella el vencimiento queda
              «Sin datos».
            </p>
            <div className="field">
              <label htmlFor="a-forklift">Equipo</label>
              <select
                id="a-forklift"
                value={assignForklift}
                required
                onChange={(e) => {
                  setAssignForklift(e.target.value);
                  setAssignHours(equipmentOf(e.target.value)?.hours_accumulated.toString() ?? "");
                }}
              >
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
              <label htmlFor="a-hours">Horómetro base (h)</label>
              <input id="a-hours" type="number" min={0} value={assignHours} onChange={(e) => setAssignHours(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="a-date">Fecha base</label>
              <input id="a-date" type="date" value={assignDate} onChange={(e) => setAssignDate(e.target.value)} />
            </div>
            <div className="row-actions">
              <button className="btn primary" disabled={busy} type="submit">
                Asignar a equipo
              </button>
              <button className="btn" type="button" onClick={() => setAssigning(null)}>
                Cancelar
              </button>
            </div>
          </form>
          </Dialog>
        )}
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : templates.length ? (
          <div className="cards-grid">
            {templates.map((t) => (
              <article key={t.id} className="entity-card">
                <div className="card-kicker">
                  VERSIÓN {t.version} · {t.energy.toUpperCase()}
                </div>
                <h3>{t.name}</h3>
                <p>{t.source || "Sin fuente registrada"}</p>
                <p className="muted">Aprobación: {t.approved_by || "Pendiente de aprobación técnica"}</p>
                {t.tasks.map((task) => (
                  <p key={task.id}>
                    <b>{task.name}</b>
                    <br />
                    {task.hours ?? "—"} h / {fmtDays(task.days)}
                  </p>
                ))}
                <div className="row-actions">
                  <button
                    className="btn"
                    onClick={() =>
                      setTpl({
                        id: t.id,
                        version: t.version,
                        name: t.name,
                        energy: t.energy,
                        source: t.source,
                        approvedBy: t.approved_by,
                        tasks: t.tasks.map((x) => ({
                          id: x.id,
                          name: x.name,
                          hours: x.hours?.toString() ?? "",
                          days: x.days?.toString() ?? "",
                          critical: x.critical,
                        })),
                      })
                    }
                  >
                    Editar versión
                  </button>
                  <button
                    className="btn"
                    onClick={() => {
                      setAssigning(t);
                      setAssignForklift("");
                      setAssignHours("");
                      setAssignDate(new Date().toISOString().slice(0, 10));
                    }}
                  >
                    Asignar a equipo
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty>Crea una plantilla con las tareas de mantenimiento de tu flota.</Empty>
        )}
      </Panel>
      <Panel
        title="Próximos vencimientos"
        subtitle="Solo las tareas cumplidas renuevan su intervalo."
        action={
          <div className="row-actions">
            <button
              className="btn"
              disabled={!equipment.length}
              onClick={() => {
                setEditingPlan(null);
                setPlanForm(planForm ? null : emptyPlan);
              }}
            >
              <Plus size={14} /> Plan manual
            </button>
            <select aria-label="Filtrar vencimientos" value={filter} onChange={(e) => setFilter(e.target.value)}>
              {["Todos", "Vencido", "Próximo", "Sin datos", "Al día"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
        }
      >
        {planForm && (
          <Dialog open onOpenChange={(v) => {
              if (!v) {
                setPlanForm(null);
                setEditingPlan(null);
              }
            }} title="Plan de mantenimiento" description="Se guarda en tu base de datos." wide>
          {message && (
            <p role="alert" className="message error">
              {message}
            </p>
          )}
          <form className="form-grid" onSubmit={savePlan}>
            {!editingPlan && (
              <div className="field">
                <label htmlFor="p-forklift">Equipo</label>
                <select
                  id="p-forklift"
                  value={planForm.forkliftId}
                  required
                  onChange={(e) => setPlanForm({ ...planForm, forkliftId: e.target.value })}
                >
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
            )}
            <div className="field">
              <label htmlFor="p-task">Tarea</label>
              <input id="p-task" value={planForm.task} required onChange={(e) => setPlanForm({ ...planForm, task: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="p-hours">Intervalo (horas)</label>
              <input id="p-hours" type="number" min={1} value={planForm.intervalHours} onChange={(e) => setPlanForm({ ...planForm, intervalHours: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="p-days">Intervalo (días)</label>
              <input id="p-days" type="number" min={1} value={planForm.intervalDays} onChange={(e) => setPlanForm({ ...planForm, intervalDays: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="p-last">Último cumplimiento</label>
              <input id="p-last" type="date" value={planForm.lastDoneAt} onChange={(e) => setPlanForm({ ...planForm, lastDoneAt: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="p-base">Horómetro base (h)</label>
              <input id="p-base" type="number" min={0} value={planForm.baseHours} onChange={(e) => setPlanForm({ ...planForm, baseHours: e.target.value })} />
            </div>
            <label className="checkbox span-2">
              <input type="checkbox" checked={planForm.critical} onChange={(e) => setPlanForm({ ...planForm, critical: e.target.checked })} />
              Tarea crítica (un &quot;No cumple&quot; abre una falla crítica)
            </label>
            <div className="row-actions">
              <button className="btn primary" disabled={busy} type="submit">
                {editingPlan ? "Guardar cambios" : "Guardar plan"}
              </button>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  setPlanForm(null);
                  setEditingPlan(null);
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
          </Dialog>
        )}
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : rows.length ? (
          <div className="table-wrap">
            <table className="stack-table">
              <thead>
                <tr>
                  <th>Equipo / tarea</th>
                  <th>Próximo límite</th>
                  <th>Calendario</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ p, eq, status, target, remain, date }) => (
                  <tr key={p.id}>
                    <td>
                      <strong>
                        {eq!.code} · {p.task}
                      </strong>
                      {p.critical && <Tag tone="danger">Crítica</Tag>}
                      <small>
                        {p.template_version !== null ? `Plan v${p.template_version}` : "Plan manual"} · {p.evidence || "Sin evidencia"}
                      </small>
                    </td>
                    <td>
                      {target === null ? "Base pendiente" : `${target.toLocaleString("es-CO")} h`}
                      <small>{remain !== null ? `${remain.toFixed(0)} h restantes` : ""}</small>
                    </td>
                    <td>{date ?? "Sin fecha"}</td>
                    <td>
                      <Tag>{status}</Tag>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button className="btn" onClick={() => router.push(`/orders?new=${eq!.id}&plan=${p.id}`)}>
                          Programar
                        </button>
                        <button
                          className="btn"
                          onClick={() => {
                            setEditingPlan(p);
                            setPlanForm({
                              forkliftId: p.forklift_id,
                              task: p.task,
                              intervalHours: p.interval_hours?.toString() ?? "",
                              intervalDays: p.interval_days?.toString() ?? "",
                              lastDoneAt: p.last_done_at ?? "",
                              baseHours: p.base_hours?.toString() ?? "",
                              critical: p.critical,
                            });
                          }}
                        >
                          Editar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty />
        )}
      </Panel>
    </AppShell>
  );
}
