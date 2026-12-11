# AlbaLift · Demo integrada

**Gestión de Montacargas · AlbaVision · Versión 1.0 demo · 22 de septiembre de 2026**

Esta entrega es una aplicación interactiva para probar y presentar el funcionamiento de la operación. Incluye los módulos conectados entre sí, código fuente, datos ficticios, compilación lista para alojar, pruebas y documentación para Claude Code. Sustituye la entrega parcial anterior como demo de presentación.

## 1. Abrirla y compartirla gratis

### Opción recomendada: Netlify Drop

1. Descomprime `AlbaLift_Demo_Final.zip`.
2. Entra a [Netlify Drop](https://app.netlify.com/drop) e inicia sesión.
3. Dentro de `AlbaLift`, localiza **`demo-para-subir`**.
4. Arrastra **esa carpeta**, que contiene `index.html`, `assets`, los iconos, la fuente PDF y el service worker.
5. Abre la dirección HTTPS entregada por Netlify en computador o celular.
6. Prueba una lectura y recarga la página: el cambio permanece en ese navegador.

No necesitas Node, base de datos, variables de entorno ni claves para publicar esta demo. No subas la raíz del proyecto ni el código del servidor por arrastre. Netlify debe recibir la carpeta ya compilada.

[Netlify ofrece un plan Free de USD 0 con límites de uso](https://www.netlify.com/pricing/). Al consultar el 22/09/2026 publica 300 créditos mensuales; revisa el consumo en tu cuenta. No significa tráfico ilimitado. [La documentación explica cómo subir y actualizar una carpeta compilada](https://docs.netlify.com/deploy/create-deploys/).

Para actualizarla, vuelve a generar `demo-para-subir` y arrástrala al área de despliegues **del mismo proyecto**. Conserva la misma dirección si quieres mantener los datos locales del navegador. La versión nueva del service worker se activa después de cerrar las pestañas de la versión anterior; no fuerza una recarga mientras completas formularios.

### Opción local para Claude Code o un desarrollador

Requisitos: Node 22.12 o superior; se probó con Node 24.19. Usa la terminal dentro de la carpeta que contiene `package.json`.

```bash
npm ci
npm run demo:dev
```

Abre `http://127.0.0.1:5173`. Este modo sirve para editar; no instala el service worker de producción.

Para probar exactamente la versión que se va a subir, incluida la PWA:

```bash
npm run demo:build
npm run demo:preview
```

Abre `http://127.0.0.1:4173`. No abras `index.html` haciendo doble clic: los módulos JavaScript, PDF y PWA necesitan un servidor HTTP o HTTPS.

También puedes servir únicamente `demo-para-subir` con un servidor estático. El mapa usa Internet; el resto de la demo no consulta un backend de negocio.

## 2. Qué puedes hacer

| Módulo | Funciones disponibles en la demo |
|---|---|
| Inicio | Indicadores que abren filtros, urgencias, acciones rápidas, trabajos del perfil seleccionado, equipos por sede y calidad de datos. |
| Equipos | Crear y editar ficha, buscar por código/marca/modelo/serie/sede, filtrar por condición y mantenimiento; archivar y restaurar con historia. |
| Ficha | Resumen, hoja de vida, mantenimiento, datos, archivos y ubicaciones. Capacidad, mástil, llantas, batería, compra, garantía y costo según perfil. |
| Clientes y sedes | Alta, edición, contactos de ejemplo, vínculo cliente/sede, coordenadas, pin manual y ubicación puntual del navegador con su permiso. |
| Mapa y traslados | Mapa MapLibre/OpenFreeMap bajo demanda, listado alternativo, cómo llegar, registrar salida y confirmar recepción. No es GPS. |
| Horómetro | Lectura física y acumulada, validación de incrementos, lecturas históricas, corrección compensatoria, cambio de contador por segmentos y estimación con lecturas suficientes. |
| Mantenimiento | Plantillas editables y versionadas, fuente y aprobación declaradas, tareas por horas/días/meses, asignación con vista previa, línea base y evidencia, semáforos por tarea. |
| Órdenes | Borrador, programada, en curso, en espera, completada y cancelada; responsable, prioridad, parada, checklist, observaciones, repuestos, costos y acta PDF. |
| Inspecciones | Checklist breve de ejemplo, resultados y justificaciones, creación de incidencias, bloqueo lógico por hallazgo crítico. |
| Fallas | Reportar, asignar responsable, crear trabajo asociado al equipo y documentar resolución. Liberación crítica separada del cierre de OT. |
| Pendientes | Repuestos, aprobaciones y tareas; responsable, fecha objetivo, seguimiento, resolver y reabrir. |
| Archivos | Fotos JPEG/PNG recodificadas a JPEG y PDF de prueba; clasificación operativa/personal/financiera, descarga y fecha de vencimiento. |
| QR | PNG individual y etiqueta PDF con enlace estable a la ficha por identidad. No incluye credenciales. |
| Alertas | Avisos por mantenimiento, datos faltantes, fallas, lecturas antiguas, paradas, documentos y pendientes atrasados; marcar leído sin resolver la causa. |
| Correo | **Simulación** de resumen diario, avisos críticos, deduplicación, aceptación, fallo y reintento. No se envía correo real. |
| Reportes | CSV operativo, CSV de costos según perfil, resumen PDF, ficha PDF y acta PDF con instantánea al cerrar. |
| Importación | CSV/XLSX, plantilla, selección de archivo, asignación de columnas, validación por fila, preview, confirmación, rechazo u omisión de duplicados, informe de errores y reversión segura durante 24 horas. |
| Usuarios | **Simulación** de roles, perfiles Consulta/Operativo/Supervisor, permisos individuales, invitación y aceptación de ejemplo, desactivación y transferencia de propiedad. |
| Soporte | Diagnóstico mínimo de demostración con concesión temporal; activable por propietario desde Configuración. |
| Auditoría y papelera | Autor/fecha/acción, búsqueda, archivo y restauración sin eliminar silenciosamente la historia. |
| Sin conexión | Shell PWA, datos ficticios ya guardados, borradores de lecturas/fallas/solicitudes de estado, revalidación local y conflictos visibles. |
| Configuración | Umbrales, lectura antigua, hora de resumen de ejemplo, preferencias, respaldo JSON con archivos, restauración revisable y restablecimiento confirmado. |

Los límites por tipo de archivo se muestran en los formularios. La importación incluye código, marca, modelo, serie, energía, capacidad, sede y lectura actual; los campos ampliados y la historia de mantenimiento se completan desde la ficha y el plan. Los códigos existentes se omiten o se rechaza la carga, según la opción elegida: esta demo no hace actualizaciones masivas sobre equipos existentes.

## 3. Guion sugerido para mostrarla

1. **Inicio:** explica que las alertas llevan a una acción. Hay 12 equipos ficticios, cuatro clientes/sedes y una falla crítica precargada en MC-007.
2. **MC-014:** abre Equipos, busca el código y registra `1490` horas. Su lectura inicial es `1482`, tomada un día antes de crear los datos de ejemplo. Si ya registraste más, usa una lectura coherente o restablece la demo.
3. **Historial:** muestra la lectura nueva y los límites del plan. Cambiar el horómetro conserva las horas acumuladas.
4. **Inspección:** registra un «No cumple» en Frenos y dirección y escribe su evidencia. El equipo pasa a bloqueado y aparece en Alertas.
5. **Orden correctiva:** crea el trabajo, cambia a En curso, marca Cumple y completa la orden. Descarga el acta PDF. El bloqueo permanece hasta resolver la incidencia.
6. **Liberación:** vuelve a la falla, escribe causa resuelta/evidencia y confirma. Otras fallas críticas o intervenciones abiertas seguirán impidiendo disponibilidad.
7. **Traslado:** registra salida hacia otra sede. Muestra «En tránsito» y confirma recepción para actualizar la ubicación.
8. **Archivo y QR:** sube una imagen de prueba y descarga la etiqueta del equipo.
9. **Datos:** descarga la plantilla CSV desde Importar datos, cambia el código y cárgala. Revisa columnas y confirma.
10. **Roles:** cambia el selector superior a Asesor. Los costos, reportes y administración dejan de mostrarse. Es una demostración de interfaz, no una cuenta autenticada.
11. **Correo:** con Propietario, prepara el resumen, simula fallo y reintento. El sistema etiqueta siempre el resultado como simulado.
12. **Offline:** pulsa Conectado para simular desconexión, registra una lectura, vuelve a conectar y aplica el borrador desde Cola sin conexión.
13. **Cierre:** descarga un respaldo desde Configuración. Puedes restaurarlo después o reiniciar los datos para otra presentación.

## 4. Reglas que sí ejecuta la demo

- Una OT programada no detiene el equipo. La parada comienza al iniciar una intervención que la requiere.
- Los intervalos se reinician **por tarea cumplida**, no por equipo ni por cerrar una orden.
- Una tarea «No aplica» exige justificación; no cuenta como ejecutada. «No cumple» crea una incidencia y puede ser crítica.
- El cierre de una OT no libera automáticamente un bloqueo crítico. Se requiere resolución con evidencia y el permiso correspondiente.
- Dos intervenciones simultáneas generan un único intervalo de parada por equipo. Cerrar una no libera la otra.
- El nuevo contador conserva el acumulado. Ejemplo probado: 8.500 + contador nuevo en 0 + lectura 25 = 8.525 h.
- Las lecturas no pueden retroceder dentro de un segmento ni aumentar más que el tiempo transcurrido. Las históricas se validan entre lecturas vecinas.
- Mes calendario y 30 días son unidades distintas; se conserva fin de mes cuando corresponde.
- Una línea base desconocida se muestra pendiente; no se inventa un servicio a partir de la compra.
- En tránsito el destino no se presenta como ubicación confirmada hasta recibir el equipo.
- Los borradores con versiones antiguas quedan en conflicto; no se aplica automáticamente el último cambio.
- Deshacer importaciones conserva los equipos que tuvieron cambios después de la carga y registra el resultado en Auditoría.
- Los PDFs de órdenes usan la instantánea de cierre; una plantilla editada posteriormente no reescribe el acta.

## 5. Datos, PWA y límites de esta entrega

**Almacenamiento:** IndexedDB en el navegador, con transacciones y número de revisión. No hay base compartida entre personas o dispositivos. Las pestañas del mismo origen notifican cambios entre sí. El reloj es el del dispositivo en esta demo; en producción los eventos deben usar tiempo de servidor.

**Perfiles:** cualquiera que abre la demo puede seleccionar un perfil. Los permisos son útiles para mostrar comportamientos y validar comandos locales; **no son una barrera de seguridad**. Costos, contactos y adjuntos ficticios están en el mismo almacenamiento local.

**Sin conexión:** requiere abrir antes la compilación sobre HTTPS o localhost y esperar a que el service worker termine de guardar los recursos. No se guardan teselas del mapa. La cola aplica operaciones a la copia local al volver a conectar; no sincroniza con una empresa real. Cierre de órdenes, traslados, liberación crítica y cambios de plan requieren conexión en la interfaz. El navegador puede rechazar persistencia o borrar datos: el respaldo descargable es la forma de conservar la demostración.

**Archivos:** imágenes recodificadas y PDFs con comprobación de estructura. No hay antivirus, cuarentena de servidor ni almacenamiento privado real. Usa únicamente archivos de prueba.

**Mapa:** las sedes iniciales son ficticias, con puntos aproximados en Medellín/Itagüí. OpenFreeMap es un proveedor externo: su disponibilidad y WebGL pueden fallar; permanece el listado con dirección/coordenadas. La demo no incluye geocodificador automático ni GPS.

**Correo:** no se envía nada. El resumen y los reintentos se ejecutan al pulsar los controles de simulación. No hay cron autónomo ni confirmaciones de entrega reales.

**Indicadores:** parada registrada es duración calendario de los intervalos; no es tiempo efectivo de reparación. No se inventan disponibilidad porcentual, MTBF/MTTR o costo por hora sin denominadores.

**Servidor:** el ZIP conserva la base Next.js/Supabase de la entrega anterior para continuar el proyecto. No conecta automáticamente esta demo a Supabase. `npm run build` es el build de ese armazón; **`npm run demo:build` es la compilación que debes subir**. No desplegar el armazón como si fuese el sistema multiusuario terminado.

## 6. Qué darle a Claude Code

Abre **toda la carpeta AlbaLift**, no únicamente `demo-para-subir`, en tu entorno de Claude Code. Los archivos de entrada son:

- `CLAUDE.md`: instrucciones de trabajo, comandos, arquitectura y límites.
- `GUIA_ALBALIFT.md`: este manual funcional y de publicación.
- `docs/SPEC.md`: especificación original completa.
- `docs/STATUS.md`: estado actual comprobado.
- `docs/TEST_REPORT.md`: resultados y alcance de pruebas.
- `docs/PRODUCCION.md`: trabajo necesario para conectar usuarios, datos y servicios reales.

Prompt para publicar **esta demo**:

> Lee CLAUDE.md y GUIA_ALBALIFT.md. Quiero desplegar la demo estática de AlbaLift. Instala con npm ci, ejecuta los controles relevantes y npm run demo:build. Ayúdame a subir solamente demo-para-subir a mi proyecto Netlify. Conserva todos los módulos y la marca. No despliegues el armazón Next.js ni añadas credenciales al cliente. Verifica después la navegación, una lectura, un PDF y el modo offline en la URL elegida.

Prompt para convertirla en aplicación con usuarios reales:

> Lee CLAUDE.md, docs/PRODUCCION.md, docs/SPEC.md y docs/STATUS.md. Conserva la interfaz y las reglas de la demo, y completa la aplicación multiusuario con BFF Next.js, Supabase Auth/Postgres/Storage privado y correo real. La demo local es referencia funcional, no autorización de seguridad. Diseña migraciones y comandos transaccionales, aplica permisos en servidor y RLS, integra cada módulo y prueba aislamiento, concurrencia, offline y restauración. Trabaja en desarrollo/staging y documenta lo verificado. No publiques producción, envíes mensajes a terceros ni uses datos reales sin la autorización correspondiente.

## 7. Estructura del ZIP

```text
AlbaLift/
  demo-para-subir/        Compilación lista para hosting estático
  components/demo/       Pantallas, formularios y mapa
  lib/demo/              Esquema, datos, motor, persistencia y archivos
  app/                   Armazón Next.js/BFF existente
  supabase/migrations/   Migración inicial de acceso; no cubre todos los módulos
  tests/                 Reglas y pruebas PostgreSQL/RLS
  e2e/                   Recorridos de navegador
  public/                Iconos, manifiesto, fuente y headers
  scripts/               PWA y validación
  docs/                  Especificación, estado, pruebas y producción
  CLAUDE.md
  GUIA_ALBALIFT.md
  README.md
  package.json
  package-lock.json
```

## 8. Solución de problemas

| Situación | Qué hacer |
|---|---|
| Página vacía al abrir un archivo local | Usa un servidor HTTP/HTTPS o Netlify Drop; no `file://`. |
| No aparecen cambios en otro celular | Es normal: cada navegador tiene su propia copia. Descarga/restaura el respaldo para trasladarla. |
| La importación falla | Usa una sola hoja, valores sin fórmulas, máximo 500 filas/5 MB; revisa mapeo, energía, sede y códigos únicos. |
| No permite una lectura | Revisa unidades, fecha, segmento y crecimiento posible. Para un contador reemplazado usa Cambio de horómetro. |
| No permite cerrar la orden | Primero debe estar En curso y todos los resultados deben dejar de estar Pendiente. Justifica No aplica. |
| Sigue bloqueado después de cerrar OT | Resuelve la falla crítica con evidencia. Otra causa activa puede mantener la parada. |
| Mapa no visible | Verifica conexión/WebGL. Usa el listado y las coordenadas manuales. |
| PDF no descarga | Verifica que subiste también `fonts/` y `assets/`, y espera a cargar el módulo PDF. |
| Una actualización muestra la versión anterior | Cierra todas las pestañas/PWA del sitio y vuelve a abrir. Conserva primero tu respaldo. |
| Otra pestaña modificó el equipo | La vista se actualiza; reabre el formulario y revisa los valores antes de confirmar. |

**Crédito permanente:** Programa realizado por AlbaVision · 3142832950.
