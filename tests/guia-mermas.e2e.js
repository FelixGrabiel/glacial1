/* Guía interactiva de mermas (47-guia-interactiva.js, 03/12/2026) en el navegador real, 390 y 1280 px. Datos ficticios; nada se guarda.
   · Asistente › Merma: botón «❓ Guía», menú de tareas, «Registrar una merma nueva» paso a paso (resalta, pasa sola al tocar, Atrás/Salir).
   · «Cambiar el peso por unidad»: la guía abre sola «Mermas por línea».
   · Nuevo registro: botón «❓ Guía» en Mermas resalta la tabla de mermas.
   Uso: GLX_LIBS=/ruta node tests/guia-mermas.e2e.js (GLX_CAPTURAS=/carpeta guarda capturas) */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
const espera = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const H = await iniciar();
  for (const ancho of [390, 1280]) {
    const D = await H.abrir(ancho, 860), P = D.page;
    await P.evaluate(() => {
      document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
      state.user = { rol: 'Asistente de Producción', nombre: 'Asistente Prueba', username: 'asis', permisos: ['asistenteProduccion', 'gestionarFactores', 'validarMermas'] }; state.showWelcome = false;
      window.alert = () => {}; window.confirm = () => true;
      goAsistente(); glacialAsistentePantalla.AP.tab = 'merma'; glacialAsistentePantalla.pintar();
    });
    await espera(500);
    await P.evaluate(() => { window.apGuardarMerma = () => { window.__guardo = true; }; glacialAsistentePantalla.pintar(); });
    const globo = () => P.evaluate(() => { const g = document.getElementById('gg-globo'); return g ? g.innerText.replace(/\s+/g, ' ') : ''; });
    const focoSobre = sel => P.evaluate(s => { const f = document.getElementById('gg-foco'), e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length); if (!f || !e) return false; const a = f.getBoundingClientRect(), b = e.getBoundingClientRect(); return Math.abs(a.left + 6 + 3 - b.left) < 12 && Math.abs(a.top + 6 + 3 - b.top) < 12; }, sel);
    ok(await P.evaluate(() => [...document.querySelectorAll('.gg-btn')].some(b => /Guía: cómo cambiar las mermas/.test(b.innerText))), `${ancho} px: la pestaña Merma tiene el botón «❓ Guía: cómo cambiar las mermas»`);
    await P.click('.gg-btn >> text=Guía'); await P.waitForSelector('#gg-menu');
    const ops = await P.evaluate(() => [...document.querySelectorAll('#gg-menu .gg-op b')].map(b => b.innerText));
    ok(ops.includes('Registrar una merma nueva') && ops.some(o => /Corregir una merma pendiente/.test(o)) && ops.some(o => /Validar o rechazar/.test(o)) && ops.some(o => /peso por unidad/.test(o)), `${ancho} px: el menú ofrece las tareas (${ops.length}): ` + ops.join(' | '));
    await P.click('#gg-menu .gg-op >> text=Registrar una merma nueva'); await espera(700);
    let g = await globo();
    ok(/PASO 1 DE 8/.test(g) && /Elige la línea/.test(g), `${ancho} px: empieza el paso 1 «Elige la línea»`);
    ok(await focoSobre('#ap-m-linea'), `${ancho} px: resalta el campo Línea`);
    await P.click('[data-gg="sig"]'); await espera(500);
    ok(/PASO 2 DE 8/.test(await globo()) && await focoSobre('#ap-m-cuadro'), `${ancho} px: «Siguiente» pasa a «Elige el producto» y lo resalta`);
    await P.click('[data-gg="atras"]'); await espera(500);
    ok(/PASO 1 DE 8/.test(await globo()), `${ancho} px: «Atrás» vuelve al paso anterior`);
    for (let k = 0; k < 4; k++) { await P.click('[data-gg="sig"]'); await espera(350); }
    ok(/Escribe la cantidad/.test(await globo()) && await focoSobre('#ap-m-cant'), `${ancho} px: paso de la cantidad resaltado`);
    await P.fill('#ap-m-cant', '2.5'); await espera(450);
    ok(/✓ Listo/.test(await globo()), `${ancho} px: al escribir la cantidad, la guía confirma «✓ Listo»`);
    await P.click('[data-gg="sig"]'); await espera(350); await P.click('[data-gg="sig"]'); await espera(500);
    g = await globo();
    ok(/Guarda/.test(g) && /Toca lo resaltado/.test(g) && await focoSobre('button[onclick="apGuardarMerma()"]'), `${ancho} px: resalta «Guardar registro» y pide tocarlo`);
    if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + `/guia-mermas-${ancho}.png` });
    await P.click('button[onclick="apGuardarMerma()"]', { force: true }); await espera(900);
    ok(await P.evaluate(() => window.__guardo === true) && /PASO 8 DE 8/.test(await globo()) && /¡Listo!/.test(await globo()), `${ancho} px: al tocar «Guardar» el usuario guarda y la guía pasa sola al final`);
    await P.click('[data-gg="sig"]'); await espera(300);
    ok(!(await P.$('#gg-globo')) && !(await P.$('#gg-foco')), `${ancho} px: «Terminar» cierra la guía`);
    // la guía abre sola otra pantalla
    await P.evaluate(() => glacialGuia.iniciar('merma-peso')); await espera(900);
    ok(await P.evaluate(() => glacialAsistentePantalla.AP.tab) === 'mermas-linea' && /Elige la línea/.test(await globo()) && await focoSobre('[data-mr-linea]'), `${ancho} px: «Cambiar el peso por unidad» abre sola «Mermas por línea» y resalta la línea`);
    ok(await P.evaluate(() => [...document.querySelectorAll('.gg-btn')].some(b => /Guía/.test(b.innerText))), `${ancho} px: «Mermas por línea» también tiene el botón de guía`);
    await P.keyboard.press('Escape'); await espera(200);
    ok(!(await P.$('#gg-globo')), `${ancho} px: Esc cierra la guía`);
    // validar sin mermas pendientes: lo dice claro
    await P.evaluate(() => glacialGuia.iniciar('merma-validar')); await espera(4800);
    ok(/No hay mermas pendientes/.test(await globo()), `${ancho} px: si no hay qué validar, la guía lo explica`);
    await P.click('[data-gg="salir"]');
    // Nuevo registro
    await P.evaluate(() => { state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; window._recordsReady = true; window.saveRecords = async () => true; state.currentLine = 'PET1'; state.currentTab = 'nuevo'; state.viewingRecordId = null; draft = null; renderMain(); });
    await espera(500);
    const bReg = await P.$('[data-gg-ini="merma-registro"]');
    ok(!!bReg, `${ancho} px: Nuevo registro › Mermas tiene el botón «❓ Guía»`);
    if (bReg) { await P.evaluate(() => document.querySelector('[data-gg-ini="merma-registro"]').click()); await espera(1600);   // la página se desplaza con animación
      ok(/PASO 1 DE 3/.test(await globo()) && await focoSobre('#tab-content .mermas-cuadro-scroll'), `${ancho} px: resalta la tabla de mermas de la producción`);
      await P.click('[data-gg="sig"]'); await espera(500);
      ok(/escribe 0/.test(await globo()), `${ancho} px: explica que donde no hubo merma se escribe 0`);
      if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + `/guia-mermas-registro-${ancho}.png` });
      await P.click('[data-gg="salir"]'); }
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${ancho} px: sin desborde lateral`);
    const errores = D.errores.filter(e => !/Guardado de|error guardando/i.test(e));
    ok(!errores.length, `${ancho} px: sin errores en la página` + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  }
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
