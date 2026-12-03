/* Reportes del turno repetidos o vacíos (03/12/2026, casos vistos en datos reales; aquí con datos ficticios).
   · 4 reportes FINALIZADOS del mismo turno con productos repetidos → cada producto cuenta una vez (la versión más reciente).
   · Dos finalizados con marcas distintas (Scala y Fontlife) → se suman los dos.
   · Misma marca en dos tramos que NO se cruzan y con producción distinta → se cuentan los dos.
   · Turno sin finalizados: el reporte más reciente CON producción (no una copia vacía creada después).
   Lo revisa en 62b (Reporte diario por línea) y en 70 (Reporte General y Asistente), que deben dar lo mismo. */
'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const leer=f=>fs.readFileSync(R+'/'+f,'utf8');
const sb={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,RegExp,Error,Promise,isFinite,Boolean,Intl};vm.createContext(sb);sb.window=sb;
vm.runInContext(leer('js/asistente/70-asistente-nucleo.js'),sb);
sb.glacialConfigIndicadores=()=>({});
vm.runInContext(leer('js/produccion/62b-reporte-diario.js'),sb);
const N=sb.glacialAsistenteNucleo,D=sb.glacialReporteDiario;
const cu=(marca,ini,fin,ef)=>({marca,presentacion:'7 Litros',horaInicio:ini,horaFin:fin,horasTurno:1,produccion:{efectiva:ef,sopladas:ef}});
const rec=(id,estado,act,cuadros,extra)=>Object.assign({id,linea:'B7L',fecha:'2026-11-20',turno:'DÍA',grupoTurno:'DIA_INTERMEDIO',estadoRegistro:estado,creadoEn:act-1000,actualizadoEn:act,cuadros,personal:[]},extra||{});
const efe=rs=>rs.reduce((t,r)=>t+(r.cuadros||[]).reduce((a,c)=>a+(c&&c.marca?Number(c.produccion.efectiva)||0:0),0),0);
const marcas=rs=>rs.flatMap(r=>(r.cuadros||[]).filter(c=>c&&c.marca).map(c=>c.marca+':'+c.produccion.efectiva)).sort().join(' ');
const ambos=(lista,fn,t)=>{ok(fn(D.vigentes(lista)),'62b · '+t);ok(fn(N.registrosVigentes(lista)),'70 · '+t);};

// 1) cuatro finalizados con repetidos (como B7L un día con varios reportes rehechos)
const r1=rec('a','FINALIZADO',1000,[cu('ARO','07:00','08:50',900),cu('SCALA','08:50','19:00',3000)]);
const r2=rec('b','FINALIZADO',4000,[cu('ARO','16:20','19:00',900),cu('SCALA','07:00','16:00',4800),cu('BELLS','16:00','19:00',2000)]);
const r3=rec('c','FINALIZADO',2000,[cu('SCALA','07:30','19:00',2000)]);
const r4=rec('d','FINALIZADO',3000,[cu('BELLS','16:00','19:00',2000)]);
const copia=rec('e','EN_REGISTRO',5000,[cu('BELLS','07:00','19:00',2100)]);
ambos([r1,r2,r3,r4,copia],rs=>marcas(rs)==='ARO:900 BELLS:2000 SCALA:4800'&&efe(rs)===7700,'4 finalizados repetidos: cada producto una vez, la versión más reciente (7,700, no 18,600) y sin la copia en registro');

// 2) dos finalizados con marcas distintas: se suman
const f1=rec('f','FINALIZADO',1000,[cu('Fontlife','07:35','09:16',4416)]),f2=rec('g','FINALIZADO',2000,[cu('Scala','09:38','16:35',12348)]);
ambos([f1,f2],rs=>efe(rs)===16764&&rs.length===2,'dos finalizados con marcas distintas: Scala + Fontlife = 16,764');

// 3) misma marca en dos tramos distintos, sin cruce y con producción distinta: se cuentan los dos
const s1=rec('h','FINALIZADO',1000,[cu('SCALA','07:00','10:00',1500)]),s2=rec('i','FINALIZADO',2000,[cu('SCALA','14:00','19:00',2500)]);
ambos([s1,s2],rs=>efe(rs)===4000,'misma marca en tramos que no se cruzan: 1,500 + 2,500 = 4,000');

// 4) sin finalizados: el más reciente CON producción, no la copia vacía posterior
const n1=rec('j','EN_REGISTRO',1000,[cu('BELLS','19:00','23:15',1660),cu('SCALA','23:15','07:00',4908)],{turno:'NOCHE',grupoTurno:'NOCHE'});
const n2=rec('k','EN_REGISTRO',2000,[cu('BELLS','21:00','07:00',0)],{turno:'NOCHE',grupoTurno:'NOCHE'});
ambos([n1,n2],rs=>rs.length===1&&rs[0].id==='j'&&efe(rs)===6568,'turno de noche sin finalizar: toma el reporte con producción (6,568), no la copia vacía');

// 5) combinarReportes usa los mismos reportes sin repetidos
const c=D.combinarReportes([r1,r2,r3,r4,copia]);
ok(c&&(c.cuadros||[]).filter(x=>x&&x.marca).length===3,'62b · combinarReportes: 3 productos (Aro, Scala, Bells) sin repetir');
console.log(fallas?fallas+' fallas':'todo correcto');process.exit(fallas?1:0);
