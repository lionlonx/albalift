import { z } from "zod";
export const templateTask = z.object({
  id: z.string(),
  name: z.string().min(1).max(120),
  hours: z.number().int().positive().nullable(),
  days: z.number().int().positive().nullable(),
  critical: z.boolean(),
});
export const templateInput = z
  .object({
    name: z.string().min(1).max(120),
    energy: z.enum(["Todos", "GLP", "Diésel", "Eléctrico", "Otro"]).default("Todos"),
    source: z.string().max(300).default(""),
    approvedBy: z.string().max(120).default(""),
    tasks: z.array(templateTask).min(1).max(30),
  })
  .strict();
