/* Receta por línea › «Por insumo» (114b, 01/12/2026) en el Asistente, 390 y 1280 px: PET2 · Etiqueta RF 625 en sus presentaciones,
   «Poner el mismo valor en todas», confirmar con fecha y motivo, se guarda un factor por presentación. Datos ficticios; guardado de mentira.
   Uso: GLX_LIBS=/ruta node tests/receta-por-insumo.e2e.js (GLX_CAPTURAS=/carpeta guarda capturas) */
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
      state.user = { rol: 'Asistente de Producción', nombre: 'Asistente Prueba', username: 'asis', permisos: ['asistenteProduccion', 'gestionarFactores', 'validarMermas'] }; state.showWelcome = false;
      goAsistente();
      window.__cargar = () => {
        const AD = glacialAsistenteDatos;
        AD.cache.insumos = [{ codigo: 'ETIQUETA_RF_625', nombre: 'Etiqueta RF 625', unidad: 'UND', activo: true }, { codigo: 'ETIQUETA_RF_380', nombre: 'Etiqueta RF 380', unidad: 'UND', activo: true }, { codigo: 'PREFORMA', nombre: 'Preforma', unidad: 'UND', activo: true }];
        const f = (id, insumo, presentacion) => ({ id, insumo, linea: 'PET2', marca: '*', presentacion, base: 'UND', cantidadBase: 1, factor: 1, vigenteDesde: '2020-01-01', vigenteHasta: null, activo: true, version: 1 });
        AD.cache.factores = [f('a', 'ETIQUETA_RF_625', 'pack_regular_625mlx15und/ln'), f('b', 'ETIQUETA_RF_625', 'pack_regular_625mlx6und/ln'), f('c', 'ETIQUETA_RF_625', 'pack_alcalina_625mlx15und/ln'),
          f('d', 'ETIQUETA_RF_380', 'pack_regular_380mlx24und/ln'), f('e', 'PREFORMA', 'pack_regular_625mlx15und/ln')];
        window.__guardados = []; AD.guardarFactor = async (fa, ant) => { window.__guardados.push({ f: fa, ant }); };
      };
      glacialAsistentePantalla.AP.tab = 'receta';
    });
    await P.waitForTimeout(600);
    await P.evaluate(() => { window.__cargar(); glacialAsistentePantalla.pintar(); });
    await P.click('[data-rc-linea="PET2"]'); await P.waitForTimeout(150);
    const txt = () => P.evaluate(() => document.getElementById('main').innerText.replace(/\s+/g, ' '));
    ok(/Por presentación/.test(await txt()) && /Por insumo/.test(await txt()), `${ancho} px: la receta tiene «Por presentación» y «Por insumo»`);
    await P.click('[data-rc-modo="insumo"]'); await P.waitForTimeout(150);
    let t = await txt();
    ok(/Etiqueta RF 380 en PET2|Etiqueta RF 625 en PET2/.test(t), `${ancho} px: «Por insumo» abre con una etiqueta elegida`);
    await P.selectOption('[data-rc-ins]', 'ETIQUETA_RF_625'); await P.waitForTimeout(150); t = await txt();
    ok(/Etiqueta RF 625 en PET2/.test(t) && /3 presentaciones lo usan/.test(t) && /625 ml/.test(t), `${ancho} px: Etiqueta RF 625 en sus 3 presentaciones`);
    await P.fill('[data-rc-todas]', '1.02'); await P.click('[data-rc-todas-ok]'); await P.waitForTimeout(150);
    ok(/3 cambios sin guardar/.test(await txt()), `${ancho} px: «Poner el mismo valor en todas» marca las 3 presentaciones`);
    const ki = await P.$$('[data-rc-ki]'); await ki[0].fill('1.05'); await P.waitForTimeout(100);
    await P.click('[data-rc-revisar]'); await P.waitForSelector('#rc-mod');
    const mod = await P.evaluate(() => document.getElementById('rc-mod').innerText.replace(/\s+/g, ' '));
    ok(/Etiqueta RF 625 · 3 presentaciones/.test(mod) && /Rige desde/.test(mod) && /Motivo/.test(mod), `${ancho} px: la confirmación muestra el insumo, las 3 presentaciones, fecha y motivo`);
    if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + `/receta-por-insumo-${ancho}.png`, fullPage: false });
    await P.fill('[data-rc-m="motivo"]', 'Nueva etiqueta del proveedor'); await P.click('[data-rc-guardar]'); await P.waitForTimeout(400);
    const g = await P.evaluate(() => window.__guardados.map(x => [x.ant, x.f.factor, x.f.presentacion, x.f.vigenteDesde]));
    ok(g.length === 3 && g.every(x => x[0] && (x[1] === 1.02 || x[1] === 1.05)) && g.some(x => x[1] === 1.05), `${ancho} px: se guarda un factor nuevo por presentación (cierra el anterior): ` + JSON.stringify(g.map(x => x[1])));
    ok(/Etiqueta RF 625 guardado en 3 presentaciones/.test(await txt()), `${ancho} px: aviso de guardado`);
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${ancho} px: sin desborde lateral`);
    const errores = D.errores.filter(e => !/Guardado de|error guardando/i.test(e));
    ok(!errores.length, `${ancho} px: sin errores en la página` + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  }
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
