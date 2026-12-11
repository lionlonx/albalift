# Estado de AlbaLift

Fecha: 22/09/2026. Versión: **1.0.0-demo**. Entrega: demo integrada y descargable, sin publicación.

## Instrucción activa

El usuario reemplazó la entrega parcial por una solicitud explícita de app demo completa para usar/mostrar y documentación para Claude Code. No quiere revisiones por fases ni cuestionario. Precio de venta previsto: USD 2.000. Entregar ZIP y opción gratuita de hosting; no Sites.

## Construido

Dieciséis áreas de navegación con operaciones conectadas, motor de dominio, datos ficticios, IndexedDB transaccional y BroadcastChannel. Equipos/clientes/sedes/mapa/traslados; lecturas, correcciones y cambio de contador; planes versionados, OT/checklist, incidencias/inspecciones, bloqueo/liberación y paradas; pendientes, adjuntos, PDF/CSV/QR, importación CSV/XLSX, permisos demo, correo simulado, auditoría, papelera, PWA/cola, backup JSON/restauración y restablecimiento.

`GUIA_ALBALIFT.md` documenta cada función y el despliegue. `CLAUDE.md` orienta al agente de desarrollo. `docs/PRODUCCION.md` distingue integración productiva pendiente de la demo lista para alojar.

## Estado de servidores

Se conserva el armazón Next/BFF/Auth y migración inicial de acceso de la entrega anterior. No alimentan esta demo, no incluyen aún todo su modelo y no se publicaron. Next pendiente de parche según aviso oficial; no convertir un npm audit sin hallazgos en afirmación de parche aplicado.

## Validación

Ver TEST_REPORT.md para resultados finales, entorno y límites. No hay pruebas con usuarios reales, dominios SMTP, Android físico o infraestructura productiva. Las simulaciones están etiquetadas en UI.

## Continuidad

Si el siguiente objetivo es mostrar la demo: abrir/compilar/subir únicamente demo-para-subir. Si es operar con usuarios reales: ejecutar la integración descrita en PRODUCCION, conservando UX y reglas. No reiniciar el cuestionario original ni presentar permisos de navegador como seguridad real.
