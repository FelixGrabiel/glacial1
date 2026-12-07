# Rotación de supervisores — cuadro mejorado (07/12/2026)

Pantalla: **Producción › Rotación de supervisores** (`js/personal/31-rotacion-supervisores.js`, cuadro compartido `js/personal/31a-rotacion-grid.js`).
El guardado, los permisos, los estados (BORRADOR / PUBLICADA / CERRADA) y la auditoría **no cambian**: las mejoras solo cambian cómo se asignan y se revisan los turnos.

## Qué hay de nuevo

| Mejora | Cómo funciona |
|---|---|
| **PINTAR** | Barra con Día 07–19, Día 07–15, Intermedio 14–22, Noche 19–07, Noche 22–07, Descanso, Vacaciones y Licencia. Se elige uno y cada toque en una celda la asigna (turno + horario juntos). Se deja de pintar tocando otra vez el botón o con Esc. |
| **Botones rápidos** | Al seleccionar una celda, el editor muestra los mismos 8 botones: un toque y queda asignada. Siguen «Turno / Inicio / Fin» para un horario distinto. |
| **Repetir hasta el domingo** | Copia la asignación de la celda en los días siguientes de la misma fila. |
| **Reemplazo / cobertura…** | Abre «Cambios / coberturas excepcionales» con el supervisor, el día y el turno ya puestos (requiere la rotación publicada, como antes). |
| **Columna HORAS** | Horas de la semana y días trabajados por supervisor (Día/Intermedio/Noche con horario; cruza medianoche bien). |
| **Fila Cobertura** | Por día: ☀ quién cubre el día, ◐ intermedio, ☾ la noche; en rojo «Falta día / Falta noche». |
| **Aviso antes de publicar** | Arriba del cuadro: «Antes de publicar falta cubrir N turnos…». Al publicar con faltas pide confirmar; **se puede publicar igual**. |
| **Rotar semana anterior ↻** | Cada supervisor recibe los turnos que tuvo el **anterior de la lista** la semana pasada (el primero recibe los del último). Pide confirmación y queda en auditoría como «ROTÓ SEMANA ANTERIOR». «Copiar semana anterior» sigue igual. |
| **Secciones plegables** | Debajo del cuadro: Tiempo extra de supervisores (solo Administrador; antes estaba arriba del cuadro), Cambios / coberturas excepcionales, Historial / auditoría. Cerradas por defecto, con un resumen en el título. |
| **Celular y tablet** | Si el cuadro mide 720 px o menos (celular, o tablet con el menú lateral abierto) se ve una **lista por día**: quién trabaja, quién descansa y si el día está cubierto. Tocar a una persona abre el editor. En pantallas anchas la semana entra sin scroll horizontal. |

## Reglas acordadas
- Cada día necesita **un supervisor de Día y uno de Noche**; el Intermedio es opcional.
- Falta de cobertura = **solo aviso** + confirmación al publicar.

## Mantenimiento y Maquinistas
El cuadro es compartido, pero todas las opciones nuevas son **opcionales** (`rapidos`, `repetir`, `compacto`, `colTotal`, `pie`, `vistaMovil`, `herramientas`): solo Supervisores las activa. Mantenimiento (30) y Maquinistas (33) se ven igual que antes.

## Pruebas
- `tests/rotacion-supervisores-mejoras.e2e.js` (app real, nombres ficticios, 1280 / 1024 / 768 / 390 px): pintar, botones rápidos, repetir, horas, cobertura, aviso y confirmación al publicar, rotar, reemplazo, secciones, vista celular.
- `tests/rotacion-grid.test.js`, `tests/movil-sin-recortes.e2e.js`: sin cambios y en verde.
