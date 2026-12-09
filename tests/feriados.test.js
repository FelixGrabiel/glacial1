/* Feriados (09/12/2026): calendario (02c-feriados.js), Tareo de todas las áreas («Asistió» en feriado → «Feriado trabajado», con horas)
   y horas extras en feriado igual que un día normal, más «Horas en feriado» como dato (46). Funciones reales de 13-tareo.js + 45 con la nube simulada. Nombres ficticios. */
'use strict';
const vm=require('vm');
const {cargarCliente,crearNube,crearTareo,clonar,espera,leerDisco}=require('./tareo-harness.js');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};

/* ---------- 1. calendario ---------- */
const F=require('../js/nucleo/02c-feriados.js');
const n26=F.nacionales(2026);
ok(n26.length===16,'1. 16 feriados nacionales en 2026 ('+n26.length+')');
ok(F.de('2026-04-02').nombre==='Jueves Santo'&&F.de('2026-04-03').nombre==='Viernes Santo','1. Semana Santa 2026 calculada: jueves 02/04 y viernes 03/04');
ok(F.pascua(2027)==='2027-03-28'&&F.de('2027-03-25').nombre==='Jueves Santo'&&F.pascua(2025)==='2025-04-20','1. Pascua cambia cada año (2025: 20/04 · 2027: 28/03)');
ok(F.de('2026-12-08').nombre==='Inmaculada Concepción'&&F.de('2026-12-09').nombre==='Batalla de Ayacucho'&&F.de('2026-12-10')===null,'1. 08/12 y 09/12 son feriado; 10/12 no');
ok(['01-01','05-01','06-07','06-29','07-23','07-28','07-29','08-06','08-30','10-08','11-01','12-25'].every(md=>F.esFeriado('2026-'+md)),'1. fechas fijas nacionales');
F.usarDoc({dias:[{fecha:'2026-12-24',nombre:'Día no laborable (prueba)',tipo:'no laborable'}],quitados:['2026-07-23']});
ok(F.de('2026-12-24').origen==='admin'&&F.de('2026-07-23')===null,'1. el Administrador agrega un día y desactiva un nacional');
const l=F.lista(2026);
ok(l.length===17&&l.find(x=>x.fecha==='2026-07-23').desactivado===true,'1. la lista del año muestra el desactivado (tachado) y el agregado');
F.usarDoc(undefined);

/* ---------- 2. Tareo ---------- */
async function montar(t){
  const nube=crearNube({latencia:5,latenciaSnapshot:2});
  nube.items=[clonar(t)];
  const a=cargarCliente(nube,{usuario:'ana-sup'});
  vm.runInContext(leerDisco('js/nucleo/02c-feriados.js'),a.sb,{filename:'02c.js'});
  a.abrir(t.id);
  return {nube,a};
}
const enNube=(nube,clave,sb)=>nube.items[0].personal.find(p=>sb.tareoClavePersona(p)===clave);
(async()=>{
  for(const area of ['Producción','Maquinistas','Mantenimiento']){
    const {nube,a}=await montar(crearTareo({n:3,fecha:'2026-12-08',area,id:'t-'+area}));
    const s=a.sb;
    s.tareoAreasEditables=()=>['Producción','Maquinistas','Mantenimiento'];   // supervisor con las tres áreas
    s.tareoMarcarAsistio('T0');s.actualizarAsistenciaTareo('T1','Asistió');s.actualizarAsistenciaTareo('T2','Descanso');
    await espera(200);
    ok(enNube(nube,'T0',s).asistencia==='Feriado trabajado'&&enNube(nube,'T1',s).asistencia==='Feriado trabajado','2. '+area+' 08/12: «Asistió» (botón o lista) se guarda como «Feriado trabajado»');
    ok(enNube(nube,'T2',s).asistencia==='Descanso','2. '+area+': los demás estados no cambian');
  }
  {const {nube,a}=await montar(crearTareo({n:2,fecha:'2026-12-08'}));
   const s=a.sb;
   s.tareoMarcarAsistio('T0');s.actualizarHoraIngresoTareo('T0','07:00');s.actualizarSalidaRefrigerioTareo('T0','12:00');s.actualizarRetornoRefrigerioTareo('T0','13:00');s.actualizarHoraSalidaTareo('T0','19:00');
   await espera(300);
   const p=enNube(nube,'T0',s);
   ok(p.asistencia==='Feriado trabajado'&&p.horaIngreso==='07:00'&&p.horaSalida==='19:00','3. «Feriado trabajado» registra ingreso, refrigerio y salida (antes no dejaba)');
   ok(Math.abs(Number(p.horasTrabajadas)-11)<0.01&&Math.abs(Number(p.horasExtras)-3)<0.01,'3. 11 h trabajadas y 3 horas extras (en feriado, igual que un día normal)');
   ok(Math.abs(s.tareoSaldoHoras(p,8)-3)<0.01,'3. el saldo de horas extras se calcula también en feriado (+3 h)');
   s.tareoMarcarAsistio('T0');await espera(150);
   ok(enNube(nube,'T0',s).horaIngreso==='07:00','3. volver a marcar ASISTIÓ en feriado no reinicia las horas');
   const tareo=s._tareosCache[0];
   ok(/Inmaculada Concepción/.test(s.tareoAvisoFeriado(tareo))&&s.tareoAvisoFeriado(Object.assign({},tareo,{fecha:'2026-12-10'}))==='','3. aviso «🎌 Feriado nacional» solo en el día feriado');}
  {const {nube,a}=await montar(crearTareo({n:1,fecha:'2026-12-10'}));
   a.sb.tareoMarcarAsistio('T0');await espera(150);
   ok(enNube(nube,'T0',a.sb).asistencia==='Asistió','4. día normal (10/12): sigue «Asistió»');}

  /* ---------- 5. horas extras en feriado (46) ---------- */
  {const nube=crearNube({});const c=cargarCliente(nube,{});const sb=c.sb;
   vm.runInContext(leerDisco('js/nucleo/02c-feriados.js'),sb,{filename:'02c.js'});
   sb.GlacialIndicadores={diaOperativo:()=>'2026-12-10'};sb.tareoAreasVisibles=()=>['Producción','Mantenimiento','Maquinistas'];
   vm.runInContext(leerDisco('js/personal/46-tareo-horas-extras.js'),sb,{filename:'46.js'});
   const HE=sb.TareoHE;
   const P=(id,nombre,extra)=>Object.assign({trabajadorId:id,nombre,dni:'0000'+id,cargo:'Operario',area:'Producción',asistencia:'Asistió',horaIngreso:'07:00',salidaRefrigerio:'12:00',retornoRefrigerio:'13:00',horaSalida:'17:00',actualizadoEn:1},extra||{});
   const T=(id,fecha,personal)=>({id,area:'Producción',fecha,turno:'Día',jornadaNormal:8,horaProgramadaIngreso:'07:00',estado:'Abierto',actualizadoEn:1,personalPorDia:[],personal});
   sb._tareosCache=[T('a','2026-12-07',[P('1','Ana Prueba'),P('2','Beto Prueba')]),T('b','2026-12-08',[P('1','Ana Prueba',{asistencia:'Feriado trabajado',horaSalida:'19:00'}),P('2','Beto Prueba',{asistencia:'Feriado trabajado',horaSalida:''})])];
   HE.estado.grupo='Producción';HE.estado.periodo='mes';HE.estado.anio=2026;HE.estado.mes=12;
   const d=HE.datos();
   ok(d.favor===300&&d.contra===0,'5. horas extras de días normales (2 × 1 h) + del feriado (3 h) = 5 h ('+d.favor+' min)');
   ok(d.feriados.length===1&&d.enFeriado===660,'5. «Horas en feriado» como dato: 11 h ('+d.enFeriado+' min)');
   ok(d.pendientes.length===1&&d.pendientes[0].nombre==='Beto Prueba','5. un feriado sin salida queda pendiente, no suma');
   const dia=d.porDia.find(x=>x.fecha==='2026-12-08');
   ok(dia.feriado===660&&dia.favor===180&&dia.pendientes===1,'5. el día feriado suma sus horas extras (3 h)');
   {const ana=d.porTrab.find(x=>x.nombre==='Ana Prueba');ok(ana.feriado===660&&ana.favor===240,'5. por trabajador: Ana 4 h extras (1 h normal + 3 h feriado) y 11 h en feriado');}
   ok(d.lista.find(x=>x.fecha==='2026-12-08'&&x.nombre==='Ana Prueba').saldo===180,'5. la jornada del feriado tiene su saldo (+3 h)');}

  console.log(fallas?`\n${fallas} falla(s)`:'\nTodo bien');
  process.exit(fallas?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
