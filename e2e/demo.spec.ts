import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import ExcelJS from "exceljs";
const dialog = (page: Page) => page.getByRole("dialog");
const nav = async (page: Page, name: string) => {
  if (await page.getByRole("button", { name: "Abrir menú" }).isVisible())
    await page.getByRole("button", { name: "Abrir menú" }).click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name, exact: true })
    .click();
};
const asset = async (page: Page, code = "MC-014") => {
  await nav(page, "Equipos");
  await page.getByLabel("Buscar equipo").fill(code);
  await page
    .getByRole("button", { name: "Abrir " + code, exact: true })
    .click();
};
const close = async (page: Page) =>
  dialog(page).getByRole("button", { name: "Cerrar ventana" }).click();
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Tu flota, bajo control." }),
  ).toBeVisible();
});
test("navegación completa, accesibilidad de inicio y diseño escritorio", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
  await page.setViewportSize({ width: 1440, height: 1080 });
  await page.screenshot({
    path: "docs/albalift-escritorio.png",
    fullPage: true,
    animations: "disabled",
  });
  for (const name of [
    "Clientes y sedes",
    "Mapa y traslados",
    "Mantenimiento",
    "Órdenes de trabajo",
    "Inspecciones y fallas",
    "Pendientes",
    "Alertas y correo",
    "Reportes",
    "Importar datos",
    "Usuarios",
    "Auditoría",
    "Papelera",
    "Cola sin conexión",
    "Configuración",
  ]) {
    await nav(page, name);
    await expect(
      page.getByRole("heading", { name, exact: true, level: 1 }),
    ).toBeVisible();
  }
  expect(errors).toEqual([]);
});
test("lectura persiste al recargar y admite navegación completa en ficha", async ({
  page,
}) => {
  await asset(page);
  await dialog(page)
    .getByRole("button", { name: "Registrar lectura", exact: true })
    .click();
  await dialog(page)
    .getByLabel("Nueva lectura física (h)", { exact: true })
    .fill("1490");
  await dialog(page)
    .getByRole("button", { name: "Registrar lectura", exact: true })
    .click();
  await expect(dialog(page)).not.toBeVisible();
  await page.reload();
  await asset(page);
  await expect(
    dialog(page).getByText("1.490", { exact: false }).first(),
  ).toBeVisible();
  for (const tab of [
    "Hoja de vida",
    "Mantenimiento",
    "Datos",
    "Archivos",
    "Ubicaciones",
  ]) {
    await dialog(page).getByRole("button", { name: tab, exact: true }).click();
  }
  await close(page);
});
test("inspección crítica, orden, cierre, acta y liberación independiente", async ({
  page,
}) => {
  await nav(page, "Inspecciones y fallas");
  await page
    .getByRole("button", { name: "Nueva inspección", exact: true })
    .click();
  await dialog(page)
    .getByLabel("Resultado: Frenos y dirección", { exact: true })
    .selectOption("No cumple");
  await dialog(page)
    .getByLabel("Justificación: Frenos y dirección", { exact: true })
    .fill("Falla de frenos documentada");
  await dialog(page)
    .getByRole("button", { name: "Guardar inspección" })
    .click();
  await expect(dialog(page)).not.toBeVisible();
  await asset(page);
  await expect(
    dialog(page).getByText("Bloqueado", { exact: true }).first(),
  ).toBeVisible();
  await dialog(page)
    .getByRole("button", { name: "Crear orden", exact: true })
    .click();
  await dialog(page)
    .getByLabel("Tipo de orden", { exact: true })
    .selectOption("Correctivo");
  await dialog(page)
    .getByLabel("Descripción del trabajo")
    .fill("Reparar frenos");
  await dialog(page).getByLabel("Requiere parada").check();
  await dialog(page)
    .getByRole("button", { name: "Crear orden", exact: true })
    .click();
  await nav(page, "Órdenes de trabajo");
  const card = page.locator(".order-card").filter({ hasText: "OT-0002" });
  await card.getByRole("button", { name: "Abrir orden" }).click();
  await dialog(page).getByLabel("Estado de la orden").selectOption("En curso");
  await dialog(page).getByRole("button", { name: "Guardar orden" }).click();
  await card.getByRole("button", { name: "Abrir orden" }).click();
  await dialog(page)
    .getByLabel("Resultado: Reparar frenos", { exact: true })
    .selectOption("Cumple");
  await dialog(page)
    .getByLabel("Estado de la orden")
    .selectOption("Completada");
  await dialog(page).getByRole("button", { name: "Guardar orden" }).click();
  await card.getByRole("button", { name: "Abrir orden" }).click();
  const download = page.waitForEvent("download");
  await dialog(page)
    .getByRole("button", { name: "Descargar acta PDF" })
    .click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("OT-0002-acta.pdf");
  expect((await readFile((await file.path())!)).subarray(0, 5).toString()).toBe(
    "%PDF-",
  );
  await close(page);
  await asset(page);
  await expect(
    dialog(page).getByText("Bloqueado", { exact: true }).first(),
  ).toBeVisible();
  await dialog(page)
    .getByRole("button", { name: "Resolver incidencia" })
    .click();
  await dialog(page)
    .getByLabel("Causa resuelta")
    .fill("Sistema de frenos reparado");
  await dialog(page)
    .getByLabel("Evidencia de verificación")
    .fill("Prueba registrada por responsable");
  await dialog(page).getByRole("checkbox").check();
  await dialog(page)
    .getByRole("button", { name: "Confirmar resolución y liberación" })
    .click();
  await asset(page);
  await expect(
    dialog(page).getByText("Operativo", { exact: true }).first(),
  ).toBeVisible();
});
test("CRUD cliente sede equipo, traslado y recepción", async ({ page }) => {
  await nav(page, "Clientes y sedes");
  await page
    .getByRole("button", { name: "Nuevo cliente", exact: true })
    .click();
  await dialog(page).getByLabel("Nombre de la empresa").fill("Cliente prueba");
  await dialog(page).getByRole("button", { name: "Guardar cambios" }).click();
  await page.getByRole("button", { name: "Nueva sede", exact: true }).click();
  await dialog(page).getByLabel("Nombre de la sede").fill("Sede prueba");
  await dialog(page)
    .getByLabel("Cliente", { exact: true })
    .selectOption({ label: "Cliente prueba" });
  await dialog(page)
    .getByLabel("Dirección", { exact: true })
    .fill("Dirección de demostración");
  await dialog(page).getByLabel("Ciudad", { exact: true }).fill("Medellín");
  await dialog(page).getByLabel("Latitud").fill("6.25");
  await dialog(page).getByLabel("Longitud").fill("-75.58");
  await dialog(page).getByRole("button", { name: "Guardar cambios" }).click();
  await nav(page, "Equipos");
  await page.getByRole("button", { name: "Nuevo equipo", exact: true }).click();
  await dialog(page).getByLabel("Código del equipo").fill("MC-099");
  await dialog(page).getByLabel("Marca", { exact: true }).fill("Toyota");
  await dialog(page)
    .getByLabel("Modelo", { exact: true })
    .fill("Modelo de prueba");
  await dialog(page)
    .getByLabel("Sede inicial")
    .selectOption({ label: "Sede prueba" });
  await dialog(page).getByRole("button", { name: "Guardar cambios" }).click();
  await asset(page, "MC-099");
  await dialog(page)
    .getByRole("button", { name: "Trasladar", exact: true })
    .click();
  await dialog(page)
    .getByLabel("Sede de destino")
    .selectOption({ label: "Bodega AlbaLift" });
  await dialog(page)
    .getByLabel("Motivo del traslado")
    .fill("Traslado de presentación");
  await dialog(page).getByRole("button", { name: "Registrar salida" }).click();
  await nav(page, "Mapa y traslados");
  const row = page.locator(".list-row").filter({ hasText: "MC-099" });
  await expect(row.getByText("En tránsito", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: "Confirmar recepción" }).click();
  await expect(row.getByText("Recibido", { exact: true })).toBeVisible();
});
test("CSV y XLSX importados, series como texto y rechazo de fórmulas", async ({
  page,
}) => {
  await nav(page, "Importar datos");
  const input = page.getByLabel("Archivo para importar");
  await input.setInputFiles({
    name: "equipos.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "codigo;marca;modelo;serie;energia;capacidad_kg;sede_id;horometro\nMC-101;Toyota;Demo;000123;GLP;2500;site-0;100",
    ),
  });
  await page.getByRole("button", { name: "Confirmar importación" }).click();
  await expect(page.getByText("1 equipos ·", { exact: false })).toBeVisible();
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Equipos");
  sheet.addRow([
    "codigo",
    "marca",
    "modelo",
    "serie",
    "energia",
    "capacidad_kg",
    "sede_id",
    "horometro",
  ]);
  sheet.addRow([
    "MC-102",
    "Hyster",
    "XLSX",
    "000456",
    "GLP",
    2500,
    "site-1",
    200,
  ]);
  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  await input.setInputFiles({
    name: "equipos.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer,
  });
  await expect(page.getByText("MC-102", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Confirmar importación" }).click();
  await nav(page, "Equipos");
  await page.getByLabel("Buscar equipo").fill("MC-102");
  await expect(
    page.getByRole("button", { name: "Abrir MC-102" }),
  ).toBeVisible();
  await nav(page, "Importar datos");
  sheet.getCell("H2").value = { formula: "1+1", result: 2 };
  await input.setInputFiles({
    name: "formula.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
  });
  await expect(page.getByRole("alert")).toContainText("fórmulas");
});
test("respaldo restaura cambios, adjunto imagen y QR descargables", async ({
  page,
}) => {
  await asset(page);
  await dialog(page)
    .getByRole("button", { name: "Archivos", exact: true })
    .click();
  await dialog(page).getByRole("button", { name: "Subir foto o PDF" }).click();
  await dialog(page)
    .getByLabel("Foto JPEG/PNG")
    .setInputFiles("public/icon-192.png");
  await dialog(page)
    .getByRole("button", { name: "Procesar y guardar archivo" })
    .click();
  await asset(page);
  await dialog(page)
    .getByRole("button", { name: "Archivos", exact: true })
    .click();
  await expect(
    dialog(page).getByRole("heading", { name: "icon-192.jpg" }),
  ).toBeVisible();
  await dialog(page).getByRole("button", { name: "QR", exact: true }).click();
  await expect(dialog(page).getByAltText("QR para MC-014")).toBeVisible();
  const qr = page.waitForEvent("download");
  await dialog(page).getByRole("button", { name: "Etiqueta PDF" }).click();
  expect((await qr).suggestedFilename()).toBe("MC-014-etiqueta.pdf");
  await close(page);
  await nav(page, "Configuración");
  const backup = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Descargar respaldo completo" })
    .click();
  const b = await backup;
  const buffer = await readFile((await b.path())!);
  expect(JSON.parse(buffer.toString()).state.attachments).toHaveLength(1);
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Restablecer datos de ejemplo" })
    .click();
  await nav(page, "Configuración");
  await page.getByLabel("Archivo de respaldo").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer,
  });
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Confirmar restauración" }).click();
  await asset(page);
  await dialog(page)
    .getByRole("button", { name: "Archivos", exact: true })
    .click();
  await expect(
    dialog(page).getByRole("heading", { name: "icon-192.jpg" }),
  ).toBeVisible();
});
test("perfil asesor no muestra costos, soporte solo diagnóstico y correo simulado", async ({
  page,
}) => {
  await page.getByLabel("Perfil de demostración").selectOption("advisor");
  await expect(
    page
      .getByRole("navigation")
      .getByRole("button", { name: "Reportes", exact: true }),
  ).not.toBeVisible();
  await asset(page);
  await dialog(page)
    .getByRole("button", { name: "Datos", exact: true })
    .click();
  await expect(
    dialog(page).getByText("Costo de compra", { exact: true }),
  ).not.toBeVisible();
  await close(page);
  await page.getByLabel("Perfil de demostración").selectOption("support");
  await expect(
    page.getByRole("heading", { name: "Diagnóstico de soporte" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("navigation")
      .getByRole("button", { name: "Equipos", exact: true }),
  ).not.toBeVisible();
  await page.getByLabel("Perfil de demostración").selectOption("owner");
  await nav(page, "Alertas y correo");
  await page
    .getByRole("button", { name: "Correo simulado", exact: true })
    .click();
  await page.getByRole("button", { name: "Preparar resumen diario" }).click();
  await expect(page.locator(".mail-card")).toHaveCount(3);
  await page.getByRole("button", { name: "Preparar resumen diario" }).click();
  await expect(page.locator(".mail-card")).toHaveCount(3);
  await page
    .getByRole("button", { name: "Simular fallo del proveedor" })
    .click();
  await expect(
    page.getByText("Fallido (simulado)", { exact: true }),
  ).toHaveCount(3);
  await page
    .getByRole("button", { name: "Simular aceptación / reintentar" })
    .click();
  await expect(
    page.getByText("Aceptado (simulado)", { exact: true }),
  ).toHaveCount(3);
});
test("PWA abre offline, cola conserva borrador y aplica al reconectar", async ({
  page,
  context,
}) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Tu flota, bajo control." }),
  ).toBeVisible();
  await asset(page);
  await dialog(page)
    .getByRole("button", { name: "Registrar lectura", exact: true })
    .click();
  await dialog(page)
    .getByLabel("Nueva lectura física (h)", { exact: true })
    .fill("1490");
  await dialog(page)
    .getByRole("button", { name: "Guardar borrador local" })
    .click();
  await nav(page, "Cola sin conexión");
  await expect(page.locator(".queue-card")).toHaveCount(1);
  await context.setOffline(false);
  await page.getByRole("button", { name: "Aplicar borradores" }).click();
  await expect(page.locator(".queue-card")).toHaveCount(0);
  await asset(page);
  await expect(
    dialog(page).getByText("1.490", { exact: false }).first(),
  ).toBeVisible();
});
test("móvil sin desbordamiento, formulario y modal accesibles", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".sidebar")).not.toBeInViewport();
  await page.screenshot({ path: "docs/albalift-movil.png", fullPage: true, animations: "disabled" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await asset(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const result = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
  await dialog(page)
    .getByRole("button", { name: "Registrar lectura", exact: true })
    .click();
  const formResult = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(formResult.violations).toEqual([]);
});

test("dos pestañas conservan borrador y rechazan edición con versión antigua", async ({
  page,
  context,
}) => {
  await asset(page);
  await dialog(page)
    .getByRole("button", { name: "Datos", exact: true })
    .click();
  await dialog(page).getByRole("button", { name: "Editar ficha" }).click();
  await dialog(page)
    .getByLabel("Modelo", { exact: true })
    .fill("Borrador de la primera pestaña");
  const second = await context.newPage();
  await second.goto("/");
  await expect(
    second.getByRole("heading", { name: "Tu flota, bajo control." }),
  ).toBeVisible();
  await asset(second);
  await dialog(second)
    .getByRole("button", { name: "Registrar lectura", exact: true })
    .click();
  await dialog(second)
    .getByLabel("Nueva lectura física (h)", { exact: true })
    .fill("1490");
  await dialog(second)
    .getByRole("button", { name: "Registrar lectura", exact: true })
    .click();
  await expect(dialog(second)).not.toBeVisible();
  await page.bringToFront();
  await dialog(page).getByRole("button", { name: "Guardar cambios" }).click();
  await expect(dialog(page).getByRole("alert")).toContainText(/cambió|pestaña/);
  await expect(dialog(page).getByLabel("Modelo", { exact: true })).toHaveValue(
    "Borrador de la primera pestaña",
  );
  await close(page);
  await page.reload();
  await asset(page);
  await expect(
    dialog(page).getByRole("heading", { name: "Toyota 8FG25" }),
  ).toBeVisible();
  await second.close();
});

test("mapa conserva sedes si el proveedor no responde y plantilla se asigna con base", async ({
  page,
}) => {
  await page.route("https://tiles.openfreemap.org/**", (r) => r.abort());
  await nav(page, "Mapa y traslados");
  await page.getByRole("button", { name: "Cargar mapa", exact: true }).click();
  await expect(page.locator(".map-canvas")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Centro Logístico Norte", exact: true }),
  ).toBeVisible();
  await nav(page, "Mantenimiento");
  await page
    .getByRole("button", { name: "Nueva plantilla", exact: true })
    .click();
  await dialog(page)
    .getByLabel("Nombre de la plantilla")
    .fill("Plan de prueba");
  await dialog(page)
    .getByLabel("Fuente / manual del fabricante")
    .fill("Manual de demostración");
  await dialog(page)
    .getByLabel("Tarea 1", { exact: true })
    .fill("Revisión de prueba");
  await dialog(page).getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByRole("heading", { name: "Plan de prueba", exact: true }),
  ).toBeVisible();
  const card = page
    .locator(".entity-card")
    .filter({ hasText: "Plan de prueba" });
  await card.getByRole("button", { name: "Asignar a equipo" }).click();
  await dialog(page)
    .getByLabel("Horas acumuladas en última ejecución")
    .fill("1250");
  await dialog(page).getByLabel("Fecha de última ejecución").fill("2026-08-01");
  await dialog(page)
    .getByLabel("Evidencia de la última ejecución / motivo")
    .fill("Acta de demostración");
  await dialog(page).getByRole("button", { name: "Guardar cambios" }).click();
  await expect(dialog(page)).not.toBeVisible();
  await asset(page);
  await dialog(page)
    .getByRole("button", { name: "Mantenimiento", exact: true })
    .click();
  await expect(
    dialog(page).getByRole("heading", { name: "Revisión de prueba" }),
  ).toBeVisible();
});
