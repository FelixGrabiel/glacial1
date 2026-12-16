/* Asistente › Reportes del día con reportes del supervisor SIN FINALIZAR (16/12/2026) en el navegador real, 390 y 1280 px.
   Aviso ámbar con línea, supervisor y producción; «📋 Copiar aviso para WhatsApp»; botones «Descargar PRELIMINAR»; el Excel lleva la fila
   roja PRELIMINAR. Con el reporte FINALIZADO todo vuelve a «Descargar Excel». Datos ficticios. Uso: GLX_LIBS=/ruta node tests/asistente-sin-finalizar.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar();
  for (const ancho of [390, 1280]) {
    const D = await H.abrir(ancho, 900), P = D.page;
    await P.addScriptTag({ content: require('fs').readFileSync(require('path').join(LIBS, 'node_modules/exceljs/dist/exceljs.min.js'), 'utf8') });
    await P.evaluate(() => {
      document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
      state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false; window._recordsReady = true;
      window.alert = () => {}; window.confirm = () => true;
      goAsistente();
      const A = glacialAsistentePantalla.AP; A.tab = 'historial'; A.bloque = 'NOCHE';
      const F = A.fecha;
      const cu = (marca, ef, est) => ({ marca, presentacion: '7 Litros', lote: 'L', horaInicio: '19:00', horaFin: '06:00', estadoCuadro: est || 'EN_REGISTRO', produccion: { efectiva: ef }, paradasProgramadas: [], paradasNoProgramadas: [] });
      window.__recs = [
        { id: 'r-b7l', linea: 'B7L', fecha: F, turno: 'NOCHE', grupoTurno: 'NOCHE', estadoRegistro: 'EN_REGISTRO', registradoPor: 'Beto Ficticio', creadoEn: 1, personal: [], cuadros: [cu('MARCA B', 1200)] },
        { id: 'r-pet1', linea: 'PET1', fecha: F, turno: 'NOCHE', grupoTurno: 'NOCHE', estadoRegistro: 'FINALIZADO', finalizadoPor: 'Ana Prueba', creadoEn: 1, personal: [], cuadros: [cu('MARCA A', 9906, 'FINALIZADO')] }];
      loadRecordsOficiales = () => window.__recs; loadRecords = () => window.__recs;
      window.__bajadas = []; descargarArchivo = (b, n) => window.__bajadas.push({ b, n });
      glacialAsistentePantalla.pintar();
    });
    await P.waitForTimeout(400);
    await P.evaluate(() => glacialAsistentePantalla.pintar());
    const main = () => P.evaluate(() => document.getElementById('main').innerText.replace(/\s+/g, ' '));
    let t = await main();
    ok(/Hay 1 reporte de producción SIN FINALIZAR/.test(t) && /B7L · Noche · Beto Ficticio · 1,200 und/.test(t) && !/PET1 · Noche/.test(t), `${ancho} px: aviso ámbar con B7L, supervisor y producción (PET1 finalizado no sale)`);
    ok(/PRELIMINAR/.test(t) && await P.evaluate(() => [...document.querySelectorAll('button')].filter(b => /Descargar PRELIMINAR/.test(b.innerText)).length === 2), `${ancho} px: los dos botones dicen «Descargar PRELIMINAR»`);
    if (process.env.GLX_CAPTURAS) { const el = await P.$('.ap-sinfin'); const card = el && await el.evaluateHandle(e => e.closest('section') || e.parentElement); if (card) await card.asElement().screenshot({ path: process.env.GLX_CAPTURAS + `/asistente-sinfin-${ancho}.png` }).catch(() => {}); }
    await P.evaluate(() => { try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async s => { window.__copiado = s; } }, configurable: true }); } catch (_) {} });
    await P.click('button:has-text("Copiar aviso para WhatsApp")');
    await P.waitForTimeout(200);
    const cop = await P.evaluate(() => window.__glxUltimoAvisoSinFinalizar || '');
    ok(/SIN FINALIZAR/.test(cop) && /B7L/.test(cop) && /Beto Ficticio/.test(cop) && /PRELIMINAR/.test(cop) && /Copiado/.test(await main()), `${ancho} px: «Copiar aviso» arma el texto para WhatsApp`);
    // descarga: el Excel trae la fila roja PRELIMINAR en B7L
    await P.click('button:has-text("Descargar PRELIMINAR") >> nth=0');
    await P.waitForFunction(() => window.__bajadas.length > 0, null, { timeout: 15000 }).catch(() => {});
    const x = await P.evaluate(async () => { const b = window.__bajadas[0]; if (!b) return null; const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await b.b.arrayBuffer());
      const h = wb.worksheets.find(w => w.name === 'B7L'), p = wb.worksheets.find(w => w.name === 'PET1');
      return { n: b.n, b7: String(h && h.getCell(5, 1).value || ''), pet: String(p && p.getCell(5, 1).value || ''), res: String(wb.worksheets[0].getCell(5, 1).value || '') }; });
    ok(x && /^⚠ PRELIMINAR — reporte EN REGISTRO, sin finalizar \(Beto Ficticio\)\. Descargado \d\d\/\d\d \d\d:\d\d$/.test(x.b7) && !/PRELIMINAR/.test(x.pet) && /PRELIMINAR — B7L/.test(x.res), `${ancho} px: el Excel descargado lleva PRELIMINAR en B7L y en el Resumen, no en PET1 (${x && x.n})`);
    // al finalizar el reporte, todo vuelve a la normalidad
    await P.evaluate(() => { window.__recs[0].estadoRegistro = 'FINALIZADO'; glacialAsistentePantalla.pintar(); });
    t = await main();
    ok(!/SIN FINALIZAR/.test(t) && !/Descargar PRELIMINAR/.test(t) && /Descargar Excel/.test(t), `${ancho} px: con el reporte finalizado, sin aviso y «Descargar Excel»`);
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${ancho} px: sin desborde lateral`);
    const errores = D.errores.filter(e => !/Guardado de|Error guardando|error guardando/i.test(e));
    ok(!errores.length, `${ancho} px: sin errores en la página` + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  }
  await H.cerrar();
  console.log(fallas ? `\n${fallas} falla(s)` : '\ntodo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
