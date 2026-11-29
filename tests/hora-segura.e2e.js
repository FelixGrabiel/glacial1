/* 12e-hora-segura.js: escribir una hora con el teclado ya no reinicia el campo aunque la pantalla se redibuje con cada cambio.
   Caso real (28/11/2026): en «Agregar paradas» y otros formularios, al escribir el primer número de la hora el campo se redibujaba y había
   que volver a seleccionarlo. Se prueba con un formulario que redibuja todo en cada «change» (como 29, 66b, 28b) y con el modal real de paradas.
   Uso: GLX_LIBS=/ruta node tests/hora-segura.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar(); const D = await H.abrir(1280, 900), P = D.page;
  ok(await P.evaluate(() => !!window.glacialHoraSegura), 'el módulo carga con la página');
  // Formulario que redibuja TODO en cada change (lo que hacían varias pantallas).
  const montar = () => P.evaluate(() => {
    const c = document.createElement('div'); c.id = 'hs-prueba'; c.style.cssText = 'position:fixed;top:10px;left:10px;z-index:99999;background:#fff;padding:10px';
    document.body.appendChild(c);
    window.hsEstado = { hora: '21:00', avisos: 0, guardado: null };
    window.hsPintar = () => { c.innerHTML = `<input type="time" id="hs-h" value="${hsEstado.hora}" onchange="hsEstado.hora=this.value;hsEstado.avisos++;hsPintar()"><input id="hs-otro"><input type="time" id="hs-libre" value="21:00"><button id="hs-g" onclick="hsEstado.guardado=hsEstado.hora">Guardar</button>`; };
    hsPintar();
  });
  await montar();
  // Lo que da el teclado en un campo igual que NO se redibuja (el formato 12/24 h depende del equipo): la hora esperada.
  const teclear = async t => { for (const k of t) { await P.keyboard.type(k); await P.waitForTimeout(50); } };
  const esperado = async teclas => { await P.evaluate(() => { const v = document.getElementById('hs-libre'), l = v.cloneNode(); l.value = '21:00'; v.replaceWith(l); l.focus(); }); await teclear(teclas); return P.evaluate(() => document.getElementById('hs-libre').value); };
  const E1 = await esperado('2315'), E2 = await esperado('0745'), E3 = await esperado('1230'), E4 = await esperado('0315');
  ok(E1 !== '21:00', 'el teclado cambia la hora en un campo normal (' + [E1, E2, E3, E4].join(' ') + ')');
  await P.evaluate(() => { hsEstado.hora = '21:00'; hsPintar(); document.getElementById('hs-h').focus(); });
  await teclear('2315');
  const mientras = await P.evaluate(() => ({ v: document.getElementById('hs-h').value, foco: document.activeElement && document.activeElement.id, avisos: hsEstado.avisos }));
  ok(mientras.foco === 'hs-h' && mientras.avisos === 0, 'mientras se escribe el campo no se redibuja ni pierde el foco (' + JSON.stringify(mientras) + ')');
  ok(mientras.v === E1, 'se pueden escribir los 4 números seguidos sin volver a seleccionar (' + mientras.v + ' = ' + E1 + ')');
  await P.click('#hs-g');
  const tras = await P.evaluate(() => ({ guardado: hsEstado.guardado, hora: hsEstado.hora, avisos: hsEstado.avisos }));
  ok(tras.hora === E1 && tras.avisos === 1, 'al salir del campo el aviso llega una sola vez con la hora completa');
  ok(tras.guardado === E1, 'el clic en «Guardar» no se pierde y guarda la hora nueva aunque la pantalla se redibujó');
  // Tab: el aviso llega y el foco sigue en el campo siguiente.
  await P.evaluate(() => { hsEstado.hora = '21:00'; hsPintar(); document.getElementById('hs-h').focus(); }); await teclear('0745');
  for (let k = 0; k < 4 && await P.evaluate(() => document.activeElement && document.activeElement.id === 'hs-h'); k++) await P.keyboard.press('Tab');   // Tab recorre las partes de la hora y luego sale
  await P.waitForTimeout(100);
  const tab = await P.evaluate(() => ({ hora: hsEstado.hora, foco: document.activeElement && document.activeElement.id }));
  ok(tab.hora === E2 && tab.foco === 'hs-otro', 'con Tab se entrega la hora y el foco pasa al campo siguiente (' + JSON.stringify(tab) + ')');
  // Enter entrega en el acto.
  await P.evaluate(() => { hsEstado.hora = '21:00'; hsPintar(); document.getElementById('hs-h').focus(); }); await teclear('1230'); await P.keyboard.press('Enter');
  ok(await P.evaluate(e => hsEstado.hora === e, E3), 'Enter entrega la hora en el acto');
  // Sin teclado (selector del celular): el aviso llega al momento, como antes.
  const sinTeclado = await P.evaluate(() => { const el = document.getElementById('hs-h'); el.focus(); const a = hsEstado.avisos; el.value = '05:10'; el.dispatchEvent(new Event('change', { bubbles: true })); return { hora: hsEstado.hora, n: hsEstado.avisos - a }; });
  ok(sinTeclado.hora === '05:10' && sinTeclado.n === 1, 'con el selector (sin teclado) el cambio llega al momento');
  // Modal real «Agregar paradas» (29): hora de inicio escrita entera, y queda guardada en la fila.
  const r = await P.evaluate(async () => {
    document.getElementById('hs-prueba').remove();
    avanceEstado.paradasModal = { linea: 'PET2', fecha: '2026-11-27', turno: 'NOCHE', filas: [{ id: 'x', tipo: 'NO_PROGRAMADA', minutos: 42, horaInicio: '21:00', horaFin: '', descripcion: 'Faja rota', origen: 'AVANCE' }], guardando: false };
    window.avPuedeEditarParadas = () => true; avRenderParadasModal();
    return !!document.querySelector('#av-paradas-modal input[type=time]');
  });
  ok(r, 'el modal de paradas se abre con su campo de hora');
  await P.evaluate(() => { const el = document.querySelector('#av-paradas-modal input[type=time]'); el.scrollIntoView(); el.focus(); });
  await teclear('0315');
  const m1 = await P.evaluate(() => ({ foco: document.activeElement && document.activeElement.type, v: document.activeElement && document.activeElement.value }));
  await P.evaluate(() => document.activeElement.blur()); await P.waitForTimeout(50);
  const m2 = await P.evaluate(() => avanceEstado.paradasModal.filas[0].horaInicio);
  ok(m1.foco === 'time' && m1.v === E4 && m2 === E4, 'en «Agregar paradas» la hora se escribe de corrido y queda en la parada (' + JSON.stringify(m1) + ' → ' + m2 + ')');
  ok(!D.errores.length, 'sin errores en la página' + (D.errores.length ? ': ' + D.errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
