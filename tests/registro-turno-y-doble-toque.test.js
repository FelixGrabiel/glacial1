/* Registro de producción · 25/12/2026: «Finalizar» a prueba de doble toque (B7L 24/12 quedó un reporte DÍA vacío finalizado),
   aviso de turno cruzado (reporte NOCHE con producciones de Día, o al revés), aviso de reporte EN REGISTRO repetido del mismo turno
   y aviso al cambiar un reporte a un turno que ya tiene reporte. Nombres ficticios. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const s06=fs.readFileSync(R+'/js/produccion/06-registro.js','utf8').replace(/\r\n/g,'\n');
function extraer(src,n){const m=new RegExp('(?:async[ ]+)?function[ ]+'+n+'[ ]*[(]').exec(src);if(!m)throw new Error('no se encontró '+n);let i=src.indexOf('{',src.indexOf(')',m.index)),d=0,j=i;for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'){d--;if(d===0)break;}}return src.slice(m.index,j+1)+'\n';}
const J=v=>JSON.parse(JSON.stringify(v));
const FUN=['_minHHMM','turnoCruzadoReporte','nocheTempranaSinProduccion','bloqueReporte','reporteAbiertoMismoTurno','resumenMarcasReporte',
  'reporteExisteEnServidor','botonFinalizarOcupado','finalizarReporteProduccion','avisosTurnoReporteHtml'];

function entorno({records=[],minutos=600}={}){
  const sb={console,Math,Number,Array,Object,String,Date,JSON,Map,Set,RegExp,Promise,Error,setTimeout:(f)=>{f();return 0;},clearTimeout(){}};
  vm.createContext(sb);sb.window=sb;
  sb.__records=J(records);sb.__guardados=[];sb.__toasts=[];sb.__confirmar=()=>true;sb.__minutos=minutos;
  vm.runInContext(`
    var state={user:{nombre:'Ana Prueba'},currentTab:'nuevo',currentLine:'B7L'};
    var draft=null, guardandoRegistro=false, _autosaveReporteTimer=null, _autosaveReporteGuardando=false, _autosaveReportePendiente=false, _finalizandoReporte=false;
    var GlacialFecha={ahoraLima:()=>({minutos:globalThis.__minutos})};
    var document={querySelectorAll:()=>[]};
    function num(v){const n=Number(v);return Number.isFinite(n)?n:0;}
    function loadRecords(){return globalThis.__records;}
    function baseReporteDe(id){return null;}
    function reporteEstaBloqueado(r=draft){return !!r&&r.estadoRegistro==='FINALIZADO';}
    function puedeEscribirRegistro(){return true;}
    function validarReporteParaFinalizar(){const c=(draft.cuadros||[]).filter(q=>q.marca);return c.length&&c.every(q=>num(q.produccion&&q.produccion.efectiva)>0)?[]:['Producción'];}
    function mostrarToastReporte(t){globalThis.__toasts.push(t);} function renderFormTab(){} function renderMain(){} function irAFaltanteRegistro(){}
    function alert(){} function confirm(t){return globalThis.__confirmar(t);}
    function cuadrosSinLotesInsumo(){return [];} function unidadesEnUsoReporte(){return [];}
    function asegurarIdReporte(){if(!draft.id)draft.id='r_nuevo_'+Math.random().toString(36).slice(2,6);}
    async function subirEvidenciasPT(){return [];}
    async function guardarAvanceReporte(){const c=J(draft);const i=globalThis.__records.findIndex(r=>r.id===c.id);if(i>=0)globalThis.__records[i]=c;else globalThis.__records.push(c);return true;}
    function J(v){return JSON.parse(JSON.stringify(v));}
    function escaparHtml(t){return String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');}
    function copiaReporteParaFirestore(r){return J(r);}
    async function saveRecordCollaborative(r){globalThis.__guardados.push(J(r));const i=globalThis.__records.findIndex(x=>x.id===r.id);if(i>=0)globalThis.__records[i]=J(r);else globalThis.__records.push(J(r));}
    function fijarBaseReporte(){} function eliminarBorradorNuevoRegistro(){} function liberarPreviewsEvidenciasPT(){}
    function blankRecord(l){return {id:null,linea:l,fecha:'2026-12-24',turno:'DÍA',estadoRegistro:'EN_REGISTRO',cuadros:[{numero:1,marca:'BELLS',horaInicio:'07:00',horaFin:'19:00',produccion:{efectiva:0}}]};}
  `,sb);
  vm.runInContext(FUN.map(n=>extraer(s06,n)).join('\n'),sb);
  return sb;
}
const rep=x=>Object.assign({id:'r1',linea:'B7L',fecha:'2026-12-24',turno:'NOCHE',grupoTurno:'NOCHE',estadoRegistro:'EN_REGISTRO',registradoPor:'Odín Ficticio',actualizadoEn:100,
  cuadros:[{numero:1,marca:'BELLS',horaInicio:'19:00',horaFin:'07:00',produccion:{efectiva:1320}}]},x||{});
const cu=(marca,i,f,ef)=>({marca,horaInicio:i,horaFin:f,produccion:{efectiva:ef}});

(async()=>{
  /* ---------- turno cruzado ---------- */
  {
    const sb=entorno();
    const t=r=>sb.turnoCruzadoReporte(r);
    const a=t(rep({cuadros:[cu('ARO','07:00','12:00',2280),cu('MERKAT','12:10','19:00',1764)]}));
    ok(a&&a.sugerido==='DÍA'&&a.rango==='07:00–19:00','NOCHE con producciones de 07:00 a 19:00 → sugiere DÍA (rango 07:00–19:00)');
    ok(t(rep())===null,'NOCHE con producción 19:00–07:00 → sin aviso');
    ok(t(rep({cuadros:[cu('BELLS','07:00','12:00',100),cu('SCALA','19:00','02:00',100)]}))===null,'NOCHE con una producción de Día y otra de Noche → sin aviso (mixto)');
    const b=t(rep({turno:'DÍA',grupoTurno:'DIA_INTERMEDIO',cuadros:[cu('SCALA','20:00','02:00',4002)]}));
    ok(b&&b.sugerido==='NOCHE','DÍA con producción 20:00–02:00 → sugiere NOCHE');
    ok(t(rep({turno:'DÍA',grupoTurno:'DIA_INTERMEDIO',cuadros:[cu('SCALA','09:35','',2544)]}))===null,'DÍA con producción de Día sin hora fin → sin aviso');
    ok(t(rep({turno:'INTERMEDIO',cuadros:[cu('SCALA','20:00','23:00',100)]}))===null,'INTERMEDIO no se revisa');
    ok(t(rep({cuadros:[cu('','07:00','19:00',0)]}))===null,'cuadros sin marca no cuentan');
    ok(t(rep({cuadros:[cu('BELLS','07:00','21:00',100)]}))===null,'NOCHE con producción que pasa de las 19:30 → sin aviso');
  }

  /* ---------- NOCHE nueva creada entre 19:00 y 23:59 sin producción ---------- */
  {
    const nuevo=rep({id:null,cuadros:[cu('BELLS','19:00','07:00',0)]});
    ok(entorno({minutos:20*60+31}).nocheTempranaSinProduccion(nuevo)===true,'20:31 · reporte NOCHE nuevo sin producción → pregunta si es el de Día');
    ok(entorno({minutos:2*60}).nocheTempranaSinProduccion(nuevo)===false,'02:00 · no se pregunta (ya es de madrugada)');
    ok(entorno({minutos:20*60,records:[rep()]}).nocheTempranaSinProduccion(rep())===false,'reporte que ya existe en el servidor → no se pregunta');
    ok(entorno({minutos:20*60}).nocheTempranaSinProduccion(rep({id:null}))===false,'reporte nuevo que ya tiene producción → no se pregunta');
  }

  /* ---------- reporte EN REGISTRO repetido del mismo turno ---------- */
  {
    const dia=rep({id:'rd',turno:'DÍA',grupoTurno:'DIA_INTERMEDIO',registradoPor:'Yara Ficticia',cuadros:[cu('BELLS','07:15','10:50',2280),cu('SCALA','09:35','',2544)]});
    const fin=rep({id:'rn',estadoRegistro:'FINALIZADO'});
    const sb=entorno({records:[dia,fin]});
    const nuevoDia=rep({id:null,turno:'DÍA',grupoTurno:'DIA_INTERMEDIO',cuadros:[cu('BELLS','07:00','19:00',0)]});
    const o=sb.reporteAbiertoMismoTurno(nuevoDia);
    ok(o&&o.id==='rd','nuevo reporte DÍA: encuentra el DÍA EN REGISTRO que ya existe');
    ok(sb.resumenMarcasReporte(o)==='BELLS 2,280 + SCALA 2,544'||sb.resumenMarcasReporte(o).replace(/[.,\s]/g,'')==='BELLS2280+SCALA2544','resume sus marcas y unidades');
    ok(sb.reporteAbiertoMismoTurno(rep({id:null}))===null,'nuevo reporte NOCHE: el NOCHE finalizado no cuenta como abierto');
    ok(sb.reporteAbiertoMismoTurno(rep({id:null,turno:'INTERMEDIO',grupoTurno:'DIA_INTERMEDIO'})).id==='rd','INTERMEDIO cuenta en el bloque de Día');
    sb.draft=nuevoDia;
    vm.runInContext('draft=globalThis.draft',sb);
    const html=sb.avisosTurnoReporteHtml();
    ok(/Ya existe/.test(html)&&/Abrir ese reporte/.test(html)&&/Yara Ficticia/.test(html),'el aviso muestra quién lo tiene y el botón «Abrir ese reporte»');
  }

  /* ---------- Finalizar: doble toque ---------- */
  {
    const noche=rep({id:'rn'});
    const sb=entorno({records:[noche]});
    vm.runInContext(`draft=J(globalThis.__records[0]);`,sb);
    // Segundo toque mientras la confirmación del primero está abierta: se ignora.
    let segundo=null;
    sb.__confirmar=()=>{ segundo=sb.finalizarReporteProduccion(); return true; };
    await sb.finalizarReporteProduccion();
    await segundo;
    const finales=sb.__guardados.filter(r=>r.estadoRegistro==='FINALIZADO');
    ok(finales.length===1&&finales[0].id==='rn','doble toque: solo se finaliza el reporte confirmado (uno)');
    ok(!sb.__records.some(r=>r.id!=='rn'),'no queda ningún reporte nuevo vacío guardado');
    ok(vm.runInContext('_finalizandoReporte',sb)===false,'al terminar se puede volver a finalizar (sin bloqueo pegado)');
  }
  {
    // El reporte en pantalla cambió mientras la confirmación estaba abierta: no se finaliza nada.
    const sb=entorno({records:[rep({id:'rn'})]});
    vm.runInContext(`draft=J(globalThis.__records[0]);`,sb);
    sb.__confirmar=()=>{ vm.runInContext(`draft=blankRecord('B7L');`,sb); return true; };
    await sb.finalizarReporteProduccion();
    ok(sb.__guardados.length===0,'si el reporte en pantalla cambió antes de aceptar, no se finaliza ninguno');
    ok(vm.runInContext('_finalizandoReporte',sb)===false,'y se libera el botón');
  }
  {
    // Cancelar libera el botón; un reporte vacío nunca se finaliza.
    const sb=entorno({records:[rep({id:'rn'})]});
    vm.runInContext(`draft=J(globalThis.__records[0]);`,sb);
    sb.__confirmar=()=>false;
    await sb.finalizarReporteProduccion();
    ok(sb.__guardados.length===0&&vm.runInContext('_finalizandoReporte',sb)===false,'cancelar: no guarda y libera el botón');
    vm.runInContext(`draft=blankRecord('B7L');`,sb);
    sb.__confirmar=()=>true;
    await sb.finalizarReporteProduccion();
    ok(sb.__guardados.length===0,'un reporte sin producción no se finaliza');
  }
  {
    // La confirmación avisa del turno cruzado.
    const sb=entorno({records:[rep({id:'rn',cuadros:[cu('BELLS','07:00','19:00',720)]})]});
    vm.runInContext(`draft=J(globalThis.__records[0]);`,sb);
    let texto='';sb.__confirmar=t=>{texto=t;return false;};
    await sb.finalizarReporteProduccion();
    ok(/dice turno NOCHE/.test(texto)&&/07:00–19:00/.test(texto)&&/Cambiar a turno DÍA/.test(texto),'al finalizar un NOCHE con horario de Día, la confirmación lo advierte');
  }

  /* ---------- el código conecta las piezas ---------- */
  ok(/\$\{avisosTurnoReporteHtml\(\)\}/.test(s06),'los avisos se muestran en el panel «Estado del reporte»');
  ok(/Ya existe un reporte \$\{yaHay\.estadoRegistro/.test(s06),'cambiar el turno a uno que ya tiene reporte pide confirmación');
  ok(/_finalizandoReporte=false;\s*botonFinalizarOcupado\(false\);\s*\}\s*\}/.test(s06),'el finally libera el «Finalizar»');

  console.log(fallas?`\n${fallas} FALLA(S)`:'\nTodo OK');
  process.exit(fallas?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
