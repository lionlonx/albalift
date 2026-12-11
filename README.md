# AlbaLift · Gestión de Montacargas

> **EN —** Forklift fleet management web app (equipment records, map location, maintenance, work orders, issues, roles/permissions, reports to Excel, PWA). Built with **Next.js + TypeScript**, **Supabase/Postgres** migrations, **Vite** static demo, tested with **Vitest** and **Playwright**. The `demo-para-subir` build runs with no backend using fictitious data.
>
> **ES —** Aplicación web para gestionar flotas de montacargas: fichas de equipos, ubicación en mapa, mantenimiento, órdenes de trabajo, novedades, permisos por rol, reportes a Excel y PWA.
>
> Autor / Author: Santiago León Alba · [AlbaVision](https://www.instagram.com/albavisionx)

![AlbaLift escritorio](docs/albalift-escritorio.png)


Demo integrada para usar y presentar. La carpeta **demo-para-subir** contiene la versión lista para hosting estático. No requiere claves ni backend. Los datos ficticios y cambios se guardan en cada navegador.

- **Guía funcional y despliegue:** [GUIA_ALBALIFT.md](GUIA_ALBALIFT.md).
- **Resultados de pruebas:** [docs/TEST_REPORT.md](docs/TEST_REPORT.md).
- **Conexión a servicios reales:** [docs/PRODUCCION.md](docs/PRODUCCION.md).

```bash
npm ci
npm run demo:dev
```

Compilación y preview de la versión para subir:

```bash
npm run demo:build
npm run demo:preview
```

Sube solo `demo-para-subir` a [Netlify Drop](https://app.netlify.com/drop). No abras index.html por doble clic. No subas el armazón Next como si fuera backend completo.

## Módulos

Inicio, Equipos, Clientes y sedes, Mapa y traslados, Mantenimiento, Órdenes de trabajo, Inspecciones y fallas, Pendientes, Alertas y correo simulado, Reportes PDF/CSV/QR, Importación CSV/XLSX, Usuarios de demostración, Auditoría, Papelera, Cola sin conexión y Configuración con respaldo/restauración.

## Pruebas

```bash
npm run check
npm run build
npm run demo:build
npx playwright install chromium
npm run test:e2e
```

Node >=22.12. No se publicaron servicios externos. Perfiles y correo son simulaciones; la demo no proporciona autenticación ni base compartida. El código Next/Supabase de integración local se conserva con sus pendientes documentados.

Programa realizado por AlbaVision · 3142832950.
