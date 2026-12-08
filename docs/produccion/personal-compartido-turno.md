# Personal del turno: se ingresa una sola vez (07/12/2026)

**Pedido:** con 2, 3 o 4 marcas en un turno, el supervisor hace un reporte por marca y tenía que escribir el personal en cada uno.

**Cómo funciona ahora** (`06-registro.js`, sección «Personal del turno»):
- Al abrir un reporte nuevo **sin personal escrito**, se copia el personal de otro reporte de la **misma línea, fecha y turno**. El turno Día + Intermedio cuenta como uno, y la Noche va aparte. Se toma primero un reporte finalizado y, si hay varios, el más reciente. No se usan los reportes anulados ni eliminados.
- Un aviso azul dice de qué reporte se copió: «👥 Mismo personal del turno — ya está puesto (N personas)», y debajo «Se tomó del reporte de Scala de esta línea y turno». Tiene dos botones:
  - **Vaciar y escribir a mano**: deja la lista en blanco y ya no se vuelve a llenar sola.
  - **Volver a copiar**: trae otra vez el personal del otro reporte.
- **Se copia solo al crear el reporte.** Después, cada reporte es independiente: corregir un nombre aquí no cambia el otro reporte, y lo que se corrija allá no llega aquí (decisión del dueño: «No» a propagar cambios).
- Si cambias la fecha, la línea o el turno y no tocaste la copia, la copia se quita porque era de otro turno. Si ya la corregiste, se respeta.
- Un reporte finalizado (bloqueado) nunca se rellena.

El Reporte diario ya juntaba el personal de todos los reportes del turno sin repetir nombres, así que no cambia.

Solo cambia la página: no hay migración. Prueba: `tests/personal-compartido-turno.e2e.js`.
