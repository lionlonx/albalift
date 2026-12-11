# De la demo a la aplicación con servicios reales

Este documento describe el trabajo de integración pendiente; no afirma que esté desplegado. La entrega actual está terminada como **demo local integrada**, con los flujos descritos en GUIA_ALBALIFT.md. No es todavía la aplicación multiusuario del contrato original.

## Dos despliegues diferentes

| Destino | Qué se publica | Estado |
|---|---|---|
| Demo para presentar | `demo-para-subir`, hosting estático HTTPS | Compilación incluida. Sin claves ni servicios de negocio. |
| Aplicación con usuarios reales | Servidor Next/BFF + Postgres/Auth + archivos privados + correo + programador + copias/monitor | Requiere completar las integraciones y pruebas de este documento. |

No basta añadir variables Supabase a la demo: su motor opera con IndexedDB. No se subieron ni contrataron servicios durante esta entrega.

## 1. Conservar el producto y sustituir el almacenamiento

La interfaz y los comandos de `lib/demo/engine.ts` son la referencia funcional. Extraer contratos por comando y separar consultas/proyecciones. El servidor debe obtener identidad, organización, hora y permisos desde contexto confiable; nunca aceptar un actor o rol del payload como autorización.

Implementar repositorio de negocio detrás del BFF. Cada mutación crítica necesita transacción SQL, versión esperada e idempotencia. Conservar el adaptador local para presentaciones, bajo un modo demo explícito.

El modelo completo de demo está en `lib/demo/schema.ts`. La migración SQL existente solo cubre acceso y equipos básicos. Crear migraciones para clientes/sedes, asignaciones, segmentos/lecturas/correcciones, plantillas/versiones/tareas, OT/checklist/completados, incidencias/inspecciones, paradas, pendientes, adjuntos, outbox, importaciones, jobs e idempotencia.

Todas las entidades reales: `org_id`, FK compuesta cuando corresponda, restricciones y privilegios explícitos. Costos y contactos en tablas/proyecciones separadas. Escribir pruebas RLS con usuarios de dos organizaciones y sin BYPASSRLS antes de conectar formularios.

## 2. Identidad y sesiones reales

Conservar el perfil BFF de la especificación: navegador → Next del mismo origen → Supabase con JWT del usuario. Cookies HttpOnly, Secure y SameSite apropiado; no tokens de sesión en IndexedDB/localStorage. No usar clave administrativa para consultas ordinarias.

La base local actual tiene login, recuperación, aceptación de enlace, TOTP, logout y consulta mínima. Falta completar interfaz real, invitaciones administrativas, verificación en entorno Supabase, renovación durable/concurrente, autenticación reciente para acciones sensibles, rate limits persistentes, dispositivos/sesiones, cambio de propiedad y recuperación controlada. Revisar `docs/SECURITY.md`.

No reutilizar el selector de perfiles como login. Quitar de producción la selección arbitraria de actor y las acciones de simulación. MFA obligatorio para roles privilegiados y exigido en backend/RLS, no solo en pantalla.

## 3. Operaciones y trazabilidad

Trasladar a SQL/BFF las reglas ejecutadas en el motor local. Los cálculos de UI no sustituyen restricciones de servidor. Probar al menos:

- Dos personas modificando una ficha o una OT con la misma versión.
- Un mismo comando enviado dos veces y misma clave con contenido distinto.
- Lecturas fuera de orden, segmentos cambiados y correcciones con causa.
- Cierre parcial de tareas, versiones de plantilla y actas inmutables.
- Dos causas de parada simultáneas y liberación de una sola.
- Traslado atómico sin asignaciones superpuestas.
- Deshacer importación con modificaciones y dependencias posteriores.
- Usuario desactivado o permiso revocado durante un job o una sincronización.

Ampliar importación al mapeo completo de datos iniciales e historial conocido de mantenimiento que define SPEC. La demo importa los campos básicos de equipo y lectura; no realiza actualizaciones masivas de duplicados ni inventa base histórica.

## 4. Archivos y documentos

Configurar Supabase Storage privado. Subidas a cuarentena, tamaño y contenido validados en servidor, imágenes recodificadas, clasificación, escaneo de PDFs según proveedor contratado, límites y cuotas. Emitir descargas con autorización vigente y caducidad corta, o proxy autenticado cuando se necesite revocación por petición.

Los PDF operativos no deben contener costos salvo exportación financiera autorizada. En servidor, generar desde la instantánea correspondiente y registrar versión. Mantener fuente Unicode con su licencia. El respaldo de la demo usa data URLs ficticias: reemplazar con un inventario portable de datos y objetos reales sin secretos Auth.

## 5. Correo real, SMTP y cron

Sustituir controles de simulación por outbox durable creada junto al evento. Usar Resend u otro proveedor aprobado, secreto solo en servidor, dominio verificado y SMTP de Auth. Implementar lease, reintentos, límites de cuota, deduplicación, validación de destinatarios vigente, firma de webhooks y conciliación de resultados ambiguos.

Distinguir en UI pendiente, aceptado, entregado por webhook, rebotado y fallido. Una aceptación no garantiza bandeja de entrada. Programador según ventana acordada y monitor externo para detectar ausencia de ejecución. No cron dentro del navegador.

Probar entregas solo a destinatarios autorizados. No enviar invitaciones o mensajes reales al ejecutar fixtures.

## 6. Mapa y geocodificación

MapLibre/OpenFreeMap ya está integrado para coordenadas y pin. Probar dirección, dispositivo/WebGL, límites y disponibilidad del proveedor real. Mantener atribución y lista alternativa.

Si se requiere búsqueda automática por dirección, incorporar adaptador BFF de geocodificación con proveedor autorizado, hosts fijos, validación, límite de frecuencia y clave en servidor. La demo no incluye este servicio. No marcar una coincidencia aproximada como dirección exacta.

## 7. Offline productivo

El service worker de demo solo guarda código estático. Los datos ficticios completos viven localmente; eso **no** es el perfil de privacidad de la versión real.

Antes de conectar cuentas, particionar almacenamiento por usuario/organización, limitar a resúmenes permitidos, expiración y autorización, excluir costos/contactos/fotos/documentos, dar opción de dispositivo compartido y manejar cierre/revocación sin prometer borrado remoto offline. Borradores con UUID, versión, segmento y fecha declarada. Servidor decide permiso, identidad e idempotencia. Validar operaciones y conflictos al reconectar. Cerrar OT/liberar/trasladar oficialmente solo online.

No confiar en navigator.onLine como prueba de acceso al servidor. Implementar comprobación autenticada y cola con estados confirmado/rechazado/conflicto. La cola actual sincroniza únicamente contra la copia local de la demo.

## 8. Despliegue, seguridad y operación

1. Actualizar Next a versión corregida disponible y revisar avisos oficiales. El 22/09/2026 npm aún devolvía 404 para 16.3.6; el aviso previo está documentado. No retirar el bloqueo de publicación del armazón antes de resolverlo.
2. Elegir cuentas del cliente y plan permitido para uso comercial; configurar región, HTTPS y secretos fuera del repositorio.
3. Completar y revisar migraciones en desarrollo, aplicarlas a staging y probar RLS/roles negativos y flujos externos.
4. Ajustar CSP del servidor con nonce; no heredar sin revisión la política de la demo. Respuestas Auth/negocio private,no-store y CSRF/Origin estrictos.
5. Configurar monitor externo, alertas saneadas y retención de logs. No snapshots con datos personales en auditoría.
6. Backups independientes de base y objetos. Probar restauración conjunta en un entorno aislado y medir RPO/RTO antes de comprometer valores.
7. Validar con Android/Chrome real, accesibilidad manual/teclado, conectividad débil, cámara, cuotas, instalación y actualización PWA.
8. Obtener aceptación con evidencia y desplegar producción dentro de la autorización del usuario. Entregar cuentas, dominios, secretos por canal seguro y procedimientos.

## 9. Lo que las pruebas entregadas NO certifican

Las pruebas de dominio verifican el motor de demo. PGlite verifica la migración inicial con rol PostgreSQL no privilegiado y funciones Auth de prueba. Playwright verifica navegador Chromium de escritorio y viewport móvil. Ninguna de esas pruebas demuestra por sí sola login/MFA real, aislamiento de todos los futuros módulos, emails entregados, archivos privados en nube, backup cloud, Android físico, pentest o cumplimiento legal.

El costo de infraestructura, dominio y operación se define cuando se elijan cuentas y planes; no afecta al uso local de la demo ni es una cuota ya contratada.
