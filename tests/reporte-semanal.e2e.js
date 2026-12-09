/* Menú › Reportes › «Reporte semanal» (62e + 62d, 06/12/2026) en el navegador real, 390 y 1280 px.
   Datos ficticios: botón en el grupo Reportes (no en el Asistente), la imagen (domingo a sábado), semana anterior / siguiente, avisos al pie,
   «Descargar imagen» e «Imagen WhatsApp» (en el computador: descarga y abre WhatsApp). Uso: GLX_LIBS=/ruta node tests/reporte-semanal.e2e.js
   (GLX_CAPTURAS=/carpeta guarda la imagen). */
'use strict';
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
      state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false; window._recordsReady = true;
      window.alert = () => {}; window.confirm = () => true;
      window.GlacialFecha.fechaOperativa = () => '2026-12-02';
      const cu = (marca, presentacion, horaInicio, horaFin, ef, h, prog, np) => ({ marca, presentacion, horaInicio, horaFin, horasTurno: h, ratioNominal: 1000,
        produccion: { efectiva: ef, programada: prog, paletas: Math.round(ef / 300 * 10) / 10 }, paradasNoProgramadas: np ? [{ tiempoMin: np, causa: 'Falla de máquina' }] : [] });
      const rec = (id, linea, fecha, turno, estado, act, cuadros) => ({ id, linea, fecha, turno, grupoTurno: turno === 'NOCHE' ? 'NOCHE' : 'DIA_INTERMEDIO', estadoRegistro: estado, creadoEn: act, actualizadoEn: act, cuadros, personal: [] });
      const P25 = 'Pack_Regular_2.5Lx6und', P625 = 'Pack_Regular_625mlx15und/ln', P1L = 'Pack_Regular_SC_1Lx12und/ln';
      window.__recs = [
        rec('a', 'PET1', '2026-11-30', 'DÍA', 'FINALIZADO', 10, [cu('Marca Norte', P25, '07:00', '16:00', 8000, 9, 9000, 40), cu('Marca Sur', P25, '16:00', '19:00', 3000, 3, 3000)]),
        rec('b', 'PET1', '2026-12-01', 'NOCHE', 'EN_REGISTRO', 11, [cu('Marca Norte', P25, '19:00', '07:00', 15000, 12, 16000, 20)]),
        rec('c', 'PET2', '2026-12-02', 'DÍA', 'FINALIZADO', 20, [cu('Marca Este', P625, '07:00', '12:00', 20000, 5, 21000)]),
        rec('d', 'PET2', '2026-12-02', 'DÍA', 'FINALIZADO', 21, [cu('Marca Oeste', P1L, '12:00', '19:00', 9000, 7, 20000, 30)]),
        rec('f', 'PET2', '2026-12-05', 'DÍA', 'FINALIZADO', 30, [cu('Marca Este', P625, '18:00', '19:00', 1392, 1, 1400)]),
        rec('g', 'PET2', '2026-12-05', 'DÍA', 'FINALIZADO', 31, [cu('Marca Norte', P1L, '18:00', '19:00', 1392, 1, 1400)]),
        rec('h', 'B7L', '2026-12-03', 'DÍA', 'FINALIZADO', 40, [cu('Marca Norte', '7 Litros', '07:00', '19:00', 9000, 12, 10000, 45)]),
        rec('i', 'C20L', '2026-12-04', 'NOCHE', 'FINALIZADO', 41, [cu('Marca Sur', 'Caja 20 Litros', '19:00', '22:00', 500, 3, 600)])];
      loadRecordsOficiales = () => window.__recs; loadRecords = () => window.__recs;
      window.__bajadas = []; descargarArchivo = (b, n) => window.__bajadas.push({ n, t: b.type, s: b.size });
      window.__abiertos = []; window.open = u => { window.__abiertos.push(u); return {}; };
      renderSidebar();
    });
    const menu = await P.evaluate(() => { const b = document.getElementById('btn-reporte-semanal'), g = document.getElementById('sidebar-group-reportes');
      return { ok: !!b && !b.hidden && g.contains(b) && /Reporte semanal/.test(b.textContent) }; });
    ok(menu.ok, `${ancho} px: botón «Reporte semanal» en el grupo Reportes del menú`);
    await P.evaluate(() => goReporteSemanal()); await P.waitForSelector('#rsp img.rsp-img');
    const t = await P.evaluate(() => document.getElementById('main').innerText.replace(/\s+/g, ' '));
    ok(/Reporte semanal de líneas/.test(t) && /domingo a sábado/.test(t) && /domingo 29\/11 al sábado 05\/12/.test(t), `${ancho} px: pantalla propia con la semana de hoy (29/11 al 05/12)`);
    ok(await P.evaluate(() => state.currentTab === 'reporte-semanal' && document.getElementById('btn-reporte-semanal').classList.contains('active')), `${ancho} px: el botón queda marcado como activo`);
    await P.waitForFunction(() => { const i = document.querySelector('#rsp img.rsp-img'); return i && i.complete && i.naturalWidth > 0; });
    const img = await P.evaluate(() => { const i = document.querySelector('#rsp img.rsp-img'); return { w: i.naturalWidth, h: i.naturalHeight, cw: i.clientWidth, alt: i.alt }; });
    ok(img.w === 2160 && img.h > 2000, `${ancho} px: imagen nítida de 1080 px ×2 (${img.w}×${img.h})`);
    ok(img.cw <= ancho && /Semana 49 · domingo 29\/11 al sábado 05\/12\/2026/.test(img.alt), `${ancho} px: la imagen cabe en la pantalla y dice la semana`);
    const v = await P.evaluate(() => document.getElementById('rsp').innerText.replace(/\s+/g, ' '));
    ok(/La imagen lleva 1 aviso para revisar con el supervisor y los turnos sin «Finalizar reporte» al pie/.test(v), `${ancho} px: dice que lleva avisos al pie (doble conteo de PET2 y PET1 en registro)`);
    const lleno = await P.evaluate(() => { const i = document.querySelector('#rsp img.rsp-img'), c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data, col = new Set(); for (let k = 0; k < d.length; k += 4 * 997) col.add(d[k] + ',' + d[k + 1] + ',' + d[k + 2]); return col.size; });
    ok(lleno > 10, `${ancho} px: la imagen tiene contenido (${lleno} colores en la muestra)`);
    if (process.env.GLX_CAPTURAS && ancho === 1280) {
      const b64 = await P.evaluate(() => document.querySelector('#rsp img.rsp-img').src.split(',')[1]);
      require('fs').writeFileSync(process.env.GLX_CAPTURAS + '/reporte-semanal.png', Buffer.from(b64, 'base64'));
    }
    // Vistas (09/12/2026): Día vs Noche por línea y presentación; Solo Día / Solo Noche.
    const vistas = await P.evaluate(() => [...document.querySelectorAll('#rsp [data-rs-vista]')].map(b => b.textContent.trim()).join('|'));
    ok(vistas === 'Toda la semana|Día vs Noche|Solo Día|Solo Noche', `${ancho} px: selector de vista · ${vistas}`);
    await P.click('#rsp [data-rs-vista="turnos"]'); await P.waitForFunction(() => { const i = document.querySelector('#rsp img.rsp-img'); return i && i.complete && i.naturalWidth > 0 && /POR TURNO|Día vs Noche/.test(document.querySelector('[data-rs-vista="turnos"]').getAttribute('aria-pressed') === 'true' ? 'POR TURNO' : ''); });
    const tv = await P.evaluate(() => { const m = glacialReporteSemanalPantalla.modelo(), p2 = m.lineas.find(l => l.codigo === 'PET2'), p1 = m.lineas.find(l => l.codigo === 'PET1');
      return { titulo: m.titulo, archivo: glacialReporteSemanal.nombreArchivo(m), sumas: m.lineas.every(l => l.turnos[0].ef + l.turnos[1].ef === l.ef),
        p1: p1.turnos.map(t => t.ef).join('/'), pres: p2.pres.map(p => p.etiqueta + ':' + p.turnos.map(t => t.ef).join('/')).join(' '),
        h: document.querySelector('#rsp img.rsp-img').naturalHeight };
    });
    ok(tv.titulo === 'PRODUCCIÓN SEMANAL · LÍNEAS · POR TURNO' && tv.sumas && tv.p1 === '11000/15000', `${ancho} px: Día vs Noche · Día + Noche = total de cada línea (PET1 ${tv.p1})`);
    ok(tv.pres === '625 ml × 15:21392/0 1 L Sport Cap × 12:10392/0', `${ancho} px: Día vs Noche también por presentación · ${tv.pres}`);
    ok(tv.archivo === 'Reporte_semanal_lineas_2026-11-29_al_2026-12-05_por_turno.png' && tv.h > 2000, `${ancho} px: imagen por turno y su nombre de archivo`);
    if (process.env.GLX_CAPTURAS && ancho === 1280) {
      const b64 = await P.evaluate(() => document.querySelector('#rsp img.rsp-img').src.split(',')[1]);
      require('fs').writeFileSync(process.env.GLX_CAPTURAS + '/reporte-semanal-turnos.png', Buffer.from(b64, 'base64'));
    }
    await P.click('#rsp [data-rs-vista="NOCHE"]'); await P.waitForTimeout(150);
    const sn = await P.evaluate(() => { const m = glacialReporteSemanalPantalla.modelo(); return m.titulo + '|' + m.lineas.map(l => l.codigo + ':' + l.ef).join(','); });
    ok(sn === 'PRODUCCIÓN SEMANAL · LÍNEAS · TURNO NOCHE|PET1:15000,C20L:500', `${ancho} px: Solo Noche cuenta solo los reportes de noche · ${sn}`);
    await P.click('#rsp [data-rs-vista="semana"]'); await P.waitForTimeout(150);
    // semana anterior: sin datos; siguiente: vuelve
    await P.click('#rsp button[onclick="rsSemana(-1)"]'); await P.waitForTimeout(150);
    ok(/No hay producción registrada en esta semana/.test(await P.evaluate(() => document.getElementById('rsp').innerText)) && /domingo 22\/11 al sábado 28\/11/.test(await P.evaluate(() => document.getElementById('rsp').innerText)), `${ancho} px: ‹ Semana anterior (22/11 al 28/11) sin datos lo dice claro`);
    await P.click('#rsp button[onclick="rsSemana(1)"]'); await P.waitForSelector('#rsp img.rsp-img');
    ok(await P.evaluate(() => /domingo 29\/11/.test(document.getElementById('rsp').innerText)), `${ancho} px: Semana siguiente › vuelve a la semana 49`);
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${ancho} px: sin desborde lateral`);
    ok(await P.evaluate(() => [...document.querySelectorAll('#rsp .rsp-btn')].every(b => b.scrollWidth <= b.clientWidth + 1)), `${ancho} px: los botones muestran su texto completo`);
    // descargar e imagen WhatsApp (computador / sin menú de compartir: descarga y abre WhatsApp)
    await P.click('#rsp button[onclick="rsDescargar()"]'); await P.waitForFunction(() => window.__bajadas.length === 1);
    await P.click('#rsp button[onclick="rsImagen()"]'); await P.waitForFunction(() => window.__abiertos.length === 1, null, { timeout: 8000 });
    const r = await P.evaluate(() => ({ b: window.__bajadas, a: window.__abiertos, msg: document.getElementById('rsp').innerText }));
    ok(r.b.length === 2 && r.b.every(x => x.n === 'Reporte_semanal_lineas_2026-11-29_al_2026-12-05.png' && x.t === 'image/png' && x.s > 20000), `${ancho} px: descarga la imagen PNG con las fechas en el nombre`);
    ok(r.a.length === 1 && /wa\.me/.test(r.a[0]) && /PET1.*26%2C000/.test(decodeURIComponent(r.a[0]).replace(/,/g, '%2C')), `${ancho} px: «Imagen WhatsApp» abre WhatsApp con el resumen de cada línea`);
    ok(/se abrió WhatsApp/.test(r.msg), `${ancho} px: avisa que adjunte la imagen en el chat`);
    // en el celular, la imagen larga va en partes cortadas entre tarjetas
    const partes = await P.evaluate(() => { const m = glacialReporteSemanalPantalla.modelo(); return glacialReporteSemanal.partes(m).map(c => c.height / 2); });
    ok(partes.length >= 1 && partes.every(h => h <= 1900), `${ancho} px: para el celular se parte en ${partes.length} imagen(es) de máx. ~1,600 px (${partes.map(Math.round).join(', ')})`);
    if (ancho === 1280) {
      await P.evaluate(() => { goAsistente(); const A = glacialAsistentePantalla.AP; A.tab = 'historial'; glacialAsistentePantalla.pintar(); });
      await P.waitForTimeout(300);
      ok(!/Reporte semanal de líneas/.test(await P.evaluate(() => document.getElementById('main').innerText)), `${ancho} px: ya no está en el Asistente`);
    }
    // sin permiso 'resumen': sin botón
    await P.evaluate(() => { state.user = { rol: 'Supervisor', nombre: 'Sup', username: 'sup', permisos: ['nuevo'] }; renderSidebar(); });
    ok(await P.evaluate(() => document.getElementById('btn-reporte-semanal').hidden), `${ancho} px: sin permiso de Reportes no aparece el botón`);
    const errores = D.errores.filter(e => !/Guardado de|Error guardando|error guardando/i.test(e));
    ok(!errores.length, `${ancho} px: sin errores en la página` + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
    await D.page.close();
  }
  await H.cerrar();
  console.log(fallas ? '\n' + fallas + ' falla(s)' : '\nTodo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
