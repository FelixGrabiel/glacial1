/* Rotación de supervisores mejorada (07/12/2026): modo PINTAR, botones rápidos, «Repetir hasta el domingo», columna HORAS,
   fila «Cobertura» + aviso antes de publicar, «Rotar semana anterior», secciones plegables y vista de celular por día.
   Abre la app REAL con datos ficticios. Uso: GLX_LIBS=/ruta node tests/rotacion-supervisores-mejoras.e2e.js (GLX_CAPTURAS=/carpeta guarda capturas). */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
const CAP = process.env.GLX_CAPTURAS;

const PREPARAR = () => {
  const USERS = [
    { username: 'ana.t', nombre: 'Ana Torres', rol: 'Supervisor', linea: 'PET1' },
    { username: 'bruno.d', nombre: 'Bruno Díaz', rol: 'Supervisor', linea: 'PET2' },
    { username: 'carla.r', nombre: 'Carla Ríos', rol: 'Supervisor', linea: '' }
  ];
  window.__rot = [];
  window.loadUsers = () => USERS;
  window.loadRotaciones = () => window.__rot;
  window.saveRotaciones = x => { window.__rot = JSON.parse(JSON.stringify(x)); };
  window.__dialogos = [];
  window.confirm = m => { window.__dialogos.push(m); return window.__respuesta !== false; };
  window.alert = m => { window.__dialogos.push(m); };
  // Semana anterior (30/11 – 06/12): Ana día, Bruno noche, Carla descanso.
  const dias = rotSupDias('2026-11-30'), T = (t, i, f) => ({ estado: t, turno: t, inicio: i || '', fin: f || '' });
  const ant = rotSupNueva('2026-11-30');
  ant.detalles = USERS.map((u, k) => ({ username: u.username, nombre: u.nombre, linea: u.linea, dias: Object.fromEntries(dias.map(f => [f, k === 0 ? T('DÍA', '07:00', '19:00') : k === 1 ? T('NOCHE', '19:00', '07:00') : T('DESCANSO')])) }));
  ant.estado = 'CERRADA';
  window.__rot = [ant];
  document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
  state.user = { rol: 'Administrador', nombre: 'Prueba', username: 'admin', permisos: 'todos' }; state.showWelcome = false;
  rotSupSemanaVista = '2026-12-07';
  goRotacionSupervisores();
};

(async () => {
  const H = await iniciar();
  /* ---------- PC 1280 ---------- */
  let D = await H.abrir(1280, 900), P = D.page;
  await P.evaluate(PREPARAR); await P.waitForTimeout(500);
  let r = await P.evaluate(() => ({
    pin: document.querySelectorAll('.rg[data-rg-id="rot-sup"] [data-rg-pincel]').length,
    horas: !!document.querySelector('.rg[data-rg-id="rot-sup"] thead th.rg-tot'),
    cob: (document.querySelector('.rg[data-rg-id="rot-sup"] tfoot') || {}).textContent || '',
    alerta: (document.querySelector('.rot-sup-alerta') || {}).textContent || '',
    sc: (() => { const s = document.querySelector('.rg[data-rg-id="rot-sup"] [data-rg-scroll]'); return s.scrollWidth - s.clientWidth; })(),
    secs: [...document.querySelectorAll('details.rot-sup-sec')].map(d => d.id + ':' + (d.open ? 'abierta' : 'cerrada') + ':' + (d.hidden ? 'oculta' : 'visible')),
    tiempoEnSec: !!document.querySelector('#rot-sup-sec-tiempo-cuerpo #amp-turno-panel'),
    tiempoArriba: (() => { const p = document.getElementById('amp-turno-panel'), g = document.querySelector('.rg[data-rg-id="rot-sup"]'); return !!(p && g && (p.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING)); })()
  }));
  ok(r.pin === 8, 'barra PINTAR con 8 botones (' + r.pin + ')');
  ok(r.horas, 'columna HORAS');
  ok(/Falta día/.test(r.cob) && /Falta noche/.test(r.cob), 'fila Cobertura marca «Falta día/noche» en una semana vacía');
  ok(/Antes de publicar falta cubrir 14 turnos/.test(r.alerta) && /Toda la semana: falta supervisor de día y de noche/.test(r.alerta), 'aviso corto «Antes de publicar falta cubrir 14 turnos · Toda la semana…»');
  ok(r.sc <= 1, 'a 1280 px la semana entra sin scroll horizontal (sobra ' + r.sc + ' px)');
  ok(r.secs.join() === 'rot-sup-sec-tiempo:cerrada:visible,rot-sup-sec-excepciones:cerrada:visible,rot-sup-sec-historial:cerrada:visible', 'secciones plegables debajo del cuadro, cerradas: ' + r.secs.join(' | '));
  ok(r.tiempoEnSec && !r.tiempoArriba, 'el panel «Tiempo de supervisores» quedó dentro de su sección, debajo del cuadro');

  // Rotar semana anterior: Ana recibe lo de Carla (descanso), Bruno lo de Ana (día 07–19), Carla lo de Bruno (noche).
  await P.evaluate(() => { [...document.querySelectorAll('.rg-herr button')].find(b => /Rotar/.test(b.textContent)).click(); });
  await P.waitForTimeout(200);
  r = await P.evaluate(() => { const v = rotSupObtenerVista(); const g = u => v.detalles.find(d => d.username === u).dias['2026-12-07']; return { a: g('ana.t').turno, b: g('bruno.d').turno + ' ' + g('bruno.d').inicio + '-' + g('bruno.d').fin, c: g('carla.r').turno, dlg: window.__dialogos.slice(-1)[0] || '', alerta: (document.querySelector('.rot-sup-alerta') || {}).textContent || '', aud: v.auditoria.slice(-1)[0].accion }; });
  ok(r.a === 'DESCANSO' && r.b === 'DÍA 07:00-19:00' && r.c === 'NOCHE', 'Rotar: Ana←Carla (descanso), Bruno←Ana (día 07–19), Carla←Bruno (noche): ' + [r.a, r.b, r.c].join(' / '));
  ok(/Ana → Bruno → Carla/.test(r.dlg), 'Rotar pide confirmación explicando el orden');
  ok(/Todos los días tienen supervisor/.test(r.alerta) && r.aud === 'ROTÓ SEMANA ANTERIOR', 'tras rotar todo cubierto y queda en auditoría');
  r = await P.evaluate(() => { const t = [...document.querySelectorAll('.rg[data-rg-id="rot-sup"] tbody tr')].map(tr => tr.querySelector('td.rg-tot').textContent.trim()); return t; });
  ok(r[0] === '0 h0 días' && r[1] === '84 h7 días' && r[2] === '84 h7 días', 'HORAS: 0 h / 84 h / 84 h con días trabajados (' + r.join(' | ') + ')');

  // Modo PINTAR: elegir «Descanso» y tocar la celda de Bruno el martes → se asigna sin editor; luego falta DÍA el martes.
  await P.click('.rg[data-rg-id="rot-sup"] [data-rg-pincel="5"]');
  await P.click('.rg[data-rg-id="rot-sup"] tbody td[data-rg-f="bruno.d"][data-rg-d="1"]');
  await P.waitForTimeout(150);
  r = await P.evaluate(() => ({ t: rotSupObtenerVista().detalles.find(d => d.username === 'bruno.d').dias['2026-12-08'].turno, alerta: (document.querySelector('.rot-sup-alerta') || {}).textContent || '', pie: document.querySelectorAll('.rg[data-rg-id="rot-sup"] tfoot td.rg-pie-c')[1].textContent, ayuda: (document.querySelector('.rg-pin-ayuda') || {}).textContent || '' }));
  ok(r.t === 'DESCANSO', 'PINTAR: un toque asigna DESCANSO a Bruno el martes');
  ok(/falta cubrir 1 turno/.test(r.alerta) && /Mar 08\/12 · DÍA sin supervisor/.test(r.alerta) && /Falta día/.test(r.pie), 'Cobertura avisa: Mar 08/12 · DÍA sin supervisor');
  ok(/Pintando «Descanso»/.test(r.ayuda), 'se ve qué se está pintando');
  if (CAP) await P.screenshot({ path: CAP + '/rot-sup-pc.png', fullPage: true });
  await P.keyboard.press('Escape');
  await P.click('.rg[data-rg-id="rot-sup"] [data-rg-pincel="5"]').catch(() => {});
  await P.evaluate(() => { const s = window.glacialRotGrid.estado('rot-sup'); s.pincel = null; renderRotacionSupervisores(); });

  // Botón rápido del editor + Repetir hasta el domingo.
  await P.click('.rg[data-rg-id="rot-sup"] tbody td[data-rg-f="ana.t"][data-rg-d="2"]');
  await P.click('[data-rg-editor] [data-rg-rapido="2"]');   // Intermedio 14–22
  await P.waitForTimeout(150);
  await P.click('[data-rg-editor] [data-rg-repetir]');
  await P.waitForTimeout(150);
  r = await P.evaluate(() => { const d = rotSupObtenerVista().detalles.find(x => x.username === 'ana.t').dias; return ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-13'].map(f => d[f].turno + (d[f].inicio ? ' ' + d[f].inicio + '-' + d[f].fin : '')); });
  ok(r[0] === 'DESCANSO' && r.slice(1).every(x => x === 'INTERMEDIO 14:00-22:00'), 'botón rápido «Intermedio 14–22» + «Repetir hasta el domingo» (mié→dom): ' + r.join(' | '));

  // Publicar con un turno sin cubrir: avisa y deja publicar si se confirma; si se cancela, no publica.
  await P.evaluate(() => { window.__respuesta = false; window.__dialogos = []; rotSupPublicar(); });
  r = await P.evaluate(() => ({ e: rotSupObtenerVista().estado, d: window.__dialogos[0] || '' }));
  ok(r.e === 'BORRADOR' && /Falta cubrir 1 turno/.test(r.d) && /¿Publicar de todos modos\?/.test(r.d), 'Publicar con faltas: pregunta y, si se cancela, sigue en BORRADOR');
  await P.evaluate(() => { window.__respuesta = true; window.__dialogos = []; rotSupPublicar(); });
  r = await P.evaluate(() => rotSupObtenerVista().estado);
  ok(r === 'PUBLICADA', 'confirmando, se publica igual');

  // Reemplazo / cobertura desde el editor: abre la sección con supervisor y día puestos.
  await P.click('.rg[data-rg-id="rot-sup"] tbody td[data-rg-f="carla.r"][data-rg-d="3"]');
  await P.evaluate(() => { [...document.querySelectorAll('[data-rg-editor] [data-rg-accion]')].find(b => /Reemplazo/.test(b.textContent)).click(); });
  r = await P.evaluate(() => ({ open: document.getElementById('rot-sup-sec-excepciones').open, o: document.getElementById('rot-sup-ex-original').value, f: document.getElementById('rot-sup-ex-fecha').value, t: document.getElementById('rot-sup-ex-turno').value }));
  ok(r.open && r.o === 'carla.r' && r.f === '2026-12-10' && r.t === 'NOCHE', '«Reemplazo / cobertura…» abre la sección con Carla, 10/12 y NOCHE');
  await P.evaluate(() => renderRotacionSupervisores());
  r = await P.evaluate(() => document.getElementById('rot-sup-sec-excepciones').open);
  ok(r, 'la sección abierta sigue abierta al redibujar');
  ok(D.errores.length === 0, 'sin errores de página' + (D.errores.length ? ': ' + D.errores.slice(0, 2).join(' | ') : ''));
  await P.context().close();

  /* ---------- Tablet 768 ---------- */
  D = await H.abrir(768, 1024); P = D.page;
  await P.evaluate(PREPARAR); await P.waitForTimeout(400);
  /* Con el menú lateral abierto el cuadro mide ~440 px: se usa la lista por día (nunca celdas aplastadas). */
  const MEDIR = () => { const g = document.querySelector('.rg[data-rg-id="rot-sup"]'), s = g.querySelector('[data-rg-scroll]'), c = g.querySelector('tbody td.rg-c');
    return { ancho: g.clientWidth, tabla: getComputedStyle(s).display, lista: getComputedStyle(g.querySelector('.rg-movil')).display, sobra: s.scrollWidth - s.clientWidth, celda: c ? c.getBoundingClientRect().width : 0, pag: document.documentElement.scrollWidth }; };
  r = await P.evaluate(MEDIR);
  ok(r.tabla === 'none' ? r.lista === 'block' : (r.celda >= 64 && r.sobra <= 1), 'tablet 768: lista por día o celdas legibles (cuadro ' + r.ancho + ' px, ' + (r.tabla === 'none' ? 'lista' : 'celda ' + Math.round(r.celda) + ' px') + ')');
  ok(r.pag <= 768, 'tablet 768: la página no se desliza a los lados');
  if (CAP) await P.screenshot({ path: CAP + '/rot-sup-tablet.png', fullPage: false });
  await P.context().close();
  D = await H.abrir(1024, 768); P = D.page;
  await P.evaluate(PREPARAR); await P.waitForTimeout(400);
  await P.evaluate(() => { [...document.querySelectorAll('.rg-herr button')].find(b => /Rotar/.test(b.textContent)).click(); });
  r = await P.evaluate(MEDIR);
  ok(r.tabla === 'none' ? r.lista === 'block' : (r.celda >= 64 && r.sobra <= 1), 'tablet horizontal 1024: lista por día o semana completa sin scroll (cuadro ' + r.ancho + ' px, ' + (r.tabla === 'none' ? 'lista' : 'celda ' + Math.round(r.celda) + ' px, sobra ' + r.sobra) + ')');
  if (CAP) await P.screenshot({ path: CAP + '/rot-sup-1024.png', fullPage: false });
  await P.context().close();

  /* ---------- Celular 390 ---------- */
  D = await H.abrir(390, 844); P = D.page;
  await P.evaluate(PREPARAR); await P.waitForTimeout(400);
  await P.evaluate(() => { [...document.querySelectorAll('.rg-herr button')].find(b => /Rotar/.test(b.textContent)).click(); });
  await P.waitForTimeout(200);
  r = await P.evaluate(() => ({
    tabla: getComputedStyle(document.querySelector('.rg[data-rg-id="rot-sup"] [data-rg-scroll]')).display,
    dias: document.querySelectorAll('.rg-movil .rg-md').length,
    lunes: (document.querySelector('.rg-movil .rg-md') || {}).textContent || '',
    pag: document.documentElement.scrollWidth
  }));
  ok(r.tabla === 'none' && r.dias === 7, 'celular: lista por día (7) en vez de la tabla');
  ok(/Cubierto/.test(r.lunes) && /Bruno Díaz/.test(r.lunes) && /Carla Ríos/.test(r.lunes) && /No trabajan \(1\): Ana/.test(r.lunes), 'celular: el lunes muestra quién trabaja, quién descansa y «Cubierto»');
  ok(r.pag <= 390, 'celular: la página no se desliza a los lados (' + r.pag + ' px)');
  await P.evaluate(() => { const b = [...document.querySelectorAll('.rg-movil .rg-md')][1].querySelector('.rg-mi'); b.click(); });
  await P.waitForTimeout(150);
  r = await P.evaluate(() => ({ ed: (document.querySelector('[data-rg-editor] .rg-ed-tit') || {}).textContent || '', rap: document.querySelectorAll('[data-rg-editor] [data-rg-rapido]').length }));
  ok(/martes/.test(r.ed) && r.rap === 8, 'celular: tocar a una persona abre el editor con los 8 botones rápidos (' + r.ed.trim() + ')');
  if (CAP) await P.screenshot({ path: CAP + '/rot-sup-cel.png', fullPage: true });
  ok(D.errores.length === 0, 'celular sin errores de página' + (D.errores.length ? ': ' + D.errores.slice(0, 2).join(' | ') : ''));
  await P.context().close();

  await H.cerrar();
  console.log(fallas ? '\n' + fallas + ' falla(s)' : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();
