# Reportes: tiempos en h:mm, muestras de calidad, horas nominales y CO2 (08/12/2026)

**Pedido del dueño:** mostrar en el Reporte diario y en el Reporte General las muestras de calidad, los minutos pasados a horas, las horas de producción nominal y el CO2. Respuestas a la maqueta: formato **h:mm** (1:35 h); horas nominales = **efectiva ÷ ratio nominal**; «muestras de calidad» = el campo **CALIDAD** del registro.

## Reporte diario (`62b-reporte-diario.js`, `62c-reporte-diario-excel.js`)
- **Imagen de WhatsApp:** todas las horas se muestran en h:mm. Por ejemplo, «0:45 / 1:35 / 3:10» en lugar de «0.75 / 1.58 / 3.17».
- **Filas nuevas por producción:**
  - «Horas de producción nominal»: efectiva ÷ ratio nominal. Sin ratio nominal queda «—».
  - «CO2 usado (kg)»: sale de `cuadro.insumosBebida.co2Kg`. Solo aparece si alguna producción lo tiene (PET2 con gas o saborizada).
- La fila de calidad se llama «Muestras de calidad (botellas / bidones / cajas)».
- **Excel:**
  - Los tiempos van como fracción de día con formato `[h]:mm`. Las fórmulas de ratio multiplican × 24, así que los ratios no cambian.
  - Las listas de paradas conservan la columna «Min», que es el dato capturado, y la columna de horas pasa a h:mm.
  - La hoja «Datos» suma tres columnas: «Muestras de calidad», «Horas de producción nominal» y «CO2 (kg)».
  - La hoja «Datos por marca» sigue con valores numéricos (horas decimales y minutos) para las tablas dinámicas.

## Reporte General (`70-asistente-nucleo.js`, `73-reporte-general.js`)
- **Hoja de cada línea:**
  - Paradas prog. / no prog. / total y H efectivas pasan a h:mm. La tabla de paradas conserva «Minutos» y su «Tiempo» pasa a h:mm.
  - Las tarjetas y los totales también muestran h:mm.
  - Columnas nuevas **al final** de la tabla de cuadros (R–U), para no mover las fórmulas de las demás secciones: «Ratio nominal / h», «H producción nominal» (fórmula), «Muestras de calidad» y «CO2 (kg)».
- **Resumen general:**
  - Las paradas pasan a h:mm.
  - «Resumen por línea» suma «Muestras de calidad» y «CO2 (kg)».
  - El gráfico de paradas se muestra en horas.
- **Hoja «Datos»:** suma las filas «Muestras de calidad» y «CO2».

Solo cambia la página: no hay migración.

## Pruebas
- Prueba nueva: `tests/reportes-horas-calidad-co2.test.js`.
- Las fórmulas se recalcularon en LibreOffice con datos de ejemplo:
  - Reporte diario: 14,400 ÷ 4,800 = 3:00 h; ratio real 2,618 y ratio sin paradas 4,547, sin cambios.
  - Reporte General: total de paradas 2:20.
