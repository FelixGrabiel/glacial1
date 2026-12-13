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
