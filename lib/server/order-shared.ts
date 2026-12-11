import { z } from "zod";
export const statusEnum = z.enum([
  "Borrador",
  "Programada",
  "En curso",
  "En espera",
  "Completada",
  "Cancelada",
]);
export const priorityEnum = z.enum(["Baja", "Media", "Alta", "Crítica"]);
export const typeEnum = z.enum(["Preventivo", "Correctivo", "Inspección"]);
export const taskSchema = z.object({
  id: z.string(),
  name: z.string(),
  critical: z.boolean(),
});
export const answerSchema = z.object({
  taskId: z.string(),
  result: z.enum(["Pendiente", "Cumple", "No cumple", "No aplica"]),
  note: z.string().max(500),
});
export const orderFields =
  "id,number,forklift_id,title,type,status,priority,assignee,due,requires_downtime,plan_ids,tasks,answers,notes,parts,cost,started_at,closed_at,close_hours,closed_by,wait_reason,snapshot,version,created_at";
export const orderFieldsWithOrg =
  "id,number,forklift_id,title,type,status,priority,assignee,due,requires_downtime,plan_ids,tasks,answers,notes,parts,cost,started_at,closed_at,close_hours,closed_by,wait_reason,snapshot,version,created_at,org_id";
// Invariante: la orden solo avanza por transiciones conocidas; no hay
// "último escritor gana" para saltarse un estado.
export const allowedTransitions: Record<string, string[]> = {
  Borrador: ["Borrador", "Programada", "Cancelada"],
  Programada: ["Programada", "En curso", "Cancelada"],
  "En curso": ["En curso", "En espera", "Completada", "Cancelada"],
  "En espera": ["En espera", "En curso", "Cancelada"],
};
