/* Marca finalizada sin «Finalizar reporte» (03/12/2026; datos ficticios basados en casos reales: B7L 30/11 noche con Bells y Scala
   finalizadas en un reporte «en registro» y una copia abierta posterior; PET2 30/11 noche con un reporte finalizado y otra marca
   finalizada en otro reporte «en registro»).
   · Las marcas finalizadas entran en el Reporte diario por línea y en el Reporte General con su producción de cierre,
     aunque el reporte no se haya finalizado; la copia abierta repetida no se suma.
   · Las marcas abiertas de un reporte que tiene otras finalizadas no entran si el turno ya tiene un reporte finalizado.
   · Reporte con todas sus marcas finalizadas: estado CERRADO en el Excel. */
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
const cu=(marca,ini,fin,ef,fin_)=>({marca,presentacion:'7 Litros',horaInicio:ini,horaFin:fin,horasTurno:1,estadoCuadro:fin_?'FINALIZADO':'ABIERTO',produccion:{efectiva:ef,sopladas:ef}});
const rec=(id,estado,act,cuadros,extra)=>Object.assign({id,linea:'B7L',fecha:'2026-11-20',turno:'NOCHE',grupoTurno:'NOCHE',estadoRegistro:estado,creadoEn:act-1000,actualizadoEn:act,cuadros,personal:[]},extra||{});
const efe=rs=>rs.reduce((t,r)=>t+(r.cuadros||[]).reduce((a,c)=>a+(c&&c.marca?Number(c.produccion.efectiva)||0:0),0),0);
const marcas=rs=>rs.flatMap(r=>(r.cuadros||[]).filter(c=>c&&c.marca).map(c=>c.marca+':'+c.produccion.efectiva)).sort().join(' ');
const ambos=(lista,fn,t)=>{ok(fn(D.vigentes(lista)),'62b · '+t);ok(fn(N.registrosVigentes(lista)),'70 · '+t);};

// 1) sin reporte finalizado: Bells y Scala finalizadas en un reporte; después alguien abrió una copia con Bells abierta
const a=rec('a','EN_REGISTRO',1000,[cu('BELLS','19:00','23:00',1600,true),cu('SCALA','23:00','07:00',4900,true)]);
const copia=rec('b','EN_REGISTRO',2000,[cu('BELLS','21:00','07:00',300,false)]);
ambos([a,copia],rs=>marcas(rs)==='BELLS:1600 SCALA:4900'&&efe(rs)===6500,'sin «Finalizar reporte»: entran Bells y Scala finalizadas (6,500); la copia abierta repetida no se suma');

// 2) un reporte finalizado (Scala) y otra marca finalizada en un reporte «en registro» (Bells), con otra marca abierta (Aro)
const f=rec('c','FINALIZADO',1000,[cu('SCALA','19:00','01:00',3000,false)]);
const p=rec('d','EN_REGISTRO',2000,[cu('BELLS','01:00','05:00',1200,true),cu('ARO','05:00','07:00',400,false)]);
ambos([f,p],rs=>marcas(rs)==='BELLS:1200 SCALA:3000','con un reporte finalizado: se suma la marca finalizada del otro reporte (Bells), no la abierta (Aro)');

// 3) ninguna marca finalizada: como antes (el más reciente con producción)
const x=rec('e','EN_REGISTRO',1000,[cu('BELLS','19:00','07:00',2000,false)]),y=rec('f','EN_REGISTRO',2000,[cu('BELLS','19:00','07:00',0,false)]);
ambos([x,y],rs=>rs.length===1&&rs[0].id==='e','sin marcas finalizadas: el reporte más reciente con producción (como antes)');

// 4) reporte «en registro» con una marca finalizada y otra abierta, sin otro reporte: entran las dos (la abierta sigue en curso)
const solo=rec('g','EN_REGISTRO',1000,[cu('FONTLIFE','07:00','12:00',2000,true),cu('ARO','12:00','',500,false)],{turno:'DÍA',grupoTurno:'DIA_INTERMEDIO'});
ambos([solo],rs=>marcas(rs)==='ARO:500 FONTLIFE:2000','un solo reporte con una marca finalizada y otra en curso: se ven las dos');

// 5) Reporte General: la marca finalizada cuenta con la producción de cierre (no la de Paletas)
const cs=N.cuadrosDelBloque({fecha:'2026-11-20',bloque:'NOCHE',lineas:['B7L'],programaciones:[],records:[a,copia],produccionAlCorte:()=>({encontrada:true,valor:99999})});
const bells=cs.find(c=>c.marca==='BELLS');
ok(bells&&bells.producido===1600&&bells.fuenteProduccion==='Cierre'&&bells.estado==='FINALIZADA','Reporte General: Bells finalizada usa su producción de cierre (1,600) y queda «Finalizada»');

// 6) Reporte diario: un reporte con todas sus marcas finalizadas sale CERRADO; combinarReportes junta las marcas finalizadas
const c=D.combinarReportes([f,p]);
ok(c&&c.__combinado&&c.estadoRegistro==='FINALIZADO','combinarReportes: reporte finalizado + marcas finalizadas = turno cerrado');
const sm={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,isFinite,Boolean,Intl,RegExp};vm.createContext(sm);sm.window=sm;
vm.runInContext(leer('js/nucleo/45-indicadores.js'),sm);
function extraer(src,n){const m=new RegExp('function[ ]+'+n+'[ ]*[(]').exec(src);let i=src.indexOf('{',m.index),d=0,j=i;for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'&&!--d)break;}return src.slice(m.index,j+1);}
const s06=leer('js/produccion/06-registro.js'),s08=leer('js/produccion/08-graficos.js'),s01=leer('js/nucleo/01-config.js');
vm.runInContext('var num=v=>{const n=Number(v);return isFinite(n)?n:0;};'+extraer(s06,'calcDerivedCuadro')+extraer(s06,'calcDerivedLegacy')+extraer(s06,'calcDerivedMulti')+extraer(s06,'calcDerived')+extraer(s08,'agruparMermas')+extraer(s08,'agruparInsumos'),sm);
vm.runInContext('var MERMA_ITEMS=["Botellas"];var MERMA_ITEMS_POR_LINEA={};'+extraer(s01,'obtenerItemsMerma'),sm);
sm.glacialConfigIndicadores=()=>({});sm.paradasOperativasActuales=()=>[];
vm.runInContext(leer('js/produccion/62b-reporte-diario.js'),sm);
const ra=JSON.parse(JSON.stringify(a));ra.cuadros.forEach(q=>{q.ratioNominal=600;q.produccion.programada=5000;});
const m=sm.glacialReporteDiario.modelo(ra,sm.calcDerived(ra),[ra]);
ok(m.estado==='CERRADO','Reporte diario: reporte «en registro» con todas sus marcas finalizadas sale CERRADO');

// 7) «Finalizar marca» → reporte del turno desde el registro que se está llenando (sin «Finalizar reporte»)
const RD=sm.glacialReporteDiario;
const guardado=JSON.parse(JSON.stringify(ra));guardado.cuadros[1].estadoCuadro='ABIERTO';guardado.actualizadoEn=500;   // versión vieja del mismo reporte
const draft=JSON.parse(JSON.stringify(ra));draft.cuadros[1].estadoCuadro='ABIERTO';draft.actualizadoEn=3000;               // Bells finalizada, Scala en curso
const md=RD.modeloDesdeRegistro(draft,[guardado]);
ok(md&&md.total.efectiva===6500&&md.estado==='EN REGISTRO','modeloDesdeRegistro: el turno con lo registrado hasta ahora (6,500), sin duplicar la versión guardada; sigue «en registro»');
const todoFin=JSON.parse(JSON.stringify(ra));todoFin.actualizadoEn=3000;
ok(RD.modeloDesdeRegistro(todoFin,[guardado]).estado==='CERRADO','al finalizar la última marca el reporte sale CERRADO');
ok(typeof RD.exportarDesdeRegistro==='function','62b expone exportarDesdeRegistro (Excel, imagen y WhatsApp)');
const fc=extraer(s06,'finalizarCuadroProduccion');
ok(/if\(q\.estadoCuadro==='FINALIZADO'\) ofrecerReportesMarcaFinalizada\(q,i\)/.test(fc)&&fc.indexOf('ofrecerReportesMarcaFinalizada')>fc.indexOf("q.estadoCuadro='ABIERTO'"),'«Finalizar marca»: ofrece el reporte solo si quedó guardada (si falla el guardado vuelve a abierta y no se ofrece)');
const of=extraer(s06,'ofrecerReportesMarcaFinalizada');
ok(['xlsx','png','wa-xlsx','wa-img'].every(t=>of.includes("btn('"+t+"'")),'la ventana ofrece Excel, imagen y envío por WhatsApp');
let ExcelJS=null;try{const L=process.env.GLX_LIBS;ExcelJS=require(L?path.join(L,'node_modules','exceljs'):'exceljs');}catch(_){ExcelJS=null;}
if(!ExcelJS)console.log('• ExcelJS no está: se omite el libro.');
else{const X=require(R+'/js/produccion/62c-reporte-diario-excel.js');const wb=X.construir(ExcelJS,md,{});
  const t=[];wb.worksheets.forEach(ws=>ws.eachRow(r=>r.eachCell(c=>{const v=c.value;t.push(v&&v.richText?v.richText.map(x=>x.text).join(''):String(v&&v.formula?'':v));})));
  ok(/BELLS/i.test(t.join('|'))&&/SCALA/i.test(t.join('|')),'Excel del reporte al finalizar una marca: con sus marcas');}
console.log(fallas?fallas+' fallas':'todo correcto');process.exit(fallas?1:0);
