/* Línea de cada maquinista (28c) en el navegador real: Tareo › Maquinistas › «Personal de maquinistas».
   Quien no tiene línea la elige de la lista; quien la tiene la conserva con «cambiar»; se guarda en la ficha con quién y cuándo.
   Nombres ficticios. Uso: GLX_LIBS=/ruta node tests/maquinistas-linea.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar(); const D = await H.abrir(1366, 1000); const P = D.page;
  await P.evaluate(() => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = { rol: 'Mantenimiento', puesto: 'Supervisor De Mantenimiento', nombre: 'Carlos Meza', username: 'carlosmeza', permisos: ['gestionar_tareo_maquinistas'] };
    state.showWelcome = false; window._recordsReady = true; window.alert = m => { (window.__al = window.__al || []).push(String(m)); };
    window.tareoFeriadoDe = () => null;
    _workersCache = [
      { id: 'w1', nombre: 'Ana Soplado', dni: '40000001', cargo: 'MAQUINISTA', area: 'Producción', estado: 'Activo', linea: '' },
      { id: 'w2', nombre: 'Beto Envase', dni: '40000002', cargo: 'MAQUINISTA', area: 'Producción', estado: 'Activo', linea: 'PET 2' },
      { id: 'w3', nombre: 'Caro Paz', dni: '40000003', cargo: 'MAQUINISTA', area: 'Producción', estado: 'Activo', linea: 'B7L' },
      { id: 'w4', nombre: 'Dani Ruiz', dni: '40000004', cargo: 'ENV DE HIELO', area: 'Producción', estado: 'Activo', linea: '' },
      { id: 'o1', nombre: 'Eva Operaria', dni: '40000005', cargo: 'Operario', area: 'Producción', estado: 'Activo', linea: '' }];
    window.__guardados = [];
    window.saveWorkers = l => { window.__guardados.push(JSON.parse(JSON.stringify(l))); _workersCache = l; };
    _tareosCache = [];
    tareoAreaVista = 'Maquinistas';
    renderTareoPrincipal();
  });
  const panel = () => P.evaluate(() => { const h = [...document.querySelectorAll('.panel-head h3')].find(x => /Personal de maquinistas/.test(x.textContent)); return h ? h.closest('.panel') : null; }).then(() =>
    P.evaluate(() => { const h = [...document.querySelectorAll('.panel-head h3')].find(x => /Personal de maquinistas/.test(x.textContent)); const p = h && h.closest('.panel');
      return p ? { texto: p.innerText, selects: p.querySelectorAll('select.tml-select').length, cambiar: [...p.querySelectorAll('.tml-link')].filter(b => /cambiar/.test(b.textContent)).length } : null; }));
  let p = await panel();
  ok(p && /Ana Soplado/.test(p.texto) && /Dani Ruiz/.test(p.texto) && !/Eva Operaria/.test(p.texto), 'la lista muestra a los maquinistas (incluido ENV DE HIELO), no al operario');
  ok(p && /4 trabajadores · 2 sin línea/.test(p.texto), 'la cabecera dice «2 sin línea»: ' + (p && p.texto.split('\n').slice(0, 2).join(' | ')));
  ok(p && p.selects === 2 && p.cambiar === 2, 'sin línea: lista para elegir (2); con línea: «cambiar» (2)');
  ok(p && /PET2/.test(p.texto) && !/PET 2/.test(p.texto), '«PET 2» se muestra como PET2');
  const opciones = await P.evaluate(() => [...document.querySelector('select.tml-select').options].map(o => o.textContent).join(','));
  ok(opciones === '— Elegir línea —,PET1,PET2,B7L,C20L,B20L,HIELO', 'opciones: ' + opciones);
  if (process.env.GLX_CAPTURAS) { const h = await P.evaluateHandle(() => [...document.querySelectorAll('.panel-head h3')].find(x => /Personal de maquinistas/.test(x.textContent)).closest('.panel')); await h.asElement().screenshot({ path: process.env.GLX_CAPTURAS + '/maq-linea-1.png' }); }

  // Dani elige HIELO
  await P.evaluate(() => { const s = [...document.querySelectorAll('select.tml-select')].find(x => /Dani Ruiz/.test(x.getAttribute('aria-label'))); s.value = 'HIELO'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  let g = await P.evaluate(() => window.__guardados);
  const dani = g.length && g[g.length - 1].find(w => w.id === 'w4');
  ok(g.length === 1 && dani.linea === 'HIELO' && dani.lineaActualizadaPor === 'Carlos Meza' && dani.lineaActualizadaEn > 0, 'elegir HIELO guarda la ficha con quién y cuándo');
  ok(g[0].find(w => w.id === 'w2').linea === 'PET 2' && g[0].length === 5, 'los demás no cambian (PET 2 sigue igual en el dato)');
  p = await panel();
  ok(/1 sin línea/.test(p.texto) && p.selects === 1 && p.cambiar === 3, 'se redibuja: «1 sin línea» y Dani queda con su línea y «cambiar»');

  // Caro: cambiar B7L → C20L
  await P.evaluate(() => tareoMaqLineaAbrir('w3'));
  ok(await P.evaluate(() => { const s = [...document.querySelectorAll('select.tml-select')].find(x => /Caro Paz/.test(x.getAttribute('aria-label'))); return s && s.value === 'B7L'; }), '«cambiar» abre la lista con la línea actual (B7L)');
  await P.evaluate(() => { const s = [...document.querySelectorAll('select.tml-select')].find(x => /Caro Paz/.test(x.getAttribute('aria-label'))); s.value = 'C20L'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  g = await P.evaluate(() => window.__guardados);
  ok(g.length === 2 && g[1].find(w => w.id === 'w3').linea === 'C20L', 'Caro cambia a C20L');
  if (process.env.GLX_CAPTURAS) { await P.evaluate(() => tareoMaqLineaAbrir('w2')); const h = await P.evaluateHandle(() => [...document.querySelectorAll('.panel-head h3')].find(x => /Personal de maquinistas/.test(x.textContent)).closest('.panel')); await h.asElement().screenshot({ path: process.env.GLX_CAPTURAS + '/maq-linea-2.png' }); await P.evaluate(() => tareoMaqLineaCancelar('w2')); }

  // Solo consulta (ver_tareo_mantenimiento): ve la línea, no la cambia
  await P.evaluate(() => { state.user = { rol: 'Consulta', nombre: 'Gina Vela', username: 'ginavela', permisos: ['ver_tareo_mantenimiento'] }; tareoAreaVista = 'Maquinistas'; renderTareoPrincipal(); });
  p = await panel();
  ok(!p || (p.selects === 0 && p.cambiar === 0), 'quien solo consulta no ve la lista ni «cambiar»' + (p ? '' : ' (no tiene la vista de personal)'));
  ok(await P.evaluate(() => { window.__guardados = []; tareoMaqLineaElegir('w1', 'PET1'); return window.__guardados.length === 0; }), 'y aunque lo intente desde la consola, no guarda');

  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
