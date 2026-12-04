/* Historial · editar un reporte EN REGISTRO sin esperar a que lo finalicen (04/12/2026). Caso real PET2 03/12 NOCHE: el supervisor no
   cerró y la Asistente de Producción no podía corregir la producción. Quien tiene el permiso «Reabrir reportes de producción» (o quien
   registró el reporte) ve «✏️ Editar», lo abre en el formulario y lo guarda sin finalizarlo. Uso: GLX_LIBS=/ruta node tests/historial-editar-en-registro.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };

(async () => {
  const H = await iniciar(); const D = await H.abrir(1300, 1000); const P = D.page;
  const preparar = (usuario) => P.evaluate((usuario) => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = usuario; state.showWelcome = false; window._recordsReady = true; state.workMode = 'trabajar';
    window.alert = t => { window.__alerta = String(t); }; window.confirm = () => true; window.__guardados = 0;
    const ayer = '2026-12-03';
    const q1 = Object.assign(blankCuadro('PET2', 1, 'NOCHE'), { marca: 'Glacial', horaInicio: '21:00', horaFin: '07:00', produccion: { programada: 39000, efectiva: 37875, sopladas: 39491, calidad: 7, paletas: 25.25 } });
    const abierto = Object.assign(blankRecord('PET2'), { id: 'r_abierto', linea: 'PET2', fecha: ayer, turno: 'NOCHE', grupoTurno: 'NOCHE', estadoRegistro: 'EN_REGISTRO', registradoPor: 'Supervisor Prueba', versionReporte: 3, actualizadoEn: 1,
      cuadros: [q1, blankCuadro('PET2', 2, 'NOCHE'), blankCuadro('PET2', 3, 'NOCHE'), blankCuadro('PET2', 4, 'NOCHE')] });
    const fin = Object.assign(JSON.parse(JSON.stringify(abierto)), { id: 'r_fin', fecha: '2026-12-02', estadoRegistro: 'FINALIZADO' });
    window.__lista = [abierto, fin];
    loadRecords = () => window.__lista;
    if (typeof loadRecordsOficiales === 'function') loadRecordsOficiales = () => window.__lista;
    window.saveRecordCollaborative = async r => { window.__guardados++; const i = window.__lista.findIndex(x => x.id === r.id); if (i >= 0) window.__lista[i] = r; else window.__lista.push(r); return true; };
    saveRecords = async l => { window.__guardados++; window.__lista = l; return true; };
    state.currentLine = 'PET2'; state.currentTab = 'historial'; draft = null; renderMain();
  }, usuario);

  // Asistente: solo el permiso de corregir reportes (no es la que lo registró).
  await preparar({ rol: 'Asistente de Producción', nombre: 'Asistente Prueba', username: 'asis', permisos: ['nuevo', 'historial', 'verLineasProduccion', 'todasLasLineas', 'reabrirReporteProduccion', 'asistenteProduccion'] });
  await P.waitForTimeout(400);
  const b = await P.evaluate(() => [...document.querySelectorAll('button')].filter(x => /Editar/.test(x.textContent)).map(x => x.getAttribute('onclick') || ''));
  ok(b.length === 1 && /r_abierto/.test(b[0]), 'la asistente ve «✏️ Editar» solo en el reporte EN REGISTRO (el finalizado sigue con 🔓): ' + b.length);
  if (process.env.GLX_CAP) { const fila = await P.$('tr:has(button:has-text("Editar"))'); if (fila) await fila.screenshot({ path: process.env.GLX_CAP }); }

  await P.evaluate(() => cargarReporteParaCorreccion('r_abierto'));
  await P.waitForTimeout(500);
  const r1 = await P.evaluate(() => ({ tab: state.currentTab, id: draft && draft.id, est: draft && draft.estadoRegistro, alerta: window.__alerta || '' }));
  ok(r1.tab === 'nuevo' && r1.id === 'r_abierto' && r1.est === 'EN_REGISTRO', 'se abre en el formulario, sigue EN REGISTRO: ' + JSON.stringify(r1));

  // Corrige la producción efectiva (37,875 → 38,325) y se guarda.
  await P.evaluate(() => { draft.cuadros[0].produccion.efectiva = 38325; });
  await P.evaluate(() => guardarAvanceReporte({ silencioso: true }));
  const r2 = await P.evaluate(() => { const r = window.__lista.find(x => x.id === 'r_abierto'); return { n: window.__lista.length, ef: r.cuadros[0].produccion.efectiva, est: r.estadoRegistro, por: r.actualizadoPor }; });
  ok(r2.n === 2 && r2.ef === 38325 && r2.est === 'EN_REGISTRO' && r2.por === 'Asistente Prueba', 'la corrección se guarda en el MISMO reporte (no crea otro) y queda con su nombre: ' + JSON.stringify(r2));

  // Sin el permiso y sin ser quien lo registró: no aparece.
  await preparar({ rol: 'Supervisor', nombre: 'Otro Supervisor', username: 'otro', permisos: ['nuevo', 'historial', 'verLineasProduccion', 'todasLasLineas'] });
  await P.waitForTimeout(400);
  const n2 = await P.evaluate(() => [...document.querySelectorAll('button')].filter(x => /Editar/.test(x.textContent)).length);
  ok(n2 === 0, 'otro supervisor sin el permiso no ve «Editar»');
  // Quien lo registró sí.
  await preparar({ rol: 'Supervisor', nombre: 'Supervisor Prueba', username: 'sup', permisos: ['nuevo', 'historial', 'verLineasProduccion', 'todasLasLineas'] });
  await P.waitForTimeout(400);
  const n3 = await P.evaluate(() => [...document.querySelectorAll('button')].filter(x => /Editar/.test(x.textContent)).length);
  ok(n3 === 1, 'quien registró el reporte sí ve «Editar»');

  const errores = D.errores.filter(e => !/Guardado de "reportes" bloqueado|Error guardando avance/.test(e));
  ok(errores.length === 0, 'sin errores en la página' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
