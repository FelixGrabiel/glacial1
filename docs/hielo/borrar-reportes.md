# Borrar reportes de Hielo — solo Administrador (09/12/2026)

**Qué hace**: el Administrador puede borrar un reporte de Hielo (por ejemplo, uno duplicado o abierto por error). Nadie más puede, aunque tenga permiso de reabrir.

## En pantalla (`js/hielo/97-hielo.js`)
- **Historial**: cada fila tiene un botón **🗑 Borrar**, que solo ve el Administrador. Tocarlo no abre el reporte.
- **Reporte abierto**: botón **🗑 Borrar reporte (Administrador)** junto a «Reabrir (Administrador)».
- Se abre una ventana con el resumen del reporte: fecha, turno, producto, supervisor, producción, paradas y estado.
  - Si el reporte está **FINALIZADO y tiene producción**, sale un aviso en rojo: al borrarlo deja de contar en el Reporte diario, Avance y cierre, Resumen de planta e Historial.
  - El **motivo es obligatorio** (mínimo 5 caracteres). Sin motivo, «Borrar definitivamente» está desactivado.
  - Escape o «Cancelar» cierran la ventana sin borrar.
- En modo vista (solo lectura) el botón no aparece, ni siquiera para el Administrador.

## Qué se guarda
Todo pasa en **una sola transacción** (`borrarReporte` en `window.glacialHieloDatos`). Si falla cualquiera de los dos pasos, no pasa ninguno:
1. Copia en la colección **`hieloEliminados`**, documento `<id del reporte>__<milisegundos>`, con:
   - `reporte`: el reporte completo, tal como estaba;
   - `motivo`, `eliminadoPor` y `eliminadoUid`;
   - `eliminadoEn`: la hora del servidor.
2. Borrado del documento en `hieloReportes`.

El id de la copia lleva los milisegundos para que un mismo turno borrado dos veces no choque con su copia anterior.

## Lo exige el servidor (`supabase/migraciones/glacial_77_hielo_borrar_admin.sql`)
Regla `glacial_fs.autorizar`:
- `delete` en `hieloReportes` solo si se cumple todo esto:
  - es Administrador con sesión;
  - no está en modo solo lectura ni en la cuenta de Mantenimiento;
  - el documento existe.
- Cualquier otra colección sigue sin poder borrarse.
- `hieloEliminados` solo admite `create` del Administrador, y solo si se cumple todo esto:
  - el id coincide con el documento;
  - `eliminadoUid` es el de quien borra;
  - `eliminadoEn` es la hora del servidor;
  - el motivo tiene al menos 5 caracteres;
  - el reporte viene completo y el id de la copia empieza con el id de ese reporte.
- La copia no se puede cambiar ni borrar.

Pruebas:
- Servidor: `supabase/pruebas/hielo_borrar_admin.sql`, 15 casos, solo llama a `autorizar` y no escribe nada.
- Pantalla: `tests/hielo-borrar-admin.e2e.js`.

**Estado**: PRUEBAS aplicada (09/12/2026). PRODUCCIÓN: pendiente de la confirmación del dueño. Sin la migración en PRODUCCIÓN, el servidor rechaza el borrado y la pantalla muestra el error; no se borra nada.

## Recuperar un reporte borrado
La copia en `hieloEliminados` tiene el reporte completo (campo `reporte`). Para restaurarlo, el Administrador pide volver a crear `hieloReportes/<id>` con ese contenido. Esto se hace a mano y se prueba antes en PRUEBAS.
