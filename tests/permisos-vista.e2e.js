/* Permisos de «ver» pantallas (02d-permisos-vista.js, 09/12/2026) en el navegador real, 390 y 1280 px. Usuarios ficticios.
   Comprueba: el catálogo de Gestionar usuarios los muestra en su área; nadie pierde acceso (valor por defecto = la regla de antes);
   quitar el permiso oculta la pantalla del menú y no deja entrar; darlo la muestra; el Panel de Administración guarda «permiso» / «-permiso»;
   en modo visualización manda la lista de módulos. Uso: GLX_LIBS=/ruta node tests/permisos-vista.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar();
  for (const ancho of [390, 1280]) {
    const D = await H.abrir(ancho, 900), P = D.page;
    await P.evaluate(() => {
      document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
      state.showWelcome = false; window._recordsReady = true; window.alert = () => {}; window.confirm = () => true;
      loadRecordsOficiales = () => []; loadRecords = () => [];
      window.__como = u => { state.user = Object.assign({ username: 'u1', nombre: 'Persona de prueba' }, u); state.currentTab = 'centro-perfil'; renderSidebar(); };
      window.__visible = id => { const b = document.getElementById(id); return !!b && !b.hidden && b.style.display !== 'none'; };
    });

    // Catálogo
    const cat = await P.evaluate(() => {
      const k = ['ver_reporte_semanal', 'ver_entrega_turno', 'ver_resumenes_turno', 'ver_analisis_paradas', 'ver_convocatoria', 'ver_intervenciones', 'ver_plan_mtto', 'ver_catalogo_planificacion'];
      const html = htmlPermisosPorArea({ seleccionados: [] });
      return { todos: k.every(x => PERMISOS_APP.some(p => p.key === x)), html: k.every(x => html.includes('value="' + x + '"')),
        area: PERMISOS_APP.find(p => p.key === 'ver_reporte_semanal').area };
    });
    ok(cat.todos && cat.html && cat.area === 'reportes', `${ancho} px: los 8 permisos nuevos están en Gestionar usuarios (Reporte semanal en «Reportes»)`);

    // Reporte semanal: por defecto quien tiene «resumen»; quitado → oculto y no entra; dado → visible
    await P.evaluate(() => __como({ rol: 'Jefe de Producción', permisos: ['resumen', 'produccionActual'] }));
    ok(await P.evaluate(() => __visible('btn-reporte-semanal') && __visible('btn-resumen')), `${ancho} px: Jefatura con Resumen sigue viendo el Reporte semanal (nadie pierde acceso)`);
    await P.evaluate(() => __como({ rol: 'Jefe de Producción', permisos: ['resumen', 'produccionActual', '-ver_reporte_semanal'] }));
    const quitado = await P.evaluate(() => { goReporteSemanal(); return { boton: __visible('btn-reporte-semanal'), resumen: __visible('btn-resumen'), tab: state.currentTab }; });
    ok(!quitado.boton && quitado.resumen && quitado.tab !== 'reporte-semanal', `${ancho} px: quitado el permiso, desaparece del menú y no deja entrar; Resumen general sigue`);
    await P.evaluate(() => __como({ rol: 'Ventas', permisos: ['produccionActual', 'ver_reporte_semanal'] }));
    const dado = await P.evaluate(() => { goReporteSemanal(); return { boton: __visible('btn-reporte-semanal'), resumen: __visible('btn-resumen'), tab: state.currentTab }; });
    ok(dado.boton && !dado.resumen && dado.tab === 'reporte-semanal', `${ancho} px: dado a Ventas, ve el Reporte semanal sin ver Resumen general`);

    // Otras pantallas: por defecto igual que antes; quitadas, no
    const otras = await P.evaluate(() => {
      __como({ rol: 'Supervisor', permisos: ['nuevo', 'paletas', 'avanceProduccion'] });
      const sup = { entrega: glacialEntregaTurno.puedeVer(), conv: glacialConvocatoriaPantalla.puedeVer(), resum: tienePermiso('ver_resumenes_turno'), plan: tienePermiso('ver_catalogo_planificacion') };
      __como({ rol: 'Supervisor', permisos: ['nuevo', 'paletas', 'avanceProduccion', '-ver_entrega_turno', '-ver_convocatoria', '-ver_resumenes_turno', '-ver_catalogo_planificacion'] });
      const sin = { entrega: glacialEntregaTurno.puedeVer(), conv: glacialConvocatoriaPantalla.puedeVer(), resum: tienePermiso('ver_resumenes_turno'), plan: tienePermiso('ver_catalogo_planificacion'), descansos: __visible('btn-descansos') };
      __como({ rol: 'RRHH', permisos: ['moduloRRHH'] });
      const rrhh = { conv: glacialConvocatoriaPantalla.puedeVer(), interv: tienePermiso('ver_intervenciones') };
      return { sup, sin, rrhh };
    });
    ok(otras.sup.entrega && otras.sup.conv && otras.sup.resum && otras.sup.plan, `${ancho} px: Supervisor sigue viendo Entrega de turno, Convocatoria, Resúmenes y Productos/Horario`);
    ok(!otras.sin.entrega && !otras.sin.conv && !otras.sin.resum && !otras.sin.plan && !otras.sin.descansos, `${ancho} px: quitados, ya no los ve (Descansos va con Convocatoria)`);
    ok(otras.rrhh.conv && !otras.rrhh.interv, `${ancho} px: RRHH ve la Convocatoria como antes y no Intervenciones`);
    const grupo = await P.evaluate(() => { __como({ rol: 'RRHH', permisos: ['moduloRRHH'] }); const a = grupoDelArea('produccion'); __como({ rol: 'RRHH', permisos: ['moduloRRHH', 'ver_entrega_turno'] }); return { antes: a, dado: grupoDelArea('produccion') }; });
    ok(!grupo.antes && grupo.dado, `${ancho} px: el valor por defecto no mete a RRHH en el grupo Producción; si el Administrador le da «VER Entrega de turno», sí`);

    // Panel de Administración: la ficha muestra lo efectivo y guarda «permiso» / «-permiso»
    const adm = await P.evaluate(() => {
      const N = glacialAdminNucleo, claves = PERMISOS_APP.map(p => p.key);
      const u = { username: 'p1', nombre: 'Persona', rol: 'Supervisor', permisos: ['nuevo', 'paletas', 'resumen'] };
      const b = N.borradorDe(u, claves);
      const antes = b.permisos.includes('ver_reporte_semanal') && b.permisos.includes('ver_entrega_turno');
      b.permisos = b.permisos.filter(k => k !== 'ver_reporte_semanal');
      const n = N.aplicarBorrador(u, b, ROLES_PLANIFICACION);
      const quitado = n.permisos.includes('-ver_reporte_semanal') && !n.permisos.includes('ver_entrega_turno') && !n.permisos.includes('-ver_entrega_turno');
      const v = { username: 'p2', nombre: 'Venta', rol: 'Ventas', permisos: ['produccionActual'] };
      const bv = N.borradorDe(v, claves); bv.permisos.push('ver_reporte_semanal');
      const nv = N.aplicarBorrador(v, bv, ROLES_PLANIFICACION);
      const diff = N.diffUsuario(u, Object.assign({}, b), claves, k => (PERMISOS_APP.find(p => p.key === k) || {}).label || k);
      return { antes, quitado, dado: nv.permisos.includes('ver_reporte_semanal'), diff: diff.length === 1 && /Reporte semanal/.test(diff[0].quitados.join()) };
    });
    ok(adm.antes, `${ancho} px: Panel de Administración: la ficha marca lo que la persona ve hoy`);
    ok(adm.quitado && adm.dado, `${ancho} px: al guardar, lo desmarcado queda «-permiso» y lo dado a otro rol queda guardado`);
    ok(adm.diff, `${ancho} px: el resumen del cambio dice «VER Reporte semanal» quitado`);

    // Modo visualización: manda la lista de módulos
    const vista = await P.evaluate(() => {
      __como({ rol: 'Gerente', permisos: ['-ver_reporte_semanal'], modoVisualizacion: { activo: true, modulos: ['resumen'], lineas: ['PET1'], exportar: false } });
      const r = tienePermiso('ver_reporte_semanal');
      __como({ rol: 'Gerente', permisos: [], modoVisualizacion: { activo: true, modulos: ['inicio'], lineas: ['PET1'], exportar: false } });
      return { con: r, sin: tienePermiso('ver_reporte_semanal') };
    });
    const convVista = await P.evaluate(() => { __como({ rol: 'Gerente General', permisos: ['resumen'], modoVisualizacion: { activo: true, modulos: ['inicio'], lineas: ['PET1'], exportar: false } }); return glacialConvocatoriaPantalla.puedeVer(); });
    ok(convVista, `${ancho} px: en modo visualización la Convocatoria sigue la regla de siempre (Gerencia la ve)`);
    ok(vista.con && !vista.sin, `${ancho} px: en modo visualización, el Reporte semanal va con el módulo «Resumen general y reportes»`);
    await D.cerrar?.();
  }
  await H.cerrar();
  console.log(fallas ? '\n' + fallas + ' falla(s)' : '\nTodo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
