# Ficha de Tareo como imagen (WhatsApp)

Desde el 11/12/2026 la **Ficha de Tareo** muestra dos botones solo para el personal de
**Mantenimiento** (supervisores y técnicos) y **Maquinistas**:

- **📲 Compartir imagen por WhatsApp**: genera un PNG y abre el menú de compartir del equipo
  (en celular aparece WhatsApp). Si el equipo no permite compartir archivos, descarga la imagen.
- **🖼 Descargar imagen**: descarga el PNG.

Producción y el cuadro general (Tareo General) quedan igual.

## Qué lleva la imagen

- Cabecera: nombre, cargo · línea e insignia *Mtto · Maquinistas*, *Mtto · Supervisores*
  (cargo con «SUPERV») o *Mtto · Técnicos*.
- **Solo el cuadro día por día** del mes: fecha con día de la semana, turno, estado, ingreso, **refrigerio**
  (salida–retorno, o la duración si solo se anotó eso; desde el 13/12/2026), salida, tardanza, horas y extras, y una fila **TOTAL DEL MES** (tardanza, horas y saldo de extras).
  Desde el 12/12/2026, a pedido de los supervisores, ya no lleva las casillas del registro ni del resumen
  (siguen en la ficha de la app) para que el cuadro entre completo. Sale igual aunque la ficha se abra
  sin elegir un turno.
- **No lleva DNI.**

## Código

- `js/personal/13x-tareo-ficha-imagen.js` → `window.glacialTareoFichaImagen` (`preparar`,
  `botonesHtml`, `canvas`, `compartir`, `descargar`, `datos`).
- `tareoAbrirFicha` en `js/personal/13-tareo.js` llama a `preparar()` y pinta los botones.
- La «Hora programada» de la ficha usa primero la de la persona y luego la del tareo.
- Prueba: `tests/tareo-ficha-imagen.e2e.js`.

## Filtro de fechas del cuadro (15/12/2026)

Pedido de César (Mantenimiento): poder elegir las fechas del cuadro «Detalle por día» y descargarlo así.

- En la ficha (solo Mtto y Maquinistas), sobre los botones, va el recuadro **«📅 Fechas del cuadro»**:
  - Atajos: *Este mes*, *Mes anterior*, *1.ª quincena* (1–15), *2.ª quincena* (16–fin de mes) y *Últimos 7 días* (termina hoy). Los meses y quincenas toman el mes de la ficha.
  - *Desde* / *Hasta* a mano. Puede cruzar meses. Máximo **62 días**.
  - Debajo dice cuántos registros entran («Detalle del 01/12 al 15/12/2026 · 12 registros»).
  - Si «Desde» es después de «Hasta», o pasa de 62 días, se avisa y los botones de compartir/descargar quedan apagados.
- Al abrir la ficha viene el mes de la ficha, como antes.
- La imagen lleva solo las fechas elegidas:
  - Título «Detalle por día · 01/12 al 15/12/2026» (con el mes completo sigue «Detalle por día · Diciembre 2026»).
  - Fila de total de esas fechas: «TOTAL 01/12–15/12 · N registros · N días trab.» con tardanza, horas y extras sumadas con las mismas reglas del resumen del mes (con el mes completo sigue «TOTAL DEL MES»).
  - Archivo `ficha-tareo-<nombre>-AAAA-MM-DD_al_AAAA-MM-DD.png`.
- El resumen del mes y el resto de la ficha no cambian. Producción sigue sin imagen.
- Código: `js/personal/13x-tareo-ficha-imagen.js` (`atajo`, `cambiarFechas`, `filtrar`, `rango`). Estilos `.tar2-ficha-img-*` en `css/tareo.css`. Prueba: `tests/tareo-ficha-imagen.e2e.js`.
