/* Auditoría de tareos · vista mejorada (40b): descripción en palabras, tipo de cambio, filtros, totales y grupos.
   Nombres ficticios. Uso: node tests/auditoria-vista.test.js */
'use strict';
const V = require('../js/personal/40b-tareo-auditoria-vista.js');
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
const ts = ms => ({ toMillis: () => ms });
const ev = [
  { id: 'a', tareoId: 'T1', area: 'Producción', fechaTareo: '2026-12-08', turno: 'Noche', accion: 'EDITAR_INGRESO', campo: 'horaIngreso', estadoAnterior: '01:27', estadoNuevo: '19:00', trabajador: 'Pedro Prueba', dni: '11112222', usuario: 'sup1', usuarioNombre: 'Sara Supervisora', rol: 'Supervisor', motivoCorreccion: 'Marcó mal', timestamp: ts(3000) },
  { id: 'b', tareoId: 'T1', area: 'Producción', fechaTareo: '2026-12-08', turno: 'Noche', accion: 'REGISTRAR_ASISTENCIA', campo: 'asistencia', estadoAnterior: null, estadoNuevo: 'Asistió', trabajador: 'Lucía Ficticia', dni: '33334444', usuario: 'sup1', rol: 'Supervisor', timestamp: ts(2000) },
  { id: 'c', tareoId: 'T2', area: 'Hielo', fechaTareo: '2026-12-09', turno: 'Día', accion: 'QUITAR_PERSONAL', campo: 'personal', estadoAnterior: { asistencia: 'Falta', ingreso: '', salida: '' }, estadoNuevo: null, trabajador: 'Pedro Prueba', dni: '11112222', usuario: 'jefe2', rol: 'Jefe', timestamp: ts(5000) },
  { id: 'd', tareoId: 'T2', area: 'Hielo', fechaTareo: '2026-12-09', turno: 'Día', accion: 'AGREGAR_POR_DIA', campo: 'personalPorDia', estadoNuevo: 'Juan Eventual', trabajador: 'Juan Eventual', usuario: 'jefe2', rol: 'Jefe', timestamp: ts(4000) },
  { id: 'e', tareoId: 'T3', area: 'Hielo', fechaTareo: '2026-12-09', turno: 'Noche', accion: 'CREAR_TAREO', campo: 'tareo', estadoNuevo: { estado: 'abierto', personal: 12 }, usuario: 'jefe2', rol: 'Jefe', timestamp: ts(1000) },
  { id: 'f', tareoId: 'T3', area: 'Hielo', fechaTareo: '2026-12-09', turno: 'Noche', accion: 'EDITAR_ASISTENCIA', campo: 'asistencia', esCorreccion: true, estadoAnterior: 'Falta', estadoNuevo: 'Asistió', trabajador: 'Lucía Ficticia', usuario: 'adm', rol: 'Administrador', timestamp: ts(6000) }
];

ok(V.tipo(ev[0]) === 'correccion' && V.tipo(ev[1]) === 'registro' && V.tipo(ev[2]) === 'eliminacion' && V.tipo(ev[3]) === 'alta' && V.tipo(ev[4]) === 'alta', 'tipo: Corrección / Registro / Eliminación / Alta');
ok(V.tipo({ accion: 'CAMBIO_NO_CLASIFICADO' }) === 'otro' && V.tipo({ accion: 'ANULAR_HORAS_EXTRAS' }) === 'eliminacion', 'tipo: otros y anular');
const d0 = V.describir(ev[0]);
ok(d0.texto === 'Cambió hora de ingreso: 01:27 → 19:00' && /tav-de">01:27<\/span> → <span class="tav-a">19:00/.test(d0.html), 'describir: «Cambió hora de ingreso: 01:27 → 19:00» (tachado → nuevo) · ' + d0.texto);
ok(V.describir(ev[1]).texto === 'Registró asistencia: Asistió', 'describir: registro · ' + V.describir(ev[1]).texto);
ok(V.describir(ev[2]).texto === 'Quitó del tareo (tenía: Falta)', 'describir: quitar personal · ' + V.describir(ev[2]).texto);
ok(V.describir(ev[4]).texto === 'Abrió el tareo (12 personas)', 'describir: crear tareo · ' + V.describir(ev[4]).texto);
ok(V.describir({ accion: 'EDITAR_SALIDA_POR_DIA', campo: 'horaSalida', estadoAnterior: '07:00', estadoNuevo: '07:30' }).texto === 'Cambió hora de salida (personal por día): 07:00 → 07:30', 'describir: personal por día');
ok(!/<script>/.test(V.describir({ accion: 'EDITAR_INGRESO', campo: 'horaIngreso', estadoAnterior: '<script>', estadoNuevo: 'x' }).html), 'describir: escapa HTML');

const todos = V.filtrar(ev, {});
ok(todos.map(e => e.id).join('') === 'fcdabe', 'filtrar: ordena del más reciente al más antiguo · ' + todos.map(e => e.id).join(''));
ok(V.filtrar(ev, { area: 'Hielo|Día' }).length === 2, 'filtrar: área y turno');
ok(V.filtrar(ev, { usuario: 'sup1' }).length === 2, 'filtrar: quién cambió');
ok(V.filtrar(ev, { q: '1111' }).length === 2 && V.filtrar(ev, { q: 'lucia' }).length === 2, 'filtrar: trabajador por DNI o nombre (sin tildes)');
ok(V.filtrar(ev, { tipo: 'correccion' }).map(e => e.id).join('') === 'fa', 'filtrar: solo correcciones');

const t = V.totales(todos);
ok(t.cambios === 6 && t.correcciones === 2 && t.eliminaciones === 1 && t.tareos === 3, 'totales: 6 cambios · 2 correcciones · 1 eliminación · 3 tareos · ' + JSON.stringify(t));
const g = V.agrupar(todos);
ok(g.length === 3 && g[0].tareoId === 'T3' && g[0].eventos.length === 2 && g[1].tareoId === 'T2', 'agrupar: por tareo, el más reciente primero');

console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
