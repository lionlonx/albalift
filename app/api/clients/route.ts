import { z } from "zod";
import {
  failure,
  reply,
  userClient,
  activeOrgId,
  assertOrigin,
  readBody,
  AccessError,
} from "@/lib/server/auth";
export const dynamic = "force-dynamic";
const clientInput = z
  .object({
    name: z.string().min(1).max(120),
    taxId: z.string().max(40).default(""),
    contact: z.string().max(120).default(""),
    email: z.string().max(254).default(""),
    phone: z.string().max(40).default(""),
  })
  .strict();
export async function GET() {
  try {
    const { client: db } = await userClient();
    const { data, error } = await db
      .from("clients")
      .select("id,name,tax_id,contact,email,phone,version")
      .is("archived_at", null)
      .limit(200);
    if (error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ clients: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const { client: db, user } = await userClient();
    const input = clientInput.parse(await readBody(request));
    const org = await activeOrgId(db, user.id);
    const { data, error } = await db
      .from("clients")
      .insert({
        org_id: org,
        name: input.name,
        tax_id: input.taxId,
        contact: input.contact,
        email: input.email,
        phone: input.phone,
      })
      .select("id,name,tax_id,contact,email,phone,version")
      .single();
    if (error)
      throw new AccessError(
        409,
        `No se pudo crear el cliente: ${error.message} (${error.code ?? "sin código"})`,
      );
    return reply({ clients: [data], message: "Cliente creado." });
  } catch (error) {
    return failure(error);
  }
}
