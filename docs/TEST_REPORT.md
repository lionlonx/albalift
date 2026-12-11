# Validación de AlbaLift Demo 1.0

Fecha: 22/09/2026. Entorno: Linux, Node 24.19, TypeScript estricto, Chromium 153 mediante Playwright. No se publicó ningún sitio.

## Resultado

**54 pruebas automatizadas aprobadas:** 28 de dominio (20 de la demo integrada y 8 conservadas del módulo anterior), 15 de la migración PostgreSQL/RLS inicial y 11 recorridos Playwright. Sin pruebas omitidas ni flaky en el reporte final de navegador. Resultados resumidos en `e2e-resultados.json`.

| Control | Resultado | Qué comprueba |
|---|---|---|
| `npm run lint` | Aprobado | ESLint y guardia de fuente: sin any/ts-ignore ni clave administrativa en app. |
| `npm run typecheck` | Aprobado | TypeScript estricto en demo, BFF y pruebas. |
| `npm run test` | 28 aprobadas | Reglas y comandos operativos; incluye los 20 casos nuevos descritos abajo. |
| `npm run test:db` | 15 aprobadas | Migración inicial con PGlite/Postgres y rol no privilegiado. No cubre el futuro modelo de negocio completo. |
| `npm run demo:build` | Aprobado | Compilación estática, chunks diferidos y service worker con inventario de recursos. |
| `npm run build` | Aprobado | Compilación del armazón Next; no certifica integración de backend ni habilita su publicación. |
| `npm run test:e2e` | 11 aprobadas | Flujos reales del navegador descritos abajo. |
| `npm audit --omit=dev` | 0 avisos en la consulta final | Dependencias de producción resueltas. No reemplaza avisos externos del proveedor ni un pentest. |

## Reglas de dominio nuevas: 20 casos

1. Cambio de contador: 8.500 + 25 = 8.525 acumuladas.
2. Lecturas decrecientes, futuras e incrementos físicamente imposibles rechazados.
3. Lectura histórica conserva la lectura actual.
4. Corrección conserva el original y añade vínculo compensatorio.
5. Mes calendario con fin de mes y diferencia frente a 30 días.
6. Fecha de hoy próxima; límite de horas alcanzado vencido.
7. Horas sin lectura suficiente: estado sin datos, sin calendario inventado.
8. OT programada sin parada; dos intervenciones comparten intervalo y no liberan prematuramente.
9. Cierre parcial renueva solo tareas cumplidas y conserva snapshot.
10. Órdenes activas duplicadas por tarea rechazadas.
11. Inspección crítica bloquea; cierre de OT no libera; resolución exige evidencia/permiso.
12. Traslado mantiene origen hasta recepción.
13. Versión desactualizada rechazada.
14. Cola aplica una sola vez y conserva conflicto.
15. Permisos revocados impiden aplicar una cola antigua.
16. Importación atómica/idempotente y reversión conserva cambios posteriores.
17. Correo simulado deduplicado y destinatarios revalidados.
18. Propietario único y restricciones de autopromoción.
19. CSV con comillas/ceros y neutralización de prefijos de fórmula.
20. Preview rechaza sede desconocida, preservando serie como texto.

## Recorridos de navegador: 11 casos

1. Navegación de todos los módulos, sin errores de página; axe WCAG 2 A/AA y 2.1 AA en Inicio; captura de escritorio.
2. Lectura guardada, recarga y persistencia; seis secciones de ficha.
3. Inspección crítica → bloqueo → orden correctiva → inicio → cierre → acta PDF descargada con firma de archivo válida → bloqueo aún presente → resolución explícita → operativo.
4. Alta de cliente, sede y equipo → traslado → recepción.
5. CSV y XLSX importados; serie con ceros; XLSX con fórmulas rechazado.
6. Imagen recodificada → QR/etiqueta PDF → backup JSON → restablecimiento → restauración con adjunto recuperado.
7. Perfiles Asesor y Soporte; costos/administración ocultos según simulación; resumen sin duplicación, fallo y reintento simulados.
8. Service worker activo → red realmente desconectada por Playwright → recarga offline → lectura en cola → red restaurada → aplicación local una sola vez.
9. Viewport móvil 390×844, sin desbordamiento de documento; axe en ficha y formulario de lectura; captura móvil.
10. Dos pestañas: una modifica un equipo mientras la otra conserva un formulario; se rechaza la versión antigua, se conserva el borrador y no se sobrescribe el modelo vigente.
11. Proveedor de mapa bloqueado: lista de sedes permanece disponible; creación de plantilla y asignación con línea base.

## Correcciones encontradas durante QA

- Contraste insuficiente del pie de página: color ajustado y axe repetido.
- Asociación de etiquetas en selectores: controles con ID y label explícito.
- Cadena de adjunto limitada por el esquema de texto general: esquema específico de tamaño, subida y recuperación probadas.
- Caché estática afectada por `Vary: Origin` del servidor de preview: coincidencia de recursos estáticos ajustada y recarga offline verificada.
- Formularios abiertos entre pestañas: conservan la versión original del registro y rechazan cambios desactualizados.

## Evidencia visual

- `albalift-escritorio.png`: captura de la app real, 1440 px de ancho.
- `albalift-movil.png`: captura de la app real, viewport 390 px de ancho.

El mapa, Excel y PDF se dividen en módulos diferidos; la PWA precarga los archivos estáticos para disponibilidad posterior. Vite avisa de chunks grandes (mapa, Excel, fontkit) y del uso compartido de directivas `use client` entre Next y Vite. Son advertencias de compilación, no errores. No se realizó una auditoría Lighthouse ni se promete un tiempo de carga en conexiones reales.

## Límites de la evidencia

- Axe no certifica toda la accesibilidad; se ejecutó sobre las pantallas indicadas, no una auditoría manual integral.
- Viewport móvil Chromium no equivale a Android físico ni valida cámara/instalación en todos los dispositivos.
- El mapa se probó con fallback; no se validaron 20 direcciones reales ni disponibilidad del proveedor en una cuenta desplegada.
- Los PDF se descargaron y se comprobó su firma; no se realizó revisión editorial de todas las variantes ni firma electrónica certificada.
- CSV/XLSX fueron leídos/exportados en código y navegador; no se verificó manualmente cada variante de Excel/LibreOffice o cada codificación regional.
- RLS probado solo en la migración inicial, con fixtures Auth. No Supabase Auth/JWT/MFA/SMTP real ni endpoints de negocio completos.
- No se probaron envío/entrega de correo, cron, backups cloud, restauración de Storage/Auth, DNS, dispositivo físico, carga de 200 equipos reales ni pentest independiente.
- El aviso oficial pendiente de Next.js continúa documentado en SECURITY; cero avisos en npm audit no lo sustituye. No desplegar el armazón Next hasta resolverlo.

Los permisos del navegador, el correo y las cuentas de la demo están identificados como simulaciones. Este reporte respalda la entrega de demostración, no la aprobación productiva de la especificación original.
