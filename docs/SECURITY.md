> Nota de continuidad (22/09/2026): este documento describe la base Next/Supabase de integración local anterior. La demo integrada 1.0 usa IndexedDB y perfiles simulados; consultar CLAUDE.md y docs/PRODUCCION.md. No confundir los controles SQL aquí descritos con el almacenamiento de la demo.

# Estado de seguridad · F1

## Publicar únicamente la demo estática

**Actualización 22/09/2026, más tarde el mismo día:** el registro de npm ya publicó `next@16.3.6` (confirmado como la versión anunciada por el [aviso oficial](https://nextjs.org/blog/upcoming-nextjs-security-release-september-22-2026)). Se instaló, se regeneró el lockfile y se repitió `npm run check` y `npm run build`: todo pasó. Conforme al camino de remediación descrito abajo, `next.config.ts` ya **no** bloquea entornos de publicación. Esto resuelve el punto 1 de "Pendientes que bloquean aprobación productiva" (más abajo); los demás puntos (2–9) siguen sin resolver. Este servidor se habilitó únicamente para una demo temporal y controlada ante un cliente — no es una aprobación productiva de F1, ver `docs/PRODUCCION.md`.

El código del servidor se entregó originalmente **solo para desarrollo local**, con los comandos de arranque escuchando en 127.0.0.1 y `next.config.ts` bloqueando los entornos de publicación identificados mientras el parche de Next.js no estaba disponible. Esto nunca fue un parche ni una mitigación certificada del aviso por sí solo.

La carpeta `demo-para-subir` contiene HTML/CSS/JS estáticos y datos ficticios; no ejecuta Next.js ni expone sus rutas de servidor. Es la única carpeta destinada a publicación en esta entrega.

## Controles presentes

- Validación de Auth y sesión registrada antes de consultar negocio.
- Cookies HttpOnly; secretos fuera del JavaScript y del repositorio.
- RLS y GRANT explícitos; separación financiera/PII; vista con permisos de invocador.
- MFA requerido por base para roles privilegiados; soporte de alcance mínimo y vencimiento.
- No registro público, autopromoción, escrituras genéricas ni claves administrativas en frontend/backend ordinario.
- Mutaciones por POST/JSON con comprobación de Origin; sin mutaciones de negocio en GET.
- Lecturas de demo validan formato, monotonía, tiempo y máximo físico; no liberan bloqueos.
- Headers de la demo prohíben scripts externos, objetos e inclusión en marcos. Los estilos inline dinámicos quedan permitidos.

## Pendientes que bloquean aprobación productiva de F1

1. ~~Parche de Next.js anunciado y pruebas tras actualización.~~ Resuelto 22/09/2026: `next@16.3.6` instalado, `npm run check`/`npm run build` repetidos.
2. Supabase real: JWT/firma/expiración, Auth, PostgREST, pertenencia y claims MFA.
3. Renovación de tokens y concurrencia entre solicitudes/pestañas con coordinación durable. El código actual exige reingreso al expirar, no promete renovación automática.
4. Limitación durable de intentos de aplicación y verificación de rate limits directos de Auth. No sustituir por un contador en memoria.
5. Invitaciones desde el producto, administración de usuarios/sesiones, transferencia de propietario y recuperación extraordinaria del único propietario.
6. Autenticación reciente para cambios sensibles; AAL2 por sí solo no la acredita.
7. SMTP real, enlaces de invitación/recuperación, destinatarios autorizados y políticas DNS.
8. CSP con nonce para Next.js y revisión del flujo SSR/caché desplegado; la cabecera local actual permite script inline del framework.
9. Pruebas reales en Android, cuentas compartidas y recuperación documentada.

No se han revisado aún cargas de archivos, Storage, exportaciones, Cron, mantenimiento transaccional ni offline real porque corresponden a módulos posteriores. No existe aprobación S01–S30 completa ni pentest independiente.

El auditor npm no sustituye avisos del proveedor. Un resultado de cero avisos en su base consultada no resuelve el anuncio crítico aún pendiente de publicación completa.
