# Campos de hora que no se reinician al escribir (28/11/2026)

## Problema
En los campos de hora (`<input type="time">`), al escribir el primer número sobre una hora ya puesta el navegador cambia el valor en el acto (por ejemplo 21:00 → 03:00) y avisa el cambio. Varias pantallas redibujan todo con ese aviso (Agregar paradas, Secuencia de planificación, Maquinistas de mantenimiento, etc.): el campo nuevo pierde el foco y había que volver a seleccionarlo para escribir el resto de la hora.

## Arreglo general (`js/nucleo/12e-hora-segura.js`)
Vale para todas las pantallas, sin tocar cada formulario:
- Mientras se escribe con el teclado en un campo de hora, el aviso de cambio se guarda y se entrega **una sola vez** al terminar: al salir del campo (Tab o clic en otro lado) o con Enter.
- Si se termina con un clic (por ejemplo «Guardar paradas»), el aviso se entrega justo antes de que el botón reciba el clic: la hora ya está guardada cuando el botón actúa y el clic no se pierde aunque la pantalla se redibuje.
- Con el selector de hora del celular (sin teclado) no cambia nada: el cambio llega al momento, como antes.
- Si al redibujar se pierde el foco, vuelve al campo que estaba en la misma posición.
- Chrome a veces avisa el cambio con el foco en `<body>`; por eso el módulo lleva su propia marca de «campo con foco».

Prueba: `tests/hora-segura.e2e.js` (formulario que redibuja en cada cambio + el modal real de Agregar paradas). Solo página; nada que aplicar en la base.
