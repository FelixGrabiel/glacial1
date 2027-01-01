# Reporte diario de producción · Hielo (20/11/2026)

Pestaña **Reporte diario** del módulo de Hielo. Reproduce el Excel «REPORTE DIARIO DE PRODUCCIÓN · HIELO EN CUBOS» de la planta, con gráficas industriales, y lo descarga como **Excel** o como **imagen PNG** para WhatsApp. Código: `js/hielo/99-hielo-reporte-diario.js` (modelo y Excel, puros) y la pantalla en `js/hielo/97-hielo.js`.

## Reglas (sacadas del Excel de la planta y comprobadas con sus números)
- **Día de producción** = la **noche de la víspera** (21:00 → 07:00) + el **día** de la fecha (+ Intermedio). El reporte del 19/11/2026 lleva la noche del 18/11 y el día del 19/11 (26,560.25 kg).
- **Kilos reales por bolsa:** la bolsa «3 kg» pesa **3.25 kg** y la «1.5 kg», **1.75 kg**. Esto sustituye el cálculo anterior (3 y 1.5) en **todo** Hielo: Inicio, Historial, Avance y cierre, y el Excel general de planta. Los kilos de reportes antiguos se recalculan con estos pesos.
- **Eficiencia** = kg del turno ÷ capacidad del turno (**34,000 kg**): 33.68 % la noche y 44.44 % el día en el reporte de la planta.
- **N.º de paletas** = bolsas ÷ bolsas por paleta (3 kg → 300, 1.5 kg → 600).
- **Semana** de domingo a sábado; cada columna lleva la noche de ese día más el día siguiente (domingo = noche 15/11 + día 16/11). El número de semana es el ISO (47 para el 19/11/2026).

Los tres valores (kg reales, bolsas por paleta y capacidad) se cambian en **Hielo › Configuración › Kilos reales, paletas y capacidad** (Administrador y jefes). Se guardan en `hieloParametros/config` (`pesos`, `bolsasPorPaleta`, `capacidadTurnoKg`); no hace falta migración.

## Qué contiene
- Tarjetas: kg de la noche, del día, total del día y de la semana, con la eficiencia de cada turno.
- Reporte de personal por turno: ingreso, salida, jornada y responsable (a partir de lo registrado en el reporte del turno).
- **Reporte por marca**: las 14 filas del catálogo en el orden del Excel, con bolsas, tiempo (h), N.º de paletas, lote, vencimiento y peso por turno.
- Cuatro gráficas (se dibujan en canvas, así salen iguales en pantalla, Excel e imagen):
  1. **Producción vs capacidad por turno** (reemplaza «Producción por turno» y «Eficiencia general»): cuánto falta para llenar el turno.
  2. **Kilos por presentación** por turno.
  3. **Producción de la semana** con el promedio (los días sin datos se ven punteados).
  4. **Pareto de paradas** por motivo, con minutos y acumulado.
- Observaciones de los dos turnos. El Excel agrega la hoja «Resumen y semana» (presentaciones, eficiencia, cuadro semanal) y las gráficas como imágenes.

## Lo que todavía no se registra
Estos datos salen vacíos hasta que se agreguen al registro del turno:
- **Tiempo (h)** y **vencimiento** por marca (el modelo ya los usa si llegan en la línea de producción como `horas` y `vence`).
- **Número de personas** del turno.
- **Paradas con minutos:** hoy casi todo queda escrito en Observaciones; el Pareto solo cuenta las paradas registradas con minutos y motivo.
- **Equipo** de cada parada.

## Pruebas
- `tests/hielo-reporte-diario.test.js`: el modelo reproduce las dos hojas del Excel de la planta (kilos, paletas, eficiencia, totales por presentación, semana) y, con `GLX_LIBS`, lee el Excel generado.
- `tests/hielo-reporte-diario.e2e.js`: pantalla, gráficas, Excel e imagen descargados, en navegador real.
- `tests/reporte-hielo.test.js` (kilos reales, configuración) y `tests/hielo-menu-movil.e2e.js` (menú con la pestaña nueva).

## Gráficas de análisis (carta de control, mezcla por marca, mapa de calor)

Además de las 4 gráficas del Excel, el Reporte diario incluye 3 más. Aparecen en pantalla, en el Excel (hoja «Reporte diario») y en la imagen para WhatsApp.

- **Selector de período**: 7, 14 o 21 días (por defecto 14). Aplica a mezcla por marca y mapa de calor.
- **Carta de control diaria**: producción por día de producción (noche anterior + día). Líneas: promedio y límites ±2,66 × rango móvil medio. Usa los últimos 30 días; necesita al menos 8 días completos y finalizados, si no muestra aviso. Los días sin finalizar se dibujan como punto vacío y no cuentan para los límites. Se marca en rojo un día fuera de límites y una racha de 7 días seguidos del mismo lado del promedio.
- **Mezcla por marca**: kg por marca del período, separados por presentación (3 kg y 1,5 kg), con el % del total.
- **Mapa de calor día × turno**: miles de kg por día (columnas) y turno Día/Noche (filas). Casilla punteada = turno sin reporte. Indica en cuántos días la noche produjo más que el día.

No requiere migración de base de datos.

## Reporte por turno (solo noche / solo día)

Arriba del reporte hay un selector **«Reporte de»** con tres opciones:

- **Día de producción (noche + día)**: el reporte de siempre, igual que el Excel de la planta.
- **Solo turno noche**: únicamente la noche. La fecha del selector es la del propio turno (por ejemplo, el 18/11 muestra la noche del 18/11).
- **Solo turno día**: únicamente el día de esa fecha.

En la vista por turno todo se calcula solo con ese turno: tarjetas (kg, eficiencia, bolsas y paletas, jornada y responsable), tabla por marca de un solo bloque, las 7 gráficas (la semana, la carta de control, la mezcla por marca y el mapa de calor usan solo ese turno) y las paradas y observaciones. La semana suma solo ese turno.

El Excel y la imagen de WhatsApp salen con el mismo filtro. En el Excel el otro turno aparece marcado como «NO INCLUIDO EN ESTE REPORTE», y el nombre del archivo termina en `-noche` o `-dia`.

## Compartir por WhatsApp

Junto a «Descargar Excel» y «Descargar imagen» hay dos botones verdes: **«Compartir imagen por WhatsApp»** y **«Compartir Excel por WhatsApp»**. Comparten lo que se está viendo (día de producción o un solo turno).

- **En el celular (Android o iPhone)**: abre el menú de compartir del teléfono con el archivo y un resumen como texto. Se elige WhatsApp y el chat o grupo.
- **En el computador**: descarga el archivo y abre WhatsApp con el resumen escrito. WhatsApp Web no permite adjuntar un archivo de forma automática, así que el archivo se adjunta a mano desde Descargas.

El resumen incluye título, fecha y semana, kg y eficiencia de cada turno, total del día, total de la semana y observaciones.

## Marcas producidas en la imagen

La imagen para WhatsApp incluye, debajo de las tarjetas, la tabla **«Marcas producidas por turno»** (o «en el turno noche / día» si el reporte es de un solo turno). Muestra solo las marcas que sí produjeron, con bolsas, peso (kg), paletas y lote de cada turno, y una fila de total.

## Merma (24/11/2026)

El reporte diario muestra la merma registrada en cada turno, sumada por **ítem + marca + unidad** (UND o KG):

- **Pantalla**: tarjeta «Merma» con las columnas Noche, Día y Total (solo los turnos de la vista elegida).
- **Excel**: tabla **MERMA** debajo del total de la tabla por marca. El total usa una fórmula `SUM` y, si no hay merma, aparece «Sin merma registrada».
- **Imagen**: la merma va junto a las observaciones («OBSERVACIONES Y MERMA»).
- **WhatsApp**: el texto lleva la línea «Merma: …».

Una merma con cantidad 0 no cuenta. Pruebas: `tests/hielo-reporte-diario.test.js`.

## Personal completo (24/11/2026)

- **Excel**: la hoja «Resumen y semana» lista a **todas** las personas de cada turno; antes solo salían las 5 primeras. La lista aparece tal como se registró, con sus grupos y su numeración («Maquinas», «1. Moisés…»). Si hay menos de 5, se mantienen las 5 filas del formato.
- **Guardado**: el reporte guarda hasta **40 líneas** de personal; antes eran 20, contando los grupos.

## Reporte por marca separado por estación (24/11/2026)

La tabla «Reporte por marca» del Excel, la pantalla y la imagen va separada por **estación**:

- **Bloques**: Env. automática, Tolva manual y, al final, «SIN ESTACIÓN» si algún registro no la anotó. Cada bloque lleva su encabezado, sus marcas y su **subtotal** de bolsas, tiempo, paletas o jabas y kilos, por noche y por día.
- **Qué marcas aparecen**: solo las producidas en cada estación, en el orden del catálogo. Las marcas del catálogo sin producción ya no ocupan filas vacías.
- **Marca en dos estaciones**: aparece en cada bloque con su cantidad.
- **TOTAL del turno**: no cambia.

El modelo expone `porEstacion`. `filas`, el catálogo completo, se mantiene para el resumen por presentación y las gráficas. Pruebas: `tests/hielo-reporte-diario.test.js` y `tests/hielo-reporte-diario.e2e.js`.

## Resumen de planta: rango de fechas y turno (01/01/2027)

- **Desde / Hasta**: con un solo día (Desde = Hasta) se ve igual que antes. Con un rango se suman todos los días de producción del rango (máximo 62 días; se puede ir hasta 61 días hacia atrás, lo que la app tiene cargado).
- **Turno**: *Ambos* = noche de la víspera + día (e Intermedio) de cada fecha · *Solo noche* = solo las noches, con la fecha en que **empieza** la noche · *Solo día* = Día + Intermedio. Con un solo turno desaparece la columna del otro.
- **Atajos**: Hoy, Ayer, Esta semana (domingo → hoy), Últimos 7, Este mes.
- Con rango: KPI «Total del rango» y promedio por día con producción, columna «Prom./día», tabla **Día por día**, gráfica de barras por día del rango, y la mezcla del mismo rango (sin el selector «Período de la mezcla»). La imagen y el texto de WhatsApp salen con el rango y el turno.
- «¿Qué pasó en la planta?» sigue siendo de los últimos 7/14/21 días hasta la fecha «Hasta».
- Pruebas: `node tests/hielo-planta-rango.test.js` y `tests/hielo-planta-rango.e2e.js`.

## Resumen de planta: «¿Qué pasó en la planta?» (06/12/2026)

Debajo de las gráficas del Resumen de planta hay 8 gráficas más, solo de **Hielo en cubos**.
- Usan el período elegido: los últimos 7, 14 o 21 días de producción hasta la fecha.
- Cada una lleva debajo una frase con la respuesta.
- El cálculo es puro: `analisisPlanta(o)`, con `o = {fecha, reportes, dias, capacidadTurnoKg}`. Las gráficas salen de `graficosAnalisis(a)`.
- Un día de producción es la noche de la víspera más el día; Intermedio cuenta como día.

| # | Pregunta | Qué muestra |
|---|---|---|
| 1 | ¿Qué turno produce más? | kg de la noche y del día en cada día de producción, el promedio de cada turno, los kg por persona (con `personas` del reporte) y ▲ en los turnos con caídas. |
| 2 | ¿Por qué se para la planta? | Minutos parados por día según el motivo: Falla de equipo, Falta de insumo, Mantenimiento u Otros. Una línea marca los kg del día. Avisa cuando la mayoría está como «Otros». |
| 3 | ¿A qué hora se para? | Minutos de parada según la hora de inicio, de 07 a 06. Cuenta las paradas del arranque de las 07:00 (turno día). Señala las paradas de 4 h o más para revisarlas. |
| 4 | ¿Dónde se pierden bolsas? | Merma de bolsas (ítem «Bolsas», en unidades) por cada 1,000 bolsas producidas de cada marca. Suma aparte la bobina mermada en kg. |
| 5 | ¿Cuánto rinde cada máquina por hora? | kg/h de cada estación de envasado en cada turno: kg de las filas con horas anotadas ÷ esas horas. |
| 6 | ¿Cuántas horas trabaja cada máquina? | Horas anotadas de cada estación por turno, sobre las 12 h del turno. |
| 7 | ¿Cuánto de la capacidad usamos? | kg del turno ÷ `capacidadTurnoKg` de Configuración (34,000 kg). |
| 8 | ¿Con qué presentación rinde más cada máquina? | kg/h y bolsas/h por presentación y estación. |

**Turnos a revisar:** si una estación pasa de **3,000 kg/h** en un turno (`KGH_MAX`), lo más probable es que las horas estén mal anotadas. Ese punto sale en rojo, la frase pide revisarlo y no entra en los promedios de las gráficas 5, 6 y 8.

**Las máquinas son las estaciones de envasado** (Tolva manual y Env. automática). Los reportes no registran las máquinas de hielo. Para medirlas habría que cargar la lista de **Equipos** en Configuración y anotar el equipo en cada parada.

Las 8 gráficas solo salen en pantalla, no en la imagen para WhatsApp.

Pruebas:
- `tests/hielo-analisis-planta.test.js`: los números de las 8 preguntas.
- `tests/hielo-analisis-planta.e2e.js`: las 8 gráficas con su frase, el cambio de período y la pantalla del celular.

## Kg bruto y neto juntos (07/12/2026)
Pedido de gerencia para conciliar con el Avance y cierre:
- Este reporte sigue en **bruto** (kg reales de Configuración: 3.25 / 1.75 kg por bolsa) en los números grandes.
- Debajo de cada tarjeta (Noche, Día, Total del día y Semana) va el **neto** (kg netos: 3 / 1.5) y, en el total del día, la diferencia.
- Excel (hoja «Resumen y semana»): filas «PRODUCCIÓN NETA (KG)», «DIFERENCIA BRUTO − NETO (KG)» y «PRODUCCIÓN NETA SEMANA (KG)».
- Texto de WhatsApp: total del día y semana en bruto y neto, con los pesos por bolsa.
- Solo aparece cuando bruto y neto difieren (cubos y premium); vasos no cambia.
