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
    if (typeof tareoAuditoriaLista === 'function') { try { tareoAuditoriaLista(); } catch (_) {} }
    tareoAuditoriaLista = null; window.__escuchas = 0;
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
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
