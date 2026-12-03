# Guía interactiva paso a paso (03/12/2026)

Pedido del dueño: «una guía para modificar las mermas en el sistema; que el usuario elija la guía o el botón y el sistema lo guíe con el cambio».

**Cómo se usa:**
- El usuario toca **«❓ Guía: cómo cambiar las mermas»**. Está en el Asistente › Merma, en el Asistente › Mermas por línea y en Nuevo registro › Mermas (allí dice «❓ Guía»).
- Aparece un menú **«¿Qué quieres hacer?»** con las tareas. Al elegir una, el sistema:
  - **abre la pantalla correcta** solo (por ejemplo, la pestaña Mermas por línea o la revisión del día);
  - **resalta** con un marco amarillo lo que hay que tocar o escribir, y oscurece el resto;
  - **explica** qué poner, en un globo con «Paso N de M», **Atrás**, **Siguiente** y **Salir**. Esc también cierra la guía.
- Cuando el usuario **toca el botón resaltado**, la guía **pasa sola** al siguiente paso. Al escribir en un campo resaltado, muestra «✓ Listo».
- Si lo que hay que tocar no está en la pantalla, lo dice. Por ejemplo: «No hay mermas pendientes en este turno» o «Solo el Administrador puede cambiar la tolerancia».
- En el celular, el globo va abajo y sube solo cuando lo resaltado queda en la mitad de abajo, para no taparlo. La sección «Mermas» plegada del Registro se abre sola.
- La guía **no cambia datos**: el usuario hace el cambio con los botones de siempre.

**Guías de mermas:**

| Guía | Dónde | Pasos |
|---|---|---|
| Escribir las mermas del turno (supervisor) | Nuevo registro | tabla de la marca → kg o unidades, 0 si no hubo → «Falta para finalizar» |
| Registrar una merma nueva | Asistente › Merma | línea → producto → material o producto terminado → insumo → cantidad → motivo → Guardar |
| Validar o rechazar una merma pendiente | Asistente › Merma | Validar / Rechazar |
| Corregir una merma pendiente | Historial › Reportes del día › Revisar y corregir (se abre solo) | línea → «Corregir ✎» → cantidad, insumo o producto → motivo → Guardar corrección |
| Cambiar el peso por unidad de un componente | Asistente › Mermas por línea | línea → peso nuevo (con prueba) → Revisar y guardar → Rige desde → motivo → Guardar |
| Cambiar el máximo de merma permitido | Mermas por línea (solo Administrador) | Editar máximos → % → Guardar máximos |

**Motor:** `js/nucleo/47-guia-interactiva.js`. Para agregar guías de otros temas se usa `glacialGuia.registrar(id, {titulo, para, grupo, pasos:[{ir, el, titulo, texto, espera:'click'|'input', falta}]})`, más `glacialGuia.boton(grupo)` y `glacialGuia.botonTarea(id)`.

**Prueba:** `tests/guia-mermas.e2e.js` (390 y 1280 px).
