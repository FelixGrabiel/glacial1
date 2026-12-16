/* Hielo · «Bolsa usada» obligatoria para San Fernando (16/12/2026) en el navegador: sin preselección, borde rojo, no se finaliza sin ella,
   y la elegida se guarda. Las demás marcas siguen igual. Datos ficticios.
   Uso: GLX_LIBS=/ruta node tests/hielo-bolsa-san-fernando.e2e.js   (GLX_CAPTURA=/ruta.png guarda una captura) */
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
    goReporteHielo('CUBOS');
  });
  await P.waitForTimeout(1200);
  await P.evaluate(() => {
    const hoy = window.__hoy, d = glacialHieloDatos, servidor = {};
    const consulta = { get: async () => ({ docs: Object.values(servidor).map(x => ({ data: () => JSON.parse(JSON.stringify(x)) })) }), onSnapshot: () => () => {} };
    consulta.where = () => consulta; consulta.orderBy = () => consulta; consulta.limit = () => consulta;
    db.collection = c => Object.assign({ doc: id => ({ _id: id, _c: c }) }, consulta);
    Object.assign(db, { runTransaction: async fn => fn({ get: async ref => ({ exists: !!servidor[ref._id], data: () => JSON.parse(JSON.stringify(servidor[ref._id])) }), set: (ref, doc) => { servidor[ref._id] = JSON.parse(JSON.stringify(doc)); } }) });
    window.__servidor = servidor;
    d.cache.reportes = []; d.cache.listo = { reportes: true, programacion: true, config: true };
    hlAbrir(hoy, 'DÍA');
    hlCampo('produccion', 0, 'presentacion', '3 kg');
  });
  await P.waitForSelector('.hl-ed');
  const sel = 'select[aria-label="Bolsa usada"]';
  await P.evaluate(() => { hlCampo('produccion', 0, 'marca', 'San Fernando'); hlCampo('produccion', 0, 'estacion', 'Tolva manual'); hlCampo('produccion', 0, 'bolsas', '600'); });
  await P.waitForTimeout(200);
  ok(await P.evaluate(s => document.querySelector(s).value, sel) === '' && await P.evaluate(s => document.querySelector(s).classList.contains('hl-bolsa-falta'), sel), 'San Fernando: la «Bolsa usada» viene vacía y con borde rojo');
  ok(/Obligatorio para San Fernando/.test(await P.evaluate(() => document.querySelector('.hl-prodtab').innerText)) && await P.evaluate(s => [...document.querySelector(s).options].some(o => o.value === 'San Fernando') && [...document.querySelector(s).options].some(o => o.value === 'Glacial'), sel), 'nota «Obligatorio para San Fernando» y la lista trae San Fernando, Glacial y las demás');
  if (process.env.GLX_CAPTURA) await (await P.$('.hl-prodtab')).screenshot({ path: process.env.GLX_CAPTURA });
  const fin = await P.evaluate(async () => { await hlGuardar('FINALIZAR'); return { msg: (document.querySelector('.hl-msg') || {}).innerText || '', estado: (window.__servidor[window.__hoy + '_DÍA'] || {}).estado }; });
  ok(fin.estado !== 'FINALIZADO' && /elige la bolsa usada para San Fernando/.test(fin.msg), 'finalizar sin bolsa: no se finaliza y lo avisa');
  await P.selectOption(sel, 'San Fernando');
  await P.waitForTimeout(200);
  ok(!(await P.evaluate(s => document.querySelector(s).classList.contains('hl-bolsa-falta'), sel)) && await P.evaluate(s => document.querySelector(s).value, sel) === 'San Fernando', 'al elegir la bolsa se quita el borde rojo');
  const r = await P.evaluate(async () => { await hlGuardar('GUARDAR'); return window.__servidor[window.__hoy + '_DÍA']; });
  ok(r && r.produccion[0].marca === 'San Fernando' && r.produccion[0].bolsa === 'San Fernando', 'se guarda «Bolsa usada: San Fernando»');
  // otra marca: igual que antes (preseleccionada con su marca, sin borde rojo)
  await P.evaluate(() => { hlCampo('produccion', 0, 'bolsa', ''); hlCampo('produccion', 0, 'marca', 'Glacial'); });
  await P.waitForTimeout(200);
  ok(await P.evaluate(s => document.querySelector(s).value, sel) === 'Glacial' && !(await P.evaluate(s => document.querySelector(s).classList.contains('hl-bolsa-falta'), sel)), 'Glacial: la bolsa viene con su marca y no es obligatoria');
  await P.setViewportSize({ width: 390, height: 800 }); await P.waitForTimeout(300);
  ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'celular: sin desborde lateral');
  const errores = D.errores.filter(e => !/Guardado de|Error guardando/.test(e));
  ok(errores.length === 0, 'sin errores en la página' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
