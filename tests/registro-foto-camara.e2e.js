/* Nuevo registro · Fotografía de Hoja de Producto Terminado: «Tomar foto» abre la cámara (input con capture) y «Elegir de la galería».
   Uso: GLX_LIBS=/ruta node tests/registro-foto-camara.e2e.js (GLX_CAPTURAS=/carpeta guarda capturas) */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
// PNG de 1×1 (foto de prueba)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

(async () => {
  const H = await iniciar();
  for (const [ancho, alto] of [[390, 844], [1300, 900]]) {
    const D = await H.abrir(ancho, alto); const P = D.page;
    await P.evaluate(() => {
      document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
      state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false; window._recordsReady = true;
      window.alert = () => {}; window.confirm = () => true; window.saveRecords = async () => true;
      state.currentLine = 'PET2'; state.currentTab = 'nuevo'; state.viewingRecordId = null; draft = null; renderMain();
    });
    await P.waitForTimeout(300);
    const cam = await P.evaluate(() => { const i = document.getElementById('evidencias-pt-camara'); return i && { capture: i.getAttribute('capture'), accept: i.accept, multiple: i.multiple }; });
    ok(cam && cam.capture === 'environment' && cam.accept === 'image/*', `${ancho}px · hay un campo de cámara (capture="environment", cámara trasera)`);
    const botones = await P.evaluate(() => [...document.querySelectorAll('button')].map(b => b.innerText.trim()).filter(t => /Tomar foto|galería/.test(t)));
    ok(botones.some(t => /Tomar foto/.test(t)) && botones.some(t => /Elegir de la galería/.test(t)), `${ancho}px · botones «Tomar foto» y «Elegir de la galería»: ` + JSON.stringify(botones));
    // la cámara del celular entrega el archivo al mismo campo
    const [fc] = await Promise.all([P.waitForEvent('filechooser'), P.click('text=Tomar foto')]);
    ok(!fc.isMultiple(), `${ancho}px · «Tomar foto» abre el selector de la cámara (una foto por vez)`);
    await fc.setFiles({ name: 'hoja-pt.png', mimeType: 'image/png', buffer: PNG });
    await P.waitForFunction(() => (draft.evidenciasPT || []).length === 1, null, { timeout: 8000 }).catch(() => {});
    ok(await P.evaluate(() => (draft.evidenciasPT || []).length === 1), `${ancho}px · la foto tomada queda en el reporte`);
    const [fg] = await Promise.all([P.waitForEvent('filechooser'), P.click('text=Elegir de la galería')]);
    ok(fg.isMultiple(), `${ancho}px · «Elegir de la galería» sigue permitiendo varias`);
    await fg.setFiles([{ name: 'a.png', mimeType: 'image/png', buffer: PNG }, { name: 'b.png', mimeType: 'image/png', buffer: PNG }]);
    await P.waitForFunction(() => (draft.evidenciasPT || []).length === 3, null, { timeout: 8000 }).catch(() => {});
    ok(await P.evaluate(() => (draft.evidenciasPT || []).length === 3), `${ancho}px · se suman a la anterior (3 fotos)`);
    ok(!(await P.evaluate(() => validarReporteParaFinalizar())).some(t => /Fotograf/.test(t)), `${ancho}px · «Falta para finalizar» ya no pide la fotografía`);
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${ancho}px · sin desborde lateral`);
    if (process.env.GLX_CAPTURAS) { const el = await P.$('#evidencias-pt-camara'); if (el) { const panel = await el.evaluateHandle(e => e.closest('.panel')); await panel.asElement().screenshot({ path: process.env.GLX_CAPTURAS + `/registro-foto-camara-${ancho}.png` }); } }
    const errores = D.errores.filter(e => !/Guardado de "reportes" bloqueado|Error guardando avance|error guardando/i.test(e));
    ok(!errores.length, `${ancho}px · sin errores en la página` + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  }
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
