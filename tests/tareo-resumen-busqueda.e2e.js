/* Tareo › Resumen mensual con «Buscar en el resumen» (07/12/2026): arriba de los totales se ve el NOMBRE COMPLETO de la persona
   encontrada (DNI, cargo, área) y la tarjeta de HORAS EXTRAS se filtra con la misma búsqueda (antes mostraba el total de todo el grupo).
   Nombres ficticios. Uso: GLX_LIBS=/ruta node tests/tareo-resumen-busqueda.e2e.js (GLX_CAPTURAS=/carpeta guarda captura). */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar();
  const D = await H.abrir(1400, 900), P = D.page;
  await P.evaluate(() => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = { rol: 'Administrador', nombre: 'Prueba', username: 'admin', permisos: 'todos' }; state.showWelcome = false;
    const hoy = new Date(), mes = String(hoy.getMonth() + 1).padStart(2, '0'), y = hoy.getFullYear();
    const P = (id, nombre, dni, cargo, sal) => ({ id, trabajadorId: id, nombre, dni, cargo, asistencia: 'Asistió', horaIngreso: '07:00', horaSalida: sal });
    _tareosCache = [1, 2].map(d => ({ id: 'tp' + d, fecha: y + '-' + mes + '-0' + d, turno: 'Día', area: 'Producción', estado: 'Cerrado', jornadaNormal: 8, creadoPor: 'admin',
      personal: [P('t1', 'ROJAS VALDEZ, ALICIA MARINA', '40112233', 'Operaria', '15:00'), P('t2', 'GÓMEZ PAZ, RAÚL', '40998877', 'Operario', '19:00'), P('t3', 'ALICIA BENITES', '40556677', 'Envasadora', '15:00')], personalPorDia: [] }));
    renderResumenMensualTareoUI();
  });
  await P.waitForTimeout(400);
  const leer = () => P.evaluate(() => ({
    banner: (document.querySelector('.tareo-busqueda-res') || {}).innerText || '',
    asis: document.querySelector('.he-kpis .tareo-kpi strong').textContent.trim(),
    he: ((document.querySelector('#tareo-he-tarjeta strong') || {}).textContent || '').trim(),
    heSub: ((document.querySelector('#tareo-he-tarjeta small') || {}).textContent || '').trim()
  }));
  let r = await leer();
  ok(!r.banner && r.asis === '6', 'sin búsqueda no hay recuadro y Asistió suma a todos (' + r.asis + ')');
  const heTodos = r.he;
  await P.fill('#tareo-resumen-texto', 'rojas'); await P.waitForTimeout(500);
  r = await leer();
  ok(/ROJAS VALDEZ, ALICIA MARINA/.test(r.banner) && /DNI 40112233/.test(r.banner) && /Operaria/.test(r.banner) && /Producción/.test(r.banner), 'una persona: se ve el nombre completo, DNI, cargo y área → ' + r.banner.replace(/\s+/g, ' ').slice(0, 90));
  ok(r.asis === '2', 'los totales son solo de esa persona (Asistió ' + r.asis + ')');
  ok(/solo «rojas»/.test(r.heSub) && r.he !== heTodos, 'HORAS EXTRAS también se filtra (todos ' + heTodos + ' → ' + r.he + ')');
  if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + '/tareo-resumen-busqueda.png' });
  await P.fill('#tareo-resumen-texto', 'alicia'); await P.waitForTimeout(500);
  r = await leer();
  ok(/2 personas coinciden con «alicia»/.test(r.banner) && /ROJAS VALDEZ, ALICIA MARINA/.test(r.banner) && /ALICIA BENITES/.test(r.banner), 'varias personas: lista los nombres completos');
  await P.fill('#tareo-resumen-texto', 'zzz'); await P.waitForTimeout(500);
  r = await leer();
  ok(/Nadie coincide con «zzz»/.test(r.banner), 'sin coincidencias lo dice');
  ok(D.errores.length === 0, 'sin errores de página' + (D.errores.length ? ': ' + D.errores.slice(0, 2).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? '\n' + fallas + ' falla(s)' : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();
