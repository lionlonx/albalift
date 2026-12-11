import { describe, it, expect } from "vitest";
import { initialFleet } from "../lib/demo-data";
import {
  accumulated,
  parseReading,
  planState,
  searchItems,
  validateReading,
} from "../lib/domain/fleet";
describe("Lecturas y estado de la demo", () => {
  it("conserva 8500 h al cambiar de contador y luego sumar 25", () => {
    expect(
      accumulated({ reading: 25, initial: 0, accumulatedAtStart: 8500 }),
    ).toBe(8525);
  });
  it("admite coma decimal sin confundir miles", () => {
    expect(parseReading("1490,5")).toBe(1490.5);
    expect(() => parseReading("1.490")).toThrow();
    expect(() => parseReading("-3")).toThrow();
  });
  it("impide disminuir horas en el mismo segmento", () =>
    expect(() =>
      validateReading(initialFleet[0], 1400, "2026-09-22T09:00:00-05:00"),
    ).toThrow(/menor/));
  it("impide incrementos físicamente imposibles", () =>
    expect(() =>
      validateReading(initialFleet[0], 1800, "2026-09-22T09:00:00-05:00"),
    ).toThrow(/supera/));
  it("impide fechas anteriores y futuras", () => {
    expect(() =>
      validateReading(initialFleet[0], 1482, "2026-09-20T09:00:00-05:00"),
    ).toThrow(/posterior/);
    expect(() =>
      validateReading(initialFleet[0], 1483, "2026-09-23T09:00:00-05:00"),
    ).toThrow(/supera/);
  });
  it("no pone en verde información insuficiente", () =>
    expect(planState(initialFleet[6])).toBe("Sin datos"));
  it("alcanzar el umbral es vencimiento y no libera un bloqueo", () => {
    const item = { ...initialFleet[0], reading: 1500 };
    expect(planState(item)).toBe("Vencido");
    const blocked = { ...initialFleet[1], reading: 3052 };
    expect(blocked.condition).toBe("Bloqueado");
  });
  it("encuentra código sin guion y conserva ceros", () => {
    expect(searchItems(initialFleet, "MC014")).toHaveLength(1);
    expect(searchItems(initialFleet, "MC14")).toHaveLength(0);
    expect(searchItems(initialFleet, "itagui")).toHaveLength(3);
  });
});
