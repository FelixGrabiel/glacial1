/* «Pasar al reporte» con una PRODUCCIÓN finalizada en un reporte que sigue EN REGISTRO (16/12/2026). Caso real PET1 15/12 noche:
   la Asistente agregó 2 paletas de Fontlife después de finalizar la Producción 3; el reporte quedó en 8,424 y Paletas daba 9,906
   (30 completas + saldo 186), sin opción para pasarlo. Nombres ficticios.
   Uso: GLX_LIBS=/ruta node tests/paletas-a-reporte-produccion.e2e.js   (GLX_CAPTURAS=/carpeta para imágenes) */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
const CAP = process.env.GLX_CAPTURAS;

(async () => {
  const H = await iniciar(); const D = await H.abrir(1300, 1000); const P = D.page;
  const preparar = (usuario, tab) => P.evaluate(({ usuario, tab }) => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = usuario; state.showWelcome = false; window._recordsReady = true; state.workMode = 'trabajar';
    window.alert = t => { window.__alerta = String(t); }; window.confirm = () => true; window.__guardados = 0;
    const F = '2026-12-15', PRES = 'Pack_Regular_2.5Lx6und';
    const pal = (id, hora, tipo, paletas, und, marca) => ({ id, hora, fecha: F, linea: 'PET1', marca: marca || 'Fontlife', turno: 'NOCHE', presentacion: PRES, tipoPaleta: tipo,
      paletas, totalUnidades: und, unidadesPorPaleta: 324, unidadesIncompleta: tipo === 'COMPLETA' ? 0 : und, creadoEn: Date.parse('2026-12-16T' + hora + ':00-05:00'), usuario: 'Operador Prueba' });
    window.__paletas = [pal('c1', '23:30', 'COMPLETA', 10, 3240, 'Cuisine'), pal('f1', '05:40', 'COMPLETA', 26, 8424), pal('f2', '06:12', 'COMPLETA', 30, 9720), pal('f3', '06:40', 'INCOMPLETA', 1, 186)];
    loadPaletas = () => window.__paletas;
    const q1 = Object.assign(blankCuadro('PET1', 1, 'NOCHE'), { marca: 'Cuisine', presentacion: PRES, horaInicio: '21:00', horaFin: '00:23', estadoCuadro: 'FINALIZADO', finalizadoPor: 'Supervisor Prueba',
      produccion: { programada: 0, efectiva: 3240, sopladas: 3240, calidad: 0, paletas: 10 }, autoPaletas: { ids: ['c1'], total: 3240, paletas: 10 } });
    const q2 = Object.assign(blankCuadro('PET1', 2, 'NOCHE'), { marca: 'Fontlife', presentacion: PRES, horaInicio: '00:23', horaFin: '07:00', lote: 'LOTE-FIJO', estadoCuadro: 'FINALIZADO', finalizadoPor: 'Supervisor Prueba',
      produccion: { programada: 0, efectiva: 8424, sopladas: 8424, calidad: 0, paletas: 26 }, autoPaletas: { ids: ['f1'], total: 8424, paletas: 26 } });
    const rep = Object.assign(blankRecord('PET1'), { id: 'r_abierto', linea: 'PET1', fecha: F, turno: 'NOCHE', grupoTurno: grupoTurnoReporte('NOCHE'), estadoRegistro: 'EN_REGISTRO',
      registradoPor: 'Supervisor Prueba', versionReporte: 5, actualizadoEn: 1, autollenadoV1: true, cuadros: [q1, q2, blankCuadro('PET1', 3, 'NOCHE'), blankCuadro('PET1', 4, 'NOCHE')] });
    rep.produccion = JSON.parse(JSON.stringify(q1.produccion)); rep.marca = 'Cuisine'; rep.presentacion = PRES;
    window.__lista = [rep];
    loadRecords = () => window.__lista;
    if (typeof loadRecordsOficiales === 'function') loadRecordsOficiales = () => window.__lista;
    saveRecords = async l => { window.__guardados++; window.__lista = l; return true; };
    state.currentLine = 'PET1'; state.currentTab = tab;
    draft = null;
    if (tab === 'paletas') { draftPaleta = blankPaleta('PET1'); draftPaleta.fecha = F; draftPaleta.turno = 'NOCHE'; }
    if (tab === 'nuevo') { draft = JSON.parse(JSON.stringify(rep)); fijarBaseReporte(rep); }
    renderMain();
  }, { usuario, tab });

  const asistente = { rol: 'Asistente de Producción', nombre: 'Asistente Prueba', username: 'asis', permisos: ['nuevo', 'historial', 'paletas', 'verLineasProduccion', 'todasLasLineas', 'reabrirReporteProduccion', 'asistenteProduccion'] };

  // 1) Paletas: aviso con «Producción 2 · Fontlife», 8,424 → 9,906.
  await preparar(asistente, 'paletas');
  await P.waitForTimeout(400);
  const d = await P.evaluate(() => glacialPaletasAReporte.diferencias(window.__lista[0]).map(x => ({ i: x.i, antes: x.antes, ahora: x.ahora })));
  ok(d.length === 1 && d[0].i === 1 && d[0].antes === 8424 && d[0].ahora === 9906, 'reporte EN REGISTRO: solo la producción finalizada que no coincide (Fontlife 8,424 → 9,906) → ' + JSON.stringify(d));
  const av = await P.evaluate(() => { const e = document.querySelector('[data-par-aviso="r_abierto"]'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
  ok(/La producción ya está finalizada/.test(av) && /en registro/i.test(av) && /Producción 2 · Fontlife/.test(av) && /Reporte dice 8,424/i.test(av) && /Paletas da ahora 9,906/i.test(av) && /Pasar al reporte/.test(av),
    'Paletas: aviso «La producción ya está finalizada…» con «Reporte dice 8,424 / Paletas da ahora 9,906» → ' + av.slice(0, 220));
  if (CAP) { const e = await P.$('[data-par-aviso="r_abierto"]'); if (e) await e.screenshot({ path: CAP + '/paletas-a-reporte-produccion-paletas.png' }); }

  // 2) Formulario: aviso debajo de la producción finalizada, con el botón habilitado.
  await preparar(asistente, 'nuevo');
  await P.waitForTimeout(500);
  await P.evaluate(() => { if (typeof seleccionarCuadroRegistro === 'function') seleccionarCuadroRegistro(1); const c = document.getElementById('reg-cuadro-1'); if (c) c.style.display = ''; });
  const fo = await P.evaluate(() => { const c = document.getElementById('reg-cuadro-1'); const e = c && c.querySelector('[data-par-aviso]'); const b = e && e.querySelector('[data-par-pasar]');
    return { txt: e ? e.innerText.replace(/\s+/g, ' ') : '', btn: !!b, habil: !!(b && !b.disabled), otro: !!document.querySelector('#reg-cuadro-0 [data-par-aviso]') }; });
  ok(/Paletas cambió después de finalizar esta producción/.test(fo.txt) && fo.btn && fo.habil && !fo.otro, 'formulario: aviso debajo de la Producción 2 (no en la 1, que coincide), botón habilitado → ' + JSON.stringify({ btn: fo.btn, habil: fo.habil, otro: fo.otro }));
  if (CAP) { const e = await P.$('#reg-cuadro-1 [data-par-aviso]'); if (e) await e.screenshot({ path: CAP + '/paletas-a-reporte-produccion-form.png' }); }

  // 3) Un clic: pasa, la producción sigue FINALIZADA, el reporte sigue EN REGISTRO, el formulario abierto toma el número.
  await P.evaluate(() => document.querySelector('#reg-cuadro-1 [data-par-pasar]').click());
  await P.waitForFunction(() => window.__guardados > 0, null, { timeout: 4000 });
  await P.waitForTimeout(300);
  const r = await P.evaluate(() => { const x = window.__lista[0], q = x.cuadros[1], q0 = x.cuadros[0];
    return { est: x.estadoRegistro, ef: q.produccion.efectiva, pal: q.produccion.paletas, estQ: q.estadoCuadro, lote: q.lote, ef0: q0.produccion.efectiva, aud: (x.auditoria || []).slice(-1)[0],
      ver: x.versionReporte, dEf: draft && draft.cuadros[1].produccion.efectiva, aviso: !!document.querySelector('[data-par-aviso]') }; });
  ok(r.est === 'EN_REGISTRO' && r.ef === 9906 && r.estQ === 'FINALIZADO' && r.lote === 'LOTE-FIJO' && r.ef0 === 3240,
    'queda con 9,906 UND; la producción sigue FINALIZADA, el reporte EN REGISTRO, el lote y la otra producción sin cambios → ' + JSON.stringify({ est: r.est, ef: r.ef, pal: r.pal, estQ: r.estQ }));
  ok(r.aud && r.aud.accion === 'PALETAS_A_REPORTE' && /8,424 → 9,906/.test(r.aud.motivo) && r.ver === 6, 'auditoría «8,424 → 9,906» y versión +1');
  ok(r.dEf === 9906 && !r.aviso, 'el formulario abierto muestra 9,906 y el aviso desaparece');

  // 4) Una producción ABIERTA no da aviso (la actualiza el autollenado).
  await preparar(asistente, 'paletas');
  await P.evaluate(() => { const q = window.__lista[0].cuadros[1]; q.estadoCuadro = 'EN_REGISTRO'; renderMain(); });
  await P.waitForTimeout(300);
  ok(await P.evaluate(() => !document.querySelector('[data-par-aviso]') && glacialPaletasAReporte.diferencias(window.__lista[0]).length === 0), 'producción abierta: sin aviso');

  const errores = D.errores.filter(e => !/Guardado de "reportes" bloqueado|Error guardando avance/.test(e));
  ok(errores.length === 0, 'sin errores en la página' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
