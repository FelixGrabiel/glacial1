/* Administración › Mermas y consumos › «Receta por línea» (114b): núcleo puro. Datos FICTICIOS con la forma de los reales (factores por presentación).
   Uso: node tests/admin-receta.test.js */
'use strict';
const R = require('../js/admin/114b-admin-receta.js');
let fallas = 0; const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
const f = (id, insumo, pres, base, cb, factor, desde, extra) => Object.assign({ id, insumo, linea: 'PET1', marca: '*', presentacion: pres, base, cantidadBase: cb, factor, vigenteDesde: desde || '2020-01-01', vigenteHasta: null, activo: true }, extra || {});
const P625 = 'pack_regular_625mlx15und/ln', P1L = 'pack_regular_sc_1lx12und/ln', P25 = 'Pack c/Sticker_Regular_2.5Lx6und';
const F = [
  f('a', 'CAJA_PREFORMA', P625, 'UND', 18750, 1), f('b', 'CAJA_PREFORMA', P1L, 'UND', 14250, 1), f('c', 'CAJA_PREFORMA', P25, 'UND', 7900, 1),
  f('d', 'CARTON', P625, 'PALETA', 1, 5), f('e', 'CARTON', P1L, 'PALETA', 1, 4), f('g', 'CARTON', P25, 'PALETA', 1, 3),
  f('h', 'STRETCH', P625, 'PALETA', 1, 0.35), f('i', 'STRETCH', P1L, 'PALETA', 1, 0.35), f('j', 'STRETCH', P25, 'PALETA', 1, 0.35),
  f('k', 'ETIQUETA', '*', 'UND', 1, 1, '2026-11-07'),
  f('z', 'ETIQUETA', '*', 'UND', 1, 1, '2020-01-01', { vigenteHasta: '2026-11-06' }),
  Object.assign(f('o', 'CARTON', P625, 'PALETA', 1, 9), { linea: 'PET2' })
];
const HOY = '2026-11-30';
const ps = R.presentaciones(F, 'PET1');
ok(ps.length === 3 && R.tamano(ps[0]) === 625 && R.tamano(ps[2]) === 2500, 'presentaciones de PET1 sin repetir y ordenadas por tamaño (625 ml → 1 L → 2.5 L)');
ok(R.nombrePres(P625) === 'Regular 625 ml × 15 · LN' && /2,5 L|2.5 L/.test(R.nombrePres(P25)) && /c\/sticker/.test(R.nombrePres(P25)), 'nombre corto de la presentación: «' + R.nombrePres(P625) + '», «' + R.nombrePres(P25) + '»');
const r625 = R.receta(F, 'PET1', P625, HOY);
ok(r625.length === 4 && r625.map(x => x.insumo).join() === 'CAJA_PREFORMA,ETIQUETA,CARTON,STRETCH', 'receta de 625 ml: primero por unidad, luego por paleta; no mezcla PET2 ni la etiqueta vencida');
const caja = r625.find(x => x.insumo === 'CAJA_PREFORMA'), eti = r625.find(x => x.insumo === 'ETIQUETA'), st = r625.find(x => x.insumo === 'STRETCH');
ok(caja.modo === 'cada' && R.valorDe(caja.factor, caja.modo) === 18750 && caja.alcance === 'PRESENTACION', 'cajas de preforma: «1 caja cada 18,750 und» (se edita el 18,750)');
ok(eti.alcance === 'LINEA' && eti.modo === 'factor', 'la etiqueta vale para todas las presentaciones (factor general «*»)');
ok(Math.abs(R.variacion(st.factor, st.modo, 0.30) - (-14.2857)) < 0.01, 'stretch 0.35 → 0.30 kg por paleta = −14.3 %');
ok(Math.abs(R.variacion(caja.factor, caja.modo, 15000) - 25) < 0.01, 'cajas: 1 cada 18,750 → 1 cada 15,000 = +25 % de consumo');
// plan: solo esta presentación
let p = R.plan(F, 'PET1', P625, HOY, [{ factor: st.factor, modo: st.modo, valor: '0.30', nombre: 'Stretch' }], 'PRESENTACION', '2026-12-01');
ok(!p.errores.length && p.ops.length === 1 && p.ops[0].anteriorId === 'h' && p.ops[0].nuevo.factor === 0.30 && p.ops[0].nuevo.vigenteDesde === '2026-12-01' && !p.ops[0].nuevo.id, 'solo 625 ml: nueva versión del stretch de 625 ml (cierra la anterior)');
// solo esta presentación sobre un factor general → se crea uno propio
p = R.plan(F, 'PET1', P625, HOY, [{ factor: eti.factor, modo: eti.modo, valor: '1.02', nombre: 'Etiqueta' }], 'PRESENTACION', '2026-12-01');
ok(p.ops.length === 1 && p.ops[0].anteriorId === null && p.ops[0].nuevo.presentacion === P625 && p.ops[0].nuevo.factor === 1.02, 'factor general + «solo esta presentación»: se crea uno propio de 625 ml (no cierra el general)');
// toda la línea con valores iguales
p = R.plan(F, 'PET1', P625, HOY, [{ factor: st.factor, modo: st.modo, valor: '0.30', nombre: 'Stretch' }], 'LINEA', '2026-12-01');
ok(!p.errores.length && p.ops.length === 3 && p.ops.every(o => o.nuevo.factor === 0.30 && o.anteriorId), 'toda la línea: el stretch cambia en las 3 presentaciones (todas tenían 0.35)');
// toda la línea con valores distintos → error
p = R.plan(F, 'PET1', P625, HOY, [{ factor: caja.factor, modo: caja.modo, valor: '15000', nombre: 'Cajas' }], 'LINEA', '2026-12-01');
ok(p.errores.length === 1 && /valores distintos/.test(p.errores[0]) && !p.ops.length, 'toda la línea con valores distintos (18,750 / 14,250 / 7,900): no deja, se cambia por presentación');
// fecha no posterior
p = R.plan(F, 'PET1', P625, HOY, [{ factor: eti.factor, modo: eti.modo, valor: '1.02', nombre: 'Etiqueta' }], 'LINEA', '2026-11-07');
ok(p.errores.some(e => /posterior al 2026-11-07/.test(e)), '«Rige desde» debe ser posterior a la vigencia actual');
p = R.plan(F, 'PET1', P625, HOY, [{ factor: st.factor, modo: st.modo, valor: '0', nombre: 'Stretch' }], 'PRESENTACION', '2026-12-01');
ok(p.errores.length && !p.ops.length, 'valor 0 o vacío no se guarda');
ok(R.manana('2026-11-30') === '2026-12-01' && R.manana('2026-12-31') === '2027-01-01', '«Rige desde» por defecto: mañana');
/* «Por insumo» (01/12/2026): PET2 · Etiqueta RF 625 en varias presentaciones; una usa el valor general */
{
  const fx = (id, insumo, presentacion, factor) => ({ id, insumo, linea: 'PET2', marca: '*', presentacion, base: 'UND', cantidadBase: 1, factor, vigenteDesde: '2026-11-07', vigenteHasta: null, activo: true, version: 1 });
  const F2 = [fx('e1', 'ETIQUETA_RF_625', 'pack_regular_625mlx15und/ln', 1), fx('e2', 'ETIQUETA_RF_625', 'pack_regular_625mlx6und/ln', 1), fx('e3', 'ETIQUETA_RF_380', 'pack_regular_380mlx24und/ln', 1),
    fx('g', 'ETIQUETA', '*', 1), fx('p1', 'PREFORMA', 'pack_regular_625mlx15und/ln', 1)];
  const ins = R.insumosDeLinea(F2, 'PET2', HOY);
  ok(ins.includes('ETIQUETA_RF_625') && ins.includes('ETIQUETA_RF_380') && ins.includes('PREFORMA'), 'insumos que usa PET2: ' + ins.join(', '));
  const fi = R.filasInsumo(F2, 'PET2', 'ETIQUETA_RF_625', HOY);
  ok(fi.length === 2 && fi.every(r => r.insumo === 'ETIQUETA_RF_625') && fi.map(r => r.factor.id).join() === 'e1,e2', 'Etiqueta RF 625: las 2 presentaciones que la usan (y no la de 380)');
  const gen = R.filasInsumo(F2, 'PET2', 'ETIQUETA', HOY);
  ok(gen.length === 3 && gen.every(r => r.alcance === 'LINEA'), 'insumo con valor general: aparece en cada presentación como «valor general»');
  let q = R.planInsumo(F2, 'PET2', HOY, fi.map(r => ({ factor: r.factor, modo: r.modo, valor: '1.02', pres: r.pres, nombre: r.pres })), '2026-12-02');
  ok(!q.errores.length && q.ops.length === 2 && q.ops.every(o => o.anteriorId && o.nuevo.factor === 1.02 && o.nuevo.vigenteDesde === '2026-12-02'), 'cambiar las 2 de una vez: cierra cada factor y crea el nuevo desde la fecha');
  q = R.planInsumo(F2, 'PET2', HOY, [{ factor: gen[0].factor, modo: gen[0].modo, valor: '2', pres: gen[0].pres, nombre: 'x' }], '2026-12-02');
  ok(q.ops.length === 1 && q.ops[0].anteriorId === null && q.ops[0].nuevo.presentacion === gen[0].pres, 'una presentación con valor general: se le crea su propio valor (el general no se toca)');
  q = R.planInsumo(F2, 'PET2', HOY, [{ factor: fi[0].factor, modo: fi[0].modo, valor: '0', pres: fi[0].pres, nombre: 'x' }, { factor: fi[1].factor, modo: fi[1].modo, valor: '1.1', pres: fi[1].pres, nombre: 'y' }], '2026-11-01');
  ok(q.errores.length >= 2, 'valor 0 o «Rige desde» anterior a la vigencia: no se guarda');
}
/* Tamaños y grupos (04/12/2026): Alcalina/Regular y LA/LN con la misma receta forman un grupo; el pack ×15/×6 o la «(Y)» separan. */
{
  const g = (id, ins, pres, base, cb, fac) => ({ id, insumo: ins, linea: 'PET1', marca: '*', presentacion: pres, base, cantidadBase: cb, factor: fac, vigenteDesde: '2020-01-01', vigenteHasta: null, activo: true });
  const p15 = ['pack_regular_625mlx15und/la', 'pack_regular_625mlx15und/ln', 'pack_alcalina_625mlx15und/la', 'pack_alcalina_625mlx15und/ln'];
  const p6 = ['pack_regular_625mlx6und/la', 'pack_alcalina_625mlx6und/ln'], pY = ['pack_alcalina(y)_625mlx15und/la', 'pack_alcalina(y)_625mlx15und/ln'];
  const p380 = ['pack_regular_380mlx24und/ln', 'pack_alcalina_380mlx24und/ln'];
  const G = [];
  let n = 0;
  p15.forEach(p => { G.push(g('c' + n++, 'CARTON', p, 'PALETA', 1, 5), g('p' + n++, 'POLI', p, 'PALETA', 1, 2.8)); });
  p6.forEach(p => { G.push(g('c' + n++, 'CARTON', p, 'PALETA', 1, 5), g('p' + n++, 'POLI', p, 'PALETA', 1, 2.93)); });
  pY.forEach(p => { G.push(g('c' + n++, 'CARTON', p, 'PALETA', 1, 4), g('p' + n++, 'POLI', p, 'PALETA', 1, 2.8)); });
  p380.forEach(p => G.push(g('c' + n++, 'CARTON', p, 'PALETA', 1, 4)));
  G.push(g('e', 'ETIQUETA', '*', 'UND', 1, 1));
  const ts = R.tamanos(G, 'PET1');
  ok(JSON.stringify(ts) === '[380,625]' && R.nombreTam(625) === '625 ml' && /2[.,]5 L/.test(R.nombreTam(2500)), 'tamaños de la línea: 380 ml y 625 ml (no 10 presentaciones)');
  const gs = R.grupos(G, 'PET1', 625, '2026-12-04');
  const et = gs.map(x => x.etiqueta + ':' + x.presentaciones.length).sort().join(' ');
  ok(gs.length === 3 && et === '(Y) × 15:2 × 15:4 × 6:2', '625 ml → 3 grupos por receta: «× 15» (4), «× 6» (2), «(Y) × 15» (2) · ' + et);
  const g15 = gs.find(x => x.etiqueta === '× 15');
  ok(g15.detalle === 'Alcalina y Regular · LA y LN', 'el grupo dice qué junta: ' + g15.detalle);
  ok(R.grupos(G, 'PET1', 380, '2026-12-04').length === 1, '380 ml: una sola receta → un solo grupo (sin segunda fila)');
  const rs = R.receta(G, 'PET1', g15.presentaciones[0], '2026-12-04'), rp = rs.find(r => r.insumo === 'POLI');
  let q = R.planGrupo(G, 'PET1', g15.presentaciones, '2026-12-04', [{ factor: rp.factor, modo: rp.modo, valor: '3', nombre: 'Poli' }], 'PRESENTACION', '2026-12-05');
  ok(!q.errores.length && q.ops.length === 4 && q.ops.every(o => o.nuevo.factor === 3 && o.anteriorId) && new Set(q.ops.map(o => o.anteriorId)).size === 4, 'un cambio en «× 15» se guarda en sus 4 presentaciones (cada una cierra su factor)');
  const re = rs.find(r => r.insumo === 'ETIQUETA');
  q = R.planGrupo(G, 'PET1', g15.presentaciones, '2026-12-04', [{ factor: re.factor, modo: re.modo, valor: '2', nombre: 'Etiqueta' }], 'PRESENTACION', '2026-12-05');
  ok(!q.errores.length && q.ops.length === 4 && q.ops.every(o => o.anteriorId === null) && new Set(q.ops.map(o => o.nuevo.presentacion)).size === 4, 'valor general («todas»): cada presentación del grupo recibe su propio valor; el general no se toca');
  ok(G.filter(x => x.id && x.factor === 5 && /x6und/.test(x.presentacion)).length === 2, 'los otros grupos (× 6) no se tocan');
}
console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
