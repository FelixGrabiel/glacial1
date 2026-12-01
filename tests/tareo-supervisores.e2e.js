/* Supervisores en el Tareo de Producción (49f), en navegador real: salen de la rotación de supervisores publicada y entran también en el
   Tareo ya creado al abrirlo (sin perder lo marcado). Nombres ficticios.
   Uso: GLX_LIBS=/ruta node tests/tareo-supervisores.e2e.js (GLX_CAPTURAS=/carpeta guarda capturas). */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };

(async () => {
  const H = await iniciar();
  for (const [ancho, alto] of [[1300, 900], [390, 844]]) {
    const D = await H.abrir(ancho, alto); const P = D.page;
    const r = await P.evaluate(() => {
      document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
      state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false; window._recordsReady = true;
      window.alert = () => {}; window.confirm = () => true;
      const hoy = obtenerFechaHoy(), C = window.glacialConvocatoria, lunes = C.lunesDe(hoy);
      _workersReady = true;
      _workersCache = [
        { id: 'w1', nombre: 'PEREZ SOTO ANA MARIA', cargo: 'SUPERVISOR DE PRODUCCION', dni: '10000001', estado: 'Activo', area: 'Producción' },
        { id: 'w2', nombre: 'TORRES VEGA JOSE', cargo: 'SUPERVISOR DE PRODUCCION', dni: '10000002', estado: 'Activo', area: 'Producción' },
        { id: 'w3', nombre: 'QUISPE ROJAS LUIS', cargo: 'SUPERVISOR DE PRODUCCION JR', dni: '10000003', estado: 'Activo', area: 'Producción' },
        { id: 'o1', nombre: 'OPERARIO UNO', cargo: 'OPERARIO', dni: '20000001', estado: 'Activo', area: 'Producción' },
        { id: 'o2', nombre: 'OPERARIO DOS', cargo: 'OPERARIO', dni: '20000002', estado: 'Activo', area: 'Producción' }];
      const usuarios = [{ username: 'anaperez', nombre: 'Ana Pérez', rol: 'Supervisor' }, { username: 'josetorres', nombre: 'Jose Torres', rol: 'Supervisor' }, { username: 'luisquispe', nombre: 'Luis Quispe', rol: 'Supervisor' }];
      window.loadUsers = () => usuarios;
      const dias = Array.from({ length: 7 }, (_, i) => C.sumarDias(lunes, i));
      const cel = t => Object.fromEntries(dias.map(f => [f, { estado: t, turno: t, inicio: t === 'INTERMEDIO' ? '14:00' : t === 'NOCHE' ? '22:00' : '07:00', fin: t === 'INTERMEDIO' ? '22:00' : t === 'NOCHE' ? '07:00' : '15:00' }]));
      const rotSup = { id: 'ROT-SUP-' + lunes, tipo: 'SUPERVISORES', desde: lunes, hasta: dias[6], estado: 'PUBLICADA', publicadaEn: 1, excepciones: [],
        detalles: [{ username: 'anaperez', dias: cel('DÍA') }, { username: 'josetorres', dias: cel('INTERMEDIO') }, { username: 'luisquispe', dias: cel('NOCHE') }] };
      window.loadRotaciones = () => [rotSup];
      // convocatoria publicada con los dos operarios en el equipo de día
      const eq = C.equiposDe([{ id: 'pet', nombre: 'Equipo PET', columna: 'DÍA', turnoBase: 'DÍA', inicio: '07:00', fin: '19:00', minimo: 1, orden: 1, activo: true }]);
      window.glacialConvocatoriaTareo.recordar(lunes, { semana: lunes, estado: 'PUBLICADA', version: 1, asignaciones: [
        { id: 1, trabajadorId: 'o1', nombre: 'OPERARIO UNO', equipoId: 'pet', columna: 'DÍA', orden: 1 }, { id: 2, trabajadorId: 'o2', nombre: 'OPERARIO DOS', equipoId: 'pet', columna: 'DÍA', orden: 2 }] }, eq);
      const dia = obtenerPersonalPorRotacion(hoy, 'Día').personal, noche = obtenerPersonalPorRotacion(hoy, 'Noche').personal;
      // Tareo de hoy ya creado ANTES del arreglo (solo operarios, uno ya marcado)
      const nueva = (id, nom, x) => Object.assign(tareoNuevaPersona({ id, trabajadorId: id, nombre: nom, dni: '', cargo: 'OPERARIO', linea: 'Equipo PET' }, 'Producción'), x || {});
      _tareosCache = [{ id: 'TAR-PRO-' + hoy + '-D', fecha: hoy, turno: 'Día', area: 'Producción', estado: 'Abierto', jornadaNormal: 8, creadoPor: 'admin',
        personal: [nueva('o1', 'OPERARIO UNO', { asistencia: 'Asistió', horaIngreso: '07:02' }), nueva('o2', 'OPERARIO DOS')] }];
      const t = tareoSincronizarConRotacion(obtenerTareos()[0]);
      tareoActualId = t.id; renderTareoFormulario(t);
      const ana = t.personal.find(p => /PEREZ/.test(p.nombre)), jose = t.personal.find(p => /TORRES/.test(p.nombre)), uno = t.personal.find(p => p.nombre === 'OPERARIO UNO');
      return { dia: dia.map(p => p.nombre), noche: noche.map(p => p.nombre), n: t.personal.length,
        ana: ana && [ana.linea, ana.horaProgramadaIngreso, ana.dni].join('|'), jose: jose && [jose.horarioRotacion, jose.horaProgramadaIngreso, jose.horaProgramadaSalida].join('|'),
        uno: uno && [uno.asistencia, uno.horaIngreso].join('|'), texto: document.body.innerText };
    });
    ok(r.dia.length === 4 && r.dia.includes('PEREZ SOTO ANA MARIA') && r.dia.includes('TORRES VEGA JOSE') && !r.dia.includes('QUISPE ROJAS LUIS'), `${ancho}px · Tareo de Día: 2 operarios de la convocatoria + supervisora de día + supervisor intermedio (${r.dia.join(', ')})`);
    ok(r.noche.length === 1 && r.noche[0] === 'QUISPE ROJAS LUIS', `${ancho}px · Tareo de Noche: el supervisor de noche`);
    ok(r.n === 4 && r.ana === 'Supervisión|07:00|10000001' && r.jose === 'Intermedio|14:00|22:00', `${ancho}px · el Tareo ya creado suma a los supervisores con línea «Supervisión», DNI y horario (${r.ana} · ${r.jose})`);
    ok(r.uno === 'Asistió|07:02', `${ancho}px · lo ya marcado se conserva (Operario Uno: Asistió 07:02)`);
    ok(/PEREZ SOTO ANA MARIA/.test(r.texto) && /TORRES VEGA JOSE/.test(r.texto), `${ancho}px · se ven en la pantalla del Tareo`);
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${ancho}px · sin desborde lateral`);
    if (process.env.GLX_CAPTURAS) await P.locator('table').filter({ hasText: 'TRABAJADOR' }).first().screenshot({ path: process.env.GLX_CAPTURAS + `/tareo-supervisores-${ancho}.png` });
    const errores = D.errores.filter(e => !/error guardando/.test(e));   // la prueba no tiene servidor: el guardado automático no puede confirmar
    ok(!errores.length, `${ancho}px · sin errores en la página` + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  }
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
