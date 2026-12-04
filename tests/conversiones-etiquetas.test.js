/* Conversiones de etiquetas (ROLL FEED / ANTIGUA (TERMO)) · js/asistente/95b-conversiones-etiquetas.js
   · Tabla oficial exacta, sin mezclar tipos ni presentaciones.
   · Pruebas obligatorias 1–5 del pedido (04/12/2026): 380 RF, 625 RF, 380 Antigua, historial y vigencia futura.
   · Validaciones, anulación de una versión programada, tipo de etiqueta desde el insumo, alertas sin redondeo,
     factor de receta sospechoso, agrupaciones por turno / línea, Excel del Reporte General y migración glacial_76. */
const fs=require('fs'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const leer=f=>fs.readFileSync(R+'/'+f,'utf8');
const E=require(R+'/js/asistente/95b-conversiones-etiquetas.js');
const cerca=(a,b)=>Math.abs(a-b)<1e-9;

/* ---------- tabla oficial ---------- */
const L0=E.completa([]);
const v=(t,ml,f)=>E.porRollo(L0,t,ml,f||'2026-12-04');
ok(v('ROLL_FEED',380)===5000&&v('ROLL_FEED',625)===3500&&v('ROLL_FEED',1000)===2250&&v('ROLL_FEED',1500)===1600,'ROLL FEED: 380=5000 · 625=3500 · 1 LT=2250 · 1.5 LT=1600');
ok(v('ANTIGUA',380)===1562&&v('ANTIGUA',625)===1100&&v('ANTIGUA',1000)===1000&&v('ANTIGUA',2500)===570,'ANTIGUA (TERMO): 380=1562 · 625=1100 · 1 LT=1000 · 2.5 LT=570');
ok(v('ROLL_FEED',2500)===null&&v('ANTIGUA',1500)===null,'No se intercambian: ROLL FEED no tiene 2.5 LT ni ANTIGUA 1.5 LT');
ok(L0.length===8&&L0.every(x=>x.version===0&&x.origen==='codigo'),'8 conversiones oficiales como versión 0');

/* ---------- pruebas obligatorias 1–3 ---------- */
const fila=(o)=>E.calcularFila(Object.assign({fecha:'2026-12-04',bloque:'DIA',linea:'PET2',cuadro:'C01',marca:'Scala',realUnd:null},o),L0);
const RF380={codigo:'ETIQUETA_RF_380',nombre:'Etiqueta roll feed 380 ml'},RF625={codigo:'ETIQUETA_RF_625',nombre:'Etiqueta roll feed 625 ml'};
const AN380={codigo:'ETIQUETA_TERMO_380',nombre:'Etiqueta termo 380 ml'};
const p1=fila({insumo:RF380,presentacion:'pack_regular_380mlx20und',producido:50000,factorPorUnd:1});
ok(p1.tipo==='ROLL_FEED'&&p1.ml===380&&p1.etiquetas===50000&&p1.etqPorRollo===5000&&p1.rollos===10,'Prueba 1: ROLL FEED 380 ml · 50 000 UND × 1 ÷ 5 000 = 10 rollos');
const p2=fila({insumo:RF625,presentacion:'pack_regular_625mlx15und/ln',producido:35000,factorPorUnd:1});
ok(p2.tipo==='ROLL_FEED'&&p2.ml===625&&p2.etiquetas===35000&&p2.rollos===10,'Prueba 2: ROLL FEED 625 ml · 35 000 UND × 1 ÷ 3 500 = 10 rollos');
const p3=fila({insumo:AN380,presentacion:'380 ml',producido:15620,factorPorUnd:1});
ok(p3.tipo==='ANTIGUA'&&p3.ml===380&&p3.etqPorRollo===1562&&p3.rollos===10,'Prueba 3: ANTIGUA (TERMO) 380 ml · 15 620 UND ÷ 1 562 = 10 rollos');

/* ---------- precisión, factor de la receta y redondeo solo para entregar ---------- */
const dec=fila({insumo:RF380,presentacion:'380',producido:12345,factorPorUnd:1});
ok(cerca(dec.rollos,2.469)&&dec.rollosCompletos===3,'Teórico con decimales (2,469 rollos); rollos completos a entregar = 3 (hacia arriba)');
const dos=fila({insumo:RF380,presentacion:'380',producido:5000,factorPorUnd:2});
ok(dos.etiquetas===10000&&dos.rollos===2,'Usa el factor de la receta (2 etiquetas por unidad → 2 rollos), no asume 1');
ok(E.rollosCompletos(50000,5000)===10,'Exactos: 10 rollos completos (no 11)');

/* ---------- prueba 4: historial ---------- */
const c1=E.planCambio(L0,{tipo:'ROLL_FEED',ml:380,valor:4800,vigenteDesde:'2026-12-10',motivo:'Nuevo proveedor de rollo',hoy:'2026-12-04',por:'Admin',en:1});
ok(!c1.errores&&c1.nueva.version===1&&c1.nueva.antes===5000&&c1.nueva.valor===4800,'Cambio crea la versión 1 con valor anterior 5 000 y nuevo 4 800');
const L1=E.completa([c1.nueva]);
ok(L1.filter(x=>x.clave==='ROLL_FEED|380').length===2&&E.vigenteEntrada(L1,'ROLL_FEED',380,'2026-12-09').valor===5000,'La versión anterior sigue disponible y rige antes del cambio');
const antes=E.calcularFila(Object.assign({},p1,{insumo:RF380,fecha:'2026-12-05'}),L1),despues=E.calcularFila(Object.assign({},p1,{insumo:RF380,fecha:'2026-12-10'}),L1);
ok(antes.rollos===10&&antes.conversionVersion===0,'Prueba 4: la producción del 05/12 conserva 10 rollos con la versión 0');
ok(cerca(despues.rollos,50000/4800)&&despues.conversionVersion===1,'… y la del 10/12 usa la versión 1 (10,42 rollos)');
const vs=E.versiones(L1,'ROLL_FEED',380,'2026-12-04');
ok(vs.length===2&&vs[0].estado==='PROGRAMADA'&&vs[1].estado==='VIGENTE','Estados: programada (nueva) y vigente (oficial)');

/* ---------- prueba 5: vigencia futura ---------- */
const c2=E.planCambio(L0,{tipo:'ANTIGUA',ml:2500,valor:600,vigenteDesde:'2027-01-01',motivo:'Rollo más largo',hoy:'2026-12-04'});
const L2=E.completa([c2.nueva]);
const dic=E.calcularFila({fecha:'2026-12-31',bloque:'NOCHE',linea:'PET1',insumo:{codigo:'ETIQUETA_BOBINA_2_5L',nombre:'Etiqueta bobina 2.5 L'},presentacion:'2.5L',producido:5700,factorPorUnd:1,realUnd:null},L2);
const ene=E.calcularFila(Object.assign({},dic,{fecha:'2027-01-01'}),L2);
ok(dic.rollos===10&&dic.etqPorRollo===570,'Prueba 5: un cambio con fecha futura no afecta la producción del 31/12 (570 → 10 rollos)');
ok(ene.etqPorRollo===600&&cerca(ene.rollos,9.5),'… desde el 01/01 usa 600 (9,5 rollos)');

/* ---------- validaciones ---------- */
const err=p=>(E.planCambio(L1,Object.assign({tipo:'ROLL_FEED',ml:380,valor:4900,vigenteDesde:'2026-12-20',motivo:'Motivo válido',hoy:'2026-12-04'},p)).errores||[]).join(' ');
ok(/anterior a hoy/.test(err({vigenteDesde:'2026-12-01'})),'No se acepta vigencia pasada (no toca producciones cerradas)');
ok(/motivo/.test(err({motivo:'x'})),'Motivo obligatorio');
ok(/entero mayor que 0/.test(err({valor:0}))&&/entero/.test(err({valor:'12.5'})),'Etiquetas por kg: entero > 0');
ok(/ya hay una versión/i.test(err({vigenteDesde:'2026-12-10'})),'No hay dos versiones con la misma fecha de vigencia (sin contradicciones)');
ok(/no tiene la presentación/.test(err({tipo:'ROLL_FEED',ml:2500})),'ROLL FEED 2.5 LT no existe: no se mezcla con ANTIGUA');
ok(/no hay cambio/.test(err({valor:4800,vigenteDesde:'2026-12-15'})),'El mismo valor que ya rige no crea versión');

/* ---------- anulación de una programada ---------- */
const an=E.planAnulacion(L1,{id:c1.nueva.id,motivo:'Fecha equivocada',hoy:'2026-12-04'});
const L3=E.completa([c1.nueva,an.nueva]);
ok(!an.errores&&E.porRollo(L3,'ROLL_FEED',380,'2026-12-20')===5000,'Anular la programada: vuelve a regir 5 000 y queda en el historial');
ok(E.versiones(L3,'ROLL_FEED',380,'2026-12-04')[0].estado==='ANULADA','… con estado ANULADA');
ok(/programada/.test((E.planAnulacion(L1,{id:'CE-ROLL_FEED-380-v0',motivo:'xxxxx',hoy:'2026-12-04'}).errores||[]).join('')+(E.planAnulacion(E.completa([Object.assign({},c1.nueva,{vigenteDesde:'2026-12-01'})]),{id:c1.nueva.id,motivo:'xxxxx',hoy:'2026-12-04'}).errores||[]).join('')),'No se anula la oficial ni una vigente');

/* ---------- tipo y presentación desde los insumos reales ---------- */
const casos=[[{codigo:'ETIQUETA_RF_1_5L',nombre:'Etiqueta roll feed 1.5 L'},'ROLL_FEED',1500],[{codigo:'ETIQUETA_RF_1L',nombre:'Etiqueta roll feed 1 L'},'ROLL_FEED',1000],
  [{codigo:'ETIQUETA_RF_625',nombre:'Etiqueta roll feed 625 ml'},'ROLL_FEED',625],[{codigo:'ETIQUETA_BOBINA_2_5L',nombre:'Etiqueta bobina 2.5 L'},'ANTIGUA',2500]];
ok(casos.every(([i,t,ml])=>E.tipoDeInsumo(i)===t&&E.mlDeInsumo(i,'')===ml),'Insumos de PROD: RF 1.5 L / 1 L / 625 → ROLL FEED; bobina 2.5 L → ANTIGUA');
ok(E.tipoDeInsumo({codigo:'ETIQUETA_B7L',nombre:'Etiqueta B7L'})===null&&E.tipoDeInsumo({codigo:'TAPA',nombre:'Tapas'})===null,'Etiqueta B7L y tapas no se convierten a rollos');
ok(E.tipoDeInsumo({codigo:'X',nombre:'Etiqueta 380',etiquetaTipo:'ANTIGUA'})==='ANTIGUA','El campo etiquetaTipo del insumo manda');

/* ---------- comparación con lo real y alertas ---------- */
const real=u=>fila({insumo:RF380,presentacion:'380',producido:50000,factorPorUnd:1,realUnd:u});
ok(real(null).estado==='SIN_REAL'&&real(null).realRollos===null,'Sin registro de Almacén: no se estima el real');
ok(real(52500).estado==='NORMAL','10,5 rollos reales frente a 10: diferencia < 1 rollo = redondeo, no alerta');
ok(real(60000).estado==='EXCESO'&&real(60000).difRollos===2,'12 rollos reales frente a 10: consumo alto (+2 rollos)');
const grande=n=>fila({insumo:RF380,presentacion:'380',producido:5000000,factorPorUnd:1,realUnd:n});
ok(grande(5050000).estado==='NORMAL','1 000 rollos con +10 (1 %): dentro de la tolerancia del 3 %');
const al=E.alertas([real(60000),real(50000),real(null)]);
ok(al.some(a=>a.tipo==='ETIQUETA_EXCESO')&&!E.alertas([real(52500)]).length,'Alerta por exceso real; ninguna por redondeo');
const sosp=fila({insumo:{codigo:'ETIQUETA_BOBINA_2_5L',nombre:'Etiqueta bobina 2.5 L'},presentacion:'2.5L',producido:1000,factorPorUnd:570});
ok(sosp.factorSospechoso&&E.alertas([sosp]).some(a=>a.tipo==='ETIQUETA_FACTOR'&&a.nivel==='critico'),'Factor 570 por unidad en la receta: aviso crítico (parece etiquetas por rollo)');
const fs2=[p1,Object.assign({},p2,{bloque:'NOCHE'}),p3];
const pt=E.agrupar(fs2,['fecha','bloque']);
ok(pt.length===2&&pt.find(x=>x.bloque==='DIA').rollos===20,'Acumula por turno (Día: 10 + 10 rollos)');
ok(E.agrupar(fs2,['linea'])[0].rollos===30,'Acumula por línea (30 rollos)');
const cmp=E.comparativoTipos(fs2);
ok(cmp.length===2&&cmp[0].tipo==='ROLL_FEED'&&cmp[0].rollos===20&&cmp[1].rollos===10,'Comparativo ROLL FEED (20) frente a ANTIGUA (10)');

/* ---------- integración: index, receta, Asistente, Excel, migración ---------- */
const idx=leer('index.html');
const i95=idx.indexOf('js/asistente/95-conversiones.js'),i95b=idx.indexOf('js/asistente/95b-conversiones-etiquetas.js');
ok(i95>0&&i95b>i95,'index.html carga 95b después de las conversiones de mermas');
ok(/data-rc-modo="etiquetas"/.test(leer('js/admin/114b-admin-receta.js'))&&/glacialEtiquetasUI/.test(leer('js/admin/114b-admin-receta.js')),'Receta por línea tiene la sección «Conversiones de etiquetas»');
const a72=leer('js/asistente/72-asistente-pantalla.js');
ok(/\['etiquetas','Etiquetas en kg'\]/.test(a72)&&/htmlConsumo/.test(a72),'Asistente › Insumos › Etiquetas en rollos (Producción y Almacén)');
ok(/glacialEtiquetas/.test(a72)&&/alertas/.test(a72),'Las alertas de etiquetas entran en el Resumen del Asistente');
const r73=leer('js/asistente/73-reporte-general.js');
ok(/Etiquetas \(kg\)/.test(r73)&&/Conversión \(etq\.\/kg\)/.test(r73)&&!/Etiquetas \(rollos\)/.test(r73),'Reporte General: hoja «Etiquetas (kg)» (por kg, no por rollo)');
const sql=leer('supabase/migraciones/glacial_76_conversiones_etiquetas.sql');
ok(/conversionesEtiquetas/.test(sql)&&/lista_solo_agrega/.test(sql)&&/fac and autor and ver and hist/.test(sql),'glacial_76: solo Administración (ap_fac), versión +1, historial y conversiones solo se agregan');

/* ---------- Excel del Reporte General con datos simulados ---------- */
require(R+'/js/asistente/73-reporte-general.js');const M73=globalThis.glacialReporteGeneral;
if(M73&&typeof M73.filasEtiquetas==='function'){
  const m={fecha:'2026-12-04',lineas:[{codigo:'PET2',nombre:'PET2',cuadros:[{codigo:'C01',bloque:'DIA',marca:'Scala',presentacion:'pack_regular_625mlx15und/ln',producido:35000}],
    insumos:[{cuadro:'C01',insumo:'Etiqueta roll feed 625 ml',insumoCodigo:'ETIQUETA_RF_625',unidad:'UND',factorPorUnd:1,saldoInicial:4000,entregado:35000,devuelto:0,saldoFinal:4000,fecha:'2026-12-04'}]}]};
  const fe=M73.filasEtiquetas(m,E);
  ok(fe.length===1&&fe[0].rollos===10&&fe[0].realRollos===10&&fe[0].estado==='NORMAL','Excel: 35 000 UND de 625 ml RF → 10 kg teóricos, 10 reales');
}else ok(false,'73-reporte-general.js exporta filasEtiquetas');

console.log(fallas?`\n${fallas} falla(s)`:'\nTodo correcto');
process.exit(fallas?1:0);
