import { createClient, type Session, type User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
export class AccessError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const cookieNames = {
  access: "albalift-access",
  refresh: "albalift-refresh",
};
export function config() {
  const parsed = z
    .object({
      SUPABASE_URL: z.url(),
      SUPABASE_ANON_KEY: z.string().min(20),
      APP_ORIGIN: z.url(),
    })
    .safeParse(process.env);
  if (!parsed.success)
    throw new AccessError(
      503,
      "La integración de prueba aún no está configurada. Usa la demo sin cuentas.",
    );
  return parsed.data;
}
export function newClient(token?: string) {
  const env = config();
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : {},
  });
}
function assertSameOrigin(request: Request) {
  const origin = new URL(config().APP_ORIGIN).origin;
  const supplied = request.headers.get("origin");
  if (
    supplied !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new AccessError(403, "Solicitud no permitida.");
}
export function assertOrigin(request: Request) {
  assertSameOrigin(request);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new AccessError(415, "Se requiere JSON.");
}
// Para subidas multipart/form-data (fotos): mismo chequeo de origen, sin
// exigir Content-Type JSON.
export function assertOriginForUpload(request: Request) {
  assertSameOrigin(request);
}
export async function readBody(request: Request) {
  const text = await request.text();
  if (text.length > 4096)
    throw new AccessError(413, "Solicitud demasiado grande.");
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AccessError(400, "Solicitud inválida.");
  }
}
export async function writeSession(session: Session) {
  const jar = await cookies();
  const secure = new URL(config().APP_ORIGIN).protocol === "https:";
  const options = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 8 * 60 * 60,
  };
  jar.set(cookieNames.access, session.access_token, options);
  jar.set(cookieNames.refresh, session.refresh_token, options);
}
export async function clearSession() {
  const jar = await cookies();
  for (const name of Object.values(cookieNames)) jar.delete(name);
}
// Verificar la sesión cuesta dos idas y vueltas a Supabase (getUser + estado de
// sesión). Una pantalla dispara varias peticiones seguidas, así que el
// resultado válido se recuerda 15 s por token; una sesión revocada deja de
// servir como máximo 15 s después.
const sessionCache = new Map<string, { user: User; until: number }>();
export async function userClient() {
  const jar = await cookies();
  const token = jar.get(cookieNames.access)?.value;
  if (!token) throw new AccessError(401, "Inicia sesión para continuar.");
  const client = newClient(token);
  const hit = sessionCache.get(token);
  if (hit && hit.until > Date.now()) return { client, token, user: hit.user };
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user)
    throw new AccessError(401, "La sesión venció. Vuelve a ingresar.");
  const active = await client.rpc("app_session_status");
  if (active.error || active.data !== true)
    throw new AccessError(403, "Sesión o acceso no disponible.");
  if (sessionCache.size > 200)
    for (const [k, v] of sessionCache) if (v.until < Date.now()) sessionCache.delete(k);
  sessionCache.set(token, { user: data.user, until: Date.now() + 15000 });
  return { client, token, user: data.user };
}
export async function activeOrgId(
  client: ReturnType<typeof newClient>,
  userId: string,
) {
  const { data, error } = await client
    .from("memberships")
    .select("org_id")
    .eq("user_id", userId)
    .eq("active", true)
    .limit(1)
    .maybeSingle();
  if (error || !data)
    throw new AccessError(403, "No hay una organización activa.");
  return data.org_id as string;
}
// Las operaciones MFA necesitan la sesión interna del SDK. Solo se hidrata si el token sigue vigente.
export async function mfaClient() {
  const ctx = await userClient();
  const refresh = (await cookies()).get(cookieNames.refresh)?.value;
  if (!refresh) throw new AccessError(401, "Inicia sesión nuevamente.");
  const { data, error } = await ctx.client.auth.setSession({
    access_token: ctx.token,
    refresh_token: refresh,
  });
  if (error || !data.session)
    throw new AccessError(401, "Inicia sesión nuevamente.");
  return ctx.client;
}
export function publicPhotoUrl(path: string) {
  return `${config().SUPABASE_URL}/storage/v1/object/public/equipment-photos/${path}`;
}
export function reply(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export function failure(error: unknown) {
  if (error instanceof AccessError)
    return reply({ error: error.message }, error.status);
  if (error instanceof z.ZodError)
    return reply({ error: "Revisa los campos del formulario." }, 400);
  return reply(
    { error: "No se pudo completar la operación. Inténtalo nuevamente." },
    500,
  );
}
