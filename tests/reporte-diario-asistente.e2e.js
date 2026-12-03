/* Asistente › Historial › Reportes › «Reporte diario por línea» (83b + 62b/62c, 01/12/2026) en el navegador real, 390 y 1280 px.
   B7L · Mañana + Intermedio con SCALA y BELLS (datos ficticios): tarjeta nueva, vista Todas / Por marca / Total, se actualiza sola
   si cambia un dato, aviso «sin marca», Excel por marca (mismo modelo). Uso: GLX_LIBS=/ruta node tests/reporte-diario-asistente.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar();
  for (const ancho of [390, 1280]) {
    const D = await H.abrir(ancho, 900), P = D.page;
    await P.addScriptTag({ content: require('fs').readFileSync(require('path').join(LIBS, 'node_modules/exceljs/dist/exceljs.min.js'), 'utf8') });   // sin internet: ExcelJS local
    await P.evaluate(() => {
      document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
      state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false; window._recordsReady = true;
      window.alert = () => {}; window.confirm = () => true;
      goAsistente();
      const A = glacialAsistentePantalla.AP; A.tab = 'historial'; A.bloque = 'DIA';
      const F = A.fecha;
      const mer = a => ['Bidones', 'Preformas', 'Tapa', 'Asa', 'Etiqueta', 'Polietileno 48cm'].map((item, i) => ({ item, peso: a[i][0], unidades: a[i][1], ingresada: true }));
      const cu = o => Object.assign({ lote: 'L', fechaVencimiento: '2027-12-01', ratioNominal: 600, paradasProgramadas: [], paradasNoProgramadas: [] }, o);
      window.__rec = { id: 'r-b7l', linea: 'B7L', fecha: F, turno: 'DÍA', grupoTurno: 'DIA_INTERMEDIO', estadoRegistro: 'EN_REGISTRO', registradoPor: 'Supervisor Prueba', creadoEn: 1, personal: [],
        cuadros: [cu({ marca: 'SCALA', presentacion: '7 Litros', horaInicio: '07:00', horaFin: '14:00', horasTurno: 7, produccion: { programada: 5600, efectiva: 4700, sopladas: 5830, calidad: 5 },
            mermas: mer([[12.40, 138], [14.10, 157], [1.05, 222], [0, 0], [0.15, 52], [0.60, 0.02]]), insumos: { cajasPreformas: 1.68, planchasCarton: 604, polietilenoKg: 57.80, stretchFilmKg: 9.45 },
            paradasProgramadas: [{ descripcion: 'Limpieza de llenadora', tiempoMin: 30, horaInicio: '10:00' }, { descripcion: 'Refrigerio', tiempoMin: 60, horaInicio: '12:30' }],
            paradasNoProgramadas: [{ descripcion: 'Atasco en llenadora', tiempoMin: 25, horaInicio: '08:40' }] }),
          cu({ marca: 'BELLS', presentacion: '7 Litros', horaInicio: '14:00', horaFin: '18:40', horasTurno: 14 / 3, produccion: { programada: 4050, efectiva: 3116, sopladas: 3805, calidad: 3 },
            mermas: mer([[8.22, 91], [9.70, 108], [0.72, 153], [0, 0], [0.11, 37], [0.40, 0.01]]), insumos: { cajasPreformas: 1.11, planchasCarton: 400.32, polietilenoKg: 38.35, stretchFilmKg: 6.24 },
            paradasProgramadas: [{ descripcion: 'Cambio de formato', tiempoMin: 45, horaInicio: '14:00' }], paradasNoProgramadas: [{ descripcion: 'Falla en tapadora', tiempoMin: 16, horaInicio: '16:10' }] }),
          { marca: '', horasTurno: 0, produccion: {} }, { marca: '', horasTurno: 0, produccion: {} }] };   // un reporte siempre tiene 4 cuadros
      loadRecordsOficiales = () => [window.__rec]; loadRecords = () => [window.__rec];
      window.__bajadas = []; descargarArchivo = (b, n) => window.__bajadas.push({ b, n });
      glacialAsistentePantalla.pintar();
    });
    await P.waitForTimeout(500);
    await P.evaluate(() => glacialAsistentePantalla.pintar());
    const main = () => P.evaluate(() => document.getElementById('main').innerText.replace(/\s+/g, ' '));
    let t = await main();
    ok(/Reportes del día/.test(t) && /1\. Líneas/.test(t) && /2\. ¿Qué necesitas\?/.test(t) && /Reporte General/.test(t) && /Reporte diario por línea/.test(t), `${ancho} px: una sola tarjeta «Reportes del día» con 2 reportes: «Reporte General» y «Reporte diario por línea»`);
    ok(/¿Qué reporte necesito\?/.test(t) && /Lo envía el supervisor al cerrar su turno/.test(t) && /Lo envía el Asistente una vez al día/.test(t), `${ancho} px: cada opción dice para qué sirve y quién la envía, con la guía «¿Qué reporte necesito?»`);
    ok(!/Reportes en Excel/.test(t) && !/Resumen por línea/.test(t) && (t.match(/Reporte diario por línea/g) || []).length === 1, `${ancho} px: ya no hay tarjetas ni reportes repetidos (Resumen por línea)`);
    if (process.env.GLX_CAPTURAS) { await P.evaluate(() => { const g = document.querySelector('.ap-rep-guia'); if (g) g.open = true; }); const card = P.locator('section,div.ap-card,div[class*="tarjeta"]').filter({ hasText: 'Reportes del día' }).filter({ hasText: '¿Qué reporte necesito?' }).last(); await card.screenshot({ path: process.env.GLX_CAPTURAS + `/reportes-del-dia-${ancho}.png` }).catch(() => {}); }
    // dos líneas marcadas: la vista trae una pestaña por línea
    await P.evaluate(() => { apRepTodas(false); apRepLinea('PET1', true); apRepLinea('B7L', true); glacialAsistentePantalla.pintar(); });
    await P.click('button[onclick="rdPrevia(apRepLineas())"]'); await P.waitForSelector('#rd-prev');
    const tabsL = await P.evaluate(() => [...document.querySelectorAll('#rd-prev .rd-regs .rd-tab')].map(b => b.innerText.trim()).join('|'));
    ok(/PET 1/.test(tabsL) && /B7L/.test(tabsL), `${ancho} px: con 2 líneas marcadas, una pestaña por línea (${tabsL})`);
    ok(/No hay reporte de PET1/.test(await P.evaluate(() => document.getElementById('rd-prev').innerText)), `${ancho} px: una línea sin reporte lo dice claro`);
    await P.click('#rd-prev .rd-regs .rd-tab >> text=B7L'); await P.waitForTimeout(200);
    const vista = () => P.evaluate(() => document.getElementById('rd-prev').innerText.replace(/\s+/g, ' '));
    let v = await vista();
    ok(/igual al Excel/.test(v) && /SCALA 7 Litros/.test(v) && /BELLS 7 Litros/.test(v) && /2 marcas/.test(v), `${ancho} px: vista previa con una tarjeta por marca`);
    ok(/4,700 und/.test(v) && /3,116 und/.test(v) && /07:00–14:00/.test(v), `${ancho} px: cada marca con su horario y producción`);
    ok(/2\.94%/.test(v) && /115 min/.test(v), `${ancho} px: SCALA: merma Bidones 2.94 % y 115 min de paradas`);
    ok(await P.evaluate(() => [...document.querySelectorAll('.rd-card')].map(e => getComputedStyle(e).borderLeftColor).filter((c, i, a) => a.indexOf(c) === i).length >= 2), `${ancho} px: cada marca con su color`);
    ok(/Todas las mermas, insumos y paradas tienen marca/.test(v), `${ancho} px: todo tiene marca`);
    await P.click('.rd-tab >> text=Total'); v = await vista();
    ok(/TOTAL TURNO/.test(v) && /7,816 und/.test(v) && /P 135 · NP 41 = 176 min/.test(v) && !/BELLS 7 Litros/.test(v), `${ancho} px: «Total»: 7,816 und · P 135 · NP 41 = 176 min`);
    ok(/2\.93%/.test(v) && /1,004\.32/.test(v), `${ancho} px: total de mermas 2.93 % y planchas 1,004.32 (suma de las marcas)`);
    await P.click('.rd-tab >> text=Todas'); v = await vista();
    ok(/SCALA 7 Litros/.test(v) && /TOTAL TURNO/.test(v), `${ancho} px: «Todas»: marcas y total`);
    // tiempo real: otra persona corrige una merma de BELLS y aparece algo sin marca
    await P.evaluate(() => { const r = JSON.parse(JSON.stringify(window.__rec)); r.cuadros[1].mermas[0].unidades = 120; r.cuadros[2] = { marca: '', horasTurno: 0, produccion: {}, mermas: [{ item: 'Tapa', peso: 0.1, unidades: 20 }] }; window.__rec = r; });
    await P.waitForFunction(() => /SIN MARCA/.test((document.getElementById('rd-prev') || {}).innerText || ''), null, { timeout: 8000 }).catch(() => {});
    v = await vista();
    ok(/SIN MARCA/.test(v) && /Actualizado con los últimos datos/.test(v), `${ancho} px: se actualiza sola cuando cambia un dato (sin tocar nada)`);
    ok(/sin marca/.test(v) && /Asignar marca/.test(v), `${ancho} px: aviso de lo «sin marca» con «Asignar marca»`);
    await P.click('#rd-prev .rd-pie button[onclick="rdExcel()"]');
    await P.waitForFunction(() => window.__bajadas.length > 0, null, { timeout: 20000 }).catch(() => {});
    const hojas = await P.evaluate(async () => { const x = window.__bajadas[0]; if (!x) return null; const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await x.b.arrayBuffer()); const ws = wb.getWorksheet('Reporte diario'); let tx = []; ws.eachRow(r => r.eachCell(c => tx.push(String(c.value && c.value.formula ? '' : (c.value && c.value.richText ? '' : c.value))))); return { n: x.n, hojas: wb.worksheets.map(w => w.name), tx: tx.join(' ') }; });
    ok(hojas && /Reporte_Diario_B7L/.test(hojas.n) && hojas.hojas.includes('Datos por marca') && /MERMAS POR MARCA/.test(hojas.tx) && /SIN MARCA/.test(hojas.tx), `${ancho} px: «Descargar Excel» baja el Excel por marca (mismo modelo): ` + (hojas && hojas.hojas.join(', ')));
    // 03/12/2026: dos reportes FINALIZADOS del mismo turno (Scala en uno, Fontlife en otro) + una copia «en registro»: se ven juntos
    await P.evaluate(() => { if (document.querySelector('#modal-root .modal') && typeof closeModal === 'function') closeModal();
      const F = glacialAsistentePantalla.AP.fecha, cu = (marca, ef, ini, fin) => ({ marca, presentacion: '1 L', horaInicio: ini, horaFin: fin, horasTurno: 4, ratioNominal: 3000, produccion: { programada: 10000, efectiva: ef, sopladas: ef + 50, calidad: 2 }, mermas: [], paradasProgramadas: [], paradasNoProgramadas: [] }), vacio = { marca: '', horasTurno: 0, produccion: {} };
      const r = (id, est, cs, t) => ({ id, linea: 'PET2', fecha: F, turno: 'DÍA', grupoTurno: 'DIA_INTERMEDIO', estadoRegistro: est, registradoPor: 'Sup', creadoEn: t, actualizadoEn: t, personal: [{ nombre: 'Persona ' + id }], cuadros: cs.concat([vacio, vacio, vacio]).slice(0, 4) });
      const lista = [window.__rec, r('a', 'FINALIZADO', [cu('Scala', 12348, '11:00', '15:00')], 2), r('b', 'FINALIZADO', [cu('Fontlife', 4416, '07:35', '11:00')], 1), r('c', 'EN_REGISTRO', [cu('Scala', 99999, '11:00', '15:00')], 3)];
      loadRecordsOficiales = () => lista; loadRecords = () => lista;
      rdPrevia(['PET2']); });
    await P.waitForTimeout(300);
    const v2 = await P.evaluate(() => document.getElementById('rd-prev').innerText.replace(/\s+/g, ' '));
    ok(/Scala/.test(v2) && /Fontlife/.test(v2) && /2 reportes \(finalizados o con marcas finalizadas\)/.test(v2) && /16,764 und/.test(v2) && !/99,999/.test(v2), `${ancho} px: el turno con 2 reportes finalizados muestra Scala + Fontlife juntos (16,764 und) y no cuenta la copia en registro`);
    ok(/Producción efectiva \(PT\)/.test(v2) && /12,348 und/.test(v2) && /4,416 und/.test(v2), `${ancho} px: cada marca muestra su producción efectiva (PT)`);
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${ancho} px: sin desborde lateral`);
    ok(await P.evaluate(() => [...document.querySelectorAll('#rd-prev .rd-t, #rd-prev .rd-kpis')].every(e => e.getBoundingClientRect().right <= document.getElementById('rd-prev').getBoundingClientRect().right + 1)), `${ancho} px: tablas y cifras caben en la tarjeta (no se recortan)`);
    ok(await P.evaluate(() => [...document.querySelectorAll('#rd-prev .rd-pie .ap-btn')].every(b => b.scrollWidth <= b.clientWidth + 1)), `${ancho} px: los botones de abajo muestran su texto completo`);
    if (process.env.GLX_CAPTURAS) { await P.click('.rd-tab >> text=Por marca'); await P.waitForTimeout(200); await P.setViewportSize({ width: ancho, height: 3200 }); await P.waitForTimeout(200); const el = await P.$('#rd-prev'); if (el) await el.screenshot({ path: process.env.GLX_CAPTURAS + `/reporte-diario-asistente-${ancho}.png` }); }
    const errores = D.errores.filter(e => !/Guardado de|Error guardando|error guardando/i.test(e));
    ok(!errores.length, `${ancho} px: sin errores en la página` + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  }
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
