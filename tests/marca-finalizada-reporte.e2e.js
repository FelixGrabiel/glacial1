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
    // 05/12/2026: primero la ventana «Revisa antes de finalizar» (cada punto se marca a mano)
    await P.evaluate(() => { window.__fin = finalizarCuadroProduccion(1); });
    await P.waitForSelector('#reg-revision');
    const rv = await P.evaluate(() => ({ t: document.getElementById('reg-revision').innerText.replace(/\s+/g, ' '), n: document.querySelectorAll('#reg-revision [data-rev]').length, dis: document.querySelector('#reg-revision [data-rev-ok]').disabled }));
    ok(rv.n === 7 && rv.dis && /Producción 2 · BELLS/.test(rv.t) && /3,116 und/.test(rv.t) && /14:00 a 18:40/.test(rv.t) && /Falta revisar 7 de 7/.test(rv.t), `${ancho} px: la revisión muestra los datos de BELLS (PT 3,116, 14:00 a 18:40) y «Finalizar marca» empieza deshabilitado: ` + rv.t.slice(0, 200));
    await P.screenshot({ path: require('path').join(process.env.GLX_CAPTURAS || require('os').tmpdir(), `revision-${ancho}.png`) });
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${ancho} px: la revisión no se sale de la pantalla`);
    // cancelar: no finaliza
    await P.click('#reg-revision [data-rev-cancelar]');
    await P.evaluate(() => window.__fin);
    ok(await P.evaluate(() => !document.getElementById('reg-revision') && draft.cuadros[1].estadoCuadro === 'ABIERTO' && !document.getElementById('reg-marca-fin')), `${ancho} px: «Cancelar y corregir» no finaliza la marca`);
    await P.evaluate(() => { window.__fin = finalizarCuadroProduccion(1); });
    await P.waitForSelector('#reg-revision');
    const cajas = await P.$$('#reg-revision [data-rev]');
    for (const c of cajas.slice(0, 6)) await c.check();
    ok(await P.evaluate(() => document.querySelector('#reg-revision [data-rev-ok]').disabled), `${ancho} px: con un punto sin marcar sigue deshabilitado`);
    await cajas[6].check();
    await P.click('#reg-revision [data-rev-ok]');
    await P.evaluate(() => window.__fin);
    await P.waitForTimeout(300);
    ok(await P.evaluate(() => draft.cuadros[1].estadoCuadro === 'FINALIZADO' && draft.cuadros[1].auditoriaCuadro.slice(-1)[0].revisado === true), `${ancho} px: con todo marcado se finaliza y la auditoría guarda que se revisó`);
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
    await P.evaluate(() => { window.__fin = finalizarCuadroProduccion(0); });
    await P.waitForSelector('#reg-revision');
    for (const c of await P.$$('#reg-revision [data-rev]')) await c.check();
    await P.click('#reg-revision [data-rev-ok]');
    await P.evaluate(() => window.__fin);
    ok(await P.evaluate(() => !document.getElementById('reg-marca-fin') && draft.cuadros[0].estadoCuadro === 'ABIERTO'), `${ancho} px: si no se guarda, no aparece la ventana y la marca sigue abierta`);
    await P.context().close();
  }
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
