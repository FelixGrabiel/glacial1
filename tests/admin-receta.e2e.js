/* «Receta por línea» (Administración › Mermas y consumos, 114b) en un navegador de verdad, a 390 px (celular) y a 1280 px.
   Elegir línea y presentación, cambiar dos valores, «Revisar y guardar», confirmar con fecha, alcance y motivo. Datos FICTICIOS.
   Uso: GLX_LIBS=/ruta node tests/admin-receta.e2e.js  (GLX_CAPTURAS=/carpeta guarda capturas) */
'use strict';
const path = require('path');
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar();
  for (const ancho of [390, 1280]) {
    const D = await H.abrir(ancho, 900), P = D.page;
    await P.evaluate(() => {
      document.getElementById('login-screen').style.display = 'none'; const rs = document.getElementById('report-select-screen'); if (rs) rs.style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
      state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false;
      window.__escritos = []; const orig = db.collection.bind(db);
      db.collection = n => n === 'adminAuditoria' ? { orderBy() { return this; }, limit() { return this; }, onSnapshot(cb) { cb({ docs: [] }); return () => {}; }, doc: id => ({ set: async d => { window.__escritos.push({ n, id, d }); } }) } : orig(n);
      const AD = glacialAsistenteDatos; AD.escucharCatalogo = () => {};
      AD.cache.insumos = [{ codigo: 'CAJA_PREFORMA', nombre: 'Cajas de preformas', unidad: 'caja', activo: true }, { codigo: 'CARTON', nombre: 'Planchas de cartón', unidad: 'plancha', activo: true },
        { codigo: 'STRETCH', nombre: 'Stretch film', unidad: 'kg', activo: true }, { codigo: 'ETIQUETA', nombre: 'Etiquetas', unidad: 'UND', activo: true }, { codigo: 'TAPA', nombre: 'Tapas', unidad: 'UND', activo: true }];
      const f = (id, insumo, pres, base, cb, factor, linea) => ({ id, insumo, linea: linea || 'PET1', marca: '*', presentacion: pres, base, cantidadBase: cb, factor, vigenteDesde: '2020-01-01', vigenteHasta: null, activo: true, version: 1 });
      const P625 = 'pack_regular_625mlx15und/ln', P1L = 'pack_regular_sc_1lx12und/ln';
      AD.cache.factores = [f('a', 'CAJA_PREFORMA', P625, 'UND', 18750, 1), f('b', 'CAJA_PREFORMA', P1L, 'UND', 14250, 1), f('d', 'CARTON', P625, 'PALETA', 1, 5), f('e', 'CARTON', P1L, 'PALETA', 1, 4),
        f('h', 'STRETCH', P625, 'PALETA', 1, 0.35), f('i', 'STRETCH', P1L, 'PALETA', 1, 0.35), f('k', 'ETIQUETA', '*', 'UND', 1, 1), f('t', 'TAPA', P1L, 'UND', 1, 1), f('x', 'CARTON', '*', 'PALETA', 1, 2, 'B7L')];
      window.__guardados = []; AD.guardarFactor = async (fa, ant) => { window.__guardados.push({ f: fa, ant }); };
      _paletasCache = [{ linea: 'PET1', presentacion: P625, tipoPaleta: 'COMPLETA', paletas: 2, totalUnidades: 2400, fecha: '2026-11-29' }];
      renderSidebar(); goAdminPanel(); admIr('consumos');
    });
    await P.waitForSelector('.rc-chips');
    const txt = () => P.evaluate(() => document.querySelector('.adm').innerText.replace(/\s+/g, ' '));
    let t = await txt();
    ok(/PET1/.test(t) && /PET2/.test(t) && /B7L/.test(t) && /C20L/.test(t) && /B20L/.test(t), ancho + ' px: chips de las 5 líneas');
    ok(/Receta de PET1 · Regular 625 ml × 15 · LN/.test(t) && /Cajas de preformas/.test(t) && /1 caja cada/.test(t) && /POR PALETA/.test(t) && /Stretch film/.test(t), ancho + ' px: receta de 625 ml con «1 caja cada …» y la sección POR PALETA');
    ok(/Etiquetas\s*todas las presentaciones/.test(t) && /Stretch film\s*esta presentación/.test(t), ancho + ' px: dice si el valor es de todas las presentaciones o de esta');
    ok(/1 insumo sin factor/.test(t) && /Tapas/.test(t), ancho + ' px: aviso amarillo: la línea usa «Tapas» y falta en esta presentación');
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), ancho + ' px: sin desborde lateral');
    // cambiar stretch 0.35 → 0.30 y las cajas 18750 → 15000 (escribir no repinta: el foco se queda)
    await P.fill('[data-rc-k^="STRETCH"]', '0.30');
    await P.fill('[data-rc-k^="CAJA_PREFORMA"]', '15000');
    const est = await P.evaluate(() => ({ foco: document.activeElement && document.activeElement.getAttribute('data-rc-k'), barra: document.getElementById('rc-cuenta').textContent, det: document.querySelector('[data-rc-det^="STRETCH"]').innerText }));
    ok(/^CAJA_PREFORMA/.test(est.foco || '') && /2 cambios sin guardar/.test(est.barra) && /Antes 0[.,]35/.test(est.det) && /−14|-14/.test(est.det), ancho + ' px: al escribir se marca el cambio (−14.3 %) y la barra dice «2 cambios»; el foco no se pierde');
    if (process.env.GLX_CAPTURAS) await P.screenshot({ path: path.join(process.env.GLX_CAPTURAS, 'receta-' + ancho + '.png'), fullPage: true });
    await P.click('[data-rc-revisar]'); await P.waitForSelector('.adm-mod .rc-cl');
    t = await P.evaluate(() => document.querySelector('.adm-mod').innerText.replace(/\s+/g, ' '));
    ok(/CONFIRMAR CAMBIOS · RECETA PET1/.test(t) && /2 cambios/.test(t) && /Stretch film/.test(t) && /0[.,]30? kg/.test(t) && /\+25 %|\+25,0 %/.test(t), ancho + ' px: confirmación con antes / nuevo / % (cajas +25 %)');
    ok(/Impacto en un turno típico/.test(t) && await P.evaluate(() => document.querySelector('[data-rc-m="upp"]').value) === '1200', ancho + ' px: impacto en un turno típico; und por paleta tomadas de Paletas (1,200)');
    ok(/Rige desde/.test(t) && /Solo Regular 625 ml/.test(t) && /Todas las presentaciones de PET1/.test(t) && /conservan su cálculo/.test(t), ancho + ' px: «Rige desde», «Aplica a» y el aviso de que lo anterior conserva su cálculo');
    // toda la línea: las cajas tienen valores distintos → no deja
    if (process.env.GLX_CAPTURAS) { await P.fill('[data-rc-m="motivo"]', 'Nuevo proveedor de stretch'); await P.screenshot({ path: path.join(process.env.GLX_CAPTURAS, 'receta-confirmar-' + ancho + '.png') }); await P.fill('[data-rc-m="motivo"]', ''); }
    await P.check('input[name="rc-ap"][value="LINEA"]'); await P.waitForTimeout(150);
    ok(await P.evaluate(() => document.querySelector('[data-rc-guardar]').disabled && /valores distintos/.test(document.querySelector('.adm-mod').innerText)), ancho + ' px: «Todas las presentaciones» con valores distintos (cajas 18,750 / 14,250) no deja guardar y explica por qué');
    await P.check('input[name="rc-ap"][value="PRESENTACION"]'); await P.waitForTimeout(150);
    await P.click('[data-rc-guardar]'); await P.waitForTimeout(200);
    ok(/mínimo 10 caracteres/.test(await P.evaluate(() => document.querySelector('.adm-mod').innerText)) && await P.evaluate(() => window.__guardados.length) === 0, ancho + ' px: sin motivo no guarda');
    await P.fill('[data-rc-m="motivo"]', 'Nuevo proveedor de stretch y cajas más chicas');
    await P.click('[data-rc-guardar]'); await P.waitForTimeout(400);
    const g = await P.evaluate(() => ({ gs: window.__guardados, aud: window.__escritos.filter(x => x.n === 'adminAuditoria').map(x => x.d), msg: (document.querySelector('.adm-msg') || {}).innerText || '', mod: !!document.querySelector('.adm-mod') }));
    const st = g.gs.find(x => x.f.insumo === 'STRETCH'), cj = g.gs.find(x => x.f.insumo === 'CAJA_PREFORMA');
    ok(g.gs.length === 2 && st && st.ant === 'h' && st.f.factor === 0.30 && cj && cj.ant === 'a' && cj.f.cantidadBase === 15000 && cj.f.factor === 1 && /^\d{4}-\d{2}-\d{2}$/.test(st.f.vigenteDesde), ancho + ' px: guarda 2 versiones nuevas con guardarFactor (stretch 0.30 y cajas 1 cada 15,000), cerrando las anteriores');
    ok(g.aud.length === 1 && /receta de PET1/.test(g.aud[0].accion) && /proveedor/.test(g.aud[0].motivo) && !g.mod && /Receta guardada: 2 factores/.test(g.msg), ancho + ' px: una sola constancia en la auditoría con el motivo; mensaje «Receta guardada»');
    // otra presentación
    await P.selectOption('[data-rc-pres]', 'pack_regular_sc_1lx12und/ln'); await P.waitForTimeout(150);
    ok(/Receta de PET1 · Regular 1 L × 12 SC · LN/.test(await txt()) && /Tapas/.test(await txt()), ancho + ' px: al elegir otra presentación (1 L) muestra su receta');
    // otra línea
    await P.click('[data-rc-linea="B7L"]'); await P.waitForTimeout(150);
    ok(/Receta de B7L/.test(await txt()) && /Planchas de cartón/.test(await txt()), ancho + ' px: al tocar B7L muestra su receta');
    ok(!D.errores.length, ancho + ' px: sin errores en la página' + (D.errores.length ? ': ' + D.errores.slice(0, 3).join(' | ') : ''));
    await D.cerrar ? D.cerrar() : P.close();
  }
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
