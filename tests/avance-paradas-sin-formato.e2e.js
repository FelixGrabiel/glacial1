/* Avance y cierre con DOS formatos en el turno (caso PET2 14/12/2026 · DÍA: 1 L Regular + 625 ml Con gas). Las paradas cargadas en Avance
   sin hora y sin marca salían todas en el primer formato (1 L) aunque fueran del 625. Ahora:
   · cada parada va al formato de su marca; sin marca pero con hora, al formato que corría a esa hora;
   · sin marca ni hora quedan APARTE («⚠ PARADAS SIN FORMATO») y no se suman a ningún formato;
   · en «Agregar paradas» no se puede guardar una parada sin marca cuando la línea tuvo más de un formato.
   Uso: GLX_LIBS=/ruta node tests/avance-paradas-sin-formato.e2e.js  (GLX_CAPTURAS=/dir guarda la imagen) */
'use strict';
const fs = require('fs'), path = require('path');
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar(); const D = await H.abrir(1280, 900); const P = D.page;
  const r = await P.evaluate(() => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false; window._recordsReady = true;
    const m = document.getElementById('sup-modal'); if (m) m.remove();
    const F = '2026-12-14', T = 'DÍA', L1 = 'Pack_Regular_SC_1Lx12und/ln', L6 = 'Pack_Regular_625mlx15und/ln';
    const par = (id, tipo, desc, min, extra) => Object.assign({ id, linea: 'PET2', fecha: F, turno: T, tipo, descripcion: desc, minutos: min, causa: tipo === 'NO_PROGRAMADA' ? 'Otro' : '', origen: 'AVANCE', horaInicio: '', horaFin: '' }, extra || {});
    window.__av = { updatedAt: 1000, paradasOperativas: [
      par('a1', 'PROGRAMADA', 'Inicio de turno (Encendido de Máquinas)', 20, { marca: 'Cuisine', presentacion: L1 }),
      par('a2', 'PROGRAMADA', 'Cambio de formato', 120, { marca: 'Scala_Gas', presentacion: L6 }),
      par('a3', 'NO_PROGRAMADA', 'Falla de máquina — Purgado de envases', 5, { horaInicio: '13:30', horaFin: '13:35' }),
      par('a4', 'NO_PROGRAMADA', 'Calibración', 24)] };
    avRef = () => ({ id: 'avancesTurno', get: async () => ({ exists: true, data: () => JSON.parse(JSON.stringify(window.__av)) }), onSnapshot(){ return () => {}; } });
    avanceEstado.fecha = F; avanceEstado.turno = T; avanceEstado.manual = true; avanceEstado.paradasOperativas = window.__av.paradasOperativas;
    const regs = [
      { id: 'r1', linea: 'PET2', fecha: F, turno: T, cuadros: [{ marca: 'Cuisine', presentacion: L1, horaInicio: '08:00', horaFin: '08:44', produccion: { efectiva: 2364 } }, { marca: 'Scala', presentacion: L1, horaInicio: '08:44', horaFin: '09:20', produccion: { efectiva: 1440 } }] },
      { id: 'r2', linea: 'PET2', fecha: F, turno: T, cuadros: [{ marca: 'Scala_Gas', presentacion: L6, horaInicio: '11:30', produccion: { efectiva: 6480 } }] }];
    const tr = (id, orden) => [{ id, orden, tipoFin: 'CANTIDAD', cantidadObjetivo: 1000, creadoEn: orden }];
    const ms = h => new Date(F + 'T' + h + ':00').getTime();
    _programacionesCache = [
      { id: 'p1', clave: 'k1', tramosSecuencia: tr('t1', 1), linea: 'PET2', fecha: F, turno: T, marca: 'Cuisine', presentacion: L1, cantidadProgramada: 2400, estadoOperacion: { estado: 'FINALIZADA', inicio: ms('08:00'), finalizadaEn: ms('08:44') } },
      { id: 'p2', clave: 'k2', tramosSecuencia: tr('t2', 2), linea: 'PET2', fecha: F, turno: T, marca: 'Scala', presentacion: L1, cantidadProgramada: 1440, estadoOperacion: { estado: 'FINALIZADA', inicio: ms('08:44'), finalizadaEn: ms('09:20') } },
      { id: 'p3', clave: 'k3', tramosSecuencia: tr('t3', 3), linea: 'PET2', fecha: F, turno: T, marca: 'Scala_Gas', presentacion: L6, cantidadProgramada: 9000, estadoOperacion: { estado: 'EN_PRODUCCION', inicio: ms('11:30') } }]; window._programacionesReady = true;
    loadRecordsOficiales = () => regs; loadRecords = () => regs;
    loadPaletas = () => [
      { linea: 'PET2', fecha: F, turno: T, marca: 'Cuisine', presentacion: L1, tipoPaleta: 'COMPLETA', paletas: 2, totalUnidades: 2364, hora: '09:10', creadoEn: ms('09:10') },
      { linea: 'PET2', fecha: F, turno: T, marca: 'Scala', presentacion: L1, tipoPaleta: 'COMPLETA', paletas: 1, totalUnidades: 1440, hora: '09:04', creadoEn: ms('09:04') },
      { linea: 'PET2', fecha: F, turno: T, marca: 'Scala_Gas', presentacion: L6, tipoPaleta: 'COMPLETA', paletas: 2, totalUnidades: 6480, hora: '13:19', creadoEn: ms('13:19') }];
    avAhoraMs = () => ms('14:00');
    state.currentTab = 'avance-produccion'; renderMain(); try{ avDibujar(); }catch(_){ }
    const s = avConstruirSnapshot('14:00', 'AVANCE'); const l = (s.lineas || []).find(x => x.linea === 'PET2') || {};
    const bl = avBloquesPresentacionLinea(l);
    const desc = b => [...(b.paradas || []), ...(b.paradasAvance || [])].map(p => p.descripcion);
    const texto = avTextoWhatsApp(s);
    let img = null; try{ const c = avCanvasSnapshot(s); img = { h: c.height, url: c.toDataURL('image/png') }; }catch(e){ img = { h: -1, e: String(e) }; }
    return { n: bl.length, t1: avTituloPresentacion('PET2', bl[0]), d1: desc(bl[0]), t2: avTituloPresentacion('PET2', bl[1] || {}), d2: desc(bl[1] || {}),
      sf: bl.flatMap(b => (b.paradasSinFormato || []).map(p => p.descripcion)), texto, img };
  });
  ok(r.n === 2, `PET2 tiene 2 formatos (${r.t1} / ${r.t2})`);
  ok(r.d1.includes('Inicio de turno (Encendido de Máquinas)') && !r.d1.includes('Cambio de formato') && !r.d1.includes('Calibración'), '1 L: solo su parada (Inicio de turno), ya no las del 625 ni las sin formato: ' + r.d1.join(', '));
  ok(r.d2.includes('Cambio de formato'), '625 ml: la parada con marca Scala Gas va a su formato');
  ok(r.d2.includes('Falla de máquina — Purgado de envases'), '625 ml: la parada sin marca pero con hora 13:30 va al formato que corría a esa hora');
  ok(r.sf.length === 1 && r.sf[0] === 'Calibración', 'sin marca ni hora: queda aparte como «Paradas sin formato»');
  ok(/⚠ PARADAS SIN FORMATO \(PET2\)/.test(r.texto) && /Calibración – 24 min/.test(r.texto) && /Total sin formato: 24 min/.test(r.texto), 'texto de WhatsApp: sección «⚠ PARADAS SIN FORMATO» con su total');
  ok(r.img && r.img.h > 0, 'la imagen del avance se genera');
  if (process.env.GLX_CAPTURAS && r.img && r.img.url) { fs.mkdirSync(process.env.GLX_CAPTURAS, { recursive: true }); fs.writeFileSync(path.join(process.env.GLX_CAPTURAS, 'avance-sin-formato.png'), Buffer.from(r.img.url.split(',')[1], 'base64')); }

  /* Modal «Agregar paradas»: con 2 formatos no guarda una parada sin marca. */
  const g = await P.evaluate(async () => {
    await avAbrirParadas('PET2', '2026-12-14', 'DÍA');
    const m = avanceEstado.paradasModal;
    const aviso = !!document.querySelector('.av-paradas-formatos');
    m.filas.push({ id: 'n1', nueva: true, origen: 'AVANCE', tipo: 'PROGRAMADA', descripcion: 'Cambio de cliente', minutos: 14, horaInicio: '', horaFin: '' });
    let guardo = false; const tx = db.runTransaction; db.runTransaction = async () => { guardo = true; throw Error('no debe guardar'); };
    await avGuardarParadasModal();
    db.runTransaction = tx;
    return { aviso, error: m.error || '', guardo };
  });
  ok(g.aviso, 'modal: aviso «Esta línea tuvo 2 formatos… elige la marca»');
  ok(!g.guardo && /2 formatos/.test(g.error) && /Cambio de cliente/.test(g.error) && /Calibración/.test(g.error), 'modal: no guarda y pide la marca de las paradas sin formato: ' + g.error);
  /* Caso real de PROD: el turno NO tiene «Secuencia del turno» (sin tramos). Antes no salía ningún botón para elegir la marca. */
  const h = await P.evaluate(async () => {
    _programacionesCache.forEach(p => { delete p.tramosSecuencia; });
    await avAbrirParadas('PET2', '2026-12-14', 'DÍA');
    const m = avanceEstado.paradasModal;
    const aviso = !!document.querySelector('.av-paradas-formatos');
    const i = m.filas.findIndex(p => p.id === 'a4');
    const botones = [...document.querySelectorAll('.av-tramo-btn')].filter(b => /avParadaProducto\(\s*' ?/.test(b.getAttribute('onclick')) || /avParadaProducto/.test(b.getAttribute('onclick')));
    const textos = [...new Set(botones.map(b => b.textContent.replace(/\s+/g, ' ').trim()))];
    let guardo = false; const tx = db.runTransaction; db.runTransaction = async () => { guardo = true; throw Error('fin de la prueba'); };
    await avGuardarParadasModal(); const err1 = m.error || ''; const g1 = guardo;
    const k = avFormatosModal(m).productos.findIndex(t => t.marca === 'Scala_Gas');
    avParadaProducto(i, k);
    const elegido = m.filas[i].marca + '|' + m.filas[i].presentacion;
    const ce = console.error; console.error = () => {};
    await avGuardarParadasModal(); console.error = ce;
    db.runTransaction = tx;
    return { aviso, textos, err1, g1, elegido, g2: guardo };
  });
  ok(h.aviso && h.textos.some(t => /Scala · Gas/.test(t)) && h.textos.some(t => /Cuisine/.test(t)), 'sin secuencia: aparecen botones «Marca (formato)» con los productos del turno: ' + h.textos.slice(0, 3).join(' | '));
  ok(!h.g1 && /Calibración/.test(h.err1), 'sin secuencia: tampoco deja guardar la parada sin marca ni hora');
  ok(h.elegido === 'Scala_Gas|Pack_Regular_625mlx15und/ln' && h.g2, 'al tocar «Scala · Gas 625» la parada queda con su marca y ya se puede guardar');
  ok(!D.errores.length, 'sin errores en la página' + (D.errores.length ? ': ' + D.errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
