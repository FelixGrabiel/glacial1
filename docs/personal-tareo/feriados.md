# Tareo: feriados del calendario

Pedido (09/12/2026, feriados 08 y 09/12): «el sistema debería saber qué días son feriados». Decisiones del dueño: **automático**, **horas extras igual que un día normal** (cambio del 09/12/2026; al principio se contaban aparte), **aplica en todos los tareos** (Producción, Maquinistas y Mantenimiento) y **corregir 08 y 09/12**.

## Calendario (`js/nucleo/02c-feriados.js`)
`window.glacialFeriados` (también `module.exports` para las pruebas), sin red ni servicios externos:
- **14 fechas fijas** de Perú: 01/01 Año Nuevo · 01/05 Día del Trabajo · 07/06 Batalla de Arica y Día de la Bandera · 29/06 San Pedro y San Pablo · 23/07 Día de la Fuerza Aérea del Perú · 28 y 29/07 Fiestas Patrias · 06/08 Batalla de Junín · 30/08 Santa Rosa de Lima · 08/10 Combate de Angamos · 01/11 Todos los Santos · 08/12 Inmaculada Concepción · 09/12 Batalla de Ayacucho · 25/12 Navidad.
- **Jueves y Viernes Santo**, calculados cada año desde la fecha de Pascua (algoritmo gregoriano).
- **Ajustes del Administrador** en `adminConfig/feriados` = `{dias:[{fecha,nombre,tipo}], quitados:[fecha]}`: días no laborables o regionales que se agregan, y nacionales que se desactivan (por ejemplo si cambia la ley).
- API: `de(fecha)` → `{fecha,nombre,origen:'nacional'|'admin',tipo}` o `null`; `esFeriado`, `lista(anio)`, `nacionales(anio)`, `pascua(anio)`.

## Tareo (todas las áreas)
- Al abrir un tareo de feriado aparece el aviso **«🎌 Feriado nacional: …»**.
- Marcar **Asistió** en un feriado se guarda como **«Feriado trabajado»** (`tareoEstadoParaFecha`): en el formulario de Producción, en Maquinistas y en Mantenimiento (`28b`), también con «Marcar todos». El botón rápido dice «✔ ASISTIÓ (FERIADO)».
- «Feriado trabajado» admite ingreso, salida y refrigerio igual que Asistió (`tareoEstadoConHoras`): bloqueo por falta de salida (`41`), revisión de horas, maquinistas con salida, trabajo en descanso.
- Al recalcular, `horasExtras` = horas trabajadas − jornada, **igual que Asistió**. `tareoSaldoHoras` también calcula el saldo del Feriado trabajado.
- **No se convierten solos** los tareos ya guardados al abrirlos (evita escrituras masivas); los días anteriores se corrigen una vez, con respaldo.

## Horas extras y horas en feriado
- `46-tareo-horas-extras.js`: una jornada de feriado completa es **válida como cualquier otra**. Tiene saldo, suma horas extras a favor y saldo en contra, y lleva la marca `feriado`. Si está incompleta queda «Pendiente». `TareoHE.datos()` devuelve `feriados` (las válidas en feriado) y `enFeriado` (minutos trabajados en feriado, como dato informativo).
- Panel Horas extras: cuarto indicador **«🎌 Horas en feriado»**; tarjeta HORAS EXTRAS: «🎌 Trabajadas en feriado: X»; en las tablas, la jornada del feriado muestra sus horas extras con la marca 🎌.
- Exportación RRHH (`38`): Feriado trabajado cuenta como atendido; hoja Totales con columna **«Horas en feriado»** (antes «Min. en feriado») (informativa; las horas extras del feriado ya están en el saldo).
- Reporte general del Asistente (`73`): Presentes y las fórmulas `COUNTIFS` suman «Feriado trabajado».

## Panel de Administración › Feriados (`js/admin/117-admin-feriados.js`)
Grupo Operación. Por año: lista de nacionales (Desactivar / Volver a activar) y días agregados (Quitar); formulario «Agregar día no laborable o regional». Cada cambio pide motivo ≥ 10 caracteres, usa versión anterior + 1 y deja su fila en `adminAuditoria`.

Servidor: `supabase/migraciones/glacial_78_feriados.sql` agrega `feriados` a los ids de `adminConfig` y exige `dias` y `quitados` como listas. **PRUEBAS: aplicada (8 casos ok) · PRODUCCIÓN: aplicada el 09/12/2026.**

Corrección de datos (09/12/2026, con OK del dueño): `supabase/datos/2026-12-09_feriado_trabajado_0812_0111.sql` pasó 69 personas de «Asistió» a «Feriado trabajado» (08/12: 39 + 20 Producción, 8 Maquinistas; 01/11: 2 Mantenimiento), con respaldo de los 5 tareos en `glacial_fs.respaldo_docs`.

Cambio del 09/12/2026 (pedido del dueño: «las horas extras en los feriados se deben mostrar igualmente»): las horas extras del feriado se calculan igual que un día normal. Los datos ya guardados se recalculan con `supabase/datos/2026-12-09_feriado_horas_extras.sql`. Ese script deja respaldo y tiene modo ensayo; APLICADO en PRODUCCIÓN el 09/12/2026, después de publicar el PR #257: 45 personas, 119.5 h, 4 respaldos, 0 pendientes.

## Límites
- La cuenta compartida de Mantenimiento no lee `adminConfig`: ve solo los feriados nacionales (no los días agregados por el Administrador).
- Los feriados que el Gobierno declara de un año para otro (días no laborables) hay que agregarlos en el Panel.

## Pruebas
`tests/feriados.test.js` (calendario, Semana Santa, ajustes del Administrador, Asistió → Feriado trabajado en las tres áreas, horas, horas en feriado aparte) · `tests/feriados.e2e.js` (navegador: aviso y botón, Resumen 11 h en feriado vs 2 h extras, Panel › Feriados guarda con versión y motivo) · `supabase/pruebas/feriados_admin_config.sql` (8 casos del servidor).

## Estados «Descanso por feriado» y «Falta injustificada» (10/12/2026)
Pedido de Mantenimiento. Dos opciones nuevas en la asistencia del tareo (todas las áreas):
- **Descanso por feriado**: no trabajó porque era feriado, o lo toma a cambio de un feriado trabajado. Se puede elegir **cualquier día** (no solo los del calendario). Cuenta en **Descansos**, no lleva horas; en el Excel/imagen de RRHH sale «DESC. FERIADO».
- **Falta injustificada**: la falta ya se revisó y **no** se justificó («Falta por justificar» sigue siendo la pendiente). Cuenta en **Faltas**, no lleva horas; en RRHH sale «FALTA INJUST.» en rojo.
Ambas tienen columna propia en el Resumen mensual (pantalla y Excel), en la ficha de la persona y en los indicadores del Excel del día. Los tareos ya guardados no cambian. Prueba: `tests/tareo-estados-nuevos.test.js`.
