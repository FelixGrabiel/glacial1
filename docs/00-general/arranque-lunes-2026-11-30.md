# Arranque oficial del lunes 30/11/2026: limpieza del domingo

Pedido del dueño (29/11/2026): el sistema se empieza a usar oficialmente el lunes 30/11. Lo que quedó abierto de las pruebas se limpia el domingo 29/11 a las 11:59 p. m. (hora de Lima).

## Nuevo registro (base de datos · `glacial_75_limpieza_inicio_lunes`)
- Tarea programada única `glacial-limpieza-inicio-lunes` (pg_cron, 04:59 UTC del 30/11 = 23:59 del 29/11 en Lima), aplicada en PRUEBAS y PRODUCCIÓN el 29/11/2026. En PRUEBAS se probó forzada dentro de una transacción deshecha y luego se quitó la tarea.
- Elimina los reportes «En registro» / «Reabierto» (al 29/11: 223, del 03/11 al 28/11) y todos los borradores sin guardar (61). Los FINALIZADOS no se tocan.
- Elimina igual que la página (`eliminado_en` y versión nueva del documento), así cada equipo abierto los quita solo.
- Respaldo: cada fila se copia antes en `public.respaldo_limpieza_20261129` (solo la lee el administrador de la base). Para recuperar un reporte: volver a poner `eliminado_en = null` en `fs_items` con una versión nueva.
- Fuera de su hora la función no hace nada; después de ejecutarse, la tarea se borra sola.
- Ojo: el turno Noche del domingo 29/11 (empieza 21:00) tiene fecha 29/11; si a las 23:59 su reporte sigue abierto, también se elimina (queda en el respaldo).

## Almacén · «Por recibir» (página)
«Por recibir» no es un registro propio: sale de las paletas de Producción, que no se borran. La bandeja y los saldos empiezan el 30/11 (`INICIO_PT` en `js/almacen/101-producto-terminado.js`, antes 16/11): lo anotado antes ya no aparece.
