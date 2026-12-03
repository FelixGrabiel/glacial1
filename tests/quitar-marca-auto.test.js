/* «Quitar esta producción» con una marca que llenó el sistema (03/12/2026; caso real con datos ficticios: Fontlife iniciada por error
   en Programación en el turno NOCHE de PET1; el autollenado la ponía en el reporte de la noche, no se podía quitar y volvía sola).
   · 35c: una marca quitada (draft.marcasQuitadas) no se vuelve a agregar sola; las demás iniciadas sí.
   · 35c: tieneDatosManuales distingue lo automático (paradas de Avance, Paletas) de lo escrito a mano.
   · 06: quitarMarcaRegistro acepta la marca con datos automáticos, la recuerda y rechaza la que tiene datos escritos a mano. */
'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const leer=f=>fs.readFileSync(R+'/'+f,'utf8');
function extraer(src,n){const m=new RegExp('function[ ]+'+n+'[ ]*[(]').exec(src);let i=src.indexOf('{',m.index),d=0,j=i;for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'&&!--d)break;}return src.slice(m.index,j+1);}
const sb={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,isFinite,Boolean};vm.createContext(sb);sb.window=sb;
sb.glacialConfigIndicadores=()=>({});sb.normalizarCuadros=d=>d.cuadros;
vm.runInContext(leer('js/produccion/35c-autollenado-completo.js'),sb);
const A=sb.glacialAutollenadoCompleto;
const vacio=n=>({numero:n,marca:'',presentacion:'',produccion:{},paradasProgramadas:[],paradasNoProgramadas:[],mermas:[],insumos:{}});
const prods=[{marca:'Aro',presentacion:'2.5L',iniciado:true},{marca:'Fontlife',presentacion:'2.5L',iniciado:true}];
const d={cuadros:[{marca:'Aro',presentacion:'2.5L',produccion:{}},vacio(2),vacio(3),vacio(4)],marcasQuitadas:[{marca:'Fontlife',presentacion:'2.5L'}]};
ok(A.marcasPorAgregar(d,prods).length===0,'35c: Fontlife quitada por el supervisor no se vuelve a agregar sola');
delete d.marcasQuitadas;
ok(A.marcasPorAgregar(d,prods).map(x=>x.producto.marca).join()==='Fontlife','35c: sin quitarla, la marca iniciada se agrega como antes');
const auto={marca:'Fontlife',presentacion:'2.5L',autoMarca:true,horaInicio:'02:00',autoHoras:{inicio:'02:00'},produccion:{programada:9440,efectiva:0},
  paradasProgramadas:[{auto:true,origenId:'av1',tiempoMin:60,descripcion:'Refrigerio'}],paradasNoProgramadas:[{tiempoMin:0,descripcion:''}],mermas:[],insumos:{}};
ok(!A.tieneDatosManuales(auto),'35c: horas, programado y paradas de Avance/Cierre son datos automáticos');
ok(A.tieneDatosManuales(Object.assign({},auto,{paradasNoProgramadas:[{tiempoMin:15,descripcion:'Atasco'}]})),'35c: una parada escrita a mano sí cuenta como dato');

// 06 · quitarMarcaRegistro
const s06=leer('js/produccion/06-registro.js');
const s2={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,isFinite,Boolean};vm.createContext(s2);s2.window=s2;
s2.glacialAutollenadoCompleto=A;
vm.runInContext(`var draft=null,_vistaCuadros={},state={user:{nombre:'Sup Prueba'}},toasts=[],preguntas=[],guardados=0;
  var num=v=>{const n=Number(v);return isFinite(n)?n:0;};
  function normalizarCuadros(d){return d.cuadros;}
  function cuadrosVisiblesRegistro(){return draft.cuadros.filter(q=>q&&q.marca).length;}
  function blankCuadro(l,n){return {numero:n,marca:'',presentacion:'',produccion:{},paradasProgramadas:[],paradasNoProgramadas:[],mermas:[],insumos:{}};}
  function mostrarToastReporte(t){toasts.push(t);} function confirm(t){preguntas.push(t);return true;}
  function programarGuardadoAutomaticoReporte(){guardados++;} function renderFormTab(){}
  `+extraer(s06,'quitarMarcaRegistro')+`;this.run=(d,i)=>{draft=d;quitarMarcaRegistro(i);return draft;};this.info=()=>({toasts,preguntas,guardados});`,s2);
let r=s2.run({linea:'PET1',turno:'NOCHE',cuadros:[{marca:'Aro',presentacion:'2.5L',produccion:{efectiva:1500}},JSON.parse(JSON.stringify(auto)),vacio(3),vacio(4)]},1);
ok(r.cuadros[1].marca===''&&r.marcasQuitadas.length===1&&r.marcasQuitadas[0].marca==='Fontlife'&&r.marcasQuitadas[0].quitadaPor==='Sup Prueba'&&s2.info().guardados===1,'06: Fontlife con datos automáticos se quita, queda recordada y se guarda');
ok(/No se volverá a agregar sola/.test(s2.info().preguntas[0]),'06: pide confirmación y avisa que no vuelve sola');
const manual=JSON.parse(JSON.stringify(auto));manual.produccion.sopladas=900;
r=s2.run({linea:'PET1',turno:'NOCHE',cuadros:[{marca:'Aro',presentacion:'2.5L',produccion:{}},manual,vacio(3),vacio(4)]},1);
ok(r.cuadros[1].marca==='Fontlife'&&/escritos a mano/.test(s2.info().toasts.pop()),'06: con datos escritos a mano (sopladas) no se quita y lo explica');
console.log(fallas?fallas+' fallas':'todo correcto');process.exit(fallas?1:0);
