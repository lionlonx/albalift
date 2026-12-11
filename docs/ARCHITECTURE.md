> Nota de continuidad (22/09/2026): este documento describe la base Next/Supabase de integración local anterior. La demo integrada 1.0 usa IndexedDB y perfiles simulados; consultar CLAUDE.md y docs/PRODUCCION.md. No confundir los controles SQL aquí descritos con el almacenamiento de la demo.

# Arquitectura de la entrega F1

`FleetWorkspace` es un componente React compartido por la demo Vite y la ruta Next en modo demo. Consume exclusivamente fixtures y eventos de lectura almacenados en el navegador. El compilado estático no contiene claves, SDK Supabase ni endpoints de servidor.

La base real usa navegador → Route Handler Next → Supabase con sesión del usuario → PostgreSQL/RLS. Las cookies de sesión son HttpOnly, SameSite=Lax y Secure bajo HTTPS. El servidor crea el cliente por petición, valida identidad mediante Auth y verifica el registro privado de sesión. No existe `service_role` en el código ni secretos de ejemplo.

Las mutaciones exigen Origin exacto, contenido JSON y tamaño acotado. La base obtiene identidad de `auth.uid()` y `session_id` de claims verificadas por la plataforma. Una sesión revocada no se rehabilita repitiendo su registro. Los administradores requieren AAL2 para negocio. No se conceden escrituras genéricas.

El modelo de esta fase contiene organizaciones, membresías, permisos, concesiones de soporte, sesiones privadas, equipos mínimos, costos/contactos separados y auditoría. Las relaciones financieras y de contactos usan FK compuesta de organización/equipo. La vista agregada usa `security_invoker`.

La migración no implementa todo el dominio. Traslados, tareas, órdenes, segmentos de horómetro e idempotencia transaccional se diseñan/implementan en las fases correspondientes antes de habilitar mutaciones reales.

Los scripts Vite sirven solo para la demo. El despliegue recomendado de producción del maestro sigue pendiente de configuración y revisión; Netlify Drop se propone únicamente para publicar la salida estática de prueba. La base productiva no se cambia a localStorage.
