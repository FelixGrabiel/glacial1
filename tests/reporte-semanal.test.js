/* Reporte semanal de líneas (js/produccion/62d-reporte-semanal.js · 06/12/2026) con datos ficticios basados en casos reales de la semana 49:
   · semana de domingo a sábado; cuentan los mismos reportes que el Reporte diario (62b · vigentes) y se suman TODAS las marcas;
   · copia «en registro» de un turno finalizado no se suma; turno solo «en registro» sí cuenta y se avisa;
   · avisos: misma producción a la misma hora con otra presentación; otro reporte del turno con mucha más producción.
   node tests/reporte-semanal.test.js */
'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const sb={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,RegExp,Error,Promise,isFinite,Boolean,Intl};vm.createContext(sb);sb.window=sb;
vm.runInContext(fs.readFileSync(R+'/js/asistente/70-asistente-nucleo.js','utf8'),sb);
sb.glacialConfigIndicadores=()=>({});
vm.runInContext(fs.readFileSync(R+'/js/produccion/62b-reporte-diario.js','utf8'),sb);
vm.runInContext(fs.readFileSync(R+'/js/produccion/62d-reporte-semanal.js','utf8'),sb);
const RS=sb.glacialReporteSemanal;

const cu=(marca,pres,ini,fin,ef,o)=>Object.assign({marca,presentacion:pres,horaInicio:ini,horaFin:fin,horasTurno:o&&o.h!==undefined?o.h:4,ratioNominal:o&&o.ratio||1000,
  produccion:{efectiva:ef,programada:o&&o.prog!==undefined?o.prog:ef,paletas:o&&o.pal||0},paradasNoProgramadas:o&&o.np?[{tiempoMin:o.np,causa:'Falla de máquina'}]:[],estadoCuadro:o&&o.fin?'FINALIZADO':undefined},{});
const rec=(id,linea,fecha,turno,estado,act,cuadros)=>({id,linea,fecha,turno,grupoTurno:turno==='NOCHE'?'NOCHE':'DIA_INTERMEDIO',estadoRegistro:estado,creadoEn:act,actualizadoEn:act,cuadros});
const P25='Pack_Regular_2.5Lx6und',P625='Pack_Regular_625mlx15und/ln',P1L='Pack_Regular_SC_1Lx12und/ln',B7='7 Litros';
const R0=[
  // PET1 lun 30/11 día: un reporte finalizado con DOS marcas (antes solo se sumaba la primera)
  rec('a','PET1','2026-11-30','DÍA','FINALIZADO',10,[cu('Scala',P25,'07:00','16:00',8000,{h:9,prog:9000,pal:24.7,np:40}),cu('Bells',P25,'16:00','19:00',3000,{h:3,prog:3000,pal:9.3})]),
  // PET1 lun 30/11 noche: solo «en registro» (cuenta y se avisa)
  rec('b','PET1','2026-11-30','NOCHE','EN_REGISTRO',11,[cu('Scala',P25,'19:00','07:00',15000,{h:12,prog:16000,np:20})]),
  // PET2 mar 01/12 día: dos reportes finalizados de marcas distintas + una copia «en registro» del primero (no se suma)
  rec('c','PET2','2026-12-01','DÍA','FINALIZADO',20,[cu('Scala_Gas',P625,'07:00','12:00',20000,{h:5})]),
  rec('d','PET2','2026-12-01','DÍA','FINALIZADO',21,[cu('Fontlife',P1L,'12:00','19:00',9000,{h:7,prog:20000})]),
  rec('e','PET2','2026-12-01','DÍA','EN_REGISTRO',22,[cu('Scala_Gas',P625,'07:00','12:00',20000,{h:5})]),
  // PET2 sáb 05/12 día: la misma producción, a la misma hora, en 625 ml y en 1 L (aviso «contado dos veces»)
  rec('f','PET2','2026-12-05','DÍA','FINALIZADO',30,[cu('SCALA GAS',P625,'18:00','19:00',1392,{h:1})]),
  rec('g','PET2','2026-12-05','DÍA','FINALIZADO',31,[cu('Scala',P1L,'18:00','19:00',1392,{h:1})]),
  // B7L jue 03/12 día: el finalizado dice 1,134 y un borrador del turno dice 8,748 (aviso «revisar»)
  rec('h','B7L','2026-12-03','DÍA','EN_REGISTRO',40,[cu('SCALA',B7,'07:00','18:00',8748,{h:11})]),
  rec('i','B7L','2026-12-03','DÍA','FINALIZADO',41,[cu('SCALA',B7,'07:00','18:00',1134,{h:11})]),
  // fuera de la semana y borrados: no entran
  rec('j','PET1','2026-12-06','DÍA','FINALIZADO',50,[cu('Scala',P25,'07:00','19:00',99999,{h:12})]),
  rec('k','PET1','2026-11-28','DÍA','FINALIZADO',51,[cu('Scala',P25,'07:00','19:00',88888,{h:12})]),
  Object.assign(rec('l','PET1','2026-12-02','DÍA','FINALIZADO',52,[cu('Scala',P25,'07:00','19:00',77777,{h:12})]),{eliminadoEn:123})
];
const m=RS.modelo({fecha:'2026-12-02',records:R0});
ok(m.desde==='2026-11-29'&&m.hasta==='2026-12-05'&&m.dias.length===7,'semana de domingo 29/11 a sábado 05/12 (desde un miércoles)');
ok(/^Semana 49 · domingo 29\/11 al sábado 05\/12\/2026$/.test(m.subtitulo),'subtítulo con la semana 49: '+m.subtitulo);
ok(!m.conDomingo&&m.diasVisibles.length===6&&m.diasVisibles[0]==='2026-11-30','sin producción el domingo: la tabla va de lunes a sábado');
const L=c=>m.lineas.find(l=>l.codigo===c);
ok(m.lineas.map(l=>l.codigo).join(',')==='PET1,PET2,B7L','solo las líneas con producción, en el orden de siempre');
ok(L('PET1').ef===26000,'PET1: se suman las DOS marcas del reporte (8,000 + 3,000) y la noche en registro (15,000) = 26,000; fuera de la semana y borrados no');
ok(L('PET1').pres[0].marcas.map(x=>x.marca+':'+x.ef).join(' ')==='Scala:23000 Bells:3000','PET1 por marca: Scala 23,000 · Bells 3,000');
ok(Math.abs(L('PET1').cumplimiento-26000/28000*100)<1e-9&&Math.abs(L('PET1').eficiencia-26000/24000*100)<1e-9,'cumplimiento = efectiva ÷ programada; eficiencia = efectiva ÷ (ratio nominal × horas)');
ok(L('PET1').par===60,'paradas no programadas sumadas: 60 min');
ok(L('PET1').mejorDia==='2026-11-30'&&L('PET1').dias[1]===26000,'producción por día: el lunes junta el día y la noche');
const p2=L('PET2');
ok(p2.ef===20000+9000+1392+1392,'PET2: dos reportes finalizados de marcas distintas se suman; la copia en registro no');
ok(p2.pres.map(p=>p.etiqueta).join('|')==='625 ml × 15|1 L Sport Cap × 12','presentaciones con nombre corto (625 ml × 15 · 1 L Sport Cap × 12)');
ok(p2.pres[0].marcas[0].marca==='Scala Gas'&&p2.pres[0].marcas[0].ef===21392,'«Scala_Gas» y «SCALA GAS» son la misma marca');
ok(Math.abs(p2.pres[1].cumplimiento-(9000+1392)/(20000+1392)*100)<1e-9,'cada presentación con su cumplimiento');
const av=m.avisos.map(a=>a.texto).join('\n');
ok(/PET2 05\/12 día: 1,392 und de 18:00 a 19:00 están en dos reportes \(Scala Gas 625 ml × 15 y Scala 1 L Sport Cap × 12\); puede estar contado dos veces/.test(av),'aviso: la misma producción a la misma hora en dos presentaciones');
ok(/B7L 03\/12 día: el reporte que cuenta dice Scala 1,134 und, pero otro reporte del mismo turno dice 8,748/.test(av)&&L('B7L').ef===1134,'aviso: un borrador del turno dice mucho más que el finalizado (cuenta el finalizado: 1,134)');
ok(!/PET2 01\/12/.test(av),'la copia idéntica en registro no genera aviso');
ok(m.avisoAbiertos==='Turnos sin «Finalizar reporte» (cuentan, pero pueden cambiar): PET1 ×1.','aviso de turnos sin finalizar: PET1 ×1');
ok(m.total===26000+31784+1134,'total de la semana');
const t=RS.resumenTexto(m);
ok(/\*PET1\*: 26,000 und · cumpl\. 93 % · efic\. 108 %/.test(t)&&/Ver avisos al pie/.test(t),'texto para WhatsApp con cada línea');
ok(RS.nombreArchivo(m)==='Reporte_semanal_lineas_2026-11-29_al_2026-12-05.png','nombre del archivo con las fechas');
// domingo con producción: aparece la columna
const m2=RS.modelo({fecha:'2026-11-29',records:R0.concat([rec('z','B7L','2026-11-29','DÍA','FINALIZADO',60,[cu('Aro',B7,'07:00','09:00',500,{h:2})])])});
ok(m2.conDomingo&&m2.diasVisibles.length===7&&RS.etiquetaDia(m2.diasVisibles[0])==='Dom 29','con producción el domingo la tabla lo incluye (Dom 29)');
ok(RS.moverSemana('2026-12-02',-1)==='2026-11-25'&&RS.semanaDomingo(RS.moverSemana('2026-12-02',1))[0]==='2026-12-06','semana anterior y siguiente');
const v=RS.modelo({fecha:'2026-10-07',records:R0});
ok(!v.hayDatos&&v.lineas.length===0&&!v.avisos.length,'semana sin datos: sin líneas ni avisos');
// vistas por turno
const mt=RS.modelo({fecha:'2026-12-02',records:R0,vista:'turnos'});
const T=(l,b)=>l.turnos.find(x=>x.turno===b);
ok(mt.vista==='turnos'&&/· POR TURNO$/.test(mt.titulo)&&RS.nombreArchivo(mt).endsWith('_por_turno.png'),'vista Día vs Noche: título y archivo con sufijo');
ok(mt.lineas.every(l=>l.turnos.reduce((a,x)=>a+x.ef,0)===l.ef),'en cada línea Día + Noche = total de la semana');
const pt=mt.lineas.find(l=>l.codigo==='PET1');
ok(T(pt,'DÍA').ef===11000&&T(pt,'NOCHE').ef===15000,'PET1: Día 11,000 · Noche 15,000');
ok(mt.lineas.every(l=>l.pres.every(p=>p.turnos.reduce((a,x)=>a+x.ef,0)===p.ef)),'cada presentación también suma Día + Noche');
ok(/\*PET1\*/.test(RS.resumenTexto(mt))&&/Noche/.test(RS.resumenTexto(mt)),'texto para WhatsApp por turno');
const mn=RS.modelo({fecha:'2026-12-02',records:R0,vista:'NOCHE'});
ok(mn.lineas.map(l=>l.codigo+':'+l.ef).join(',')==='PET1:15000'&&RS.nombreArchivo(mn).endsWith('_turno_noche.png'),'Solo Noche: solo lo producido de noche ('+mn.lineas.map(l=>l.codigo+':'+l.ef).join(',')+')');
const md=RS.modelo({fecha:'2026-12-02',records:R0,vista:'DÍA'});
ok(md.total+mn.total===m.total,'Solo Día + Solo Noche = toda la semana');
console.log(fallas?'\n'+fallas+' falla(s)':'\nTodo correcto');process.exit(fallas?1:0);
