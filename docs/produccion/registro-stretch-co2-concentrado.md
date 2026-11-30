# Nuevo registro: stretch film, CO2 y concentrado obligatorios (30/11/2026)

Pedido del dueño: en Nuevo registro se anota el stretch film usado (rollos de 2 kg y de 17 kg) y, en PET2, el CO2 y el concentrado de las producciones con gas o saborizadas. **Todo es obligatorio para finalizar.**

Archivo: `js/produccion/06e-registro-insumos.js` (núcleo puro + campos), conectado en `06-registro.js` (validación, campos y enlaces de «Falta para finalizar»).

| Qué | Dónde | Campo en el reporte | Cuándo se pide |
|---|---|---|---|
| Rollos de stretch film de 2 kg | Panel «Stretch film usado en el turno» (antes de Observaciones), **una vez por reporte** (línea y turno) | `stretchFilm.rollos2kg` | Todas las líneas |
| Rollos de stretch film de 17 kg | Mismo panel | `stretchFilm.rollos17kg` | Todas las líneas |
| CO2 usado (kg) | En cada producción (cuadro), junto a Paletas | `cuadros[].insumosBebida.co2Kg` | PET2, marca con gas o saborizada |
| Concentrado usado (UND) | En cada producción | `cuadros[].insumosBebida.concentradoUnd` | PET2, marca saborizada |

- Tipo de agua por la marca, igual que Avance y cierre: «…_Gas» → con gas (solo CO2); Manzana, Maracuyá, Piña Kion… → saborizada (CO2 y concentrado); el resto → regular (nada).
- 0 es un valor válido (no se usó) y se aceptan decimales (medio rollo 0.5). Vacío o negativo: falta.
- Faltan en «Falta para finalizar» («Stretch film: rollos de 2 kg usados (0 si no se usó)», «Producción 2: CO2 usado (kg)»…); cada uno lleva a su campo. Escribir no repinta el formulario (el cursor no se pierde) y la lista se actualiza sola.
- Se guardan dentro del reporte (no necesita migración). Los reportes ya finalizados no cambian.

Pruebas: `tests/registro-insumos.test.js` y `tests/registro-insumos.e2e.js` (PET2 con gas, saborizada y regular, 390 y 1300 px).
