/* Paradas de Avance/Cierre que NO están en el reporte del supervisor, y comentarios de paradas (03/12/2026; datos ficticios basados
   en casos reales: un turno con 7 de 8 paradas fuera del reporte, y paradas con el comentario solo en «detalle»).
   · Reporte diario (62b/62c): sección «Paradas de Avance / Cierre que no están en el reporte» con comentario y minutos;
     no cambian los indicadores; las que sí están en el reporte no se repiten.
   · Reporte General (73): esas paradas con cuadro «Fuera del reporte» y una observación.
   · Comentario solo en «detalle» (descripción vacía): sale «categoría — comentario».
   Con ExcelJS (GLX_LIBS o NODE_PATH) revisa también los libros. */
'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const leer=f=>fs.readFileSync(R+'/'+f,'utf8');
function extraer(src,n){const m=new RegExp('function[ ]+'+n+'[ ]*[(]').exec(src);let i=src.indexOf('{',m.index),d=0,j=i;for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'&&!--d)break;}return src.slice(m.index,j+1);}
const F='2026-11-20';
const AV=[
  {id:'av1',linea:'PET2',fecha:F,turno:'DÍA',tipo:'PROGRAMADA',minutos:60,descripcion:'Refrigerio',horaInicio:'12:30'},
  {id:'av2',linea:'PET2',fecha:F,turno:'DÍA',tipo:'NO_PROGRAMADA',minutos:30,causa:'Falta de insumos',motivoCat:'Falta de insumos',detalle:'Falta de preforma 21.7',descripcion:'Falta de insumos — Falta de preforma 21.7',horaInicio:'09:10'},
  {id:'av3',linea:'PET2',fecha:F,turno:'INTERMEDIO',tipo:'NO_PROGRAMADA',minutos:20,causa:'Falla de máquina',motivoCat:'Falla de máquina',detalle:'Sensor alarmado en sopladora',descripcion:'',equipo:'Sopladora',horaInicio:'15:00'},
  {id:'av4',linea:'PET2',fecha:F,turno:'NOCHE',tipo:'NO_PROGRAMADA',minutos:15,descripcion:'Otro — de la noche',horaInicio:'23:00'},
  {id:'av5',linea:'PET1',fecha:F,turno:'DÍA',tipo:'NO_PROGRAMADA',minutos:10,descripcion:'Otra línea'},
  {id:'av6',linea:'PET2',fecha:F,turno:'DÍA',tipo:'NO_PROGRAMADA',minutos:5,descripcion:'Borrada',eliminada:true}];
const cu={marca:'Scala',presentacion:'1 L',lote:'L1',horaInicio:'07:00',horaFin:'19:00',horasTurno:12,ratioNominal:4500,fechaVencimiento:'2027-11-20',
  produccion:{programada:40000,efectiva:36000,sopladas:36500,calidad:3,paletas:50},mermas:[],insumos:{},
  paradasProgramadas:[{id:'auto:av1',auto:true,origen:'AVANCE',origenId:'av1',tipo:'PROGRAMADA',tiempoMin:60,descripcion:'Refrigerio'}],
  paradasNoProgramadas:[{id:'m1',tiempoMin:12,descripcion:'',motivoCat:'Calibración',detalle:'Ajuste de etiquetadora',causa:'Ajuste o calibración'}]};
const rec={id:'r1',linea:'PET2',fecha:F,turno:'DÍA',grupoTurno:'DIA_INTERMEDIO',estadoRegistro:'FINALIZADO',actualizadoEn:2,creadoEn:1,registradoPor:'Sup',personal:[],cuadros:[cu]};

// ---- Reporte diario (62b) ----
const sb={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,isFinite,Boolean,Intl,RegExp};vm.createContext(sb);sb.window=sb;
vm.runInContext(leer('js/nucleo/45-indicadores.js'),sb);
const s06=leer('js/produccion/06-registro.js'),s08=leer('js/produccion/08-graficos.js'),s01=leer('js/nucleo/01-config.js');
vm.runInContext('var num=v=>{const n=Number(v);return isFinite(n)?n:0;};'+extraer(s06,'calcDerivedCuadro')+extraer(s06,'calcDerivedLegacy')+extraer(s06,'calcDerivedMulti')+extraer(s06,'calcDerived')+extraer(s08,'agruparMermas')+extraer(s08,'agruparInsumos'),sb);
vm.runInContext('var MERMA_ITEMS=["Botellas"];var MERMA_ITEMS_POR_LINEA={};'+extraer(s01,'obtenerItemsMerma'),sb);
sb.glacialConfigIndicadores=()=>({});sb.paradasOperativasActuales=()=>AV;
vm.runInContext(leer('js/produccion/62b-reporte-diario.js'),sb);
const D=sb.glacialReporteDiario;
const m=D.modelo(rec,sb.calcDerived(rec),[rec]);
const pf=m.paradasFuera||[];
ok(pf.length===2&&pf.map(p=>p.minutos).join()==='30,20','reporte diario: 2 paradas de Avance/Cierre fuera del reporte (30 + 20 min); la del reporte, la de la noche, la de otra línea y la borrada no');
ok(/Falta de preforma 21\.7/.test(pf[0].descripcion)&&pf[1].descripcion==='Falla de máquina — Sensor alarmado en sopladora'&&pf[1].equipo==='Sopladora','con su comentario (también cuando solo estaba en «detalle») y su equipo');
ok((m.paradasDetalle||[]).some(p=>p.descripcion==='Calibración — Ajuste de etiquetadora'),'parada del reporte con descripción vacía: sale «categoría — comentario»');
ok(m.turno.pNoProg===0.2,'las paradas fuera del reporte no cambian los indicadores (no programadas del reporte: 12 min = 0.20 h)');

// ---- Reporte General (73) ----
const sg={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,RegExp,Error,Promise};vm.createContext(sg);sg.window=sg;
vm.runInContext(leer('js/asistente/70-asistente-nucleo.js'),sg);vm.runInContext(leer('js/asistente/73-reporte-general.js'),sg);
const G=sg.glacialReporteGeneral;
const avG=(linea,f,b)=>AV.filter(p=>!p.eliminada&&p.linea===linea&&p.fecha===f&&(b==='NOCHE')===(p.turno==='NOCHE')).map(p=>({id:p.id,tipo:p.tipo,minutos:p.minutos,motivo:D.textoParada(p),equipo:p.equipo||''}));
const mg=G.modelo({fecha:F,programaciones:[],records:[rec],produccionAlCorte:()=>({encontrada:false}),mermas:[],conciliaciones:[],movimientos:[],factores:[],insumos:[],tareos:[],paradasAvance:avG});
const p2=mg.lineas.find(l=>l.codigo==='PET2');
const fueraG=p2.paradas.filter(p=>p.cuadro==='Fuera del reporte');
ok(fueraG.length===2&&fueraG.some(p=>/Falta de preforma/.test(p.motivo))&&fueraG.some(p=>/Sensor alarmado/.test(p.motivo)),'Reporte General: las 2 paradas fuera del reporte, con cuadro «Fuera del reporte» y su comentario');
ok(p2.paradas.filter(p=>/Refrigerio/.test(p.motivo)).length===1,'la parada que sí está en el reporte no se repite');
ok(p2.paradas.some(p=>p.motivo==='Calibración — Ajuste de etiquetadora'),'Reporte General: parada con el comentario solo en «detalle»');
ok(mg.observaciones.some(o=>/2 parada\(s\) de Avance\/Cierre \(50 min\) no están en el reporte/.test(o.texto)),'observación: 2 paradas (50 min) fuera del reporte');

// ---- Excel ----
let ExcelJS=null;try{const L=process.env.GLX_LIBS;ExcelJS=require(L?path.join(L,'node_modules','exceljs'):'exceljs');}catch(_){ExcelJS=null;}
if(!ExcelJS)console.log('• ExcelJS no está: se omiten los libros.');
else{
  const texto=wb=>{const t=[];wb.worksheets.forEach(ws=>ws.eachRow(r=>r.eachCell(c=>{const v=c.value;t.push(v&&v.richText?v.richText.map(x=>x.text).join(''):String(v&&v.formula?'':v));})));return t.join(' | ');};
  const X=require(R+'/js/produccion/62c-reporte-diario-excel.js');
  const t1=texto(X.construir(ExcelJS,m,{}));
  ok(/PARADAS DE AVANCE \/ CIERRE QUE NO ESTÁN EN EL REPORTE/.test(t1)&&/Falta de preforma 21\.7/.test(t1)&&/Sensor alarmado en sopladora · Sopladora/.test(t1)&&/TOTAL FUERA DEL REPORTE/.test(t1),'Excel del reporte diario: sección de paradas fuera del reporte con comentario y total');
  const t2=texto(G.escribir(ExcelJS,mg,{}));
  ok(/Fuera del reporte/.test(t2)&&/Falta de preforma 21\.7/.test(t2)&&/Sensor alarmado en sopladora/.test(t2),'Excel del Reporte General: las paradas fuera del reporte con su comentario');
}
console.log(fallas?fallas+' fallas':'todo correcto');process.exit(fallas?1:0);
