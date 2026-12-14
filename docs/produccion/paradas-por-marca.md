
## Marcas de la secuencia sin identificador (01/12/2026)
- **Caso:** B7L, 30/11, Noche. En «Agregar paradas», al elegir SCALA quedaba marcada BELLS.
- **Causa:** los tramos de la secuencia de esas dos programaciones no tenían `id` (los dos eran «null»). Elegir uno buscaba «el tramo null» y encontraba siempre el primero. En PROD había más paradas guardadas con tramo vacío o «undefined».
- **Arreglo en `16-paletas.js`:** `tramosSecuenciaTurnoPaletas` le da a cada tramo sin id uno estable: `tr_<id de la programación>_<orden>`.
- **Arreglo en `16g-paradas-tramo.js`:** también acepta el id viejo (`idAntes`). Así, una parada ya guardada con «null» sigue en la marca donde estaba.
- Solo cambia la página. Prueba: `tests/paradas-tramo-sin-id.test.js`.


## Varios formatos en el turno (14/12/2026)

Caso real: PET2, 14/12, turno DÍA, con 1 L Regular y 625 ml Con gas. Las paradas del 625 se cargaron en Avance y cierre sin hora y
sin marca, y salían en el formato de 1 L.

- **Agregar paradas**: si la línea tuvo más de un formato en el turno (tamaño o tipo de agua), aparece el aviso «Esta línea tuvo N
  formatos…». **No se puede guardar** una parada de Avance sin marca: hay que elegir la marca o poner la hora «Desde».
- **Imagen y texto del avance o cierre**:
  - Cada parada de Avance va al formato de su marca.
  - Si no tiene marca pero sí hora, va al formato que estaba en producción a esa hora («Iniciar» de Producción Actual).
  - Si no tiene ni marca ni hora, sale aparte en **«⚠ PARADAS SIN FORMATO · línea»**, con su total, y no se suma a ningún formato.
- **Turno sin «Secuencia del turno»** (como PET2 el 14/12): antes no salía ningún botón para elegir la marca. Ahora aparece
  «Marca (formato) *» con los productos del turno (programados o con paletas) y vale la misma regla.
- Con un solo formato no cambia nada.
- Prueba: `tests/avance-paradas-sin-formato.e2e.js`.
