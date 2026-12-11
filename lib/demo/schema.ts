import { z } from "zod";
const text = z.string().max(4000);
const id = z.string().min(1).max(100);
const num = z.number().finite().nonnegative();
const base = {
  id,
  version: z.number().int().positive(),
  archived: z.boolean(),
};
export const roles = [
  "Propietario",
  "Administrador",
  "Asesor",
  "Soporte",
] as const;
export const permissions = [
  "equipos",
  "editar",
  "lecturas",
  "traslados",
  "ordenes",
  "inspecciones",
  "liberar",
  "archivos",
  "costos",
  "contactos",
  "exportar",
  "archivar",
] as const;
export type Permission = (typeof permissions)[number];
export const userSchema = z.object({
  id,
  name: text,
  email: z.email(),
  role: z.enum(roles),
  profile: z.enum(["Consulta", "Operativo", "Supervisor"]),
  permissions: z.array(z.enum(permissions)),
  active: z.boolean(),
  invited: z.boolean(),
});
export const clientSchema = z.object({
  ...base,
  name: text.min(1),
  taxId: text,
  contact: text,
  email: text,
  phone: text,
});
export const siteSchema = z.object({
  ...base,
  clientId: id,
  name: text.min(1),
  address: text,
  city: text,
  lat: z.number().min(-90).max(90).nullable(),
  lon: z.number().min(-180).max(180).nullable(),
  verifiedAt: text,
});
export const assetSchema = z.object({
  ...base,
  code: text.min(1),
  brand: text.min(1),
  model: text.min(1),
  serial: text,
  year: z.number().int().min(1950).max(2100).nullable(),
  energy: z.enum(["GLP", "Diésel", "Eléctrico", "Otro"]),
  capacity: num,
  mast: text,
  height: num,
  tires: text,
  battery: text,
  ownership: z.enum(["Propio", "Tercero"]),
  supplier: text,
  purchasedAt: text,
  warranty: text,
  cost: num,
  commercial: z.enum(["Disponible", "Asignado", "Vendido", "Dado de baja"]),
  manualCondition: z.enum(["Operativo", "Fuera de servicio"]),
  siteId: id.nullable(),
  locationAt: text,
  segmentId: id,
  notes: text,
});
export const segmentSchema = z.object({
  id,
  assetId: id,
  initial: num,
  accumulated: num,
  at: text,
  reason: text,
});
export const readingSchema = z.object({
  id,
  assetId: id,
  segmentId: id,
  value: num,
  observedAt: text,
  recordedAt: text,
  author: id,
  corrects: id.optional(),
  reason: text.optional(),
});
export const taskSchema = z.object({
  id,
  name: text.min(1),
  hours: num.nullable(),
  calendar: num.nullable(),
  unit: z.enum(["días", "meses"]),
  critical: z.boolean(),
});
export const templateSchema = z.object({
  id,
  name: text.min(1),
  version: z.number().int().positive(),
  energy: text,
  source: text,
  approvedBy: text,
  tasks: z.array(taskSchema).min(1),
});
export const planSchema = z.object({
  id,
  assetId: id,
  templateId: id,
  templateVersion: z.number(),
  task: taskSchema,
  baseHours: num.nullable(),
  baseDate: text.nullable(),
  evidence: text,
});
export const answerSchema = z.object({
  taskId: id,
  result: z.enum(["Pendiente", "Cumple", "No cumple", "No aplica"]),
  note: text,
});
export const orderSchema = z.object({
  id,
  number: text,
  assetId: id,
  type: z.enum(["Preventivo", "Correctivo", "Inspección"]),
  status: z.enum([
    "Borrador",
    "Programada",
    "En curso",
    "En espera",
    "Completada",
    "Cancelada",
  ]),
  priority: z.enum(["Normal", "Alta", "Crítica"]),
  assignee: text,
  due: text,
  requiresDowntime: z.boolean(),
  tasks: z.array(taskSchema),
  answers: z.array(answerSchema),
  planIds: z.array(id),
  templateVersion: text,
  notes: text,
  parts: text,
  cost: num,
  createdAt: text,
  startedAt: text.nullable(),
  closedAt: text.nullable(),
  closeHours: num.nullable(),
  closedBy: text,
  waitReason: text,
  version: z.number().int().positive(),
  snapshot: z.string().max(1000000).nullable(),
});
export const issueSchema = z.object({
  id,
  assetId: id,
  title: text,
  severity: z.enum(["Normal", "Alta", "Crítica"]),
  status: z.enum(["Abierta", "Resuelta"]),
  assignee: text,
  createdAt: text,
  resolvedAt: text.nullable(),
  resolution: text,
  evidence: text,
  author: id,
});
export const inspectionSchema = z.object({
  id,
  assetId: id,
  at: text,
  author: id,
  answers: z.array(
    z.object({
      name: text,
      result: z.enum(["Cumple", "No cumple", "No aplica"]),
      critical: z.boolean(),
      note: text,
    }),
  ),
  notes: text,
});
export const transferSchema = z.object({
  id,
  assetId: id,
  fromId: id.nullable(),
  toId: id,
  fromName: text,
  toName: text,
  startedAt: text,
  receivedAt: text.nullable(),
  reason: text,
  author: id,
});
export const downtimeSchema = z.object({
  id,
  assetId: id,
  from: text,
  to: text.nullable(),
  reason: text,
});
export const pendingSchema = z.object({
  id,
  assetId: id.nullable(),
  title: text,
  assignee: text,
  due: text,
  status: z.enum(["Pendiente", "Resuelto"]),
  reason: text,
  createdAt: text,
});
export const attachmentSchema = z.object({
  id,
  assetId: id,
  name: text,
  mime: z.enum(["image/jpeg", "application/pdf"]),
  data: z.string().max(15000000),
  classification: z.enum(["Operativo", "Personal", "Financiero"]),
  expires: text,
  createdAt: text,
  size: num,
});
export const auditSchema = z.object({
  id,
  at: text,
  author: text,
  action: text,
  entityId: text,
  detail: text,
});
export const mailSchema = z.object({
  id,
  key: text,
  recipient: text,
  subject: text,
  body: text,
  status: z.enum(["Pendiente", "Aceptado (simulado)", "Fallido (simulado)"]),
  attempts: num,
  at: text,
});
export const commandSchema = z.object({
  type: z.string().min(1),
  data: z.record(z.string(), z.unknown()),
});
export type Command = z.infer<typeof commandSchema>;
export const queueSchema = z.object({
  id,
  assetId: id,
  baseVersion: z.number(),
  actor: id,
  command: commandSchema,
  at: text,
  status: z.enum(["Pendiente", "Conflicto", "Rechazado"]),
  error: text,
});
export const importSchema = z.object({
  id,
  at: text,
  assetIds: z.array(id),
  versions: z.array(z.number()),
  undone: z.boolean(),
  hash: text,
});
export const stateSchema = z.object({
  schema: z.literal(2),
  revision: z.number().int().nonnegative(),
  users: z.array(userSchema).max(30),
  clients: z.array(clientSchema).max(500),
  sites: z.array(siteSchema).max(500),
  assets: z.array(assetSchema).max(500),
  segments: z.array(segmentSchema),
  readings: z.array(readingSchema),
  templates: z.array(templateSchema),
  plans: z.array(planSchema),
  orders: z.array(orderSchema),
  issues: z.array(issueSchema),
  inspections: z.array(inspectionSchema),
  transfers: z.array(transferSchema),
  downtimes: z.array(downtimeSchema),
  pending: z.array(pendingSchema),
  attachments: z.array(attachmentSchema).max(1000),
  audit: z.array(auditSchema),
  mails: z.array(mailSchema),
  queue: z.array(queueSchema).max(500),
  imports: z.array(importSchema),
  readAlerts: z.array(text),
  settings: z.object({
    company: text,
    nearHours: num,
    nearDays: num,
    staleDays: num,
    digestTime: text,
    criticalMail: z.boolean(),
    offlineEnabled: z.boolean(),
    lastRun: text,
    supportUntil: text,
  }),
});
export type State = z.infer<typeof stateSchema>;
export type Asset = z.infer<typeof assetSchema>;
export type Site = z.infer<typeof siteSchema>;
export type User = z.infer<typeof userSchema>;
export type Plan = z.infer<typeof planSchema>;
export type Order = z.infer<typeof orderSchema>;
export type Template = z.infer<typeof templateSchema>;
export type Task = z.infer<typeof taskSchema>;
export type Attachment = z.infer<typeof attachmentSchema>;
export type ImportRow = {
  code: string;
  brand: string;
  model: string;
  serial: string;
  energy: string;
  capacity: number;
  siteId: string;
  reading: number;
};
