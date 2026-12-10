/* Reporte General de Producción (js/asistente/73-reporte-general.js).
   Modelo (puro): las 5 líneas siempre presentes, línea sin producción con su motivo, códigos de cuadro, paradas asignadas al cuadro, mermas
   rechazadas fuera, personal sin duplicar y sin línea en el Resumen, factor por UND, sin datos inventados.
   Libro (si ExcelJS está disponible: NODE_PATH o node_modules): 6 hojas en orden, enlaces internos, fórmulas sin #REF y sin funciones
   posteriores a Excel 2010. La verificación con recálculo real (LibreOffice) está descrita en docs/asistente/asistente-produccion.md. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const leer=f=>fs.readFileSync(R+'/'+f,'utf8');
const sb={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,RegExp,Error,Promise};vm.createContext(sb);sb.window=sb;
vm.runInContext(leer('js/asistente/70-asistente-nucleo.js'),sb);
vm.runInContext(leer('js/asistente/73-reporte-general.js'),sb);
const N=sb.glacialAsistenteNucleo,G=sb.glacialReporteGeneral;
const F='2026-10-14';
const P=(id,l,t,m,p,q,upp)=>({id,linea:l,fecha:F,turno:t,marca:m,presentacion:p,cantidadProgramada:q,unidadesPorPaleta:upp,estadoOperacion:{estado:'FINALIZADA'}});
const progs=[P('a','PET1','DÍA','Scala','2.5 L',16000,324),P('c','B7L','DÍA','Aro','7 L',1200,126),P('d','B7L','DÍA','Cuisine','7 L',1600,126),P('n','PET2','NOCHE','Fontlife','1 L',8000,720)];
const cu=(m,p,lote,hi,hf,ef,pp,pnp)=>({marca:m,presentacion:p,lote,horaInicio:hi,horaFin:hf,estadoCuadro:'FINALIZADO',produccion:{efectiva:ef},
  paradasProgramadas:pp.map(([d,t])=>({descripcion:d,tiempoMin:t})),paradasNoProgramadas:pnp.map(([d,t,e])=>({descripcion:d,tiempoMin:t,equipo:e}))});
const records=[{id:'r1',linea:'PET1',fecha:F,grupoTurno:'DIA_INTERMEDIO',estadoRegistro:'FINALIZADO',finalizadoPor:'Luis',cuadros:[cu('Scala','2.5 L','L1','07:20','19:00',15552,[['Preparación',12]],[['Etiquetado',8,'Etiquetadora']])],personal:[{nombre:'Persona 01',cargo:'Operario'}]},
  {id:'r2',linea:'B7L',fecha:F,grupoTurno:'DIA_INTERMEDIO',estadoRegistro:'FINALIZADO',cuadros:[cu('Aro','7 L','L2','07:15','10:30',1180,[],[]),cu('Cuisine','7 L','L3','10:40','15:00',1300,[],[['Falla',12,'Tapadora']])],personal:[{nombre:'Persona 02',cargo:'Operario'},{nombre:'Persona 03',cargo:'Operario'}]}];
const k=(l,m,p,b)=>N.claveCuadro(F,b||'DIA',l,m,p);
const insumos=[{codigo:'POLIETILENO',nombre:'Polietileno',unidad:'kg'},{codigo:'PREFORMA',nombre:'Preforma',unidad:'UND'}];
const factores=[{insumo:'POLIETILENO',linea:'PET1',marca:'*',presentacion:'*',base:'PALETA',cantidadBase:1,factor:1.89,vigenteDesde:'2020-01-01'},
  {insumo:'PREFORMA',linea:'PET1',marca:'*',presentacion:'*',base:'UND',cantidadBase:1,factor:1,vigenteDesde:'2020-01-01'},
  {insumo:'POLIETILENO',linea:'B7L',marca:'*',presentacion:'*',base:'PALETA',cantidadBase:1,factor:0,vigenteDesde:'2020-01-01'}];
const mermas=[{linea:'PET1',fecha:F,cuadro:k('PET1','Scala','2.5 L'),insumo:'PREFORMA',unidad:'UND',cantidad:24,estado:'VALIDADA',causa:'Arranque',categoria:'MATERIAL'},
  {linea:'PET1',fecha:F,cuadro:k('PET1','Scala','2.5 L'),insumo:'POLIETILENO',unidad:'kg',cantidad:0.3,estado:'PENDIENTE',causa:'Ajuste',categoria:'MATERIAL'},
  {linea:'PET1',fecha:F,cuadro:k('PET1','Scala','2.5 L'),insumo:'PREFORMA',unidad:'UND',cantidad:99,estado:'RECHAZADA',causa:'Error',categoria:'MATERIAL'}];
const conciliaciones=[{cuadro:k('PET1','Scala','2.5 L'),insumo:'POLIETILENO',saldoInicial:2,saldoFinal:1.5}];
const movimientos=[{opId:'1',tipo:'RECEPCION',cuadro:k('PET1','Scala','2.5 L'),insumo:'POLIETILENO',cantidad:39,en:1},{opId:'2',tipo:'TRANSFERENCIA_SALIDA',cuadro:k('PET1','Scala','2.5 L'),insumo:'POLIETILENO',cantidad:2,en:2}];
const per=(id,l,a)=>({trabajadorId:id,nombre:'Persona '+id,cargo:'Operario',linea:l,asistencia:a||'ASISTIÓ',horaIngreso:'07:00',horaSalida:'19:00'});
const tareos=[{fecha:F,turno:'DÍA',area:'Producción',personal:[per('01','PET1'),per('02','B7L'),per('03','B7L','FALTA'),per('31','')]},{fecha:F,turno:'INTERMEDIO',area:'Producción',personal:[per('02','B7L')]},
  {fecha:F,turno:'DÍA',area:'Mantenimiento',personal:[per('99','PET1')]}];
const m=G.modelo({fecha:F,programaciones:progs,records,produccionAlCorte:()=>({encontrada:false}),mermas,conciliaciones,movimientos,factores,insumos,tareos,
  motivoSinProduccion:l=>l==='B20L'?'Sin producción por falta de personal':''});
const L=c=>m.lineas.find(x=>x.codigo===c);
ok(m.lineas.map(l=>l.hoja).join('|')==='PET1|PET2|B7L|CAJAS 20L|B20L','las 5 líneas siempre presentes y con su nombre visible (C20L → «CAJAS 20L»)');
ok(L('B20L').cuadros.length===0&&L('B20L').motivo==='Sin producción por falta de personal'&&m.observaciones.some(o=>/B20L: sin producción por falta de personal/.test(o.texto)),'prueba 10: línea sin producción con su motivo y observación');
ok(L('C20L').motivo==='Sin producción registrada','sin motivo informado: «Sin producción registrada» (no se inventa uno)');
ok(L('B7L').cuadros.map(c=>c.codigo+':'+c.marca).join()==='C01:Aro,C02:Cuisine'&&L('B7L').cuadros[0].lote==='L2','prueba 1: B7L con dos marcas → C01, C02 con su lote');
ok(L('PET2').cuadros.length===1&&L('PET2').cuadros[0].producido===0&&L('PET2').bloques==='Noche','el bloque Noche de la fecha operativa entra en el mismo archivo');
ok(L('B7L').paradas.length===1&&L('B7L').paradas[0].cuadro==='C02'&&L('B7L').paradas[0].tipo==='No programada'&&L('PET1').paradas.length===2,'paradas con su cuadro y tipo (nunca con la columna cuadro vacía)');
ok(L('PET1').mermas.length===2&&!L('PET1').mermas.some(x=>x.cantidad===99),'las mermas rechazadas no entran al reporte');
ok(L('PET1').insumos.length===2&&!L('B7L').insumos.length,'insumos: los del factor; B7L con factor 0 («no aplica») y sin datos no aparece');
const pol=L('PET1').insumos.find(x=>x.insumo==='Polietileno');
ok(N.red(pol.factorPorUnd,8)===N.red(1.89/324,8)&&pol.saldoInicial===2&&pol.saldoFinal===1.5&&pol.entregado===37,'factor por UND = factor por paleta ÷ UND por paleta; entregado incluye transferencias netas (39 − 2)');
ok(L('PET1').insumos.find(x=>x.insumo==='Preforma').saldoInicial===null,'saldo no registrado queda vacío (el Excel muestra «Pendiente de conciliación»), no 0');
ok(L('B7L').personal.length===2&&L('PET1').personal.length===1&&m.apoyo.length===1&&m.apoyo[0].asignacion==='Sin asignar','personal por línea sin duplicar (Día + Intermedio una vez), sin Mantenimiento; sin línea → Resumen');
ok(L('B7L').personal.find(p=>p.codigo==='03').asistencia==='Falta','asistencia distinta de «Asistió» se conserva (el Excel la marca en rojo)');
/* 10/12/2026: validar quién vino sin comparar reportes (cruce reporte del supervisor ↔ Tareo) */
ok(L('B7L').personal.find(p=>p.codigo==='02').validacion==='Confirmado'&&L('B7L').personal.find(p=>p.codigo==='03').validacion==='Tareo: Falta','cruce con el Tareo: presente → «Confirmado»; falta en el Tareo → «Tareo: Falta»');
ok(m.observaciones.some(o=>o.nivel==='atencion'&&/: 1 persona\(s\) del reporte del supervisor sin confirmar en el Tareo — Persona 03 \(tareo: Falta/.test(o.texto)),'observación con quién revisar (solo los no confirmados)');
ok(m.observaciones.filter(o=>/sin confirmar en el Tareo/.test(o.texto)).length===1,'línea con todo confirmado: sin observación');

let ExcelJS=null;try{ExcelJS=require('exceljs');}catch(_){ExcelJS=null;}
if(!ExcelJS){console.log('• ExcelJS no está instalado aquí: se omite la comprobación del libro (ver docs/asistente/asistente-produccion.md).');}
else{
  const wb=G.escribir(ExcelJS,m,{});
  ok(wb.worksheets.map(w=>w.name).join('|')==='Resumen general|PET1|PET2|B7L|CAJAS 20L|B20L|Datos','prueba 16: 6 hojas, en orden y con los nombres correctos, más «Datos» (03/12/2026)');
  {const wd=wb.getWorksheet('Datos');const tx=[];wd.eachRow(r=>tx.push(r.values.join('|')));ok(wd.rowCount>10&&tx.some(t=>/Producción\|Producido/.test(t))&&tx.some(t=>/Personal\|Presentes/.test(t)),'hoja «Datos»: una fila por línea · cuadro · tipo · concepto (producción, paradas, mermas, insumos, personal)');}
  const formulas=[];wb.worksheets.forEach(w=>w.eachRow(r=>r.eachCell(c=>{if(c.value&&c.value.formula)formulas.push(w.name+'!'+c.address+' '+c.value.formula);})));
  ok(formulas.length>150&&!formulas.some(f=>/#REF|XLOOKUP|FILTER\(|UNIQUE\(|LET\(|LAMBDA/.test(f)),'fórmulas vivas, sin #REF ni funciones posteriores a Excel 2010 ('+formulas.length+')');
  ok(formulas.some(f=>/^Resumen general!C14 PET1!G\d+$/.test(f))&&formulas.some(f=>/SUMIFS\(.*'CAJAS 20L'!/.test(f)),'el Resumen toma los totales de las hojas de línea (se recalcula al corregir un dato)');
  const links=[];wb.worksheets.forEach(w=>w.eachRow(r=>r.eachCell(c=>{if(c.value&&c.value.hyperlink)links.push(c.value.hyperlink);})));
  ok(links.includes("#'Resumen general'!A1")&&links.includes("#'CAJAS 20L'!A1"),'enlaces internos entre el Resumen y las hojas de línea');
  const b20=wb.getWorksheet('B20L');let sin=0;b20.eachRow(r=>r.eachCell(c=>{if(typeof c.value==='string'&&/^Sin registros/.test(c.value))sin++;}));
  ok(sin>=4,'prueba 21: la hoja de la línea sin producción muestra «Sin registros» en sus secciones');
  ok(wb.getWorksheet('PET1').views[0].state==='frozen'&&wb.getWorksheet('PET1').views[0].showGridLines===false&&wb.getWorksheet('PET1').pageSetup.orientation==='landscape','paneles fijos, sin cuadrícula y horizontal');
}
/* 01/12/2026: el Excel trae solo el turno elegido en el Asistente (Mañana + Intermedio o Noche), no los dos juntos. */
{
  const tN=tareos.concat([{fecha:F,turno:'NOCHE',area:'Producción',personal:[per('77','PET2')]}]);
  const recN=records.concat([{id:'rN',linea:'PET2',fecha:F,grupoTurno:'NOCHE',turno:'NOCHE',estadoRegistro:'FINALIZADO',cuadros:[],personal:[{nombre:'Persona 77',cargo:'Operario'}]}]);
  const base={fecha:F,programaciones:progs,records:recN,produccionAlCorte:()=>({encontrada:false}),mermas,conciliaciones,movimientos,factores,insumos,tareos:tN};
  const dia=G.modelo(Object.assign({bloque:'DIA'},base)),noche=G.modelo(Object.assign({bloque:'NOCHE'},base)),todo=G.modelo(base);
  const cod=(mm,c)=>mm.lineas.find(x=>x.codigo===c);
  ok(cod(todo,'PET2').cuadros.length===1&&cod(dia,'PET2').cuadros.length===0&&cod(noche,'PET2').cuadros.length===1,'turno Día: no trae la producción de Noche de PET2; turno Noche sí (sin turno, como antes: los dos)');
  ok(cod(dia,'PET1').cuadros.length===1&&cod(noche,'PET1').cuadros.length===0&&cod(noche,'B7L').cuadros.length===0,'turno Noche: no trae PET1 ni B7L de Día');
  ok(!cod(dia,'PET2').personal.length&&cod(noche,'PET2').personal.length===1&&!cod(noche,'PET1').personal.length&&cod(dia,'PET1').personal.length===1,'personal: cada turno solo con el de su reporte (y su Tareo)');
  ok(cod(noche,'PET1').mermas.length===0&&cod(dia,'PET1').mermas.length===cod(todo,'PET1').mermas.length,'mermas: las de Día no salen en el de Noche');
  ok(dia.turnoTexto==='Mañana + Intermedio'&&noche.turnoTexto==='Noche'&&todo.turnoTexto==='','el modelo dice de qué turno es');
  ok(G.nombreArchivo(F,null,'DIA')==='GLACIAL_Reporte_General_'+F+'_Dia.xlsx'&&G.nombreArchivo(F,['PET2'],'NOCHE')==='GLACIAL_Resumen_PET2_'+F+'_Noche.xlsx','el nombre del archivo lleva el turno');
  const pan=leer('js/asistente/83-asistente-reportes-pantalla.js');
  ok(/exportar\(u\.AP\.fecha,\{lineas,bloque:u\.AP\.bloque\}\)/.test(pan)&&(pan.match(/bloque:PV\.bloque/g)||[]).length>=4,'la pantalla pasa el turno elegido a «Previsualizar» y «Descargar Excel»');
}
/* 03/12/2026: mermas y personal del REPORTE DEL SUPERVISOR (antes «Sin registros») y solo los reportes finalizados del turno */
{
  const cuM=(m,p,ef,mer)=>Object.assign(cu(m,p,'L9','07:00','15:00',ef,[],[]),{mermas:mer});
  const recP2=(id,est,cs,pers)=>({id,linea:'PET2',fecha:F,grupoTurno:'DIA_INTERMEDIO',estadoRegistro:est,registradoPor:'Sup',cuadros:cs,personal:pers});
  const progs2=progs.concat([P('p2a','PET2','DÍA','Scala','1 L',12000,720),P('p2b','PET2','DÍA','Fontlife','1 L',5000,720)]);
  const recs2=records.concat([recP2('a','FINALIZADO',[cuM('Scala','1 L',12348,[{item:'Botellas',peso:2.3,unidades:106},{item:'Tapa Plana',peso:0.8,unidades:334},{item:'Etiqueta',peso:0,unidades:0}])],[{nombre:'Ana Uno',cargo:'Operario'},{nombre:'Luis Dos',cargo:'Operario'}]),
    recP2('b','FINALIZADO',[cuM('Fontlife','1 L',4416,[{item:'Botellas',peso:1,unidades:40}])],[{nombre:'Ana Uno',cargo:'Operario'}]),
    recP2('c','EN_REGISTRO',[cuM('Scala','1 L',99999,[{item:'Botellas',peso:9,unidades:999}])],[{nombre:'Copia',cargo:'x'}])]);
  const m2=G.modelo({fecha:F,bloque:'DIA',programaciones:progs2,records:recs2,produccionAlCorte:()=>({encontrada:false}),mermas:[],conciliaciones:[],movimientos:[],factores,insumos,tareos:[]});
  const p2=m2.lineas.find(x=>x.codigo==='PET2');
  ok(p2.cuadros.reduce((a,c)=>a+c.producido,0)===16764,'PET2: Scala 12,348 + Fontlife 4,416 de 2 reportes finalizados (la copia «en registro» no cuenta)');
  const reg=p2.mermas.filter(x=>x.validacion==='Supervisor');
  ok(reg.length===3&&reg.some(x=>x.material==='Tapa Plana'&&x.cantidad===334&&/0\.8 kg/.test(x.causa))&&!reg.some(x=>x.cantidad===999),'mermas del reporte del supervisor por cuadro (und y kg), sin las de la copia y sin las vacías');
  ok(p2.personal.length===2&&p2.personal.every(x=>x.asistencia==='Asistió'),'sin Tareo de la línea: el personal sale del reporte del supervisor (sin repetir)');
  ok(!m2.observaciones.some(o=>/no corresponde a un cuadro/.test(o.texto)),'las mermas del supervisor quedan en su cuadro');
}
/* 07/12/2026 (caso PET2 05/12): el Tareo de Maquinistas trae 2 personas de PET2 sin asistencia marcada y el reporte del supervisor 7.
   Antes el General mostraba solo los 2 del Tareo («2 registrados») y el Reporte diario 7.
   10/12/2026 (caso PET1 08/12, pedido del dueño): el General muestra las MISMAS personas que el Reporte diario; quien solo está en el Tareo no se suma. */
{
  const cuM=(m,p,ef)=>cu(m,p,'L9','07:00','15:00',ef,[],[]);
  const sup=['Samame Uno','Samame Dos','Guerrero Tres','Quispe Cuatro','Rojas Cinco','Pacheco Seis','Díaz Siete'].map(n=>({nombre:n.toUpperCase(),cargo:'Operario'}));
  const rec={id:'s1',linea:'PET2',fecha:F,grupoTurno:'DIA_INTERMEDIO',estadoRegistro:'FINALIZADO',registradoPor:'Sup',cuadros:[cuM('Scala','1 L',1000)],personal:sup};
  const maq={fecha:F,turno:'Día',area:'Maquinistas',personal:[{trabajadorId:'w1',nombre:'PACHECO MIERES LUIS',cargo:'MAQUINISTA SOPLADOR',linea:'PET2',asistencia:''},{trabajadorId:'w2',nombre:'RODRIGUEZ ALEMNIS',cargo:'MAQUINISTA ENVASADOR',linea:'PET2',asistencia:''},
    {trabajadorId:'w3',nombre:'Siete Díaz',cargo:'MAQUINISTA',linea:'PET 2',asistencia:''}]};
  const m3=G.modelo({fecha:F,bloque:'DIA',programaciones:progs.concat([P('p3','PET2','DÍA','Scala','1 L',2000,720)]),records:records.concat([rec]),produccionAlCorte:()=>({encontrada:false}),mermas:[],conciliaciones:[],movimientos:[],factores,insumos,tareos:[maq]});
  const p3=m3.lineas.find(x=>x.codigo==='PET2');
  ok(p3.personal.length===7,'PET2: las 7 del reporte del supervisor, igual que el Reporte diario (los 2 que solo están en el Tareo no se suman): '+p3.personal.length);
  ok(p3.personal.slice(0,7).every(x=>x.asistencia==='Asistió'),'los 7 del supervisor van primero y como «Asistió» (igual que el Reporte diario)');
  const d7=p3.personal.find(x=>/DIAZ|DÍAZ/.test(x.nombre.toUpperCase()));
  ok(d7&&d7.fuente==='Reporte y Tareo'&&d7.codigo==='w3'&&d7.asistencia==='Asistió','misma persona con el nombre al revés y sin tilde se cuenta una vez, con el código del Tareo');
  ok(!p3.personal.some(x=>/PACHECO MIERES|RODRIGUEZ ALEMNIS/.test(x.nombre)),'quien solo está en el Tareo de Maquinistas no aparece en la línea');
  ok(d7.validacion==='Tareo: sin marcar'&&p3.personal.filter(x=>x.validacion==='No está en el Tareo').length===6,'en el Tareo sin asistencia marcada → «Tareo: sin marcar»; los que no están → «No está en el Tareo»');
  ok(p3.soloTareo.length===2&&p3.soloTareo.every(x=>x.area==='Maquinistas'&&x.fuente==='Solo Tareo'),'los 2 que solo están en el Tareo de Maquinistas van aparte (se muestran, no cuentan)');
  if(ExcelJS){const ws=G.escribir(ExcelJS,m3,{}).worksheets.find(w=>/PET2/.test(w.name));const tx=[];ws.eachRow(r=>tx.push(r.values.join('|')));
    ok(['SAMAME UNO','SAMAME DOS','GUERRERO TRES','QUISPE CUATRO','ROJAS CINCO','PACHECO SEIS'].every(n=>tx.some(t=>t.includes(n)))&&!tx.some(t=>/PACHECO MIERES|RODRIGUEZ ALEMNIS/.test(t)&&!/Solo en el Tareo \(no cuenta\)/.test(t)),'Excel: la tabla de personal tiene a los del supervisor y no a los que solo están en el Tareo');
    ok(tx.some(t=>/las mismas personas que el Reporte diario\) · 0 confirmados con el Tareo · 7 sin confirmar: .*Solo en el Tareo \(no cuenta\): PACHECO MIERES LUIS, RODRIGUEZ ALEMNIS/.test(t)),'Excel: la nota dice cuántos confirma el Tareo, quiénes no y quiénes solo están en el Tareo');}
  const pan=fs.readFileSync(R+'/js/asistente/83-asistente-reportes-pantalla.js','utf8');
  ok(/function personalValidado\(l\)/.test(pan)&&/Personal cuadrado:/.test(pan)&&/para revisar<\/b> antes de ingresar/.test(pan)&&/Solo en el Tareo/.test(pan),'Asistente › Ver y corregir: personal con su estado (Confirmado / revisar / solo en el Tareo) y resumen «Personal cuadrado»');
}
console.log(fallas?fallas+' fallas':'todo correcto');process.exit(fallas?1:0);
