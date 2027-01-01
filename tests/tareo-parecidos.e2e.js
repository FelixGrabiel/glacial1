/* Tareo · Agregar personal › Personal nuevo: aviso «¿Es alguna de estas personas?» con nombres parecidos (01/01/2027), en navegador real.
   Uso: GLX_LIBS=/ruta node tests/tareo-parecidos.e2e.js (no forma parte de las pruebas rápidas). GLX_CAPTURAS=/carpeta guarda capturas. */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };

(async () => {
  const H = await iniciar(); const D = await H.abrir(1400, 950); const P = D.page;
  const montar = () => P.evaluate(() => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false; window._recordsReady = true;
    window.__alertas = []; window.alert = m => window.__alertas.push(String(m)); window.confirm = () => true;
    _workersCache = [
      { id: 'w1', nombre: 'PEÑA RAMOS EDGAR JOSÉ', dni: '70000012', cargo: 'Técnico', estado: 'Activo', area: 'Mantenimiento' },
      { id: 'w2', nombre: 'SANCHEZ ORTIZ KAREN', dni: '70000040', cargo: 'Técnico', estado: 'Inactivo', area: 'Mantenimiento' },
      { id: 'w3', nombre: 'TORRES LEON JUAN', dni: '70000077', cargo: 'Técnico', estado: 'Activo', area: 'Mantenimiento' }
    ];
    const Pp = (id, nom) => ({ id, trabajadorId: id, nombre: nom, dni: '70000077', cargo: 'Técnico', linea: 'Mtto', asistencia: '', horaIngreso: '', horaSalida: '' });
    _tareosCache = [{ id: 'm0', fecha: obtenerFechaHoy(), turno: 'Día', area: 'Mantenimiento', estado: 'Abierto', jornadaNormal: 8, creadoPor: 'admin', personal: [Pp('w3', 'TORRES LEON JUAN')] }];
    window.__ids = () => obtenerTareos().find(t => t.id === 'm0').personal.map(p => p.nombre);
    tareoActualId = 'm0'; renderTareoFormulario(obtenerTareos().find(t => t.id === 'm0'));
    tareoAbrirAgregarPersonal(); tareoAgregarPersonalModo('nuevo');
  });
  const escribir = (nombre) => P.evaluate(n => { const i = document.getElementById('tan-nombre'); i.value = n; i.dispatchEvent(new Event('input')); document.getElementById('tan-dni').value = ''; }, nombre);
  const caja = () => P.evaluate(() => (document.getElementById('tan-parecidos') || {}).innerText || '');

  await montar();
  await escribir('EDGAR PENA');
  await P.evaluate(() => tareoAgregarPersonal());
  const c1 = await caja();
  ok(/¿Es alguna de estas personas\?/.test(c1) && /PEÑA RAMOS EDGAR JOSÉ/.test(c1), '«EDGAR PENA» muestra el aviso con la ficha completa');
  ok(!(await P.evaluate(() => window.__ids().includes('EDGAR PENA'))), 'mientras tanto no se agrega a nadie');
  ok(/7•+12/.test(c1) && !/70000012/.test(c1), 'el DNI se muestra oculto');
  if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + '/parecidos.png' });
  await P.evaluate(() => tareoAgregarPersonalUsarFicha('w1'));
  ok(await P.evaluate(() => window.__ids().includes('PEÑA RAMOS EDGAR JOSÉ') && !window.__ids().includes('EDGAR PENA')), '«Usar esta ficha» agrega la ficha existente, sin crear otra');
  ok(await P.evaluate(() => !document.querySelector('#modal-root .modal')), 'y cierra la ventana');

  await montar();
  await escribir('KAREN SANCHES');
  await P.evaluate(() => tareoAgregarPersonal());
  const c2 = await caja();
  ok(/SANCHEZ ORTIZ KAREN/.test(c2) && /Inactivo: pide a RRHH/.test(c2) && !/Usar esta ficha/.test(c2), 'un parecido inactivo se muestra sin botón «Usar esta ficha»');
  await P.evaluate(() => tareoAgregarPersonalEsOtra());
  ok(await P.evaluate(() => window.__alertas.some(a => /al menos 3 palabras/.test(a)) && !window.__ids().includes('KAREN SANCHES')), '«Es otra persona» con nombre corto pide apellidos y nombres completos');
  await escribir('SANCHES QUISPE KAREN LUZ');
  await P.evaluate(() => tareoAgregarPersonal());
  ok(/SANCHEZ ORTIZ KAREN/.test(await caja()), 'al cambiar el nombre vuelve a preguntar');
  await P.evaluate(() => tareoAgregarPersonalEsOtra());
  ok(await P.evaluate(() => window.__ids().includes('SANCHES QUISPE KAREN LUZ')), 'con el nombre completo y «Es otra persona» se agrega como personal nuevo');

  await montar();
  await escribir('JUAN TORRES');
  await P.evaluate(() => tareoAgregarPersonal());
  ok(/Ya está en este tareo/.test(await caja()), 'si el parecido ya está en el tareo, lo dice en vez de ofrecer el botón');

  await montar();
  await escribir('PEREZ GOMEZ LUIS');
  await P.evaluate(() => tareoAgregarPersonal());
  ok(await P.evaluate(() => window.__ids().includes('PEREZ GOMEZ LUIS')), 'sin parecidos se agrega directo, como antes');

  await H.cerrar();
  console.log(fallas ? fallas + ' falla(s)' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
