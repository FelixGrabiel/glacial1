
## Marcas de la secuencia sin identificador (01/12/2026)
- **Caso:** B7L, 30/11, Noche. En «Agregar paradas», al elegir SCALA quedaba marcada BELLS.
- **Causa:** los tramos de la secuencia de esas dos programaciones no tenían `id` (los dos eran «null»). Elegir uno buscaba «el tramo null» y encontraba siempre el primero. En PROD había más paradas guardadas con tramo vacío o «undefined».
- **Arreglo en `16-paletas.js`:** `tramosSecuenciaTurnoPaletas` le da a cada tramo sin id uno estable: `tr_<id de la programación>_<orden>`.
- **Arreglo en `16g-paradas-tramo.js`:** también acepta el id viejo (`idAntes`). Así, una parada ya guardada con «null» sigue en la marca donde estaba.
- Solo cambia la página. Prueba: `tests/paradas-tramo-sin-id.test.js`.
