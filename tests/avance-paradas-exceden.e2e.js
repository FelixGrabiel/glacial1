/* Avance y cierre: cuando las paradas suman MÁS que el tiempo transcurrido (caso real B7L · 28/11/2026 · NOCHE: 21:00–02:18 = 318 min y
   367 min de paradas, por fallas de sopladoras que no detuvieron la línea) el ratio salía «—». Decisión del dueño: no cambiar el cálculo;
   mostrar igual el «Ratio real (con paradas)» (producción ÷ tiempo transcurrido) y avisar que las paradas superan el tiempo.
   Uso: GLX_LIBS=/ruta node tests/avance-paradas-exceden.e2e.js */
'use strict';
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
    const F = '2026-11-28', T = 'NOCHE';
    const par = (id, tipo, desc, min) => ({ id, linea: 'B7L', fecha: F, turno: T, tipo, descripcion: desc, minutos: min, origen: 'AVANCE', horaInicio: '', horaFin: '' });
    window.__av = { updatedAt: 1000, paradasOperativas: [par('a1', 'PROGRAMADA', 'Charla de Ingreso', 10), par('a2', 'PROGRAMADA', 'Inicio de turno', 10),
      par('a3', 'NO_PROGRAMADA', 'Falla de máquina — Temperatura elevada de Sopladora 2', 120), par('a4', 'NO_PROGRAMADA', 'Falla de máquina — Temperatura elevada sopladora # 3', 150),
      par('a5', 'PROGRAMADA', 'Refrigerio', 60), par('a6', 'PROGRAMADA', 'Reposición de insumos (Bobinas)', 17)] };
    avRef = () => ({ id: 'avancesTurno', get: async () => ({ exists: true, data: () => JSON.parse(JSON.stringify(window.__av)) }), onSnapshot(){ return () => {}; } });
    avanceEstado.fecha = F; avanceEstado.turno = T; avanceEstado.manual = true; avanceEstado.paradasOperativas = window.__av.paradasOperativas;
    const regs = [{ id: 'r2', linea: 'B7L', fecha: F, turno: T, cuadros: [{ marca: 'SCALA', presentacion: '7 Litros', horaInicio: '21:00', produccion: { efectiva: 1678 } }] }];
    _programacionesCache = [{ id: 'p1', linea: 'B7L', fecha: F, turno: T, marca: 'SCALA', presentacion: '7 Litros', cantidadProgramada: 5000, estadoOperacion: { estado: 'EN_PRODUCCION', inicio: Date.parse('2026-11-28T21:00:00-05:00') } }]; window._programacionesReady = true;
    loadRecordsOficiales = () => regs; loadRecords = () => regs;
    loadPaletas = () => [{ linea: 'B7L', fecha: F, turno: T, marca: 'SCALA', presentacion: '7 Litros', tipoPaleta: 'COMPLETA', paletas: 1, totalUnidades: 1678, hora: '02:15', creadoEn: Date.parse('2026-11-29T02:15:00-05:00') }];
    avAhoraMs = () => Date.parse('2026-11-29T02:18:00-05:00');
    state.currentTab = 'avance-produccion'; renderMain(); try{ avDibujar(); }catch(_){ }
    const s = avConstruirSnapshot('02:18', 'AVANCE'); const l = (s.lineas || []).find(x => x.linea === 'B7L') || {};
    const texto = avTextoWhatsApp(s), i = texto.indexOf('*B7L');
    let img = 0; try{ img = avCanvasSnapshot(s).height; }catch(e){ img = -1; }
    return { t: texto.slice(i, i + 700), img, trans: l.minutosTranscurridos, ok: !!l.linea };
  });
  ok(r.ok, 'B7L entra al avance (' + r.trans + ' min transcurridos)');
  ok(/Ratio real \(con paradas\): 3\d\d B\/H/.test(r.t), 'muestra el «Ratio real (con paradas)» = producción ÷ tiempo transcurrido (antes «—»): ' + (r.t.match(/Ratio real[^\n]*/) || [''])[0]);
  ok(/⚠ Las paradas \(367 min\) superan el tiempo transcurrido \(31\d min\)/.test(r.t), 'avisa que las paradas (367 min) superan el tiempo transcurrido');
  ok(/Ratio sin paradas: —/.test(r.t), 'el ratio sin paradas sigue «—» (no se inventa un tiempo efectivo)');
  { const c = (r.t.match(/Consumo: ([\d,]+) L\/H/) || [])[1]; const n = Number(String(c || '').replace(/,/g, ''));
    ok(n > 2150 && n < 2300, 'Consumo = ratio real (con paradas) × 7 L ≈ 2,219 L/H (antes «—» o 20,580 L/H con el ratio sin paradas): ' + (c || '—') + ' L/H'); }
  ok(r.img > 0, 'la imagen del avance se genera');
  ok(!D.errores.length, 'sin errores en la página' + (D.errores.length ? ': ' + D.errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
