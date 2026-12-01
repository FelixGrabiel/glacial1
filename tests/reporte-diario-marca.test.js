/* Reporte diario POR MARCA (62b › modelo.marcas y 62c), 01/12/2026. Caso B7L · 01/12/2026 · Mañana + Intermedio:
   SCALA 7L 07:00–14:00 (4,700 und) y BELLS 7L 14:00–18:40 (3,116 und). Cada merma, insumo y parada con su marca; TOTAL = suma.
   Con GLX_LIBS (ExcelJS) también arma el libro y revisa las fórmulas del TOTAL. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const leer=f=>fs.readFileSync(R+'/'+f,'utf8').replace(/\r\n/g,'\n');
function extraer(src,n){const m=new RegExp('function[ ]+'+n+'[ ]*[(]').exec(src);if(!m)throw new Error(n);let i=src.indexOf('{',m.index),d=0,j=i;for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'&&!--d)break;}return src.slice(m.index,j+1);}
const sb={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,isFinite,Boolean,Intl};
vm.createContext(sb);sb.window=sb;
vm.runInContext(leer('js/nucleo/45-indicadores.js'),sb);
const s06=leer('js/produccion/06-registro.js'),s08=leer('js/produccion/08-graficos.js'),s01=leer('js/nucleo/01-config.js');
vm.runInContext('var num=v=>{const n=Number(v);return isFinite(n)?n:0;};'+extraer(s06,'calcDerivedCuadro')+extraer(s06,'calcDerivedLegacy')+extraer(s06,'calcDerivedMulti')+extraer(s06,'calcDerived')+extraer(s08,'agruparMermas')+extraer(s08,'agruparInsumos'),sb);
vm.runInContext('var MERMA_ITEMS=["Botellas"];var MERMA_ITEMS_POR_LINEA={B7L:["Bidones","Preformas","Tapa","Asa","Etiqueta","Polietileno 48cm"]};'+extraer(s01,'obtenerItemsMerma'),sb);
sb.glacialConfigIndicadores=()=>({});
vm.runInContext(leer('js/produccion/62b-reporte-diario.js'),sb);
const D=sb.glacialReporteDiario;
const F='2026-12-01';
const mer=(a)=>['Bidones','Preformas','Tapa','Asa','Etiqueta','Polietileno 48cm'].map((item,i)=>({item,peso:a[i][0],unidades:a[i][1]}));
const cu=(o)=>Object.assign({lote:'L',fechaVencimiento:'2027-12-01',ratioNominal:600,paradasProgramadas:[],paradasNoProgramadas:[]},o);
const scala=cu({marca:'SCALA',presentacion:'7 Litros',horaInicio:'07:00',horaFin:'14:00',horasTurno:7,
  produccion:{programada:5600,efectiva:4700,sopladas:5830,calidad:5,paletas:37},
  mermas:mer([[12.40,138],[14.10,157],[1.05,222],[0,0],[0.15,52],[0.60,0.02]]),
  insumos:{cajasPreformas:1.68,planchasCarton:604,polietilenoKg:57.80,stretchFilmKg:9.45},
  paradasProgramadas:[{descripcion:'Limpieza de llenadora',tiempoMin:30,horaInicio:'10:00'},{descripcion:'Refrigerio',tiempoMin:60,horaInicio:'12:30'}],
  paradasNoProgramadas:[{descripcion:'Atasco en llenadora',tiempoMin:25,horaInicio:'08:40',causa:'Falla de máquina'}]});
const bells=cu({marca:'BELLS',presentacion:'7 Litros',horaInicio:'14:00',horaFin:'18:40',horasTurno:14/3,
  produccion:{programada:4050,efectiva:3116,sopladas:3805,calidad:3,paletas:25},
  mermas:mer([[8.22,91],[9.70,108],[0.72,153],[0,0],[0.11,37],[0.40,0.01]]),
  insumos:{cajasPreformas:1.11,planchasCarton:400.32,polietilenoKg:38.35,stretchFilmKg:6.24},
  paradasProgramadas:[{descripcion:'Cambio de formato SCALA → BELLS',tiempoMin:45,horaInicio:'14:00'}],
  paradasNoProgramadas:[{descripcion:'Falla en tapadora',tiempoMin:16,horaInicio:'16:10',causa:'Falla de máquina'}]});
const rec={id:'r1',linea:'B7L',fecha:F,turno:'DÍA',grupoTurno:'DIA_INTERMEDIO',estadoRegistro:'FINALIZADO',registradoPor:'Supervisor Prueba',cuadros:[scala,bells,{marca:'',horasTurno:0,produccion:{}}],personal:[]};
const m=D.modelo(rec,sb.calcDerived(rec),[rec]);
const [S,B]=m.marcas;
const r2=v=>Math.round(v*100)/100;
ok(m.marcas.length===2&&S.marca==='SCALA'&&B.marca==='BELLS'&&!m.sinMarca,'dos marcas (el cuadro vacío no cuenta) y nada sin marca');
ok(S.color!==B.color&&S.efectiva===4700&&B.efectiva===3116,'cada marca con su color y su producción efectiva');
const mm=(x,it)=>x.mermas.find(f=>f.item===it);
ok(r2(mm(S,'Bidones').pct)===2.94&&r2(mm(B,'Bidones').pct)===2.92,'% merma Bidones por marca: 2.94 % y 2.92 % (und ÷ efectiva de la marca)');
ok(r2(mm(S,'Preformas').pct)===3.34&&r2(mm(B,'Preformas').pct)===3.47&&r2(mm(S,'Tapa').pct)===4.72&&r2(mm(B,'Tapa').pct)===4.91,'Preformas 3.34/3.47 % · Tapa 4.72/4.91 %');
const tot=it=>m.mermasDetalle.find(f=>f.item===it);
ok(r2(tot('Bidones').peso)===20.62&&tot('Bidones').unidades===229&&r2(tot('Bidones').pct)===2.93,'TOTAL Bidones 20.62 kg · 229 und · 2.93 % (suma ÷ efectiva total)');
ok(r2(tot('Preformas').pct)===3.39&&tot('Tapa').unidades===375&&r2(tot('Tapa').pct)===4.80&&r2(tot('Etiqueta').pct)===1.14,'TOTAL Preformas 3.39 % · Tapa 375 und 4.80 % · Etiqueta 1.14 %');
const ins=(x,k)=>r2(x.insumos[k][1]);
ok(ins(S,0)===1.68&&ins(B,0)===1.11&&ins(S,1)===604&&ins(B,1)===400.32&&ins(S,2)===57.8&&ins(B,2)===38.35&&ins(S,3)===9.45&&ins(B,3)===6.24,'insumos por marca (cajas, planchas, polietileno, stretch)');
ok(r2(m.insumos[1][1])===1004.32&&r2(m.insumos[2][1])===96.15&&r2(m.insumos[3][1])===15.69&&r2(m.insumos[0][1])===2.79,'TOTAL insumos = suma: 2.79 · 1,004.32 · 96.15 · 15.69');
const min=(x,t)=>x.paradas.filter(p=>!t||p.tipo===t).reduce((a,p)=>a+p.minutos,0);
ok(min(S)===115&&min(B)===61&&min(S,'P')+min(B,'P')===135&&min(S,'NP')+min(B,'NP')===41,'paradas: SCALA 115, BELLS 61; total P 135 · NP 41 = 176');
ok(S.paradas.map(p=>p.hora).join()==='08:40,10:00,12:30','paradas de la marca ordenadas por hora');
ok(r2(S.horasEfectivas)===5.08&&r2(B.horasEfectivas)===3.65,'horas efectivas por marca: 5.08 y 3.65');
ok(S.indicadores.length===6&&S.indicadores.every(k=>'nivel' in k&&'meta' in k),'indicadores por marca (6, con meta y color)');
ok(!m.avisosMarca.length,'cuadra: suma de marcas = total (sin avisos)');
ok(m.disposicion==='columnas'&&D.disposicionMarcas(3)==='columnas'&&D.disposicionMarcas(4)==='apilado','≤ 3 lado a lado; 4 o más apilados');
const agM=D.agruparMermasPorCuadro(rec),agI=D.agruparInsumosPorCuadro(rec);
ok(agM.length===3&&agM[0].find(f=>f.item===sb.GlacialIndicadores.componenteMerma('Bidones')).unidades===138&&agI[1].planchasCarton===400.32,'agruparMermasPorCuadro / agruparInsumosPorCuadro: uno por cuadro');

/* merma en un cuadro sin marca → «Sin marca» y aviso */
const rec2=JSON.parse(JSON.stringify(rec));rec2.cuadros[2]={marca:'',horasTurno:0,produccion:{},mermas:[{item:'Bidones',peso:1,unidades:10}],paradasNoProgramadas:[{descripcion:'Sin dueño',tiempoMin:5}]};
const m2=D.modelo(rec2,sb.calcDerived(rec2),[rec2]);
ok(m2.sinMarca&&m2.sinMarca.mermas.find(f=>f.item==='Bidones').unidades===10&&m2.sinMarca.paradas.length===1,'merma y parada de un cuadro sin marca → «Sin marca» (no se reparte)');
ok(m2.avisosMarca.some(t=>/sin marca/.test(t))&&!m2.avisosMarca.some(t=>/Diferencia/.test(t)),'aviso «sin marca» y el total sigue cuadrando (marcas + sin marca = total)');
ok(m2.disposicion==='columnas','2 marcas + sin marca = 3 grupos lado a lado');

/* una sola marca: igual que antes */
const rec1=JSON.parse(JSON.stringify(rec));rec1.cuadros=[rec1.cuadros[0]];
const m1=D.modelo(rec1,sb.calcDerived(rec1),[rec1]);
ok(m1.marcas.length===1&&!m1.sinMarca,'un solo cuadro: una marca (el Excel sale como hoy)');

/* 4 marcas → apilado */
const rec4=JSON.parse(JSON.stringify(rec));rec4.cuadros=[scala,bells,Object.assign({},scala,{marca:'ARO'}),Object.assign({},bells,{marca:'CUISINE'})];
const m4=D.modelo(rec4,sb.calcDerived(rec4),[rec4]);
ok(m4.marcas.length===4&&m4.disposicion==='apilado','4 marcas → bloques apilados');

/* Excel */
(function(){const LIBS=process.env.GLX_LIBS;let ExcelJS=null;try{ExcelJS=require(LIBS?path.join(LIBS,'node_modules','exceljs'):'exceljs');}catch(_){ExcelJS=null;}
if(ExcelJS){
  const X=require(R+'/js/produccion/62c-reporte-diario-excel.js');
  const texto=ws=>{const t=[];ws.eachRow(r=>r.eachCell(c=>{const v=c.value;t.push(v&&v.formula?'='+v.formula:String(v&&v.richText?v.richText.map(x=>x.text).join(''):v));}));return t.join(' | ');};
  const wb=X.construir(ExcelJS,m,{});
  const ws=wb.getWorksheet('Reporte diario'),tx=texto(ws);
  ok(/INDICADORES Y TIEMPOS POR MARCA/.test(tx)&&/MERMAS POR MARCA/.test(tx)&&/INSUMOS POR MARCA/.test(tx)&&/PARADAS POR MARCA/.test(tx),'Excel: secciones por marca');
  ok(/SCALA 7 Litros · 4,700/.test(tx)&&/BELLS 7 Litros · 3,116/.test(tx),'encabezado de cada marca con su producción efectiva');
  // celdas con fórmula SUM en el TOTAL
  const forms=[];ws.eachRow(r=>r.eachCell(c=>{if(c.value&&c.value.formula)forms.push(c.value.formula);}));
  ok(forms.filter(f=>/^SUM\(/.test(f)).length>=10,'TOTAL como fórmulas SUM de las columnas de marca ('+forms.filter(f=>/^SUM\(/.test(f)).length+')');
  ok(forms.some(f=>/SUMIF\(/.test(f)),'paradas: total P / NP con SUMIF');
  ok(!forms.some(f=>/#REF|undefined|NaN/.test(f)),'sin fórmulas rotas');
  const wd=wb.getWorksheet('Datos por marca');
  ok(wd&&wd.rowCount>40&&wd.getCell('D2').value&&/Merma|Insumo|Parada|Indicador|Tiempo/.test(texto(wd)),'hoja «Datos por marca»: una fila por marca, tipo y concepto');
  ok(wb.worksheets.map(w=>w.name).join('|')==='Reporte diario|Datos|Datos por marca','hojas: Reporte diario, Datos y Datos por marca (sin imagen en la prueba)');
  const wb1=X.construir(ExcelJS,m1,{}),t1=texto(wb1.getWorksheet('Reporte diario'));
  ok(!/POR MARCA/.test(t1)&&/INDICADORES Y TIEMPOS/.test(t1),'una sola marca: el Excel de siempre');
  const wb4=X.construir(ExcelJS,m4,{}),t4=texto(wb4.getWorksheet('Reporte diario'));
  ok((t4.match(/MARCA · /g)||[]).length>=4&&/TOTAL TURNO/.test(t4),'4 marcas: un bloque por marca y el bloque TOTAL');
  const wb2=X.construir(ExcelJS,m2,{}),t2=texto(wb2.getWorksheet('Reporte diario'));
  ok(/SIN MARCA/.test(t2),'Excel: columna «Sin marca» cuando hay algo sin marca');
  if(process.env.GLX_CAPTURAS){Promise.all([wb.xlsx.writeFile(path.join(process.env.GLX_CAPTURAS,'reporte-diario-por-marca.xlsx')),wb4.xlsx.writeFile(path.join(process.env.GLX_CAPTURAS,'reporte-diario-4-marcas.xlsx'))])
    .then(()=>{console.log(fallas?fallas+' fallas':'todo correcto');process.exit(fallas?1:0);});return;}
}else console.log('(sin ExcelJS: se omite el libro)');
console.log(fallas?fallas+' fallas':'todo correcto');process.exit(fallas?1:0);
})();
