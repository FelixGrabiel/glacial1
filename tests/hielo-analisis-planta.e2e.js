/* Hielo › Resumen de planta › «¿Qué pasó en la planta?» en navegador real: las 8 gráficas con su frase, y el período de 7, 14 o 21 días.
   Uso: node tests/hielo-analisis-planta.e2e.js (GLX_CAPTURAS=/carpeta guarda una captura). Datos de prueba, marcas ficticias. */
'use strict';
const { iniciar } = require('./ayuda/graficos-e2e.js');
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar(); const D = await H.abrir(1400, 1000); const P = D.page;
  await P.evaluate(() => { document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block'; state.user = { rol: 'Administrador', nombre: 'Ana', username: 'ana', permisos: 'todos' }; state.showWelcome = false; goReporteHielo(); });
  await P.waitForSelector('.hl-app', { timeout: 6000 });
  await P.evaluate(() => {
    const F = (marca, presentacion, bolsas, estacion, horas) => ({ marca, presentacion, bolsas, estacion, horas });
    const R = glacialHieloDatos.cache; R.reportes = [];
    const f = d => '2026-12-' + String(d).padStart(2, '0');
    for (let d = 1; d <= 14; d++) {
      const k = d % 4;
      R.reportes.push({ id: f(d) + '_NOCHE', fecha: f(d), turno: 'NOCHE', estado: 'FINALIZADO', personas: 10, caidas: k === 1,
        produccion: [F('Marca Norte', '3 kg', 1400 + k * 150, 'Tolva manual', 5), F('Marca Sur', '3 kg', 700 + k * 100, 'Env. automática', 3), F('Marca Este', '1.5 kg', 600, 'Tolva manual', 1)],
        paradas: k === 2 ? [{ motivo: 'Falla de equipo', inicio: '01:30', minutos: 90 }] : [], mermas: [{ item: 'Bolsas', marca: 'Marca Este', unidad: 'UND', cantidad: 15 }, { item: 'Bobinas', marca: 'Marca Norte', unidad: 'KG', cantidad: 6.5 }] });
      R.reportes.push({ id: f(d + 1) + '_DÍA', fecha: f(d + 1), turno: 'DÍA', estado: 'FINALIZADO', personas: 10, caidas: false,
        produccion: [F('Marca Norte', '3 kg', 1900 + k * 120, 'Tolva manual', 6), F('Marca Sur', '3 kg', d === 13 ? 2700 : 1200, 'Env. automática', d === 13 ? 2 : 4), F('Marca Este', '1.5 kg', 900, 'Tolva manual', 2)],
        paradas: [{ motivo: 'Otros', inicio: '07:00', minutos: 10 }, { motivo: 'Otros', inicio: '07:10', minutos: 20 }, { motivo: 'Otros', inicio: '12:30', minutos: 60 }],
        mermas: [{ item: 'Bolsas', marca: 'Marca Norte', unidad: 'UND', cantidad: 10 }] });
    }
    R.listo = { reportes: true, programacion: true, config: true };
    hlVista('planta'); hlPlFecha('2026-12-14');
  });
  await P.waitForSelector('#hl-pl-analisis canvas', { timeout: 6000 });
  const graf = await P.evaluate(() => [...document.querySelectorAll('#hl-pl-analisis .hl-an')].map(w => ({ k: w.dataset.grafico, t: (w.querySelector('.hl-an-dato') || {}).textContent || '', lleno: (() => { const c = w.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, v = new Set(); for (let i = 0; i < d.length; i += 4000) v.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return v.size > 2; })() })));
  ok(graf.map(g => g.k).join(',') === 'turnos,paradas,horas,mermas,kgh,uso,capacidad,presentacion', 'se dibujan las 8 gráficas en orden');
  ok(graf.every(g => g.lleno), 'ninguna gráfica está en blanco');
  ok(graf.every(g => g.t.length > 20), 'cada gráfica tiene su frase de respuesta');
  const T = Object.fromEntries(graf.map(g => [g.k, g.t]));
  ok(/La noche produce \d+ % menos que el día/.test(T.turnos), 'noche vs día: ' + T.turnos.slice(0, 70));
  ok(/Al arrancar el turno de las 07:00 se pierden ~30 min por día/.test(T.horas), 'arranque de las 07:00: ~30 min por día');
  ok(/Marca Este pierde/.test(T.mermas) && /Bobina mermada: 84\.5 kg/.test(T.mermas), 'merma por marca y bobina en kg');
  ok(/Revisar las horas de Env\. automática el 14\/12 día/.test(T.kgh), 'pide revisar las horas de la automática del 14/12');
  ok(/34,000 kg/.test(T.capacidad), 'capacidad usada contra 34,000 kg');
  ok(await P.evaluate(() => /Hielo en cubos · últimos 14 días de producción/.test(document.querySelector('.hl-main').innerText)), 'el subtítulo dice el período');
  if (process.env.GLX_CAPTURAS) await P.locator('#hl-pl-analisis').screenshot({ path: process.env.GLX_CAPTURAS + '/hielo-analisis-planta.png' });
  await P.evaluate(() => hlRDDias(7));
  await P.waitForSelector('#hl-pl-analisis canvas', { timeout: 6000 });
  ok(await P.evaluate(() => /últimos 7 días/.test(document.querySelector('.hl-main').innerText) && document.querySelectorAll('#hl-pl-analisis canvas').length === 8), 'con 7 días se vuelven a dibujar las 8 gráficas');
  // Celular: ninguna gráfica ensancha la página.
  await P.setViewportSize({ width: 390, height: 800 });
  ok(await P.evaluate(() => document.documentElement.scrollWidth <= 392), 'en celular la página no se desplaza a lo ancho');
  ok(D.errores.length === 0, 'sin errores de consola' + (D.errores.length ? ' → ' + D.errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar();
  console.log(fallas ? '\n' + fallas + ' falla(s)' : '\nTodo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
