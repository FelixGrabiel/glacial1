/* Tareo de Mantenimiento: QUITAR y AGREGAR personal con alcance (solo este tareo · desde una fecha · todos los tareos), en navegador real.
   Uso: GLX_LIBS=/ruta node tests/tareo-quitar-agregar.e2e.js (no forma parte de las pruebas rápidas). GLX_CAPTURAS=/carpeta guarda capturas. */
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
    const dia = d => { const f = new Date(obtenerFechaHoy() + 'T00:00:00'); f.setDate(f.getDate() + d); return f.toISOString().slice(0, 10); };
    const Pp = (id, nom, extra) => Object.assign({ id, trabajadorId: id, nombre: nom, dni: '4000' + id.replace(/\D/g, '').padStart(4, '0'), cargo: 'Técnico', linea: 'Mtto', asistencia: '', horaIngreso: '', horaSalida: '' }, extra || {});
    const mk = (id, area, turno, d, pers) => ({ id, fecha: dia(d), turno, area, estado: 'Abierto', jornadaNormal: 8, creadoPor: 'admin', personal: pers });
    const juan = x => Pp('t1', 'Juan Torres', x);
    _workersCache = [{ id: 'w9', nombre: 'Zoe Nueva', dni: '47000001', cargo: 'Técnico', estado: 'Activo', area: 'Mantenimiento' }];
    _tareosCache = [
      mk('m-2', 'Mantenimiento', 'Día', -2, [juan({ asistencia: 'Asistió', horaIngreso: '07:00', horaSalida: '15:00' }), Pp('t2', 'Kevin Ruiz')]),
      mk('m-1', 'Mantenimiento', 'Día', -1, [juan(), Pp('t2', 'Kevin Ruiz')]),
      mk('m0', 'Mantenimiento', 'Día', 0, [juan({ asistencia: 'Asistió', horaIngreso: '07:00' }), Pp('t2', 'Kevin Ruiz')]),
      mk('m0n', 'Mantenimiento', 'Noche', 0, [juan(), Pp('t2', 'Kevin Ruiz')]),
      mk('m1', 'Mantenimiento', 'Día', 1, [juan(), Pp('t2', 'Kevin Ruiz')]),
      mk('p0', 'Producción', 'Día', 0, [juan({ area: 'Producción' }), Pp('t3', 'Luis Prado')])
    ];
    window.__dia = dia; window.__ids = (id) => obtenerTareos().find(t => t.id === id).personal.map(p => p.nombre);
    tareoActualId = 'm0'; renderTareoFormulario(obtenerTareos().find(t => t.id === 'm0'));
  });
  const tiene = (id, nombre) => P.evaluate(([id, nombre]) => window.__ids(id).includes(nombre), [id, nombre]);
  const abrirQuitar = () => P.evaluate(() => { tareoActualId = 'm0'; const t = tareoObtenerActual(); const k = TareoEd.clavesUnicas(t.personal)[t.personal.findIndex(p => p.nombre === 'Juan Torres')]; TareoEd.quitarPersonal(k); });

  /* ---------- Quitar: la ventana ---------- */
  await montar();
  ok(await P.evaluate(() => !!document.querySelector('.tar2-quitar')), 'el tareo de Mantenimiento muestra «✕ Quitar» en cada fila');
  await abrirQuitar();
  ok(await P.evaluate(() => !!document.querySelector('#modal-root .modal') && /Quitar a Juan Torres/.test(document.querySelector('#modal-root h3').innerText)), 'Quitar abre una ventana con el nombre de la persona (ya no son dos confirmaciones sueltas)');
  ok(await P.evaluate(() => [...document.querySelectorAll('#modal-root input[name=tar2-qm-alcance]')].map(i => i.value).join()) === 'este,desde,todos', 'tres opciones: solo este tareo, desde una fecha y todos los tareos');
  ok(await P.evaluate(() => document.querySelector('#modal-root input[name=tar2-qm-alcance]:checked').value) === 'este' && /Solo este tareo|este tareo/i.test(await P.evaluate(() => document.getElementById('tar2-qm-resumen').innerText)), 'por defecto: solo este tareo');
  ok(await P.evaluate(() => /asistencia u horas registradas/.test(document.querySelector('#modal-root').innerText)), 'avisa que la persona tiene marcaciones en este tareo');
  await P.evaluate(() => { const r = document.querySelector('#modal-root input[value=desde]'); r.checked = true; TareoEd.qmAlcance('desde'); });
  const dm1 = await P.evaluate(() => window.__dia(-1));
  await P.evaluate(d => { const f = document.getElementById('tar2-qm-fecha'); f.value = d; TareoEd.qmFecha(d); }, dm1);
  const res = await P.evaluate(() => document.getElementById('tar2-qm-resumen').innerText);
  ok(/4 tareos/.test(res) && /1 tienen asistencia/.test(res), 'vista previa «desde ayer»: 4 tareos (ayer, hoy día, hoy noche y mañana) y 1 con marcaciones: ' + res);
  ok(await P.evaluate(() => document.getElementById('tar2-qm-confirma-fila').hidden === false), 'aparece la casilla de confirmación porque se perderían marcaciones');
  if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + '/quitar-ventana.png' });
  await P.evaluate(() => TareoEd.qmConfirmar());
  ok(await P.evaluate(() => window.__alertas.some(a => /casilla/.test(a))) && await tiene('m0', 'Juan Torres'), 'sin marcar la casilla no se quita nada y avisa');
  await P.evaluate(() => { document.getElementById('tar2-qm-confirma').checked = true; TareoEd.qmConfirmar(); });
  ok(!(await tiene('m0', 'Juan Torres')) && !(await tiene('m-1', 'Juan Torres')) && !(await tiene('m0n', 'Juan Torres')) && !(await tiene('m1', 'Juan Torres')), 'desde ayer: sale de ayer, hoy (día y noche) y mañana');
  ok(await tiene('m-2', 'Juan Torres'), 'antes de la fecha elegida (anteanoche) NO se toca');
  ok(await tiene('p0', 'Juan Torres') && await tiene('m0', 'Kevin Ruiz'), 'otra área (Producción) y otras personas NO se tocan');
  const ent = await P.evaluate(() => obtenerTareos().find(t => t.id === 'm0').personalExcluido[0]);
  ok(ent && ent.permanente && ent.desde === (await P.evaluate(() => window.__dia(-1))) && ent.alcance === 'desde' && ent.por, 'queda la exclusión con la fecha elegida, el alcance y quién la hizo');
  ok(await P.evaluate(() => window.__alertas.some(a => /de 4 tareos/.test(a))), 'avisa cuántos tareos se tocaron');
  // un tareo NUEVO de Mantenimiento desde esa fecha tampoco la trae
  ok(await P.evaluate(() => { const f = TareoEd.filtroExclusion({ id: '', area: 'Mantenimiento', fecha: window.__dia(3) }); return f(obtenerTareos().find(t => t.id === 'm-2').personal.find(p => p.nombre === 'Juan Torres')); }), 'los tareos que se creen después (desde esa fecha) tampoco la incluyen');
  ok(await P.evaluate(() => { const f = TareoEd.filtroExclusion({ id: '', area: 'Mantenimiento', fecha: window.__dia(-5) }); return !f(obtenerTareos().find(t => t.id === 'm-2').personal.find(p => p.nombre === 'Juan Torres')); }), '…pero fechas anteriores a la elegida no');

  /* ---------- Quitar: todos los tareos + tareo cerrado ---------- */
  await montar();
  await abrirQuitar();
  await P.evaluate(() => { document.querySelector('#modal-root input[value=todos]').checked = true; TareoEd.qmAlcance('todos'); });
  const r2 = await P.evaluate(() => document.getElementById('tar2-qm-resumen').innerText);
  ok(/4 tareos/.test(r2) && /1 cerrado/.test(r2), '«todos»: cuenta los tareos que se pueden modificar y avisa del cerrado (el de hace 2 días lo bloquea el sistema): ' + r2);
  await P.evaluate(() => { document.getElementById('tar2-qm-confirma').checked = true; TareoEd.qmConfirmar(); });
  ok(!(await tiene('m-1', 'Juan Torres')) && !(await tiene('m0', 'Juan Torres')) && !(await tiene('m0n', 'Juan Torres')) && !(await tiene('m1', 'Juan Torres')), '«todos»: sale de ayer, de hoy (día y noche) y de mañana');
  ok(await tiene('m-2', 'Juan Torres'), 'el tareo cerrado por el sistema (hace 2 días) NO se modifica, aunque se pidió «todos»');
  ok(await tiene('p0', 'Juan Torres'), 'Producción no se toca');
  ok(await P.evaluate(() => /cerrado/.test(window.__alertas.join(' '))), 'el aviso final menciona el tareo cerrado');

  /* ---------- Quitar: solo este tareo ---------- */
  await montar(); await abrirQuitar();
  await P.evaluate(() => TareoEd.qmConfirmar());
  ok(!(await tiene('m0', 'Juan Torres')) && await tiene('m-1', 'Juan Torres') && await tiene('m1', 'Juan Torres') && await tiene('m0n', 'Juan Torres'), '«solo este tareo»: se quita de aquí y sigue en los demás');
  ok(await P.evaluate(() => obtenerTareos().find(t => t.id === 'm0').personalExcluido[0].permanente === false), '«solo este tareo» no queda como permanente');

  /* ---------- Agregar ---------- */
  await montar();
  await P.evaluate(() => { tareoActualId = 'm0'; tareoAbrirAgregarPersonal(); });
  ok(await P.evaluate(() => !!document.querySelector('#modal-root input[name=tan-alcance][value=desde]')), 'Agregar personal ofrece «solo este tareo» o «desde una fecha en adelante»');
  const dm2 = await P.evaluate(() => window.__dia(-1));
  await P.evaluate(d => { document.querySelector('#modal-root input[value=desde]').checked = true; tareoAgregarPersonalAlcance('desde'); document.getElementById('tan-desde').value = d; tareoAgregarPersonalFecha(d); tareoAgregarPersonalTurnos('ambos'); }, dm2);
  const txt = await P.evaluate(() => document.getElementById('tan-alcance-texto').innerText);
  ok(/3 tareos más/.test(txt) && /ambos turnos/.test(txt) && !/cerrado/.test(txt) && /tareos que se creen después/.test(txt), 'vista previa: este tareo y 3 más (ayer, hoy noche y mañana) en ambos turnos: ' + txt);
  if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + '/agregar-ventana.png' });
  await P.evaluate(() => { document.getElementById('tareo-agregar-select').value = 'w9'; tareoAgregarPersonal(); });
  ok(await tiene('m0', 'Zoe Nueva') && await tiene('m-1', 'Zoe Nueva') && await tiene('m0n', 'Zoe Nueva') && await tiene('m1', 'Zoe Nueva'), 'desde ayer: se agrega en ayer, hoy (día y noche) y mañana');
  ok(!(await tiene('m-2', 'Zoe Nueva')) && !(await tiene('p0', 'Zoe Nueva')), 'antes de la fecha y en Producción no se agrega');
  ok(await P.evaluate(() => ['m0', 'm-1', 'm0n', 'm1'].every(id => obtenerTareos().find(t => t.id === id).personal.filter(p => p.nombre === 'Zoe Nueva').length === 1)), 'sin duplicados');
  ok(await P.evaluate(() => { const p = obtenerTareos().find(t => t.id === 'm1').personal.find(x => x.nombre === 'Zoe Nueva'); return p.agregadoManual === true && !p.asistencia; }), 'queda marcada como agregada a mano y pendiente de registrar');
  /* ---------- Agregar «desde una fecha»: también los tareos que se creen DESPUÉS (28/12/2026) ---------- */
  await montar();
  const nuevoDesde = (nombre, dni, turnos) => P.evaluate(([nombre, dni, turnos]) => {
    tareoActualId = 'm0'; tareoAbrirAgregarPersonal(); tareoAgregarPersonalModo('nuevo');
    document.getElementById('tan-nombre').value = nombre; document.getElementById('tan-dni').value = dni;
    const reg = document.getElementById('tan-registrar'); if (reg) reg.checked = false;   // no está en Trabajadores ni en ninguna rotación
    tareoAgregarPersonalAlcance('desde'); tareoAgregarPersonalFecha(window.__dia(-1)); tareoAgregarPersonalTurnos(turnos);
    tareoAgregarPersonal();
  }, [nombre, dni, turnos]);
  await nuevoDesde('PEÑA RIOS ANA LUCIA', '48000001', 'ambos');
  await nuevoDesde('SANCHEZ DIAZ PEDRO', '48000002', 'este');
  const nombresNuevo = (d, turno) => P.evaluate(([d, turno]) => crearPersonalTareo(window.__dia(d), turno, 'Mantenimiento').map(p => p.nombre), [d, turno]);
  ok((await nombresNuevo(3, 'Día')).includes('PEÑA RIOS ANA LUCIA') && (await nombresNuevo(3, 'Noche')).includes('PEÑA RIOS ANA LUCIA'), 'un tareo creado DESPUÉS (en 3 días) la incluye, en ambos turnos');
  ok((await nombresNuevo(3, 'Día')).includes('SANCHEZ DIAZ PEDRO') && !(await nombresNuevo(3, 'Noche')).includes('SANCHEZ DIAZ PEDRO'), '«solo turno Día»: solo los tareos nuevos de Día');
  ok(!(await nombresNuevo(-3, 'Día')).includes('PEÑA RIOS ANA LUCIA'), 'antes de la fecha elegida no se incluye');
  ok(!(await P.evaluate(() => crearPersonalTareo(window.__dia(3), 'Día', 'Producción').some(p => p.nombre === 'PEÑA RIOS ANA LUCIA'))), 'otra área no la recibe');
  ok(await P.evaluate(() => { const p = crearPersonalTareo(window.__dia(3), 'Día', 'Mantenimiento').find(x => x.nombre === 'PEÑA RIOS ANA LUCIA'); return p && p.agregadoManual === true && p.dni === '48000001' && !p.asistencia; }), 'llega como agregada a mano, con su DNI y pendiente de registrar');
  ok(await P.evaluate(() => { const e = obtenerTareos().find(t => t.id === 'm0').personalExcluido.find(x => x.nombre === 'SANCHEZ DIAZ PEDRO'); return e && e.incluir && !e.activa && e.permanente && e.turno === 'Día' && e.desde === window.__dia(-1); }), 'la regla queda guardada en el tareo donde se agregó (fecha, turno, sin excluir)');
  ok(await P.evaluate(() => !/PEÑA RIOS ANA LUCIA/.test((document.getElementById('tareo-quitados') || {}).innerText || '')), 'la regla no aparece en «Personal quitado de este tareo»');
  // Un tareo que ya existía pero no la tenía (p. ej. creado en otro equipo) la recibe al abrirse.
  ok(await P.evaluate(() => {
    const t = { id: 'm2', fecha: window.__dia(2), turno: 'Noche', area: 'Mantenimiento', estado: 'Abierto', jornadaNormal: 8, personal: [] };
    const n = TareoEd.aplicarInclusiones(t);
    return n === 1 && t.personal.length === 1 && t.personal[0].nombre === 'PEÑA RIOS ANA LUCIA' && TareoEd.aplicarInclusiones(t) === 0;
  }), 'un tareo existente sin ella la recibe una sola vez (Noche: solo la de ambos turnos)');
  // Quitar después «desde una fecha» gana sobre la regla de incluir (la acción más nueva).
  await P.evaluate(() => { tareoActualId = 'm1'; const t = tareoObtenerActual(); const k = TareoEd.clavesUnicas(t.personal)[t.personal.findIndex(p => p.nombre === 'PEÑA RIOS ANA LUCIA')]; TareoEd.ejecutarQuitar(k, { alcance: 'desde', desde: window.__dia(1) }); });
  ok(!(await nombresNuevo(3, 'Día')).includes('PEÑA RIOS ANA LUCIA') && (await nombresNuevo(0, 'Día')).includes('PEÑA RIOS ANA LUCIA'), 'si después se quita «desde mañana», los tareos nuevos desde mañana ya no la traen, y los de antes sí');
  ok((await nombresNuevo(3, 'Día')).includes('SANCHEZ DIAZ PEDRO'), 'quitar a una persona no afecta la regla de otra');
  // «solo este tareo» (comportamiento anterior)
  await montar();
  await P.evaluate(() => { tareoActualId = 'm0'; tareoAbrirAgregarPersonal(); document.getElementById('tareo-agregar-select').value = 'w9'; tareoAgregarPersonal(); });
  ok(await tiene('m0', 'Zoe Nueva') && !(await tiene('m-1', 'Zoe Nueva')) && !(await tiene('m1', 'Zoe Nueva')), '«solo este tareo»: se agrega únicamente aquí (comportamiento anterior)');
  /* ---------- Agregar: buscador de «Ya registrado» ---------- */
  await montar();
  await P.evaluate(() => {
    _workersCache.push({ id: 'w10', nombre: 'Ana María Peña', dni: '47000002', cargo: 'Técnico electricista', estado: 'Activo', area: 'Mantenimiento' },
      { id: 'w11', nombre: 'Bruno Díaz', dni: '47000003', cargo: 'Técnico', estado: 'Activo', area: 'Mantenimiento' });
    tareoActualId = 'm0'; tareoAbrirAgregarPersonal();
  });
  const opciones = () => P.evaluate(() => [...document.querySelectorAll('#tareo-agregar-select option')].map(o => o.textContent.split(' — ')[0]));
  ok(await P.evaluate(() => document.activeElement && document.activeElement.id === 'tareo-agregar-buscar'), 'el buscador aparece y queda listo para escribir');
  ok((await opciones()).length === 3, 'sin texto muestra a todos los disponibles');
  await P.fill('#tareo-agregar-buscar', 'pena ana');
  ok(JSON.stringify(await opciones()) === '["Ana María Peña"]', 'busca por nombre sin tildes, sin mayúsculas y en cualquier orden');
  ok(/1 de 3/.test(await P.evaluate(() => document.getElementById('tareo-agregar-conteo').innerText)), 'el conteo dice cuántos coinciden');
  await P.fill('#tareo-agregar-buscar', '47000003');
  ok(JSON.stringify(await opciones()) === '["Bruno Díaz"]', 'busca por DNI');
  await P.fill('#tareo-agregar-buscar', 'electricista');
  ok(JSON.stringify(await opciones()) === '["Ana María Peña"]', 'busca por cargo');
  await P.evaluate(() => tareoAgregarPersonal());
  ok(await tiene('m0', 'Ana María Peña') && !(await tiene('m0', 'Bruno Díaz')), 'agrega a la persona encontrada');
  await P.evaluate(() => { tareoAbrirAgregarPersonal(); });
  await P.fill('#tareo-agregar-buscar', 'nadie así');
  ok(await P.evaluate(() => /Sin coincidencias/.test(document.getElementById('tareo-agregar-select').innerText)), 'sin coincidencias lo dice');
  const antes = await P.evaluate(() => obtenerTareos().find(t => t.id === 'm0').personal.length);
  await P.evaluate(() => tareoAgregarPersonal());
  ok(await P.evaluate(n => obtenerTareos().find(t => t.id === 'm0').personal.length === n && window.__alertas.some(a => /Elige un trabajador/.test(a)), antes), 'sin coincidencias no agrega a nadie y avisa');
  // El guardado en la nube es un simulador sin respuesta en esta prueba (error conocido del propio simulador); cualquier otro error sí cuenta.
  const errores = D.errores.filter(e => !/error guardando \(validacion\)/.test(e));
  ok(errores.length === 0, 'sin errores de consola' + (errores.length ? ' → ' + errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar(); console.log(fallas ? '\n' + fallas + ' FALLAS' : '\nTodo bien'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
