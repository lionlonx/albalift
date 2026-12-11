# Decisiones

| ID | Decisión | Origen/estado |
|---|---|---|
| 001 | Nombre AlbaLift · Gestión de Montacargas; identidad azul petróleo y verde lima. | Elección de implementación autorizada por el usuario. No es registro de marca. |
| 002 | Avanzar con supuestos sin completar cuestionario; USD 2.000 como precio de venta. | Instrucción explícita posterior a F0. La revisión económica deja de ser una puerta de inicio. |
| 003 | Entregar ZIP; no publicar en Sites. | Instrucción explícita. No se crearon sitios, cuentas, dominios ni despliegues. |
| 004 | Dos salidas del mismo componente: Next.js para base BFF y Vite para demo estática. | Permite prueba gratuita inmediata sin servidor ni secretos. No reemplaza el stack productivo ni RLS. |
| 005 | Demo con 12 equipos y 4 sedes ficticias; fecha congelada 22/09/2026. | Supuesto de demostración, claramente rotulado. No es información del cliente. |
| 006 | Persistencia local exclusiva de lecturas ficticias; no es la cola offline de producción. | F1 no adelanta el protocolo offline complejo de F3. |
| 007 | Autenticación real separada del dashboard de demostración. | Evita simular que la selección de datos de demo está protegida por Supabase. |
| 008 | Pruebas RLS en PGlite con rol autenticado sin bypass; Auth real queda pendiente. | No hay proyecto Supabase ni Docker disponibles. PostgreSQL local sí se ejecutó. |
| 009 | Servidor Next.js restringido a desarrollo local. | Aviso de seguridad oficial y actualización anunciada no disponible al consultar. No publicar servidor hasta actualizar y validar. |
| 010 | Reingreso al expirar token en el armazón local. | Renovación durable y concurrente pendiente. No simularla con mutex en memoria ni fallar abierto. |
| 011 | Tailwind disponible, estilo propio y diálogo Radix en components/ui. | Se conservan React, TypeScript y primitivas accesibles. Se evita un catálogo innecesario de componentes. |

Los supuestos permiten trabajar; no autorizan datos reales, contratación ni cambios productivos. Los pendientes de F1 no desaparecen al empaquetar la demo.

## ADR 2026-09-22 — demo integrada solicitada por el usuario

La instrucción posterior del usuario solicita todos los módulos de demostración en una única entrega, sin revisiones por fases. Se construye una aplicación estática React/TypeScript con estado local en IndexedDB y reglas verificadas. Conserva la marca y la base Next/Supabase anterior como punto de integración separado. No se cambia silenciosamente el backend productivo ni se afirma que esté terminado.

- IndexedDB permite adjuntos y transacciones; revisión de estado y BroadcastChannel evitan sobrescritura inadvertida entre pestañas.
- Comandos sobre copia, esquema Zod, auditoría añadida y persistencia atómica; la validación de demo no es autorización de servidor.
- Perfiles, invitaciones y correo expresamente simulados. No se envía nada ni se piden secretos para mostrar el producto.
- MapLibre 6.10.0 + OpenFreeMap; carga diferida y lista alternativa. Pin manual/geolocalización puntual. Geocodificación automática queda como integración externa documentada.
- PDF con pdf-lib y DejaVu Sans incrustada (licencia incluida); QR con qrcode; XLSX con ExcelJS, estructura/filas/tamaño/fórmulas validados. Override uuid 11.1.1 conforme a GHSA-w5hq-g745-h8pq y prueba de importación XLSX.
- Solo el shell estático se precarga por service worker. Los datos ficticios completos son locales; el modo offline productivo necesita otra política de minimización y sesión.
- Respaldo JSON portable incluye adjuntos de demo, sin credenciales. Restauración validada y confirmada; no equivale a respaldo de nube/Auth/Storage.
