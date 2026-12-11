/* Ficha de Tareo como imagen para WhatsApp: solo Mtto (supervisores/técnicos) y Maquinistas; sin DNI.
   Uso: GLX_LIBS=/ruta node tests/tareo-ficha-imagen.e2e.js  (GLX_CAPTURAS=/dir guarda la imagen generada). */
'use strict';
const fs = require('fs'), path = require('path');
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };

(async () => {
  const H = await iniciar();
  const D = await H.abrir(1200, 900); const P = D.page;
  const hoy = await P.evaluate(() => obtenerFechaHoy());
  await P.evaluate(([hoy]) => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false; window._recordsReady = true;
    const Pp = (id, nombre, cargo, extra) => Object.assign({ id, trabajadorId: id, nombre, dni: '99887766', cargo, linea: 'Mtto', asistencia: 'Asistió', horaIngreso: '07:00', horaSalida: '15:00', registradoEn: new Date().toISOString(), registradoPor: 'Supervisor Prueba' }, extra || {});
    _workersCache = [];
    _tareosCache = [
      { id: 'tq1', fecha: hoy, turno: 'Día', area: 'Maquinistas', estado: 'Abierto', jornadaNormal: 8, horaProgramadaIngreso: '07:00', personal: [Pp('m1', 'Mario Prueba', 'Maquinista', { horaIngreso: '07:20', tardanzaMinutos: 20 })] },
      { id: 'tm1', fecha: hoy, turno: 'Día', area: 'Mantenimiento', estado: 'Abierto', jornadaNormal: 8, personal: [Pp('s1', 'Sara Ficticia', 'Supervisor de Mantenimiento'), Pp('t1', 'Tito Ejemplo', 'Técnico electricista')] },
      { id: 'tp1', fecha: hoy, turno: 'Día', area: 'Producción', estado: 'Abierto', jornadaNormal: 8, personal: [Pp('p1', 'Pepe Inventado', 'Operario', { linea: 'PET1' })] }
    ];
  }, [hoy]);

  const abrir = (clave, id) => P.evaluate(([c, i]) => { tareoAbrirFicha(c, i); return !!document.querySelector('#modal-root [data-ficha-img="compartir"]') && !!document.querySelector('#modal-root [data-ficha-img="descargar"]'); }, [clave, id]);

  ok(await abrir('m1', 'tq1'), 'Maquinistas: la ficha muestra «Compartir por WhatsApp» y «Descargar imagen»');
  const dm = await P.evaluate(() => glacialTareoFichaImagen.datos());
  ok(dm.badge === 'Mtto · Maquinistas', 'Maquinistas: insignia «Mtto · Maquinistas»');
  ok(dm.turno && dm.turno.tarde && /20 min/.test(dm.turno.tardanza) && dm.turno.programada === '07:00', 'Maquinistas: tardanza 20 min en rojo y hora programada 07:00');
  ok(dm.resumen.length === 12 && dm.ultimos.length === 1, 'Resumen con 12 casillas y últimos registros');
  ok(!JSON.stringify(dm).includes('99887766'), 'La imagen no lleva el DNI');
  const img = await P.evaluate(() => { const c = glacialTareoFichaImagen.canvas(); return { w: c.width, h: c.height, url: c.toDataURL('image/png') }; });
  ok(img.w === 1440 && img.h > 1000, `Se genera el PNG (${img.w}×${img.h})`);
  if (process.env.GLX_CAPTURAS) { fs.mkdirSync(process.env.GLX_CAPTURAS, { recursive: true }); fs.writeFileSync(path.join(process.env.GLX_CAPTURAS, 'ficha-tareo-imagen.png'), Buffer.from(img.url.split(',')[1], 'base64')); await P.screenshot({ path: path.join(process.env.GLX_CAPTURAS, 'ficha-tareo-modal.png') }); }

  ok(await abrir('s1', 'tm1'), 'Mantenimiento (supervisor): aparecen los botones');
  ok((await P.evaluate(() => glacialTareoFichaImagen.datos().badge)) === 'Mtto · Supervisores', 'Supervisor: insignia «Mtto · Supervisores»');
  ok(await abrir('t1', 'tm1'), 'Mantenimiento (técnico): aparecen los botones');
  ok((await P.evaluate(() => glacialTareoFichaImagen.datos().badge)) === 'Mtto · Técnicos', 'Técnico: insignia «Mtto · Técnicos»');

  ok(!(await abrir('p1', 'tp1')), 'Producción: la ficha NO muestra los botones (queda como estaba)');
  ok(await P.evaluate(() => /Ficha de Tareo/.test(document.querySelector('#modal-root').innerText)), 'Producción: la ficha sigue abriendo igual');

  /* Descargar: sin navigator.share cae a descarga */
  await abrir('t1', 'tm1');
  const [dl] = await Promise.all([P.waitForEvent('download', { timeout: 5000 }).catch(() => null), P.evaluate(() => glacialTareoFichaImagen.compartir())]);
  ok(!!dl && /^ficha-tareo-tito-ejemplo-.*\.png$/.test(dl.suggestedFilename()), 'Sin «compartir» en el equipo: descarga la imagen ' + (dl ? dl.suggestedFilename() : ''));

  ok(D.errores.length === 0, 'Sin errores de JavaScript' + (D.errores.length ? ': ' + D.errores.join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo OK');
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
