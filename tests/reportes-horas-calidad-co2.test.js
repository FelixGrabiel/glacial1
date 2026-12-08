/* Reporte diario y Reporte General (08/12/2026): tiempos en h:mm, «Muestras de calidad», horas de producción nominal (efectiva ÷ ratio nominal)
   y CO2 usado (kg, PET2). Con ExcelJS (GLX_LIBS=/ruta) también revisa los libros. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const leer=f=>fs.readFileSync(R+'/'+f,'utf8').replace(/\r\n/g,'\n');
function extraer(src,n){const m=new RegExp('function[ ]+'+n+'[ ]*[(]').exec(src);if(!m)throw new Error(n);let i=src.indexOf('{',m.index),d=0,j=i;for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'&&!--d)break;}return src.slice(m.index,j+1);}
const LIBS=process.env.GLX_LIBS;
let ExcelJS=null;try{ExcelJS=require(LIBS?path.join(LIBS,'node_modules','exceljs'):'exceljs');}catch(_){ExcelJS=null;}

/* ---------- 1) Reporte diario: modelo ---------- */
const sb={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,isFinite,Boolean,Intl};vm.createContext(sb);sb.window=sb;
vm.runInContext(leer('js/nucleo/45-indicadores.js'),sb);
const s06=leer('js/produccion/06-registro.js'),s08=leer('js/produccion/08-graficos.js'),s01=leer('js/nucleo/01-config.js');
vm.runInContext('var num=v=>{const n=Number(v);return isFinite(n)?n:0;};'+extraer(s06,'calcDerivedCuadro')+extraer(s06,'calcDerivedLegacy')+extraer(s06,'calcDerivedMulti')+extraer(s06,'calcDerived')+
  extraer(s08,'agruparMermas')+extraer(s08,'agruparInsumos'),sb);
vm.runInContext('var MERMA_ITEMS=["Botellas"];var MERMA_ITEMS_POR_LINEA={};'+extraer(s01,'obtenerItemsMerma'),sb);
sb.glacialConfigIndicadores=()=>({});
vm.runInContext(leer('js/produccion/62b-reporte-diario.js'),sb);
const D=sb.glacialReporteDiario;
const cu=o=>Object.assign({presentacion:'625 ml',lote:'L1',horaInicio:'07:00',horaFin:'12:30',horasTurno:5.5,paradasProgramadas:[{tiempoMin:45}],paradasNoProgramadas:[{tiempoMin:95}],
  mermas:[],insumos:{}},o);
const rec={id:'r1',linea:'PET2',fecha:'2026-12-05',turno:'DÍA',grupoTurno:'DIA_INTERMEDIO',estadoRegistro:'FINALIZADO',registradoPor:'Supervisor Prueba',personal:[],
  cuadros:[cu({marca:'Scala_Gas',ratioNominal:4800,produccion:{programada:16000,efectiva:14400,sopladas:14500,calidad:24,paletas:20},insumosBebida:{co2Kg:38.5}}),
    cu({marca:'Agua Prueba',ratioNominal:5200,horaInicio:'12:30',horaFin:'18:30',horasTurno:6,paradasProgramadas:[{tiempoMin:20}],paradasNoProgramadas:[{tiempoMin:10}],produccion:{programada:27000,efectiva:26000,sopladas:26100,calidad:30,paletas:36}})]};
const m=D.modelo(rec,sb.calcDerived(rec),[rec]);
const [c1,c2]=m.columnas;
ok(Math.abs(c1.horasNominales-3)<1e-9&&Math.abs(c2.horasNominales-5)<1e-9,'horas de producción nominal = efectiva ÷ ratio nominal (14,400 ÷ 4,800 = 3 h; 26,000 ÷ 5,200 = 5 h)');
ok(c1.co2===38.5&&c2.co2===null&&m.hayCo2===true&&Math.abs(m.turno.co2-38.5)<1e-9,'CO2 (kg) por producción; la que no lo pide queda vacía');
ok(/^Muestras de calidad/.test(m.calidadTitulo)&&c1.calidad===24,'la fila de calidad se llama «Muestras de calidad»');
const sinNom=D.modelo(Object.assign({},rec,{cuadros:[cu({marca:'X',ratioNominal:0,produccion:{efectiva:100}})]}),sb.calcDerived(Object.assign({},rec,{cuadros:[cu({marca:'X',ratioNominal:0,produccion:{efectiva:100}})]})),[]);
ok(sinNom.columnas[0].horasNominales===null&&sinNom.hayCo2===false,'sin ratio nominal no se inventan horas nominales; sin CO2 no hay fila de CO2');
ok(/const fmtH=v=>\{[^\n]*padStart\(2,'0'\)/.test(leer('js/produccion/62b-reporte-diario.js')),'la imagen de WhatsApp muestra las horas en h:mm');

/* ---------- 2) Reporte General: modelo ---------- */
const sg={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,RegExp,Error,Promise};vm.createContext(sg);sg.window=sg;
vm.runInContext(leer('js/asistente/70-asistente-nucleo.js'),sg);vm.runInContext(leer('js/asistente/73-reporte-general.js'),sg);
const G=sg.glacialReporteGeneral,F='2026-12-05';
const progs=[{id:'p1',linea:'PET2',fecha:F,turno:'DÍA',marca:'Scala_Gas',presentacion:'625 ml',cantidadProgramada:16000,unidadesPorPaleta:720,estadoOperacion:{estado:'FINALIZADA'}}];
const recG=Object.assign({},rec,{cuadros:[Object.assign({},rec.cuadros[0],{estadoCuadro:'FINALIZADO',paradasProgramadas:[{descripcion:'Preparación',tiempoMin:45}],paradasNoProgramadas:[{descripcion:'Falla',tiempoMin:95,equipo:'Llenadora'}]})]});
const mg=G.modelo({fecha:F,bloque:'DIA',programaciones:progs,records:[recG],produccionAlCorte:()=>({encontrada:false}),mermas:[],conciliaciones:[],movimientos:[],factores:[],insumos:[],tareos:[]});
const q=mg.lineas.find(l=>l.codigo==='PET2').cuadros[0];
ok(q&&q.ratioNominal===4800&&q.calidad===24&&q.co2===38.5,'Reporte General: el cuadro trae ratio nominal, muestras de calidad y CO2 del reporte del supervisor');

if(!ExcelJS){console.log('(sin ExcelJS: se omiten los libros)');console.log(fallas?fallas+' falla(s)':'todo correcto');process.exit(fallas?1:0);}

/* ---------- 3) Excel del Reporte diario ---------- */
const X=require(R+'/js/produccion/62c-reporte-diario-excel.js');
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const wb=X.construir(ExcelJS,m,{imagenPng:png,imagenAncho:1,imagenAlto:1});
const ws=wb.getWorksheet('Reporte diario');
const fila=t=>{let n=null;ws.eachRow((r,i)=>{if(n===null&&String(r.getCell(2).value||'').startsWith(t))n=i;});return n;};
const fPP=fila('Paradas programadas (h:mm)'),fHN=fila('Horas de producción nominal'),fCO=fila('CO2 usado'),fCal=fila('Muestras de calidad');
ok(fPP&&ws.getCell('F'+fPP).numFmt==='[h]:mm'&&Math.abs(ws.getCell('F'+fPP).value*1440-45)<1e-6,'Excel diario: paradas en h:mm (45 min = 0:45)');
const hn=fHN&&ws.getCell('F'+fHN).value;
ok(hn&&/\/24/.test(hn.formula)&&Math.abs(hn.result*24-3)<1e-9&&ws.getCell('F'+fHN).numFmt==='[h]:mm','Excel diario: «Horas de producción nominal» con fórmula (3:00)');
ok(fCO&&ws.getCell('F'+fCO).value===38.5&&fCal,'Excel diario: filas «Muestras de calidad» y «CO2 usado (kg)»');
const rr=[];ws.eachRow(r=>r.eachCell(c=>{if(c.formula&&/\*24\),0\)$/.test(c.formula))rr.push(c.result);}));
ok(rr.some(v=>Math.abs(v-14400/5.5)<1e-6),'Excel diario: el ratio real sigue igual (efectiva ÷ horas × 24)');
const wd=wb.getWorksheet('Datos'),enc=[];wd.getRow(1).eachCell(c=>enc.push(c.value));
ok(enc.includes('Muestras de calidad')&&enc.includes('Horas de producción nominal')&&enc.includes('CO2 (kg)'),'hoja «Datos»: columnas nuevas');

/* ---------- 4) Excel del Reporte General ---------- */
const wg=G.escribir(ExcelJS,mg,{}).worksheets.find(w=>/PET2/.test(w.name));
let fc=null;wg.eachRow((r,i)=>{if(fc===null&&r.getCell(1).value==='Cuadro'&&r.getCell(18).value==='Ratio nominal / h')fc=i;});
ok(fc&&wg.getCell(fc,11).value==='Paradas prog. (h)'&&wg.getCell(fc,19).value==='H producción nominal'&&wg.getCell(fc,20).value==='Muestras de calidad'&&wg.getCell(fc,21).value==='CO2 (kg)','Reporte General: cabeceras en horas y columnas nuevas');
const d=fc+1;
ok(wg.getCell(d,18).value===4800&&/R\d+\/24/.test(wg.getCell(d,19).value.formula)&&wg.getCell(d,20).value===24&&wg.getCell(d,21).value===38.5,'Reporte General: ratio nominal, H nominal (fórmula), muestras y CO2 en la fila del cuadro');
ok(/\/1440$/.test(wg.getCell(d,11).value.formula)&&/^\[h\]:mm/.test(wg.getCell(d,11).numFmt)&&/MOD\(F\d+-E\d+,1\)-M\d+/.test(wg.getCell(d,14).value.formula)&&/\*24\)/.test(wg.getCell(d,15).value.formula),'Reporte General: paradas y horas efectivas en h:mm; el ratio multiplica × 24');
console.log(fallas?'\n'+fallas+' falla(s)':'\ntodo correcto');
process.exit(fallas?1:0);
