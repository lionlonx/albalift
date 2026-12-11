import { z } from "zod";
import {
  failure,
  reply,
  userClient,
  assertOrigin,
  readBody,
  AccessError,
} from "@/lib/server/auth";
export const dynamic = "force-dynamic";
const update = z
  .object({
    name: z.string().min(1).max(120),
    taxId: z.string().max(40).default(""),
    contact: z.string().max(120).default(""),
    email: z.string().max(254).default(""),
    phone: z.string().max(40).default(""),
    version: z.number().int().min(1),
  })
  .strict();
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const { client } = await userClient();
    const { id } = await context.params;
    const input = update.parse(await readBody(request));
    const { data, error } = await client
      .from("clients")
      .update({
        name: input.name,
        tax_id: input.taxId,
        contact: input.contact,
        email: input.email,
        phone: input.phone,
        version: input.version + 1,
      })
      .eq("id", id)
      .eq("version", input.version)
      .select("id,name,tax_id,contact,email,phone,version")
      .maybeSingle();
    if (error) throw new AccessError(409, "No se pudo guardar el cliente.");
    if (!data)
      throw new AccessError(
        409,
        "Otra persona ya cambió este cliente. Vuelve a consultar la lista.",
      );
    return reply({ clients: [data], message: "Cliente actualizado." });
  } catch (error) {
    return failure(error);
  }
}
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const { client } = await userClient();
    const { id } = await context.params;
    const { data, error } = await client
      .from("clients")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new AccessError(403, "No se pudo archivar.");
    if (!data)
      throw new AccessError(404, "El cliente ya no existe o no tienes acceso.");
    return reply({ message: "Cliente archivado. Puedes restaurarlo desde Papelera." });
  } catch (error) {
    return failure(error);
  }
}
