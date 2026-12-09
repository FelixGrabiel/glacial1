/* Auditoría de tareos solo para el Administrador (09/12/2026). RRHH ya no ve el botón del Inicio RRHH, la pestaña ni la pantalla,
   y no abre la escucha de auditoriaTareos. Nombres ficticios. Uso: GLX_LIBS=/ruta node tests/auditoria-solo-admin.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar(); const D = await H.abrir(1366, 900); const P = D.page;
  const como = usuario => P.evaluate(u => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    window.__escuchas = 0;
    const col = db.collection.bind(db);
    if (!window.__dbOrig) { window.__dbOrig = col; db.collection = n => { if (n === 'auditoriaTareos') window.__escuchas++; return window.__dbOrig(n); }; }
    state.user = u; state.showWelcome = false; state.currentTab = 'rrhh'; window._recordsReady = true;
    document.getElementById('main').innerHTML = '';
    renderRRHHModulo();
    const inicio = document.getElementById('main').innerText;
    const tabs = [...document.querySelectorAll('.tareo-tab')].map(b => b.textContent.trim());
    document.getElementById('main').innerHTML = '';
    renderAuditoriaTareos();
    return { botonInicio: !!document.querySelector('[data-rh-vista="auditoria"]') || /\bAuditoría\b/.test(inicio), tabs,
      pantalla: !!document.getElementById('tareo-auditoria-view'), escuchas: window.__escuchas, menu: !!document.getElementById('btn-convocatoria-rrhh') || !!document.getElementById('btn-descansos-rrhh') };
  }, usuario);
  const rh = await como({ rol: 'RRHH', nombre: 'Rita Hurtado', username: 'ritah', permisos: ['moduloRRHH', 'tareoGeneral'] });
  ok(!rh.botonInicio, 'RRHH: el Inicio RRHH no muestra «Auditoría»');
  ok(!rh.tabs.includes('Auditoría'), 'RRHH: no hay pestaña Auditoría · ' + rh.tabs.join(', '));
  ok(!rh.pantalla && rh.escuchas === 0, 'RRHH: aunque llame a renderAuditoriaTareos(), no se pinta ni se lee auditoriaTareos');
  ok(!rh.menu, 'el grupo Recursos Humanos ya no tiene Convocatoria ni Descansos');
  const ad = await como({ rol: 'Administrador', nombre: 'Ana Admin', username: 'admin', permisos: 'todos' });
  ok(ad.pantalla && ad.escuchas === 1, 'Administrador: ve la Auditoría de tareos y se abre la escucha');
  // Vista mejorada: eventos ficticios del día → totales, grupo por tareo, descripción en palabras y filtros.
  const vista = await P.evaluate(() => {
    const E = tareoAuditoriaVista.estado, hoy = E.hasta, ahora = Date.now(), lista = [];
    const base = { tareoId: 'tPrueba1', area: 'Producción', fechaTareo: hoy, turno: 'Noche', usuario: 'sara', usuarioNombre: 'Sara Supervisora', rol: 'Supervisor' };
    lista.push(Object.assign({}, base, { accion: 'EDITAR_INGRESO', campo: 'horaIngreso', estadoAnterior: '01:27', estadoNuevo: '19:00', trabajador: 'Pedro Prueba', dni: '11112222', motivoCorreccion: 'Marcó mal la hora', timestamp: ahora }));
    lista.push(Object.assign({}, base, { accion: 'REGISTRAR_ASISTENCIA', campo: 'asistencia', estadoAnterior: null, estadoNuevo: 'Asistió', trabajador: 'Lucía Ficticia', dni: '33334444', timestamp: ahora - 60000 }));
    lista.push(Object.assign({}, base, { accion: 'QUITAR_PERSONAL', campo: 'personal', estadoAnterior: { asistencia: 'Falta' }, estadoNuevo: null, trabajador: 'Juan Inventado', dni: '55556666', timestamp: ahora - 120000 }));
    lista.push(Object.assign({}, base, { tareoId: 'tPrueba2', area: 'Hielo', turno: 'Día', accion: 'AGREGAR_PERSONAL', campo: 'personal', estadoNuevo: 'Rosa Demo', trabajador: 'Rosa Demo', usuario: 'jefe', usuarioNombre: 'Jorge Jefe', rol: 'Jefe de área', timestamp: ahora - 180000 }));
    // Sin servidor en esta prueba: se cargan los eventos como si hubieran llegado de la escucha.
    E.eventos = lista; E.cargando = false; E.error = '';
    renderAuditoriaTareos();
    const txt = () => document.getElementById('tav-cuerpo').innerText;
    const kpis = [...document.querySelectorAll('.tav-k b')].map(b => b.textContent);
    const r = { badge: !!document.querySelector('.tav-badge'), kpis, grupos: document.querySelectorAll('.tav-g').length,
      cambio: /Cambió hora de ingreso: 01:27 → 19:00/.test(txt()), motivo: /Motivo: Marcó mal la hora/.test(txt()),
      chips: [...document.querySelectorAll('.tav-chip')].map(c => c.textContent).join(',') };
    tareoAuditoriaVista.filtro('tipo', 'correccion'); r.soloCorr = document.querySelectorAll('.tav-r').length;
    tareoAuditoriaVista.filtro('tipo', ''); tareoAuditoriaVista.estado.q = '5555'; tareoAuditoriaVista.filtro('area', ''); r.porDni = document.querySelectorAll('.tav-r').length;
    tareoAuditoriaVista.estado.q = ''; tareoAuditoriaVista.filtro('area', '');
    return r;
  });
  ok(vista.badge && vista.kpis.join('|') === '4|1|1|2', 'vista: «Solo Administrador» y totales 4 cambios · 1 corrección · 1 eliminación · 2 tareos · ' + vista.kpis.join('|'));
  ok(vista.grupos === 2 && vista.cambio && vista.motivo, 'vista: agrupado por tareo y «Cambió hora de ingreso: 01:27 → 19:00» con su motivo');
  ok(vista.chips === 'Corrección,Registro,Eliminación,Alta', 'vista: colores por tipo · ' + vista.chips);
  ok(vista.soloCorr === 1 && vista.porDni === 1, 'vista: filtros por tipo y por DNI');
  if (process.env.GLX_CAPTURAS) await P.screenshot({ path: require('path').join(process.env.GLX_CAPTURAS, 'auditoria-vista.png'), fullPage: true });
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
