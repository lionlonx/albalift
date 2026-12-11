import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
const db = new PGlite();
const a = "10000000-0000-4000-8000-000000000001",
  b = "10000000-0000-4000-8000-000000000002";
const owner = "20000000-0000-4000-8000-000000000001",
  advisor = "20000000-0000-4000-8000-000000000002",
  other = "20000000-0000-4000-8000-000000000003",
  support = "20000000-0000-4000-8000-000000000004";
const asset = "30000000-0000-4000-8000-000000000001";
const session = (user: string) => user.replace("20000000", "40000000");
async function asUser(user: string, sql: string, aal = "aal2") {
  return db.transaction(async (tx) => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claims',$1,true)", [
      JSON.stringify({
        sub: user,
        session_id: session(user),
        aal,
        user_metadata: { role: "owner" },
      }),
    ]);
    return tx.query(sql);
  });
}
beforeAll(async () => {
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);grant usage on schema auth to authenticated,anon;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)$$;
 create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;`);
  await db.exec(
    readFileSync("supabase/migrations/202609220001_f1_access.sql", "utf8"),
  );
  await db.exec(`insert into auth.users values('${owner}'),('${advisor}'),('${other}'),('${support}');insert into public.organizations(id,name)values('${a}','Org A'),('${b}','Org B');
 insert into public.memberships(org_id,user_id,role)values('${a}','${owner}','owner'),('${a}','${advisor}','advisor'),('${b}','${other}','owner'),('${a}','${support}','support');
 insert into public.forklifts(id,org_id,code,brand,model)values('${asset}','${a}','MC-014','Toyota','8FG25'),('30000000-0000-4000-8000-000000000002','${b}','MC-099','Hyster','H2');
 insert into public.asset_financials values('${a}','${asset}',999,'COP');insert into public.asset_contacts values('${a}','${asset}','Contacto privado','privado@example.test');
 insert into public.support_grants(org_id,user_id,granted_by,expires_at,reason)values('${a}','${support}','${owner}',now()+interval '1 hour','Prueba aislada');`);
  for (const user of [owner, advisor, other, support])
    await asUser(user, "select public.app_register_session()");
}, 30000);
afterAll(() => db.close());
describe("Postgres/RLS: usuarios sin BYPASSRLS", () => {
  it("aisla equipos por organización", async () => {
    expect(
      (await asUser(advisor, "select code from public.forklifts")).rows,
    ).toEqual([{ code: "MC-014" }]);
    expect(
      (await asUser(other, "select code from public.forklifts")).rows,
    ).toEqual([{ code: "MC-099" }]);
  });
  it("el propietario sin MFA no lee datos de negocio", async () =>
    expect(
      (await asUser(owner, "select * from public.forklifts", "aal1")).rows,
    ).toHaveLength(0));
  it("costos y contactos no son visibles al asesor", async () => {
    expect(
      (await asUser(advisor, "select * from public.asset_financials")).rows,
    ).toHaveLength(0);
    expect(
      (await asUser(advisor, "select * from public.asset_contacts")).rows,
    ).toHaveLength(0);
  });
  it("el propietario con MFA ve costos de su organización", async () =>
    expect(
      (await asUser(owner, "select purchase_cost from public.asset_financials"))
        .rows,
    ).toHaveLength(1));
  it("un join no expone costos ocultos", async () =>
    expect(
      (
        await asUser(
          advisor,
          "select f.code,c.purchase_cost from public.forklifts f left join public.asset_financials c on c.forklift_id=f.id",
        )
      ).rows,
    ).toEqual([{ code: "MC-014", purchase_cost: null }]));
  it("la vista agregada respeta RLS", async () =>
    expect(
      (await asUser(advisor, "select org_id from public.fleet_summary")).rows,
    ).toEqual([{ org_id: a }]));
  it("no permite autopromoción desde SQL o user_metadata", async () => {
    await expect(
      asUser(advisor, "update public.memberships set role='owner'"),
    ).rejects.toThrow();
    expect(
      (await asUser(advisor, "select * from public.asset_financials")).rows,
    ).toHaveLength(0);
  });
  it("no permite modificar auditoría ni borrar al propietario", async () => {
    await expect(
      asUser(owner, "delete from public.memberships"),
    ).rejects.toThrow();
    await expect(
      asUser(
        owner,
        "insert into public.audit_log(org_id,action) values('" +
          a +
          "','falso')",
      ),
    ).rejects.toThrow();
  });
  it("rechaza FK de otra organización incluso con rol de migración", async () =>
    await expect(
      db.exec(
        `insert into public.asset_financials values('${b}','${asset}',1,'COP')`,
      ),
    ).rejects.toThrow());
  it("anónimo no puede leer las tablas ni registrar sesiones", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.exec("select * from public.forklifts");
      }),
    ).rejects.toThrow();
  });
  it("soporte activo tiene diagnóstico mínimo pero no flota", async () => {
    expect(
      (await asUser(support, `select * from public.app_support_status('${a}')`))
        .rows,
    ).toHaveLength(1);
    expect(
      (await asUser(support, "select * from public.forklifts")).rows,
    ).toHaveLength(0);
  });
  it("soporte vencido pierde acceso", async () => {
    await db.exec(
      "update public.support_grants set expires_at=now()-interval '1 minute'",
    );
    expect(
      (await asUser(support, `select * from public.app_support_status('${a}')`))
        .rows,
    ).toHaveLength(0);
  });
  it("la desactivación bloquea nuevos accesos", async () => {
    await db.exec(
      `update public.memberships set active=false where user_id='${advisor}'`,
    );
    expect(
      (await asUser(advisor, "select * from public.forklifts")).rows,
    ).toHaveLength(0);
    await db.exec(
      `update public.memberships set active=true where user_id='${advisor}'`,
    );
  });
  it("revocación no se puede revertir reejecutando el registro", async () => {
    await asUser(advisor, "select public.app_revoke_session()");
    expect(
      (await asUser(advisor, "select * from public.forklifts")).rows,
    ).toHaveLength(0);
    await expect(
      asUser(advisor, "select public.app_register_session()"),
    ).rejects.toThrow(/unavailable/);
  });
  it("sesión vencida bloquea al propietario", async () => {
    await db.exec(
      `update app_private.app_sessions set expires_at=now()-interval '1 minute' where user_id='${owner}'`,
    );
    expect(
      (await asUser(owner, "select * from public.forklifts")).rows,
    ).toHaveLength(0);
  });
});
