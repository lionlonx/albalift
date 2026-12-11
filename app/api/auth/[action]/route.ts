import { z } from "zod";
import {
  AccessError,
  assertOrigin,
  clearSession,
  config,
  failure,
  mfaClient,
  newClient,
  readBody,
  reply,
  userClient,
  writeSession,
} from "@/lib/server/auth";
export const dynamic = "force-dynamic";
const credentials = z
  .object({ email: z.email().max(254), password: z.string().min(1).max(256) })
  .strict();
export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  try {
    assertOrigin(request);
    const { action } = await context.params;
    const body = await readBody(request);
    if (action === "login") {
      const input = credentials.parse(body);
      const client = newClient();
      const result = await client.auth.signInWithPassword(input);
      if (result.error || !result.data.session)
        throw new AccessError(401, "No pudimos iniciar sesión con esos datos.");
      const registered = await client.rpc("app_register_session");
      if (registered.error) {
        await client.auth.signOut({ scope: "local" });
        throw new AccessError(
          403,
          "No hay una invitación activa para esta aplicación.",
        );
      }
      await writeSession(result.data.session);
      return reply({
        ok: true,
        message: "Sesión iniciada. Completa MFA si tu rol lo requiere.",
      });
    }
    if (action === "recover") {
      const { email } = z
        .object({ email: z.email().max(254) })
        .strict()
        .parse(body);
      await newClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${config().APP_ORIGIN}/login`,
      });
      return reply({
        ok: true,
        message:
          "Si la cuenta puede recuperarse, recibirás instrucciones por correo.",
      });
    }
    if (action === "accept") {
      const input = z
        .object({
          token_hash: z.string().min(20).max(512),
          type: z.enum(["invite", "recovery"]),
          password: z.string().min(12).max(128),
        })
        .strict()
        .parse(body);
      const client = newClient();
      const verify = await client.auth.verifyOtp({
        token_hash: input.token_hash,
        type: input.type,
      });
      if (verify.error || !verify.data.session)
        throw new AccessError(400, "El enlace expiró o ya fue utilizado.");
      const updated = await client.auth.updateUser({
        password: input.password,
      });
      if (updated.error)
        throw new AccessError(
          400,
          "La contraseña no cumple la política del proyecto.",
        );
      await client.auth.signOut({ scope: "global" });
      await clearSession();
      return reply({
        ok: true,
        message:
          "Contraseña actualizada. Inicia sesión y completa tu verificación.",
      });
    }
    if (action === "logout") {
      const client = await mfaClient();
      const revocation = await client.rpc("app_revoke_session");
      if (revocation.error)
        throw new AccessError(
          503,
          "No pudimos revocar la sesión. Inténtalo nuevamente.",
        );
      await client.auth.signOut({ scope: "local" });
      await clearSession();
      return reply({ ok: true });
    }
    if (action === "mfa-enroll") {
      const client = await mfaClient();
      const result = await client.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "AlbaLift",
      });
      if (result.error)
        throw new AccessError(
          400,
          "No pudimos iniciar la configuración del autenticador.",
        );
      return reply({
        factorId: result.data.id,
        secret: result.data.totp.secret,
      });
    }
    if (action === "mfa-verify") {
      const input = z
        .object({ factorId: z.uuid(), code: z.string().regex(/^\d{6}$/) })
        .strict()
        .parse(body);
      const client = await mfaClient();
      const verification = await client.auth.mfa.challengeAndVerify(input);
      if (verification.error)
        throw new AccessError(400, "Código incorrecto o expirado.");
      const session = await client.auth.getSession();
      if (!session.data.session)
        throw new AccessError(401, "Sesión no disponible.");
      await writeSession(session.data.session);
      return reply({ ok: true, message: "Segundo factor verificado." });
    }
    throw new AccessError(404, "Operación no disponible.");
  } catch (error) {
    return failure(error);
  }
}
export async function GET(
  _request: Request,
  context: { params: Promise<{ action: string }> },
) {
  try {
    const { action } = await context.params;
    if (action !== "session")
      throw new AccessError(404, "Operación no disponible.");
    const { client, user } = await userClient();
    const result = await client
      .from("memberships")
      .select("org_id,role")
      .eq("user_id", user.id)
      .eq("active", true);
    if (result.error) throw new AccessError(403, "Acceso no disponible.");
    return reply({ memberships: result.data, email: user.email ?? "" });
  } catch (error) {
    return failure(error);
  }
}
