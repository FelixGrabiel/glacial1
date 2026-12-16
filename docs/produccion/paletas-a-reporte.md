# «Pasar al reporte»: correcciones de Paletas en un reporte ya finalizado (11/12/2026)

## El problema
Un reporte FINALIZADO no toma solo los cambios de Paletas: el autollenado (35-autollenado-registro.js) no toca finalizados. Si se corrige una paleta después de finalizar (p. ej. «ERROR DIGITACION»), el Excel, los gráficos, el Asistente de Producción y el Historial por línea siguen con el número viejo.

Caso real: PET2 10/12 DÍA (27,780 → 27,216 UND) y B7L 10/12 NOCHE Scala (3,922 → 3,796). Se corrigieron con `supabase/datos/2026-12-11_paletas_corregidas_pet2_b7l_1012.sql`.

## Qué hace ahora
- **Paletas** (línea, fecha y turno que se están viendo; DÍA e INTERMEDIO juntos): si hay un reporte FINALIZADO cuya producción vino de Paletas y hoy no coincide, sale el aviso «⚠️ El reporte de este turno ya está finalizado» con **Reporte dice / Paletas da ahora** (UND y paletas) por producción.
- **Historial por línea**: junto a la producción del reporte, «⚠️ Paletas: 27,216».
- **«Pasar al reporte»** (un clic): pone la PT y las paletas de Paletas en esa producción y recalcula lo que depende de ellas (insumos, mermas automáticas); el resumen de arriba repite la producción 1. El lote no cambia. El reporte **sigue FINALIZADO**, sube `versionReporte` y queda en `auditoria` y `auditoriaCuadro` (`PALETAS_A_REPORTE`: quién, cuándo, antes → después).
- «Ahora no» oculta el aviso de Paletas en esa sesión.

## Quién
- Botón: quien tiene el permiso **«Reabrir reportes de producción»** (p. ej. la Asistente de Producción) y no está en modo solo consulta. El servidor ya lo permite (glacial_42: quien puede reabrir puede corregir un finalizado).
- Los demás ven el aviso con «Avísale a la Asistente de Producción».

## Qué no toca
Producciones con la PT escrita a mano (sin `autoPaletas`), las que repiten un producto (`autoDuplicadoDe`), paradas, horas, sopladas, calidad, programada y el estado.

## Código y pruebas
- `js/produccion/35e-paletas-a-reporte.js` (`glacialPaletasAReporte`: diferencias, pendientes, pasar, htmlPaletas, htmlHistorial).
- Enganches: `16-paletas.js` (antes de «Últimos registros») y `07-historial.js` (columna Producción).
- `tests/paletas-a-reporte.e2e.js`.

## Producción finalizada en un reporte que sigue en registro (16/12/2026)

**Caso real: PET1, 15/12, noche.**
- La Producción 3 (Fontlife 2.5 L) se finalizó con 8,424 UND (26 paletas).
- Después la Asistente agregó en Paletas 2 registros: completa 30 y saldo 186. Paletas daba 9,906 UND.
- El reporte seguía **EN REGISTRO**, así que el aviso no salía: antes solo aparecía con el reporte entero FINALIZADO.
- El autollenado tampoco actualiza producciones finalizadas. El reporte se quedaba en 8,424 sin forma de pasarlo.

**Cómo funciona ahora.** `diferencias()` también revisa los reportes que no están finalizados. En ellos solo toma las producciones con `estadoCuadro: 'FINALIZADO'`. Las producciones abiertas siguen actualizándose solas, como antes.

**Dónde sale el aviso:**
- **En Paletas:** «⚠️ La producción ya está finalizada en el reporte». Dice que el reporte sigue en registro y qué producción es.
- **En el Historial:** el mismo chip «⚠️ Paletas: …» con el botón «Pasar al reporte».
- **En el formulario** (Nuevo registro), debajo de esa producción: «⚠️ Paletas cambió después de finalizar esta producción».
  - El botón queda habilitado, aunque el resto de la producción finalizada siga bloqueado (`aplicarBloqueoCuadrosFinalizados` deja pasar `[data-par-aviso]`).
  - Si el formulario de este equipo tiene ese reporte abierto, toma el número nuevo (se mezcla con lo que se esté escribiendo).

**Qué no cambia:** el permiso y la auditoría son los mismos. La producción sigue FINALIZADA y el reporte sigue EN REGISTRO.

**Prueba:** `tests/paletas-a-reporte-produccion.e2e.js`.
