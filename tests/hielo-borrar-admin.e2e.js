/* Hielo: solo el Administrador borra un reporte (glacial_77). En navegador real: botón «🗑 Borrar» solo para él, ventana con resumen y motivo
   obligatorio, y en UNA transacción: copia en hieloEliminados (id <reporte>__<ms>, motivo, quién, hora del servidor) + borrado del reporte.
   Uso: TZ=America/Lima GLX_LIBS=/ruta node tests/hielo-borrar-admin.e2e.js (no forma parte de las pruebas rápidas). */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
const salida = process.argv[2] || '';
(async () => {
  const H = await iniciar(), D = await H.abrir(1300, 900), P = D.page;
  const entrar = async (u) => {
    await P.evaluate((u) => { document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block'; state.user = u; state.showWelcome = false; goReporteHielo(); }, u);
    await P.waitForTimeout(250);
    await P.evaluate(() => {
      const hoy = new Date(); const f = n => { const d = new Date(hoy); d.setDate(d.getDate() - n); return d.toLocaleDateString('en-CA', { timeZone: 'America/Lima' }); };
      window.__F = [f(1), f(2)];
      const R = glacialHieloDatos.cache;
      R.reportes = [
        { id: f(1) + '_INTERMEDIO', fecha: f(1), turno: 'INTERMEDIO', estado: 'EN_REGISTRO', supervisor: 'Supervisor Prueba', produccion: [], paradas: [], mermas: [], rev: 1 },
        { id: f(2) + '_NOCHE', fecha: f(2), turno: 'NOCHE', estado: 'FINALIZADO', supervisor: 'Supervisor Prueba', produccion: [{ marca: 'Glacial', presentacion: '3 kg', bolsas: 120, lote: '1', horas: 2 }], paradas: [], mermas: [], rev: 3 }];
      R.listo = { reportes: true, programacion: true, config: true };
      // servidor simulado: guarda en __srv lo que confirma la transacción (todo o nada)
      window.__srv = { reportes: Object.fromEntries(R.reportes.map(x => [x.id, JSON.parse(JSON.stringify(x))])), eliminados: {} };
      window.__falla = false;
      const au = firebase.auth(); try { Object.defineProperty(au, 'currentUser', { configurable: true, get: () => ({ uid: 'u-prueba' }) }); } catch (_) { /* ya definida */ }
      if (!firebase.auth().currentUser) { const o = firebase.auth; firebase.auth = () => Object.assign(Object.create(o()), { currentUser: { uid: 'u-prueba' } }); }
      db.runTransaction = async fn => {
        const ops = [];
        const tx = { get: async ref => { const d = __srv.reportes[ref.id]; return { exists: !!d, data: () => JSON.parse(JSON.stringify(d)) }; },
          set: (ref, d) => ops.push(['set', ref, d]), delete: ref => ops.push(['del', ref]) };
        const r = await fn(tx);
        if (__falla) throw new Error('permiso denegado (servidor)');
        ops.forEach(([o, ref, d]) => { const col = ref.parent ? ref.parent.id : ref.__col; if (o === 'set') (col === 'hieloEliminados' ? __srv.eliminados : __srv.reportes)[ref.id] = d; else delete __srv.reportes[ref.id]; });
        window.__ops = ops.map(([o, ref, d]) => ({ o, col: ref.parent ? ref.parent.id : '', id: ref.id, d }));
        return r;
      };
    });
  };
  const U = (rol, permisos) => ({ rol, nombre: 'Persona Prueba', username: 'p', permisos: permisos || [] });
  const historial = () => P.evaluate(() => { hlVista('historial'); return [...document.querySelectorAll('.hl-main tbody tr')].map(tr => ({ txt: tr.innerText, borrar: !!tr.querySelector('.hl-borrar') })); });

  // Supervisor (aunque pueda reabrir): no ve el botón y por código se rechaza
  await entrar(U('Supervisor', ['produccionActual', 'hieloReabrir']));
  let h = await historial();
  ok(h.length === 2 && h.every(x => !x.borrar), 'Supervisor con «reabrir»: el Historial no muestra «Borrar»');
  ok(await P.evaluate(async () => { try { await glacialHieloDatos.borrarReporte(__F[0] + '_INTERMEDIO', 'por error'); return false; } catch (e) { return /Solo el Administrador/.test(e.message); } }), 'y borrar por código se rechaza sin tocar el servidor');
  ok(await P.evaluate(() => Object.keys(__srv.reportes).length === 2), 'el servidor sigue con los 2 reportes');

  // Administrador
  await entrar(U('Administrador', 'todos'));
  h = await historial();
  ok(h.length === 2 && h.every(x => x.borrar), 'Administrador: cada fila del Historial tiene «🗑 Borrar»');
  // tocar Borrar no abre el reporte (stopPropagation)
  await P.click('.hl-main tbody tr:nth-child(2) .hl-borrar');
  let st = await P.evaluate(() => ({ vista: document.querySelector('.hl-main h1').innerText, modal: !!document.querySelector('.hl-modal'), txt: (document.querySelector('.hl-modal') || {}).innerText || '', dis: document.getElementById('hl-bok').disabled }));
  ok(/Historial/.test(st.vista) && st.modal, 'tocar «Borrar» abre la ventana y NO abre el reporte');
  ok(/FINALIZADO/.test(st.txt) && /120 bolsas/.test(st.txt) && /NOCHE/.test(st.txt), 'la ventana muestra el resumen y avisa en rojo que está FINALIZADO con producción');
  ok(st.dis, '«Borrar definitivamente» desactivado sin motivo');
  await P.fill('#hl-bmotivo', 'abc');
  ok(await P.evaluate(() => document.getElementById('hl-bok').disabled), 'sigue desactivado con menos de 5 caracteres');
  await P.keyboard.press('Escape');
  ok(await P.evaluate(() => !document.querySelector('.hl-modal') && Object.keys(__srv.reportes).length === 2), 'Escape cierra sin borrar nada');

  // borrar el EN_REGISTRO vacío
  await P.click('.hl-main tbody tr:nth-child(1) .hl-borrar');
  st = await P.evaluate(() => (document.querySelector('.hl-modal') || {}).innerText || '');
  ok(!/FINALIZADO y tiene producción/.test(st), 'un reporte en registro sin producción no muestra el aviso rojo');
  await P.fill('#hl-bmotivo', 'Reporte abierto por error');
  ok(await P.evaluate(() => !document.getElementById('hl-bok').disabled), 'con motivo se activa «Borrar definitivamente»');
  if (salida) await P.screenshot({ path: salida, clip: { x: 0, y: 0, width: 1300, height: 900 } });
  await P.click('#hl-bok'); await P.waitForTimeout(150);
  const r = await P.evaluate(() => ({ srv: Object.keys(__srv.reportes), el: Object.entries(__srv.eliminados), ops: __ops, cache: glacialHieloDatos.cache.reportes.map(x => x.id), msg: (document.querySelector('.hl-msg.k') || {}).innerText || '', filas: document.querySelectorAll('.hl-main tbody tr').length, F: __F }));
  const id = r.F[0] + '_INTERMEDIO';
  ok(r.ops.length === 2 && r.ops[0].o === 'set' && r.ops[0].col === 'hieloEliminados' && r.ops[1].o === 'del' && r.ops[1].col === 'hieloReportes' && r.ops[1].id === id, 'una sola transacción: copia en hieloEliminados + borrado del reporte');
  const [cid, c] = r.el[0] || [];
  ok(r.el.length === 1 && new RegExp('^' + id + '__\\d{13}$').test(cid) && c.id === cid, 'la copia se llama <reporte>__<milisegundos> y lleva su propio id (lo que exige el servidor)');
  ok(c && c.reporte && c.reporte.id === id && c.motivo === 'Reporte abierto por error' && c.eliminadoPor === 'Persona Prueba' && c.eliminadoUid === 'u-prueba', 'la copia guarda el reporte completo, el motivo y quién');
  ok(c && c.eliminadoEn && typeof c.eliminadoEn === 'object', 'la hora es la del servidor (serverTimestamp), no la del equipo');
  ok(!r.srv.includes(id) && !r.cache.includes(id) && r.filas === 1, 'el reporte desaparece del servidor, de la copia de la página y del Historial');
  ok(/Reporte borrado/.test(r.msg), 'mensaje de confirmación');

  // si el servidor rechaza: no se borra nada y se informa
  await P.evaluate(() => { window.__falla = true; });
  await P.click('.hl-main tbody tr:nth-child(1) .hl-borrar');
  await P.fill('#hl-bmotivo', 'Prueba de rechazo');
  await P.click('#hl-bok'); await P.waitForTimeout(150);
  const f = await P.evaluate(() => ({ srv: Object.keys(__srv.reportes).length, el: Object.keys(__srv.eliminados).length, msg: (document.querySelector('.hl-msg.e') || {}).innerText || '', filas: document.querySelectorAll('.hl-main tbody tr').length }));
  ok(f.srv === 1 && f.el === 1 && /permiso denegado/.test(f.msg) && f.filas === 1, 'si el servidor rechaza: no se borra ni se copia nada y se muestra el error');

  // en el reporte abierto: botón junto a «Reabrir (Administrador)»
  await P.evaluate(() => { window.__falla = false; hlAbrir(__F[1], 'NOCHE'); hlVista('registro'); });
  const b = await P.evaluate(() => [...document.querySelectorAll('.hl-main button')].map(x => x.innerText.trim()));
  ok(b.some(x => /Reabrir \(Administrador\)/.test(x)) && b.some(x => /Borrar reporte \(Administrador\)/.test(x)), 'el reporte abierto tiene «🗑 Borrar reporte (Administrador)» junto a «Reabrir»');
  await P.evaluate(() => { hlBorrarPedir(__F[1] + '_NOCHE'); });
  await P.fill('#hl-bmotivo', 'Duplicado del turno');
  await P.click('#hl-bok'); await P.waitForTimeout(150);
  const z = await P.evaluate(() => ({ vista: document.querySelector('.hl-main h1').innerText, srv: Object.keys(__srv.reportes).length, el: Object.keys(__srv.eliminados).length }));
  ok(/Historial/.test(z.vista) && z.srv === 0 && z.el === 2, 'al borrar el reporte abierto vuelve al Historial y queda la segunda copia');

  // Administrador en vista (solo lectura): sin botón
  await P.evaluate(() => { window.glacialVista = { activo: () => true }; hlVista('historial'); });
  await P.evaluate(() => { glacialHieloDatos.cache.reportes.push({ id: 'x', fecha: __F[0], turno: 'DÍA', estado: 'EN_REGISTRO', produccion: [], paradas: [], mermas: [], rev: 1 }); hlVista('historial'); });
  ok(await P.evaluate(() => !document.querySelector('.hl-borrar')), 'Administrador en modo vista (solo lectura): no ve «Borrar»');

  await H.cerrar();
  console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
