/* Línea de cada maquinista en «Personal de maquinistas» (28c-maquinistas-linea.js, 09/12/2026). Nombres ficticios. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const leer=f=>fs.readFileSync(R+'/'+f,'utf8');
const sb={console,Math,Number,Array,Object,String,Date,JSON,Set,Map,Boolean};vm.createContext(sb);sb.window=sb;
let guardado=null,redibujos=0,editables=['Maquinistas'],vista=false,soloConsulta=false,rotacion=false;
let trabajadores=[{id:'w1',nombre:'Ana Soplado',linea:''},{id:'w2',nombre:'Beto Envase',linea:'PET 2'},{id:'w3',nombre:'Caro Paz',linea:'B7L'}];
vm.runInContext(`var state={user:{username:'cmeza',nombre:'Carlos Meza'}};`,sb);
sb.loadWorkers=()=>trabajadores.map(t=>Object.assign({},t));
sb.saveWorkers=l=>{guardado=l;trabajadores=l;};
sb.renderTareoPrincipal=()=>{redibujos++;};
sb.tareoAreasEditables=()=>editables;
sb.esUsuarioSoloConsulta=()=>soloConsulta;
sb.glacialVista={activo:()=>vista};
sb.puedeGestionarRotacionMaquinistas=()=>rotacion;
sb.alert=()=>{};
vm.runInContext(leer('js/personal/28c-maquinistas-linea.js'),sb);
const L=sb.glacialLineaMaq;

ok(L.LINEAS.join(',')==='PET1,PET2,B7L,C20L,B20L,HIELO','lista: PET1 · PET2 · B7L · C20L · B20L · HIELO');
ok(L.normalizar('PET 2')==='PET2'&&L.normalizar('pet-1')==='PET1'&&L.normalizar(' hielo ')==='HIELO'&&L.normalizar('')===''&&L.normalizar('Otra')==='OTRA','«PET 2» se muestra como PET2; lo desconocido queda igual');
ok(L.sinLinea(trabajadores)===1,'cuenta «sin línea»');

let c=L.celdaHTML(trabajadores[0]);
ok(/<select class="tml-select"/.test(c)&&/— Elegir línea —/.test(c)&&/value="HIELO"/.test(c)&&!/cancelar/.test(c),'sin línea: lista para elegir (sin «cancelar»)');
c=L.celdaHTML(trabajadores[1]);
ok(/tml-chip">PET2</.test(c)&&/cambiar/.test(c)&&!/<select/.test(c),'con línea: se conserva (PET2) con «cambiar»');
sb.tareoMaqLineaAbrir('w2');
c=L.celdaHTML(trabajadores[1]);
ok(/<select/.test(c)&&/value="PET2" selected/.test(c)&&/cancelar/.test(c)&&redibujos===1,'«cambiar» abre la misma lista con la línea actual marcada');
sb.tareoMaqLineaCancelar('w2');
ok(!/<select/.test(L.celdaHTML(trabajadores[1])),'«cancelar» la cierra sin guardar');
ok(guardado===null,'nada guardado aún');

const antes=Date.now();
sb.tareoMaqLineaElegir('w1','HIELO');
const w1=guardado&&guardado.find(t=>t.id==='w1');
ok(w1&&w1.linea==='HIELO'&&w1.lineaActualizadaPor==='Carlos Meza'&&w1.lineaActualizadaEn>=antes&&w1.nombre==='Ana Soplado','elegir guarda la línea en la ficha con quién y cuándo');
ok(guardado.length===3&&guardado.find(t=>t.id==='w2').linea==='PET 2','los demás trabajadores no cambian (PET 2 no se reescribe)');
guardado=null;
sb.tareoMaqLineaElegir('w3','');sb.tareoMaqLineaElegir('w3','OTRA');
ok(guardado===null,'vacío o una línea fuera de la lista no se guarda');

editables=[];
ok(!L.puedeEditar(),'sin permiso del área Maquinistas no edita');
rotacion=true;
ok(L.puedeEditar(),'quien gestiona la Rotación de maquinistas sí edita');
vista=true;
c=L.celdaHTML({id:'w9',nombre:'Dani Ruiz',linea:''});
ok(!L.puedeEditar()&&!/<select/.test(c)&&/Sin línea/.test(c),'modo visualización: solo lectura («Sin línea»)');
vista=false;soloConsulta=true;
c=L.celdaHTML({id:'w9',nombre:'Dani Ruiz',linea:'c20l'});
ok(/tml-chip">C20L</.test(c)&&!/cambiar/.test(c),'usuario de solo consulta ve la línea, sin «cambiar»');
sb.tareoMaqLineaElegir('w3','PET1');
ok(guardado===null,'y no puede guardar');
soloConsulta=false;
sb.esMantCompartido=()=>true;
ok(!L.puedeEditar(),'la cuenta compartida de Mantenimiento no edita (el servidor no le deja guardar fichas)');
sb.esMantCompartido=()=>false;
ok(/&lt;b&gt;/.test(L.celdaHTML({id:'w8',nombre:'<b>x</b>',linea:''})),'nombres escapados');

/* conexión */
const html=leer('index.html'),t13=leer('js/personal/13-tareo.js'),t11=leer('js/personal/11-trabajadores.js'),t33=leer('js/mantenimiento/33-rotacion-maquinistas.js');
ok(html.indexOf('28c-maquinistas-linea.js?v=')>html.indexOf('28b-maquinistas-mantenimiento.js?v=')&&html.indexOf('28c-maquinistas-linea.js?v=')<html.indexOf('12-init.js'),'index.html carga 28c después de 28b y antes de 12-init');
ok(/glacialLineaMaq\.celdaHTML\(trabajador\)/.test(t13)&&/glacialLineaMaq\.sinLinea\(personal\)/.test(t13),'13-tareo usa la celda y la cuenta «sin línea» en el área Maquinistas');
ok(/<option value="HIELO">HIELO<\/option>/.test(t11),'Gestionar trabajadores ofrece HIELO');
ok(/LINEAS_MAQ=\['PET1','PET2','B7L','C20L','B20L','HIELO'\]/.test(t33),'Rotación de maquinistas incluye HIELO');
console.log(fallas?fallas+' fallas':'todo correcto');process.exit(fallas?1:0);
