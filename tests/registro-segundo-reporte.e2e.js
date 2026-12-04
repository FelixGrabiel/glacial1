/* Segundo reporte del mismo turno (35 + 35c, 01/12/2026): lo ya FINALIZADO en otro reporte de la misma línea, fecha y turno no se vuelve a
   cargar (paletas, programada, paradas de Avance, marca). Caso real PET2 30/11: Scala_Gas 25,740 se repetía en las producciones 1, 3 y 4.
   Uso: GLX_LIBS=/ruta node tests/registro-segundo-reporte.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };

(async () => {
  const H = await iniciar(); const D = await H.abrir(1300, 1000); const P = D.page;
  await P.evaluate(() => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false; window._recordsReady = true;
    window.alert = () => {}; window.confirm = () => true; window.saveRecords = async () => true;
    const hoy = obtenerFechaHoy(), ms = (h, m) => new Date(hoy + 'T' + String(h).padStart(2, '0') + ':' + String(m || 0).padStart(2, '0') + ':00').getTime();
    const M = MARCAS_POR_LINEA.PET2, PR = PRESENTACIONES_POR_LINEA.PET2;
    const A = { marca: M.find(m => /^Scala_Gas$/i.test(m)) || M[1], presentacion: PR[1] || PR[0] }, B = { marca: M.find(m => /^Scala$/i.test(m)) || M[2], presentacion: PR[2] || PR[0] };
    window.__AB = { A, B, hoy };
    const prog = (x, estado, ini, fin, pos, cant) => Object.assign({ id: 'p' + pos, linea: 'PET2', fecha: hoy, turno: 'DÍA', cantidadProgramada: cant, posicion: pos, estadoOperacion: { estado, inicio: ini, finalizadaEn: fin } }, x);
    const progs = [prog(A, 'FINALIZADA', ms(7, 20), ms(12, 15), 1, 15000), prog(B, 'EN_PRODUCCION', ms(12, 15), 0, 2, 20000)];
    loadProgramaciones = () => progs;
    const pal = (id, x, und) => Object.assign({ id, linea: 'PET2', fecha: hoy, turno: 'DÍA', totalUnidades: und }, x);
    const paletas = [pal('pa1', A, 9000), pal('pa2', A, 25740), pal('pb1', B, 12300)];
    loadPaletas = () => paletas;
    const mismo = (x, m, p) => x.marca === m && x.presentacion === p;
    resumenProgramacionCombinacionTurnos = (l, f, t, m, p) => mismo(A, m, p) ? { cantidadProgramada: 15000, unidadesProducidas: 25740, paletasEquivalentes: 19.07 } : mismo(B, m, p) ? { cantidadProgramada: 20000, unidadesProducidas: 12300, paletasEquivalentes: 17.08 } : { cantidadProgramada: 0, unidadesProducidas: 0, paletasEquivalentes: 0 };
    const parada = (id, x, min, tipo, desc, hora) => Object.assign({ id, linea: 'PET2', fecha: hoy, turno: 'DÍA', minutos: min, tipo, descripcion: desc, horaInicio: hora }, x);
    paradasOperativasActuales = () => [parada('a1', A, 10, 'NO_PROGRAMADA', 'Calibración', '09:00'), parada('a2', A, 10, 'PROGRAMADA', 'Bobinas', '10:00'), parada('b1', B, 17, 'PROGRAMADA', 'Cambio de cliente', '13:00')];
    // reporte de la mañana, FINALIZADO, con A
    const qA = Object.assign(blankCuadro('PET2', 1, 'DÍA'), A, { horaInicio: '07:20', horaFin: '12:15', estadoCuadro: 'ABIERTO', produccion: { programada: 15000, efectiva: 25740, sopladas: 26147, calidad: 6, paletas: 19.07 },
      autoPaletas: { ids: ['pa1', 'pa2'], total: 25740, paletas: 19.07 },
      paradasProgramadas: [{ id: 'auto:a2', auto: true, origen: 'AVANCE', origenId: 'a2', tiempoMin: 10, tipo: 'PROGRAMADA', descripcion: 'Bobinas' }],
      paradasNoProgramadas: [{ id: 'auto:a1', auto: true, origen: 'AVANCE', origenId: 'a1', tiempoMin: 10, tipo: 'NO_PROGRAMADA', descripcion: 'Calibración' }] });
    window.__fin = { id: 'r_manana', linea: 'PET2', fecha: hoy, turno: 'DÍA', grupoTurno: 'DIA_INTERMEDIO', estadoRegistro: 'FINALIZADO', autollenadoV1: true, cuadros: [qA, blankCuadro('PET2', 2, 'DÍA'), blankCuadro('PET2', 3, 'DÍA'), blankCuadro('PET2', 4, 'DÍA')] };
    loadRecords = () => [window.__fin];
    if (typeof loadRecordsOficiales === 'function') loadRecordsOficiales = () => [window.__fin];
    state.currentLine = 'PET2'; state.currentTab = 'nuevo'; state.viewingRecordId = null;
    draft = null; renderMain();
  });
  await P.waitForTimeout(300);
  // el turno se elige por la hora del equipo: se fija DÍA (el del caso real)
  await P.evaluate(() => { draft.turno = 'DÍA'; draft.grupoTurno = 'DIA_INTERMEDIO'; renderFormTab(); if (typeof autollenarRegistro === 'function') autollenarRegistro(); renderFormTab(); });
  const AB = await P.evaluate(() => window.__AB);
  const r1 = await P.evaluate(() => ({ c: draft.cuadros.map(q => ({ m: q.marcaPorDefecto ? '' : q.marca, ef: q.produccion.efectiva, pr: q.produccion.programada, par: [...q.paradasProgramadas, ...q.paradasNoProgramadas].filter(x => x.auto).map(x => x.origenId) })) }));
  ok(r1.c.filter(q => q.m === AB.A.marca).length === 0, 'reporte nuevo del mismo turno: la marca ya finalizada (' + AB.A.marca + ') NO se agrega sola (la de «por defecto» de una pestaña vacía no cuenta): ' + JSON.stringify(r1.c.map(q => q.m)));
  const qb = r1.c.find(q => q.m === AB.B.marca);
  ok(qb && qb.ef === 12300 && qb.pr === 20000, 'la marca nueva (' + AB.B.marca + ') sí se llena con su producción y programada: ' + JSON.stringify(qb));
  ok(qb && qb.par.join() === 'b1' && !r1.c.some(q => q.par.includes('a1') || q.par.includes('a2')), 'paradas: solo las de la marca nueva; las ya finalizadas (Calibración, Bobinas) no se repiten');

  /* caso real ya guardado: producción 1 sin marca con los datos automáticos y la marca repetida en la 3 y la 4 */
  const r2 = await P.evaluate(() => {
    const { A, B } = window.__AB, cs = normalizarCuadros(draft);
    // como en PROD: Scala en la producción 2
    if (cs[0].marca === B.marca) { Object.assign(cs[1], JSON.parse(JSON.stringify(cs[0])), { numero: 2 }); }
    const rep = { produccion: { programada: 15000, efectiva: 25740, sopladas: 0, calidad: 0, paletas: 19.07 }, autoPaletas: { ids: ['pa1', 'pa2'], total: 25740, paletas: 19.07 }, autoProgramada: { total: 15000 },
      horaInicio: '07:20', horaFin: '19:56', autoHoras: { inicio: '07:20', fin: '19:56' } };
    Object.assign(cs[0], rep, { marca: '', presentacion: '', paradasNoProgramadas: [{ id: 'auto:a1', auto: true, origen: 'AVANCE', origenId: 'a1', tiempoMin: 10, tipo: 'NO_PROGRAMADA', descripcion: 'Calibración' }], autoParadasSig: 'x' });
    Object.assign(cs[2], rep, { marca: '', presentacion: A.presentacion, autoMarca: true });
    Object.assign(cs[3], rep, { marca: A.marca, presentacion: A.presentacion, autoMarca: true });
    renderFormTab(); autollenarRegistro(); renderFormTab();
    const f = validarReporteParaFinalizar();
    return { c: draft.cuadros.map(q => ({ m: q.marca, p: q.presentacion, ef: q.produccion.efectiva, hi: q.horaInicio, auto: [...q.paradasProgramadas, ...q.paradasNoProgramadas].filter(x => x.auto).length })), f };
  });
  ok(r2.c[0].ef === 0 && !r2.c[0].hi && r2.c[0].auto === 0, 'producción 1 sin marca: se quitan las 25,740 UND, las horas y las paradas que puso el llenado: ' + JSON.stringify(r2.c[0]));
  ok(!r2.c[2].p && r2.c[2].ef === 0, 'producción 3 (marca borrada): se quita la presentación y la producción automáticas');
  ok(r2.c[3].m !== AB.A.marca, 'producción 4: la marca ya finalizada puesta sola se quita (nadie escribió nada en ella)');
  ok(!r2.f.some(t => /^Producción (1|3|4):/.test(t)), '«Falta para finalizar» ya no pide datos de las producciones 1, 3 y 4: ' + r2.f.filter(t => /^Producción/.test(t)).join(' | '));
  const qb2 = r2.c.find(q => q.m === AB.B.marca);
  ok(qb2 && qb2.ef === 12300, 'la producción de ' + AB.B.marca + ' sigue intacta (12,300)');

  /* si se escribió algo a mano en la marca repetida, no se quita */
  const r3 = await P.evaluate(() => {
    const { A } = window.__AB, cs = normalizarCuadros(draft);
    Object.assign(cs[3], { marca: A.marca, presentacion: A.presentacion, autoMarca: true, produccion: Object.assign({}, cs[3].produccion, { sopladas: 500 }) });
    renderFormTab(); autollenarRegistro(); renderFormTab();
    return draft.cuadros[3].marca;
  });
  ok(r3 === AB.A.marca, 'si en esa producción ya se escribió algo a mano (botellas sopladas), la marca se respeta');
  /* 04/12/2026 (PET2 03/12): la marca ya finalizada en el otro reporte, escrita a mano con horario cruzado, NO se deja finalizar */
  const r4 = await P.evaluate(async () => {
    const cs = normalizarCuadros(draft); Object.assign(cs[3], { horaInicio: '07:20', horaFin: '16:30' });
    const f = validarReporteParaFinalizar(); let msg = ''; window.alert = t => { msg = String(t); };
    await finalizarCuadroProduccion(3);
    return { f: f.filter(t => /Producción 4:.*ya está en otro reporte finalizado/.test(t)), msg, est: draft.cuadros[3].estadoCuadro || '' };
  });
  ok(r4.f.length === 1, '«Falta para finalizar» avisa que la marca ya está en otro reporte finalizado del turno: ' + r4.f.join(' | '));
  ok(/No se puede finalizar Producción 4/.test(r4.msg) && r4.est !== 'FINALIZADO', 'finalizar esa producción se bloquea con el aviso (no queda finalizada): ' + r4.msg.slice(0, 160));
  const r5 = await P.evaluate(() => { const cs = normalizarCuadros(draft); Object.assign(cs[3], { horaInicio: '16:30', horaFin: '18:30' }); return validarReporteParaFinalizar().filter(t => /ya está en otro reporte/.test(t)).length; });
  ok(r5 === 0, 'la misma marca en un tramo POSTERIOR (16:30–18:30) sí se permite');
  const errores = D.errores.filter(e => !/Guardado de "reportes" bloqueado|Error guardando avance/.test(e));
  ok(errores.length === 0, 'sin errores en la página' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
