/* Hielo · Conteo de máquinas en el Inicio, en un navegador de verdad. Nombres ficticios.
   Uso: GLX_LIBS=/ruta node tests/hielo-conteo.e2e.js (GLX_CAPTURAS=/carpeta guarda capturas). */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar(); const D = await H.abrir(1400, 1100); const P = D.page;
  await P.evaluate(() => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    document.documentElement.style.overflow = 'auto'; document.body.style.overflow = 'auto'; document.body.style.height = 'auto';
    state.user = { rol: 'Administrador', nombre: 'Sara Supervisora', username: 'admin', permisos: 'todos' }; state.showWelcome = false;
    const hoy = GlacialFecha.fechaOperativa();
    const Hd = glacialHieloDatos; Hd.escuchar = () => {};
    // Programación de los dos bloques: 4 000 bolsas de 3 kg (13 000 kg) + 1 000 de 1.5 kg (1 750 kg) = 14 750 kg.
    Hd.cache.programacion = ['DÍA', 'NOCHE'].map(tu => ({ id: hoy + '_' + tu, fecha: hoy, turno: tu, items: [{ marca: 'Glacial', presentacion: '3 kg', bolsas: 4000 }, { marca: 'Glacial', presentacion: '1.5 kg', bolsas: 1000 }] }));
    Hd.cache.reportes = [];
    window.__guardado = null;
    db.runTransaction = async fn => fn({ get: async () => ({ exists: false, data: () => null }), set: (ref, datos) => { window.__guardado = datos; } });
    state.currentTab = 'centro-perfil'; renderMain();
  });
  await P.waitForSelector('#hlc-conteo', { timeout: 8000 });
  const t0 = await P.evaluate(() => document.getElementById('hlc-conteo').innerText.replace(/\s+/g, ' '));
  ok(/CONTEO DE MÁQUINAS/.test(t0) && /M3 L1/.test(t0) && /M3 L2/.test(t0) && /Falta el conteo de máquinas/.test(t0), 'tarjeta debajo de HIELO, con M3 L1 y M3 L2 y aviso de que falta el conteo');

  // Pegar el texto de WhatsApp llena las bolsas por caída.
  await P.fill('[data-hlc-pegar]', '*CONTEO MAQUINAS DE HIELO*\nM4: 41\nM5: 52\nM7: 42\nM6: 27\nM2: 28\nM1: 13');
  const b = await P.evaluate(() => ['M1', 'M4', 'M5'].map(q => document.querySelector('[data-hlc-q="' + q + '"][data-hlc-k="bolsas"]').value).join(','));
  ok(b === '13,41,52', 'pegar el texto de WhatsApp llena las bolsas por caída · ' + b);

  // El supervisor escribe los minutos por caída.
  const mins = { M1: 25, M2: 25, M6: 25, M4: 30, M5: 30, M7: 30 };
  for (const [q, m] of Object.entries(mins)) await P.fill('[data-hlc-q="' + q + '"][data-hlc-k="min"]', String(m));
  // Turno de 12 h (el horario por defecto del bloque) → 16 718 kg contra 14 750 kg programados.
  const t1 = await P.evaluate(() => document.querySelector('.hlc-av').innerText.replace(/\s+/g, ' '));
  ok(/Alcanza para la programación/.test(t1) && /16.718 kg/.test(t1) && /14.750 kg/.test(t1), 'aviso verde: 16 718 kg contra 14 750 kg programados → ' + t1.slice(0, 140));
  if (process.env.GLX_CAPTURAS) { await P.locator('#hlc-conteo').scrollIntoViewIfNeeded(); await P.locator('#hlc-conteo').screenshot({ path: process.env.GLX_CAPTURAS + '/hielo-conteo-ok.png' }); }

  // Si una máquina para (M5 vacía), ya no alcanza.
  await P.fill('[data-hlc-q="M5"][data-hlc-k="bolsas"]', '');
  const t2 = await P.evaluate(() => document.querySelector('.hlc-av').innerText.replace(/\s+/g, ' '));
  ok(/No alcanza para la programación: faltan/.test(t2), 'sin M5 el aviso pasa a rojo con lo que falta → ' + t2.slice(0, 120));
  if (process.env.GLX_CAPTURAS) { await P.locator('#hlc-conteo').screenshot({ path: process.env.GLX_CAPTURAS + '/hielo-conteo-falta.png' }); }

  await P.click('[data-hlc-guardar]');
  await P.waitForFunction(() => window.__guardado, null, { timeout: 4000 });
  const g = await P.evaluate(() => window.__guardado);
  ok(g && /_(DÍA|NOCHE)$/.test(g.id) && g.maquinas.M1.bolsas === 13 && g.maquinas.M1.min === 25 && g.maquinas.M5.bolsas === 0 && g.kgBolsa === 3.25 && g.resultado.alcanza === false && g.rev === 1,
    'guardar: documento por bloque con bolsas y minutos de cada máquina y el resultado · ' + (g && g.id));
  // 11/12/2026: dentro del módulo de Hielo (menú «Conteo de máquinas», solo Hielo en cubos) y aviso en «Avance y cierre».
  await P.evaluate(g => { glacialHieloConteo.estado.docs = [g]; glacialHieloConteo.estado.ed = null; window.__guardado = null; goReporteHielo('CUBOS'); }, g);
  await P.waitForSelector('#hielo-screen .hl-side', { timeout: 8000 });
  const menu = await P.evaluate(() => [...document.querySelectorAll('#hl-menu button')].map(b => b.innerText.trim()));
  ok(menu.includes('Conteo de máquinas') && menu.indexOf('Conteo de máquinas') === menu.indexOf('Avance y cierre') + 1, 'módulo: «Conteo de máquinas» en el menú, debajo de «Avance y cierre»');
  await P.evaluate(g => {
    // Sin servidor: el módulo vuelve a leer la programación; se repone, y la transacción ve el conteo ya guardado (rev 1).
    const Hd = glacialHieloDatos; if (!Hd.cache.programacion.length) Hd.cache.programacion = ['DÍA', 'NOCHE'].map(tu => ({ id: g.fecha + '_' + tu, fecha: g.fecha, turno: tu, items: [{ marca: 'Glacial', presentacion: '3 kg', bolsas: 4000 }, { marca: 'Glacial', presentacion: '1.5 kg', bolsas: 1000 }] }));
    db.runTransaction = async fn => fn({ get: async () => ({ exists: true, data: () => g }), set: (ref, datos) => { window.__guardado = datos; } });
    hlVista('conteo'); hlSet('cFecha', g.fecha); hlSet('cTurno', g.turno); }, g);
  const m0 = await P.evaluate(() => { const c = document.querySelector('#hielo-screen [data-hlc-caja]'); return c ? { txt: c.innerText.replace(/\s+/g, ' '), m1: c.querySelector('[data-hlc-q="M1"][data-hlc-k="bolsas"]').value, guard: !!c.querySelector('[data-hlc-guardar]') } : null; });
  ok(m0 && /CONTEO DE MÁQUINAS/.test(m0.txt) && m0.m1 === '13' && /No alcanza/.test(m0.txt) && m0.guard, 'módulo: la pantalla trae el conteo guardado del turno elegido, con su aviso y «Guardar conteo»');
  await P.fill('#hielo-screen [data-hlc-q="M5"][data-hlc-k="bolsas"]', '52');
  const m1 = await P.evaluate(() => document.querySelector('#hielo-screen .hlc-av').innerText.replace(/\s+/g, ' '));
  ok(/Alcanza para la programación/.test(m1), 'módulo: al escribir se recalcula ahí mismo → ' + m1.slice(0, 80));
  if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + '/hielo-conteo-modulo.png' });
  await P.click('#hielo-screen [data-hlc-guardar]');
  await P.waitForFunction(() => window.__guardado, null, { timeout: 4000 });
  ok(await P.evaluate(g => window.__guardado.id === g.id && window.__guardado.maquinas.M5.bolsas === 52, g), 'módulo: guarda en el mismo conteo del turno');
  await P.evaluate(g => { glacialHieloConteo.estado.docs = [Object.assign({}, g, { maquinas: Object.assign({}, g.maquinas, { M5: { bolsas: 0, min: 30 } }) })];
    const U = glacialHieloUI; U.S.aFecha = g.fecha; U.S.aTurno = g.turno === 'NOCHE' ? 'NOCHE' : 'DI'; hlVista('avance'); }, g);
  const av = await P.evaluate(() => { const e = [...document.querySelectorAll('#hielo-screen .hl-msg')].find(x => /Conteo/.test(x.innerText)); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
  ok(/⚠️ Conteo: No alcanza para la programación: faltan/.test(av) && /\d+ bolsas\/caída/.test(av) && /[\d,]+ de [\d,]+ kg/.test(av) && /\d+ %/.test(av) && /Ver conteo/.test(av), 'Avance y cierre: mini resumen «⚠️ Conteo: No alcanza…» + bolsas/caída, kg de programado y % con «Ver conteo» → ' + av.slice(0, 160));
  if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + '/hielo-conteo-avance-mini.png' });
  // 11/12/2026: Inicio muestra la tarjeta del conteo del turno (y las dos con «Todo el día»).
  await P.evaluate(g => { const U = glacialHieloUI; U.S.fecha = g.fecha; U.S.turno = g.turno === 'NOCHE' ? 'NOCHE' : 'DÍA'; hlVista('inicio'); }, g);
  const ini = await P.evaluate(() => [...document.querySelectorAll('#hielo-screen .hl-conteo-ini')].map(e => e.innerText.replace(/\s+/g, ' ')));
  ok(ini.length === 1 && /CONTEO DE MÁQUINAS/i.test(ini[0]) && /No alcanza/.test(ini[0]) && /BOLSAS POR CAÍDA/i.test(ini[0]) && /HIELO EN EL TURNO/i.test(ini[0]) && /PROGRAMADO/i.test(ini[0]) && /CUMPLIMIENTO/i.test(ini[0]) && /Ver conteo/.test(ini[0]), 'Inicio: tarjeta del conteo con aviso y 4 cifras → ' + (ini[0] || '').slice(0, 160));
  ok(await P.evaluate(() => { const c = document.querySelector('#hielo-screen .hl-conteo-ini'), k = document.querySelector('#hielo-screen .hl-kpis'); return !!(c && k && (c.compareDocumentPosition(k) & Node.DOCUMENT_POSITION_FOLLOWING)); }), 'Inicio: la tarjeta del conteo va antes de los kilos producidos');
  if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + '/hielo-conteo-inicio.png' });
  await P.evaluate(() => hlSet('turno', 'TODOS'));
  const ini2 = await P.evaluate(() => [...document.querySelectorAll('#hielo-screen .hl-conteo-ini')].map(e => e.innerText.replace(/\s+/g, ' ')));
  ok(ini2.length === 2 && /DÍA \+ INTERMEDIO/i.test(ini2[0]) && /NOCHE/i.test(ini2[1]) && ini2.some(x => /Sin conteo en este turno/.test(x) && /Anotar conteo/.test(x)), 'Inicio «Todo el día»: dos tarjetas (Día + Intermedio y Noche); la que no tiene conteo dice «Anotar conteo»');
  await P.evaluate(g => { const U = glacialHieloUI; U.S.aFecha = g.fecha; U.S.aTurno = g.turno === 'NOCHE' ? 'NOCHE' : 'DI'; hlVista('avance'); }, g);
  await P.evaluate(() => { const b = [...document.querySelectorAll('#hielo-screen .hl-msg button')].find(x => /Ver conteo/.test(x.innerText)); b.click(); });
  ok(await P.evaluate(() => glacialHieloUI.S.vista === 'conteo' && !!document.querySelector('#hielo-screen [data-hlc-caja]')), '«Ver conteo» abre la pantalla del conteo');
  await P.evaluate(() => hlProducto('PREMIUM'));
  const menuP = await P.evaluate(() => ({ items: [...document.querySelectorAll('#hl-menu button')].map(b => b.innerText.trim()), vista: glacialHieloUI.S.vista }));
  ok(!menuP.items.includes('Conteo de máquinas') && menuP.vista !== 'conteo', 'Hielo Premium: no muestra «Conteo de máquinas»');
  await P.setViewportSize({ width: 412, height: 900 });
  await P.evaluate(() => { hlProducto('CUBOS'); hlVista('conteo'); });
  const ancho = await P.evaluate(() => { const h = document.getElementById('hielo-screen'); return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, caja: document.querySelector('#hielo-screen [data-hlc-caja]').getBoundingClientRect().right }; });
  ok(ancho.caja <= 412 + 1, 'en celular (412 px) la tarjeta entra en la pantalla ' + JSON.stringify(ancho));
  if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + '/hielo-conteo-modulo-movil.png', fullPage: false });
  // 11/12/2026: guardar dos veces seguidas (sin que llegue el aviso en tiempo real) ya no dice «Otra persona guardó»; un choque de verdad no borra lo escrito.
  await P.evaluate(g => { window.__srv = JSON.parse(JSON.stringify(Object.assign({}, g, { rev: 3 }))); glacialHieloConteo.estado.docs = [window.__srv]; glacialHieloConteo.estado.ed = null;
    db.runTransaction = async fn => fn({ get: async () => ({ exists: !!window.__srv, data: () => JSON.parse(JSON.stringify(window.__srv)) }), set: (ref, d) => { window.__srv = JSON.parse(JSON.stringify(d)); } });
    hlSet('cFecha', g.fecha); }, g);
  const guardarYLeer = async () => { await P.click('#hielo-screen [data-hlc-guardar]'); await P.waitForFunction(() => !glacialHieloConteo.estado.guardando); await P.waitForTimeout(100);
    return P.evaluate(() => ({ msg: (document.querySelector('#hielo-screen .hlc-msg') || {}).innerText || '', rev: window.__srv.rev, m1: document.querySelector('#hielo-screen [data-hlc-q="M1"][data-hlc-k="bolsas"]').value, hist: window.__srv.historial.length })); };
  await P.fill('#hielo-screen [data-hlc-q="M1"][data-hlc-k="bolsas"]', '14');
  const s1 = await guardarYLeer();
  await P.fill('#hielo-screen [data-hlc-q="M1"][data-hlc-k="bolsas"]', '15');
  const s2 = await guardarYLeer();
  ok(s1.rev === 4 && s2.rev === 5 && /Conteo guardado/.test(s2.msg) && s2.m1 === '15', 'guardar dos veces seguidas: las dos se guardan (rev 4 y 5), sin «Otra persona guardó» · ' + s2.msg);
  ok(await P.evaluate(() => { const h = window.__srv.historial[window.__srv.historial.length - 1]; return h.maquinas.M1.bolsas === 15 && !!h.inicio && !!h.fin && !!h.por; }), 'el historial guarda la foto de cada guardado (máquinas, horario y quién)');
  await P.evaluate(() => { window.__srv = Object.assign({}, window.__srv, { rev: 6, actualizadoPor: 'Otra Persona', actualizadoEn: Date.now() }); });
  await P.fill('#hielo-screen [data-hlc-q="M1"][data-hlc-k="bolsas"]', '16');
  const s3 = await guardarYLeer();
  ok(/Otra Persona guardó este conteo/.test(s3.msg) && s3.m1 === '16' && s3.rev === 6, 'choque real: avisa quién guardó y NO borra lo escrito · ' + s3.msg.slice(0, 90));
  const s4 = await guardarYLeer();
  ok(s4.rev === 7 && /Conteo guardado/.test(s4.msg), 'al pulsar «Guardar conteo» otra vez se guardan los números de la pantalla (rev 7)');
  // 11/12/2026: historial de conteos (Ver, Cambios) y borrado solo del Administrador, con motivo y copia.
  await P.setViewportSize({ width: 1400, height: 1100 });
  await P.evaluate(() => {
    const mq = (b, m) => ({ bolsas: b, min: m });
    window.__lista = [
      { id: '2026-12-10_NOCHE', fecha: '2026-12-10', turno: 'NOCHE', inicio: '19:50', fin: '07:00', rev: 2, maquinas: { M1: mq(8, 23.6), M4: mq(30, 23.16) }, actualizadoPor: 'Sara Supervisora', actualizadoEn: Date.now() - 60000,
        historial: [{ por: 'Sara Supervisora', en: Date.now() - 120000, kg: 9000, inicio: '19:50', fin: '07:00', maquinas: { M1: mq(7, 23.6) } }, { por: 'Sara Supervisora', en: Date.now() - 60000, kg: 9500, inicio: '19:50', fin: '07:00', maquinas: { M1: mq(8, 23.6), M4: mq(30, 23.16) } }] },
      { id: '2026-12-09_DÍA', fecha: '2026-12-09', turno: 'DÍA', inicio: '07:00', fin: '19:00', rev: 1, maquinas: { M5: mq(52, 30) }, actualizadoPor: 'Leo Turno', actualizadoEn: Date.now() - 86400000, historial: [{ por: 'Leo Turno', en: Date.now() - 86400000, kg: 7000 }] }];
    const orig = db.collection.bind(db);
    db.collection = nombre => { const c = orig(nombre); if (nombre !== 'hieloConteos') return c;
      return Object.assign(Object.create(c), { where: () => ({ get: async () => ({ docs: window.__lista.map(d => ({ data: () => JSON.parse(JSON.stringify(d)) })) }), onSnapshot: () => () => {} }), doc: id => Object.assign(c.doc(id), { __id: id }) }); };
    // Sesión de prueba (sin servidor): el borrado exige un uid.
    const au = firebase.auth(); try { Object.defineProperty(au, 'currentUser', { configurable: true, get: () => ({ uid: 'u-prueba' }) }); } catch (_) { /* ya definida */ }
    if (!firebase.auth().currentUser) { const o = firebase.auth; firebase.auth = () => Object.assign(Object.create(o()), { currentUser: { uid: 'u-prueba' } }); }
    window.__tx = { sets: [], dels: [] };
    db.runTransaction = async fn => fn({ get: async ref => { const d = window.__lista.find(x => x.id === ref.__id); return { exists: !!d, data: () => JSON.parse(JSON.stringify(d)) }; },
      set: (ref, d) => window.__tx.sets.push(JSON.parse(JSON.stringify(d))), delete: ref => window.__tx.dels.push(ref.__id) });
    const H = glacialHieloConteo.historial; H.lista = null; H.desde = '2026-12-01'; H.hasta = '2026-12-31'; H.turno = 'TODOS'; H.borrados = [];
    glacialHieloConteo.estado.docs = [];
    hlVista('conteo');
  });
  await P.waitForFunction(() => document.querySelectorAll('#hlc-hist tbody tr').length >= 2, null, { timeout: 5000 });
  const h1 = await P.evaluate(() => ({ filas: [...document.querySelectorAll('#hlc-hist tbody tr')].map(r => r.innerText.replace(/\s+/g, ' ').trim()), borrar: document.querySelectorAll('#hlc-hist [data-hlc-hborrar]').length }));
  ok(h1.filas.length === 2 && /^10\/12\/2026 Noche 2/.test(h1.filas[0]) && /Cambios \(2\)/.test(h1.filas[0]) && /Leo Turno/.test(h1.filas[1]) && h1.borrar === 2, 'historial: lista los conteos (más nuevo primero) con máquinas, kg, quién y «Cambios (n)»; el Administrador ve «Borrar» · ' + h1.filas[0].slice(0, 90));
  await P.click('#hlc-hist [data-hlc-hcamb="2026-12-10_NOCHE"]');
  const camb = await P.evaluate(() => [...document.querySelectorAll('#hlc-hist .hlc-camb div')].map(d => d.innerText));
  ok(camb.length === 2 && /M1: 8 bolsas \/ 23.6 min · M4: 30 bolsas/.test(camb[0]) && /M1: 7 bolsas/.test(camb[1]), '«Cambios» muestra cada guardado (el último primero) con quién, kg y bolsas por máquina');
  if (process.env.GLX_CAPTURAS) await P.locator('#hlc-hist').screenshot({ path: process.env.GLX_CAPTURAS + '/hielo-conteo-historial.png' });
  await P.click('#hlc-hist [data-hlc-hver="2026-12-09|DÍA"]');
  ok(await P.evaluate(() => glacialHieloUI.S.cFecha === '2026-12-09' && glacialHieloUI.S.cTurno === 'DÍA' && /Día \+ Intermedio/.test(document.querySelector('#hielo-screen [data-hlc-caja] h3').innerText)), '«Ver» abre ese conteo en la tarjeta de arriba');
  await P.click('#hlc-hist [data-hlc-hborrar="2026-12-10_NOCHE"]');
  const dis0 = await P.evaluate(() => document.querySelector('#hlc-hist [data-hlc-hconf]').disabled);
  await P.fill('#hlc-hist [data-hlc-hmotivo]', 'abc');
  const dis1 = await P.evaluate(() => document.querySelector('#hlc-hist [data-hlc-hconf]').disabled);
  await P.fill('#hlc-hist [data-hlc-hmotivo]', 'Conteo de prueba duplicado');
  const dis2 = await P.evaluate(() => document.querySelector('#hlc-hist [data-hlc-hconf]').disabled);
  ok(dis0 && dis1 && !dis2, 'borrar pide motivo: el botón se habilita con 5 letras o más');
  await P.click('#hlc-hist [data-hlc-hconf]');
  await P.waitForFunction(() => /Conteo borrado/.test((document.getElementById('hlc-hist') || {}).innerText || ''), null, { timeout: 4000 });
  const bor = await P.evaluate(() => ({ tx: window.__tx, filas: [...document.querySelectorAll('#hlc-hist tbody tr')].map(r => r.innerText) }));
  const copia = bor.tx.sets[0] || {};
  ok(bor.tx.dels.join() === '2026-12-10_NOCHE' && /^2026-12-10_NOCHE__\d+$/.test(copia.id) && copia.motivo === 'Conteo de prueba duplicado' && copia.conteo && copia.conteo.id === '2026-12-10_NOCHE' && copia.eliminadoUid === 'u-prueba',
    'borrar: en una sola transacción deja la copia (con motivo y el conteo) y borra el conteo · ' + copia.id);
  ok(bor.filas.length === 1 && /Leo Turno/.test(bor.filas[0]), 'el conteo borrado sale del historial');
  await P.evaluate(() => { window.__admPrevio = state.user; state.user = Object.assign({}, state.user, { rol: 'Supervisor', permisos: ['hielo', 'hieloRegistrar'] }); glacialHieloUI.pintar(); });
  ok(await P.evaluate(() => document.querySelectorAll('#hlc-hist [data-hlc-hborrar]').length === 0 && document.querySelectorAll('#hlc-hist [data-hlc-hcamb]').length === 1), 'quien no es Administrador ve el historial pero no «Borrar»');
  await P.evaluate(() => { state.user = window.__admPrevio; });
  ok(D.errores.length === 0, 'sin errores de consola' + (D.errores.length ? ' → ' + D.errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar(); console.log(fallas ? '\n' + fallas + ' FALLAS' : '\nTodo bien'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
