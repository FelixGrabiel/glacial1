/* Tareo de Maquinistas (06/12/2026) en el navegador real: entrada en Mantenimiento, lista de la Rotación maquinista,
   iniciar el tareo, «Agregar personal» (ya registrado y personal nuevo) y el aviso en el Tareo de Producción, que ya no lleva maquinistas.
   Uso: GLX_LIBS=/ruta node tests/tareo-maquinistas.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar(); const D = await H.abrir(1366, 1000); const P = D.page;
  await P.evaluate(() => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = { rol: 'Mantenimiento', puesto: 'Supervisor De Mantenimiento', nombre: 'Carla Ríos', username: 'carlarios', permisos: ['moduloMantenimiento', 'gestionar_tareo_mantenimiento', 'ver_tareo_mantenimiento', 'gestionar_rotacion_mantenimiento', 'gestionarPersonal'] };
    state.showWelcome = false; window._recordsReady = true; window.alert = m => { (window.__al = window.__al || []).push(String(m)); }; window.confirm = () => true;
    // La fecha de corte se fija en el pasado para probar con «hoy» (en producción: 07/12/2026).
    window.TAREO_MAQ_DESDE = '2000-01-01';
    const hoy = obtenerFechaHoy(); window.__hoy = hoy;
    window.rotacionMaquinistasDia = (f, t) => t === 'Día'
      ? { tieneRotacion: true, trabajan: [{ trabajadorId: 'w1', nombre: 'Ana Soplado', dni: '40000001', linea: 'PET1' }, { trabajadorId: 'w2', nombre: 'Beto Envase', dni: '40000002', linea: 'B7L' }], descansan: [{ trabajadorId: 'w3', nombre: 'Caro Paz', dni: '40000003', linea: 'PET2' }], intermedio: [] }
      : { tieneRotacion: true, trabajan: [], descansan: [], intermedio: [] };
    _workersCache = [{ id: 'w1', nombre: 'Ana Soplado', dni: '40000001', cargo: 'Maquinista', estado: 'Activo' }, { id: 'w2', nombre: 'Beto Envase', dni: '40000002', cargo: 'Maquinista', estado: 'Activo' },
      { id: 'w3', nombre: 'Caro Paz', dni: '40000003', cargo: 'Maquinista', estado: 'Activo' }, { id: 'w9', nombre: 'Eva Extra', dni: '40000009', cargo: 'Maquinista', estado: 'Activo' },
      { id: 'o1', nombre: 'Omar Operario', dni: '40000021', cargo: 'Operario de Producción', estado: 'Activo' },
      { id: 't1', nombre: 'Juan Torres', dni: '40000011', cargo: 'Técnico de Mantenimiento', estado: 'Activo', area: 'Mantenimiento' }];
    _tareosCache = [];
    // Sin servidor en la prueba: la «nube» del tareo trabaja sobre los tareos de la memoria (misma interfaz que TareoNube.modificar).
    TareoNube.modificar = async (ids, fn) => { const copia = x => JSON.parse(JSON.stringify(x)); const ctx = { obtener: id => { const t = _tareosCache.find(x => x.id === id); return t ? copia(t) : null; },
      guardar: t => { const i = _tareosCache.findIndex(x => x.id === t.id); if (i >= 0) _tareosCache[i] = t; else _tareosCache.push(t); } }; return fn(ctx); };
    renderSidebar();
  });
  // 1. Menú lateral
  const menu = await P.evaluate(() => { const b = document.getElementById('btn-tareo-maquinistas'); return b ? { visible: !b.hidden && getComputedStyle(b).display !== 'none', texto: b.textContent.trim() } : null; });
  ok(menu && menu.visible && /Tareo de maquinistas/.test(menu.texto), 'Mantenimiento › «Tareo de maquinistas» visible en el menú');
  await P.evaluate(() => goTareoMaquinistas());
  await P.waitForTimeout(300);
  const pantalla = await P.evaluate(() => ({ area: tareoAreaVista, texto: document.getElementById('main').innerText, activo: document.getElementById('btn-tareo-maquinistas').classList.contains('active'), mant: document.getElementById('btn-mantenimiento').classList.contains('active') }));
  ok(pantalla.area === 'Maquinistas' && pantalla.activo && !pantalla.mant, 'abre el tareo del área Maquinistas y marca su entrada del menú');
  ok(/Ana Soplado/.test(pantalla.texto) && /Beto Envase/.test(pantalla.texto), 'la tarjeta del turno Día lista a los maquinistas de la Rotación maquinista');
  if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + '/tmaq-1.png' });
  // 2. Iniciar el tareo
  await P.evaluate(() => tareoAbrir('Maquinistas', window.__hoy, 'Día'));
  await P.waitForTimeout(300);
  let t = await P.evaluate(() => obtenerTareos().find(x => x.area === 'Maquinistas'));
  ok(t && t.id === 'TAR-MAQ-' + (await P.evaluate(() => window.__hoy)) + '-D' && t.fuentePersonal === 'ROTACION_MAQUINISTAS', 'se crea TAR-MAQ-fecha-D con fuente Rotación maquinista');
  ok(t && t.personal.length === 2 && t.personal.every(p => /Maquinista/.test(p.cargo)) && t.personal.some(p => p.nombre === 'Ana Soplado'), 'personal: los 2 que trabajan según la rotación (no los que descansan) ' + JSON.stringify(t && t.personal.map(p => [p.nombre, p.cargo])));
  // 3. Agregar personal ya registrado (fuera de rotación)
  await P.evaluate(() => tareoAbrirAgregarPersonal());
  const opciones = await P.evaluate(() => [...document.querySelectorAll('#tareo-agregar-select option')].map(o => o.textContent));
  ok(opciones.length >= 2 && /Caro Paz|Eva Extra/.test(opciones[0]) && !opciones.some(o => /Ana Soplado|Beto Envase/.test(o)), '«Ya registrado» ofrece primero a los maquinistas que faltan: ' + opciones.slice(0, 3).join(' | '));
  await P.evaluate(() => { const s = document.getElementById('tareo-agregar-select'); s.value = 'w9'; tareoAgregarPersonal(); });
  await P.waitForTimeout(200);
  t = await P.evaluate(() => obtenerTareos().find(x => x.area === 'Maquinistas'));
  ok(t.personal.some(p => p.nombre === 'Eva Extra' && p.agregadoManual), 'se agrega a Eva Extra (registrada, fuera de rotación)');
  // 4. Personal nuevo (no registrado)
  await P.evaluate(() => { tareoAbrirAgregarPersonal(); tareoAgregarPersonalModo('nuevo'); });
  const formNuevo = await P.evaluate(() => ({ cargos: [...document.querySelectorAll('#tan-cargo option')].map(o => o.textContent), linea: !!document.getElementById('tan-linea') }));
  ok(formNuevo.cargos.includes('Maquinista de Producción') && formNuevo.linea, '«Personal nuevo»: cargo Maquinista de Producción y línea');
  await P.evaluate(() => {
    document.getElementById('tan-nombre').value = 'Nuevo Maquinista Prueba'; document.getElementById('tan-dni').value = '40000077';
    const r = document.getElementById('tan-registrar'); if (r) r.checked = false;
    tareoAgregarPersonal();
  });
  await P.waitForTimeout(200);
  t = await P.evaluate(() => obtenerTareos().find(x => x.area === 'Maquinistas'));
  const nuevo = t.personal.find(p => p.dni === '40000077');
  ok(nuevo && nuevo.nuevoIngreso && /Maquinista/.test(nuevo.cargo), 'se agrega personal nuevo con DNI y cargo de maquinista');
  // 5. Al volver a abrir, la sincronización con la rotación no quita a los agregados
  await P.evaluate(() => tareoAbrir('Maquinistas', window.__hoy, 'Día'));
  t = await P.evaluate(() => obtenerTareos().find(x => x.area === 'Maquinistas'));
  ok(t.personal.length === 4 && t.personal.some(p => p.nombre === 'Eva Extra'), 'al reabrir se conservan los agregados (4 personas)');
  if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + '/tmaq-2.png', fullPage: false });
  // 5b. Vista ordenada por línea y compacta (06/12/2026: en tablet no se veían todas las columnas)
  const vista = await P.evaluate(() => ({ grupos: [...document.querySelectorAll('.tareo-grupo-linea')].map(r => r.innerText.trim()),
    cols: [...document.querySelectorAll('.tareo-edit-table thead th')].map(th => th.innerText.replace(/\s+/g, ' ').trim()),
    cabe: (() => { const e = document.querySelector('.tareo-table-scroll'); return e.scrollWidth <= e.clientWidth + 2; })() }));
  ok(vista.grupos.slice(0, 2).join() === 'PET1,B7L' && !vista.cols.some(c => /^(cargo|línea)$/i.test(c)) && vista.cols.some(c => /^refrigerio/i.test(c)), 'agrupado por línea (PET1, B7L…), sin columnas Cargo/Línea, refrigerio en una columna: ' + vista.grupos.join(',') + ' | ' + vista.cols.join(' · '));
  ok(vista.cabe, 'a 1366 px la tabla entra completa, sin deslizar');
  // 5c. Intermedio (11/12/2026): Beto pasa a INTERMEDIO en la rotación; al reabrir entra a las 14:00 sin tardanza.
  const inter = await P.evaluate(() => {
    const base = window.rotacionMaquinistasDia;
    window.rotacionMaquinistasDia = (f, tu) => { const r = base(f, tu); return tu === 'Día' ? Object.assign({}, r, { intermedio: [r.trabajan[1]] }) : r; };
    // Antes del arreglo: Beto marcó 14:00 y se le contó tardanza contra las 07:00 del tareo.
    const t0 = obtenerTareos().find(x => x.area === 'Maquinistas');
    t0.personal.forEach(p => { if (p.nombre === 'Beto Envase') { p.asistencia = 'Asistió'; p.horaIngreso = '14:00'; p.horaSalida = '22:00'; recalcularPersonaTareo(p, t0); }
      if (p.nombre === 'Ana Soplado') { p.asistencia = 'Asistió'; p.horaIngreso = '07:20'; p.horaSalida = '15:20'; recalcularPersonaTareo(p, t0); } });
    const antes = t0.personal.find(p => p.nombre === 'Beto Envase').tardanzaMinutos;
    tareoAbrir('Maquinistas', window.__hoy, 'Día');
    const t = obtenerTareos().find(x => x.area === 'Maquinistas');
    const b = t.personal.find(p => p.nombre === 'Beto Envase'), a = t.personal.find(p => p.nombre === 'Ana Soplado');
    return { antes, b: [b.horaProgramadaIngreso, b.horarioRotacion, b.tardanzaMinutos, b.asistencia, b.horaIngreso], a: [a.horaProgramadaIngreso, a.tardanzaMinutos],
      nueva: tareoPersonalMaquinistasTurno(window.__hoy, 'Día').map(m => [m.nombre, m.horaProgramadaIngreso || '', m.horario || '']) };
  });
  ok(inter.antes === 420, 'antes: el Intermedio que entra a las 14:00 sumaba 420 min de tardanza (' + inter.antes + ')');
  ok(JSON.stringify(inter.b) === '["14:00","Intermedio",0,"Asistió","14:00"]', 'al reabrir: Beto (Intermedio) queda con ingreso programado 14:00 y 0 de tardanza, sin tocar su asistencia ' + JSON.stringify(inter.b));
  ok(inter.a[0] === '' && inter.a[1] === 20, 'Ana (Día) sigue midiéndose contra las 07:00: 20 min ' + JSON.stringify(inter.a));
  ok(JSON.stringify(inter.nueva) === '[["Ana Soplado","",""],["Beto Envase","14:00","Intermedio"]]', 'un tareo nuevo ya trae al Intermedio con 14:00 ' + JSON.stringify(inter.nueva));
  // 6. Tareo de Producción del mismo día: sin maquinistas, con aviso
  await P.evaluate(() => {
    const hoy = window.__hoy;
    _tareosCache.push({ id: 'TAR-PRO-' + hoy + '-D', fecha: hoy, turno: 'Día', area: 'Producción', estado: 'Abierto', jornadaNormal: 8, horaProgramadaIngreso: '07:00', creadoPor: 'sup',
      personal: [{ trabajadorId: 'o1', nombre: 'Omar Operario', dni: '40000021', cargo: 'Operario de Producción', asistencia: '', horaIngreso: '', horaSalida: '' },
        { trabajadorId: 'w1', nombre: 'Ana Soplado', dni: '40000001', cargo: 'Maquinista', asistencia: '', horaIngreso: '', horaSalida: '' }], personalPorDia: [], personalExcluido: [] });
    window.__carla = state.user;
    state.user = { rol: 'Supervisor', nombre: 'Félix Prueba', username: 'supprueba', permisos: 'todos' };
    state.currentTab = 'tareo'; tareoActualId = 'TAR-PRO-' + hoy + '-D'; tareoAreaVista = 'Producción';
    renderTareoFormulario(obtenerTareos().find(x => x.id === tareoActualId));
  });
  await P.waitForTimeout(300);
  const prod = await P.evaluate(() => {
    const av = document.getElementById('tareo-maquinistas-aparte');
    const filas = [...document.querySelectorAll('#main tr')].map(r => r.innerText).join('\n');
    return { aviso: av ? av.innerText : '', bloque: !!document.querySelector('.tareo-bloque-maquinistas'), omar: /Omar Operario/.test(filas), ana: /Ana Soplado/.test(filas) };
  });
  ok(/propio tareo/.test(prod.aviso) && /4/.test(prod.aviso), 'Producción muestra el aviso «Los maquinistas tienen su propio tareo» con el conteo: ' + prod.aviso.replace(/\s+/g, ' ').slice(0, 120));
  ok(prod.omar && !prod.ana, 'Producción lista al operario y ya no al maquinista');
  const ir = await P.evaluate(() => { const b = [...document.querySelectorAll('#tareo-maquinistas-aparte button')].find(x => /Abrir Tareo de maquinistas/.test(x.textContent)); if (!b) return null; b.click(); return { area: tareoAreaVista, tab: state.currentTab }; });
  ok(ir && ir.area === 'Maquinistas' && ir.tab === 'mantenimiento', 'el botón del aviso abre el Tareo de maquinistas ' + JSON.stringify(ir));
  if (process.env.GLX_CAPTURAS) { const e = await P.$('#tareo-maquinistas-aparte'); if (e) await e.screenshot({ path: process.env.GLX_CAPTURAS + '/tmaq-3.png' }); }
  // 7. Fecha anterior al corte: Producción como antes
  const antes = await P.evaluate(() => { window.TAREO_MAQ_DESDE = '9999-12-31'; return tareoMaquinistasAparte(window.__hoy); });
  ok(antes === false, 'antes de la fecha de corte todo sigue como antes (maquinistas en Producción)');
  // 8. RRHH: la lista única toma al maquinista de su propio tareo
  const rr = await P.evaluate(() => {
    window.TAREO_MAQ_DESDE = '2000-01-01';
    return typeof tareoListaUnica === 'function' ? tareoListaUnica({ fechas: [window.__hoy], turnos: ['Día'], grupos: null }).filas.filter(f => /Ana Soplado/.test(f.nombre || '')).map(f => f.area) : null;
  }).catch(e => 'error: ' + e.message);
  ok(rr === null || (Array.isArray(rr) && rr.length === 1 && rr[0] === 'Maquinistas'), 'RRHH: Ana sale una sola vez y del Tareo de maquinistas ' + JSON.stringify(rr));
  // 9. Permiso propio «gestionar_tareo_maquinistas»: solo el Tareo de maquinistas, no el de técnicos
  const solo = await P.evaluate(() => {
    state.user = { rol: 'Supervisor', nombre: 'Rita Maq', username: 'ritamaq', permisos: ['gestionar_tareo_maquinistas'] };
    renderSidebar();
    const a = tareoAccesoUsuario(), b = document.getElementById('btn-tareo-maquinistas');
    goTareoMaquinistas();
    return { editar: a.editar, menu: !!b && getComputedStyle(b).display !== 'none', area: tareoAreaVista, entra: puedeEntrarMantenimiento(),
      he: window.glacialHorasExtras && glacialHorasExtras.acceso ? glacialHorasExtras.acceso().escribir : null };
  });
  ok(JSON.stringify(solo.editar) === '["Maquinistas"]' && solo.menu && solo.area === 'Maquinistas' && solo.entra, 'con solo «gestionar_tareo_maquinistas»: registra el Tareo de maquinistas y nada más ' + JSON.stringify(solo));
  const errores = D.errores.filter(e => !/Guardado de|Error guardando/.test(e));
  ok(errores.length === 0, 'sin errores en la página' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
