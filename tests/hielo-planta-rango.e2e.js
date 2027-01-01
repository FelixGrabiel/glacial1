/* Resumen de planta · rango Desde/Hasta y turno en navegador real (js/hielo/97-hielo.js vistaPlanta).
   Uso: GLX_LIBS=/ruta node tests/hielo-planta-rango.e2e.js (no forma parte de las pruebas rápidas). */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
const DATOS = () => {
  const L = (presentacion, bolsas) => ({ marca: 'Rappi', presentacion, bolsas });
  const b = (id, fecha, turno, prod, produccion) => Object.assign({ id, fecha, turno, estado: 'FINALIZADO', produccion, paradas: [], mermas: [], rev: 1 }, prod ? { producto: prod } : {});
  const R = glacialHieloDatos.cache;
  R.reportes = [b('2026-11-18_NOCHE', '2026-11-18', 'NOCHE', null, [L('3 kg', 100)]), b('2026-11-19_DÍA', '2026-11-19', 'DÍA', null, [L('3 kg', 200)]),
    b('2026-11-19_NOCHE', '2026-11-19', 'NOCHE', null, [L('3 kg', 300)]), b('2026-11-20_DÍA', '2026-11-20', 'DÍA', null, [L('3 kg', 400)]),
    b('2026-11-20_DÍA_PREMIUM', '2026-11-20', 'DÍA', 'PREMIUM', [{ marca: 'Glacial', presentacion: '2 kg', bolsas: 10 }])];
  R.listo = { reportes: true, programacion: true, config: true };
};
const entrar = async (P) => {
  await P.evaluate(() => { document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block'; state.user = { rol: 'Administrador', nombre: 'Ana', username: 'ana', permisos: 'todos' }; state.showWelcome = false; goReporteHielo(); });
  await P.waitForSelector('.hl-app', { timeout: 6000 }); await P.evaluate(DATOS); await P.evaluate(() => hlVista('planta'));
};
(async () => {
  const H = await iniciar(); const D = await H.abrir(1300, 1000); const P = D.page;
  await entrar(P);
  const txt = () => P.evaluate(() => document.querySelector('.hl-main').innerText.replace(/\s+/g, ' '));
  const kg3 = await P.evaluate(() => glacialHieloNucleo.kgDe('3 kg'));
  const f2 = v => v.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // un solo día: igual que antes
  await P.evaluate(() => hlPlFecha('2026-11-20')); let t = await txt();
  ok(/la noche del 19\/11\/2026 más el día del 20\/11\/2026/.test(t) && /Período de la mezcla/i.test(t) && !/Día por día/i.test(t), 'un solo día: el texto, la mezcla y sin tabla día por día (como antes)');
  ok(await P.evaluate(() => document.querySelectorAll('input[type=date]').length) === 2, 'hay «Desde» y «Hasta»');
  // rango
  await P.evaluate(() => hlPlDesde('2026-11-19')); t = await txt();
  ok(/del 19\/11\/2026 al 20\/11\/2026/.test(t) && /Noche \+ día/.test(t) && /2 días de producción/.test(t), 'rango 19 → 20 con ambos turnos');
  ok(t.includes(f2(1000 * kg3)) && /Total del rango/i.test(t) && /Día por día/i.test(t) && /Prom\.\/día/.test(t), 'rango: cubos del rango (1,000 bolsas), tabla día por día y promedio');
  ok(!/Período de la mezcla/i.test(t), 'con rango no sale el selector de la mezcla');
  // solo noche
  await P.evaluate(() => hlPlTurno('NOCHE')); t = await txt();
  const cols = await P.evaluate(() => [...document.querySelector('.hl-rd-t thead').querySelectorAll('th')].map(x => x.textContent.trim()).join('|'));
  ok(/Solo noche/.test(t) && cols === 'Producto|Noche|Total del rango|Prom./día', 'solo noche: sin la columna Día (' + cols + ')');
  ok(t.includes(f2(300 * kg3)) && await P.evaluate(() => glacialHieloReporte && true), 'solo noche 19 → 20: la noche del 19 (la del 20 no existe; la del 18 no entra)');
  // solo día
  await P.evaluate(() => hlPlTurno('DIA')); t = await txt();
  const cols2 = await P.evaluate(() => [...document.querySelector('.hl-rd-t thead').querySelectorAll('th')].map(x => x.textContent.trim()).join('|'));
  ok(cols2 === 'Producto|Día|Total del rango|Prom./día' && t.includes(f2(600 * kg3)), 'solo día: días del 19 y 20 (600 bolsas), sin la columna Noche');
  // «Hasta» antes de «Desde»: queda un solo día
  await P.evaluate(() => { hlPlTurno('AMBOS'); hlPlFecha('2026-11-18', true); }); t = await txt();
  ok(/la noche del 17\/11\/2026 más el día del 18\/11\/2026/.test(t), '«Hasta» antes de «Desde»: queda un solo día');
  // atajos
  for (const k of ['hoy', 'ayer', 'semana', '7', 'mes']) await P.evaluate(k => hlPlAtajo(k), k);
  ok(await P.evaluate(() => !!document.querySelector('.hl-kpis')), 'los atajos no rompen la pantalla');
  // imagen con rango
  await P.evaluate(() => { hlPlFecha('2026-11-20'); hlPlDesde('2026-11-19'); });
  ok(await P.evaluate(() => { const c = glacialHieloReporte.imagenPlanta(glacialHieloReporte.modeloPlanta({ desde: '2026-11-19', hasta: '2026-11-20', reportes: glacialHieloDatos.cache.reportes })); return c.width > 1000 && c.height > 500; }), 'la imagen del rango se dibuja');
  ok(await P.evaluate(() => document.querySelectorAll('#hl-pl-graficos canvas').length) >= 2, 'gráficas del rango en pantalla');
  ok(D.errores.length === 0, 'sin errores de página' + (D.errores.length ? ': ' + D.errores.slice(0, 2).join(' | ') : ''));
  // teléfono: nada se sale
  const T = await H.abrir(390, 900); const Q = T.page; await entrar(Q);
  await Q.evaluate(() => { hlPlFecha('2026-11-20'); hlPlDesde('2026-11-18'); }); await Q.waitForTimeout(300);
  const sw = await Q.evaluate(() => ({ W: document.documentElement.clientWidth, S: document.documentElement.scrollWidth }));
  ok(sw.S <= sw.W + 1, 'en el teléfono (390 px) la página no se desborda (' + sw.S + ' / ' + sw.W + ')');
  await H.cerrar();
  console.log(fallas ? '\n' + fallas + ' falla(s)' : '\nTodo bien'); process.exit(fallas ? 1 : 0);
})();
