/* Feriados (09/12/2026) en navegador real: aviso y botón en el Tareo del 08/12, «Horas en feriado» aparte en el Resumen y la sección
   «Feriados» del Panel de Administración (agregar un día no laborable con motivo → adminConfig/feriados). Nombres ficticios.
   Uso: TZ=America/Lima GLX_LIBS=/ruta node tests/feriados.e2e.js [carpeta-capturas] */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
const CAP = process.argv[2] || process.env.GLX_CAPTURAS || '';
(async () => {
  const H = await iniciar();
  const D = await H.abrir(1400, 950), P = D.page;
  // Reloj fijo en el 08/12/2026 10:00 (Lima): el tareo del 08/12 se bloquea el 10/12 a las 7 p. m.; sin esto la prueba falla
  // según el día en que se corra (el bloqueo deja las horas en solo consulta).
  await P.clock.setFixedTime(new Date('2026-12-08T10:00:00-05:00'));
  await P.evaluate(() => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = { rol: 'Administrador', nombre: 'Prueba', username: 'admin', permisos: 'todos' }; state.showWelcome = false;
    const Pp = (id, nombre, extra) => Object.assign({ id, trabajadorId: id, nombre, dni: '4000000' + id.slice(-1), cargo: 'Operario', linea: 'PET1', asistencia: 'Asistió', horaIngreso: '07:00', salidaRefrigerio: '12:00', retornoRefrigerio: '13:00', horaSalida: '17:00' }, extra || {});
    _tareosCache = [
      { id: 'tp7', fecha: '2026-12-07', turno: 'Día', area: 'Producción', estado: 'Cerrado', jornadaNormal: 8, creadoPor: 'admin', personalPorDia: [], personal: [Pp('t1', 'PÉREZ SOTO, ANA'), Pp('t2', 'RAMOS VELA, LUIS')] },
      { id: 'tp8', fecha: '2026-12-08', turno: 'Día', area: 'Producción', estado: 'Abierto', jornadaNormal: 8, creadoPor: 'admin', personalPorDia: [],
        personal: [Pp('t1', 'PÉREZ SOTO, ANA', { asistencia: 'Feriado trabajado', horaSalida: '19:00' }), Pp('t2', 'RAMOS VELA, LUIS', { asistencia: '', horaIngreso: '', salidaRefrigerio: '', retornoRefrigerio: '', horaSalida: '' }), Pp('t3', 'QUISPE MORI, ROSA', { asistencia: 'Descanso', horaIngreso: '', salidaRefrigerio: '', retornoRefrigerio: '', horaSalida: '' })] }];
    tareoActualId = 'tp8';
    renderTareoFormulario(_tareosCache[1]);
  });
  await P.waitForTimeout(400);
  const f = await P.evaluate(() => ({
    aviso: (document.querySelector('.tareo-aviso-feriado') || {}).innerText || '',
    botones: [...document.querySelectorAll('.tar2-quick button')].map(b => b.innerText.trim()),
    horasHabilitadas: !document.querySelector('tr[data-tareo-persona="0"] input[type="time"]').disabled
  }));
  ok(/Feriado nacional: Inmaculada Concepción/.test(f.aviso), 'Tareo 08/12: aviso «🎌 Feriado nacional: Inmaculada Concepción»');
  ok(f.botones.includes('✔ ASISTIÓ (FERIADO)'), 'el botón dice «✔ ASISTIÓ (FERIADO)»');
  ok(f.horasHabilitadas, '«Feriado trabajado» deja registrar horas');
  if (CAP) await P.screenshot({ path: CAP + '/feriados-tareo.png', clip: { x: 0, y: 0, width: 1400, height: 700 } });

  // Resumen del mes: horas extras del feriado incluidas y «Horas en feriado» como dato
  await P.evaluate(() => renderResumenMensualTareoUI());
  await P.waitForTimeout(600);
  const r = await P.evaluate(() => ({ ind: (document.querySelector('.he-ind') || {}).innerText || '', tarjeta: (document.querySelector('#tareo-he-tarjeta') || {}).innerText || '', feriado: [...document.querySelectorAll('.tareo-kpi')].map(k => k.innerText.replace(/\s+/g, ' ')).find(t => /FERIADO TRABAJADO/i.test(t)) || '' }));
  ok(/Horas en feriado\s*11 h/.test(r.ind), 'Resumen: «🎌 Horas en feriado 11 h» → ' + r.ind.replace(/\s+/g, ' ').slice(0, 140));
  ok(/Horas extras a favor\s*5 h/.test(r.ind), 'las horas extras incluyen el feriado (2 h normales + 3 h feriado = 5 h)');
  ok(/en feriado: 11 h/.test(r.tarjeta), 'la tarjeta HORAS EXTRAS muestra «Trabajadas en feriado: 11 h»');
  ok(/FERIADO TRABAJADO\s*1/i.test(r.feriado), 'la tarjeta «Feriado trabajado» cuenta 1 → ' + r.feriado);
  if (CAP) { await P.evaluate(() => document.querySelector('.he-ind').scrollIntoView({ block: 'center' })); await P.screenshot({ path: CAP + '/feriados-resumen.png' }); }

  // Panel de Administración › Feriados
  await P.evaluate(() => {
    window.__escritos = [];
    const orig = db.collection.bind(db);
    const docs = {};
    db.collection = n => n === 'adminConfig' || n === 'adminAuditoria' ? ({
      doc: id => ({ __id: id, onSnapshot(cb) { cb({ exists: !!docs[id], data: () => docs[id] }); return () => {}; }, set: async d => { window.__escritos.push({ n, id, d }); } }),
      add: async d => { window.__escritos.push({ n, d }); return {}; }, orderBy() { return this; }, limit() { return this; }, onSnapshot(cb) { cb({ docs: [] }); return () => {}; }
    }) : orig(n);
    db.runTransaction = async fn => { const tx = { get: async ref => ({ exists: !!docs[ref.__id], data: () => docs[ref.__id] }), set: (ref, d) => { window.__escritos.push({ n: 'adminConfig', id: ref.__id, d }); docs[ref.__id] = d; } }; return fn(tx); };
    window.__docsCfg = docs;
    goAdminPanel();
  });
  await P.waitForSelector('.adm');
  await P.evaluate(() => admIr('feriados'));
  await P.waitForTimeout(300);
  let t = await P.evaluate(() => document.querySelector('.adm').innerText);
  ok(/Feriados 2026 · 16 nacionales/.test(t) && /Batalla de Ayacucho/.test(t) && /Jueves Santo/.test(t), 'Panel › Feriados: 16 nacionales de 2026 con Semana Santa');
  await P.evaluate(() => { admFerNuevo('fecha', '2026-12-24'); admFerNuevo('nombre', 'Día no laborable (prueba)'); admFerPedir('agregar'); });
  await P.waitForSelector('.adm-mod');
  await P.fill('.adm-mod textarea', 'Decreto de día no laborable');
  if (CAP) await P.screenshot({ path: CAP + '/feriados-panel.png' });
  await P.evaluate(() => admFerGuardar()); await P.waitForTimeout(400);
  const w = await P.evaluate(() => ({ esc: window.__escritos.filter(x => x.n === 'adminConfig'), doc: window.__docsCfg.feriados }));
  ok(w.esc.length === 1 && w.esc[0].id === 'feriados' && w.doc && w.doc.dias.length === 1 && w.doc.dias[0].fecha === '2026-12-24' && Array.isArray(w.doc.quitados) && w.doc.version === 1 && /Decreto/.test(w.doc.motivo), 'guarda adminConfig/feriados con el día, versión 1 y motivo');
  ok(await P.evaluate(() => { glacialAdminConfig.detener(); glacialAdminConfig.escuchar(); return !!glacialFeriados.de('2026-12-24'); }), 'el día agregado ya es feriado para el Tareo');
  ok(D.errores.length === 0, 'sin errores de página' + (D.errores.length ? ': ' + D.errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? '\n' + fallas + ' falla(s)' : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
