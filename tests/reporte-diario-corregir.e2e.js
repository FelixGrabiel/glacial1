/* Asistente › Reportes › «Reporte diario por línea» · corregir aquí mismo una producción de un reporte que el supervisor NO finalizó
   (04/12/2026, caso real PET2 03/12 NOCHE: la PT salía 37,875 y debía ser 38,325). Datos ficticios.
   Uso: GLX_LIBS=/ruta node tests/reporte-diario-corregir.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar();
  const D = await H.abrir(1280, 950), P = D.page;
  const preparar = (usuario, estado) => P.evaluate(([usuario, estado]) => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = usuario; state.showWelcome = false; window._recordsReady = true; state.workMode = 'trabajar';
    window.alert = () => {}; window.confirm = () => true; window.__guardados = 0;
    goAsistente();
    const A = glacialAsistentePantalla.AP; A.tab = 'historial'; A.bloque = 'NOCHE';
    const cu = o => Object.assign({ lote: 'CF4', fechaVencimiento: '2027-12-04', ratioNominal: 4500, paradasProgramadas: [], paradasNoProgramadas: [], mermas: [], insumos: {} }, o);
    window.__lista = [Object.assign(blankRecord('PET2'), { id: 'r-pet2', linea: 'PET2', fecha: A.fecha, turno: 'NOCHE', grupoTurno: 'NOCHE', estadoRegistro: estado, registradoPor: 'Supervisor Prueba', creadoEn: 1, versionReporte: 4, auditoria: [],
      cuadros: [cu({ marca: 'Glacial', presentacion: '625 ML - PACK X 15 UND', horaInicio: '21:00', horaFin: '07:00', horasTurno: 10,
        produccion: { programada: 39000, efectiva: 37875, sopladas: 39491, calidad: 7, paletas: 25.25 }, autoPaletas: { ids: ['pa1', 'pa2'], total: 37875, paletas: 25.25 }, autoProgramada: { total: 39000 } }),
        { marca: '', horasTurno: 0, produccion: {} }, { marca: '', horasTurno: 0, produccion: {} }, { marca: '', horasTurno: 0, produccion: {} }] })];
    loadRecordsOficiales = () => window.__lista; loadRecords = () => window.__lista;
    saveRecords = async l => { window.__guardados++; window.__lista = JSON.parse(JSON.stringify(l)); return true; };
    glacialAsistentePantalla.pintar();
    rdPrevia(['PET2']);
  }, [usuario, estado]);
  const asistente = { rol: 'Asistente de Producción', nombre: 'Asistente Prueba', username: 'asis', permisos: ['asistenteProduccion', 'ver_asistente', 'reporteGeneral', 'reabrirReporteProduccion', 'historial', 'nuevo', 'verLineasProduccion', 'todasLasLineas'] };

  await preparar(asistente, 'EN_REGISTRO');
  await P.waitForSelector('#rd-prev');
  let v = await P.evaluate(() => document.getElementById('rd-prev').innerText.replace(/\s+/g, ' '));
  ok(/37,875 und/.test(v) && /Corregir esta producción/.test(v), 'reporte EN REGISTRO: la asistente ve «✎ Corregir esta producción»');
  await P.click('.rd-corr');
  await P.waitForSelector('[data-rd-edit]');
  ok(/viene de Paletas/.test(await P.evaluate(() => document.querySelector('[data-rd-edit]').innerText)), 'avisa que la PT viene de Paletas y que quedará escrita a mano');
  // sin motivo: no guarda
  await P.fill('[data-rdc="efectiva"]', '38325');
  await P.click('[data-rd-edit] button.ap-btn:not(.ap-btn-o)');
  await P.waitForTimeout(300);
  ok(await P.evaluate(() => window.__guardados) === 0 && /motivo/i.test(await P.evaluate(() => document.getElementById('rd-prev').innerText)), 'sin motivo no se guarda y lo pide');
  ok(await P.inputValue('[data-rdc="efectiva"]') === '38325', 'lo escrito no se pierde al avisar');
  await P.fill('[data-rdc-motivo]', 'Faltó registrar 450 und en Paletas');
  if (process.env.GLX_CAP) { const c = await P.$('.rd-card'); if (c) await c.screenshot({ path: process.env.GLX_CAP }); }
  await P.click('[data-rd-edit] button.ap-btn:not(.ap-btn-o)');
  await P.waitForTimeout(500);
  const r = await P.evaluate(() => { const x = window.__lista[0], q = x.cuadros[0], a = x.auditoria[x.auditoria.length - 1] || {}; return { g: window.__guardados, n: window.__lista.length, ef: q.produccion.efectiva, top: x.produccion && x.produccion.efectiva, auto: !!q.autoPaletas, disp: q.autoPaletasDisponible, est: x.estadoRegistro, ver: x.versionReporte, a }; });
  ok(r.g === 1 && r.n === 1 && r.ef === 38325 && r.top === 38325 && r.est === 'EN_REGISTRO', 'se guarda 38,325 en el MISMO reporte, que sigue EN REGISTRO: ' + JSON.stringify({ g: r.g, n: r.n, ef: r.ef, top: r.top, est: r.est }));
  ok(!r.auto && r.disp === 37875, 'queda escrita a mano: Paletas ya no la pisa (el formulario ofrece «Usar» 37,875)');
  ok(r.a.accion === 'CORRECCION_ASISTENTE' && r.a.usuario === 'Asistente Prueba' && /450/.test(r.a.motivo) && r.a.cambios[0].antes === 37875 && r.a.cambios[0].despues === 38325 && r.ver === 5, 'auditoría: quién, motivo, antes 37,875 → después 38,325');
  v = await P.evaluate(() => document.getElementById('rd-prev').innerText.replace(/\s+/g, ' '));
  ok(/38,325 und/.test(v) && /Corrección guardada/.test(v), 'la vista (igual al Excel) ya muestra 38,325');
  // el Excel sale con el dato corregido
  const ex = await P.evaluate(() => { const R = glacialReporteDiarioAsistente.actual(); return R.m && R.m.total && R.m.total.efectiva; });
  ok(ex === 38325, 'el modelo del Excel trae 38,325');

  // finalizado: no se corrige aquí
  await P.evaluate(() => closeModal && closeModal());
  await preparar(asistente, 'FINALIZADO');
  await P.waitForSelector('#rd-prev');
  ok(!/Corregir esta producción/.test(await P.evaluate(() => document.getElementById('rd-prev').innerText)), 'reporte FINALIZADO: no aparece «Corregir» (se reabre desde el Historial)');
  // sin permiso: no aparece
  await P.evaluate(() => closeModal && closeModal());
  await preparar({ rol: 'Supervisor', nombre: 'Otro Supervisor', username: 'otro', permisos: ['asistenteProduccion', 'ver_asistente', 'reporteGeneral', 'historial', 'nuevo', 'verLineasProduccion', 'todasLasLineas'] }, 'EN_REGISTRO');
  await P.waitForSelector('#rd-prev');
  ok(!/Corregir esta producción/.test(await P.evaluate(() => document.getElementById('rd-prev').innerText)), 'sin el permiso de corregir reportes: no aparece');

  const errores = D.errores.filter(e => !/Guardado de "reportes" bloqueado/.test(e));
  ok(errores.length === 0, 'sin errores en la página' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
