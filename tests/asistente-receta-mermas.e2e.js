/* Asistente de Producción › «Receta por línea» y «Mermas por línea» (114b / 114c, pedido del dueño 30/11/2026: deben estar en el Asistente).
   Usuario «Asistente de Producción» (sin el panel de Administración), a 390 y 1280 px. Datos FICTICIOS; guardados de mentira.
   Uso: GLX_LIBS=/ruta node tests/asistente-receta-mermas.e2e.js  (GLX_CAPTURAS=/carpeta guarda capturas) */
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
      document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
      state.user = { rol: 'Asistente de Producción', nombre: 'Asistente Prueba', username: 'asis', permisos: ['asistenteProduccion', 'gestionarFactores', 'validarMermas'] }; state.showWelcome = false;   // como la Asistente de Producción real (tiene gestionarFactores)
      goAsistente();
      window.__cargar = () => {
      const AD = glacialAsistenteDatos;
      AD.cache.insumos = [{ codigo: 'STRETCH', nombre: 'Stretch film', unidad: 'kg', activo: true }, { codigo: 'CARTON', nombre: 'Planchas de cartón', unidad: 'plancha', activo: true }];
      const f = (id, insumo, base, factor) => ({ id, insumo, linea: 'PET1', marca: '*', presentacion: 'pack_regular_625mlx15und/ln', base, cantidadBase: 1, factor, vigenteDesde: '2020-01-01', vigenteHasta: null, activo: true, version: 1 });
      AD.cache.factores = [f('h', 'STRETCH', 'PALETA', 0.35), f('d', 'CARTON', 'PALETA', 5)];
      window.__guardados = []; AD.guardarFactor = async (fa, ant) => { window.__guardados.push({ f: fa, ant }); };
      window.__conv = []; let ver = 0; glacialConversiones.panel.version = () => ver; glacialConversiones.panel.guardarCambio = async p => { window.__conv.push(p); ver++; };
      };
      const A = glacialAsistentePantalla.AP; A.tab = 'receta';
    });
    await P.waitForTimeout(600);   // las escuchas del Asistente (sin servidor) llegan vacías: los datos de prueba se cargan después
    await P.evaluate(() => { window.__cargar(); glacialAsistentePantalla.pintar(); });
    await P.waitForTimeout(200);
    const txt = () => P.evaluate(() => document.getElementById('main').innerText.replace(/\s+/g, ' '));
    let t = await txt();
    const tabs = await P.evaluate(() => [...document.querySelectorAll('.ap-tab')].map(b => b.innerText.trim()).join('|'));
    ok(/Receta por línea/.test(tabs) && /Mermas por línea/.test(tabs), ancho + ' px: el Asistente tiene las pestañas «Receta por línea» y «Mermas por línea» (' + tabs + ')');
    if (process.env.GLX_DEPURAR) console.log('T:', t.slice(0, 900));
    ok(/Receta de PET1 · 625 ml × 15/.test(t) && /625 ml/.test(t) && /Stretch film/.test(t) && /POR PALETA/.test(t), ancho + ' px: «Receta por línea» se ve en el Asistente');
    ok(await P.evaluate(() => getComputedStyle(document.querySelector('.rc-chip.on')).backgroundColor !== 'rgba(0, 0, 0, 0)' && getComputedStyle(document.querySelector('[data-rc-k]')).borderRadius !== '0px'), ancho + ' px: con sus estilos (chips y campos) fuera del panel de Administración');
    await P.fill('[data-rc-k^="STRETCH"]', '0.30'); await P.click('[data-rc-revisar]'); await P.waitForSelector('#rc-mod');
    ok(await P.evaluate(() => getComputedStyle(document.getElementById('rc-mod')).position === 'fixed'), ancho + ' px: la confirmación se abre como ventana (estilos propios)');
    await P.fill('[data-rc-m="motivo"]', 'Nuevo proveedor de stretch film'); await P.click('[data-rc-guardar]'); await P.waitForTimeout(300);
    ok(await P.evaluate(() => window.__guardados.length === 1 && window.__guardados[0].f.factor === 0.3) && /Receta guardada/.test(await txt()), ancho + ' px: guarda desde el Asistente (versión nueva del factor)');
    await P.click('[data-rc-linea="B7L"]'); await P.waitForTimeout(150);
    ok(/Receta de B7L/.test(await txt()), ancho + ' px: los chips de línea repintan el Asistente');
    // Mermas por línea
    await P.evaluate(() => AP_set('tab', 'mermas-linea')); await P.waitForTimeout(300);
    t = await txt();
    ok(/Componentes de merma de PET1 \(6\)/.test(t) && /Tolerancia de merma/.test(t) && !/Editar máximos/.test(t), ancho + ' px: «Mermas por línea» con la tolerancia; sin «Editar máximos» (los máximos los cambia el Administrador)');
    await P.fill('[data-mr-k="Tapa Plana"]', '1.30');
    ok(/kg → antes 1,866 tapas · ahora 1,923 tapas/.test(await P.evaluate(() => document.querySelector('[data-mr-prueba="Tapa Plana"]').innerText.replace(/\s+/g, ' '))), ancho + ' px: la prueba de gramaje funciona en el Asistente');
    await P.click('[data-mr-revisar]'); await P.waitForSelector('#mr-mod');
    await P.fill('[data-mr-m="motivo"]', 'Se pesaron 100 tapas del proveedor nuevo'); await P.click('[data-mr-guardar]'); await P.waitForTimeout(500);
    ok(await P.evaluate(() => window.__conv.length === 1 && window.__conv[0].item === 'Tapa Plana') && /Mermas guardadas/.test(await txt()), ancho + ' px: guarda la conversión desde el Asistente');
    if (process.env.GLX_CAPTURAS) await P.screenshot({ path: path.join(process.env.GLX_CAPTURAS, 'asistente-mermas-' + ancho + '.png'), fullPage: false });
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), ancho + ' px: sin desborde lateral');
    ok(!D.errores.length, ancho + ' px: sin errores en la página' + (D.errores.length ? ': ' + D.errores.slice(0, 3).join(' | ') : ''));
    await P.close();
  }
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
