/* Abrir «Nuevo registro» no crea un reporte en el Historial (04/12/2026). Antes el autollenado se guardaba solo al abrir el formulario:
   cada vez que alguien entraba quedaba un reporte EN REGISTRO, y si el del turno ya estaba FINALIZADO aparecían uno finalizado y otro
   en registro del mismo turno (caso real PET1 03/12 DÍA). Uso: GLX_LIBS=/ruta node tests/registro-no-crea-al-abrir.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };

(async () => {
  const H = await iniciar(); const D = await H.abrir(1300, 1000); const P = D.page;
  await P.evaluate(() => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false; window._recordsReady = true;
    window.alert = () => {}; window.confirm = () => true;
    window.__guardados = 0; window.__lista = [];
    const hoy = obtenerFechaHoy();
    const q1 = Object.assign(blankCuadro('PET1', 1, 'DÍA'), { marca: 'Scala', horaInicio: '07:00', horaFin: '19:00', produccion: { programada: 9600, efectiva: 9612, sopladas: 9700, calidad: 0, paletas: 5 } });
    window.__fin = { id: 'r_fin', linea: 'PET1', fecha: hoy, turno: 'DÍA', grupoTurno: 'DIA_INTERMEDIO', estadoRegistro: 'FINALIZADO', finalizadoPor: 'Supervisora Prueba',
      cuadros: [q1, blankCuadro('PET1', 2, 'DÍA'), blankCuadro('PET1', 3, 'DÍA'), blankCuadro('PET1', 4, 'DÍA')] };
    window.__lista = [window.__fin];
    loadRecords = () => window.__lista;
    if (typeof loadRecordsOficiales === 'function') loadRecordsOficiales = () => window.__lista;
    const guardar = async r => { window.__guardados++; const i = window.__lista.findIndex(x => x.id === r.id); if (i >= 0) window.__lista[i] = r; else window.__lista.push(r); return true; };
    window.saveRecordCollaborative = guardar; saveRecords = async l => { window.__guardados++; window.__lista = l; return true; };
    state.currentLine = 'PET1'; state.currentTab = 'nuevo'; state.viewingRecordId = null;
    draft = null; renderMain();
  });
  await P.waitForTimeout(300);
  await P.evaluate(() => { draft.turno = 'DÍA'; draft.grupoTurno = 'DIA_INTERMEDIO'; renderFormTab(); if (typeof autollenarRegistro === 'function') { autollenarRegistro(); } programarGuardadoAutomaticoReporte(); renderFormTab(); });
  await P.waitForTimeout(2000);   // el autoguardado espera 0,9 s
  const r1 = await P.evaluate(() => ({ g: window.__guardados, n: window.__lista.length, aviso: (document.querySelector('.reporte-aviso-finalizado') || {}).textContent || '', est: (document.getElementById('reporte-sync-status') || {}).textContent || '' }));
  ok(r1.g === 0 && r1.n === 1, 'abrir «Nuevo registro» (con el autollenado) no crea otro reporte: guardados=' + r1.g + ', reportes=' + r1.n);
  ok(/ya fue\s+FINALIZADO/.test(r1.aviso) && /Supervisora Prueba/.test(r1.aviso), 'avisa que el reporte del turno ya fue FINALIZADO y por quién: ' + r1.aviso.trim().slice(0, 120));
  ok(/Aún no se crea/.test(r1.est), 'el estado dice que aún no se crea: ' + r1.est.trim());
  if (process.env.GLX_CAP) { const el = await P.$('.reporte-cierre-panel'); if (el) await el.screenshot({ path: process.env.GLX_CAP }); }

  // Cambiar de pestaña de producción solo mira: tampoco lo crea.
  await P.evaluate(() => { const t = document.querySelector('#tab-content [role="tab"]'); if (t) t.click(); });
  await P.waitForTimeout(1500);
  ok(await P.evaluate(() => window.__guardados) === 0, 'cambiar de pestaña de producción no lo crea');

  // En cuanto la persona escribe algo, sí se crea.
  const campo = await P.$('#tab-content textarea, #tab-content input[type="number"]:not([readonly]):not([disabled])');
  if (campo) { await campo.click(); await campo.type('5'); }
  await P.waitForTimeout(2000);
  const r2 = await P.evaluate(() => ({ g: window.__guardados, n: window.__lista.length }));
  ok(campo && r2.g >= 1 && r2.n === 2, 'al escribir en el formulario se crea el reporte (otra marca del turno): guardados=' + r2.g + ', reportes=' + r2.n);

  const errores = D.errores.filter(e => !/Guardado de "reportes" bloqueado|Error guardando avance/.test(e));
  ok(errores.length === 0, 'sin errores en la página' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
