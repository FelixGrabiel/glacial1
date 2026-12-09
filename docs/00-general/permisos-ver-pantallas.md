# Permisos para VER pantallas (09/12/2026)

El Administrador decide quién ve cada pantalla que antes no tenía permiso propio. Se gestionan en **Gestionar usuarios** y en **Panel de Administración › Usuarios / Roles y permisos**, cada uno en su área.

| Permiso | Pantalla | Área | Por defecto (quién la veía antes) |
|---|---|---|---|
| `ver_reporte_semanal` | Reportes › Reporte semanal | Reportes | Quien tiene «Resumen / Reportes» |
| `ver_entrega_turno` | Entrega de turno | Producción | Todos con sesión, salvo la cuenta compartida de Mantenimiento |
| `ver_resumenes_turno` | Resúmenes de turno | Producción | Quien ve la Bitácora de paradas |
| `ver_analisis_paradas` | Análisis de paradas | Producción | Quien ve la Bitácora de paradas |
| `ver_convocatoria` | Convocatoria semanal y Descansos | Tareo | Supervisores, Jefatura, Gerencia y quien gestiona el Tareo o RRHH |
| `ver_intervenciones` | Intervenciones y equipos | Mantenimiento | Mantenimiento (y la cuenta compartida), Jefatura o quien ve la Bitácora |
| `ver_plan_mtto` | Plan anual, Programa semanal e Historial de mantenimiento | Mantenimiento | Quien ve la Bitácora de paradas |
| `ver_catalogo_planificacion` | Velocidades estándar, Productos y parámetros y Horario de producción | Planificación | Jefatura o quien tiene planificación, programar, paletas o avance |

## Cómo se decide
Igual que los permisos de Hielo (`docs/hielo/permisos.md`):
1. Administrador o «todos los permisos» → sí.
2. `-permiso` en el usuario (quitado a propósito) → no.
3. `permiso` en el usuario (dado) → sí.
4. Si no, el valor por defecto de la tabla.

La ficha del usuario marca lo que la persona ve hoy. Al guardar, lo desmarcado que traía por defecto queda como `-permiso`, y lo marcado que no traía queda como `permiso`. **No se tocaron datos de usuarios**: nadie perdió acceso el día del cambio. Se comprobó con los 21 usuarios de PROD (solo lectura): nadie pierde; solo el Jefe de Producción gana ver Productos y parámetros y Horario de producción, porque ya veía Velocidades y van en el mismo permiso.

## Qué NO cambia
- Solo controlan si se **ve** la pantalla. Editar, armar o configurar sigue con sus permisos (convocatoria, planificación, configurar umbrales, Mantenimiento) y quien edita, ve.
- No cambia lo que el servidor deja leer.
- **Modo visualización**: manda la lista de módulos (`23b-modo-visualizacion.js`); los módulos incluyen estos permisos (Reporte semanal va con «Resumen general y reportes»). La Convocatoria, que no es módulo de ese modo, sigue su regla de siempre.
- El menú por áreas (`grupoDelArea`) solo cuenta estos permisos si el Administrador los **dio**: el valor por defecto no hace a nadie de un área.

## Archivos
- `js/nucleo/02d-permisos-vista.js`: definiciones, `permitido`, `aplicar`, `efectivas` y `glacialPermisosFinos` (Hielo + estos, para las pantallas de usuarios). Se agregan solos a `PERMISOS_APP`.
- `tienePermiso` (02-estado.js) los resuelve con ese módulo.
- Pantallas: 62e, 66, 48, 47, 49b (y 49e), 67b, 73 (y 75, 78), 52b, 69.
- Pantallas de usuarios: 10-usuarios.js, 10b-modo-visualizacion-form.js, 110-admin-nucleo.js.
- Pruebas: `tests/permisos-vista.test.js` y `tests/permisos-vista.e2e.js` (navegador, 390 y 1280 px).
