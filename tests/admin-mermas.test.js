/* Administración › Mermas y consumos › «Mermas por línea» (114c): núcleo puro con el núcleo REAL de conversiones (95) y las tablas del código (01-config).
   Uso: node tests/admin-mermas.test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const C = require('../js/asistente/95-conversiones.js'), M = require('../js/admin/114c-admin-mermas.js');
let fallas = 0; const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
// tablas reales del código (01-config.js), igual que tests/conversiones-mermas.test.js
const c01 = fs.readFileSync(path.join(__dirname, '../js/nucleo/01-config.js'), 'utf8');
const tabla = n => { const m = c01.match(new RegExp('const ' + n + '\\s*=\\s*(\\{[\\s\\S]*?\\n\\};)')); return m[1].replace(/;$/, ''); };
const sb = {}; vm.createContext(sb);
vm.runInContext('var D=' + tabla('MERMA_DIVISORES_POR_LINEA') + ';var F=' + tabla('MERMA_CONVERSION_FISICA_POR_LINEA') + ';D.PET2=D.PET1;this.D=D;this.F=F;', sb);
const L = C.desdeCodigo(sb.D, sb.F), HOY = '2026-11-30';
const e = (l, i) => C.vigenteEntrada(L, l, i, HOY);
const fTapa = M.forma(C, e('PET1', 'Tapa Plana').config, 'Tapa Plana');
ok(fTapa.modo === 'GRAMOS' && fTapa.valor === 1.34 && fTapa.pre === '1 und =' && fTapa.unidad === 'g', 'Tapa plana de PET1: «1 und = 1.34 g», se ingresa en kg');
const p = M.prueba(C, e('PET1', 'Tapa Plana').config, fTapa, 1.30);
ok(p.cantidad === 2.5 && p.antes === 1866 && p.despues === 1923 && Math.abs(p.pct - 3.05) < 0.1, 'prueba como en el diseño: 2.5 kg → antes 1,866 tapas · ahora 1,923 (+3.1 % unidades)');
ok(M.valorParaGuardar(fTapa, 1.30) === 1.3 && C.gramosPorUnidad(C.conValor(e('PET1', 'Tapa Plana').config, M.valorParaGuardar(fTapa, 1.30))) === 1.3, 'se guarda en gramos con la misma forma de configuración');
const fEti = M.forma(C, e('PET1', 'Etiqueta').config, 'Etiqueta');
ok(fEti.modo === 'GRAMOS' && fEti.valor === 0.64, 'Etiqueta de PET1: 1 und = 0.64 g (divisor 0.00064 kg)');
const fPol = M.forma(C, e('PET1', 'Polietileno').config, 'Polietileno');
ok(fPol.modo === 'ROLLO' && fPol.valor === 28 && fPol.unidad === 'kg' && /rollos \(2 decimales\)/.test(fPol.texto), 'Polietileno: «1 rollo = 28 kg», resultado en rollos (2 decimales)');
ok(M.valorParaGuardar(fPol, 25) === 25000 && C.calcular(C.conValor(e('PET1', 'Polietileno').config, 25000), 50).valor === 2, 'polietileno a 25 kg por rollo: 50 kg = 2 rollos (se guarda en gramos, sin cambiar la forma)');
const fBot = M.forma(C, e('PET1', 'Botellas').config, 'Botellas');
ok(fBot.modo === 'GRAMAJE' && !fBot.editable && /1 botella = gramaje de la preforma/.test(fBot.texto), 'Botellas: gramaje del cuadro (no se edita aquí)');
const fCaja = M.forma(C, e('C20L', 'Cajas').config, 'Cajas'), fPol54 = M.forma(C, e('C20L', 'Polietileno 54 cm').config, 'Polietileno 54 cm');
ok(fCaja.modo === 'UND_KG' && fCaja.valor === 560 && fPol54.modo === 'FACTOR' && fPol54.valor === 0.36, 'C20L: Cajas «1 und = 560 g» (se ingresan unidades) y Polietileno 54 cm «1 kg = 0.36 kg»');
const pc = M.prueba(C, e('C20L', 'Cajas').config, fCaja, 600);
ok(pc.antes === 56 && pc.despues === 60, 'prueba C20L: 100 cajas → antes 56 kg, ahora 60 kg');
ok(M.lineasCompatibles(C, L, ['PET1', 'PET2', 'B7L', 'C20L', 'B20L'], 'PET1', 'Tapa Plana', HOY).length === (e('PET2', 'Tapa Plana') ? 1 : 0), '«Aplicar también a»: solo líneas con el mismo componente y la misma forma (' + (e('PET2', 'Tapa Plana') ? 'PET2' : 'ninguna') + ')');
ok(M.lineasCompatibles(C, L, ['PET1', 'PET2', 'B7L', 'C20L', 'B20L'], 'B7L', 'Tapa', HOY).indexOf('C20L') < 0, 'la Tapa de B7L (kg → und) no se copia a la Tapa de C20L (und → kg)');

// ---- parte C: merma real de 30 días y tolerancia por componente ----
const regs = [
  { linea: 'PET1', fecha: '2026-11-20', cuadros: [{ produccion: { efectiva: 100000 }, mermas: [{ item: 'Tapa Plana', unidades: 700, peso: 0.9 }, { item: 'Etiqueta', unidades: 2600, peso: 1.7 }, { item: 'Polietileno', unidades: 0, peso: 3 }] }] },
  { linea: 'PET1', fecha: '2026-10-01', cuadros: [{ produccion: { efectiva: 999999 }, mermas: [{ item: 'Tapa Plana', unidades: 99999 }] }] },
  { linea: 'PET2', fecha: '2026-11-20', cuadros: [{ produccion: { efectiva: 50000 }, mermas: [{ item: 'Tapa Plana', unidades: 5000 }] }] }];
const R = M.mermaReal(regs, 'PET1', '2026-10-31', ['Botellas', 'Tapa Plana', 'Etiqueta', 'Polietileno']);
const fila = i => R.filas.find(x => x.item === i);
ok(R.produccion === 100000 && Math.abs(fila('Tapa Plana').pct - 0.7) < 1e-9 && Math.abs(fila('Etiqueta').pct - 2.6) < 1e-9 && fila('Botellas').pct === 0, 'merma real de PET1 en 30 días: Tapa 0.7 %, Etiqueta 2.6 % (no cuenta octubre ni PET2)');
ok(fila('Polietileno').kg === 3, 'polietileno: se informa en kg');
ok(M.mermaReal([], 'PET1', '2026-10-31', ['Tapa Plana']).filas[0].pct === null, 'sin producción: «sin datos» (no 0 %)');
ok(M.estadoTol(0.7, 1) === 'ok' && M.estadoTol(1.8, 2) === 'cerca' && M.estadoTol(2.6, 1.5) === 'pasa' && M.estadoTol(2.6, null) === 'sin', 'barras: verde < 80 % del máximo, naranja 80–100 %, rojo si se pasa, gris sin máximo (como el diseño: 0.7/1.0, 1.8/2.0, 2.6/1.5)');
const NA = require('../js/admin/110-admin-nucleo.js');
const nt = NA.normalizarTolerancias({ PET1: { mermaPct: '', desviacionPct: '', componentes: { 'Tapa Plana': '1', Etiqueta: '1.5', Malo: '200' } }, PET2: { mermaPct: '2' } });
ok(nt.PET1 && nt.PET1.componentes['Tapa Plana'] === 1 && nt.PET1.componentes.Etiqueta === 1.5 && nt.PET1.componentes.Malo === undefined && nt.PET2.mermaPct === 2 && !nt.PET2.componentes, 'las tolerancias guardan el máximo por componente (y lo conservan al guardar desde la pestaña Tolerancias); un % fuera de 0–100 no se guarda');
console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
