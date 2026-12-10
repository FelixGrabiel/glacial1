/* Tareo (10/12/2026, pedido de Mantenimiento): estados «Falta injustificada» y «Descanso por feriado».
   Funciones reales de 13-tareo.js con la nube simulada. Nombres ficticios. */
'use strict';
const {cargarCliente,crearNube,crearTareo,clonar,espera,leerDisco}=require('./tareo-harness.js');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};

(async()=>{
  const nube=crearNube({latencia:5,latenciaSnapshot:2});
  const t=crearTareo({n:4,fecha:'2026-12-10',area:'Mantenimiento',id:'t-m'});
  nube.items=[clonar(t)];
  const a=cargarCliente(nube,{usuario:'ana-sup'});a.abrir(t.id);const s=a.sb;
  s.tareoAreasEditables=()=>['Producción','Maquinistas','Mantenimiento'];

  const L=require('vm').runInContext('TAREO_ESTADOS_ASISTENCIA',s);
  ok(L.indexOf('Falta injustificada')===L.indexOf('Falta justificada')+1&&L.indexOf('Descanso por feriado')===L.indexOf('Descanso médico')+1,'1. las 2 opciones están en la lista, junto a sus parecidas');
  ok(s.tareoEstadoCanonico('FALTA INJUSTIFICADA')==='Falta injustificada'&&s.tareoEstadoCanonico('descanso por feriado')==='Descanso por feriado','2. se reconocen escritas en mayúsculas o sin tilde');
  ok(s.tareoGrupoAsistencia('Falta injustificada')==='faltas'&&s.tareoGrupoAsistencia('Descanso por feriado')==='descansos','3. cuentan como falta y como descanso');
  ok(!s.tareoEstadoConHoras('Falta injustificada')&&!s.tareoEstadoConHoras('Descanso por feriado'),'4. no llevan horas');
  ok(s.tareoEstadoParaFecha('Descanso por feriado','2026-12-08')==='Descanso por feriado','5. en un feriado «Descanso por feriado» se guarda tal cual (no pasa a «Feriado trabajado»)');

  s.actualizarAsistenciaTareo('T0','Falta injustificada');s.actualizarAsistenciaTareo('T1','Descanso por feriado');s.actualizarAsistenciaTareo('T2','Asistió');
  await espera(200);
  const p=c=>nube.items[0].personal.find(x=>s.tareoClavePersona(x)===c);
  ok(p('T0').asistencia==='Falta injustificada'&&p('T1').asistencia==='Descanso por feriado','6. se guardan en el tareo');
  const g=s.tareoResumenAsistencia(nube.items[0].personal);
  ok(g.faltas===1&&g.descansos===1&&g.presentes===1&&g.sinRegistrar===1&&g.faltas+g.descansos+g.presentes+g.otros+g.sinRegistrar===g.total,'7. el resumen del día suma bien: '+JSON.stringify(g));

  const src=leerDisco('js/rrhh/38-tareo-rrhh-exportacion.js');
  ok(/'Falta injustificada':'FALTA INJUST\.'/.test(src)&&/'Descanso por feriado':'DESC\. FERIADO'/.test(src)&&/FALTAS=\['Falta por justificar','Falta justificada','Falta injustificada'\]/.test(src),'8. Excel/imagen de RRHH: textos cortos y faltas');
  const t13=leerDisco('js/personal/13-tareo.js');
  ok(/'Faltas injustificadas': item\.injustificadas/.test(t13)&&/'Descansos por feriado': item\.descansosFeriado/.test(t13),'9. Resumen mensual (Excel) con sus columnas');
  console.log(fallas?'\n'+fallas+' FALLAS':'\nTodo bien');process.exit(fallas?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
