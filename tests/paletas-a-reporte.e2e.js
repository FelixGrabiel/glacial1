/* «Pasar al reporte» (11/12/2026). Caso real PET2 10/12 DÍA: la Asistente corrigió en Paletas «ERROR DIGITACION» (37 paletas + saldo 576 =
   27,216 UND) pero el reporte ya estaba FINALIZADO con 27,780 y Excel, gráficos y Asistente seguían con lo viejo. Ahora Paletas y el
   Historial avisan «Reporte dice / Paletas da ahora» y, con el permiso «Reabrir reportes de producción», un clic lo pasa al reporte
   (sigue FINALIZADO, con auditoría). Uso: GLX_LIBS=/ruta node tests/paletas-a-reporte.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };

(async () => {
  const H = await iniciar(); const D = await H.abrir(1300, 1000); const P = D.page;
  const preparar = (usuario, tab) => P.evaluate(({ usuario, tab }) => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = usuario; state.showWelcome = false; window._recordsReady = true; state.workMode = 'trabajar';
    window.alert = t => { window.__alerta = String(t); }; window.confirm = () => true; window.__guardados = 0;
    const F = '2026-12-10', PRES = 'Pack_Regular_SC_1Lx12und/ln';
    const pal = (id, hora, tipo, paletas, und, extra) => Object.assign({ id, hora, fecha: F, linea: 'PET2', marca: 'Scala', turno: 'DÍA', presentacion: PRES, tipoPaleta: tipo,
      paletas, totalUnidades: und, unidadesPorPaleta: 720, unidadesIncompleta: tipo === 'COMPLETA' ? 0 : und, creadoEn: Date.parse(F + 'T' + hora + ':00-05:00'), usuario: 'Operador Prueba' }, extra || {});
    window.__paletas = [pal('p1', '10:58', 'COMPLETA', 3, 2160), pal('p2', '10:59', 'INCOMPLETA', 0, 540), pal('p3', '14:51', 'COMPLETA', 22, 15840),
      pal('p4', '14:51', 'INCOMPLETA', 0, 576, { observaciones: 'ERROR DIGITACION' }), pal('p5', '18:52', 'COMPLETA', 37, 26640, { observaciones: 'ERROR DIGITACION' })];
    loadPaletas = () => window.__paletas;
    if (!window.__ef0) {
      const I = window.__autollenadoInternos; const prev = draft;
      const q = Object.assign(blankCuadro('PET2', 1, 'DÍA'), { marca: 'Scala', presentacion: PRES, horaInicio: '07:00', horaFin: '19:00' });
      draft = { linea: 'PET2', fecha: F, turno: 'DÍA', id: 'x' }; window.__ef0 = I.paletasDe(q); draft = prev;
    }
    const q1 = Object.assign(blankCuadro('PET2', 1, 'DÍA'), { marca: 'Scala', presentacion: PRES, horaInicio: '07:00', horaFin: '19:00', lote: 'LOTE-FIJO', estadoCuadro: 'FINALIZADO',
      produccion: { programada: 51750, efectiva: 27780, sopladas: 27843, calidad: 4, paletas: 38.58 }, autoPaletas: { ids: ['p1', 'p2', 'p3', 'p4', 'p5'], total: 27780, paletas: 38.58 } });
    const fin = Object.assign(blankRecord('PET2'), { id: 'r_fin', linea: 'PET2', fecha: F, turno: 'DÍA', grupoTurno: 'DIA_INTERMEDIO', estadoRegistro: 'FINALIZADO', registradoPor: 'Supervisor Prueba',
      versionReporte: 2, actualizadoEn: 1, autollenadoV1: true, cuadros: [q1, blankCuadro('PET2', 2, 'DÍA'), blankCuadro('PET2', 3, 'DÍA'), blankCuadro('PET2', 4, 'DÍA')] });
    fin.produccion = JSON.parse(JSON.stringify(q1.produccion)); fin.marca = 'Scala'; fin.presentacion = PRES;
    window.__lista = [fin];
    loadRecords = () => window.__lista;
    if (typeof loadRecordsOficiales === 'function') loadRecordsOficiales = () => window.__lista;
    saveRecords = async l => { window.__guardados++; window.__lista = l; return true; };
    state.currentLine = 'PET2'; state.currentTab = tab; draft = null;
    if (tab === 'paletas') { draftPaleta = blankPaleta('PET2'); draftPaleta.fecha = F; draftPaleta.turno = 'DÍA'; }
    renderMain();
  }, { usuario, tab });

  const asistente = { rol: 'Asistente de Producción', nombre: 'Asistente Prueba', username: 'asis', permisos: ['nuevo', 'historial', 'paletas', 'verLineasProduccion', 'todasLasLineas', 'reabrirReporteProduccion', 'asistenteProduccion'] };
  await preparar(asistente, 'paletas');
  await P.waitForTimeout(400);
  const ef0 = await P.evaluate(() => window.__ef0);
  ok(ef0 && ef0.total === 27216, 'Paletas da 27,216 UND para Scala (37 completas + saldo 576) → ' + JSON.stringify(ef0 && { total: ef0.total, paletas: ef0.paletas }));
  const av = await P.evaluate(() => { const e = document.querySelector('[data-par-aviso="r_fin"]'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
  ok(/ya está finalizado/.test(av) && /Reporte dice 27,780/i.test(av) && /Paletas da ahora 27,216/i.test(av) && /Pasar al reporte/.test(av), 'Paletas: aviso «Reporte dice 27,780 / Paletas da ahora 27,216» con «Pasar al reporte» → ' + av.slice(0, 200));
  if (process.env.GLX_CAPTURAS) { const e = await P.$('[data-par-aviso="r_fin"]'); if (e) await e.screenshot({ path: process.env.GLX_CAPTURAS + '/paletas-a-reporte-aviso.png' }); }

  // Historial: chip y botón.
  await P.evaluate(() => { state.currentTab = 'historial'; renderMain(); });
  await P.waitForTimeout(400);
  const hi = await P.evaluate(() => { const c = document.querySelector('.par-chip'); const b = document.querySelector('.par-btn-hist'); return { chip: c ? c.textContent : '', btn: !!b }; });
  ok(/Paletas: 27,216/.test(hi.chip) && hi.btn, 'Historial: «⚠️ Paletas: 27,216» y «Pasar al reporte» junto a la producción → ' + JSON.stringify(hi));
  if (process.env.GLX_CAPTURAS) { const fila = await P.$('tr:has(.par-chip)'); if (fila) await fila.screenshot({ path: process.env.GLX_CAPTURAS + '/paletas-a-reporte-historial.png' }); }

  // Un clic: pasa al reporte, sigue FINALIZADO, lote igual, insumos recalculados y auditoría.
  await P.evaluate(() => document.querySelector('.par-btn-hist').click());
  await P.waitForFunction(() => window.__guardados > 0, null, { timeout: 4000 });
  const r = await P.evaluate(() => { const x = window.__lista[0], q = x.cuadros[0]; return { est: x.estadoRegistro, ef: q.produccion.efectiva, pal: q.produccion.paletas, auto: q.autoPaletas.total, top: x.produccion.efectiva,
    lote: q.lote, ins: q.insumos, aud: (x.auditoria || []).slice(-1)[0], audQ: (q.auditoriaCuadro || []).slice(-1)[0], ver: x.versionReporte, por: x.actualizadoPor }; });
  ok(r.est === 'FINALIZADO' && r.ef === 27216 && r.auto === 27216 && r.top === 27216 && r.pal === ef0.paletas, 'el reporte queda con 27,216 UND (producción 1 y resumen), sigue FINALIZADO → ' + JSON.stringify({ est: r.est, ef: r.ef, pal: r.pal, top: r.top }));
  ok(r.lote === 'LOTE-FIJO' && r.ver === 3 && r.por === 'Asistente Prueba', 'el lote no cambia; versión +1 y queda con el nombre de quien lo pasó');
  ok(r.aud && r.aud.accion === 'PALETAS_A_REPORTE' && /27,780 → 27,216/.test(r.aud.motivo) && r.audQ && r.audQ.antes.efectiva === 27780 && r.audQ.despues.efectiva === 27216, 'auditoría del reporte y de la producción: antes → después');
  ok(r.ins && typeof r.ins.planchasCarton === 'number', 'los insumos se recalculan con la producción nueva → ' + JSON.stringify(r.ins));
  const hi2 = await P.evaluate(() => document.querySelectorAll('.par-chip').length);
  ok(hi2 === 0, 'después de pasarlo, el aviso desaparece');

  // Sin el permiso: ve el aviso pero no el botón.
  await P.evaluate(() => { window.__ef0 = window.__ef0; });
  await preparar({ rol: 'Supervisor', nombre: 'Supervisor Prueba', username: 'sup', permisos: ['nuevo', 'historial', 'paletas', 'verLineasProduccion', 'todasLasLineas'] }, 'paletas');
  await P.waitForTimeout(400);
  const sp = await P.evaluate(() => { const e = document.querySelector('[data-par-aviso="r_fin"]'); return { txt: e ? e.innerText.replace(/\s+/g, ' ') : '', btn: !!(e && e.querySelector('[data-par-pasar]')) }; });
  ok(/Avísale a la Asistente de Producción/.test(sp.txt) && !sp.btn, 'supervisor sin el permiso: ve el aviso y «Avísale a la Asistente», sin botón');

  // Reporte que coincide con Paletas: sin aviso.
  await P.evaluate(() => { const q = window.__lista[0].cuadros[0]; q.produccion.efectiva = 27216; q.autoPaletas.total = 27216; renderMain(); });
  await P.waitForTimeout(300);
  ok(await P.evaluate(() => !document.querySelector('[data-par-aviso]')), 'si el reporte ya coincide con Paletas, no hay aviso');

  const errores = D.errores.filter(e => !/Guardado de "reportes" bloqueado|Error guardando avance/.test(e));
  ok(errores.length === 0, 'sin errores en la página' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
