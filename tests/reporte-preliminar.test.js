/* Reporte General PRELIMINAR (16/12/2026): si una línea tiene un reporte del supervisor sin finalizar, el modelo lo marca, la hoja de la línea
   lleva una fila roja «⚠ PRELIMINAR …» y el Resumen general una columna «Estado del reporte». No se ocultan los datos. Nombres ficticios.
   El libro se comprueba si ExcelJS está disponible (NODE_PATH o GLX_LIBS/node_modules). */
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const leer=f=>fs.readFileSync(R+'/'+f,'utf8');
const sb={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,RegExp,Error,Promise};vm.createContext(sb);sb.window=sb;
vm.runInContext(leer('js/nucleo/45-indicadores.js'),sb);
vm.runInContext(leer('js/asistente/70-asistente-nucleo.js'),sb);
vm.runInContext(leer('js/asistente/73-reporte-general.js'),sb);
const G=sb.glacialReporteGeneral,GI=sb.GlacialIndicadores;
const F='2026-12-15';
const cu=(m,ef,est)=>({marca:m,presentacion:'2.5 L',lote:'L1',horaInicio:'19:10',horaFin:'06:50',estadoCuadro:est||'EN_REGISTRO',produccion:{efectiva:ef},paradasProgramadas:[],paradasNoProgramadas:[]});
const records=[
  {id:'r1',linea:'PET1',fecha:F,turno:'NOCHE',grupoTurno:'NOCHE',estadoRegistro:'FINALIZADO',finalizadoPor:'Ana Prueba',cuadros:[cu('Marca A',9906,'FINALIZADO')]},
  {id:'r2',linea:'B7L',fecha:F,turno:'NOCHE',grupoTurno:'NOCHE',estadoRegistro:'EN_REGISTRO',registradoPor:'Beto Ficticio',cuadros:[cu('Marca B',1200)]}];
const sinFinalizar=GI.reportesSinFinalizarTurno(records,F,'NOCHE');
ok(sinFinalizar.length===1&&sinFinalizar[0].linea==='B7L','la lista del turno trae solo el reporte EN REGISTRO (B7L)');
const ahora=new Date(2026,11,16,8,5).getTime();
const m=G.modelo({fecha:F,bloque:'NOCHE',programaciones:[],records,sinFinalizar,ahora,produccionAlCorte:()=>({encontrada:false}),mermas:[],conciliaciones:[],movimientos:[],factores:[],insumos:[],tareos:[]});
const L=c=>m.lineas.find(x=>x.codigo===c);
ok(m.preliminar===true&&L('B7L').preliminar.length===1&&L('PET1').preliminar.length===0,'modelo: preliminar en B7L; PET1 (finalizado) no');
ok(L('B7L').cuadros.some(c=>c.producido===1200),'los datos del reporte EN REGISTRO NO se ocultan (1200 en B7L)');
const m0=G.modelo({fecha:F,bloque:'NOCHE',programaciones:[],records:[records[0]],produccionAlCorte:()=>({encontrada:false}),mermas:[],conciliaciones:[],movimientos:[],factores:[],insumos:[],tareos:[]});
ok(m0.preliminar===false&&m0.lineas.every(l=>Array.isArray(l.preliminar)&&!l.preliminar.length),'sin pendientes: el modelo no es preliminar');
ok(/^⚠ PRELIMINAR — reporte EN REGISTRO, sin finalizar \(Beto Ficticio\)\. Descargado 16\/12 08:05$/.test(G.textoPreliminar(L('B7L').preliminar,ahora)),'texto de la fila roja con supervisor y hora de descarga');

let ExcelJS=null;
for(const d of [null,process.env.GLX_LIBS&&path.join(process.env.GLX_LIBS,'node_modules')].filter(x=>x!==undefined)){try{ExcelJS=require(d?path.join(d,'exceljs'):'exceljs');break;}catch(_){ExcelJS=null;}}
if(!ExcelJS)console.log('• ExcelJS no está instalado aquí: se omite la comprobación del libro.');
else{
  const wb=G.escribir(ExcelJS,m,{});
  const hoja=n=>wb.worksheets.find(w=>w.name===n);
  const b7=hoja('B7L'),pet=hoja('PET1'),res=hoja('Resumen general');
  ok(/^⚠ PRELIMINAR/.test(String(b7.getCell(5,1).value))&&b7.getCell(5,1).fill.fgColor.argb==='FFC62828','hoja B7L: fila 5 roja «⚠ PRELIMINAR …»');
  ok(!/PRELIMINAR/.test(String(pet.getCell(5,1).value||'')),'hoja PET1 (finalizado): sin fila PRELIMINAR');
  ok(/PRELIMINAR — B7L/.test(String(res.getCell(5,1).value)),'Resumen general: aviso PRELIMINAR con la línea');
  let colEstado=0;res.getRow(13).eachCell((c,i)=>{if(c.value==='Estado del reporte')colEstado=i;});
  const filaDe=n=>{let f=0;res.eachRow((r,i)=>{if(i>=14&&i<=18&&r.getCell(1).value&&r.getCell(1).value.text===n)f=i;});return f;};
  ok(colEstado>0&&res.getCell(filaDe('B7L'),colEstado).value==='EN REGISTRO · preliminar'&&res.getCell(filaDe('PET1'),colEstado).value==='Finalizado','Resumen general: columna «Estado del reporte» (B7L preliminar, PET1 finalizado)');
  const wb0=G.escribir(ExcelJS,m0,{});
  ok(!wb0.worksheets.some(w=>/PRELIMINAR/.test(String(w.getCell(5,1).value||''))),'sin pendientes: ninguna hoja dice PRELIMINAR');
}
console.log(fallas?`\n${fallas} falla(s)`:'\ntodo correcto');process.exitCode=fallas?1:0;
