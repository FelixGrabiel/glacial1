/* «Mermas por línea» (Administración › Mermas y consumos, 114c) en un navegador de verdad, a 390 y 1280 px. Usa las conversiones
   de fábrica del código (sin documento guardado) y un guardado de mentira (la lógica real de 95 se prueba en conversiones-mermas.test.js).
   Uso: GLX_LIBS=/ruta node tests/admin-mermas.e2e.js  (GLX_CAPTURAS=/carpeta guarda capturas) */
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
      glacialAsistenteDatos.escucharCatalogo = () => {};
      let ver = 0; window.__conv = [];
      glacialConversiones.panel.version = () => ver;
      glacialConversiones.panel.guardarCambio = async p => { window.__conv.push(p); ver++; };
      renderSidebar(); goAdminPanel(); admIr('consumos'); adm2Tab('mermas');
    });
    await P.waitForSelector('[data-mr-linea]');
    const txt = () => P.evaluate(() => document.querySelector('.adm').innerText.replace(/\s+/g, ' '));
    let t = await txt();
    ok(/Mermas por línea/.test(t) && /Componentes de merma de PET1 \(6\)/.test(t), ancho + ' px: pestaña «Mermas por línea» con los 6 componentes de PET1 (los del Registro)');
    ok(/Botellas/.test(t) && /gramaje del cuadro/.test(t) && /1 botella = gramaje de la preforma/.test(t), ancho + ' px: Botellas y Preformas usan el gramaje del cuadro');
    ok(await P.evaluate(() => document.querySelector('[data-mr-k="Tapa Plana"]').value === '1.34' && document.querySelector('[data-mr-k="Polietileno"]').value === '28'), ancho + ' px: Tapa plana 1.34 g y Polietileno 1 rollo = 28 kg (valores de fábrica)');
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), ancho + ' px: sin desborde lateral');
    await P.fill('[data-mr-k="Tapa Plana"]', '1.30');
    const e = await P.evaluate(() => ({ foco: document.activeElement && document.activeElement.getAttribute('data-mr-k'), pr: ((document.querySelector('[data-mr-p="Tapa Plana"]') || {}).value || '') + ' ' + ((document.querySelector('[data-mr-prueba="Tapa Plana"]') || {}).innerText || ''), det: document.querySelector('[data-mr-det="Tapa Plana"]').innerText, barra: document.getElementById('mr-cuenta').textContent }));
    ok(e.foco === 'Tapa Plana' && /^2[.,]5 /.test(e.pr) && /kg → antes 1,866 tapas · ahora 1,923 tapas/.test(e.pr.replace(/\s+/g, ' ')) && /\+3[.,]1 % unidades/.test(e.det) && /1 cambio sin guardar/.test(e.barra), ancho + ' px: al escribir 1.30 g: prueba «2.5 kg → antes 1,866 tapas · ahora 1,923», +3.1 % unidades; el foco no se pierde');
    await P.fill('[data-mr-p="Tapa Plana"]', '5');
    ok(await P.evaluate(() => document.querySelector('[data-mr-p="Tapa Plana"]').value === '5' && /kg → antes 3,731 tapas · ahora 3,846 tapas/.test(document.querySelector('[data-mr-prueba="Tapa Plana"]').innerText.replace(/\s+/g, ' '))), ancho + ' px: la prueba acepta otra cantidad (5 kg → 3,731 / 3,846)');
    if (process.env.GLX_CAPTURAS) await P.screenshot({ path: path.join(process.env.GLX_CAPTURAS, 'mermas-' + ancho + '.png'), fullPage: true });
    await P.click('[data-mr-revisar]'); await P.waitForSelector('#mr-mod');
    t = await P.evaluate(() => document.getElementById('mr-mod').innerText.replace(/\s+/g, ' '));
    ok(/CONFIRMAR CAMBIOS · MERMAS PET1/.test(t) && /Tapa Plana/.test(t) && /1[.,]34 → 1[.,]3 g/.test(t) && /Aplicar también a: PET2/.test(t) && /conservan su conversión/.test(t), ancho + ' px: confirmación con antes → nuevo, «Aplicar también a: PET2» y el aviso de vigencia');
    await P.check('[data-mr-otra="PET2"]'); await P.click('[data-mr-guardar]'); await P.waitForTimeout(150);
    ok(/mínimo 10 caracteres/.test(await P.evaluate(() => document.getElementById('mr-mod').innerText)) && await P.evaluate(() => window.__conv.length) === 0, ancho + ' px: sin motivo no guarda');
    if (process.env.GLX_CAPTURAS) { await P.fill('[data-mr-m="motivo"]', 'Se pesaron 100 tapas del proveedor nuevo'); await P.screenshot({ path: path.join(process.env.GLX_CAPTURAS, 'mermas-confirmar-' + ancho + '.png') }); }
    await P.fill('[data-mr-m="motivo"]', 'Se pesaron 100 tapas del proveedor nuevo');
    await P.click('[data-mr-guardar]'); await P.waitForTimeout(500);
    const g = await P.evaluate(() => ({ c: window.__conv, aud: window.__escritos.filter(x => x.n === 'adminAuditoria').map(x => x.d), msg: (document.querySelector('.adm-msg') || {}).innerText || '', mod: !!document.getElementById('mr-mod') }));
    ok(g.c.length === 1 && g.c[0].item === 'Tapa Plana' && g.c[0].valor === 1.3 && g.c[0].lineas.join() === 'PET1,PET2' && g.c[0].unidad === 'UND' && /^\d{4}-\d{2}-\d{2}$/.test(g.c[0].vigenteDesde) && /tapas/.test(g.c[0].motivo), ancho + ' px: guarda con la conversión del Registro (guardarCambio): Tapa Plana 1.3 g en PET1 y PET2 desde «Rige desde»');
    ok(g.aud.length === 1 && /Tapa Plana/.test(g.aud[0].accion) && !g.mod && /Mermas guardadas: 1 componente/.test(g.msg), ancho + ' px: constancia en la auditoría y mensaje «Mermas guardadas»');
    await P.click('[data-mr-linea="C20L"]'); await P.waitForTimeout(150);
    t = await txt();
    ok(/Componentes de merma de C20L \(4\)/.test(t) && /Se ingresa en unidades/.test(t) && await P.evaluate(() => document.querySelector('[data-mr-k="Cajas"]').value === '560' && document.querySelector('[data-mr-k="Polietileno 54 cm"]').value === '0.36'), ancho + ' px: C20L: Cajas «1 und = 560 g» (se ingresan unidades) y Polietileno 54 cm «1 kg = 0.36 kg»');
    ok(!D.errores.length, ancho + ' px: sin errores en la página' + (D.errores.length ? ': ' + D.errores.slice(0, 3).join(' | ') : ''));
    await P.close();
  }
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
