/* «Observaciones generales» del supervisor (03/12/2026): se escribían en Nuevo registro y no llegaban a ningún Excel.
   Causa: al guardar, syncLegacyFromCuadro1 copiaba encima las observaciones del cuadro 1 (siempre vacías) y se borraba lo escrito.
   · 06: guardar ya no borra las observaciones del reporte; un reporte antiguo sin observaciones toma la del cuadro 1.
   · 62b/62c (Reporte diario por línea): sección OBSERVACIONES y columna en «Datos» (del reporte y de cada cuadro, sin repetir).
   · 73 (Reporte General): en Observaciones y en «Datos», con la línea y el turno.
   Datos ficticios. Con ExcelJS (GLX_LIBS o NODE_PATH) revisa también los libros. */
'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const leer=f=>fs.readFileSync(R+'/'+f,'utf8');
function extraer(src,n){const m=new RegExp('function[ ]+'+n+'[ ]*[(]').exec(src);let i=src.indexOf('{',m.index),d=0,j=i;for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'&&!--d)break;}return src.slice(m.index,j+1);}
const s06=leer('js/produccion/06-registro.js');

// ---- 06: guardar no borra lo escrito ----
const s0={};vm.createContext(s0);
vm.runInContext('var draft=null;function normalizarCuadros(d){return d.cuadros;}'+extraer(s06,'syncLegacyFromCuadro1'),s0);
s0.draft={observaciones:'Se cambió la bobina de etiqueta a las 10:00',cuadros:[{marca:'Scala',observaciones:'',produccion:{}}]};
vm.runInContext('syncLegacyFromCuadro1()',s0);
ok(s0.draft.observaciones==='Se cambió la bobina de etiqueta a las 10:00','al guardar (syncLegacyFromCuadro1) se conservan las observaciones escritas por el supervisor');
s0.draft={observaciones:'',cuadros:[{marca:'Scala',observaciones:'Observación antigua del cuadro',produccion:{}}]};
vm.runInContext('syncLegacyFromCuadro1()',s0);
ok(s0.draft.observaciones==='Observación antigua del cuadro','reporte antiguo sin observaciones: toma la del cuadro 1');

// ---- 62b ----
const F='2026-11-20';
const cu=(marca,obs)=>({marca,presentacion:'1 L',lote:'L1',horaInicio:'07:00',horaFin:'19:00',horasTurno:12,ratioNominal:4500,fechaVencimiento:'2027-11-20',observaciones:obs||'',
  produccion:{programada:40000,efectiva:36000,sopladas:36500,calidad:3,paletas:50},mermas:[],insumos:{},paradasProgramadas:[],paradasNoProgramadas:[]});
const rec={id:'r1',linea:'PET2',fecha:F,turno:'DÍA',grupoTurno:'DIA_INTERMEDIO',estadoRegistro:'FINALIZADO',actualizadoEn:2,creadoEn:1,registradoPor:'Sup Prueba',personal:[],
  observaciones:'Falta de preformas a las 09:00\nSe trabajó con 8 personas',cuadros:[cu('Scala','Etiqueta con arrugas en el lote L1'),cu('Fontlife','Se trabajó con 8 personas')]};
const sb={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,isFinite,Boolean,Intl,RegExp};vm.createContext(sb);sb.window=sb;
vm.runInContext(leer('js/nucleo/45-indicadores.js'),sb);
const s08=leer('js/produccion/08-graficos.js'),s01=leer('js/nucleo/01-config.js');
vm.runInContext('var num=v=>{const n=Number(v);return isFinite(n)?n:0;};'+extraer(s06,'calcDerivedCuadro')+extraer(s06,'calcDerivedLegacy')+extraer(s06,'calcDerivedMulti')+extraer(s06,'calcDerived')+extraer(s08,'agruparMermas')+extraer(s08,'agruparInsumos'),sb);
vm.runInContext('var MERMA_ITEMS=["Botellas"];var MERMA_ITEMS_POR_LINEA={};'+extraer(s01,'obtenerItemsMerma'),sb);
sb.glacialConfigIndicadores=()=>({});sb.paradasOperativasActuales=()=>[];
vm.runInContext(leer('js/produccion/62b-reporte-diario.js'),sb);
const D=sb.glacialReporteDiario;
const m=D.modelo(rec,sb.calcDerived(rec),[rec]);
ok(m.observaciones.join('|')==='Falta de preformas a las 09:00|Se trabajó con 8 personas|Etiqueta con arrugas en el lote L1','reporte diario: observaciones del reporte y de cada cuadro, sin repetir');

// ---- 73 ----
const sg={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,RegExp,Error,Promise};vm.createContext(sg);sg.window=sg;
vm.runInContext(leer('js/asistente/70-asistente-nucleo.js'),sg);vm.runInContext(leer('js/asistente/73-reporte-general.js'),sg);
const G=sg.glacialReporteGeneral;
const mg=G.modelo({fecha:F,programaciones:[],records:[rec],produccionAlCorte:()=>({encontrada:false}),mermas:[],conciliaciones:[],movimientos:[],factores:[],insumos:[],tareos:[]});
const ts=mg.observaciones.filter(o=>o.nivel==='supervisor').map(o=>o.texto);
ok(ts.length===3&&ts.every(t=>/Observación del supervisor Sup Prueba/.test(t))&&ts.some(t=>/Falta de preformas a las 09:00/.test(t))&&ts.some(t=>/Etiqueta con arrugas/.test(t)),'Reporte General: las 3 observaciones del supervisor, con línea, turno y supervisor');

// ---- Excel ----
let ExcelJS=null;try{const L=process.env.GLX_LIBS;ExcelJS=require(L?path.join(L,'node_modules','exceljs'):'exceljs');}catch(_){ExcelJS=null;}
if(!ExcelJS)console.log('• ExcelJS no está: se omiten los libros.');
else{
  const textoHoja=ws=>{const t=[];ws.eachRow(r=>r.eachCell(c=>{const v=c.value;t.push(v&&v.richText?v.richText.map(x=>x.text).join(''):String(v&&v.formula?'':v));}));return t.join(' | ');};
  const X=require(R+'/js/produccion/62c-reporte-diario-excel.js');
  const w1=X.construir(ExcelJS,m,{});
  const t1=w1.worksheets.map(textoHoja).join(' || ');
  ok(/OBSERVACIONES/.test(t1)&&/Falta de preformas a las 09:00/.test(t1)&&/Etiqueta con arrugas en el lote L1/.test(t1),'Excel del reporte diario: sección OBSERVACIONES con lo escrito');
  const wd=w1.getWorksheet('Datos');ok(wd&&/Observaciones del supervisor/.test(textoHoja(wd))&&/Falta de preformas/.test(textoHoja(wd)),'Excel del reporte diario: columna «Observaciones del supervisor» en Datos');
  const w2=G.escribir(ExcelJS,mg,{});const t2=w2.worksheets.map(textoHoja).join(' || ');
  ok(/Observación del supervisor Sup Prueba: Falta de preformas a las 09:00/.test(t2),'Excel del Reporte General: observación del supervisor en Observaciones');
  const g2=w2.getWorksheet('Datos');ok(g2&&/Observación del supervisor/.test(textoHoja(g2))&&/Etiqueta con arrugas/.test(textoHoja(g2)),'Excel del Reporte General: observaciones en Datos');
}
console.log(fallas?fallas+' fallas':'todo correcto');process.exit(fallas?1:0);
