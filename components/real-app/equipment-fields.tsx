"use client";
import { z } from "zod";
export const energyEnum = z.enum(["GLP", "Diésel", "Eléctrico", "Otro"]);
export const ownershipEnum = z.enum(["Propio", "Tercero"]);
export const commercialEnum = z.enum([
  "Disponible",
  "Asignado",
  "Vendido",
  "Dado de baja",
]);
export const conditionEnum = z.enum(["Operativo", "Fuera de servicio"]);
export const equipmentSchema = z.object({
  id: z.string(),
  code: z.string(),
  brand: z.string(),
  model: z.string(),
  serial: z.string(),
  year: z.number().nullable(),
  energy: energyEnum,
  capacity: z.number().nullable(),
  mast: z.string(),
  tires: z.string(),
  battery: z.string(),
  ownership: ownershipEnum,
  supplier: z.string(),
  purchased_at: z.string().nullable(),
  warranty: z.string(),
  cost: z.number().nullable(),
  commercial: commercialEnum,
  condition: conditionEnum,
  notes: z.string(),
  site_id: z.string().nullable(),
  photo_url: z.string().nullable(),
  hours_accumulated: z.number(),
  last_reading_at: z.string().nullable().optional(),
  version: z.number(),
});
export const siteSchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string().optional(),
  city: z.string().optional(),
  client_id: z.string().nullable().optional(),
  lat: z.number().nullable().optional(),
  lon: z.number().nullable().optional(),
});
export type Equipment = z.infer<typeof equipmentSchema>;
export type Site = z.infer<typeof siteSchema>;
export type FormState = {
  code: string;
  brand: string;
  model: string;
  serial: string;
  year: string;
  energy: z.infer<typeof energyEnum>;
  capacity: string;
  mast: string;
  tires: string;
  battery: string;
  ownership: z.infer<typeof ownershipEnum>;
  supplier: string;
  purchasedAt: string;
  warranty: string;
  cost: string;
  commercial: z.infer<typeof commercialEnum>;
  condition: z.infer<typeof conditionEnum>;
  notes: string;
  siteId: string;
};
export const emptyForm: FormState = {
  code: "",
  brand: "",
  model: "",
  serial: "",
  year: "",
  energy: "GLP",
  capacity: "",
  mast: "",
  tires: "",
  battery: "",
  ownership: "Propio",
  supplier: "",
  purchasedAt: "",
  warranty: "",
  cost: "",
  commercial: "Disponible",
  condition: "Operativo",
  notes: "",
  siteId: "",
};
export function toPayload(f: FormState) {
  return {
    code: f.code,
    brand: f.brand,
    model: f.model,
    serial: f.serial,
    year: f.year ? Number(f.year) : null,
    energy: f.energy,
    capacity: f.capacity ? Number(f.capacity) : null,
    mast: f.mast,
    tires: f.tires,
    battery: f.battery,
    ownership: f.ownership,
    supplier: f.supplier,
    purchasedAt: f.purchasedAt || null,
    warranty: f.warranty,
    cost: f.cost ? Number(f.cost) : null,
    commercial: f.commercial,
    condition: f.condition,
    notes: f.notes,
    siteId: f.siteId || null,
  };
}
export function fromEquipment(e: Equipment): FormState {
  return {
    code: e.code,
    brand: e.brand,
    model: e.model,
    serial: e.serial,
    year: e.year?.toString() ?? "",
    energy: e.energy,
    capacity: e.capacity?.toString() ?? "",
    mast: e.mast,
    tires: e.tires,
    battery: e.battery,
    ownership: e.ownership,
    supplier: e.supplier,
    purchasedAt: e.purchased_at ?? "",
    warranty: e.warranty,
    cost: e.cost?.toString() ?? "",
    commercial: e.commercial,
    condition: e.condition,
    notes: e.notes,
    siteId: e.site_id ?? "",
  };
}
export function EquipmentFields({
  idPrefix,
  form,
  setForm,
  sites,
}: {
  idPrefix: string;
  form: FormState;
  setForm: (f: FormState) => void;
  sites: Site[];
}) {
  return (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-code`}>Código</label>
        <input
          id={`${idPrefix}-code`}
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value })}
          placeholder="MC-001"
          required
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-brand`}>Marca</label>
        <input
          id={`${idPrefix}-brand`}
          value={form.brand}
          onChange={(e) => setForm({ ...form, brand: e.target.value })}
          required
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-model`}>Modelo</label>
        <input
          id={`${idPrefix}-model`}
          value={form.model}
          onChange={(e) => setForm({ ...form, model: e.target.value })}
          required
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-serial`}>Serie</label>
        <input
          id={`${idPrefix}-serial`}
          value={form.serial}
          onChange={(e) => setForm({ ...form, serial: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-year`}>Año</label>
        <input
          id={`${idPrefix}-year`}
          type="number"
          value={form.year}
          onChange={(e) => setForm({ ...form, year: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-energy`}>Energía</label>
        <select
          id={`${idPrefix}-energy`}
          value={form.energy}
          onChange={(e) =>
            setForm({ ...form, energy: e.target.value as FormState["energy"] })
          }
        >
          {energyEnum.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-capacity`}>Capacidad (kg)</label>
        <input
          id={`${idPrefix}-capacity`}
          type="number"
          value={form.capacity}
          onChange={(e) => setForm({ ...form, capacity: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-mast`}>Mástil</label>
        <input
          id={`${idPrefix}-mast`}
          value={form.mast}
          onChange={(e) => setForm({ ...form, mast: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-tires`}>Llantas</label>
        <input
          id={`${idPrefix}-tires`}
          value={form.tires}
          onChange={(e) => setForm({ ...form, tires: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-battery`}>Batería</label>
        <input
          id={`${idPrefix}-battery`}
          value={form.battery}
          onChange={(e) => setForm({ ...form, battery: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-ownership`}>Propiedad</label>
        <select
          id={`${idPrefix}-ownership`}
          value={form.ownership}
          onChange={(e) =>
            setForm({
              ...form,
              ownership: e.target.value as FormState["ownership"],
            })
          }
        >
          {ownershipEnum.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-supplier`}>Proveedor</label>
        <input
          id={`${idPrefix}-supplier`}
          value={form.supplier}
          onChange={(e) => setForm({ ...form, supplier: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-purchasedAt`}>Fecha de compra</label>
        <input
          id={`${idPrefix}-purchasedAt`}
          type="date"
          value={form.purchasedAt}
          onChange={(e) => setForm({ ...form, purchasedAt: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-warranty`}>Garantía</label>
        <input
          id={`${idPrefix}-warranty`}
          value={form.warranty}
          onChange={(e) => setForm({ ...form, warranty: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-cost`}>Costo (COP)</label>
        <input
          id={`${idPrefix}-cost`}
          type="number"
          value={form.cost}
          onChange={(e) => setForm({ ...form, cost: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-commercial`}>Estado comercial</label>
        <select
          id={`${idPrefix}-commercial`}
          value={form.commercial}
          onChange={(e) =>
            setForm({
              ...form,
              commercial: e.target.value as FormState["commercial"],
            })
          }
        >
          {commercialEnum.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-condition`}>Condición</label>
        <select
          id={`${idPrefix}-condition`}
          value={form.condition}
          onChange={(e) =>
            setForm({
              ...form,
              condition: e.target.value as FormState["condition"],
            })
          }
        >
          {conditionEnum.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-site`}>Sede</label>
        <select
          id={`${idPrefix}-site`}
          value={form.siteId}
          onChange={(e) => setForm({ ...form, siteId: e.target.value })}
        >
          <option value="">Sin sede asignada</option>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field span-2">
        <label htmlFor={`${idPrefix}-notes`}>Notas</label>
        <textarea
          id={`${idPrefix}-notes`}
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
          rows={3}
        />
      </div>
    </>
  );
}
