import { z } from "zod";
import {
  type State,
  type Asset,
  type User,
  type Permission,
  type Plan,
  type Command,
  assetSchema,
  clientSchema,
  siteSchema,
  templateSchema,
  answerSchema,
  attachmentSchema,
  userSchema,
  stateSchema,
} from "./schema";
export const uid = () => crypto.randomUUID();
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
export const dateCO = (at = new Date().toISOString()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(at));
export function can(user: User | undefined, p: Permission) {
  return (
    !!user?.active &&
    !user.invited &&
    user.role !== "Soporte" &&
    (user.role === "Propietario" ||
      user.role === "Administrador" ||
      user.permissions.includes(p))
  );
}
export function latestReading(s: State, a: Asset) {
  const replaced = new Set(
    s.readings.filter((r) => r.corrects).map((r) => r.corrects),
  );
  return s.readings
    .filter(
      (r) =>
        r.assetId === a.id &&
        r.segmentId === a.segmentId &&
        !replaced.has(r.id),
    )
    .sort(
      (x, y) =>
        y.observedAt.localeCompare(x.observedAt) ||
        y.recordedAt.localeCompare(x.recordedAt),
    )[0];
}
export function hours(s: State, a: Asset) {
  const seg = s.segments.find((x) => x.id === a.segmentId)!;
  return (
    Math.round(
      (seg.accumulated +
        (latestReading(s, a)?.value ?? seg.initial) -
        seg.initial) *
        10,
    ) / 10
  );
}
export function condition(s: State, a: Asset) {
  if (
    s.issues.some(
      (i) =>
        i.assetId === a.id &&
        i.severity === "Crítica" &&
        i.status === "Abierta",
    )
  )
    return "Bloqueado";
  if (a.manualCondition === "Fuera de servicio") return "Fuera de servicio";
  if (
    s.orders.some(
      (o) =>
        o.assetId === a.id &&
        o.requiresDowntime &&
        ["En curso", "En espera"].includes(o.status),
    )
  )
    return "En intervención";
  return "Operativo";
}
export function transit(s: State, a: Asset) {
  return s.transfers.find((t) => t.assetId === a.id && !t.receivedAt);
}
export function addCalendar(day: string, n: number, unit: "días" | "meses") {
  const d = new Date(`${day}T12:00:00Z`);
  if (unit === "días") d.setUTCDate(d.getUTCDate() + n);
  else {
    const dom = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + n);
    const end = new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
    ).getUTCDate();
    d.setUTCDate(Math.min(dom, end));
  }
  return d.toISOString().slice(0, 10);
}
export function taskStatus(s: State, p: Plan, at = new Date().toISOString()) {
  const a = s.assets.find((a) => a.id === p.assetId)!;
  const reading = latestReading(s, a);
  const today = dateCO(at);
  const target =
    p.baseHours !== null && p.task.hours !== null
      ? p.baseHours + p.task.hours
      : null;
  const date =
    p.baseDate && p.task.calendar !== null
      ? addCalendar(p.baseDate, p.task.calendar, p.task.unit)
      : null;
  const stale =
    !reading ||
    (Date.parse(at) - Date.parse(reading.observedAt)) / 86400000 >
      s.settings.staleDays;
  const remain =
    target === null ? null : Math.round((target - hours(s, a)) * 10) / 10;
  let state: "Vencido" | "Próximo" | "Al día" | "Sin datos" = "Al día";
  if ((date && date < today) || (remain !== null && remain <= 0))
    state = "Vencido";
  else if (
    (p.task.hours !== null && (target === null || stale)) ||
    (p.task.calendar !== null && !date)
  )
    state = "Sin datos";
  else if (
    (date && date <= addCalendar(today, s.settings.nearDays, "días")) ||
    (remain !== null && remain <= s.settings.nearHours)
  )
    state = "Próximo";
  return { state, target, date, remain, stale };
}
export function maintenance(s: State, a: Asset) {
  const ps = s.plans.filter((p) => p.assetId === a.id);
  if (!ps.length) return "Sin datos";
  const statuses = ps.map((p) => taskStatus(s, p).state);
  return (["Vencido", "Sin datos", "Próximo", "Al día"] as const).find((x) =>
    statuses.includes(x),
  )!;
}
export function usage(s: State, a: Asset) {
  const replaced = new Set(s.readings.map((r) => r.corrects));
  const rs = s.readings
    .filter((r) => r.assetId === a.id && !replaced.has(r.id))
    .sort((a, b) => a.observedAt.localeCompare(b.observedAt));
  if (rs.length < 3) return null;
  const value = (r: (typeof rs)[number]) => {
    const seg = s.segments.find((t) => t.id === r.segmentId)!;
    return seg.accumulated + r.value - seg.initial;
  };
  const days =
    (Date.parse(rs.at(-1)!.observedAt) - Date.parse(rs[0].observedAt)) /
    86400000;
  return days >= 7
    ? { daily: (value(rs.at(-1)!) - value(rs[0])) / days, days }
    : null;
}
export function stopHours(s: State, id: string, at = new Date().toISOString()) {
  return s.downtimes
    .filter((d) => d.assetId === id)
    .reduce(
      (n, d) =>
        n + Math.max(0, Date.parse(d.to ?? at) - Date.parse(d.from)) / 3600000,
      0,
    );
}
export function alerts(s: State) {
  const result: {
    id: string;
    assetId: string;
    title: string;
    detail: string;
    tone: string;
  }[] = [];
  for (const a of s.assets.filter((a) => !a.archived)) {
    for (const i of s.issues.filter(
      (i) => i.assetId === a.id && i.status === "Abierta",
    ))
      result.push({
        id: i.id,
        assetId: a.id,
        title: i.title,
        detail:
          i.severity === "Crítica"
            ? "Requiere resolución y liberación autorizada"
            : "Revisar incidencia abierta",
        tone: i.severity === "Crítica" ? "danger" : "warning",
      });
    if (a.manualCondition === "Fuera de servicio")
      result.push({
        id: `stopped-${a.id}`,
        assetId: a.id,
        title: "Fuera de servicio",
        detail: "Revisar estado y causa de parada",
        tone: "danger",
      });
    if (!s.plans.some((p) => p.assetId === a.id))
      result.push({
        id: `no-plan-${a.id}`,
        assetId: a.id,
        title: "Línea base y plan pendientes",
        detail: "Asignar plan y evidencia de la última ejecución",
        tone: "neutral",
      });
    for (const p of s.plans.filter((p) => p.assetId === a.id)) {
      const st = taskStatus(s, p);
      if (st.state !== "Al día")
        result.push({
          id: `plan-${p.id}-${p.baseHours}-${p.baseDate}`,
          assetId: a.id,
          title: `${p.task.name} · ${st.state}`,
          detail:
            st.state === "Sin datos"
              ? "Actualizar lectura o línea base"
              : `${st.remain !== null ? `${st.remain} h restantes` : "Calendario"}${st.date ? ` · fecha límite ${st.date}` : ""}`,
          tone:
            st.state === "Vencido"
              ? "danger"
              : st.state === "Sin datos"
                ? "neutral"
                : "warning",
        });
    }
    const r = latestReading(s, a);
    if (
      !r ||
      Date.now() - Date.parse(r.observedAt) > s.settings.staleDays * 86400000
    )
      result.push({
        id: `stale-${a.id}`,
        assetId: a.id,
        title: "Horómetro desactualizado",
        detail: "Registrar una lectura reciente",
        tone: "neutral",
      });
    for (const f of s.attachments.filter(
      (f) =>
        f.assetId === a.id &&
        f.expires &&
        f.expires <= addCalendar(dateCO(), s.settings.nearDays, "días"),
    ))
      result.push({
        id: `file-${f.id}`,
        assetId: a.id,
        title: "Documento próximo a vencer",
        detail: f.name + " · " + f.expires,
        tone: f.expires < dateCO() ? "danger" : "warning",
      });
  }
  for (const p of s.pending.filter(
    (p) => p.status === "Pendiente" && p.due < dateCO() && p.assetId,
  ))
    result.push({
      id: p.id,
      assetId: p.assetId!,
      title: p.title,
      detail: "Pendiente atrasado · " + p.due,
      tone: "warning",
    });
  return result.sort(
    (a, b) => (a.tone === "danger" ? -1 : 0) - (b.tone === "danger" ? -1 : 0),
  );
}
const str = (d: Record<string, unknown>, k: string, required = true) => {
  const s = z
    .string()
    .max(4000)
    .parse(d[k] ?? "")
    .trim();
  if (required && !s) throw Error(`Completa ${k}.`);
  return s;
};
const number = (d: Record<string, unknown>, k: string) =>
  z.number().finite().nonnegative().parse(Number(d[k]));
const nonempty = (reason: string) => {
  if (reason.trim().length < 5)
    throw Error("Escribe un motivo de al menos 5 caracteres.");
};
const activeOrder = (status: string) =>
  !["Completada", "Cancelada"].includes(status);
export function applyCommand(
  original: State,
  c: Command,
  actorId: string,
  now = new Date().toISOString(),
): State {
  const s = structuredClone(original);
  const d = c.data;
  const u = s.users.find((u) => u.id === actorId);
  if (!u?.active || u.invited)
    throw Error("El usuario de demostración está inactivo.");
  const need = (p: Permission) => {
    if (!can(u, p))
      throw Error("Este perfil no tiene permiso para esta acción.");
  };
  const admin = () => {
    if (!["Propietario", "Administrador"].includes(u.role))
      throw Error("Se requiere un administrador.");
  };
  const a = () => {
    const asset = s.assets.find((a) => a.id === d.assetId);
    if (!asset || asset.archived) throw Error("Equipo no disponible.");
    if (d.version !== undefined && d.version !== asset.version)
      throw Error("Conflicto: el equipo cambió. Revisa el estado actual.");
    return asset;
  };
  const before = new Map(s.assets.map((a) => [a.id, condition(s, a)]));
  let entity = String(d.assetId ?? d.id ?? "demo");
  let detail: string;
  const log = (action: string, entityId: string, txt: string) =>
    s.audit.unshift({
      id: uid(),
      at: now,
      author: u.name,
      action,
      entityId,
      detail: txt,
    });
  switch (c.type) {
    case "asset.save": {
      need("editar");
      const old = s.assets.find((a) => a.id === d.id);
      if (old && old.version !== d.version)
        throw Error("La ficha cambió. Vuelve a abrirla.");
      const id = old?.id ?? uid();
      const segmentId = old?.segmentId ?? uid();
      const parsed = assetSchema.parse({
        ...d,
        id,
        segmentId,
        version: (old?.version ?? 0) + 1,
        archived: old?.archived ?? false,
        manualCondition: old?.manualCondition ?? "Operativo",
        commercial: old?.commercial ?? "Disponible",
        siteId: old?.siteId ?? d.siteId ?? null,
        locationAt: old?.locationAt ?? now,
      });
      if (
        s.assets.some(
          (a) => a.id !== id && normalize(a.code) === normalize(parsed.code),
        )
      )
        throw Error("El código ya existe, incluso en papelera.");
      if (
        parsed.serial &&
        s.assets.some(
          (a) =>
            a.id !== id && normalize(a.serial) === normalize(parsed.serial),
        )
      )
        throw Error("La serie ya está registrada.");
      if (
        parsed.siteId &&
        !s.sites.some((t) => t.id === parsed.siteId && !t.archived)
      )
        throw Error("Sede no disponible.");
      if (!can(u, "costos")) parsed.cost = old?.cost ?? 0;
      if (old) s.assets[s.assets.indexOf(old)] = parsed;
      else {
        s.assets.push(parsed);
        const value = number(d, "reading");
        s.segments.push({
          id: segmentId,
          assetId: id,
          initial: value,
          accumulated: value,
          at: now,
          reason: "Alta de equipo",
        });
        s.readings.push({
          id: uid(),
          assetId: id,
          segmentId,
          value,
          observedAt: now,
          recordedAt: now,
          author: u.id,
        });
      }
      entity = id;
      detail = parsed.code;
      break;
    }
    case "client.save": {
      need("editar");
      const old = s.clients.find((x) => x.id === d.id);
      if (old && old.version !== d.version) throw Error("El cliente cambió.");
      const row = clientSchema.parse({
        ...d,
        id: old?.id ?? uid(),
        version: (old?.version ?? 0) + 1,
        archived: old?.archived ?? false,
      });
      if (!can(u, "contactos")) {
        row.contact = old?.contact ?? "";
        row.email = old?.email ?? "";
        row.phone = old?.phone ?? "";
      }
      if (old) s.clients[s.clients.indexOf(old)] = row;
      else s.clients.push(row);
      entity = row.id;
      detail = row.name;
      break;
    }
    case "site.save": {
      need("editar");
      const old = s.sites.find((x) => x.id === d.id);
      if (old && old.version !== d.version) throw Error("La sede cambió.");
      const row = siteSchema.parse({
        ...d,
        id: old?.id ?? uid(),
        version: (old?.version ?? 0) + 1,
        archived: old?.archived ?? false,
        verifiedAt: now,
      });
      if (!s.clients.some((x) => x.id === row.clientId && !x.archived))
        throw Error("Selecciona un cliente activo.");
      if ((row.lat === null) !== (row.lon === null))
        throw Error("Indica ambas coordenadas o deja ambas vacías.");
      if (old) s.sites[s.sites.indexOf(old)] = row;
      else s.sites.push(row);
      entity = row.id;
      detail = row.name;
      break;
    }
    case "reading.add":
    case "reading.correct": {
      need(c.type === "reading.correct" ? "editar" : "lecturas");
      const asset = a();
      const value = number(d, "value");
      if (Math.round(value * 10) !== value * 10)
        throw Error("Máximo un decimal.");
      const observedAt = new Date(str(d, "observedAt")).toISOString();
      if (Date.parse(observedAt) > Date.parse(now) + 60000)
        throw Error("La lectura no puede tener fecha futura.");
      const seg = s.segments.find((t) => t.id === asset.segmentId)!;
      if (d.segmentId && d.segmentId !== seg.id)
        throw Error("El segmento del horómetro cambió.");
      if (observedAt < seg.at)
        throw Error("La fecha es anterior al segmento actual.");
      let corrects: string | undefined;
      if (c.type === "reading.correct") {
        nonempty(str(d, "reason"));
        const target = s.readings.find(
          (r) =>
            r.id === d.readingId &&
            r.assetId === asset.id &&
            r.segmentId === seg.id,
        );
        if (!target || s.readings.some((r) => r.corrects === target.id))
          throw Error("Lectura no disponible para corregir.");
        corrects = target.id;
      }
      const replaced = new Set(
        s.readings.filter((r) => r.corrects).map((r) => r.corrects),
      );
      const rs = s.readings
        .filter(
          (r) =>
            r.assetId === asset.id &&
            r.segmentId === seg.id &&
            !replaced.has(r.id) &&
            r.id !== corrects,
        )
        .sort((a, b) => a.observedAt.localeCompare(b.observedAt));
      const prev = rs.filter((r) => r.observedAt <= observedAt).at(-1);
      const next = rs.find((r) => r.observedAt >= observedAt);
      const lower = prev?.value ?? seg.initial;
      const elapsed =
        (Date.parse(observedAt) - Date.parse(prev?.observedAt ?? seg.at)) /
        3600000;
      if (value < lower || (next && value > next.value))
        throw Error("La lectura rompe la continuidad del horómetro.");
      if (
        value - lower > elapsed + 0.1 ||
        (next &&
          next.value - value >
            (Date.parse(next.observedAt) - Date.parse(observedAt)) / 3600000 +
              0.1)
      )
        throw Error(
          "El incremento supera las horas físicamente transcurridas.",
        );
      s.readings.push({
        id: uid(),
        assetId: asset.id,
        segmentId: seg.id,
        value,
        observedAt,
        recordedAt: now,
        author: u.id,
        ...(corrects ? { corrects, reason: str(d, "reason") } : {}),
      });
      asset.version++;
      detail = `${value} h · ${observedAt}${corrects ? " · corrección compensatoria" : ""}`;
      break;
    }
    case "meter.replace": {
      need("editar");
      const asset = a();
      nonempty(str(d, "reason"));
      const initial = number(d, "initial");
      const accumulated = hours(s, asset);
      const id = uid();
      s.segments.push({
        id,
        assetId: asset.id,
        initial,
        accumulated,
        at: now,
        reason: str(d, "reason"),
      });
      asset.segmentId = id;
      asset.version++;
      s.readings.push({
        id: uid(),
        assetId: asset.id,
        segmentId: id,
        value: initial,
        observedAt: now,
        recordedAt: now,
        author: u.id,
      });
      detail = `Cambio de contador. Acumulado conservado: ${accumulated} h`;
      break;
    }
    case "asset.condition": {
      need("editar");
      const asset = a();
      nonempty(str(d, "reason"));
      asset.manualCondition = z
        .enum(["Operativo", "Fuera de servicio"])
        .parse(d.condition);
      asset.version++;
      detail = str(d, "reason");
      break;
    }
    case "asset.commercial": {
      need("editar");
      const asset = a();
      const next = z
        .enum(["Disponible", "Asignado", "Vendido", "Dado de baja"])
        .parse(d.commercial);
      if (
        ["Vendido", "Dado de baja"].includes(next) &&
        (transit(s, asset) ||
          s.orders.some(
            (o) => o.assetId === asset.id && activeOrder(o.status),
          ) ||
          s.issues.some(
            (i) => i.assetId === asset.id && i.status === "Abierta",
          ) ||
          asset.commercial === "Asignado")
      )
        throw Error(
          "Resuelve trabajos, fallas y asignación antes de vender o dar de baja.",
        );
      nonempty(str(d, "reason"));
      asset.commercial = next;
      asset.version++;
      detail = next + " · " + str(d, "reason");
      break;
    }
    case "transfer.start": {
      need("traslados");
      const asset = a();
      if (transit(s, asset)) throw Error("El equipo ya está en tránsito.");
      const dest = s.sites.find((t) => t.id === d.toId && !t.archived);
      if (!dest || dest.id === asset.siteId)
        throw Error("Selecciona una sede de destino diferente.");
      nonempty(str(d, "reason"));
      s.transfers.push({
        id: uid(),
        assetId: asset.id,
        fromId: asset.siteId,
        toId: dest.id,
        fromName:
          s.sites.find((t) => t.id === asset.siteId)?.name ?? "Sin ubicación",
        toName: dest.name,
        startedAt: now,
        receivedAt: null,
        reason: str(d, "reason"),
        author: u.id,
      });
      asset.version++;
      detail = "Salida hacia " + dest.name + " · pendiente de recepción";
      break;
    }
    case "transfer.receive": {
      need("traslados");
      const asset = a();
      const tr = transit(s, asset);
      if (!tr) throw Error("No hay traslado pendiente.");
      tr.receivedAt = now;
      asset.siteId = tr.toId;
      asset.locationAt = now;
      asset.version++;
      detail = "Recepción confirmada en " + tr.toName;
      break;
    }
    case "template.save": {
      need("ordenes");
      const old = s.templates.find((t) => t.id === d.id);
      if (old && old.version !== d.version) throw Error("La plantilla cambió.");
      const row = templateSchema.parse({
        ...d,
        id: old?.id ?? uid(),
        version: (old?.version ?? 0) + 1,
      });
      row.tasks.forEach((t) => {
        if (!(t.hours && t.hours > 0) && !(t.calendar && t.calendar > 0))
          throw Error("Cada tarea necesita un intervalo positivo.");
        if (t.calendar !== null && !Number.isInteger(t.calendar))
          throw Error("El intervalo calendario debe ser entero.");
      });
      if (old) s.templates[s.templates.indexOf(old)] = row;
      else s.templates.push(row);
      entity = row.id;
      detail = row.name + " · versión " + row.version;
      break;
    }
    case "plan.assign": {
      need("ordenes");
      const asset = a();
      const template = s.templates.find((t) => t.id === d.templateId);
      if (!template) throw Error("Plan no encontrado.");
      if (s.orders.some((o) => o.assetId === asset.id && activeOrder(o.status)))
        throw Error(
          "Termina o cancela las órdenes activas antes de reemplazar el plan.",
        );
      const baseHours = d.baseHours === null ? null : number(d, "baseHours");
      const baseDate = d.baseDate ? str(d, "baseDate") : null;
      if (baseHours !== null && baseHours > hours(s, asset))
        throw Error("La última ejecución no puede superar las horas actuales.");
      if (baseDate && baseDate > dateCO(now))
        throw Error("La línea base no puede ser futura.");
      const evidence = str(d, "evidence", false);
      if ((baseHours !== null || baseDate) && evidence.length < 5)
        throw Error("Indica la evidencia de la última ejecución.");
      s.plans = s.plans.filter((p) => p.assetId !== asset.id);
      template.tasks.forEach((task) =>
        s.plans.push({
          id: uid(),
          assetId: asset.id,
          templateId: template.id,
          templateVersion: template.version,
          task: structuredClone(task),
          baseHours,
          baseDate,
          evidence,
        }),
      );
      asset.version++;
      detail =
        template.name +
        " · v" +
        template.version +
        " · vencimientos recalculados desde línea base declarada";
      break;
    }
    case "order.create": {
      need("ordenes");
      const asset = a();
      const type = z
        .enum(["Preventivo", "Correctivo", "Inspección"])
        .parse(d.type);
      const planIds = z.array(z.string()).parse(d.planIds ?? []);
      const plans = s.plans.filter(
        (p) => p.assetId === asset.id && planIds.includes(p.id),
      );
      if (
        plans.some((p) =>
          s.orders.some(
            (o) =>
              o.assetId === asset.id &&
              activeOrder(o.status) &&
              o.planIds.includes(p.id),
          ),
        )
      )
        throw Error("Ya hay una orden activa para alguna de estas tareas.");
      const tasks = plans.length
        ? plans.map((p) => structuredClone(p.task))
        : [
            {
              id: uid(),
              name: str(d, "description"),
              hours: null,
              calendar: null,
              unit: "días" as const,
              critical: false,
            },
          ];
      const id = uid();
      s.orders.push({
        id,
        number: `OT-${String(s.orders.length + 1).padStart(4, "0")}`,
        assetId: asset.id,
        type,
        status: z
          .enum(["Borrador", "Programada"])
          .parse(d.status ?? "Programada"),
        priority: z.enum(["Normal", "Alta", "Crítica"]).parse(d.priority),
        assignee: str(d, "assignee"),
        due: str(d, "due"),
        requiresDowntime: !!d.requiresDowntime,
        tasks,
        answers: tasks.map((t) => ({
          taskId: t.id,
          result: "Pendiente",
          note: "",
        })),
        planIds: plans.map((p) => p.id),
        templateVersion:
          plans.map((p) => `v${p.templateVersion}`).join(", ") ||
          "Checklist específico",
        notes: str(d, "description"),
        parts: "",
        cost: 0,
        createdAt: now,
        startedAt: null,
        closedAt: null,
        closeHours: null,
        closedBy: "",
        waitReason: "",
        version: 1,
        snapshot: null,
      });
      entity = id;
      asset.version++;
      detail = "Orden creada sin cambiar la disponibilidad";
      break;
    }
    case "order.update": {
      need("ordenes");
      const o = s.orders.find((o) => o.id === d.id);
      if (!o || !activeOrder(o.status))
        throw Error("La orden ya está cerrada.");
      if (o.version !== d.version)
        throw Error("La orden cambió. Reabre el formulario.");
      const next = z
        .enum([
          "Borrador",
          "Programada",
          "En curso",
          "En espera",
          "Completada",
          "Cancelada",
        ])
        .parse(d.status);
      const allowed: Record<string, string[]> = {
        Borrador: ["Borrador", "Programada", "Cancelada"],
        Programada: ["Programada", "En curso", "Cancelada"],
        "En curso": ["En curso", "En espera", "Completada", "Cancelada"],
        "En espera": ["En espera", "En curso", "Cancelada"],
      };
      if (!allowed[o.status]?.includes(next))
        throw Error(
          "Transición no permitida. Inicia o reanuda la orden primero.",
        );
      const answers = z.array(answerSchema).parse(d.answers);
      if (
        answers.length !== o.tasks.length ||
        o.tasks.some(
          (t) => answers.filter((x) => x.taskId === t.id).length !== 1,
        )
      )
        throw Error("Checklist incompleto.");
      o.answers = answers;
      o.notes = str(d, "notes", false);
      o.parts = str(d, "parts", false);
      if (can(u, "costos")) o.cost = number(d, "cost");
      o.waitReason = str(d, "reason", false);
      if (["En espera", "Cancelada"].includes(next)) nonempty(o.waitReason);
      if (next === "En curso" && !o.startedAt) o.startedAt = now;
      if (next === "Completada") {
        if (
          o.answers.some(
            (x) => x.result === "No aplica" && x.note.trim().length < 5,
          )
        )
          throw Error("Justifica cada No aplica.");
        if (o.answers.some((x) => x.result === "Pendiente"))
          throw Error("Completa el checklist antes de cerrar.");
        const asset = s.assets.find((a) => a.id === o.assetId)!;
        o.closedAt = now;
        o.closeHours = hours(s, asset);
        o.closedBy = u.name;
        for (const ans of o.answers) {
          const task = o.tasks.find((t) => t.id === ans.taskId)!;
          if (ans.result === "Cumple")
            for (const p of s.plans.filter(
              (p) => o.planIds.includes(p.id) && p.task.id === ans.taskId,
            )) {
              p.baseHours = o.closeHours;
              p.baseDate = dateCO(now);
              p.evidence = o.number + " · " + u.name;
            }
          if (
            ans.result === "No cumple" &&
            !s.issues.some(
              (i) =>
                i.assetId === asset.id &&
                i.title === task.name &&
                i.status === "Abierta",
            )
          )
            s.issues.push({
              id: uid(),
              assetId: asset.id,
              title: task.name,
              severity: task.critical ? "Crítica" : "Alta",
              status: "Abierta",
              assignee: o.assignee,
              createdAt: now,
              resolvedAt: null,
              resolution: "",
              evidence: ans.note || o.number,
              author: u.id,
            });
        }
        o.snapshot = JSON.stringify({
          code: asset.code,
          brand: asset.brand,
          model: asset.model,
          number: o.number,
          at: now,
          hours: o.closeHours,
          tasks: o.tasks,
          answers: o.answers,
          assignee: o.assignee,
          closedBy: u.name,
          version: o.templateVersion,
          notes: o.notes,
          parts: o.parts,
          residual: s.issues
            .filter((i) => i.assetId === asset.id && i.status === "Abierta")
            .map((i) => i.title),
        });
      }
      o.status = next;
      o.version++;
      const asset = s.assets.find((a) => a.id === o.assetId)!;
      asset.version++;
      detail = o.number + " · " + next;
      break;
    }
    case "issue.create": {
      need("inspecciones");
      const asset = a();
      const title = str(d, "title");
      if (
        s.issues.some(
          (i) =>
            i.assetId === asset.id &&
            normalize(i.title) === normalize(title) &&
            i.status === "Abierta",
        )
      )
        throw Error("Esta falla ya está abierta.");
      s.issues.push({
        id: uid(),
        assetId: asset.id,
        title,
        severity: z.enum(["Normal", "Alta", "Crítica"]).parse(d.severity),
        status: "Abierta",
        assignee: str(d, "assignee"),
        createdAt: now,
        resolvedAt: null,
        resolution: "",
        evidence: str(d, "evidence", false),
        author: u.id,
      });
      asset.version++;
      detail = title;
      break;
    }
    case "issue.resolve": {
      const i = s.issues.find((i) => i.id === d.id);
      if (!i || i.status !== "Abierta")
        throw Error("Incidencia no disponible.");
      need(i.severity === "Crítica" ? "liberar" : "inspecciones");
      nonempty(str(d, "resolution"));
      nonempty(str(d, "evidence"));
      i.resolution = str(d, "resolution");
      i.evidence = str(d, "evidence");
      i.resolvedAt = now;
      i.status = "Resuelta";
      s.assets.find((a) => a.id === i.assetId)!.version++;
      entity = i.assetId;
      detail = "Resolución documentada: " + i.title;
      break;
    }
    case "inspection.create": {
      need("inspecciones");
      const asset = a();
      const answers = z
        .array(
          z.object({
            name: z.string(),
            result: z.enum(["Cumple", "No cumple", "No aplica"]),
            critical: z.boolean(),
            note: z.string(),
          }),
        )
        .min(1)
        .parse(d.answers);
      if (
        answers.some((x) => x.result !== "Cumple" && x.note.trim().length < 5)
      )
        throw Error("Justifica los ítems no conformes o no aplicables.");
      s.inspections.push({
        id: uid(),
        assetId: asset.id,
        at: now,
        author: u.id,
        answers,
        notes: str(d, "notes", false),
      });
      for (const ans of answers.filter((x) => x.result === "No cumple"))
        if (
          !s.issues.some(
            (i) =>
              i.assetId === asset.id &&
              i.title === ans.name &&
              i.status === "Abierta",
          )
        )
          s.issues.push({
            id: uid(),
            assetId: asset.id,
            title: ans.name,
            severity: ans.critical ? "Crítica" : "Alta",
            status: "Abierta",
            assignee: u.name,
            createdAt: now,
            resolvedAt: null,
            resolution: "",
            evidence: ans.note,
            author: u.id,
          });
      asset.version++;
      detail =
        "Inspección registrada · " +
        answers.filter((x) => x.result === "No cumple").length +
        " hallazgos";
      break;
    }
    case "pending.save": {
      need("ordenes");
      const old = s.pending.find((p) => p.id === d.id);
      if (old) {
        old.status = z.enum(["Pendiente", "Resuelto"]).parse(d.status);
        old.reason = str(d, "reason", false);
      } else
        s.pending.push({
          id: uid(),
          assetId: d.assetId ? str(d, "assetId") : null,
          title: str(d, "title"),
          assignee: str(d, "assignee"),
          due: str(d, "due"),
          status: "Pendiente",
          reason: str(d, "reason", false),
          createdAt: now,
        });
      detail = "Pendiente actualizado";
      break;
    }
    case "attachment.add": {
      need("archivos");
      const asset = a();
      const row = attachmentSchema.parse({ ...d, id: uid(), createdAt: now });
      if (row.classification === "Financiero") need("costos");
      if (row.classification === "Personal") need("contactos");
      if (
        s.attachments.filter(
          (f) => f.assetId === asset.id && f.mime === "image/jpeg",
        ).length >= 30 &&
        row.mime === "image/jpeg"
      )
        throw Error("Máximo 30 fotos por equipo.");
      s.attachments.push(row);
      asset.version++;
      detail = "Archivo añadido · " + row.classification;
      break;
    }
    case "archive":
    case "restore": {
      need("archivar");
      const kind = z.enum(["assets", "clients", "sites"]).parse(d.kind);
      const row = s[kind].find((x) => x.id === d.id);
      if (!row) throw Error("Registro no encontrado.");
      if (c.type === "archive") {
        nonempty(str(d, "reason"));
        if (
          kind === "assets" &&
          (s.orders.some(
            (o) => o.assetId === row.id && activeOrder(o.status),
          ) ||
            s.issues.some(
              (i) => i.assetId === row.id && i.status === "Abierta",
            ) ||
            s.transfers.some((t) => t.assetId === row.id && !t.receivedAt))
        )
          throw Error(
            "Resuelve órdenes, fallas y traslados antes de archivar.",
          );
        if (
          kind === "sites" &&
          (s.assets.some((a) => !a.archived && a.siteId === row.id) ||
            s.transfers.some((t) => !t.receivedAt && t.toId === row.id))
        )
          throw Error("La sede tiene equipos o traslados activos.");
        if (
          kind === "clients" &&
          s.sites.some((t) => !t.archived && t.clientId === row.id)
        )
          throw Error("Archiva primero las sedes del cliente.");
      } else {
        if (
          kind === "sites" &&
          !s.clients.some(
            (x) =>
              x.id === (row as z.infer<typeof siteSchema>).clientId &&
              !x.archived,
          )
        )
          throw Error("Restaura primero el cliente.");
        if (kind === "assets") {
          const asset = row as Asset;
          if (
            asset.siteId &&
            !s.sites.some((x) => x.id === asset.siteId && !x.archived)
          )
            throw Error("Restaura primero la sede.");
        }
      }
      row.archived = c.type === "archive";
      row.version++;
      detail =
        c.type === "archive" ? str(d, "reason") : "Restaurado desde papelera";
      break;
    }
    case "user.save": {
      admin();
      const old = s.users.find((x) => x.id === d.id);
      if (old?.id === u.id)
        throw Error("No puedes modificar tus propios permisos.");
      if (old?.role === "Propietario")
        throw Error("Usa transferencia de propiedad.");
      const row = userSchema.parse({
        ...d,
        id: old?.id ?? uid(),
        invited: old?.invited ?? true,
      });
      if (row.role === "Propietario")
        throw Error("Usa transferencia de propiedad.");
      if (
        (row.role === "Administrador" || old?.role === "Administrador") &&
        u.role !== "Propietario"
      )
        throw Error("Solo el propietario gestiona administradores.");
      if (
        s.users.some(
          (x) =>
            x.id !== row.id &&
            x.email.toLowerCase() === row.email.toLowerCase(),
        )
      )
        throw Error("Correo ya registrado.");
      if (old) s.users[s.users.indexOf(old)] = row;
      else s.users.push(row);
      entity = row.id;
      detail = "Perfil de demostración actualizado";
      break;
    }
    case "user.accept": {
      admin();
      const target = s.users.find((x) => x.id === d.id);
      if (!target) throw Error("Usuario inexistente.");
      target.invited = false;
      detail = "Aceptación simulada de invitación";
      break;
    }
    case "user.transfer": {
      if (u.role !== "Propietario") throw Error("Solo el propietario.");
      const target = s.users.find(
        (x) =>
          x.id === d.id &&
          x.active &&
          !x.invited &&
          x.id !== u.id &&
          x.role !== "Soporte",
      );
      if (!target) throw Error("Selecciona un miembro activo.");
      u.role = "Administrador";
      target.role = "Propietario";
      detail = "Propiedad transferida en la demo a " + target.name;
      break;
    }
    case "settings.save": {
      admin();
      if (d.supportUntil !== undefined && u.role !== "Propietario")
        throw Error("Solo el propietario concede soporte.");
      s.settings = stateSchema.shape.settings.parse({ ...s.settings, ...d });
      detail = "Configuración actualizada";
      break;
    }
    case "alert.read": {
      need("equipos");
      const key = str(d, "id");
      if (!s.readAlerts.includes(key)) s.readAlerts.push(key);
      detail = "Aviso leído; el mantenimiento sigue pendiente";
      break;
    }
    case "mail.run": {
      admin();
      const items = alerts(s);
      for (const target of s.users.filter(
        (u) => u.active && !u.invited && can(u, "equipos"),
      )) {
        const key = `${dateCO(now)}:${target.id}:digest`;
        if (!s.mails.some((m) => m.key === key))
          s.mails.push({
            id: uid(),
            key,
            recipient: target.email,
            subject: `AlbaLift · ${items.length} avisos · ${dateCO(now)}`,
            body: items
              .map(
                (i) =>
                  `${s.assets.find((a) => a.id === i.assetId)?.code}: ${i.title}. ${i.detail}`,
              )
              .join("\n"),
            status: "Pendiente",
            attempts: 0,
            at: now,
          });
      }
      s.settings.lastRun = now;
      detail = "Resumen diario preparado · simulación sin envío";
      break;
    }
    case "mail.process": {
      admin();
      for (const m of s.mails.filter((m) =>
        ["Pendiente", "Fallido (simulado)"].includes(m.status),
      )) {
        const target = s.users.find(
          (u) =>
            u.email === m.recipient &&
            u.active &&
            !u.invited &&
            can(u, "equipos"),
        );
        m.status =
          target && !d.fail ? "Aceptado (simulado)" : "Fallido (simulado)";
        m.attempts++;
      }
      detail = d.fail
        ? "Caída del proveedor simulada"
        : "Procesamiento de correo simulado; no se enviaron mensajes";
      break;
    }
    case "queue.add": {
      const cmd = z
        .object({
          type: z.enum(["reading.add", "issue.create", "asset.condition"]),
          data: z.record(z.string(), z.unknown()),
        })
        .parse(d.command);
      need(
        cmd.type === "reading.add"
          ? "lecturas"
          : cmd.type === "issue.create"
            ? "inspecciones"
            : "editar",
      );
      const asset = s.assets.find(
        (x) => x.id === cmd.data.assetId && !x.archived,
      );
      if (!asset) throw Error("Equipo no encontrado.");
      if (!s.settings.offlineEnabled)
        throw Error("La cola sin conexión está deshabilitada.");
      if (s.queue.length >= 500)
        throw Error("La cola alcanzó su límite de 500 borradores.");
      s.queue.push({
        id: uid(),
        assetId: asset.id,
        baseVersion: asset.version,
        actor: u.id,
        command: cmd,
        at: now,
        status: "Pendiente",
        error: "",
      });
      detail = "Borrador guardado solo en este dispositivo";
      break;
    }
    case "queue.discard": {
      const q = s.queue.find((q) => q.id === d.id);
      if (!q || q.actor !== u.id)
        throw Error("Solo puedes descartar tus borradores.");
      s.queue = s.queue.filter((q) => q.id !== d.id);
      detail = "Borrador descartado por su autor";
      break;
    }
    case "queue.sync": {
      for (const q of [...s.queue].filter((q) => q.actor === u.id)) {
        const asset = s.assets.find((a) => a.id === q.assetId);
        if (!asset || asset.version !== q.baseVersion) {
          q.status = "Conflicto";
          q.error =
            "El equipo cambió desde la creación del borrador. Revisa y vuelve a registrarlo.";
          continue;
        }
        try {
          const applied = applyCommand(
            s,
            {
              type: q.command.type,
              data: { ...q.command.data, version: q.baseVersion },
            },
            u.id,
            now,
          );
          Object.assign(s, applied);
          s.queue = s.queue.filter((x) => x.id !== q.id);
        } catch (e) {
          const current = s.queue.find((x) => x.id === q.id)!;
          current.status = "Rechazado";
          current.error =
            e instanceof Error ? e.message : "No se pudo aplicar.";
        }
      }
      detail = "Cola revisada contra el estado local actual";
      break;
    }
    case "import.apply": {
      need("editar");
      const hash = str(d, "hash");
      if (s.imports.some((i) => i.hash === hash && !i.undone))
        throw Error("Este archivo ya fue importado.");
      const rows = z
        .array(
          z.object({
            code: z.string().min(1),
            brand: z.string().min(1),
            model: z.string().min(1),
            serial: z.string(),
            energy: z.enum(["GLP", "Diésel", "Eléctrico", "Otro"]),
            capacity: z.number().positive(),
            siteId: z.string(),
            reading: z.number().nonnegative(),
          }),
        )
        .min(1)
        .max(500)
        .parse(d.rows);
      const ids: string[] = [];
      for (const r of rows) {
        if (s.assets.some((a) => normalize(a.code) === normalize(r.code))) {
          if (d.duplicates === "skip") continue;
          throw Error("Código duplicado: " + r.code);
        }
        if (
          r.serial &&
          s.assets.some(
            (a) => a.serial && normalize(a.serial) === normalize(r.serial),
          )
        )
          throw Error("Serie duplicada: " + r.serial);
        if (r.siteId && !s.sites.some((t) => t.id === r.siteId && !t.archived))
          throw Error("Sede no válida: " + r.siteId);
        const id = uid(),
          segmentId = uid();
        s.assets.push({
          id,
          code: r.code,
          brand: r.brand,
          model: r.model,
          serial: r.serial,
          energy: r.energy,
          capacity: r.capacity,
          siteId: r.siteId || null,
          year: null,
          mast: "",
          height: 0,
          tires: "",
          battery: "",
          ownership: "Propio",
          supplier: "",
          purchasedAt: "",
          warranty: "",
          cost: 0,
          commercial: "Disponible",
          manualCondition: "Operativo",
          locationAt: now,
          segmentId,
          notes: "Importación de demostración",
          version: 1,
          archived: false,
        });
        s.segments.push({
          id: segmentId,
          assetId: id,
          initial: r.reading,
          accumulated: r.reading,
          at: now,
          reason: "Importación",
        });
        s.readings.push({
          id: uid(),
          assetId: id,
          segmentId,
          value: r.reading,
          observedAt: now,
          recordedAt: now,
          author: u.id,
        });
        ids.push(id);
      }
      s.imports.push({
        id: uid(),
        at: now,
        assetIds: ids,
        versions: ids.map(() => 1),
        undone: false,
        hash,
      });
      detail = ids.length + " equipos importados; línea base pendiente";
      break;
    }
    case "import.undo": {
      need("archivar");
      const batch = s.imports.find((i) => i.id === d.id && !i.undone);
      if (!batch || Date.parse(now) - Date.parse(batch.at) > 86400000)
        throw Error("La reversión está disponible durante 24 horas.");
      let conflicts = 0;
      for (let n = 0; n < batch.assetIds.length; n++) {
        const asset = s.assets.find((a) => a.id === batch.assetIds[n]);
        if (
          !asset ||
          asset.version !== batch.versions[n] ||
          s.orders.some((o) => o.assetId === asset.id) ||
          s.attachments.some((f) => f.assetId === asset.id)
        ) {
          conflicts++;
          continue;
        }
        asset.archived = true;
        asset.version++;
      }
      batch.undone = true;
      detail = `Reversión: ${batch.assetIds.length - conflicts} archivados, ${conflicts} con cambios conservados`;
      break;
    }
    default:
      throw Error("Operación desconocida: " + c.type);
  }
  // One union interval per asset: closing one cause never closes another active stop.
  for (const asset of s.assets) {
    const was = before.get(asset.id) ?? "Operativo",
      next = condition(s, asset);
    if (
      was === "Operativo" &&
      next !== "Operativo" &&
      !s.downtimes.some((x) => x.assetId === asset.id && !x.to)
    )
      s.downtimes.push({
        id: uid(),
        assetId: asset.id,
        from: now,
        to: null,
        reason: next,
      });
    if (was !== "Operativo" && next === "Operativo")
      s.downtimes
        .filter((x) => x.assetId === asset.id && !x.to)
        .forEach((x) => {
          x.to = now;
        });
  }
  if (s.settings.criticalMail)
    for (const issue of s.issues.filter(
      (i) =>
        i.severity === "Crítica" && !original.issues.some((x) => x.id === i.id),
    )) {
      for (const recipient of s.users.filter(
        (u) => u.active && !u.invited && can(u, "equipos"),
      )) {
        const key = issue.id + ":" + recipient.id;
        if (!s.mails.some((m) => m.key === key))
          s.mails.push({
            id: uid(),
            key,
            recipient: recipient.email,
            subject: "AlbaLift · falla crítica",
            body: `${s.assets.find((a) => a.id === issue.assetId)?.code}: ${issue.title}. Requiere revisión.`,
            status: "Pendiente",
            attempts: 0,
            at: now,
          });
      }
    }
  s.revision = original.revision + 1;
  log(c.type, entity, detail);
  return stateSchema.parse(s);
}
