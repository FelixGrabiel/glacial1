/* Fontlife 7 Litros (04/12/2026): va igual que las otras marcas de 7 L — 2 bidones por paquete, 126 por paleta y lámina —; en el
   catálogo usa polietileno de 56 cm y stretch en rollo de 2 kg. Fontlife 10 Litros sigue igual (x1, 85 por paleta, sin lámina).
   · 05-utils.js: esFontlife7L, usaPolietilenoB7L, obtenerUnidadesPorPalet y el cálculo fijo de polietileno.
   · 70-asistente-nucleo.js: elegirVariante (gana la variante más específica; en empate, la que no es «No aplica»).
   · 114b-admin-receta.js: B7L muestra 7 y 10 Litros cuando una tiene factor propio; no avisa «sin factor» por un factor de una sola marca.
   · 16-paletas.js / 32-dashboard-perfiles.js: Fontlife 7 L va x2 y con lámina. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const leer=f=>fs.readFileSync(R+'/'+f,'utf8');
const funcion=(txt,nombre)=>{const i=txt.indexOf('function '+nombre+'(');if(i<0)throw new Error('no está '+nombre);let d=0;const j=txt.indexOf('{',txt.indexOf(')',i));
  for(let k=j;k<txt.length;k++){if(txt[k]==='{')d++;else if(txt[k]==='}'&&!--d)return txt.slice(i,k+1);}};

/* ---------- 05-utils.js ---------- */
const u=leer('js/nucleo/05-utils.js');
const su={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,RegExp};vm.createContext(su);su.window=su;
const consts=['MARCAS_POLIETILENO_B7L_SI','POLIETILENO_B7L_FACTOR','STRETCHFILM_B7L_FACTOR'].map(n=>{const m=u.match(new RegExp('const '+n+'\\s*=\\s*([\\s\\S]*?);\\s*\\n'));return 'var '+n+'='+m[1]+';';}).join('\n');
vm.runInContext(consts+'\n'+['num','normalizarTexto','esFontlife7L','usaPolietilenoB7L','obtenerUnidadesPorPalet','consumoInsumoCatalogo','calcularPolietileno'].map(f=>funcion(u,f)).join('\n')+'\nvar draft=null;',su);
ok(su.esFontlife7L('FONTLIFE','7 Litros')&&su.esFontlife7L('Fontlife','7L')&&su.esFontlife7L('fontilfe','7 LTS'),'esFontlife7L: Fontlife 7 Litros / 7L / 7 LTS');
ok(!su.esFontlife7L('FONTLIFE','10 Litros')&&!su.esFontlife7L('SCALA','7 Litros')&&!su.esFontlife7L('FONTLIFE','')&&!su.esFontlife7L('FONTLIFE','17 L'),'esFontlife7L: no para 10 L, otra marca, sin presentación ni 17 L');
ok(su.obtenerUnidadesPorPalet('B7L','FONTLIFE','7 Litros')===126&&su.obtenerUnidadesPorPalet('B7L','FONTLIFE','10 Litros')===85&&su.obtenerUnidadesPorPalet('B7L','SCALA','7 Litros')===126,'unidades por paleta: Fontlife 7 L = 126 (como las demás), Fontlife 10 L = 85');
const pol=d=>vm.runInContext('draft='+JSON.stringify(d)+';calcularPolietileno()',su);
const base={linea:'B7L',fecha:'2026-12-04',produccion:{efectiva:0,paletas:10}};
ok(pol({...base,marca:'FONTLIFE',presentacion:'7 Litros'})===20.2,'polietileno (cálculo fijo): Fontlife 7 L = 10 paletas × 2.02 = 20.2 kg');
ok(pol({...base,marca:'FONTLIFE',presentacion:'10 Litros'})===0&&pol({...base,marca:'BELLS',presentacion:'7 Litros'})===0,'polietileno (cálculo fijo): Fontlife 10 L y Bells siguen sin lámina');
ok(pol({...base,marca:'SCALA',presentacion:'7 Litros'})===20.2,'polietileno (cálculo fijo): Scala 7 L sin cambios');

/* ---------- 70: elegirVariante con los factores de B7L ---------- */
const sn={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,RegExp};vm.createContext(sn);sn.window=sn;
vm.runInContext(leer('js/asistente/70-asistente-nucleo.js'),sn);const N=sn.glacialAsistenteNucleo;
const F=(insumo,marca,presentacion,factor)=>({insumo,linea:'B7L',marca,presentacion,base:'PALETA',cantidadBase:1,factor,vigenteDesde:marca==='*'?'2020-01-01':'2026-12-04',activo:true});
const FX=[F('POLIETILENO_48','*','*',0),F('POLIETILENO_48','scala','*',2.02),F('POLIETILENO_56','FONTLIFE','7 Litros',2.02),
  F('STRETCH_17KG','*','*',0.25/17),F('STRETCH_17KG','FONTLIFE','7 Litros',0),F('STRETCH_2KG','FONTLIFE','7 Litros',0.125)];
const grupo={POLIETILENO:['POLIETILENO_48','POLIETILENO_54','POLIETILENO_56'],STRETCH:['STRETCH_17KG','STRETCH_2KG']};
const elegir=(g,marca,presentacion)=>{const ac=[];grupo[g].forEach(code=>{const r=N.consumoCatalogo(FX,{insumo:code,linea:'B7L',marca,presentacion,fecha:'2026-12-05'},{paletas:10});if(!r.error)ac.push({code,r});});
  const e=N.elegirVariante(ac);return e?e.code+'='+Math.round(e.r.valor*1000)/1000:null;};
ok(elegir('POLIETILENO','FONTLIFE','7 Litros')==='POLIETILENO_56=20.2','catálogo: Fontlife 7 L → polietileno 56 cm, 20.2 kg en 10 paletas');
ok(elegir('STRETCH','FONTLIFE','7 Litros')==='STRETCH_2KG=1.25','catálogo: Fontlife 7 L → stretch rollo de 2 kg, 1.25 rollos (2.5 kg) en 10 paletas');
ok(elegir('POLIETILENO','FONTLIFE','10 Litros')==='POLIETILENO_48=0'&&elegir('STRETCH','FONTLIFE','10 Litros')==='STRETCH_17KG=0.147','catálogo: Fontlife 10 L sigue igual (sin lámina, stretch de 17 kg)');
ok(elegir('POLIETILENO','SCALA','7 Litros')==='POLIETILENO_48=20.2'&&elegir('STRETCH','SCALA','7 Litros')==='STRETCH_17KG=0.147','catálogo: Scala 7 L sigue igual (polietileno 48 cm, stretch de 17 kg)');
ok(N.elegirVariante([{code:'A',r:{factor:F('A','*','*',1)}},{code:'B',r:{factor:F('B','*','*',2)}}])===null&&N.elegirVariante([])===null,'elegirVariante: dos variantes iguales con valor → ambiguo (null), como antes');
/* requerimientos: el stretch de 17 kg de Fontlife 7 L es «No aplica» (0) y no se pide */
ok(N.factorVigente(FX,{insumo:'STRETCH_17KG',linea:'B7L',marca:'FONTLIFE',presentacion:'7 Litros',fecha:'2026-12-05'}).factor.factor===0,'requerimientos: Fontlife 7 L no pide stretch de 17 kg (factor 0, No aplica)');

/* ---------- 114b: receta ---------- */
const sr={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,RegExp};vm.createContext(sr);sr.window=sr;sr.document={addEventListener(){}};
vm.runInContext(leer('js/admin/114b-admin-receta.js'),sr);const RC=sr.glacialAdminReceta;
ok(RC.presentaciones(FX,'B7L').join('|')==='7 Litros|10 Litros','receta: B7L muestra 7 Litros y 10 Litros cuando Fontlife 7 L tiene factor propio');
ok(RC.presentaciones([F('CARTON','*','*',16)],'B7L').length===0,'receta: sin factores por presentación, B7L sigue con su receta general');
const r7=RC.receta(FX,'B7L','7 Litros','2026-12-05').map(r=>r.insumo+'|'+r.marca).sort().join(',');
ok(/POLIETILENO_56\|FONTLIFE/.test(r7)&&/STRETCH_2KG\|FONTLIFE/.test(r7),'receta 7 L: muestra lámina 56 cm y stretch 2 kg de Fontlife');
ok(!/FONTLIFE/.test(RC.receta(FX,'B7L','10 Litros','2026-12-05').map(r=>r.marca).join()),'receta 10 L: sin filas de Fontlife 7 L');
ok(/f\.marca==='\*'/.test(funcion(leer('js/admin/114b-admin-receta.js'),'pendientes')),'receta: «insumos sin factor» no cuenta los de una sola marca');

/* ---------- 16-paletas / 32-inicio ---------- */
const p16=leer('js/produccion/16-paletas.js'),p32=leer('js/accesos/32-dashboard-perfiles.js');
ok(/esFontlife7L\(marca, presentacion\)/.test(p16)&&/return paquete\(2\);/.test(p16),'paletas: Fontlife 7 L se cuenta en paquetes de 2');
ok(/esFontlife7L\(p\.marca,p\.presentacion\)/.test(p32)&&/cpUsaPolietilenoB7L\(p\.marca,p\.presentacion\)/.test(p32),'Inicio: Fontlife 7 L va x2 y con lámina');
ok(/usaPolietilenoB7L\(cuadro\.marca, cuadro\.presentacion\)/.test(leer('js/produccion/06-registro.js')),'registro por cuadro: Fontlife 7 L con lámina');
ok(/N\.elegirVariante\(aciertos\)/.test(leer('js/asistente/71-asistente-datos.js')),'Nuevo registro e Inicio: el catálogo elige la variante más específica');

if(fallas){console.log(`\n${fallas} falla(s)`);process.exit(1);}console.log('\nTodo OK');
