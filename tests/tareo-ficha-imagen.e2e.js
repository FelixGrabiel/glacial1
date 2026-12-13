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
    const Pp = (id, nombre, cargo, extra) => Object.assign({ id, trabajadorId: id, nombre, dni: '99887766', cargo, linea: 'Mtto', asistencia: 'Asistió', horaIngreso: '07:00', horaSalida: '15:00', horasTrabajadas: 8, registradoEn: new Date().toISOString(), registradoPor: 'Supervisor Prueba' }, extra || {});
    _workersCache = [];
    _tareosCache = [
      { id: 'tq1', fecha: hoy, turno: 'Día', area: 'Maquinistas', estado: 'Abierto', jornadaNormal: 8, horaProgramadaIngreso: '07:00', personal: [Pp('m1', 'Mario Prueba', 'Maquinista', { horaIngreso: '07:20', tardanzaMinutos: 20 })] },
      { id: 'tm1', fecha: hoy, turno: 'Día', area: 'Mantenimiento', estado: 'Abierto', jornadaNormal: 8, personal: [Pp('s1', 'Sara Ficticia', 'Supervisor de Mantenimiento'), Pp('t1', 'Tito Ejemplo', 'Técnico electricista')] },
      /* días anteriores del mes para el técnico (y uno del mes pasado que no debe salir) */
      ...[1, 2, 3, 40].map(d => { const f = new Date(hoy + 'T12:00:00'); f.setDate(f.getDate() - d); return { id: 'tx' + d, fecha: f.toISOString().slice(0, 10), turno: 'Noche', area: 'Mantenimiento', estado: 'Cerrado', jornadaNormal: 8, personal: [Pp('t1', 'Tito Ejemplo', 'Técnico electricista', { horaIngreso: '19:00', salidaRefrigerio: '00:00', retornoRefrigerio: '01:00', horaSalida: '07:00', horasTrabajadas: 12 })] }; }),
      { id: 'tp1', fecha: hoy, turno: 'Día', area: 'Producción', estado: 'Abierto', jornadaNormal: 8, personal: [Pp('p1', 'Pepe Inventado', 'Operario', { linea: 'PET1' })] }
    ];
  }, [hoy]);

  const abrir = (clave, id) => P.evaluate(([c, i]) => { tareoAbrirFicha(c, i); return !!document.querySelector('#modal-root [data-ficha-img="compartir"]') && !!document.querySelector('#modal-root [data-ficha-img="descargar"]'); }, [clave, id]);

  ok(await abrir('m1', 'tq1'), 'Maquinistas: la ficha muestra «Compartir por WhatsApp» y «Descargar imagen»');
  const dm = await P.evaluate(() => glacialTareoFichaImagen.datos());
  ok(dm.badge === 'Mtto · Maquinistas', 'Maquinistas: insignia «Mtto · Maquinistas»');
  ok(dm.turno && dm.turno.tarde && /20 min/.test(dm.turno.tardanza) && dm.turno.programada === '07:00', 'Maquinistas: tardanza 20 min en rojo y hora programada 07:00');
  ok(dm.resumen.length === 12 && dm.dias.length === 1, 'Resumen con 12 casillas y detalle por día');
  ok(!JSON.stringify(dm).includes('99887766'), 'La imagen no lleva el DNI');
  const img = await P.evaluate(() => { const c = glacialTareoFichaImagen.canvas(); return { w: c.width, h: c.height, url: c.toDataURL('image/png') }; });
  ok(img.w === 1640 && img.h > 500 && img.h < 1000, `Se genera el PNG (${img.w}×${img.h})`);
  if (process.env.GLX_CAPTURAS) { fs.mkdirSync(process.env.GLX_CAPTURAS, { recursive: true }); fs.writeFileSync(path.join(process.env.GLX_CAPTURAS, 'ficha-tareo-imagen.png'), Buffer.from(img.url.split(',')[1], 'base64')); await P.screenshot({ path: path.join(process.env.GLX_CAPTURAS, 'ficha-tareo-modal.png') }); }

  ok(await abrir('s1', 'tm1'), 'Mantenimiento (supervisor): aparecen los botones');
  ok((await P.evaluate(() => glacialTareoFichaImagen.datos().badge)) === 'Mtto · Supervisores', 'Supervisor: insignia «Mtto · Supervisores»');
  ok(await abrir('t1', 'tm1'), 'Mantenimiento (técnico): aparecen los botones');
  ok((await P.evaluate(() => glacialTareoFichaImagen.datos().badge)) === 'Mtto · Técnicos', 'Técnico: insignia «Mtto · Técnicos»');

  /* Como lo abre el supervisor desde la lista (sin elegir un turno): igual sale el detalle día por día del mes */
  await abrir('t1', null);
  const dt = await P.evaluate(() => glacialTareoFichaImagen.datos());
  const mesHoy = hoy.slice(0, 7);
  const esperados = await P.evaluate(([m]) => _tareosCache.filter(t => t.fecha.startsWith(m) && t.personal.some(p => p.trabajadorId === 't1')).length, [mesHoy]);
  ok(dt.dias.length === esperados && esperados >= 2, `Detalle por día: ${dt.dias.length} registros del mes (sin el del mes pasado)`);
  ok(dt.dias.map(d => d.fecha.slice(-5).split('/').reverse().join('')).join() === dt.dias.map(d => d.fecha.slice(-5).split('/').reverse().join('')).sort().join(), 'Detalle por día: ordenado del día 1 en adelante');
  ok(dt.dias.every(d => d.horas && d.extras) && !!dt.totalHoras && !!dt.totalExtras, 'Detalle por día: cada día con horas y extras, y fila de total del mes');
  ok(dt.dias.filter(d => d.turno === 'Noche').every(d => d.refrigerio === '00:00–01:00') && dt.dias.find(d => d.turno === 'Día').refrigerio === '—', 'Detalle por día: hora de refrigerio de cada día (salida–retorno)');
  ok(dt.totalTard === '—', 'Total del mes: sin tardanzas muestra «—»');
  if (process.env.GLX_CAPTURAS) { const u = await P.evaluate(() => glacialTareoFichaImagen.canvas().toDataURL('image/png')); fs.writeFileSync(path.join(process.env.GLX_CAPTURAS, 'ficha-tareo-imagen-mes.png'), Buffer.from(u.split(',')[1], 'base64')); }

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
