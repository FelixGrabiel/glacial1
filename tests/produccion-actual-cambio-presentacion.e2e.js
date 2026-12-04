/* Producción Actual · «⇄ Terminar y cambiar de presentación» (04/12/2026, caso real PET2: Regular terminó 10:00 y Scala Gas empezó 10:20).
   Cierra SOLO esa presentación con su hora real de fin e inicia la siguiente con la suya; la línea sigue en producción.
   Datos ficticios. Uso: TZ=America/Lima GLX_LIBS=/ruta node tests/produccion-actual-cambio-presentacion.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar();
  const D = await H.abrir(1400, 900);
  const P = D.page;
  const preparar = (opB) => P.evaluate((opB) => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.showWelcome = false; window._recordsReady = true;
    const d = new Date(); const ymd = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const h = (hh, mm) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm || 0).getTime();
    window.tareoAhoraServidor = () => h(11, 0); window.__h = h; window.__ymd = ymd;
    const Pr = (m, pres, op) => ({ clave: claveProgramacionPaleta('C20L', ymd, 'DÍA', m, pres), linea: 'C20L', fecha: ymd, turno: 'DÍA', marca: m, presentacion: pres, cantidadProgramada: 1000, unidadesPorPaleta: 50, version: 1, estadoOperacion: op });
    if (opB && opB.inicio === 'H7') opB.inicio = h(7);
    _programacionesCache = [Pr('Cuisine', 'Caja 20 Litros', { estado: 'EN_PRODUCCION', inicio: h(7), paradas: [] }), Pr('Bells', 'Caja 20 Litros', opB)];
    _programacionesReady = true; window.__escrito = [];
    db.runTransaction = async fn => { const tx = { get: async () => ({ exists: true, data: () => ({ items: JSON.parse(JSON.stringify(_programacionesCache)) }) }), set: (r, x) => { window.__escrito.push(x); if (x && x.items) _programacionesCache = x.items; } }; return await fn(tx); };
    window.__m = { alert: [], prompt: [], confirm: [] }; window.__resp = [];
    window.prompt = m => { window.__m.prompt.push(m); return window.__resp.shift(); };
    window.confirm = m => { window.__m.confirm.push(m); return true; };
    window.alert = m => { window.__m.alert.push(m); };
    state.user = { rol: 'Supervisor', nombre: 'Sup Prueba', username: 'sup', permisos: ['paletas', 'produccionActual', 'avanceProduccion'], linea: 'C20L' };
    state.currentTab = 'produccion-actual'; produccionActualFecha = ymd; produccionActualTurno = 'DÍA';
    renderProduccionActualTab();
  }, opB);
  const pulsar = (resp) => P.evaluate(async (resp) => {
    window.__resp = resp.slice();
    const b = [...document.querySelectorAll('[data-pa-accion="terminar"]')].find(x => /Cuisine/.test((x.closest('.pa-program-row') || x.closest('[class*="pa-"]') || document.body).innerText)) || document.querySelector('[data-pa-accion="terminar"]');
    if (!b) return { sinBoton: true };
    b.click(); await new Promise(r => setTimeout(r, 900));
    const hh = ms => { const x = new Date(ms); return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); };
    const c = _programacionesCache.find(p => p.marca === 'Cuisine').estadoOperacion, s = _programacionesCache.find(p => p.marca === 'Bells').estadoOperacion || {};
    return { c: { est: c.estado, fin: c.finalizadaEn ? hh(c.finalizadaEn) : '', cambio: !!c.terminadaPorCambio, por: c.finalizadaPor }, s: { est: s.estado, ini: s.inicio ? hh(s.inicio) : '', porCambio: !!s.inicioPorCambio, corr: !!s.inicioCorregido, motivo: s.inicioCorregidoMotivo || '' },
      prompts: window.__m.prompt.slice(), alertas: window.__m.alert.slice(), escrito: window.__escrito.length };
  }, resp);

  // 1) La siguiente estaba PENDIENTE
  await preparar(null);
  await P.waitForTimeout(500);
  const n = await P.evaluate(() => document.querySelectorAll('[data-pa-accion="terminar"]').length);
  ok(n >= 1, 'con otra presentación pendiente en la línea aparece «⇄ Terminar y cambiar de presentación» (' + n + ')');
  let r = await pulsar(['10:00', '1', '10:20']);
  ok(r.c.est === 'FINALIZADA' && r.c.fin === '10:00' && r.c.cambio && r.c.por === 'Sup Prueba', 'Cuisine queda FINALIZADA a las 10:00 (la hora que dio el supervisor, no la del clic): ' + JSON.stringify(r.c));
  ok(r.s.est === 'EN_PRODUCCION' && r.s.ini === '10:20' && r.s.porCambio, 'Bells (pendiente) empieza a las 10:20 y queda EN PRODUCCIÓN: ' + JSON.stringify(r.s));
  ok(/TERMINÓ Cuisine/.test(r.prompts[0] || '') && /SIGUE/.test(r.prompts[1] || '') && /EMPEZÓ Bells/.test(r.prompts[2] || ''), 'pregunta: a qué hora terminó, cuál sigue y a qué hora empezó');

  // 2) La siguiente ya estaba iniciada a las 07:00 (como Scala Gas el 04/12): se corrige su inicio
  await preparar({ estado: 'PAUSA', inicio: 'H7', pausaDesde: 0, motivoPausa: 'Cambio temporal de producción', paradas: [] });
  r = await pulsar(['10:00', '1', '10:20']);
  ok(r.s.est === 'EN_PRODUCCION' && r.s.ini === '10:20' && r.s.corr && /Cuisine terminó a las 10:00/.test(r.s.motivo), 'la siguiente que ya figuraba iniciada a las 07:00 pasa a 10:20, con el motivo de la corrección: ' + JSON.stringify(r.s));

  // 3) Validaciones: fin antes del inicio, o la siguiente empieza antes del fin: no cambia nada
  await preparar(null);
  r = await pulsar(['06:30']);
  ok(r.escrito === 0 && r.alertas.some(a => /antes de su inicio/.test(a)), 'una hora de fin antes del inicio no se acepta');
  await preparar(null);
  r = await pulsar(['10:00', '1', '09:50']);
  ok(r.escrito === 0 && r.alertas.some(a => /no puede empezar/.test(a)), 'la siguiente no puede empezar antes de que termine la anterior');

  ok(!D.errores.length, 'sin errores en la página' + (D.errores.length ? ': ' + D.errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
