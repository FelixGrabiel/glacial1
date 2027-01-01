/* Resumen de planta · rango de fechas y turno (js/hielo/99-hielo-reporte-diario.js, modeloPlanta con desde/hasta/turno).
   node tests/hielo-planta-rango.test.js */
'use strict';
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c){fallas++;process.exitCode=1;}};
const N=require('../js/hielo/97-hielo.js');const RD=require('../js/hielo/99-hielo-reporte-diario.js');
const kg3=N.kgDe('3 kg'),kg2=N.kgDe('2 kg');
const F=(presentacion,bolsas)=>({marca:'Marca A',presentacion,bolsas});
/* Noche del 09 (09 21:00 → 10 07:00), día 10, noche 10, día 11 (+ Intermedio), Premium día 11, y fuera del rango. */
const R=[
  {fecha:'2026-12-08',turno:'NOCHE',produccion:[F('3 kg',50)]},
  {fecha:'2026-12-09',turno:'NOCHE',produccion:[F('3 kg',100)],paradas:[{motivo:'Falla de equipo',minutos:30}]},
  {fecha:'2026-12-10',turno:'DÍA',produccion:[F('3 kg',200)]},
  {fecha:'2026-12-10',turno:'NOCHE',produccion:[F('3 kg',300)]},
  {fecha:'2026-12-11',turno:'DÍA',produccion:[F('3 kg',400)]},
  {fecha:'2026-12-11',turno:'INTERMEDIO',produccion:[F('3 kg',10)]},
  {fecha:'2026-12-11',turno:'DÍA',producto:'PREMIUM',produccion:[F('2 kg',20)]},
  {fecha:'2026-12-11',turno:'NOCHE',produccion:[F('3 kg',999)]}
];
const r2=v=>Math.round(v*100)/100;
// Un solo día: igual que antes
const u=RD.modeloPlanta({fecha:'2026-12-11',reportes:R});
ok(!u.esRango&&u.turno==='AMBOS'&&u.numDias===1,'sin «desde»: un solo día con ambos turnos (como antes)');
ok(u.nocheKg===r2(300*kg3)&&u.diaKg===r2(410*kg3+20*kg2),'un solo día: noche del 10 + día e intermedio del 11');
ok(u.periodo.rango===false&&u.periodo.dias===14&&Array.isArray(u.semana.dias)&&u.semana.dias.length===7,'un solo día: mezcla de los últimos 14 días y la semana, como antes');
// Rango, ambos turnos
const a=RD.modeloPlanta({desde:'2026-12-10',hasta:'2026-12-11',reportes:R});
ok(a.esRango&&a.numDias===2&&a.diario.length===2&&a.diario[0].fecha==='2026-12-10','rango 10 → 11: 2 días de producción');
ok(a.nocheKg===r2(400*kg3)&&a.productos[0].dia.kg===r2(610*kg3),'rango ambos: noches del 09 y 10; días del 10 y 11 (con intermedio)');
ok(a.totalKg===r2(1010*kg3+20*kg2)&&a.productos[1].totalKg===r2(20*kg2),'rango ambos: total con Premium; la noche del 11 y la del 08 no entran');
ok(a.diario[0].total===r2(300*kg3)&&a.diario[1].total===r2(710*kg3+20*kg2),'día por día: 10 = noche 09 + día 10 · 11 = noche 10 + día 11');
ok(a.promedioDia===r2(a.totalKg/2)&&a.diasConDatos===2,'promedio por día con producción');
ok(a.periodo.rango&&a.mezcla[0].kg===a.productos[0].totalKg,'con rango, la mezcla es la del mismo rango');
ok(a.paradasMin===30&&a.paradas[0].fecha==='2026-12-09','paradas del rango (la de la noche del 09 entra en el día 10)');
// Solo noche: la fecha es la del inicio de la noche
const n=RD.modeloPlanta({desde:'2026-12-10',hasta:'2026-12-11',turno:'NOCHE',reportes:R});
ok(n.turno==='NOCHE'&&n.diaKg===0&&n.nocheKg===r2(1299*kg3),'solo noche: noches del 10 y del 11 (fecha de inicio)');
ok(n.diario[1].fechaNoche==='2026-12-11'&&n.diario[1].nocheKg===r2(999*kg3),'solo noche: la noche del 11 va en el 11');
// Solo día
const d=RD.modeloPlanta({desde:'2026-12-10',hasta:'2026-12-11',turno:'DIA',reportes:R});
ok(d.nocheKg===0&&d.diaKg===r2(610*kg3+20*kg2),'solo día: Día + Intermedio de los dos días');
const d1=RD.modeloPlanta({fecha:'2026-12-11',turno:'DIA',reportes:R});
ok(!d1.esRango&&d1.totalKg===r2(410*kg3+20*kg2)&&d1.periodo.rango===true,'un solo día y solo día: la mezcla es la de ese día y turno');
// Desde > hasta se ordena; rango largo se recorta
const x=RD.modeloPlanta({desde:'2026-12-11',hasta:'2026-12-10',reportes:R});
ok(x.desde==='2026-12-10'&&x.hasta==='2026-12-11','«desde» después de «hasta»: se ordenan');
const l=RD.modeloPlanta({desde:'2026-01-01',hasta:'2026-12-11',reportes:R});
ok(l.recortado&&l.numDias===RD.RANGO_MAX&&l.hasta==='2026-12-11','rango de más de '+RD.RANGO_MAX+' días: se muestran los últimos '+RD.RANGO_MAX);
// Texto para WhatsApp
const t=RD.resumenTextoPlanta(a);
ok(/Del 10\/12\/2026 al 11\/12\/2026 · Noche \+ día/.test(t)&&/Total del rango/.test(t)&&/Promedio por día/.test(t),'texto de WhatsApp con el rango, el turno y el promedio');
ok(/Total del día/.test(RD.resumenTextoPlanta(u)),'texto de un solo día: igual que antes');
console.log(fallas?'\n'+fallas+' falla(s)':'\nTodo bien');
