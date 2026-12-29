/* Hielo · guardado seguro (29/12/2026): con el servidor fallando, lo escrito queda copiado en el equipo, se ve la barra roja
   «NO GUARDADO», se recupera al volver a abrir el reporte (como tras recargar la app) y se guarda solo al volver el servidor.
   Datos ficticios. Uso: GLX_LIBS=/ruta node tests/hielo-guardado-seguro.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar(); const D = await H.abrir(1300, 950); const P = D.page;
  await P.evaluate(() => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false;
    window.__hoy = GlacialFecha.fechaOperativa();
    try { Object.keys(localStorage).filter(k => k.startsWith('glacial-hielo-pendiente:')).forEach(k => localStorage.removeItem(k)); } catch (_) {}
    goReporteHielo('CUBOS');
  });
  await P.waitForTimeout(1200);
  await P.evaluate(() => {
    const hoy = window.__hoy, d = glacialHieloDatos, servidor = {};
    window.__cae = false;
    const consulta = { get: async () => ({ docs: Object.values(servidor).map(x => ({ data: () => JSON.parse(JSON.stringify(x)) })) }), onSnapshot: () => () => {} };
    consulta.where = () => consulta; consulta.orderBy = () => consulta; consulta.limit = () => consulta;
    db.collection = c => Object.assign({ doc: id => ({ _id: id, _c: c }) }, consulta);
    Object.assign(db, { runTransaction: async fn => {
      if (window.__cae) throw new Error('canceling statement due to statement timeout');
      return fn({ get: async ref => ({ exists: !!servidor[ref._id], data: () => JSON.parse(JSON.stringify(servidor[ref._id])) }), set: (ref, doc) => { servidor[ref._id] = JSON.parse(JSON.stringify(doc)); } });
    } });
    window.__servidor = servidor;
    d.cache.reportes = []; d.cache.listo = { reportes: true, programacion: true, config: true };
    hlAbrir(hoy, 'DÍA');
  });
  await P.waitForSelector('.hl-ed');
  const id = await P.evaluate(() => window.__hoy + '_DÍA');
  // 1) primer guardado normal
  await P.evaluate(async () => { hlDato('personas', '3'); await hlGuardar('GUARDAR'); });
  ok(await P.evaluate(i => (window.__servidor[i] || {}).rev === 1, id), 'primer guardado: queda en el servidor');
  ok(await P.evaluate(i => !localStorage.getItem('glacial-hielo-pendiente:' + i), id), 'guardado confirmado: no queda copia pendiente en el equipo');
  // 2) el servidor falla: se escribe el personal
  await P.evaluate(() => { window.__cae = true; hlDato('personal', 'Ana Prueba\nBeto Ficticio\nCarla Ejemplo'); });
  ok(await P.evaluate(i => /Carla Ejemplo/.test(localStorage.getItem('glacial-hielo-pendiente:' + i) || ''), id), 'cada cambio queda copiado en el equipo al instante');
  await P.waitForTimeout(3200);   // guardado automático (2.5 s) que falla
  const st = await P.evaluate(() => ({ barra: (document.getElementById('hl-nosave') || {}).innerText || '', pill: (document.getElementById('hl-guardado') || {}).innerText || '' }));
  ok(/NO GUARDADO/.test(st.barra) && /reintenta/.test(st.barra) && /No cierres/.test(st.barra), 'falla el guardado: barra roja fija «NO GUARDADO · se reintenta solo…»');
  ok(/No se guardó · se reintenta en 15 s/.test(st.pill), 'el rótulo dice que se reintenta en 15 s');
  ok(await P.evaluate(i => !(window.__servidor[i].personal || []).length, id), 'el servidor sigue sin el personal (la falla es real)');
  // 3) «se recarga la app»: se pierde lo de la memoria y se vuelve a abrir el reporte
  await P.evaluate(i => { const d = glacialHieloDatos; d.cache.reportes = [JSON.parse(JSON.stringify(window.__servidor[i]))]; hlAbrir(window.__hoy, 'DÍA'); }, id);
  await P.waitForTimeout(200);
  const rec = await P.evaluate(() => ({ txt: (document.querySelector('textarea[oninput*="personal"]') || {}).value || '', pill: (document.getElementById('hl-guardado') || {}).innerText || '' }));
  ok(/Carla Ejemplo/.test(rec.txt), 'al volver a abrir el reporte, el personal escrito se recupera');
  ok(/Recuperado: cambios sin guardar de las \d\d:\d\d/.test(rec.pill), 'y avisa «Recuperado: cambios sin guardar de las HH:MM»');
  // 4) vuelve el servidor: se guarda solo
  await P.evaluate(() => { window.__cae = false; });
  await P.waitForTimeout(2200);   // guardado automático tras recuperar (1.5 s)
  const fin = await P.evaluate(i => ({ pers: (window.__servidor[i].personal || []).join('|'), copia: localStorage.getItem('glacial-hielo-pendiente:' + i), barra: !!document.getElementById('hl-nosave'), pill: (document.getElementById('hl-guardado') || {}).innerText || '' }), id);
  ok(fin.pers === 'Ana Prueba|Beto Ficticio|Carla Ejemplo', 'con el servidor de vuelta, el personal se guarda solo');
  ok(!fin.copia && !fin.barra && /^Guardado \d\d:\d\d/.test(fin.pill), 'y se borra la copia del equipo, se quita la barra roja y dice «Guardado HH:MM»');
  // 5) reintento al volver la conexión
  await P.evaluate(() => { window.__cae = true; hlDato('observaciones', 'M2 con poca producción'); });
  await P.waitForTimeout(3200);
  ok(await P.evaluate(() => !!document.getElementById('hl-nosave')), 'nueva falla: vuelve la barra roja');
  await P.evaluate(() => { window.__cae = false; window.dispatchEvent(new Event('online')); });
  await P.waitForTimeout(500);
  ok(await P.evaluate(i => window.__servidor[i].observaciones === 'M2 con poca producción' && !document.getElementById('hl-nosave'), id), 'al volver la conexión se reintenta enseguida y se guarda');
  // 6) otra persona guardó después: no se pisa su versión
  await P.evaluate(i => { localStorage.setItem('glacial-hielo-pendiente:' + i, JSON.stringify({ ed: Object.assign(JSON.parse(JSON.stringify(window.__servidor[i])), { observaciones: 'vieja' }), base: 1, en: Date.now() - 600000, uid: 'yo' }));
    const otro = Object.assign(JSON.parse(JSON.stringify(window.__servidor[i])), { rev: 9, actualizadoUid: 'otra-persona', actualizadoEn: Date.now() });
    glacialHieloDatos.cache.reportes = [otro]; hlAbrir(window.__hoy, 'DÍA'); }, id);
  await P.waitForTimeout(200);
  const o = await P.evaluate(i => ({ obs: (document.querySelector('textarea[oninput*="observaciones"]') || {}).value || '', msg: (document.querySelector('.hl-msg') || {}).innerText || '', copia: localStorage.getItem('glacial-hielo-pendiente:' + i) }), id);
  ok(o.obs === 'M2 con poca producción' && /otra persona guardó este reporte después/.test(o.msg) && !o.copia, 'si otra persona guardó después, se muestra su versión y se avisa (no se pisa)');
  await P.setViewportSize({ width: 390, height: 800 }); await P.waitForTimeout(300);
  ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'celular: sin desborde lateral');
  const errores = D.errores.filter(e => !/statement timeout|Guardado de|Error guardando|no se guardó/i.test(e));
  ok(errores.length === 0, 'sin errores en la página' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
