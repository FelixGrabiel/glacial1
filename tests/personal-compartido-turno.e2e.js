/* Reporte de línea · «Personal del turno» compartido (07/12/2026): el 2.º reporte de la misma línea, fecha y turno (otra marca) trae
   el personal del primero ya puesto; «Vaciar y escribir a mano» y «Volver a copiar»; otro turno o fecha no copia; editar no toca el otro.
   Nombres ficticios. Uso: GLX_LIBS=/ruta node tests/personal-compartido-turno.e2e.js (GLX_CAPTURAS=/carpeta guarda captura). */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar(); const D = await H.abrir(1300, 1000); const P = D.page;
  const abrir = (fecha, turno, linea) => P.evaluate(([fecha, turno, linea]) => {
    draft = Object.assign(blankRecord(linea), { id: 'nuevo-' + Math.random().toString(36).slice(2), linea, fecha, turno, grupoTurno: grupoTurnoReporte(turno), estadoRegistro: 'EN_REGISTRO' });
    state.currentLine = linea; state.currentTab = 'nuevo'; renderMain();
  }, [fecha, turno, linea]);
  const leer = () => P.evaluate(() => ({
    aviso: (document.querySelector('.personal-compartido') || {}).innerText || '',
    nombres: (draft.personal || []).filter(p => String(p.nombre || '').trim()).map(p => p.nombre),
    otro: window.__lista[0].personal.filter(p => p.nombre).map(p => p.nombre)
  }));
  await P.evaluate(() => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = { rol: 'Supervisor', nombre: 'Supervisor Prueba', username: 'sup', permisos: ['nuevo', 'historial', 'verLineasProduccion', 'todasLasLineas'] };
    state.showWelcome = false; window._recordsReady = true; state.workMode = 'trabajar';
    window.alert = () => {}; window.confirm = () => true;
    const base = blankRecord('PET2');
    const nombres = ['ANA PRUEBA UNO', 'BETO PRUEBA DOS', 'CARLA PRUEBA TRES', 'DANI PRUEBA CUATRO'];
    const personal = base.personal.map((p, i) => Object.assign({}, p, nombres[i] ? { nombre: nombres[i], cargo: 'Operario' } : {}));
    const q1 = Object.assign(blankCuadro('PET2', 1, 'DÍA'), { marca: 'Scala' });
    window.__lista = [Object.assign(base, { id: 'r1', linea: 'PET2', fecha: '2026-12-05', turno: 'DÍA', grupoTurno: 'DIA_INTERMEDIO', estadoRegistro: 'FINALIZADO', personal,
      cuadros: [q1, blankCuadro('PET2', 2, 'DÍA'), blankCuadro('PET2', 3, 'DÍA'), blankCuadro('PET2', 4, 'DÍA')] })];
    loadRecords = () => window.__lista; if (typeof loadRecordsOficiales === 'function') loadRecordsOficiales = () => window.__lista;
    saveRecords = async () => true; window.saveRecordCollaborative = async () => true;
  });

  await abrir('2026-12-05', 'INTERMEDIO', 'PET2'); await P.waitForTimeout(300);
  let r = await leer();
  ok(r.nombres.length === 4 && r.nombres[0] === 'ANA PRUEBA UNO', '2.º reporte del mismo turno (Intermedio = mismo bloque): el personal ya viene puesto (' + r.nombres.length + ')');
  ok(/Mismo personal del turno/.test(r.aviso) && /Scala/.test(r.aviso) && /4 personas/.test(r.aviso), 'aviso dice de qué reporte se tomó: ' + r.aviso.split('\n')[0]);
  if (process.env.GLX_CAPTURAS) { const e = await P.$('.personal-compartido'); if (e) { const s = await e.evaluateHandle(x => x.closest('.panel') || x); await s.asElement().screenshot({ path: process.env.GLX_CAPTURAS + '/personal-compartido.png' }); } }

  // Editar solo cambia este reporte.
  await P.evaluate(() => { updatePersonal(0, 'nombre', 'ELENA PRUEBA CINCO'); renderMain(); });
  r = await leer();
  ok(r.nombres[0] === 'ELENA PRUEBA CINCO' && r.otro[0] === 'ANA PRUEBA UNO' && /Ya lo corregiste/.test(r.aviso), 'corregir aquí no cambia el otro reporte');

  // Vaciar: queda en blanco y no se vuelve a llenar solo.
  await P.click('.personal-compartido button:has-text("Vaciar")'); await P.waitForTimeout(200);
  await P.evaluate(() => renderMain()); r = await leer();
  ok(r.nombres.length === 0 && !r.aviso, '«Vaciar y escribir a mano» lo deja en blanco y no se vuelve a llenar al redibujar');

  // Volver a copiar (desde el código, el botón ya no está): vuelve a traer los 4.
  await P.evaluate(() => personalCompartidoRecopiar()); r = await leer();
  ok(r.nombres.length === 4 && /Mismo personal/.test(r.aviso), '«Volver a copiar» trae otra vez el personal');

  // Otro bloque (Noche) u otra fecha: no copia.
  await abrir('2026-12-05', 'NOCHE', 'PET2'); r = await leer();
  ok(r.nombres.length === 0 && !r.aviso, 'turno Noche: no copia el personal del Día');
  await abrir('2026-12-06', 'DÍA', 'PET2'); r = await leer();
  ok(r.nombres.length === 0 && !r.aviso, 'otra fecha: no copia');
  // Cambiar la fecha de un reporte con la copia intacta la descarta.
  await abrir('2026-12-05', 'DÍA', 'PET2');
  await P.evaluate(() => { draft.fecha = '2026-12-06'; renderMain(); }); r = await leer();
  ok(r.nombres.length === 0 && !r.aviso, 'si cambias la fecha y no tocaste la copia, se quita (era de otro turno)');
  // El reporte finalizado no se toca.
  await P.evaluate(() => { draft = JSON.parse(JSON.stringify(window.__lista[0])); draft.personal = draft.personal.map(p => Object.assign(p, { nombre: '' })); draft.id = 'fin2'; renderMain(); });
  r = await leer();
  ok(r.nombres.length === 0, 'un reporte FINALIZADO no se rellena');
  ok(D.errores.length === 0, 'sin errores de página' + (D.errores.length ? ': ' + D.errores.slice(0, 2).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? '\n' + fallas + ' falla(s)' : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();
