/* HORAS EXTRAS de los Excel de tareo: en HORAS con 2 decimales (11/12/2026, pedido de RRHH: «3.5 h»), calculadas desde los minutos
   enteros. Observación por persona en el tareo y en los Excel. node tests/tareo-extras-horas.test.js */
'use strict';
const fs = require('fs'), R = require('path').resolve(__dirname, '..');
let fallas = 0; const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) { fallas++; process.exitCode = 1; } };
const leer = f => fs.readFileSync(R + '/' + f, 'utf8');
const t = leer('js/personal/13-tareo.js'), a38 = leer('js/rrhh/38-tareo-rrhh-exportacion.js'), a27 = leer('js/rrhh/27-rrhh-excel-operativo.js'),
  a45 = leer('js/personal/45-tareo-edicion-continua.js');
const fns = new Function(t.match(/function tareoSaldoMinutos\(saldo\) \{[\s\S]*?\n\}/)[0] + '\n' + t.match(/function tareoSaldoHorasExcel\(saldo\) \{[\s\S]*?\n\}/)[0] +
  '; return {tareoSaldoMinutos, tareoSaldoHorasExcel};')();
const m = fns.tareoSaldoMinutos, h = fns.tareoSaldoHorasExcel;
ok(m(16 / 60) === 16 && m(-1) === -60 && m(0) === 0 && m(1.5) === 90, 'tareoSaldoMinutos: 16 min → 16, -1 h → -60, 1,5 h → 90');
ok(h(3.5) === 3.5 && h(210 / 60) === 3.5 && h(16 / 60) === 0.27 && h(-0.25) === -0.25 && h(0) === 0, 'tareoSaldoHorasExcel: 210 min → 3.5 h, 16 min → 0.27 h, -15 min → -0.25 h');
ok(h(null) === '' && h(undefined) === '' && h(NaN) === '', 'tareoSaldoHorasExcel: sin dato → celda vacía');
ok(/'HORAS EXTRAS \(h\)': tareoSaldoHorasExcel\(/.test(t) && /'Observación': persona\.observacion/.test(t), 'Excel del tareo (13-tareo): HORAS EXTRAS (h) y Observación');
ok(/'HORAS EXTRAS a favor \(h\)'/.test(t) && /'HORAS EXTRAS en contra \(h\)'/.test(t) && /'Total HE en horas/.test(t) && !/\(min\)': Math\.round\(item\.saldo/.test(t), 'Resumen mensual: a favor, en contra y Total HE en horas');
ok(/'HORAS EXTRAS \(h\)'/.test(a27) && /tareoSaldoHorasExcel\(tareoSaldoHoras/.test(a27) && /'Observación'/.test(a27), 'Excel operativo (27): HORAS EXTRAS (h) y Observación');
ok(/case 'saldo':return f\.saldoMin===null\?null:horasDeMin\(f\.saldoMin\)/.test(a38) && /t:'HORAS EXTRAS \(h\)'/.test(a38), 'Excel RRHH (38): HORAS EXTRAS (h) desde los minutos');
ok(/FMT_SALDO='\+0\.00" h";-0\.00" h";0\.00" h"'/.test(a38), 'Excel RRHH (38): formato con signo y «h» (sigue siendo número)');
ok(/'Horas a favor','Horas en contra'\]/.test(a38) && /\['Saldo neto \(h\)',13\]/.test(a38) && !/Min\. a favor/.test(a38), 'Excel RRHH (38): resumen y totales por persona en horas');
ok(/\{k:'observacion',t:'Observación'/.test(a38) && /\{k:'notasSistema',t:'Notas del sistema'/.test(a38), 'Excel RRHH (38): «Observación» (a mano) y «Notas del sistema» separadas');
ok(/function tareoObservacionPersonaHTML\(/.test(t) && /onchange="actualizarObservacionTareo\(/.test(t) && /window\.actualizarObservacionTareo =/.test(t), 'Tareo: casilla de observación por persona');
ok(/'horasConfirmadasFirma','observacion'\]/.test(a45) && /p\.motivoRevision, p\.observacion\]/.test(a45), 'Edición continua: la observación se guarda campo a campo y repinta la fila');
/* observación a mano: limpia y con tope */
const mObs = new Function('const TAREO_OBS_MAX=160;let ult=null;const tareoEditarPersona=(c,f)=>{const p={};f(p);ult=p;};' +
  t.match(/function actualizarObservacionTareo\(clave, texto\) \{[\s\S]*?\n\}/)[0] + '; return (c,x)=>{actualizarObservacionTareo(c,x);return ult;};')();
ok(mObs('k', '  Permiso   para llegar 9:00  ').observacion === 'Permiso para llegar 9:00' && mObs('k', 'x'.repeat(300)).observacion.length === 160, 'observación: espacios limpios y máximo 160 caracteres');
console.log(fallas ? '\n' + fallas + ' fallas' : '\nTodo bien');
