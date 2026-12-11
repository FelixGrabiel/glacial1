/* Merma de Etiqueta en PET1/PET2 (11/12/2026): kg → UND con la tabla de etiquetas por kg (Conversiones de etiquetas)
   según la presentación del cuadro: 2.5 L = bobina (ANTIGUA), las demás ROLL FEED. Las otras líneas e ítems no cambian. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const leer=f=>fs.readFileSync(R+'/'+f,'utf8');
const funcion=(txt,nombre)=>{const i=txt.indexOf('function '+nombre+'(');if(i<0)throw new Error('no está '+nombre);let d=0;const j=txt.indexOf('{',txt.indexOf(')',i));
  for(let k=j;k<txt.length;k++){if(txt[k]==='{')d++;else if(txt[k]==='}'&&!--d)return txt.slice(i,k+1);}};
const c01=leer('js/nucleo/01-config.js'),r06=leer('js/produccion/06-registro.js'),u05=leer('js/nucleo/05-utils.js');
const tabla=n=>{const m=c01.match(new RegExp('const '+n+'\\s*=\\s*(\\{[\\s\\S]*?\\n\\};)'));return m[1].replace(/;$/,'');};
const nuevo=()=>{
  const sb={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,RegExp};vm.createContext(sb);sb.window=sb;
  vm.runInContext('var MERMA_DIVISORES_POR_LINEA='+tabla('MERMA_DIVISORES_POR_LINEA')+';var MERMA_CONVERSION_FISICA_POR_LINEA='+tabla('MERMA_CONVERSION_FISICA_POR_LINEA')+
    ';MERMA_DIVISORES_POR_LINEA.PET2=MERMA_DIVISORES_POR_LINEA.PET1;var draft=null;\n'+
    ['mermaConfigVigente','mermaConversionFisica','mermaDivisor','mermaEtiquetaPorKg'].map(f=>funcion(c01,f)).join('\n')+'\n'+funcion(u05,'num')+'\n'+
    ['fechaMermaRegistro','calcularMermaFisica','calcularValoresMerma','obtenerValoresMermaCuadro','obtenerValoresMerma'].map(f=>funcion(r06,f)).join('\n'),sb);
  return sb;
};
const sb=nuevo();
sb.GlacialEtiquetasNucleo=require(R+'/js/asistente/95b-conversiones-etiquetas.js');
const u=(linea,pres,kg,item)=>sb.calcularValoresMerma({item:item||'Etiqueta',peso:kg,unidades:0},linea,0,'2026-12-08',pres).unidades;

ok(u('PET2','Pack_Regular_625mlx15und/ln',0.25)===875,'PET2 Scala 625 ml: 0,25 kg → 875 UND (ROLL FEED 3 500/kg)');
ok(u('PET2','Pack_Regular_625mlx15und/ln',0.16)===560,'PET2 625 ml: 0,16 kg → 560 UND');
ok(u('PET2','Pack_Regular_SC_1Lx12und/ln',0.2)===450,'PET2 1 L: 0,2 kg → 450 UND (ROLL FEED 2 250/kg)');
ok(u('PET1','Pack_Regular_2.5Lx6und',1)===570,'PET1 2.5 L: 1 kg → 570 UND (bobina/ANTIGUA 570/kg)');
ok(u('PET1','pack_regular_380mlx24und/ln',0.1)===500,'PET1 380 ml: 0,1 kg → 500 UND (ROLL FEED 5 000/kg)');
ok(u('PET1','pack_regular_1.5lx6und',0.5)===800,'PET1 1.5 L: 0,5 kg → 800 UND (ROLL FEED 1 600/kg)');
ok(u('PET2','',0.25)===391,'sin presentación: sigue el divisor de la línea (0,00064 → 391), como antes');
ok(u('PET2','Pack_Regular_625mlx15und/ln',0.25,'Tapa Plana')===187,'Tapa Plana no cambia (1,34 g)');
ok(u('B7L','Bidón 7L',1)===345,'B7L Etiqueta no cambia (2,9 g)');
/* versión guardada en Conversiones de etiquetas: rige desde su fecha */
sb.glacialEtiquetas={porRollo:(t,ml,f)=>t==='ROLL_FEED'&&ml===625&&f>='2026-12-10'?4000:sb.GlacialEtiquetasNucleo.porRollo(sb.GlacialEtiquetasNucleo.base(),t,ml,f)};
ok(u('PET2','Pack_Regular_625mlx15und/ln',0.25)===875&&sb.calcularValoresMerma({item:'Etiqueta',peso:0.25},'PET2',0,'2026-12-10','Pack_Regular_625mlx15und/ln').unidades===1000,
  'un cambio guardado en Conversiones de etiquetas vale desde su fecha (08/12: 875 · 10/12: 1 000)');
delete sb.glacialEtiquetas;
/* cuadro y formulario pasan la presentación */
sb.draft={fecha:'2026-12-08',presentacion:'Pack_Regular_SC_1Lx12und/ln'};
ok(sb.obtenerValoresMermaCuadro({item:'Etiqueta',peso:0.25},'PET2',{presentacion:'Pack_Regular_625mlx15und/ln'}).unidades===875,'cuadro: usa la presentación del cuadro');
ok(sb.obtenerValoresMerma({item:'Etiqueta',peso:0.2},'PET2').unidades===450,'formulario: usa la presentación del reporte');
/* sin la tabla de etiquetas cargada: como antes */
const sb2=nuevo();
ok(sb2.calcularValoresMerma({item:'Etiqueta',peso:0.25},'PET2',0,'2026-12-08','Pack_Regular_625mlx15und/ln').unidades===391,'sin la tabla de etiquetas cargada: divisor de la línea, como antes');
if(fallas){console.log(`\n${fallas} prueba(s) fallaron`);process.exit(1);}console.log('\nTodas las pruebas pasaron');
