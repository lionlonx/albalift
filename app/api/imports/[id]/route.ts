import {
  failure,
  reply,
  userClient,
  assertOrigin,
  AccessError,
} from "@/lib/server/auth";
export const dynamic = "force-dynamic";
// Deshacer archiva solo los equipos importados que no cambiaron (version 1)
// dentro de las 24 h; los modificados se conservan y se informan.
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertOrigin(request);
    const { client } = await userClient();
    const { id } = await context.params;
    const { data: batch } = await client
      .from("import_batches")
      .select("id,forklift_ids,created_at,undone_at")
      .eq("id", id)
      .maybeSingle();
    if (!batch) throw new AccessError(404, "La importación ya no existe.");
    if (batch.undone_at) throw new AccessError(409, "Esta importación ya se deshizo.");
    if (Date.now() - Date.parse(batch.created_at) > 24 * 3600 * 1000)
      throw new AccessError(409, "La reversión solo está disponible durante 24 horas.");
    const { data: archived, error } = await client
      .from("forklifts")
      .update({ archived_at: new Date().toISOString() })
      .in("id", batch.forklift_ids as string[])
      .eq("version", 1)
      .is("archived_at", null)
      .select("id");
    if (error) throw new AccessError(403, "No se pudo deshacer la importación.");
    await client.from("import_batches").update({ undone_at: new Date().toISOString() }).eq("id", id);
    const kept = (batch.forklift_ids as string[]).length - (archived?.length ?? 0);
    return reply({
      message: `${archived?.length ?? 0} equipos archivados${kept ? `; ${kept} se conservaron por tener cambios posteriores` : ""}.`,
    });
  } catch (error) {
    return failure(error);
  }
}
