# Conteo de máquinas de hielo

**Desde:** 09/12/2026

**Pedido:** «necesito algo para el conteo de máquinas y que, según eso, el sistema avise si se llega a cumplir todo lo de la programación o no».

## Dónde está

Inicio › **Planta de Hielo**, debajo de la tarjeta HIELO. Es la tarjeta **Conteo de máquinas**, del turno que se está viendo:
- **Noche**.
- **Día + Intermedio**.

**También dentro del módulo de Hielo (11/12/2026):** menú **Día a día › Conteo de máquinas**, debajo de «Avance y cierre». Solo aparece con **Hielo en cubos** (Premium y Vasos no usan este conteo). Tiene su propia **Fecha** y **Turno** (Día + Intermedio o Noche). Es la misma tarjeta: mismo cálculo, aviso, datos y permisos.

En **Avance y cierre** (Hielo en cubos) sale una línea con el aviso del conteo guardado del turno («✅ Conteo: Alcanza…» o «⚠️ Conteo: No alcanza… faltan X kg») y el botón «Ver conteo». Si no hay conteo: «sin conteo en este turno» con «Anotar conteo».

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

## Datos y permisos

- **Dónde se guarda:** `hieloConteos/{fecha_DÍA}` o `hieloConteos/{fecha_NOCHE}`. Guarda bolsas y minutos de cada máquina, el horario, el resultado y el historial (quién y cuándo).
- **Quién guarda:** quien tiene el permiso de registrar Hielo.
- **Quién lo ve:** todos los que ven el Inicio de Hielo.
- **Servidor:** `supabase/migraciones/glacial_80_hielo_conteos.sql`. Nada se borra. Aplicada en PRUEBAS y en PRODUCCIÓN el 09/12/2026.

## Código y pruebas

- Código: `js/hielo/98c-hielo-conteo.js` (`window.glacialHieloConteo`: `htmlModulo`, `resumen`) y `js/hielo/97-hielo.js` (vista `conteo`, `lineaConteoAv`).
- Pruebas: `tests/hielo-conteo.test.js` y `tests/hielo-conteo.e2e.js`.
