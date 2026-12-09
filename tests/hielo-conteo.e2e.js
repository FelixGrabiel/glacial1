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
  ok(D.errores.length === 0, 'sin errores de consola' + (D.errores.length ? ' → ' + D.errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar(); console.log(fallas ? '\n' + fallas + ' FALLAS' : '\nTodo bien'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
