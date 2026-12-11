# Conversiones de etiquetas (ROLL FEED / ANTIGUA (TERMO))

Código: `js/asistente/95b-conversiones-etiquetas.js` · Pruebas: `tests/conversiones-etiquetas.test.js`, `tests/conversiones-etiquetas.e2e.js` · Base de datos: `supabase/migraciones/glacial_76_conversiones_etiquetas.sql`

## Qué es

Cuántas **etiquetas trae cada rollo**, por tipo de etiqueta y presentación. **No** es cuántas etiquetas lleva cada botella. Eso sigue siendo el factor de la receta (Receta por línea / `apFactores`).

| Tipo | 380 ml | 625 ml | 1 LT | 1.5 LT | 2.5 LT |
|---|---:|---:|---:|---:|---:|
| ROLL FEED | 5,000 | 3,500 | 2,250 | 1,600 | — |
| ANTIGUA (TERMO) | 1,562 | 1,100 | 1,000 | — | 570 |

La tabla oficial vive en el código como **versión 0**. Cada tipo y presentación es una conversión aparte: los valores no se intercambian entre tipos ni entre presentaciones.

## Fórmulas

- Etiquetas requeridas = Producción (UND) × factor de la receta (etiquetas por unidad). No se asume 1 por unidad.
- **La conversión es POR KG** (04/12/2026, Producción: «Es 5000 por kg»): cuántas etiquetas hay en 1 kg de rollo, para ROLL FEED y ANTIGUA (TERMO).
- Kg equivalentes = Etiquetas requeridas ÷ Etiquetas por kg. Se guardan con todos sus decimales (consumo teórico). No se redondea.
- Kg reales = consumo real registrado (UND) ÷ Etiquetas por kg.
- Diferencia = kg reales − kg teóricos.
- En el código los campos internos siguen llamándose `rollos`, `porRollo`, `etqPorRollo` (compatibilidad); en pantalla y Excel dice kg.
- Estado: «Normal» si la diferencia es menor que 1 rollo (redondeo) o no pasa la tolerancia (3 %, o la de Administración). Si no, «Consumo alto» o «Consumo bajo».

Cada producción usa la conversión **vigente en su fecha**.

## Dónde está

- **Asistente › Receta por línea › «Conversiones de etiquetas»** (también en Administración › Mermas y consumos › Receta por línea). Aquí se administran las conversiones:
  - dos grupos, ROLL FEED y ANTIGUA (TERMO);
  - el valor vigente de cada presentación;
  - una calculadora;
  - el historial de versiones.
  
  «Modificar conversión» pide el tipo, la presentación, las etiquetas por kg, la fecha de vigencia y un motivo obligatorio. Luego muestra un paso de **confirmación** con el valor anterior, el nuevo y la variación. Una versión **programada** (que aún no rige) se puede anular, con motivo.
- **Asistente › Insumos › «Etiquetas en rollos»**. Muestra el consumo teórico y el real:
  - por presentación y tipo, por turno, por línea, y el detalle por orden;
  - el período puede ser el día, 7 días o 30 días;
  - una comparación entre ROLL FEED y ANTIGUA.
  
  Almacén también entra a esta vista.
- **Reporte General (Excel)**: hoja «Etiquetas (kg)» con estas columnas:
  - Presentación, Tipo de etiqueta, Producción;
  - Factor de consumo, Etiquetas requeridas, Conversión;
  - Kg equivalentes, Consumo real (kg), Diferencia (kg), Estado.
- **Resumen del Asistente** (avisos de los últimos 7 días):
  - consumo alto o bajo frente al estándar, nunca por redondeo;
  - un factor de receta mayor que 5 etiquetas por unidad, que probablemente es el número de etiquetas por kg.
- **Merma de etiqueta en el Registro (PET1 y PET2, desde el 11/12/2026)**: la merma que el supervisor pesa en kg se convierte a UND con esta tabla, según la presentación del cuadro: UND = kg × etiquetas por kg.
  - 2.5 L usa la etiqueta bobina (ANTIGUA, 570/kg); 380 ml, 625 ml, 1 L y 1.5 L usan ROLL FEED (5 000, 3 500, 2 250 y 1 600/kg), como la receta (ETIQUETA_BOBINA_2_5L / ETIQUETA_RF_*).
  - Ejemplo: PET2 Scala 625 ml, 0,25 kg → 875 UND (antes 391 con el divisor fijo de 0,64 g).
  - Si la presentación no se reconoce, se usa el divisor de la línea de Asistente › Conversiones, como antes. La Etiqueta de B7L no cambia.
  - Código: `mermaEtiquetaPorKg` (01-config.js), usado por `calcularValoresMerma` (06-registro.js). Pruebas: `tests/merma-etiquetas-presentacion.test.js`.
  - Los reportes de PET1/PET2 desde el 01/12/2026 se recalcularon con `supabase/datos/2026-12-11_recalcular_merma_etiqueta_pet.sql`.
- **GLACIAL AI e informes**: `glacialEtiquetas.analisis(desde, hasta)` devuelve en un solo objeto:
  - las filas;
  - los totales por turno, por línea y por presentación;
  - la comparación ROLL FEED / ANTIGUA;
  - las alertas;
  - las conversiones vigentes.

## Qué insumo es de qué tipo

Si el insumo tiene el campo `etiquetaTipo` (`ROLL_FEED` o `ANTIGUA`), manda ese campo. Si no, el tipo se deduce del código o del nombre:

- «RF» o «roll feed» → ROLL FEED;
- «bobina», «termo» o «antigua» → ANTIGUA (TERMO).

La presentación sale del insumo («1.5 L», «625») y, si el insumo no la dice, de la presentación producida. La Etiqueta B7L y la B10L no tienen conversión a rollos.

## Consumo real

El consumo real sale solo de lo que **se registró**, nunca de una estimación:

- los consumos confirmados del Asistente;
- si no hay, la conciliación con saldos: saldo inicial + entregado por Almacén − devuelto − saldo final.

Sin registro, se muestra «Sin registro de Almacén».

## Versiones e historial

El documento es `apParametros/conversionesEtiquetas`:

```
{ id, version, conversiones:[...], historial:[...], actualizadoUid, actualizadoPor, actualizadoEn }
```

Cada guardado **agrega** una entrada:

```
{ id, accion:'CAMBIO'|'ANULAR', clave:'TIPO|ml', tipo, ml, valor, antes, vigenteDesde, anulaA, motivo, por, uid, en, version }
```

Cada guardado también escribe una fila en `apAuditoria`. El estado de cada versión (Vigente / Programada / Reemplazada / Anulada) se calcula para la fecha de hoy.

Reglas:

- La vigencia no puede ser anterior a hoy, así que las producciones cerradas no cambian.
- No puede haber dos versiones de la misma conversión con la misma fecha.
- No se guarda una versión con el mismo valor que ya rige.
- Las etiquetas por kg deben ser un número entero mayor que 0.

`glacial_76` hace cumplir en el servidor que:

- solo quien tiene «administrar factores» (Administración) escribe;
- la versión sube en 1;
- el historial crece en 1;
- la lista `conversiones` **solo agrega**: ninguna versión anterior se puede modificar ni borrar.

## Permisos

- **Administración** («administrar factores»): modifica las conversiones.
- **Gerencia, Jefatura y Supervisores**: consultan las conversiones desde el Asistente.
- **Almacén**: consulta las conversiones en «Etiquetas en rollos». Registra el consumo real con sus entregas y devoluciones de siempre.
