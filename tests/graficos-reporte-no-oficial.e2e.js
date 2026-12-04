/* Producción › Historial › 📊 Gráficos de un reporte que NO cuenta como oficial (04/12/2026). Caso real PET1 02/12 DÍA: dos reportes
   FINALIZADOS y una copia EN REGISTRO del mismo turno; «Gráficos» de la copia dejaba la pantalla en blanco (no estaba en la lista oficial).
   Ahora se muestra con un aviso. Datos ficticios. Uso: GLX_LIBS=/ruta node tests/graficos-reporte-no-oficial.e2e.js */
'use strict';
const { iniciar, LIBS } = require('./ayuda/graficos-e2e.js');
if (!LIBS) { console.log('Falta GLX_LIBS. Prueba omitida.'); process.exit(0); }
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
(async () => {
  const H = await iniciar(); const D = await H.abrir(1300, 950); const P = D.page;
  const r = await P.evaluate(async () => {
    document.getElementById('login-screen').style.display = 'none'; document.getElementById('app-screen').style.display = 'block';
    state.user = { rol: 'Administrador', nombre: 'Admin', username: 'admin', permisos: 'todos' }; state.showWelcome = false; window._recordsReady = true;
    const mk = (id, est, ef, ini, fin, creado) => { const x = Object.assign(blankRecord('PET1'), { id, fecha: '2026-12-02', turno: 'DÍA', grupoTurno: 'DIA_INTERMEDIO', estadoRegistro: est, creadoEn: creado, timestamp: new Date(creado).toISOString() });
      Object.assign(x.cuadros[0], { marca: 'Scala', presentacion: 'Pack_Regular_2.5Lx6und', horaInicio: ini, horaFin: fin, horasTurno: 10, ratioNominal: 1920, produccion: { programada: 0, efectiva: ef, sopladas: ef + 300, calidad: 3 } });
      x.produccion = x.cuadros[0].produccion; return x; };
    const recs = [mk('r_fin1', 'FINALIZADO', 9612, '07:00', '19:00', 1000), mk('r_copia', 'EN_REGISTRO', 7350, '07:00', '19:00', 2000), mk('r_fin2', 'FINALIZADO', 16962, '07:00', '17:00', 3000)];
    loadRecords = () => recs;
    state.currentLine = 'PET1';
    const oficial = loadRecordsOficiales().some(x => x.id === 'r_copia');
    vergraficosHistorial('r_copia'); await new Promise(z => setTimeout(z, 900));
    const t = document.getElementById('tab-content').innerText;
    let alerta = ''; window.alert = m => { alerta = String(m); };
    const ex = obtenerRegistroExportacion();
    const exporta = !!(ex && ex.rec && ex.rec.id === 'r_copia') && !alerta;
    vergraficosHistorial('r_no_existe'); await new Promise(z => setTimeout(z, 300));
    const t2 = document.getElementById('tab-content').innerText;
    return { oficial, largo: t.length, aviso: /no cuenta en los indicadores/.test(t), registro: /2026-12-02/.test(t), t2, exporta, alerta };
  });
  ok(r.oficial === false, 'la copia EN REGISTRO no está en la lista oficial (por eso salía en blanco)');
  ok(r.largo > 500 && r.registro, 'ahora «Gráficos» de esa copia muestra el tablero (antes quedaba en blanco): ' + r.largo + ' caracteres');
  ok(r.exporta, '«Exportar Excel» de ese reporte funciona (antes: «No se encontró el registro seleccionado»): ' + r.alerta);
  ok(r.aviso, 'con un aviso: no cuenta en los indicadores ni en el Reporte diario');
  ok(/No se encontró ese reporte/.test(r.t2), 'un reporte que ya no existe dice «No se encontró ese reporte» en vez de quedar en blanco');
  ok(!D.errores.length, 'sin errores en la página' + (D.errores.length ? ': ' + D.errores.slice(0, 3).join(' | ') : ''));
  await H.cerrar(); console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
