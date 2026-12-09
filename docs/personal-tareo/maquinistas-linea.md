# Línea de cada maquinista

**Desde:** 09/12/2026 · **Archivo:** `js/personal/28c-maquinistas-linea.js` · **Pruebas:** `tests/maquinistas-linea.test.js`, `tests/maquinistas-linea.e2e.js`

## Para qué

Cristian (Mantenimiento) preguntó cómo poner la línea de cada maquinista. Antes solo se podía desde **Gestionar trabajadores**, una ficha a la vez, y sin la opción HIELO.

## Cómo se usa

Ir a **Tareo › Maquinistas › «Personal de maquinistas»**.

| Situación | Qué se ve en la columna **Línea** |
|---|---|
| Sin línea | Lista **— Elegir línea —** con PET1 · PET2 · B7L · C20L · B20L · HIELO. Al elegir, se guarda en el momento. |
| Con línea | Etiqueta con la línea (p. ej. `PET2`) y el enlace **cambiar**, que abre la misma lista con la línea actual marcada. **cancelar** la cierra sin guardar. |
| Usuario que solo consulta, modo visualización o cuenta compartida de Mantenimiento | Solo la etiqueta, o «Sin línea». No puede cambiar nada. |

La cabecera muestra cuántos faltan, p. ej. `29 trabajadores · 4 sin línea`.

## Qué se guarda

Se guarda en la ficha del trabajador (`sync/workers`, con `saveWorkers`):

- `linea`
- `lineaActualizadaPor`: nombre de quien la eligió
- `lineaActualizadaEn`: hora en milisegundos

Es el mismo dato que usan Gestionar trabajadores, la Rotación de maquinistas y los reportes.

## Quién puede editar

Puede editar quien tenga el área **Maquinistas** del Tareo (`moduloMantenimiento`, `gestionar_tareo_mantenimiento` o `gestionar_tareo_maquinistas`) o quien gestione la Rotación de maquinistas.

No pueden editar:

- Los usuarios de solo consulta.
- El modo visualización.
- La cuenta compartida de Mantenimiento. El servidor (`glacial_fs.autorizar`) no le permite escribir `sync/workers`, por eso tampoco se le muestra la lista.

La validación se repite al guardar, así que llamar a la función desde la consola tampoco guarda.

## Lista de líneas

`PET1 · PET2 · B7L · C20L · B20L · HIELO`

- HIELO es nuevo. También se agregó a la **Rotación de maquinistas** (`LINEAS_MAQ` en `33-rotacion-maquinistas.js`) y a **Gestionar trabajadores** (`11-trabajadores.js`).
- «PET 2» (con espacio, de registros antiguos) se **muestra** como PET2, pero el dato no se reescribe solo. Se corrige cuando alguien elige la línea con «cambiar».
- En Gestionar trabajadores, una ficha con «PET 2» ahora abre con PET2 seleccionado. Antes la lista quedaba vacía y, al guardar, se perdía la línea.
