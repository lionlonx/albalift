> Nota de continuidad (22/09/2026): este documento describe la base Next/Supabase de integración local anterior. La demo integrada 1.0 usa IndexedDB y perfiles simulados; consultar CLAUDE.md y docs/PRODUCCION.md. No confundir los controles SQL aquí descritos con el almacenamiento de la demo.

# Permisos implementados en F1

| Actor | Equipos | Costos/contactos | Membresía propia | Diagnóstico soporte | Escrituras de negocio |
|---|---|---|---|---|---|
| Anónimo | No | No | No | No | No |
| Asesor activo/sesión vigente | Sí, de su organización | Solo con permiso individual | Sí | No | No en F1 |
| Propietario/Admin sin AAL2 | No | No | Sí para completar acceso | No | No |
| Propietario/Admin con AAL2 y sesión vigente | Sí, de su organización | Sí, de su organización | Sí | No por ese rol | No en F1 |
| Soporte con AAL2/concesión vigente | No | No | Sí | Solo organización y vencimiento de su acceso | No |
| Inactivo, sesión revocada o vencida | No | No | No en caso de sesión inválida | No | No |

Modificar roles, invitar desde la aplicación, transferir propiedad, permisos de edición y liberación crítica requieren RPCs y pruebas adicionales. La ausencia de escritura no constituye implementación de esos flujos; es denegación segura hasta completarlos. El acceso administrativo a la infraestructura es independiente de estos roles.
