/* Nuevo registro · stretch film y CO2 / concentrado obligatorios (06e, 30/11/2026) en el navegador real.
   PET2 con tres producciones: Scala_Gas (CO2), Bells_Manzana (CO2 + concentrado) y Scala (nada). Uso: GLX_LIBS=/ruta node tests/registro-insumos.e2e.js */
'use strict';
const path = require('path');
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar();
  for (const ancho of [390, 1300]) {
    const D = await H.abrir(ancho, 1000), P = D.page;
    await P.evaluate(() => {
      document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
      state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false; window._recordsReady = true;
      window.alert = () => {}; window.confirm = () => true;
      loadProgramaciones = () => []; _tareosCache = [];
      saveRecords = async () => true;   // sin servidor: el guardado automático del reporte se da por hecho
      state.currentLine = 'PET2'; state.currentTab = 'nuevo'; state.viewingRecordId = null; draft = null; renderMain();
    });
    await P.waitForTimeout(300);
    await P.evaluate(() => {
      const c = normalizarCuadros(draft);
      c[0].marca = 'Scala_Gas'; c[1].marca = 'Bells_Manzana'; c[2].marca = 'Scala';
      [0, 1, 2].forEach(i => { c[i].presentacion = c[i].presentacion || 'x'; c[i].produccion = Object.assign({}, c[i].produccion, { efectiva: 1000 }); });
      _vistaCuadros.abiertos = 3; _vistaCuadros.activo = 0; renderFormTab();
    });
    await P.waitForTimeout(200);
    const faltan = () => P.evaluate(() => validarReporteParaFinalizar());
    let f = await faltan();
    ok(f.some(t => /Stretch film: rollos de 2 kg/.test(t)) && f.some(t => /Stretch film: rollos de 17 kg/.test(t)), ancho + ' px: el stretch film (2 kg y 17 kg) es obligatorio para finalizar');
    ok(f.some(t => /^Producción 1: CO2 usado/.test(t)) && f.some(t => /^Producción 2: CO2 usado/.test(t)) && f.some(t => /^Producción 2: concentrado usado/.test(t)) && !f.some(t => /^Producción 3: (CO2|concentrado)/.test(t)), ancho + ' px: PET2: CO2 en la con gas, CO2 y concentrado en la saborizada; la regular no pide');
    ok(await P.evaluate(() => /Falta para finalizar/.test(document.querySelector('.reporte-cierre-panel').innerText) && /Stretch film/.test(document.querySelector('.reporte-cierre-panel').innerText)), ancho + ' px: aparece en «Falta para finalizar»');
    ok(await P.evaluate(() => !!document.getElementById('f_stretch_2kg') && !!document.getElementById('f_stretch_17kg') && !!document.getElementById('f_co2_0') && !document.getElementById('f_concentrado_0')), ancho + ' px: los campos se ven (panel «Stretch film usado en el turno» y CO2 en la producción 1)');
    // escribir no pierde el cursor y actualiza «Falta para finalizar»
    await P.fill('#f_stretch_2kg', '1.5');
    ok(await P.evaluate(() => document.activeElement && document.activeElement.id === 'f_stretch_2kg' && draft.stretchFilm.rollos2kg === 1.5 && !/rollos de 2 kg/.test(document.querySelector('.reporte-cierre-panel').innerText)), ancho + ' px: al escribir 1.5 rollos se guarda en el reporte, se quita de «Falta para finalizar» y el cursor sigue en el campo');
    await P.fill('#f_stretch_17kg', '0'); await P.fill('#f_co2_0', '12.5');
    await P.evaluate(() => { _vistaCuadros.activo = 1; renderFormTab(); }); await P.waitForTimeout(150);
    ok(await P.evaluate(() => !!document.getElementById('f_co2_1') && !!document.getElementById('f_concentrado_1')), ancho + ' px: la producción 2 (saborizada) muestra CO2 y concentrado');
    await P.fill('#f_co2_1', '8'); await P.fill('#f_concentrado_1', '3');
    f = await faltan();
    ok(!f.some(t => /Stretch|CO2|concentrado/.test(t)), ancho + ' px: completos (0 rollos de 17 kg vale): ya no falta nada de esto · ' + JSON.stringify(f.filter(t => /Stretch|CO2|concentrado/.test(t))));
    const g = await P.evaluate(() => ({ s: draft.stretchFilm, b0: draft.cuadros[0].insumosBebida, b1: draft.cuadros[1].insumosBebida, copia: copiaReporteParaFirestore(draft) }));
    ok(g.s.rollos17kg === 0 && g.b0.co2Kg === 12.5 && g.b1.concentradoUnd === 3 && g.copia.stretchFilm.rollos2kg === 1.5 && g.copia.cuadros[1].insumosBebida.co2Kg === 8, ancho + ' px: se guardan en el reporte (stretchFilm e insumosBebida de cada producción)');
    if (process.env.GLX_CAPTURAS) { await P.locator('#f_co2_1').locator('xpath=ancestor::div[contains(@class,"panel")][1]').screenshot({ path: path.join(process.env.GLX_CAPTURAS, 'registro-co2-' + ancho + '.png') }); await P.locator('#reg-stretch').screenshot({ path: path.join(process.env.GLX_CAPTURAS, 'registro-stretch-' + ancho + '.png') }); }
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), ancho + ' px: sin desborde lateral');
    ok(!D.errores.length, ancho + ' px: sin errores en la página' + (D.errores.length ? ': ' + D.errores.slice(0, 3).join(' | ') : ''));
    await P.close();
  }
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
