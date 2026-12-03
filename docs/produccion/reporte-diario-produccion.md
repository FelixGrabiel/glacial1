# Reporte diario de producción (formato de la planta)

Desde el 23/11/2026, el botón **Registro › Gráficos › 🖼️ Exportar PNG** genera el *Reporte diario de producción* con el formato de los Excel de la planta, uno por registro (línea, fecha y turno): PET1, PET2, B7L, Cajas 20L y B20L.

Código: `js/produccion/62b-reporte-diario.js` (modelo + dibujo en canvas). Pruebas: `tests/reporte-diario.test.js`.

## Contenido

1. **Encabezado**: línea, fecha, día, turno, semana ISO, juliano y estado, más cuatro cifras: producción efectiva, producción de la semana, ratio real (con paradas) y ratio sin paradas.
2. **Datos del turno**: ingreso y salida del personal (horario del bloque), número de personas (personal del registro con nombre), horas de producción, paradas y horas efectivas.
3. **Producción**: una columna por cuadro (formato) con marca, presentación, ratio nominal, lote, vencimiento, horas, paradas, programada, efectiva, sopladas/disponibles, calidad, ratio real, ratio sin paradas, diferencia por paradas, no cumplida y paletas.
4. **Nueve gráficos**: Producción, Tiempo efectivo vs. paradas, Indicadores, Mermas, Insumos, Tiempo de paradas, Producción de la semana, Sopladas/Disponibles vs. efectivos (en Cajas 20L: Total por turno) y Asistencia del personal.
5. **Tablas de la semana** (lunes a domingo, día y noche): producción, sopladas o disponibles y personal con el % del requerido.
6. **Observaciones** (una por línea) y **firmas**: líder de línea (persona del registro cuyo cargo o posición dice «Líder») y supervisor (quien registró).

## Reglas

| Dato | Cálculo |
|---|---|
| Ratio sin paradas | producción efectiva ÷ horas efectivas (el ratio oficial) |
| Ratio real (con paradas) | producción efectiva ÷ horas de producción (= «Ratio Producción Efectiva» del Excel) |
| Disponibilidad, rendimiento, calidad, OEE, cumplimiento, eficiencia, producción nominal | `calcDerived` del registro (06-registro.js), no las fórmulas del Excel |
| Color de los indicadores | metas configuradas (`glacialMetasIndicadores`) |
| Mermas | unidades ÷ producción efectiva, todos los componentes de la línea |
| Sopladas / disponibles | `produccion.sopladas` del cuadro: botellas sopladas (PET1, PET2), bidones soplados (B7L), bidones disponibles (B20L); Cajas 20L no tiene |
| Semana | registros oficiales de la misma línea, de lunes a domingo |
| Personal requerido | `sync/configIndicadores.personalRequerido`; valores iniciales PET1 7, PET2 8, B7L 11, Cajas 20L 11, B20L 5 |

El **personal requerido** (y la vida útil de la línea) lo cambian el Administrador y la jefatura con el botón **👥 Personal y vida útil** de la misma pestaña.

Lo que el registro no guarda (hora de refrigerio, jornada) no se muestra. Un dato vacío aparece como «—».

La plantilla anterior (`62-reporte-registro.js`) queda de respaldo si el archivo nuevo no carga, y «📈 PNG con gráficos (detalle)» sigue igual.

## WhatsApp y Excel (23/11/2026)

En Registro › Gráficos:

- **📲 Enviar imagen por WhatsApp** y **📲 Enviar Excel por WhatsApp**. En el celular abren el menú de compartir del teléfono con el archivo: se elige WhatsApp y el chat. En la computadora descargan el archivo y abren WhatsApp con un resumen escrito (producción, ratios, paradas, OEE y semana) para adjuntarlo. Es el mismo mecanismo que usa Hielo.
- **📊 Exportar Excel** baja el Reporte diario en Excel (`js/produccion/62c-reporte-diario-excel.js`), con tres hojas:
  - **Reporte diario**: el formato de la planta en A4 (una página de ancho). Usa **fórmulas** para horas de producción (cruza la medianoche), horas efectivas (en rojo si son negativas), ratio real, ratio sin paradas, diferencia, no cumplida y totales. Incluye indicadores con meta y semáforo, mermas con barras, insumos, paradas, personal, tablas de la semana con % del requerido, observaciones y firmas.
  - **Gráficos**: la imagen del reporte.
  - **Datos**: una fila por formato, con filtros.
- **📑 Excel detallado**: el libro anterior de 7 hojas, sin cambios.

Pruebas: `tests/reporte-diario-excel.test.js`. Con `GLX_LIBS` arma el libro con ExcelJS y revisa fórmulas, hojas e imagen; sin la librería, solo revisa la conexión con la página.

## Reporte diario POR MARCA (01/12/2026)
Cada parada, merma e insumo va **con su marca**, nunca todo junto. El total del turno es la **suma de las marcas**, con fórmulas vivas en el Excel.

**Modelo** (`62b-reporte-diario.js › modelo`; el Excel, la imagen y la previsualización salen de él):
- `marcas[]`: una por cuadro con marca y producción. Trae `{clave, marca, presentacion, color, tinte, inicio, fin, efectiva, programada, horas, pProg, pNoProg, horasEfectivas, indicadores[6], mermas[{item,peso,unidades,pct}], insumos[[nombre,valor]], paradas[{hora,descripcion,tipo P/NP,causa,minutos}]}`.
- **% merma por marca** = und de la marca ÷ producción efectiva de esa marca.
- **% total** = suma de und ÷ efectiva total.
- `sinMarca`: lo que está en un cuadro sin marca o sin producción. No se reparte a ojo y se avisa en `avisosMarca`.
- Comprobación interna: marcas + sin marca = total. Si no cuadra, aparece el aviso «Diferencia de X en …».
- Se mantienen `indicadores`, `mermas`, `insumos`, `paradasDetalle`, `turno` y `total` como TOTAL, para la imagen de WhatsApp y los demás usos.
- Funciones nuevas: `agruparMermasPorCuadro(rec)` y `agruparInsumosPorCuadro(rec)`. Aplican `agruparMermas` y `agruparInsumos` (08) a cada cuadro, sin duplicar conversiones. También `disposicionMarcas(n)`.

**Excel** (`62c`):
- Con 2 o más marcas, o algo «Sin marca», aparecen las secciones:
  - **INDICADORES Y TIEMPOS POR MARCA**: el TOTAL lleva ✔ / ✖ / ● según la meta.
  - **MERMAS POR MARCA**: kg · und · % con barra; el encabezado de cada marca muestra su producción; el polietileno va en rollos.
  - **INSUMOS POR MARCA**.
  - **PARADAS POR MARCA**: subtítulo por marca con horario y subtotal; TOTAL con «P x · NP y» calculado con SUMIF.
- Hasta 3 grupos van lado a lado. Con 4 o más, van en bloques apilados («MARCA · …») más un bloque TOTAL.
- Cada marca conserva un color fijo en todas las secciones; el TOTAL va en azul marino.
- Los TOTALES son fórmulas `SUM`. El libro pide recalcular al abrir.
- Con una sola marca, el Excel sale como siempre.
- Hoja nueva **«Datos por marca»**: una fila por fecha · turno · línea · marca · tipo · concepto · valor, con filtros. La hoja «Datos» (una fila por formato) sigue igual.

**Asistente › Historial › Reportes › «Reporte diario por línea»** (`js/asistente/83b-reporte-diario-asistente.js`, opción nueva; el Reporte General sigue igual):
- Se elige la línea. El día y el turno son los del Asistente.
- Botones: **Previsualizar**, **Descargar Excel** e **Imagen WhatsApp**.
- Vista **Todas / Por marca / Total**:
  - Una tarjeta plegable por marca, con su color: OEE, paradas, horas efectivas, cumplimiento, mermas (kg · und · %), insumos y paradas.
  - Una tarjeta TOTAL y una tarjeta «SIN MARCA».
  - Si hay algo sin marca, aviso con «Asignar marca», que abre el reporte en Nuevo registro.
- Si hay 2 reportes del mismo turno, se elige cuál ver.
- **Tiempo real:** con la vista abierta, el modelo se vuelve a armar con los datos vivos cada 2.5 s. Si algo cambió en este u otro equipo, la vista se repinta sola.
- «✎ Mermas y saldos del Asistente» abre la corrección de siempre del Asistente. Lo demás se corrige donde nace.

Pruebas:
- `tests/reporte-diario-marca.test.js`: caso B7L 01/12 (SCALA 4,700 + BELLS 3,116), sin marca, una marca, 4 marcas y el libro con ExcelJS.
- `tests/reporte-diario-asistente.e2e.js`: 390 y 1280 px.
- El libro se verificó recalculado en LibreOffice: 72.6 / 78.2 / 74.9 %, 2.93 %, 1,004.32 y 176 min.

## Qué reportes del turno se usan (03/12/2026, revisado con datos reales)

- **Con reportes finalizados**: se usan los finalizados (o reabiertos). Si dos o más repiten el mismo producto (misma marca y
  presentación, con horario que se cruza o con la misma producción), ese producto cuenta **una sola vez**: la versión más reciente.
  Así, un turno con 4 reportes rehechos ya no suma la producción 2 o 3 veces. Marcas distintas (Scala y Fontlife) se suman.
- **Sin reportes finalizados** (turnos de noche que nunca se cerraron como reporte, aunque cada producto sí esté finalizado):
  se usa el reporte más reciente **que tenga producción**, no la copia vacía que se abrió después.
- **Stretch film en rollos** (2 kg y 17 kg, que anota el supervisor): sale en «Datos del turno» del reporte diario, en su hoja
  «Datos», y en el Reporte General (bajo Insumos de cada línea y en la hoja «Datos»).
- La regla es la misma en el Reporte diario por línea (62b `vigentes`) y en el Reporte General / Asistente (70 `registrosVigentes`).
  Prueba: `tests/reportes-repetidos.test.js`.

## Comentarios de paradas y paradas fuera del reporte (03/12/2026)

- Los comentarios del supervisor van en las **paradas** («Falla de máquina — Etiquetadora detenida»). Si la descripción quedó
  vacía y el comentario solo está en «detalle», el reporte muestra «categoría — comentario» (antes salía vacío).
- **Paradas de Avance / Cierre que no están en el reporte del supervisor** (no se asignaron a ningún producto): con datos reales
  había turnos con 7 de 8 paradas fuera (p. ej. «Escasez de agua», 44 min). Ahora:
  - Reporte diario por línea: sección propia en el Excel y en «Previsualizar», con hora, tipo, comentario, equipo y minutos, y
    filas en «Datos por marca». **No cambian los indicadores** del reporte: para que cuenten, asígnalas en el registro (Agregar paradas).
  - Reporte General: en la tabla de paradas con cuadro «Fuera del reporte», en la hoja «Datos» y con una observación.
- Prueba: `tests/paradas-fuera-reporte.test.js`.

## Observaciones generales del supervisor (03/12/2026)

- **Problema:** lo que el supervisor escribía en «Observaciones generales» (Nuevo registro) se borraba al guardar: la rutina que copia los datos del cuadro 1 al reporte copiaba también las observaciones del cuadro 1, que siempre están vacías. Por eso en la base no había ninguna observación desde el 25/11 y no salían en los Excel.
- **Corrección:** al guardar se conservan las observaciones del reporte. Solo un reporte antiguo sin observaciones toma la del cuadro 1.
- **Reporte diario por línea:** sección OBSERVACIONES (las del reporte y las de cada cuadro, sin repetir; si se juntan varios reportes del turno, las de todos) y columna «Observaciones del supervisor» en la hoja Datos.
- **Reporte General:** en Observaciones, con línea, turno y supervisor («PET 2 (Mañana + Intermedio) · Observación del supervisor …: texto»), y en la hoja Datos con tipo «Observación del supervisor».
- Las observaciones que se perdieron antes de esta corrección no se pueden recuperar (no se guardaron).
- Prueba: `tests/observaciones-reportes.test.js`.

## «Finalizar marca» ya da el reporte, sin «Finalizar reporte» (03/12/2026)

- **Al finalizar una marca** (y quedar guardada) aparece una ventana con el Reporte diario del turno con lo registrado hasta ahora: **Descargar Excel**, **Descargar imagen**, **Enviar Excel por WhatsApp** y **Enviar imagen por WhatsApp**. No hace falta «Finalizar reporte». Si el guardado falla, la marca vuelve a quedar abierta y no se ofrece el reporte.
- El reporte junta los reportes del mismo turno (62b · `modeloDesdeRegistro`); la versión guardada del mismo reporte no se suma dos veces. Si todas sus marcas están finalizadas, sale **CERRADO**.
- **Qué reportes cuentan** (62b, Asistente/Reporte General 70 y `registrosOficiales` de 45): una marca finalizada cuenta aunque su reporte siga «en registro».
  - Si el turno tiene un reporte finalizado, se suman también las marcas finalizadas de los otros reportes (no sus marcas abiertas).
  - Sin reportes finalizados: el reporte más reciente con producción, más las marcas finalizadas de los otros; ante un repetido gana la finalizada.
  - Revisado con los turnos reales desde el 25/11: ningún turno cambia (las marcas finalizadas ya se contaban en esos casos); la regla cubre el caso de un reporte finalizado más otro «en registro» con marcas finalizadas.
- El Reporte General ya usaba la producción de cierre de una marca finalizada («Confirmado»).
- Pruebas: `tests/marcas-finalizadas-reportes.test.js` y `tests/marca-finalizada-reporte.e2e.js`.

## Quitar una marca que se llenó sola (03/12/2026)

- **Caso real:** Fontlife se inició por error en Programación en el turno NOCHE del 02/12 de PET1 (era del turno DÍA). El llenado automático la ponía en el reporte de la noche; «Quitar esta producción» la borraba, pero volvía sola al instante.
- **Ahora:** al quitarla, el reporte la recuerda (`marcasQuitadas`) y el llenado automático no la vuelve a agregar. Lo que llenó el sistema (horas, programado, paradas de Avance/Cierre, Paletas) no impide quitarla; lo escrito a mano (producción, sopladas, calidad, mermas, paradas manuales) sí. Pide confirmación.
- La marca iniciada por error sigue **en Programación** de ese turno: hay que corregirla allí (cancelarla o moverla al turno correcto) para que tampoco salga en Producción actual ni en el Reporte General.
- Prueba: `tests/quitar-marca-auto.test.js`.
