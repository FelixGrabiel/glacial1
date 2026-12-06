# Reporte semanal de líneas (06/12/2026)

Imagen para WhatsApp con la producción de **domingo a sábado** de cada línea de Agua, por presentación y marca.

## Dónde está
Asistente › Historial › **Reportes del día** › caja «Reporte semanal de líneas»:
- **Ver**: muestra la imagen tal cual saldrá, con «‹ Semana anterior» y «Semana siguiente ›».
- **Imagen WhatsApp**: en el celular abre el menú de compartir (si la imagen es larga va en 2 o más partes, cortadas entre tarjetas); en el computador descarga la imagen y abre WhatsApp con el resumen en texto.
- **Descargar imagen**: `Reporte_semanal_lineas_<desde>_al_<hasta>.png`.

La semana es la del día elegido arriba en el Historial (domingo a sábado; el número de semana es el ISO del lunes).

## Qué cuenta
- Los **mismos reportes que el Reporte diario** (`glacialReporteDiario.vigentes`, 62b) por línea, fecha y bloque (día/noche): los finalizados; si el turno no tiene finalizado, el más reciente con datos.
- Se suman **todas las marcas** (cuadros) de cada reporte, no solo la primera.
- Borrados (`eliminadoEn`) no entran.

## Indicadores
- **Cumplimiento** = efectiva ÷ programada.
- **Eficiencia** = efectiva ÷ (ratio nominal × horas del turno).
- **Paradas no programadas**: suma de minutos.
- **Producción por día**: tabla de calor; el domingo aparece solo si tuvo producción.

## Avisos al pie («Por revisar con el supervisor»)
- **Doble conteo**: la misma producción a la misma hora en dos reportes (p. ej. en dos presentaciones).
- **Otro reporte dice mucho más**: un reporte del turno que no cuenta tiene ≥ 1.5 veces lo contado.
- **Repetido**: un reporte finalizado descartado por la regla de vigentes.
- **Turnos sin «Finalizar reporte»**: cuentan, pero pueden cambiar.

## Archivos
- `js/produccion/62d-reporte-semanal.js`: modelo, texto, dibujo en canvas, partes y compartir (puro + navegador).
- `js/asistente/83c-reporte-semanal-asistente.js`: caja y ventana en el Asistente.
- Pruebas: `tests/reporte-semanal.test.js` (modelo) y `tests/reporte-semanal.e2e.js` (navegador, 390 y 1280 px).

## Limpieza previa
El 06/12/2026 se anularon 13 reportes «en registro» vacíos o copias idénticas (con respaldo en `auditoriaRegistros`): `supabase/datos/2026-12-06_anular_reportes_repetidos.sql`. No cambió ningún total.
