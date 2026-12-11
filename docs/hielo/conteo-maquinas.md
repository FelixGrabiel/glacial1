# Conteo de máquinas de hielo

**Desde:** 09/12/2026

**Pedido:** «necesito algo para el conteo de máquinas y que, según eso, el sistema avise si se llega a cumplir todo lo de la programación o no».

## Dónde está

Inicio › **Planta de Hielo**, debajo de la tarjeta HIELO. Es la tarjeta **Conteo de máquinas**, del turno que se está viendo:
- **Noche**.
- **Día + Intermedio**.

**También dentro del módulo de Hielo (11/12/2026):** menú **Día a día › Conteo de máquinas**, debajo de «Avance y cierre». Solo aparece con **Hielo en cubos** (Premium y Vasos no usan este conteo). Tiene su propia **Fecha** y **Turno** (Día + Intermedio o Noche). Es la misma tarjeta: mismo cálculo, aviso, datos y permisos.

**Inicio del módulo (Hielo en cubos, 11/12/2026):** arriba de todo, antes de los kilos producidos, la tarjeta **Conteo de máquinas · NOCHE** (o **· DÍA + INTERMEDIO**) del turno elegido: quién guardó y horario, el aviso (rojo / verde) y 4 cifras: bolsas por caída, hielo en el turno, programado y cumplimiento, con «Ver conteo». Con «Todo el día» salen las dos tarjetas. Sin conteo: «Sin conteo en este turno» con «Anotar conteo». Se actualiza sola cuando alguien guarda el conteo.

En **Avance y cierre** (Hielo en cubos) sale un **mini resumen** del conteo guardado del turno (11/12/2026): el aviso («✅ Conteo: Alcanza…» o «⚠️ Conteo: No alcanza… faltan X kg») y debajo «161 bolsas/caída · 14,651 de 17,622 kg · 83 %», con el botón «Ver conteo». Si no hay conteo: «sin conteo en este turno» con «Anotar conteo».

## Qué anota el supervisor

Lo anota con las máquinas vacías:

| Dato | Qué es |
|---|---|
| Bolsas/caída | Cuántas bolsas da la máquina en cada caída: M1, M2, M3 L1, M3 L2, M4, M5, M6 y M7. Una máquina vacía se toma como **parada**. |
| Min/caída | Cada cuántos minutos cae la máquina. Lo escribe el supervisor. |
| Inicio y fin del turno | Por defecto, las horas del reporte de Hielo del turno. Si no hay reporte: Día 07:00–19:00 y Noche 19:00–07:00. |

Se puede pegar el texto de WhatsApp («*CONTEO MAQUINAS DE HIELO*», «M4: 41», «M3 L1: 20»…) y llena las bolsas por caída de cada máquina.

## Cómo se calcula

Se cuenta desde el **inicio del turno**, sin importar a qué hora se hace el conteo:

- Caídas = minutos del turno ÷ minutos por caída, solo caídas enteras.
- Hielo del turno = caídas × bolsas por caída × **3.25 kg** por bolsa, sumando todas las máquinas.
- Programado = bolsas de la programación del bloque × kg reales de cada presentación: 3 kg → 3.25 kg; 1.5 kg → 1.75 kg.

## El aviso

- **✅ Alcanza para la programación:** dice cuántos kg sobran y el porcentaje.
- **⚠️ No alcanza: faltan X kg:** dice cuánto tiempo más de máquinas haría falta y el porcentaje que se cubre.
- **Informativo:** cuando falta el conteo, el horario o la programación.

Debajo, en «Detalle por máquina», se ven las caídas, las bolsas y los kg de cada máquina.

## Historial de conteos y borrado (11/12/2026)

En **Conteo de máquinas** del módulo de Hielo, debajo de la tarjeta, está el **Historial de conteos**:
- Filtros **Desde / Hasta** (por defecto los últimos 7 días) y **Turno** (Todos, Día + Intermedio, Noche).
- Una fila por conteo guardado: fecha, turno, máquinas activas, kg del turno, programado, resultado (✅ % / ⚠️ faltan X kg / Sin programación) y quién guardó.
- **Ver**: abre ese conteo en la tarjeta de arriba.
- **Cambios (n)**: cada guardado, el último primero, con hora, quién, kg, bolsas y minutos por máquina y horario. Los guardados anteriores al 11/12/2026 solo tienen hora, quién y kg.
- **🗑 Borrar**: solo lo ve el **Administrador**. Pide un motivo (mínimo 5 letras). En la misma transacción guarda una copia en `hieloConteosEliminados/{id}__{ms}` (conteo, motivo, quién y hora del servidor) y borra el conteo.

**Guardar dos veces (arreglo 11/12/2026):** antes, después de guardar la pantalla volvía al conteo «nuevo» si el aviso en tiempo real tardaba, y el siguiente guardado decía «Otra persona guardó este conteo». Ahora se queda con lo guardado. Si de verdad otra persona guardó antes, dice quién y a qué hora y conserva los números escritos: se pulsa «Guardar conteo» otra vez.

## Datos y permisos

- **Dónde se guarda:** `hieloConteos/{fecha_DÍA}` o `hieloConteos/{fecha_NOCHE}`. Guarda bolsas y minutos de cada máquina, el horario, el resultado y el historial (quién y cuándo).
- **Quién guarda:** quien tiene el permiso de registrar Hielo.
- **Quién lo ve:** todos los que ven el Inicio de Hielo.
- **Servidor:** `supabase/migraciones/glacial_80_hielo_conteos.sql` (aplicada el 09/12/2026) y `glacial_81_hielo_conteos_borrar_admin.sql` (borrado solo del Administrador con copia; aplicada en PRUEBAS y PRODUCCIÓN el 11/12/2026). Prueba SQL: `supabase/pruebas/hielo_conteos_borrar_admin.sql`.

## Código y pruebas

- Código: `js/hielo/98c-hielo-conteo.js` (`window.glacialHieloConteo`: `htmlModulo`, `resumen`) y `js/hielo/97-hielo.js` (vista `conteo`, `lineaConteoAv`).
- Pruebas: `tests/hielo-conteo.test.js` y `tests/hielo-conteo.e2e.js`.
