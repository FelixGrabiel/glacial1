/* Nuevo registro · stretch film (todas las líneas, una vez por reporte) y CO2 / concentrado (PET2 con gas o saborizada), obligatorios (06e, 30/11/2026).
   Uso: node tests/registro-insumos.test.js */
'use strict';
const R = require('../js/produccion/06e-registro-insumos.js');
let fallas = 0; const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
ok(R.tipoAgua('Scala_Gas') === 'GAS' && R.tipoAgua('Bells_Manzana') === 'SABORIZADA' && R.tipoAgua('Bells_Piña_Kion') === 'SABORIZADA' && R.tipoAgua('Scala') === 'REGULAR', 'tipo de agua por la marca (igual que Avance y cierre)');
ok(R.pideBebida('PET2', 'Scala_Gas').join() === 'co2' && R.pideBebida('PET2', 'Bells_Manzana').join() === 'co2,concentrado' && !R.pideBebida('PET2', 'Scala').length && !R.pideBebida('PET1', 'Scala_Gas').length, 'PET2: con gas pide CO2; saborizada CO2 y concentrado; regular nada; otras líneas nada');
const q = (marca, b) => ({ marca, insumosBebida: b });
let f = R.faltantes({ linea: 'PET2' }, [{ q: q('Scala_Gas'), n: 1 }, { q: q('Bells_Manzana', { co2Kg: 3 }), n: 2 }, { q: q('Scala'), n: 3 }]);
ok(f.length === 4 && f.includes('Stretch film: rollos de 2 kg usados (0 si no se usó)') && f.includes('Producción 1: CO2 usado (kg)') && f.includes('Producción 2: concentrado usado (UND)') && !f.some(x => /Producción 3/.test(x)) && f.some(x => /17 kg/.test(x)), 'faltan: stretch 2 kg y 17 kg, CO2 de la producción 1 (gas) y concentrado de la 2 (saborizada); la 3 (regular) no pide nada');
f = R.faltantes({ linea: 'PET2', stretchFilm: { rollos2kg: 0, rollos17kg: 0.5 } }, [{ q: q('Scala_Gas', { co2Kg: 0 }), n: 1 }, { q: q('Bells_Manzana', { co2Kg: 2.5, concentradoUnd: 4 }), n: 2 }]);
ok(f.length === 0, 'con 0 rollos de 2 kg, medio rollo de 17 kg, CO2 0 kg y concentrado 4 UND: no falta nada (0 vale)');
f = R.faltantes({ linea: 'B7L', stretchFilm: { rollos2kg: '', rollos17kg: -1 } }, [{ q: q('SCALA'), n: 1 }]);
ok(f.length === 2, 'B7L: el stretch es obligatorio en todas las líneas (vacío o negativo no vale)');
console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
