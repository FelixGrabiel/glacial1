/* Resumen de planta › «¿Qué pasó en la planta?» (js/hielo/99-hielo-reporte-diario.js, analisisPlanta): las 8 preguntas con datos de prueba.
   node tests/hielo-analisis-planta.test.js */
'use strict';
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c){fallas++;process.exitCode=1;}};
require('../js/hielo/97-hielo.js');const RD=require('../js/hielo/99-hielo-reporte-diario.js');
const F=(marca,presentacion,bolsas,estacion,horas)=>({marca,presentacion,bolsas,estacion,horas});
/* 3 días de producción (09, 10 y 11/12): noche de la víspera + día. 3 kg = 3.25 kg reales · 1.5 kg = 1.75 kg reales. */
const R=[
  {fecha:'2026-12-08',turno:'NOCHE',personas:10,caidas:true,produccion:[F('Marca A','3 kg',1000,'Tolva manual',4),F('Marca B','3 kg',600,'Env. automática',2)],
    paradas:[{motivo:'Falla de equipo',inicio:'01:30',minutos:90}],mermas:[{item:'Bolsas',marca:'Marca A',unidad:'UND',cantidad:20},{item:'Bobinas',marca:'Marca A',unidad:'KG',cantidad:5.5}]},
  {fecha:'2026-12-09',turno:'DÍA',personas:10,produccion:[F('Marca A','3 kg',1200,'Tolva manual',4),F('Marca B','3 kg',900,'Env. automática',3),F('Marca C','1.5 kg',600,'Tolva manual',2)],
    paradas:[{motivo:'Otros',inicio:'07:00',minutos:10},{motivo:'Otros',inicio:'07:10',minutos:20},{motivo:'Otros',inicio:'12:00',minutos:60}],mermas:[{item:'Bolsas',marca:'Marca B',unidad:'UND',cantidad:3}]},
  {fecha:'2026-12-09',turno:'NOCHE',personas:9,produccion:[F('Marca A','3 kg',900,'Tolva manual',3)],paradas:[],mermas:[]},
  {fecha:'2026-12-10',turno:'DÍA',personas:10,produccion:[F('Marca A','3 kg',1300,'Tolva manual',4),F('Marca B','3 kg',2700,'Env. automática',2)],   // 4,387.5 kg/h: horas mal anotadas
    paradas:[{motivo:'Otros',inicio:'07:00',minutos:15},{motivo:'Falta de insumo',inicio:'',minutos:30}],mermas:[]},
  {fecha:'2026-12-10',turno:'NOCHE',personas:10,produccion:[F('Marca C','1.5 kg',1200,'Tolva manual',3)],paradas:[],mermas:[]},
  {fecha:'2026-12-11',turno:'INTERMEDIO',personas:8,produccion:[F('Marca A','3 kg',1000,'Tolva manual',3),F('Marca B','3 kg',800,'Env. automática',2)],paradas:[{motivo:'Otros',inicio:'07:05',minutos:5}],mermas:[]},
  // Otros productos y fechas fuera del período: no entran.
  {fecha:'2026-12-09',turno:'DÍA',producto:'PREMIUM',produccion:[F('Marca A','2 kg',100,'Tolva manual',1)],paradas:[{motivo:'Otros',inicio:'09:00',minutos:60}],mermas:[]},
  {fecha:'2026-11-01',turno:'DÍA',produccion:[F('Marca A','3 kg',5000,'Tolva manual',5)],paradas:[],mermas:[]}
];
const a=RD.analisisPlanta({fecha:'2026-12-11',reportes:R,dias:7,capacidadTurnoKg:34000});
ok(a.diasP.length===7&&a.desde==='2026-12-05'&&a.diasP[6].fecha==='2026-12-11','7 días de producción hasta el 11/12');
ok(a.turnos.length===6&&a.turnos.map(t=>t.fecha.slice(8)+t.tipo).join(' ')==='08N 09D 09N 10D 10N 11D','6 turnos con producción, en orden (noche de la víspera y día; Intermedio cuenta como día)');
// 1 · noche vs día
const kgN=[1600*3.25,900*3.25,1200*1.75],kgD=[2100*3.25+600*1.75,4000*3.25,1800*3.25];
ok(Math.abs(a.turnosRes.noche.promedio-(kgN[0]+kgN[1]+kgN[2])/3)<0.01&&Math.abs(a.turnosRes.dia.promedio-(kgD[0]+kgD[1]+kgD[2])/3)<0.01,'promedio por turno de noche y de día (kg reales)');
ok(a.turnosRes.noche.caidas===1&&/La noche produce \d+ % menos que el día/.test(a.textos.turnos)&&/Turnos con caídas: 1 noches/.test(a.textos.turnos),'texto: la noche produce menos y cuenta las caídas');
ok(Math.abs(a.turnosRes.noche.porPersona-(kgN[0]+kgN[1]+kgN[2])/29)<0.01,'kg por persona de noche');
// 2 · paradas por día y motivo (Premium no entra)
ok(a.totalMin===230&&a.porClase.falla===90&&a.porClase.insumo===30&&a.porClase.otros===110,'230 min de paradas: 90 falla, 30 insumo, 110 otros (sin las de Premium)');
const d9=a.porDia.find(d=>d.fecha==='2026-12-09');ok(d9.falla===90&&d9.otros===90&&d9.total===180,'el día de producción 09/12 junta la falla de la noche del 08 y las paradas del día');
ok(/230 min parados/.test(a.textos.paradas)&&/falla de equipo más larga fue el 09\/12 \(90 min\)/.test(a.textos.paradas),'texto de paradas con la falla más larga');
// 3 · a qué hora
ok(a.horas[0].hora===7&&a.horas[0].minutos===50&&a.horas[0].paradas===4&&a.horas.find(h=>h.hora===1).minutos===90&&a.sinHora===30,'por hora: 07 h 50 min en 4 paradas, 01 h 90 min, 30 min sin hora');
ok(a.arranque.paradas===4&&a.arranque.dias===3&&/~17 min por día \(4 paradas en 3 días\)/.test(a.textos.horas),'arranque de las 07:00: ~17 min por día');
// 4 · merma por marca
const mA=a.mermas.find(x=>x.marca==='Marca A'),mB=a.mermas.find(x=>x.marca==='Marca B');
ok(mA.producidas===5400&&mA.mermadas===20&&Math.abs(mA.porMil-3.7)<0.01&&mB.porMil===0.6&&a.bobinaKg===5.5,'merma: Marca A 20 de 5,400 (3.7 ‰), Marca B 0.6 ‰, 5.5 kg de bobina');
ok(a.mermas[0].marca==='Marca A'&&/Marca A pierde 3\.7 bolsas por cada 1,000/.test(a.textos.mermas),'la marca con más merma va primero');
// 5 · kg/h por estación (el 10/12 de la automática se marca y no entra al promedio)
const tol=a.estaciones.find(e=>e.nombre==='Tolva manual'),aut=a.estaciones.find(e=>e.nombre==='Env. automática');
ok(aut.dudosos.length===1&&aut.dudosos[0].fecha==='2026-12-10'&&aut.dudosos[0].kgh===4387.5,'la automática del 10/12 (2,700 bolsas en 2 h) queda para revisar');
ok(Math.abs(aut.kgh-(2300*3.25)/7)<0.01,'kg/h de la automática sin el turno a revisar');
ok(Math.abs(tol.kgh-((1000+1200+900+1300+1000)*3.25+1800*1.75)/23)<0.01,'kg/h de la tolva');
ok(/Revisar las horas de Env\. automática el 10\/12 día/.test(a.textos.kgh),'texto pide revisar las horas');
// 6 · horas de cada máquina
ok(Math.abs(tol.horasProm-23/6)<0.01&&Math.abs(aut.horasProm-9/6)<0.01&&/% del turno/.test(a.textos.uso),'horas promedio por turno de cada estación sobre 12 h');
// 7 · capacidad
const pct=a.turnos.map(t=>t.pctCap);ok(Math.abs(pct[0]-1600*3.25/340)<0.01&&a.capacidad.max===Math.max(...pct)&&/capacidad de 34,000 kg/.test(a.textos.capacidad),'capacidad usada por turno y texto');
ok(RD.analisisPlanta({fecha:'2026-12-11',reportes:R,dias:7}).capacidad.promedio===null,'sin capacidad configurada no calcula el %');
// 8 · presentación × estación
ok(a.presEst[0].presentacion==='3 kg'&&a.presEst.some(x=>x.presentacion==='1.5 kg'&&x.estacion==='Tolva manual'&&Math.abs(x.kgh-1800*1.75/5)<0.01)&&!a.presEst.some(x=>x.estacion==='Env. automática'&&x.horas===9),'kg/h por presentación y estación sin el turno a revisar');
// período sin datos
const v=RD.analisisPlanta({fecha:'2026-10-01',reportes:R,dias:14});
ok(!v.hayDatos&&v.totalMin===0&&!v.textos.turnos&&v.diasP.length===14,'período sin datos: sin textos y sin errores');
console.log(fallas?'\n'+fallas+' falla(s)':'\nTodo correcto');
