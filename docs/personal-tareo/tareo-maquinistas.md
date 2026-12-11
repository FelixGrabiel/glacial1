# Tareo de maquinistas (Mantenimiento)

**Desde el 07/12/2026** (`TAREO_MAQ_DESDE` en `js/personal/13-tareo.js`) los maquinistas tienen **su propio tareo**, dentro del módulo de Mantenimiento.
Antes de esa fecha todo queda como estaba: los maquinistas iban en el Tareo de Producción, con el espejo de Mantenimiento (28) y el registro desde Mantenimiento cuando Producción no tenía tareo (28b). Los tareos anteriores no se mueven.

## Dónde está

- Menú lateral: **Mantenimiento › Tareo de maquinistas**. También hay una tarjeta en «Inicio de Mantenimiento».
- La función que lo abre es `goTareoMaquinistas(fecha?)` en `js/nucleo/04-sidebar.js`. El aviso del Tareo de Producción la llama con la fecha del turno.
- Es un **área más del tareo**: `TAREO_AREAS = ['Producción','Mantenimiento','Maquinistas']`. Por eso reutiliza lo que ya tiene el tareo:
  - asistencia, ingreso, refrigerio, salida, horas y horas extras;
  - cierre y bloqueo a los 2 días;
  - historial, ficha del trabajador y resumen mensual;
  - imagen y WhatsApp, y el Excel de RRHH.
- Id determinístico: `TAR-MAQ-AAAA-MM-DD-D|N`. La fuente del personal se guarda como `fuentePersonal: 'ROTACION_MAQUINISTAS'`.

## Quién lo usa

| Acción | Quién |
|---|---|
| Registrar | Quien tiene `moduloMantenimiento` o `gestionar_tareo_mantenimiento` (Supervisor o Jefe de Mantenimiento), el Administrador y RRHH (`moduloRRHH`). |
| Registrar **solo** este tareo | Permiso propio `gestionar_tareo_maquinistas` (Gestionar usuarios › Mantenimiento). No da el Tareo de Mantenimiento de técnicos. Con solo este permiso no registra horas extras: el servidor (`glacial_26`) las pide con permisos de Mantenimiento. |
| Ver | Además, quien tiene `ver_tareo_mantenimiento` o `tareoGeneral` (también Jefatura en modo consulta). |

El servidor (`glacial_fs.autorizar`) no distingue el área del tareo, así que no hizo falta ninguna migración.

## Personal

- **Lista base:** los que **trabajan** ese turno según la **Rotación maquinista** (`rotacionMaquinistasDia`), agrupados por línea.
  - Si no hay rotación cargada para la semana, se usan todos los maquinistas activos.
- **Al volver a abrir el tareo** (`tareoSincronizarPersonalMaquinistas`):
  - se agregan los maquinistas de la rotación que falten;
  - nunca se quita a nadie;
  - se respetan las exclusiones («Quitar»).
- **«+ Agregar personal»**, igual que en Mantenimiento (`42-tareo-agregar-personal.js`):
  - **Ya registrado:** primero aparecen los maquinistas que faltan, por ejemplo quien no está en la rotación.
  - **Personal nuevo:** nombre, DNI, cargo «Maquinista de Producción» y línea.
    - Con «Registrar también en Trabajadores» se crea el trabajador como de Producción. Así su cargo lo lleva a la Rotación maquinista y a este tareo.

## Tareo de Producción desde el 07/12/2026

- No trae ni muestra a los maquinistas. Lo decide el cargo, o que la persona figure en la Rotación maquinista de ese día (`tareoEsMaquinistaEnFecha`).
- En su lugar muestra el aviso `#tareo-maquinistas-aparte`: «Los maquinistas tienen su propio tareo», con el conteo del turno.
- Se desactivan la copia automática de Mantenimiento a Producción (28b) y el bloque «Maquinistas» del formulario.
- Si un maquinista ya tenía asistencia marcada en un Tareo de Producción, se conserva. No se borra nada.

## RRHH, horas extras y resumen

- **Lista única de RRHH** (`tareoListaUnica`, 38): si la misma persona aparece en dos tareos del mismo turno, gana el Tareo de maquinistas, luego Producción y al final el espejo de Mantenimiento.
  - La imagen del área Maquinistas tiene una sola sección («Maquinistas»).
- **Horas extras registradas** (47): el área Maquinistas guarda como `mantenimiento`. Lo permiten las mismas reglas del servidor (`glacial_26`).
- **Resumen mensual:** cada área toma su propio personal.
  - Efecto conocido en el mes de diciembre de 2026: un maquinista puede salir en dos filas, Producción (hasta el 06/12) y Maquinistas (desde el 07/12).

## Pruebas

- `tests/tareo-maquinistas.e2e.js`:
  - menú;
  - lista de la rotación;
  - crear el tareo;
  - agregar personal ya registrado y nuevo;
  - reabrir sin perder a los agregados;
  - aviso y lista de Producción;
  - fecha anterior al corte;
  - lista única de RRHH.
- `tests/maquinistas-mantenimiento.e2e.js` sigue probando el comportamiento anterior. Para eso fija `window.TAREO_MAQ_DESDE` en el futuro.

## Línea de cada maquinista (09/12/2026)

En «Personal de maquinistas», quien no tiene línea la elige de una lista (PET1 · PET2 · B7L · C20L · B20L · HIELO). Quien ya la tiene puede «cambiar». Ver [maquinistas-linea.md](maquinistas-linea.md).

## Maquinistas en Intermedio (11/12/2026)

- Quien está en **INTERMEDIO** en la Rotación maquinista entra en el tareo del turno Día con **hora programada propia 14:00** (`horaProgramadaIngreso: '14:00'`, `horarioRotacion: 'Intermedio'`).
- La tardanza se mide contra esa hora: entrar a las 14:00 = 0 min. Los de DÍA siguen contra las 07:00 del tareo.
- Tareos ya creados: al abrirlos con permiso de edición (`tareoSincronizarPersonalMaquinistas` → `tareoAplicarIntermedioMaquinistas`) se pone 14:00 a los Intermedio y se recalcula su tardanza. No cambia asistencia ni horas marcadas. Los tareos bloqueados no se tocan.
- Prueba: `tests/tareo-maquinistas.e2e.js` (paso 5c).
