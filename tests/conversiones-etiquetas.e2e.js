/* Conversiones de etiquetas (95b, 04/12/2026) en el navegador, 390 y 1280 px. Datos ficticios; base de datos de mentira en la página.
   · Receta por línea › «Conversiones de etiquetas»: dos grupos (ROLL FEED / ANTIGUA (TERMO)) con la tabla oficial.
   · Modificar: validación, paso de confirmación, guardado de UNA versión nueva (las anteriores intactas) e historial.
   · Insumos › «Etiquetas en kg» (04/12/2026: la conversión es por kg): 50 000 UND de 380 ml RF = 10 kg; real registrado; aviso de factor sospechoso.
   · Un usuario sin «administrar factores» solo consulta.
   Uso: GLX_LIBS=/ruta node tests/conversiones-etiquetas.e2e.js (GLX_CAPTURAS=/carpeta guarda capturas) */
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
      /* Base de datos de mentira solo para apParametros/conversionesEtiquetas y apAuditoria. */
      const docs = {}, oyentes = {};
      const emitir = k => (oyentes[k] || []).forEach(cb => cb({ exists: !!docs[k], data: () => JSON.parse(JSON.stringify(docs[k])) }));
      const refDoc = (c, id) => ({ _k: c + '/' + (id || Math.random()), onSnapshot(cb) { const k = this._k; (oyentes[k] = oyentes[k] || []).push(cb); setTimeout(() => emitir(k), 0); return () => {}; } });
      window.__docs = docs;
      const colReal = db.collection.bind(db);
      db.collection = c => (c === 'apParametros' || c === 'apAuditoria') ? { doc: id => refDoc(c, id) } : colReal(c);
      db.runTransaction = async fn => { const escritos = []; await fn({ get: async r => ({ exists: !!docs[r._k], data: () => JSON.parse(JSON.stringify(docs[r._k])) }), set: (r, d) => escritos.push([r._k, d]) });
          escritos.forEach(([k, d]) => { docs[k] = JSON.parse(JSON.stringify(d, (kk, v) => (v && v._sello) ? 'sello' : v)); emitir(k); }); };
      window.firebase = window.firebase || {}; firebase.firestore = firebase.firestore || {}; firebase.firestore.FieldValue = { serverTimestamp: () => ({ _sello: 1 }) };
      state.user = { rol: 'Administrador', nombre: 'Admin Prueba', username: 'adm', permisos: ['ver_asistente', 'asistenteProduccion', 'gestionarFactores'] }; state.showWelcome = false;
      goAsistente();
      glacialAsistentePantalla.AP.tab = 'receta';
    });
    await P.waitForTimeout(600);
    await P.evaluate(() => glacialAsistentePantalla.pintar());
    const txt = () => P.evaluate(() => document.getElementById('main').innerText.replace(/\s+/g, ' '));
    await P.click('[data-rc-modo="etiquetas"]'); await P.waitForTimeout(250);
    let t = await txt();
    ok(/CONVERSIONES DE ETIQUETAS/.test(t) && /ROLL FEED/.test(t) && /ANTIGUA \(TERMO\)/.test(t), `${ancho} px: sección con los dos grupos`);
    const vals = await P.evaluate(() => [...document.querySelectorAll('[data-ce-sel]')].map(b => b.getAttribute('data-ce-sel') + '=' + b.querySelector('.ce-val').firstChild.textContent.replace(/\D/g, '')));
    ok(JSON.stringify(vals) === JSON.stringify(['ROLL_FEED|380=5000', 'ROLL_FEED|625=3500', 'ROLL_FEED|1000=2250', 'ROLL_FEED|1500=1600', 'ANTIGUA|380=1562', 'ANTIGUA|625=1100', 'ANTIGUA|1000=1000', 'ANTIGUA|2500=570']), `${ancho} px: tabla oficial exacta ` + vals.join(' '));
    ok(/10 kg/.test(await P.evaluate(() => document.getElementById('ce-res').textContent)) && !/rollos completos/.test(t), `${ancho} px: calculadora 50 000 × 1 ÷ 5 000 etiquetas por kg = 10 kg`);
    await P.click('[data-ce-sel="ANTIGUA|380"]'); await P.waitForTimeout(150);
    ok(/ANTIGUA \(TERMO\) · 380 ml/.test(await txt()), `${ancho} px: elegir ANTIGUA 380 ml`);
    if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + `/etiquetas-conversiones-${ancho}.png`, fullPage: true });
    await P.click('[data-ce-cambiar]'); await P.waitForTimeout(150);
    await P.fill('[data-ce-m="valor"]', '1600'); await P.click('[data-ce-revisar]'); await P.waitForTimeout(150);
    ok(/motivo/i.test(await P.evaluate(() => document.querySelector('.ce-mod .ce-msg.e')?.innerText || '')), `${ancho} px: sin motivo no deja seguir`);
    await P.fill('[data-ce-m="motivo"]', 'Rollo nuevo del proveedor'); await P.click('[data-ce-revisar]'); await P.waitForTimeout(150);
    const conf = await P.evaluate(() => document.querySelector('.ce-mod').innerText.replace(/\s+/g, ' '));
    ok(/Confirma el cambio/.test(conf) && /1,562 → 1,600|1 562 → 1 600|1562 → 1600/.test(conf), `${ancho} px: paso de confirmación con antes → nuevo`);
    if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + `/etiquetas-confirmar-${ancho}.png` });
    await P.click('[data-ce-guardar]'); await P.waitForTimeout(400);
    const doc = await P.evaluate(() => window.__docs['apParametros/conversionesEtiquetas']);
    ok(doc && doc.version === 1 && doc.conversiones.length === 1 && doc.conversiones[0].valor === 1600 && doc.conversiones[0].antes === 1562 && doc.historial.length === 1, `${ancho} px: se guarda UNA versión nueva (1 562 → 1 600) con historial`);
    t = await txt();
    ok(/versión 1/.test(t) && /Reemplazada|Vigente/.test(t) && /Admin Prueba/.test(t), `${ancho} px: aviso y historial con usuario y estado`);
    await P.click('[data-ce-cambiar]'); await P.fill('[data-ce-m="valor"]', '1700'); await P.fill('[data-ce-m="motivo"]', 'Otro cambio de prueba');
    await P.click('[data-ce-revisar]'); await P.waitForTimeout(100);
    ok(/Ya hay una versión/.test(await P.evaluate(() => document.querySelector('.ce-mod').innerText)), `${ancho} px: misma fecha de vigencia rechazada (sin contradicciones)`);
    await P.click('[data-ce-cerrar]');
    /* Consumo en rollos */
    await P.evaluate(() => {
      const AD = glacialAsistenteDatos, N = glacialAsistenteNucleo;
      AD.cache.insumos = [{ codigo: 'ETIQUETA_RF_380', nombre: 'Etiqueta roll feed 380 ml', unidad: 'UND', activo: true }, { codigo: 'ETIQUETA_BOBINA_2_5L', nombre: 'Etiqueta bobina 2.5 L', unidad: 'UND', activo: true }];
      const f = (id, insumo, linea, pres, factor) => ({ id, insumo, linea, marca: '*', presentacion: pres, base: 'UND', cantidadBase: 1, factor, vigenteDesde: '2020-01-01', vigenteHasta: null, activo: true, version: 1 });
      AD.cache.factores = [f('a', 'ETIQUETA_RF_380', 'PET2', 'pack_regular_380mlx20und', 1), f('b', 'ETIQUETA_BOBINA_2_5L', 'PET1', 'pack_regular_2.5lx6und', 570)];
      const fecha = glacialAsistentePantalla.AP.fecha;
      AD.cache.movimientos = [{ opId: 'm1', tipo: 'CONSUMO', cuadro: 'K1', insumo: 'ETIQUETA_RF_380', cantidad: 60000, en: Date.now() }];
      N.cuadrosDelBloque = e => e.fecha !== fecha || e.bloque !== 'DIA' ? [] : [
        { clave: 'K1', codigo: 'C01', fecha, bloque: 'DIA', linea: 'PET2', marca: 'Scala', presentacion: 'pack_regular_380mlx20und', producido: 50000 },
        { clave: 'K2', codigo: 'C02', fecha, bloque: 'DIA', linea: 'PET1', marca: 'Aro', presentacion: 'pack_regular_2.5lx6und', producido: 1000 }];
      glacialAsistentePantalla.AP.tab = 'insumos'; glacialAsistentePantalla.AP.sub = 'etiquetas'; glacialAsistentePantalla.pintar();
    });
    await P.waitForTimeout(200);
    t = await txt();
    ok(/Etiquetas en kg/.test(t) && /ROLL FEED · 380 ml/.test(t) && /\b10\b/.test(t) && /kg teóricos/i.test(t) && !/rollos teóricos/i.test(t), `${ancho} px: Insumos › Etiquetas en kg con 10 kg teóricos`);
    ok(/Consumo alto/.test(t) && /\+2/.test(t), `${ancho} px: real 12 kg (registrado) frente a 10: consumo alto +2`);
    ok(/Parece el número de etiquetas por kg/.test(t), `${ancho} px: aviso del factor 570 en la receta de PET1`);
    ok(/Por turno/.test(t) && /Por línea/.test(t), `${ancho} px: acumulado por turno y por línea`);
    if (process.env.GLX_CAPTURAS) await P.screenshot({ path: process.env.GLX_CAPTURAS + `/etiquetas-rollos-${ancho}.png`, fullPage: true });
    ok(await P.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${ancho} px: sin desborde lateral`);
    /* Solo consulta */
    await P.evaluate(() => { state.user.permisos = ['ver_asistente']; state.user.rol = 'Supervisor'; glacialAsistentePantalla.AP.tab = 'receta'; glacialAsistentePantalla.pintar(); });
    await P.waitForTimeout(150);
    ok(!(await P.$('[data-ce-cambiar]')) && /Solo Administración puede modificarlas/.test(await txt()), `${ancho} px: supervisor solo consulta`);
    const errores = D.errores.filter(e => !/Guardado de|error guardando|supabase|fetch/i.test(e));
    ok(!errores.length, `${ancho} px: sin errores en la página` + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  }
  await H.cerrar();
  console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
