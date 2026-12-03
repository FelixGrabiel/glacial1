/* «Finalizar marca» → Reporte diario del turno (imagen y Excel) sin «Finalizar reporte» (03/12/2026), en el navegador real, 390 y 1280 px.
   Datos ficticios. Uso: GLX_LIBS=/ruta node tests/marca-finalizada-reporte.e2e.js */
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
      const F = '2026-11-20';
      const cu = o => Object.assign({ lote: 'L', fechaVencimiento: '2027-11-20', ratioNominal: 600, presentacion: '7 Litros', paradasProgramadas: [], paradasNoProgramadas: [], mermas: [], insumos: {} }, o);
      draft = { id: 'r-b7l', linea: 'B7L', fecha: F, turno: 'DÍA', grupoTurno: 'DIA_INTERMEDIO', estadoRegistro: 'EN_REGISTRO', registradoPor: 'Supervisor Prueba', creadoEn: 1, actualizadoEn: 2, personal: [], observaciones: 'Cambio de bobina a las 10:00',
        cuadros: [cu({ numero: 1, marca: 'SCALA', horaInicio: '07:00', horaFin: '14:00', horasTurno: 7, estadoCuadro: 'FINALIZADO', produccion: { programada: 5600, efectiva: 4700, sopladas: 4800, calidad: 5 } }),
          cu({ numero: 2, marca: 'BELLS', horaInicio: '14:00', horaFin: '18:40', horasTurno: 14 / 3, estadoCuadro: 'ABIERTO', produccion: { programada: 4050, efectiva: 3116, sopladas: 3200, calidad: 3 } }),
          { marca: '', horasTurno: 0, produccion: {} }, { marca: '', horasTurno: 0, produccion: {} }] };
      state.currentLine = 'B7L'; state.currentTab = 'nuevo';
      loadRecordsOficiales = () => []; loadRecords = () => [];
      guardarAvanceReporte = async () => true; renderFormTab = () => {};
      window.__bajadas = []; descargarArchivo = (b, n) => window.__bajadas.push({ n, t: b.size });
    });
    await P.evaluate(() => finalizarCuadroProduccion(1));
    await P.waitForTimeout(300);
    const t = await P.evaluate(() => { const f = document.getElementById('reg-marca-fin'); return f ? f.innerText.replace(/\s+/g, ' ') : ''; });
    ok(/Producción 2 · BELLS finalizada/.test(t) && /No hace falta «Finalizar reporte»/.test(t) && /Descargar Excel/.test(t) && /Descargar imagen/.test(t) && /Enviar Excel por WhatsApp/.test(t), `${ancho} px: al finalizar BELLS aparece la ventana con Excel, imagen y WhatsApp`);
    const ancho2 = await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    ok(ancho2, `${ancho} px: la ventana no se sale de la pantalla`);
    await P.screenshot({ path: require('path').join(process.env.GLX_CAPTURAS || require('os').tmpdir(), `marca-fin-${ancho}.png`) });
    await P.click('#reg-marca-fin .btn-primary');
    await P.waitForFunction(() => window.__bajadas.length > 0, null, { timeout: 15000 }).catch(() => {});
    let b = await P.evaluate(() => window.__bajadas.slice());
    ok(b.length === 1 && /\.xlsx$/.test(b[0].n) && /B7L|BIDON|7L/i.test(b[0].n) && b[0].t > 5000, `${ancho} px: «Descargar Excel» baja el Reporte diario (${b[0] ? b[0].n : 'nada'})`);
    const m = await P.evaluate(() => { const x = glacialReporteDiario.modeloDesdeRegistro(JSON.parse(JSON.stringify(draft)), []); return { ef: x.total.efectiva, estado: x.estado, marcas: x.marcas.map(k => k.marca).join(','), obs: x.observaciones.join('|') }; });
    ok(m.ef === 7816 && m.estado === 'CERRADO' && /SCALA/.test(m.marcas) && /BELLS/.test(m.marcas) && /Cambio de bobina/.test(m.obs), `${ancho} px: el reporte tiene las 2 marcas (7,816), sale CERRADO (todas finalizadas) y con la observación`);
    await P.evaluate(() => { window.__bajadas = []; });
    await P.click('#reg-marca-fin >> text=Descargar imagen');
    await P.waitForFunction(() => window.__bajadas.length > 0, null, { timeout: 15000 }).catch(() => {});
    b = await P.evaluate(() => window.__bajadas.slice());
    ok(b.length === 1 && /\.png$/.test(b[0].n), `${ancho} px: «Descargar imagen» baja la imagen del reporte`);
    await P.click('#reg-marca-fin >> text=Cerrar');
    ok(await P.evaluate(() => !document.getElementById('reg-marca-fin')), `${ancho} px: «Cerrar» quita la ventana`);
    // si el guardado falla, la marca vuelve a abierta y no se ofrece el reporte
    await P.evaluate(() => { draft.cuadros[0].estadoCuadro = 'ABIERTO'; guardarAvanceReporte = async () => false; });
    await P.evaluate(() => finalizarCuadroProduccion(0));
    ok(await P.evaluate(() => !document.getElementById('reg-marca-fin') && draft.cuadros[0].estadoCuadro === 'ABIERTO'), `${ancho} px: si no se guarda, no aparece la ventana y la marca sigue abierta`);
    await P.context().close();
  }
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
