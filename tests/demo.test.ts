import { describe, it, expect } from "vitest";
import { seed } from "../lib/demo/seed";
import {
  applyCommand,
  addCalendar,
  hours,
  condition,
  latestReading,
  taskStatus,
  stopHours,
  can,
} from "../lib/demo/engine";
import { csvCell, parseCsv, mapImport } from "../lib/demo/files";
import type { State, Command } from "../lib/demo/schema";
const now = "2026-09-22T16:00:00.000Z";
const initial = () => seed(new Date(now));
const apply = (
  s: State,
  type: string,
  data: Command["data"],
  actor = "owner",
  at = now,
) => applyCommand(s, { type, data }, actor, at);
function createOrder(s: State, assetId = "demo-1", planIds: string[] = []) {
  return apply(s, "order.create", {
    assetId,
    type: "Preventivo",
    priority: "Normal",
    assignee: "Laura Vélez",
    due: "2026-09-22",
    description: "Trabajo de prueba",
    requiresDowntime: true,
    planIds,
  });
}
function update(s: State, id: string, status: string, results?: string[]) {
  const o = s.orders.find((o) => o.id === id)!;
  return apply(s, "order.update", {
    id,
    version: o.version,
    status,
    answers: o.answers.map((a, i) => ({
      ...a,
      result: results?.[i] ?? a.result,
      note: "Verificado en prueba",
    })),
    notes: "Trabajo realizado",
    parts: "Repuesto de prueba",
    cost: 1000,
    reason: "Motivo de prueba",
  });
}
describe("AlbaLift: integridad de los recorridos de demo", () => {
  it("mantiene 8500 horas al cambiar contador y acumula 25 adicionales", () => {
    let s = initial();
    const a = s.assets[0];
    const r = latestReading(s, a)!;
    r.value = 8500;
    s = apply(s, "meter.replace", {
      assetId: a.id,
      initial: 0,
      reason: "Contador reemplazado",
    });
    expect(hours(s, s.assets[0])).toBe(8500);
    s = apply(
      s,
      "reading.add",
      { assetId: a.id, value: 25, observedAt: "2026-09-24T16:00:00.000Z" },
      "owner",
      "2026-09-24T16:00:00.000Z",
    );
    expect(hours(s, s.assets[0])).toBe(8525);
  });
  it("rechaza lectura decreciente, futura e incremento físicamente imposible", () => {
    const s = initial();
    expect(() =>
      apply(s, "reading.add", {
        assetId: "demo-1",
        value: 100,
        observedAt: now,
      }),
    ).toThrow(/continuidad/);
    expect(() =>
      apply(s, "reading.add", {
        assetId: "demo-1",
        value: 1600,
        observedAt: now,
      }),
    ).toThrow(/físicamente/);
    expect(() =>
      apply(s, "reading.add", {
        assetId: "demo-1",
        value: 1490,
        observedAt: "2030-01-01",
      }),
    ).toThrow(/futura/);
  });
  it("inserta lectura histórica sin reemplazar la actual", () => {
    const s = initial();
    const x = apply(s, "reading.add", {
      assetId: "demo-1",
      value: 1470,
      observedAt: "2026-09-18T16:00:00.000Z",
    });
    expect(latestReading(x, x.assets[0])?.value).toBe(1482);
    expect(x.readings.length).toBe(s.readings.length + 1);
  });
  it("corrige mediante evento y conserva la lectura original", () => {
    const s = initial();
    const original = latestReading(s, s.assets[0])!;
    const x = apply(s, "reading.correct", {
      assetId: "demo-1",
      value: 1483,
      observedAt: original.observedAt,
      readingId: original.id,
      reason: "Error de transcripción",
    });
    expect(x.readings.some((r) => r.id === original.id)).toBe(true);
    expect(latestReading(x, x.assets[0])?.value).toBe(1483);
    expect(x.readings.at(-1)?.corrects).toBe(original.id);
  });
  it("mes calendario respeta fin de mes y difiere de 30 días", () => {
    expect(addCalendar("2026-01-31", 1, "meses")).toBe("2026-02-28");
    expect(addCalendar("2024-01-31", 1, "meses")).toBe("2024-02-29");
    expect(addCalendar("2026-01-31", 30, "días")).toBe("2026-03-02");
  });
  it("fecha de hoy es próxima y horas alcanzadas son vencidas", () => {
    const s = initial();
    const p = s.plans[0];
    p.baseDate = "2026-06-22";
    p.baseHours = 1482;
    expect(taskStatus(s, p, now).state).toBe("Próximo");
    p.baseHours = 1232;
    expect(taskStatus(s, p, now).state).toBe("Vencido");
  });
  it("plan por horas sin lectura reciente no inventa vencimiento calendario", () => {
    const s = initial();
    s.settings.staleDays = 0;
    const p = s.plans[0];
    p.task.calendar = null;
    expect(taskStatus(s, p, now).state).toBe("Sin datos");
  });
  it("orden programada no detiene, dos intervenciones no duplican parada", () => {
    let s = createOrder(initial());
    const first = s.orders.at(-1)!;
    expect(condition(s, s.assets[0])).toBe("Operativo");
    s = update(s, first.id, "En curso");
    s = createOrder(s);
    const second = s.orders.at(-1)!;
    s = update(s, second.id, "En curso");
    expect(s.downtimes.filter((d) => d.assetId === "demo-1")).toHaveLength(1);
    s = update(s, first.id, "Completada", ["Cumple"]);
    expect(condition(s, s.assets[0])).toBe("En intervención");
    expect(s.downtimes.find((d) => d.assetId === "demo-1")?.to).toBeNull();
    s = update(s, second.id, "Completada", ["Cumple"]);
    expect(condition(s, s.assets[0])).toBe("Operativo");
    expect(s.downtimes.find((d) => d.assetId === "demo-1")?.to).toBe(now);
    expect(stopHours(s, "demo-1", now)).toBe(0);
  });
  it("cierre parcial renueva únicamente tareas cumplidas e inmoviliza checklist cerrado", () => {
    let s = initial();
    const plans = s.plans.filter((p) => p.assetId === "demo-1");
    const before = structuredClone(plans);
    s = createOrder(
      s,
      "demo-1",
      plans.map((p) => p.id),
    );
    const order = s.orders.at(-1)!;
    s = update(s, order.id, "En curso");
    s = update(s, order.id, "Completada", ["Cumple", "No aplica"]);
    expect(s.plans.find((p) => p.id === plans[0].id)?.baseHours).toBe(1482);
    expect(s.plans.find((p) => p.id === plans[1].id)?.baseHours).toBe(
      before[1].baseHours,
    );
    expect(s.orders.at(-1)?.snapshot).toContain("MC-014");
    expect(() => update(s, order.id, "En curso")).toThrow(/cerrada/);
  });
  it("evita dos órdenes activas de la misma tarea", () => {
    let s = initial();
    const id = s.plans[0].id;
    s = createOrder(s, "demo-1", [id]);
    expect(() => createOrder(s, "demo-1", [id])).toThrow(/activa/);
  });
  it("inspección crítica bloquea, cierre de OT no libera, liberación exige evidencia y permiso", () => {
    let s = apply(
      initial(),
      "inspection.create",
      {
        assetId: "demo-1",
        answers: [
          {
            name: "Frenos",
            result: "No cumple",
            critical: true,
            note: "Falla al frenar",
          },
        ],
        notes: "",
      },
      "advisor",
    );
    expect(condition(s, s.assets[0])).toBe("Bloqueado");
    s = createOrder(s);
    const o = s.orders.at(-1)!;
    s = update(s, o.id, "En curso");
    s = update(s, o.id, "Completada", ["Cumple"]);
    expect(condition(s, s.assets[0])).toBe("Bloqueado");
    const issue = s.issues.at(-1)!;
    expect(() =>
      apply(
        s,
        "issue.resolve",
        { id: issue.id, resolution: "Reparada", evidence: "Verificada" },
        "advisor",
      ),
    ).toThrow(/permiso/);
    expect(() =>
      apply(s, "issue.resolve", {
        id: issue.id,
        resolution: "Reparada",
        evidence: "",
      }),
    ).toThrow();
    s = apply(s, "issue.resolve", {
      id: issue.id,
      resolution: "Causa corregida",
      evidence: "Ensayo documentado",
    });
    expect(condition(s, s.assets[0])).toBe("Operativo");
  });
  it("traslado conserva origen hasta confirmar recepción", () => {
    let s = initial();
    const old = s.assets[0].siteId;
    s = apply(s, "transfer.start", {
      assetId: "demo-1",
      toId: "site-1",
      reason: "Traslado de prueba",
    });
    expect(s.assets[0].siteId).toBe(old);
    expect(() =>
      apply(s, "transfer.start", {
        assetId: "demo-1",
        toId: "site-2",
        reason: "Duplicado",
      }),
    ).toThrow(/tránsito/);
    s = apply(s, "transfer.receive", { assetId: "demo-1" });
    expect(s.assets[0].siteId).toBe("site-1");
    expect(s.transfers.at(-1)?.receivedAt).toBe(now);
  });
  it("comandos detectan versión desactualizada", () => {
    const s = initial();
    expect(() =>
      apply(s, "reading.add", {
        assetId: "demo-1",
        version: 900,
        value: 1490,
        observedAt: now,
      }),
    ).toThrow(/Conflicto/);
  });
  it("cola aplica una sola vez y conserva conflictos", () => {
    let s = initial();
    const command = {
      type: "reading.add",
      data: { assetId: "demo-1", value: 1490, observedAt: now },
    };
    s = apply(s, "queue.add", { command });
    s = apply(s, "queue.sync", {});
    expect(hours(s, s.assets[0])).toBe(1490);
    expect(s.queue).toHaveLength(0);
    s = apply(s, "queue.sync", {});
    expect(s.readings.filter((r) => r.assetId === "demo-1")).toHaveLength(4);
    s = apply(s, "queue.add", {
      command: {
        type: "asset.condition",
        data: {
          assetId: "demo-1",
          condition: "Fuera de servicio",
          reason: "Revisión pendiente",
        },
      },
    });
    s = apply(s, "meter.replace", {
      assetId: "demo-1",
      initial: 0,
      reason: "Contador nuevo",
    });
    s = apply(s, "queue.sync", {});
    expect(s.queue[0].status).toBe("Conflicto");
  });
  it("revocar permisos impide aplicar cola antigua", () => {
    let s = initial();
    s = apply(
      s,
      "queue.add",
      {
        command: {
          type: "reading.add",
          data: { assetId: "demo-1", value: 1490, observedAt: now },
        },
      },
      "advisor",
    );
    s.users.find((u) => u.id === "advisor")!.permissions = [];
    s = apply(s, "queue.sync", {}, "advisor");
    expect(s.queue[0].status).toBe("Rechazado");
    expect(hours(s, s.assets[0])).toBe(1482);
  });
  it("importación es atómica, idempotente y reversión conserva cambios", () => {
    const row = {
      code: "MC-101",
      brand: "Toyota",
      model: "A",
      serial: "IMPORT-1",
      energy: "GLP",
      capacity: 2500,
      siteId: "site-0",
      reading: 100,
    };
    let s = initial();
    expect(() =>
      apply(s, "import.apply", {
        hash: "hash1",
        rows: [row, { ...row, code: "MC-102" }],
      }),
    ).toThrow(/Serie duplicada/);
    expect(s.assets).toHaveLength(12);
    s = apply(s, "import.apply", { hash: "hash1", rows: [row] });
    expect(() =>
      apply(s, "import.apply", { hash: "hash1", rows: [row] }),
    ).toThrow(/ya fue/);
    const imported = s.assets.at(-1)!;
    s = apply(s, "asset.condition", {
      assetId: imported.id,
      condition: "Fuera de servicio",
      reason: "Dato actualizado",
    });
    s = apply(s, "import.undo", { id: s.imports[0].id });
    expect(s.assets.at(-1)?.archived).toBe(false);
    expect(s.audit[0].detail).toContain("1 con cambios conservados");
  });
  it("correo simulado deduplica y revalida destinatarios", () => {
    let s = apply(initial(), "mail.run", {});
    const count = s.mails.length;
    s = apply(s, "mail.run", {});
    expect(s.mails).toHaveLength(count);
    s.users.find((u) => u.id === "advisor")!.active = false;
    s = apply(s, "mail.process", { fail: false });
    expect(
      s.mails.find((m) => m.recipient === "andres@example.invalid")?.status,
    ).toBe("Fallido (simulado)");
  });
  it("mantiene un propietario y no permite autoescalada", () => {
    const s = initial();
    expect(() =>
      apply(s, "user.save", { ...s.users[2], role: "Propietario" }, "advisor"),
    ).toThrow();
    expect(() => apply(s, "user.save", { ...s.users[0] }, "owner")).toThrow(
      /propios/,
    );
    const x = apply(s, "user.transfer", { id: "admin" });
    expect(x.users.filter((u) => u.role === "Propietario")).toHaveLength(1);
    expect(x.users.find((u) => u.id === "owner")?.role).toBe("Administrador");
    expect(
      can(
        x.users.find((u) => u.id === "support"),
        "equipos",
      ),
    ).toBe(false);
  });
  it("CSV conserva comillas y ceros e impide fórmulas exportadas", () => {
    expect(parseCsv('codigo;marca\r\n"MC-001";"A;B"')).toEqual([
      ["codigo", "marca"],
      ["MC-001", "A;B"],
    ]);
    expect(csvCell("=SUM(A1)")).toBe('"\'=SUM(A1)"');
    expect(csvCell(" @foo")).toBe('"\' @foo"');
    expect(csvCell("0012")).toBe('"0012"');
  });
  it("preview marca sede desconocida sin resolverla por parecido", () => {
    const rows = mapImport(
      [
        [
          "MC-001",
          "Toyota",
          "A",
          "001",
          "GLP",
          "2500",
          "sede-no-existe",
          "100",
        ],
      ],
      Object.fromEntries(
        [
          "codigo",
          "marca",
          "modelo",
          "serie",
          "energia",
          "capacidad_kg",
          "sede_id",
          "horometro",
        ].map((x, i) => [x, i]),
      ),
      initial(),
    );
    expect(rows[0].errors).toContain("sede_id no coincide");
    expect(rows[0].data.serial).toBe("001");
  });
});
