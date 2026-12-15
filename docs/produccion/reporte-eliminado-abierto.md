# Reporte eliminado mientras estaba abierto (15/12/2026)

## Qué pasaba

El 15/12/2026 se eliminaron desde el Historial algunos reportes de B20L del 14/12. Uno de ellos (noche, 21:00–07:00) seguía abierto en el celular de un supervisor. Cada guardado automático volvía a mandar ese reporte.

El servidor lee eso como «recuperar un reporte eliminado». Esa acción solo la puede hacer el Administrador o quien tiene el permiso «Eliminar registros» (regla `glacial_fs.proteger_registros`, glacial_42). Por eso el servidor rechazaba cada guardado con `permission-denied`.

En el celular solo aparecía, una y otra vez, el aviso genérico «No se pudo guardar "reportes"… no recargues la página», sin decir qué hacer con lo que se había llenado.

## Qué hace ahora (`js/produccion/06f-reporte-eliminado.js`)

### Cuándo se activa

- Cuando llega la lista de reportes y el reporte abierto ya no está. Solo cuenta si este equipo lo había visto en la nube o ya lo había guardado.
- O cuando un guardado falla con el error «eliminar o recuperar». Esto cubre los equipos que lo abrieron desde un borrador y nunca lo vieron en la lista.

### Qué cambia en la pantalla

- Arriba del formulario aparece el aviso **«⚠ Este reporte fue eliminado»**, con línea, fecha, turno y horario.
- El formulario queda en **solo lectura**.
- La barra de abajo dice **«No se guarda: reporte eliminado»**, con el botón **«Qué hago»**.
- El guardado automático deja de mandar el reporte, así que ya no hay reintentos ni avisos repetidos.
- El panel de cierre no ofrece «Reabrir».

### La ventana «Qué hago»

Se abre sola la primera vez que un guardado choca con la eliminación. Ofrece cuatro opciones:

| Opción | Qué hace |
|---|---|
| ➕ Guardar lo que llené como reporte nuevo | Crea otro reporte con otro id, en estado EN REGISTRO, con lo que hay en pantalla. En su auditoría queda `CREADO_DESDE_ELIMINADO` con el id de origen. Si ya hay un reporte EN REGISTRO de esa línea, fecha y turno, avisa que lo llenado se juntará con ese. Si hay uno FINALIZADO, avisa que se creará otro aparte. |
| 📋 Copiar los datos | Copia un texto listo para WhatsApp: producciones, horario, producción, paradas, personal y observaciones. Si el navegador no deja copiar, muestra el texto para copiarlo a mano. |
| ↩ Recuperar el reporte eliminado | **Solo para el Administrador o quien tiene el permiso «Eliminar registros»**, igual que en el servidor. Vuelve a poner el reporte con el mismo id y con lo que hay en pantalla. Agrega `RESTAURADO` a su auditoría y deja una constancia `RECUPERAR` en `auditoriaRegistros`. |
| Descartar lo de este equipo | Borra el borrador local de ese turno y deja el formulario en blanco. |

### Otros detalles

- **No se muestra quién eliminó el reporte.** Esa constancia (`auditoriaRegistros`) solo la leen el Administrador y Jefatura.
- Si otra persona recupera el reporte, el formulario vuelve a ser editable solo.

## Prueba

`tests/registro-reporte-eliminado.e2e.js` (17 comprobaciones, nombres ficticios). Usa un servidor simulado con la misma regla de glacial_42 y revisa tres casos:

- Un supervisor sin permiso de eliminar:
  - aparece el aviso y el formulario queda en solo lectura;
  - no hay reintentos ni aviso genérico;
  - la ventana no ofrece «Recuperar»;
  - «Copiar los datos» trae lo llenado;
  - «Guardar como reporte nuevo» lo guarda.
- Un equipo sin base (abierto desde un borrador):
  - el primer rechazo del servidor abre la ventana;
  - no reintenta;
  - «Descartar» limpia el formulario.
- El Administrador recupera el reporte con lo llenado.
