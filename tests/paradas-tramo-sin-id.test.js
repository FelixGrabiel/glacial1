/* Tramos de la secuencia SIN id (01/12/2026): B7L 30/11 NOCHE · BELLS en curso y SCALA en espera, los dos con id vacío.
   En «Agregar paradas», elegir SCALA dejaba BELLS (los dos «null»). 16-paletas les da un id estable; 16g acepta el id viejo de paradas ya guardadas. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.resolve(__dirname, '..');
let fallas = 0; const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if(!c) fallas++; };
const P = require(R + '/js/produccion/16g-paradas-tramo.js');
const C = require(R + '/js/produccion/16f-cierre-marcas.js');
const src = fs.readFileSync(R + '/js/produccion/16-paletas.js', 'utf8');
const i0 = src.indexOf('function tramosSecuenciaTurnoPaletas('); let d = 0, j = src.indexOf('{', i0);
for(; j < src.length; j++){ if(src[j] === '{') d++; else if(src[j] === '}' && !--d) break; }
const F = '2026-11-30';
const progs = [
  { id: 'prog_b', linea: 'B7L', fecha: F, turno: 'NOCHE', marca: 'BELLS', presentacion: '7 Litros', cantidadProgramada: 4000, tramosSecuencia: [{ id: null, orden: 1, tipoFin: 'CANTIDAD' }] },
  { id: 'prog_s', linea: 'B7L', fecha: F, turno: 'NOCHE', marca: 'SCALA', presentacion: '7 Litros', cantidadProgramada: 3000, tramosSecuencia: [{ id: null, orden: 2, tipoFin: 'CIERRE' }] },
  { id: 'prog_x', linea: 'B7L', fecha: F, turno: 'NOCHE', marca: 'ARO', presentacion: '7 Litros', tramosSecuencia: [{ id: 'tr_abc', orden: 3 }] }];
const sb = { num: v => { const n = Number(v); return Number.isFinite(n) ? n : 0; }, loadProgramaciones: () => progs };
vm.createContext(sb); vm.runInContext(src.slice(i0, j + 1), sb);
const L = sb.tramosSecuenciaTurnoPaletas('B7L', F, 'NOCHE');
ok(L.length === 3 && L[0].id === 'tr_prog_b_1' && L[1].id === 'tr_prog_s_2', 'tramos sin id reciben uno propio y estable (de su programación): ' + L.map(t => t.id).join(', '));
ok(L[2].id === 'tr_abc' && !('idAntes' in L[2]), 'un tramo que ya tenía id lo conserva');
ok(new Set(L.map(t => t.id)).size === 3, 'ya no hay dos marcas con el mismo id');
const ctx = { linea: 'B7L', fecha: F, turno: 'NOCHE' }, ms = h => P.hms(F, h, 'NOCHE');
const E = C.estadoTramos(L, []);
const V = P.ventanas(E, { fecha: F, turno: 'NOCHE', inicioTurnoMs: ms('21:00'), ahoraMs: ms('02:48') });
const scala = V.find(t => t.marca === 'SCALA');
const r = P.tramoDeParada({ descripcion: 'Refrigerio', minutos: 30, asignacion: 'MANUAL', tramoId: String(scala.id) }, V, ctx);
ok(r.i === scala.i && r.asignacion === 'MANUAL', 'elegir SCALA a mano: la parada queda en SCALA (antes caía en BELLS)');
const rb = P.tramoDeParada({ descripcion: 'Refrigerio', minutos: 30, asignacion: 'MANUAL', tramoId: String(V[0].id) }, V, ctx);
ok(V[rb.i].marca === 'BELLS', 'elegir BELLS a mano: queda en BELLS');
const viejo = P.tramoDeParada({ descripcion: 'Parada guardada antes', minutos: 10, asignacion: 'MANUAL', tramoId: 'null' }, V, ctx);
ok(viejo.i >= 0 && V[viejo.i].marca === 'BELLS', 'una parada guardada antes con el id vacío («null») sigue donde estaba (la primera marca sin id), no queda perdida');
if(fallas){ console.log(fallas + ' falla(s)'); process.exit(1); } console.log('todo correcto');
