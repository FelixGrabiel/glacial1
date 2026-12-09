# Auditoría de tareos: solo el Administrador

**Desde:** 09/12/2026

**Pedido del dueño:** «la auditoría en RRHH … no lo pueden ver ellos, solo el admin».

## Qué cambió

| Dónde | Antes | Ahora |
|---|---|---|
| Inicio RRHH › Accesos rápidos › «Auditoría» | RRHH y Administrador | Solo el Administrador |
| Pestaña «Auditoría» del Tareo | Quien tenía `moduloRRHH` | Solo el Administrador |
| Pantalla `renderAuditoriaTareos()` y la lectura en vivo de `auditoriaTareos` | Quien tenía `moduloRRHH` | Solo el Administrador. Llamarla desde la consola tampoco la abre. |
| Servidor (`glacial_fs.puede_leer`) | Cualquier cuenta con sesión (`aut and not mant`) | Solo la marca `admin` (rol Administrador), con `supabase/migraciones/glacial_79_auditoria_tareos_solo_admin.sql` |

## Pantalla mejorada (09/12/2026)

`js/personal/40b-tareo-auditoria-vista.js` reemplaza la tabla antigua (últimos 500 eventos con códigos como `EDITAR_INGRESO · horaIngreso`).

- **Fecha del tareo · desde / hasta:** lee `auditoriaTareos` por `fechaTareo` en el servidor. Por defecto: ayer y hoy (fecha operativa). Máximo 5000 cambios por rango; si se llega, avisa que acortes las fechas.
- **Filtros:** área y turno, quién cambió, trabajador (nombre o DNI, sin importar tildes) y tipo de cambio.
- **Totales:** cambios, correcciones, eliminaciones y tareos tocados.
- **Grupos por tareo:** «Producción · 08/12/2026 · Noche», con el número de cambios y el responsable del tareo.
- **Cada cambio en palabras:** «Cambió hora de ingreso: ~~01:27~~ → 19:00», con el motivo debajo.
- **Colores por tipo:**

| Tipo | Color | Acciones |
|---|---|---|
| Registro | verde | `REGISTRAR_…` |
| Corrección | naranja | `EDITAR_…`, `MODIFICAR_…` o `esCorreccion` |
| Eliminación | rojo | `QUITAR_…`, `ELIMINAR_…`, `ANULAR_…` |
| Alta | azul | `AGREGAR_…`, `CREAR_…` |
| Otro | gris | el resto (por ejemplo, `CAMBIO_NO_CLASIFICADO`) |

- **⬇ Excel:** descarga lo filtrado. Columnas: fecha y hora, usuario, rol, área, fecha del tareo, turno, trabajador, DNI, tipo, qué pasó, anterior, nuevo y motivo.
- Los eventos sin fecha de tareo (por ejemplo, configurar el bloqueo) no salen aquí. Están en Panel de Administración › Auditoría.

## Lo que no cambia

- Todos siguen registrando sus eventos en `auditoriaTareos` (`40-tareo-auditoria.js`, solo crear).
- El Panel de Administración › Auditoría consolidada la sigue leyendo; ya era solo del Administrador.

## Código y pruebas

- Permiso: `tareoAuditoriaPuedeVer()` en `js/personal/20-tareo-control.js`.
- Pantalla: `js/personal/40b-tareo-auditoria-vista.js` (`renderAuditoriaTareos`, `window.tareoAuditoriaVista`).
- Pruebas: `tests/auditoria-vista.test.js` (descripción, tipo, filtros, totales y grupos) y `tests/auditoria-solo-admin.e2e.js` (permisos y pantalla en el navegador).

## Estado de glacial_79

- **PRUEBAS:** aplicada el 09/12/2026. Se comprobó que el Administrador lee, RRHH y los demás no, e `incidenciasNoProduccion` sigue igual.
- **PRODUCCIÓN:** aplicada el 09/12/2026 con OK del dueño y verificada con los mismos casos.
