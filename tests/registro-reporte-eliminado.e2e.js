/* Reporte eliminado mientras estaba abierto (15/12/2026). Caso real B20L 14/12 noche: se eliminó desde el Historial mientras un
   supervisor lo llenaba; el celular lo seguía mandando y el servidor lo rechazaba (permission-denied «eliminar o recuperar») sin parar.
   Uso: GLX_LIBS=/ruta node tests/registro-reporte-eliminado.e2e.js   (GLX_CAPTURAS=/carpeta para guardar imágenes) */
'use strict';
const path = require('path');
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
const CAP = process.env.GLX_CAPTURAS;

async function preparar(P, usuario) {
  await P.evaluate(u => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = u; state.showWelcome = false; window._recordsReady = true;
    window.__alertas = []; window.alert = m => window.__alertas.push(String(m)); window.confirm = () => true;
    window.__envios = 0; window.__rechazos = 0;
    const hoy = obtenerFechaHoy();
    const q1 = Object.assign(blankCuadro('B20L', 1, 'NOCHE'), { marca: 'Marca Prueba', presentacion: '20 L', horaInicio: '21:00', horaFin: '07:00',
      produccion: { programada: 500, efectiva: 120, sopladas: 125, calidad: 0, paletas: 2 } });
    window.__rep = { id: 'r_prueba_elim', linea: 'B20L', fecha: hoy, turno: 'NOCHE', grupoTurno: grupoTurnoReporte('NOCHE'), estadoRegistro: 'EN_REGISTRO',
      registradoPor: 'Supervisor Ficticio', cuadros: [q1, blankCuadro('B20L', 2, 'NOCHE'), blankCuadro('B20L', 3, 'NOCHE'), blankCuadro('B20L', 4, 'NOCHE')],
      personal: [{ posicion: 'Operador', nombre: 'PERSONA DE PRUEBA UNO', cargo: '' }], observaciones: 'Nota de prueba', auditoria: [] };
    window.__lista = [JSON.parse(JSON.stringify(window.__rep)), { id: 'r_otro', linea: 'PET1', fecha: hoy, turno: 'DÍA', estadoRegistro: 'FINALIZADO', cuadros: [] }];
    window.__borrados = new Set();
    loadRecords = () => window.__lista;
    if (typeof loadRecordsOficiales === 'function') loadRecordsOficiales = () => window.__lista;
    // Servidor simulado con la regla de glacial_42: mandar de nuevo un reporte eliminado = recuperarlo; sin permiso se rechaza.
    saveRecords = async l => {
      window.__envios++;
      const vuelve = l.some(x => x && window.__borrados.has(x.id));
      if (vuelve && !tienePermiso('eliminarRegistros')) {
        window.__rechazos++;
        const err = new Error('permission-denied: no tienes permiso para eliminar o recuperar reportes de producción'); err.code = 'permission-denied';
        if (window.glacialReporteEliminado && window.glacialReporteEliminado.manejarErrorGuardado(err)) return false;
        _avisarErrorGuardado('reportes', err); return false;
      }
      l.forEach(x => x && window.__borrados.delete(x.id));
      window.__lista = l; return true;
    };
    window.__eliminarEnNube = id => { window.__borrados.add(id); window.__lista = window.__lista.filter(x => x.id !== id); onRecordsUpdated(); };
    state.currentLine = 'B20L'; state.currentTab = 'nuevo'; state.viewingRecordId = null;
    draft = JSON.parse(JSON.stringify(window.__rep));
    fijarBaseReporte(window.__rep);
    renderMain();
    onRecordsUpdated();     // este equipo «ve» la lista (ids vistos)
  }, usuario);
  await P.waitForTimeout(300);
}

(async () => {
  const H = await iniciar();

  /* ---------- A) Supervisor sin permiso de eliminar ---------- */
  const D = await H.abrir(420, 860); const P = D.page;
  await preparar(P, { rol: 'Supervisor', nombre: 'Supervisor Ficticio', username: 'sup', permisos: ['nuevo', 'historial'] });

  // Escribe algo y se guarda normal.
  await P.evaluate(() => { draft.observaciones = 'Nota de prueba editada'; marcarReporteTocadoPorUsuario(); programarGuardadoAutomaticoReporte(); });
  await P.waitForTimeout(1500);
  ok(await P.evaluate(() => window.__envios === 1 && window.__rechazos === 0), 'antes de eliminarlo, el autoguardado funciona');

  // Otro equipo lo elimina.
  await P.evaluate(() => window.__eliminarEnNube('r_prueba_elim'));
  await P.waitForTimeout(400);
  const a = await P.evaluate(() => {
    const av = document.getElementById('reg-elim-aviso');
    const habilitados = [...document.querySelectorAll('#tab-content input:not([disabled]),#tab-content textarea:not([disabled]),#tab-content select:not([disabled])')].length;
    return { aviso: av ? av.textContent.replace(/\s+/g, ' ').trim() : '', habilitados, barra: (document.getElementById('reg-barra') || {}).textContent || '',
      est: (document.getElementById('reporte-sync-status') || {}).textContent || '', reabrir: !!document.querySelector('[onclick^="reabrirReporteProduccion"]') };
  });
  ok(/Este reporte fue eliminado/.test(a.aviso) && /B20L/.test(a.aviso) && /ya no se guarda/.test(a.aviso), 'aparece el aviso con línea y turno: ' + a.aviso.slice(0, 110));
  ok(a.habilitados === 0, 'el formulario queda en solo lectura (campos habilitados: ' + a.habilitados + ')');
  ok(/No se guarda: reporte eliminado/.test(a.barra) && /Qué hago/.test(a.barra), 'la barra de abajo dice «No se guarda: reporte eliminado» con «Qué hago»');
  ok(/No se guarda/.test(a.est) && !a.reabrir, 'el estado del reporte dice que no se guarda y no ofrece «Reabrir»');
  if (CAP) {
    await P.evaluate(() => { [...document.querySelectorAll('button,a')].filter(b => /^Ahora no$/.test(b.textContent.trim())).forEach(b => b.click()); });
    await P.evaluate(() => { const e = document.getElementById('reg-elim-aviso'); if (e) e.scrollIntoView({ block: 'center' }); });
    await P.waitForTimeout(200);
    await P.screenshot({ path: path.join(CAP, 'reporte-eliminado-aviso.png') });
  }

  // Ya no reintenta: aunque se dispare el autoguardado, no se manda nada.
  const env0 = await P.evaluate(() => window.__envios);
  await P.evaluate(() => { programarGuardadoAutomaticoReporte(); guardarAvanceReporte({ silencioso: true }); });
  await P.waitForTimeout(1500);
  ok(await P.evaluate(e => window.__envios === e && window.__alertas.length === 0, env0), 'no se vuelve a mandar ni aparece el aviso genérico «No se pudo guardar»');

  // Ventana «Qué hago»: 3 salidas (sin «Recuperar» para quien no tiene permiso).
  await P.evaluate(() => glacialReporteEliminado.abrir());
  const v = await P.evaluate(() => [...document.querySelectorAll('#reg-elim-modal [data-elim]')].map(b => b.dataset.elim));
  ok(v.includes('nuevo') && v.includes('copiar') && v.includes('descartar') && !v.includes('recuperar'), 'la ventana muestra nuevo/copiar/descartar y NO «Recuperar» sin permiso: ' + v.join(','));
  const sinQuien = await P.evaluate(() => !/Administrador del Sistema|eliminado por/i.test(document.getElementById('reg-elim-modal').textContent));
  ok(sinQuien, 'no dice quién lo eliminó');
  if (CAP) await P.screenshot({ path: path.join(CAP, 'reporte-eliminado-ventana.png') });

  // Copiar los datos.
  const t = await P.evaluate(async () => { await glacialReporteEliminado.copiar(); return window.__glxUltimoTextoReporteEliminado || ''; });
  ok(/B20L/.test(t) && /Marca Prueba/.test(t) && /Efectiva: 120/.test(t) && /PERSONA DE PRUEBA UNO/.test(t) && /Nota de prueba editada/.test(t), 'el texto para WhatsApp trae línea, marca, producción, personal y observaciones');

  // Guardar como reporte nuevo.
  const n = await P.evaluate(async () => { const r = await glacialReporteEliminado.guardarComoNuevo(); const nuevo = window.__lista.find(x => x.linea === 'B20L');
    return { r, id: nuevo && nuevo.id, est: nuevo && nuevo.estadoRegistro, obs: nuevo && nuevo.observaciones, activo: glacialReporteEliminado.activo(), aviso: !!document.getElementById('reg-elim-aviso') }; });
  ok(n.r === true && n.id && n.id !== 'r_prueba_elim' && n.est === 'EN_REGISTRO' && n.obs === 'Nota de prueba editada', 'se guarda como reporte nuevo (otro id, EN_REGISTRO, con lo llenado)');
  ok(!n.activo && !n.aviso, 'el formulario vuelve a ser editable y sin aviso');
  await D.cerrar?.();

  /* ---------- B) Equipo que no tenía la base (p. ej. borrador): el primer guardado rechazado abre la ventana ---------- */
  const D2 = await H.abrir(420, 860); const P2 = D2.page;
  await preparar(P2, { rol: 'Supervisor', nombre: 'Supervisor Ficticio', username: 'sup', permisos: ['nuevo', 'historial'] });
  await P2.evaluate(() => { window.__borrados.add('r_prueba_elim'); window.__lista = window.__lista.filter(x => x.id !== 'r_prueba_elim'); fijarBaseReporte(null); glacialReporteEliminado._vistos.clear(); });
  await P2.evaluate(() => { draft.observaciones = 'otra'; marcarReporteTocadoPorUsuario(); programarGuardadoAutomaticoReporte(); });
  await P2.waitForTimeout(1600);
  const b = await P2.evaluate(() => ({ rech: window.__rechazos, alertas: window.__alertas.length, modal: !!document.getElementById('reg-elim-modal'), activo: glacialReporteEliminado.activo() }));
  ok(b.rech === 1 && b.alertas === 0 && b.modal && b.activo, 'el rechazo del servidor abre la ventana en vez del aviso genérico (rechazos=' + b.rech + ', alertas=' + b.alertas + ')');
  await P2.evaluate(() => programarGuardadoAutomaticoReporte());
  await P2.waitForTimeout(1500);
  ok(await P2.evaluate(() => window.__rechazos === 1), 'después del rechazo ya no reintenta');
  // Descartar.
  const d = await P2.evaluate(() => { const r = glacialReporteEliminado.descartar(); return { r, id: draft && draft.id, activo: glacialReporteEliminado.activo() }; });
  ok(d.r === true && d.id !== 'r_prueba_elim' && !d.activo, '«Descartar» limpia el formulario');
  await D2.cerrar?.();

  /* ---------- C) Administrador: puede recuperar el reporte con lo llenado ---------- */
  const D3 = await H.abrir(420, 860); const P3 = D3.page;
  await preparar(P3, { rol: 'Administrador', nombre: 'Admin Ficticio', username: 'admin', permisos: 'todos' });
  await P3.evaluate(() => { draft.observaciones = 'lo que llenó'; window.__eliminarEnNube('r_prueba_elim'); });
  await P3.waitForTimeout(400);
  await P3.evaluate(() => glacialReporteEliminado.abrir());
  ok(await P3.evaluate(() => !!document.querySelector('#reg-elim-modal [data-elim="recuperar"]')), 'el Administrador ve «Recuperar el reporte eliminado»');
  const c = await P3.evaluate(async () => { const r = await glacialReporteEliminado.recuperar(); const x = window.__lista.find(y => y.id === 'r_prueba_elim');
    return { r, existe: !!x, obs: x && x.observaciones, aud: x && (x.auditoria || []).some(a => a.accion === 'RESTAURADO'), activo: glacialReporteEliminado.activo() }; });
  ok(c.r === true && c.existe && c.obs === 'lo que llenó' && c.aud && !c.activo, 'se recupera con el mismo id, lo llenado y la marca RESTAURADO');

  const errores = [D, D2, D3].flatMap(x => x.errores).filter(e => !/Error guardando avance|permission-denied|Error guardando "reportes"|auditoriaRegistros|constancia/.test(e));
  ok(errores.length === 0, 'sin errores en la página' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
