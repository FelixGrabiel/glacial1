# Tareo de Producción por WhatsApp al finalizar (30/11/2026)

El supervisor pulsa **✅ Finalizar tareo** (junto a «Guardar Tareo»): se guarda el tareo y queda marcado con `finalizadoEn` y `finalizadoPor`.
El bot de WhatsApp, que mantiene la página abierta con su cuenta, detecta los tareos de **Producción** finalizados y envía la imagen (la misma del botón «PNG») al grupo
«Equipo Glacial producción», con un pie de foto con los totales (asistieron, faltas, descansos).

- Si se corrige algo y se vuelve a finalizar, la marca cambia y el bot envía la imagen actualizada.
- `js/personal/13w-tareo-whatsapp.js` (`window.glacialTareoWhatsApp`): `finalizados(desdeMs, area)` e `imagen(id)`. El bot solo lee.
- `exportarTareoPNG(id, true)` devuelve `{nombre, dataUrl}` en vez de descargar.
- La fusión de guardados conserva la marca de finalizado más reciente. Pruebas: `tests/tareo-whatsapp.test.js`.
