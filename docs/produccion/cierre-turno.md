# Cierre progresivo de marcas y Cierre de turno (Paletas)

**Archivos:** `js/produccion/16f-cierre-marcas.js` · `supabase/migraciones/glacial_69_cierre_turno.sql` · prueba SQL `supabase/pruebas/cierre_turno.sql` · pruebas `tests/cierre-marcas.test.js` y `tests/cierre-marcas.e2e.js`.

## Qué hace
Debajo de la **Secuencia del turno** (Producción › Paletas) aparece el panel **«Cierre de turno»**:

1. **Franja de estado**: `N pendientes por subir` (cola offline del equipo), `N de M marcas cerradas` y «Todo listo para envío rápido» o la advertencia que corresponda.
2. **Tarjetas por tramo** de la secuencia:
   - *Cerrado ✓*: hora de corte, paletas del tramo, saldo (paq) y quién cerró. La última cerrada tiene «Reabrir» (pide motivo).
   - *En curso*: acumulado de paletas completas, campo **Saldo (paq)** (vacío = 0) y botón **«Cerrar marca»**.
   - *En espera*: el resto.
3. **«Cerrar marca»** fija la hora de corte real (hora de Lima del equipo), congela las paletas completas acumuladas, guarda el saldo, bloquea la tarjeta y activa la siguiente. La captura rápida de paletas pasa sola a la siguiente marca.
4. **La última marca** no tiene botón propio: se cierra con **«Enviar cierre de turno»**, que queda deshabilitado mientras haya registros sin subir, rechazados, marcas anteriores abiertas o sin conexión con el servidor.

Paletas por tramo = acumulado de la marca/presentación − lo ya congelado en tramos anteriores cerrados de la misma marca (ej. Scala retoma después de Bells).

## Reglas en el servidor (glacial_69)
- Tablas `public.cierre_tramos` (estado abierto/cerrado, hora de corte, `cerrado_en`, paletas acumuladas y del tramo, saldo, quién, evento del equipo, reapertura) y `public.cierres_turno` (consolidado: `closed_at`, `closed_by`, `resumen`, totales, observaciones, `sync_estado`, evento).
- Sin acceso directo desde el navegador (RLS sin políticas); todo pasa por funciones:
  - `cierre_turno_listar(linea, fecha, turno)` — permiso de ver resumen.
  - `cierre_tramo_cerrar(p)` — permiso de operar; exige orden, rechaza doble cierre (23505), idempotente por `client_event_id`, hora de corte no anterior al tramo previo (turno noche cruza medianoche).
  - `cierre_turno_enviar(p)` — todas las marcas menos la última cerradas, 0 pendientes; cierra la última y consolida. Reintento con el mismo evento devuelve el mismo cierre.
  - `cierre_tramo_reabrir(...)` — solo la última cerrada, con motivo; si el turno ya se envió solo Administrador/Jefe y se anula el envío.
- No cambia `fs_items`, snapshots ni migraciones anteriores.

## Estado
- glacial_69 aplicada en **PRUEBAS**; **no** en producción (se aplica con «Aplica en producción»). Sin ella el panel muestra «Falta aplicar glacial_69».

## Paradas por marca (glacial_70 · 16g-paradas-tramo.js)
**Archivos:** `js/produccion/16g-paradas-tramo.js` (lógica y tiempo real) · `16f-cierre-marcas.js` (panel) · `29-avance-produccion.js` (modal «Agregar paradas», texto e imagen) · `supabase/migraciones/glacial_70_paradas_tramo.sql` · pruebas `tests/paradas-tramo.test.js`, `tests/paradas-tramo.e2e.js` (dos equipos a la vez) y `supabase/pruebas/paradas_tramo.sql`.

### Reglas
1. Toda parada pertenece a un **tramo** (marca + presentación de la Secuencia del turno), venga de Nuevo registro o de Avance/Cierre.
2. **Automática por hora de inicio:** el tramo cuyo intervalo `[inicio, hora de corte)` la contiene; el tramo en curso va hasta «ahora». Las de Nuevo registro van al tramo de su cuadro (si la marca se repite, decide la hora del cuadro). El supervisor puede elegir otra a mano (queda «elegida a mano» y constancia en el servidor).
3. **Sin hora:** el supervisor elige la marca; mientras no la tenga queda **pendiente** (franja amarilla con «Asignar»).
4. **Cruza la hora de corte:** se parte en partes enlazadas (`paradaPadreId`); el total no cambia. Vale para el refrigerio.
5. **Cambio de formato:** se carga a la marca que **entra** (programada, etiqueta CAMB) y se muestra como tarjeta «Cambio X → Y».
6. **Ratio de la marca** = producción del tramo (paletas × unidades por paleta) ÷ horas efectivas (duración del tramo − programadas − no programadas).
7. **Total turno** = suma de marcas; las pendientes también suman minutos de parada.
8. **Cerrar marca** abre una confirmación con el resumen y la lista de paradas; exige «Revisé las paradas de esta marca». La última marca pide la misma casilla antes de «Enviar cierre de turno».
9. **Enviar cierre de turno** se bloquea con paradas pendientes (pantalla y servidor). En turnos anteriores al 26/11/2026 las pendientes no bloquean.
10. **Marca cerrada:** se le pueden agregar paradas olvidadas («+ Parada olvidada a X») sin reabrirla; se recalcula su resumen y queda quién y cuándo.
11. **Avance y Cierre (texto de WhatsApp e imagen):** *27/11/2026: a pedido de la planta se siguen enviando POR FORMATO, como antes (detalle por formato, marcas, paradas de cada formato, ratio real con paradas / sin paradas / diferencia y resumen del avance). El formato general queda en el código (`avTextoWhatsAppGeneral`, `avCanvasSnapshotGeneral`) sin usarse.* Formato general: un bloque general por línea con la producción de cada marca, producción total, horas efectivas, ratio del turno, personal y una sola lista de PARADAS ordenada por hora (las sin hora al final con «—»), con el pie Programadas / No programadas / Total.

### Tiempo real y sin conexión
- Las paradas de `sync/avancesTurno` se escuchan desde el panel aunque no esté abierta la pestaña Avance. `cierre_tramos`, `cierres_turno` y `paradas_tramo` están en Supabase Realtime (solo lectura para quien ve el resumen): si un supervisor agrega una parada o cierra una marca, las demás pantallas se actualizan solas. El panel no quita el foco a quien está escribiendo.
- Las constancias a glacial_70 pasan por una cola local que se reintenta al volver la conexión; son idempotentes (`client_event_id`) y hay una fila por parada (dos equipos = una parada).

### Estado
- glacial_70 aplicada en **PRUEBAS** (prueba SQL 17/17; la de glacial_69 sigue 21/21) y en **PRODUCCIÓN** (27/11/2026, comprobación 7/7 revertida).

## Una sola parada, vista por marca (27/11/2026 · 35p-paradas-unicas.js)
- Las paradas se registran en **un solo formulario**: «Agregar paradas» (con su Marca (tramo)).
- **Nuevo registro:** cada cuadro ya no tiene tablas propias de paradas; muestra las de **su marca** (solo lectura) con «+ Parada» (abre el formulario con esa marca elegida) y «Editar». Las paradas que ya estaban escritas en los cuadros siguen en la lista única (el formulario las muestra como «Nuevo registro» y se editan ahí). Lo guardado aparece en el cuadro al momento y sigue contando en sus horas efectivas (35-autollenado: la marca de la parada decide su cuadro).
- **Paletas › Cierre de turno:** igual que antes (paradas y ratio por marca).
- **Avance y Cierre:** tarjeta «Paradas del turno» con todas las paradas de cada línea, por hora y con su marca, el total y el aviso de las que no tienen marca.
- Prueba en navegador: `tests/paradas-unicas.e2e.js`.

## Observaciones por línea (28/11/2026)

En Avance y cierre, junto a «+ AGREGAR PARADAS», está **«+ OBSERVACIONES»**. Se abre una caja por línea (PET1, PET2, B7L, Cajas 20L, B20L, Hielo) para la fecha y el turno que se están viendo.

- **Dónde se guardan:** en `sync/avancesTurno › observacionesOperativas`, una por línea, fecha y turno, con quién y cuándo. Se guardan en una sola transacción.
  - No cambia la versión de las paradas, así que no interrumpe a quien está agregando paradas al mismo tiempo.
  - Las observaciones de otros turnos no se tocan y se conservan unos 60 días.
- **Qué sale en el Avance y el Cierre que se generan después:**
  - el texto de WhatsApp (*OBSERVACIONES*);
  - la imagen por formato, una sola vez, en el primer formato de la línea;
  - el detalle.
  Se suman a las observaciones escritas en el Nuevo registro. Quedan congeladas en ese avance.
- **Quitar una observación:** dejar la caja vacía.
- **Quién puede escribirlas:** los mismos que pueden agregar paradas (`avPuedeEditarParadas`).

Prueba: `tests/avance-observaciones.e2e.js`.

## «Agregar paradas»: marcas producidas en el selector (28/11/2026)

Caso PET2 · 27/11 · Noche: se produjo Scala, luego Scala Gas (paletas desde 04:23) y algo de Bells sin programar, pero en «Marca (tramo)» solo salía Scala. Scala Gas seguía «en espera» porque nadie usó «Cerrar marca» al cambiar, y Bells no tiene tramo por no estar programada.

Ahora (`29-avance-produccion.js`, `avTramoFilaHtml`):
- También se ofrece toda marca de la secuencia que ya tiene paletas en el turno, aunque esté en espera («con paletas registradas · falta cerrar la marca anterior»). La parada queda asignada a mano a esa marca.
- Si hay paletas de una marca sin programación, se avisa: «fuera de programación… agrégala en la Programación de este turno» para poder asignarle paradas.
- Lo correcto sigue siendo usar «Cerrar marca» en Paletas al cambiar de marca; así cada marca tiene su hora de corte.

Prueba: `tests/paradas-marcas-producidas.e2e.js`. Solo página; nada que aplicar en la base.

## Paradas que superan el tiempo transcurrido (29/11/2026)

Caso B7L · 28/11 · Noche: de 21:00 a 02:18 (318 min) se registraron 367 min de paradas (fallas de Sopladora 2 y «sopladora #3» de 120 y 150 min, más refrigerio, charla, inicio e insumos) y aun así se produjeron 1,678 und: las sopladoras fallaron por turnos y la línea siguió. El tiempo efectivo quedaba ≤ 0 y el avance mostraba «—» en los dos ratios y en el consumo.

Decisión del dueño: **no cambiar el cálculo**, solo mostrar y avisar (`29-avance-produccion.js`):
- **Ratio real (con paradas)** se muestra siempre que haya producción y tiempo transcurrido (producción ÷ tiempo transcurrido; no depende de las paradas). Ej.: 317 B/H.
- **Ratio sin paradas** sigue en «—» (no se inventa un tiempo efectivo).
- Aviso: «⚠ Las paradas (367 min) superan el tiempo transcurrido (318 min): revisa las que fueron simultáneas o de una sola máquina» en el texto de WhatsApp y en el detalle; en la imagen, «— · paradas > tiempo».

Prueba: `tests/avance-paradas-exceden.e2e.js`. Solo página; nada que aplicar en la base.

## Consumo = ratio real (con paradas) × litros de la presentación (29/11/2026)

Pedido del dueño: el **Consumo (L/H)** es el **ratio real (con paradas)** multiplicado por los litros de la presentación (625 ml, 1 L, 2.5 L, 7 L, 20 L). Antes se multiplicaba por el ratio **sin** paradas, y con paradas casi iguales al tiempo (B7L noche 28/11 a las 04:03) daba **20,580 L/H**. Ahora, con los datos de ese avance: PET2 625 ml ≈ 2,841 L/H, B7L ≈ 2,723 L/H, Cajas 20L ≈ 814 L/H.
`avRatioRealDe(produccion, minutosTranscurridos)` en `29-avance-produccion.js` (línea, formato y avances guardados al volver a abrirlos). Prueba: `tests/avance-paradas-exceden.e2e.js`.

## Requisito: reporte de producción FINALIZADO (16/12/2026)

«Enviar cierre de turno» se habilita solo cuando el reporte de producción de esa línea, fecha y turno está FINALIZADO.
Ver `docs/produccion/avisos-finalizar-reportes.md` (sección del 16/12/2026).
