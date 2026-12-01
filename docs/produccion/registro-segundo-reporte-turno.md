# Segundo reporte del mismo turno: no se repite lo ya finalizado (01/12/2026)

**Caso real (PET2, 30/11, Día):** se finalizó un reporte con Scala_Gas (25,740 UND) y luego se abrió otro reporte para el resto del turno. El llenado automático volvió a cargar Scala_Gas, con sus 9 paletas, la programada de 15,000 y las paradas de Calibración y Bobinas. Lo puso primero en la producción 1. Al borrarle la marca, el sistema la volvía a poner en la 3 y luego en la 4. La producción 1 quedó sin marca pero con 25,740 UND, así que «Falta para finalizar» pedía marca, presentación, sopladas, calidad, mermas y CO2 de producciones que no existían.

**Por qué pasaba:** Paletas, programación y paradas de Avance son del **turno**. El llenado no miraba si otro reporte del mismo turno ya las tenía.

**Arreglo:**
- `35-autollenado-registro.js`: se descuenta lo que ya tienen los otros reportes **finalizados o reabiertos** de la misma línea, fecha y turno (Día + Intermedio, o Noche):
  - **UND de Paletas** = total del turno − lo ya reportado del mismo producto.
  - **Programada** = programada del turno − lo ya reportado.
  - **Paradas de Avance** que ya están en otro reporte no se vuelven a cargar.
  - Si al producto no le queda producción nueva, no se carga nada.
- **Producción sin marca** (se le borró la marca): se quita lo que puso el llenado automático (UND, programada, horas, paradas automáticas y la presentación puesta sola). Lo escrito a mano se conserva.
- `35c-autollenado-completo.js`: una marca ya finalizada en otro reporte del turno, sin producción nueva, no se agrega sola en otra pestaña. Si ya la había puesto el llenado y nadie escribió nada en ella, se quita. Con algo escrito a mano (sopladas, calidad, mermas, CO2…) se respeta.
- `06-registro.js`: la producción 1 de un reporte nuevo ya no toma ese producto de la programación.
- Si la misma marca vuelve a producir más tarde en el turno, el segundo reporte la carga solo con la diferencia.

Solo cambia la página: no hay migración. Prueba: `tests/registro-segundo-reporte.e2e.js`.
