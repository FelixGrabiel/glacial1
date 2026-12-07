/* =============================================================
   ROTACIÓN SEMANAL DE SUPERVISORES — GLACIAL
   Usa sync/rotaciones existente. Los registros de este módulo se
   distinguen con tipo:'SUPERVISORES' para no romper el Tareo.
   ============================================================= */

const ROT_SUP_TIPO='SUPERVISORES';
const ROT_SUP_ESTADOS=['BORRADOR','PUBLICADA','CERRADA'];
const ROT_SUP_TURNOS=['DÍA','INTERMEDIO','NOCHE','DESCANSO','VACACIONES','LICENCIA','OTRO'];

const ROT_SUP_HORARIOS_BASE={
  'DÍA':{inicio:'07:00',fin:'15:00'},
  'INTERMEDIO':{inicio:'14:00',fin:'22:00'},
  'NOCHE':{inicio:'22:00',fin:'07:00'}
};

/* Turnos de 12 h (cuando un supervisor descansa y otros dos cubren): siguen siendo DÍA y NOCHE (tareo e indicadores no cambian),
   solo cambian las horas de la celda. La ventana de trabajo (17b) usa esas horas: 12 h Día abre 06:45 y cierra 19:00;
   12 h Noche abre 18:45 y cierra 07:30 (tolerancia de Noche). */
const ROT_SUP_ATAJOS={
  'DÍA':[{etq:'12 h día (07:00–19:00)',inicio:'07:00',fin:'19:00'}],
  'NOCHE':[{etq:'12 h noche (19:00–07:00)',inicio:'19:00',fin:'07:00'}]
};

/* Botones «PINTAR» y botones rápidos del editor: un toque asigna turno y horario juntos (mismo guardado y auditoría de siempre). */
const ROT_SUP_RAPIDOS=[
  {etq:'Día 07–19',valor:'DÍA',inicio:'07:00',fin:'19:00'},
  {etq:'Día 07–15',valor:'DÍA',inicio:'07:00',fin:'15:00'},
  {etq:'Intermedio 14–22',valor:'INTERMEDIO',inicio:'14:00',fin:'22:00'},
  {etq:'Noche 19–07',valor:'NOCHE',inicio:'19:00',fin:'07:00'},
  {etq:'Noche 22–07',valor:'NOCHE',inicio:'22:00',fin:'07:00'},
  {etq:'Descanso',valor:'DESCANSO',inicio:'',fin:''},
  {etq:'Vacaciones',valor:'VACACIONES',inicio:'',fin:''},
  {etq:'Licencia',valor:'LICENCIA',inicio:'',fin:''}
];
const ROT_SUP_CON_HORAS=['DÍA','INTERMEDIO','NOCHE'];

let rotSupSemanaVista=null;
let rotSupSecciones={tiempo:false,excepciones:false,historial:false};   // secciones plegables abiertas (se conservan al redibujar)
let rotSupFiltroHistorial='';

/* Modo visualización general: la cuenta consulta la rotación pero no la modifica (aunque tenga el permiso guardado). */
function rotSupSoloVista(){
  return !!(window.glacialVista && window.glacialVista.activo());
}
function rotSupPuedeGestionar(){
  return !!state.user && !rotSupSoloVista() && tienePermiso('gestionar_rotacion_supervisores');
}
function rotSupPuedeVer(){
  return rotSupPuedeGestionar() || (rotSupSoloVista() && window.glacialVista.puedeModulo('rotacion_supervisores'));
}

function rotSupFechaISO(d){
  return [
    d.getFullYear(),
    String(d.getMonth()+1).padStart(2,'0'),
    String(d.getDate()).padStart(2,'0')
  ].join('-');
}

function rotSupParseFecha(v){
  const [y,m,d]=String(v||'').split('-').map(Number);
  return y&&m&&d ? new Date(y,m-1,d) : null;
}

function rotSupLunes(fecha=new Date()){
  const d=new Date(fecha.getFullYear(),fecha.getMonth(),fecha.getDate());
  const dia=d.getDay()||7;
  d.setDate(d.getDate()-dia+1);
  return d;
}

function rotSupDomingo(lunes){
  const d=new Date(lunes); d.setDate(d.getDate()+6); return d;
}

function rotSupSemanaISO(fecha=new Date()){
  const d=new Date(Date.UTC(fecha.getFullYear(),fecha.getMonth(),fecha.getDate()));
  const day=d.getUTCDay()||7;
  d.setUTCDate(d.getUTCDate()+4-day);
  const yearStart=new Date(Date.UTC(d.getUTCFullYear(),0,1));
  return Math.ceil((((d-yearStart)/86400000)+1)/7);
}

function rotSupIdSemana(desde){
  return 'ROT-SUP-'+String(desde||'');
}

function rotSupItems(){
  return (loadRotaciones()||[]).filter(r=>r && r.tipo===ROT_SUP_TIPO);
}

function rotSupGuardarColeccion(rotacion){
  if(!rotSupPuedeGestionar()){
    alert('No tienes permiso para modificar la rotación de supervisores.');
    return false;
  }
  const todos=[...(loadRotaciones()||[])];
  const idx=todos.findIndex(r=>r && r.tipo===ROT_SUP_TIPO && r.id===rotacion.id);
  if(idx>=0) todos[idx]=rotacion; else todos.push(rotacion);
  saveRotaciones(todos);
  return true;
}

function rotSupSupervisores(){
  return (loadUsers()||[])
    .filter(u=>u && u.rol==='Supervisor' && u.activo!==false)
    .sort((a,b)=>String(a.nombre||a.username).localeCompare(String(b.nombre||b.username),'es'));
}

function rotSupDias(desde){
  const base=rotSupParseFecha(desde);
  if(!base)return [];
  return Array.from({length:7},(_,i)=>{
    const d=new Date(base); d.setDate(d.getDate()+i); return rotSupFechaISO(d);
  });
}

function rotSupNombreDia(fecha){
  const d=rotSupParseFecha(fecha);
  return d ? d.toLocaleDateString('es-PE',{weekday:'short',day:'2-digit',month:'2-digit'}) : fecha;
}

function rotSupNueva(desde){
  const lunes=rotSupLunes(rotSupParseFecha(desde)||new Date());
  const d=rotSupFechaISO(lunes), h=rotSupFechaISO(rotSupDomingo(lunes));
  const dias=rotSupDias(d);
  const detalles=rotSupSupervisores().map(u=>({
    username:u.username,
    nombre:u.nombre||u.username,
    linea:u.linea||'',
    dias:Object.fromEntries(dias.map(f=>[f,{estado:'DESCANSO',turno:'DESCANSO',inicio:'',fin:''}]))
  }));
  return {
    id:rotSupIdSemana(d),
    tipo:ROT_SUP_TIPO,
    semana:rotSupSemanaISO(lunes),
    desde:d,
    hasta:h,
    estado:'BORRADOR',
    detalles,
    excepciones:[],
    auditoria:[rotSupAuditoria('CREÓ ROTACIÓN')],
    creadoEn:Date.now(),
    creadoPor:state.user?.username||''
  };
}

function rotSupAuditoria(accion,extra={}){
  return {
    fechaHora:Date.now(),
    usuario:state.user?.username||'',
    nombre:state.user?.nombre||state.user?.username||'',
    accion,
    ...extra
  };
}

function rotSupBuscarSemanaPorFecha(fecha,soloPublicada=false){
  return rotSupItems()
    .filter(r=>fecha>=r.desde && fecha<=r.hasta && (!soloPublicada || r.estado==='PUBLICADA'))
    .sort((a,b)=>num(b.publicadaEn||b.actualizadoEn||0)-num(a.publicadaEn||a.actualizadoEn||0))[0] || null;
}

function rotSupDetalleUsuario(rotacion,username){
  return rotacion?.detalles?.find(d=>String(d.username).toLowerCase()===String(username).toLowerCase()) || null;
}

function rotSupAsignacionFecha(rotacion,username,fecha){
  const ex=(rotacion?.excepciones||[])
    .filter(e=>e.fecha===fecha && (e.supervisorReemplazo===username || e.supervisorOriginal===username))
    .sort((a,b)=>num(b.creadoEn)-num(a.creadoEn))[0];

  if(ex){
    if(ex.supervisorReemplazo===username){
      return {
        estado:'REEMPLAZO',
        turno:ex.turno,
        inicio:ex.inicio||ROT_SUP_HORARIOS_BASE[ex.turno]?.inicio||'',
        fin:ex.fin||ROT_SUP_HORARIOS_BASE[ex.turno]?.fin||'',
        excepcion:ex
      };
    }
    if(ex.supervisorOriginal===username){
      return {estado:'REEMPLAZADO',turno:'DESCANSO',inicio:'',fin:'',excepcion:ex};
    }
  }

  return rotSupDetalleUsuario(rotacion,username)?.dias?.[fecha] || null;
}

function resolverContextoRotacionSupervisor(usuario=state.user,ahora=null){
  if(!usuario || String(usuario.rol||'')!=='Supervisor')return null;
  if(typeof _rotacionesReady!=='undefined' && !_rotacionesReady)return null;

  // FECHA-OPERATIVA: hora de Lima (reloj del servidor) y NOCHE de madrugada = día en que EMPEZÓ el turno.
  const GF=window.GlacialFecha;
  const ms=ahora instanceof Date ? ahora.getTime() : (GF ? GF.ahoraMs() : Date.now());
  const minutosAhora=GF ? GF.ahoraLima(ms).minutos : (new Date(ms).getHours()*60+new Date(ms).getMinutes());
  const fechaHoy=GF ? GF.fechaISOLocal(ms) : rotSupFechaISO(new Date(ms));
  const fechaAyer=GF ? GF.sumarDias(fechaHoy,-1) : rotSupFechaISO(new Date(ms-86400000));

  let fecha=fechaHoy;
  let rot=rotSupBuscarSemanaPorFecha(fecha,true);
  let asig=rot ? rotSupAsignacionFecha(rot,usuario.username,fecha) : null;

  // Madrugada: si ayer tenía NOCHE y aún no termina (fin, 07:00 por defecto), el contexto es el de ayer,
  // aunque hoy también tenga asignación (noches consecutivas). Antes solo se revisaba si hoy no tenía turno.
  const rAnt=rotSupBuscarSemanaPorFecha(fechaAyer,true);
  const aAnt=rAnt ? rotSupAsignacionFecha(rAnt,usuario.username,fechaAyer) : null;
  if(aAnt?.turno==='NOCHE'){
    const fin=minutosHoraTurno(aAnt.fin);
    const limite=(fin!==null && fin<720) ? fin : 420;
    if(minutosAhora<limite){
      fecha=fechaAyer; rot=rAnt; asig=aAnt;
    }
  }

  if(!rot || !asig)return null;
  if(!['DÍA','INTERMEDIO','NOCHE'].includes(asig.turno)){
    return {
      turno:'',
      horarioInicio:asig.inicio||'',
      horarioFin:asig.fin||'',
      fechaOperativa:fecha,
      estado:asig.estado||asig.turno||'NO_OPERATIVO',
      automatico:true,
      origen:'ROTACION_SEMANAL',
      rotacionId:rot.id
    };
  }

  const ini=minutosHoraTurno(asig.inicio);
  const fin=minutosHoraTurno(asig.fin);
  const actual=minutosAhora;
  const activo=ini===null||fin===null ? true : (fin>ini ? actual>=ini&&actual<fin : actual>=ini||actual<fin);

  return {
    turno:asig.turno,
    horarioInicio:asig.inicio||'',
    horarioFin:asig.fin||'',
    fechaOperativa:fecha,
    estado:activo?'ACTIVO':'FUERA_DE_HORARIO',
    automatico:true,
    origen:asig.excepcion?'EXCEPCION':'ROTACION_SEMANAL',
    rotacionId:rot.id
  };
}

function aplicarContextoRotacionSupervisor(mostrarAviso=true){
  if(!state.user || state.user.rol!=='Supervisor')return;
  const ctx=resolverContextoRotacionSupervisor(state.user);
  if(ctx){
    state.user={...state.user,contextoRotacion:ctx,turnoOperativo:ctx.turno,
      horarioOperativoInicio:ctx.horarioInicio,horarioOperativoFin:ctx.horarioFin,
      fechaOperativa:ctx.fechaOperativa};
    sessionStorage.setItem(DB_SESSION,JSON.stringify(state.user));
    return;
  }
  delete state.user.contextoRotacion;
  delete state.user.turnoOperativo;
  if(mostrarAviso && typeof _rotacionesReady!=='undefined' && _rotacionesReady){
    alert('No existe una rotación publicada para esta semana. Comuníquese con Jefatura de Producción.');
  }
}

function rotSupSeleccionarSemana(desde){
  if(!rotSupResolverPendientes())return;
  if(window.glacialRotGrid)window.glacialRotGrid.limpiar('rot-sup');
  const lunes=rotSupFechaISO(rotSupLunes(rotSupParseFecha(desde)||new Date()));
  rotSupSemanaVista=lunes;
  renderRotacionSupervisores();
}

function rotSupObtenerVista(){
  const lunes=rotSupSemanaVista || rotSupFechaISO(rotSupLunes(new Date()));
  rotSupSemanaVista=lunes;
  return rotSupItems().find(r=>r.desde===lunes) || rotSupNueva(lunes);
}

function rotSupActualizar(username,fecha,campo,valor){
  if(!rotSupPuedeGestionar())return;
  const r=rotSupObtenerVista();
  if(r.estado==='CERRADA'){alert('La rotación está CERRADA.');return;}
  const d=rotSupDetalleUsuario(r,username);
  if(!d)return;
  d.dias=d.dias||{};
  d.dias[fecha]=d.dias[fecha]||{estado:'DESCANSO',turno:'DESCANSO',inicio:'',fin:''};
  const a=d.dias[fecha];

  if(campo==='turno'){
    a.turno=valor; a.estado=valor;
    const h=ROT_SUP_HORARIOS_BASE[valor];
    a.inicio=h?.inicio||''; a.fin=h?.fin||'';
  }else{
    a[campo]=valor;
  }
  r.actualizadoEn=Date.now();
  r.auditoria=[...(r.auditoria||[]),rotSupAuditoria('MODIFICÓ ASIGNACIÓN',{username,fecha,campo,valor})];
  rotSupGuardarColeccion(r);
}

/* Aplica la asignación de UNA celda (turno, inicio y fin a la vez) con los mismos permisos, validaciones, guardado y auditoría de
   rotSupActualizar. Lo llama el cuadro tipo Excel (31a-rotacion-grid.js). Devuelve {ok:true} o {ok:false,error}. */
function rotSupAplicarCelda(username,fecha,asig){
  if(!rotSupPuedeGestionar())return {ok:false,error:'No tienes permiso para modificar la rotación de supervisores.'};
  const r=rotSupObtenerVista();
  if(r.estado==='CERRADA')return {ok:false,error:'La rotación está CERRADA: reábrela para editar.'};
  if(!ROT_SUP_TURNOS.includes(asig&&asig.turno))return {ok:false,error:'Turno no válido.'};
  const conHoras=['DÍA','INTERMEDIO','NOCHE'].includes(asig.turno);
  if(conHoras&&(!asig.inicio||!asig.fin))return {ok:false,error:'Indica la hora de inicio y de fin.'};
  r.detalles=r.detalles||[];
  let d=rotSupDetalleUsuario(r,username);
  if(!d){
    // El supervisor figura en el listado pero la semana aún no lo tenía: se agrega con el mismo formato de rotSupNueva.
    const u=rotSupSupervisores().find(x=>String(x.username).toLowerCase()===String(username).toLowerCase());
    if(!u)return {ok:false,error:'No se encontró al supervisor.'};
    d={username:u.username,nombre:u.nombre||u.username,linea:u.linea||'',dias:{}};
    r.detalles.push(d);
  }
  d.dias=d.dias||{};
  d.dias[fecha]={estado:asig.turno,turno:asig.turno,inicio:conHoras?asig.inicio:'',fin:conHoras?asig.fin:''};
  r.actualizadoEn=Date.now();
  r.auditoria=[...(r.auditoria||[]),rotSupAuditoria('MODIFICÓ ASIGNACIÓN',{username,fecha,turno:asig.turno,inicio:d.dias[fecha].inicio,fin:d.dias[fecha].fin})];
  return rotSupGuardarColeccion(r)?{ok:true}:{ok:false,error:'No se pudo guardar la asignación.'};
}

/* Cambios del editor del cuadro aún sin aplicar: se aplican o se descartan antes de seguir (nunca se pierden en silencio). */
function rotSupResolverPendientes(){
  return !window.glacialRotGrid || window.glacialRotGrid.resolverPendientes('rot-sup');
}

function rotSupGuardarBorrador(){
  if(!rotSupResolverPendientes())return;
  const r=rotSupObtenerVista();
  if(r.estado==='CERRADA')return;

  // Si ya está publicada, guardar cambios NO la devuelve a BORRADOR.
  const estabaPublicada=r.estado==='PUBLICADA';
  if(!estabaPublicada)r.estado='BORRADOR';

  r.actualizadoEn=Date.now();
  r.actualizadoPor=state.user?.username||'';
  r.auditoria=[
    ...(r.auditoria||[]),
    rotSupAuditoria(estabaPublicada ? 'ACTUALIZÓ ROTACIÓN PUBLICADA' : 'GUARDÓ BORRADOR')
  ];
  rotSupGuardarColeccion(r);
  renderRotacionSupervisores();
}

function rotSupValidarPublicacion(r){
  const errores=[];
  if(!r.desde||!r.hasta)errores.push('Fechas incompletas.');
  const vistos=new Set();
  (r.detalles||[]).forEach(d=>{
    if(vistos.has(d.username))errores.push('Supervisor duplicado: '+d.nombre);
    vistos.add(d.username);
    rotSupDias(r.desde).forEach(f=>{
      const a=d.dias?.[f];
      if(!a||!a.turno)errores.push(`${d.nombre}: falta asignación ${f}.`);
      if(['DÍA','INTERMEDIO','NOCHE'].includes(a?.turno) && (!a.inicio||!a.fin)){
        errores.push(`${d.nombre}: falta horario ${f}.`);
      }
    });
  });
  return [...new Set(errores)];
}

function rotSupPublicar(){
  if(!rotSupPuedeGestionar())return;
  if(!rotSupResolverPendientes())return;
  const r=rotSupObtenerVista();
  const errores=rotSupValidarPublicacion(r);
  if(errores.length){alert('No se puede publicar:\n\n'+errores.slice(0,12).join('\n'));return;}
  // Cobertura: solo aviso. Se puede publicar igual, pero hay que confirmarlo.
  const cob=rotSupCobertura(r,rotSupDias(r.desde),rotSupSupervisores());
  if(cob.faltas.length&&!confirm(`Falta cubrir ${cob.faltas.length} turno${cob.faltas.length===1?'':'s'}:\n\n${cob.faltas.slice(0,14).join('\n')}\n\n¿Publicar de todos modos?`))return;
  const yaPublicada=r.estado==='PUBLICADA';
  const pregunta=yaPublicada
    ? `¿Deseas actualizar la rotación publicada de la semana ${r.semana}?`
    : `¿Deseas publicar la rotación de la semana ${r.semana}?`;
  if(!confirm(pregunta))return;

  const todos=[...(loadRotaciones()||[])];
  todos.forEach(x=>{
    if(x?.tipo===ROT_SUP_TIPO && x.id!==r.id && x.estado==='PUBLICADA' &&
       !(x.hasta<r.desde || x.desde>r.hasta)){
      x.estado='CERRADA';
      x.cerradaEn=Date.now();
    }
  });
  const ahora=Date.now();
  r.estado='PUBLICADA';

  if(!yaPublicada || !r.publicadaEn){
    r.publicadaEn=ahora;
    r.publicadaPor=state.user?.username||'';
  }

  r.actualizadoEn=ahora;
  r.actualizadoPor=state.user?.username||'';
  if(yaPublicada)r.ultimaActualizacionPublicadaEn=ahora;

  r.auditoria=[
    ...(r.auditoria||[]),
    rotSupAuditoria(yaPublicada ? 'ACTUALIZÓ ROTACIÓN PUBLICADA' : 'PUBLICÓ ROTACIÓN')
  ];
  const idx=todos.findIndex(x=>x?.tipo===ROT_SUP_TIPO&&x.id===r.id);
  if(idx>=0)todos[idx]=r;else todos.push(r);
  saveRotaciones(todos);
  renderRotacionSupervisores();
}

function rotSupCerrar(){
  if(!rotSupPuedeGestionar())return;
  const r=rotSupObtenerVista();
  if(!confirm(`¿Cerrar la rotación de la semana ${r.semana}?`))return;
  r.estado='CERRADA'; r.cerradaEn=Date.now();
  r.auditoria=[...(r.auditoria||[]),rotSupAuditoria('CERRÓ ROTACIÓN')];
  rotSupGuardarColeccion(r);
  renderRotacionSupervisores();
}

function rotSupReabrir(){
  if(!rotSupPuedeGestionar())return;

  const r=rotSupObtenerVista();
  if(r.estado!=='CERRADA')return;

  const ok=confirm(
    `¿Reabrir la rotación de la semana ${r.semana}?\n\n` +
    'La rotación volverá a PUBLICADA y podrás modificar turnos y horarios.'
  );
  if(!ok)return;

  const ahora=Date.now();

  r.estado='PUBLICADA';
  r.reabiertaEn=ahora;
  r.reabiertaPor=state.user?.username||'';
  r.actualizadoEn=ahora;
  r.actualizadoPor=state.user?.username||'';

  r.auditoria=[
    ...(r.auditoria||[]),
    rotSupAuditoria('REABRIÓ ROTACIÓN CERRADA',{
      estadoAnterior:'CERRADA',
      estadoNuevo:'PUBLICADA'
    })
  ];

  rotSupGuardarColeccion(r);
  renderRotacionSupervisores();
}

function rotSupCopiarAnterior(){
  if(!rotSupPuedeGestionar())return;
  if(!rotSupResolverPendientes())return;
  const actual=rotSupObtenerVista();
  const anteriores=rotSupItems().filter(r=>r.desde<actual.desde).sort((a,b)=>b.desde.localeCompare(a.desde));
  const ant=anteriores[0];
  if(!ant){alert('No existe una semana anterior para copiar.');return;}
  const diasN=rotSupDias(actual.desde), diasA=rotSupDias(ant.desde);
  actual.detalles=rotSupSupervisores().map(u=>{
    const prev=rotSupDetalleUsuario(ant,u.username);
    const dias={};
    diasN.forEach((f,i)=>{
      const a=prev?.dias?.[diasA[i]]||{estado:'DESCANSO',turno:'DESCANSO',inicio:'',fin:''};
      dias[f]={...a};
    });
    return {username:u.username,nombre:u.nombre||u.username,linea:u.linea||'',dias};
  });
  actual.auditoria=[...(actual.auditoria||[]),rotSupAuditoria('COPIÓ SEMANA ANTERIOR',{origen:ant.id})];
  rotSupGuardarColeccion(actual);
  renderRotacionSupervisores();
}

function rotSupAgregarExcepcion(){
  if(!rotSupPuedeGestionar())return;
  const r=rotSupObtenerVista();
  if(r.estado!=='PUBLICADA'){alert('Publica la rotación antes de registrar una cobertura excepcional.');return;}
  const fecha=document.getElementById('rot-sup-ex-fecha')?.value;
  const original=document.getElementById('rot-sup-ex-original')?.value;
  const reemplazo=document.getElementById('rot-sup-ex-reemplazo')?.value;
  const turno=document.getElementById('rot-sup-ex-turno')?.value;
  const motivo=document.getElementById('rot-sup-ex-motivo')?.value.trim();
  if(!fecha||!original||!reemplazo||original===reemplazo||!turno||!motivo){
    alert('Completa fecha, supervisor original, reemplazo, turno y motivo.');return;
  }
  const h=ROT_SUP_HORARIOS_BASE[turno]||{};
  r.excepciones=[...(r.excepciones||[]),{
    id:'EX-'+Date.now(),fecha,supervisorOriginal:original,supervisorReemplazo:reemplazo,
    turno,inicio:h.inicio||'',fin:h.fin||'',motivo,creadoEn:Date.now(),creadoPor:state.user?.username||''
  }];
  r.auditoria=[...(r.auditoria||[]),rotSupAuditoria('CAMBIO EXCEPCIONAL',{fecha,original,reemplazo,turno,motivo})];
  rotSupGuardarColeccion(r);
  renderRotacionSupervisores();
}

/* ---------- Cálculos puros (probados en tests/rotacion-supervisores-cobertura.test.js) ---------- */
function rotSupHorasTurno(a){
  if(!a||!ROT_SUP_CON_HORAS.includes(a.turno))return 0;
  const m=t=>{const x=/^(\d{1,2}):(\d{2})$/.exec(String(t||''));return x?Number(x[1])*60+Number(x[2]):null;};
  const i=m(a.inicio),f=m(a.fin);if(i===null||f===null)return 0;
  return ((f<=i?f+1440:f)-i)/60;
}
/* Horas y días trabajados de un supervisor en la semana. */
function rotSupTotales(r,username,dias){
  const d=rotSupDetalleUsuario(r,username)||{dias:{}};
  let horas=0,trabajados=0;
  dias.forEach(f=>{const a=d.dias?.[f];const h=rotSupHorasTurno(a);if(h>0){horas+=h;trabajados++;}});
  return {horas:Math.round(horas*10)/10,dias:trabajados};
}
/* Cobertura por día: cada día necesita al menos un supervisor de DÍA y uno de NOCHE (el INTERMEDIO es opcional). */
function rotSupCobertura(r,dias,supervisores){
  const porDia=dias.map((f,i)=>{
    const dia=[],noche=[],intermedio=[];
    supervisores.forEach(u=>{
      const a=(rotSupDetalleUsuario(r,u.username)||{}).dias?.[f];
      const corto=String(u.nombre||u.username).split(' ')[0];
      if(a?.turno==='DÍA')dia.push(corto);else if(a?.turno==='NOCHE')noche.push(corto);else if(a?.turno==='INTERMEDIO')intermedio.push(corto);
    });
    return {fecha:f,idx:i,dia,noche,intermedio,faltaDia:!dia.length,faltaNoche:!noche.length};
  });
  const faltas=[];
  porDia.forEach(p=>{
    const etq=ROT_SUP_DIAS_ETQ[p.idx].charAt(0)+ROT_SUP_DIAS_ETQ[p.idx].slice(1).toLowerCase()+' '+rotSupFechaVisible(p.fecha).slice(0,5);
    if(p.faltaDia)faltas.push(etq+' · DÍA sin supervisor');
    if(p.faltaNoche)faltas.push(etq+' · NOCHE sin supervisor');
  });
  // Texto corto para el aviso: agrupado por día («Mar 08/12: día y noche»), o «toda la semana» si no hay nada asignado.
  const conFalta=porDia.filter(p=>p.faltaDia||p.faltaNoche);
  const etqDia=p=>ROT_SUP_DIAS_ETQ[p.idx].charAt(0)+ROT_SUP_DIAS_ETQ[p.idx].slice(1).toLowerCase()+' '+rotSupFechaVisible(p.fecha).slice(0,5);
  const que=p=>p.faltaDia&&p.faltaNoche?'día y noche':p.faltaDia?'día':'noche';
  const resumen=conFalta.length===porDia.length&&conFalta.every(p=>p.faltaDia&&p.faltaNoche)
    ?'Toda la semana: falta supervisor de día y de noche.'
    :conFalta.map(p=>etqDia(p)+' · '+que(p).toUpperCase()+' sin supervisor').join(' · ');
  return {porDia,faltas,resumen};
}
/* «Rotar semana anterior»: cada supervisor recibe los turnos que tuvo el supervisor ANTERIOR de la lista la semana pasada
   (el primero recibe los del último). Devuelve los detalles nuevos; no guarda. */
function rotSupDetallesRotados(ant,supervisores,diasNuevos){
  const diasA=rotSupDias(ant.desde),n=supervisores.length;
  return supervisores.map((u,i)=>{
    const origen=supervisores[(i-1+n)%n];
    const prev=rotSupDetalleUsuario(ant,origen.username);
    const dias={};
    diasNuevos.forEach((f,k)=>{const a=prev?.dias?.[diasA[k]]||{estado:'DESCANSO',turno:'DESCANSO',inicio:'',fin:''};dias[f]={...a};});
    return {username:u.username,nombre:u.nombre||u.username,linea:u.linea||'',dias};
  });
}

function rotSupRotarAnterior(){
  if(!rotSupPuedeGestionar())return;
  if(!rotSupResolverPendientes())return;
  const actual=rotSupObtenerVista();
  if(actual.estado==='CERRADA')return;
  const ant=rotSupItems().filter(r=>r.desde<actual.desde).sort((a,b)=>b.desde.localeCompare(a.desde))[0];
  if(!ant){alert('No existe una semana anterior para rotar.');return;}
  const sups=rotSupSupervisores();
  if(sups.length<2){alert('Se necesitan al menos dos supervisores para rotar.');return;}
  if(!confirm(`Cada supervisor recibirá los turnos que tuvo el supervisor anterior de la lista en la semana ${ant.semana}.\n(${sups.map(u=>String(u.nombre||u.username).split(' ')[0]).join(' → ')} → vuelve al primero)\n\nSe reemplaza lo asignado en esta semana. ¿Continuar?`))return;
  actual.detalles=rotSupDetallesRotados(ant,sups,rotSupDias(actual.desde));
  actual.auditoria=[...(actual.auditoria||[]),rotSupAuditoria('ROTÓ SEMANA ANTERIOR',{origen:ant.id})];
  rotSupGuardarColeccion(actual);
  renderRotacionSupervisores();
}

/* «Reemplazo / cobertura…» desde el editor del cuadro: abre la sección de cambios excepcionales con el supervisor y el día ya puestos. */
function rotSupPrepararExcepcion(username){
  rotSupSecciones.excepciones=true;
  const st=window.glacialRotGrid&&window.glacialRotGrid.estado('rot-sup');
  const r=rotSupObtenerVista();
  const fecha=st&&st.sel?rotSupDias(r.desde)[st.sel.d]:'';
  const turno=st&&st.base&&ROT_SUP_CON_HORAS.includes(st.base.turno)?st.base.turno:'';
  const sec=document.getElementById('rot-sup-sec-excepciones');if(sec)sec.open=true;
  const fijar=(id,v)=>{const e=document.getElementById(id);if(e&&v)e.value=v;};
  fijar('rot-sup-ex-original',username);fijar('rot-sup-ex-fecha',fecha);fijar('rot-sup-ex-turno',turno);
  const foco=document.getElementById('rot-sup-ex-reemplazo');
  if(foco){foco.scrollIntoView&&foco.scrollIntoView({block:'center',behavior:'smooth'});foco.focus({preventScroll:true});}
  else if(r.estado!=='PUBLICADA')alert('Publica la rotación antes de registrar una cobertura excepcional.');
}
function rotSupToggleSeccion(clave,el){ if(el)rotSupSecciones[clave]=!!el.open; }

function rotSupEsc(v){
  return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

const ROT_SUP_DIAS_ETQ=['LUN','MAR','MIÉ','JUE','VIE','SÁB','DOM'];
const ROT_SUP_DIAS_LARGO=['lunes','martes','miércoles','jueves','viernes','sábado','domingo'];
function rotSupFechaVisible(iso){return String(iso||'').split('-').reverse().join('/');}
const ROT_SUP_CLASE_TURNO={'DÍA':'dia','INTERMEDIO':'intermedio','NOCHE':'noche','DESCANSO':'descanso','VACACIONES':'vacaciones','LICENCIA':'licencia','OTRO':'otro'};

/* Datos del cuadro tipo Excel a partir de la rotación REAL de la semana (mismo modelo y catálogo de siempre). */
function rotSupConfigCuadro(r,dias,supervisores,bloqueado){
  const hoy=rotSupFechaISO(new Date());
  return {
    id:'rot-sup',col1:'SUPERVISOR',etiquetaTabla:'Rotación de supervisores, semana '+r.semana,
    dias:dias.map((f,i)=>{const p=f.split('-');return {fecha:f,etq:ROT_SUP_DIAS_ETQ[i],corta:p[2]+'/'+p[1],largo:ROT_SUP_DIAS_LARGO[i]+' '+p[2]+'/'+p[1],hoy:f===hoy};}),
    filas:supervisores.map(u=>{
      const d=rotSupDetalleUsuario(r,u.username)||{dias:{}};
      const t=rotSupTotales(r,u.username,dias);
      return {id:u.username,nombre:u.nombre||u.username,sub:u.linea||'Todas las líneas',
        total:{principal:String(t.horas).replace('.',',')+' h',sub:t.dias+(t.dias===1?' día':' días')},
        celdas:dias.map(f=>{const a=d.dias?.[f]||{turno:'DESCANSO',inicio:'',fin:''};return {valor:a.turno||'DESCANSO',inicio:a.inicio||'',fin:a.fin||''};})};
    }),
    rapidos:ROT_SUP_RAPIDOS,repetir:true,compacto:true,vistaMovil:true,colTotal:'HORAS',
    pie:{titulo:'Cobertura',sub:'quién cubre cada turno',celdas:rotSupCobertura(r,dias,supervisores).porDia.map(p=>({lineas:[
      p.faltaDia?{txt:'☀ Falta día',clase:'falta'}:{txt:'☀ '+p.dia.join(', '),clase:'ok'},
      ...(p.intermedio.length?[{txt:'◐ '+p.intermedio.join(', '),clase:'ok'}]:[]),
      p.faltaNoche?{txt:'☾ Falta noche',clase:'falta'}:{txt:'☾ '+p.noche.join(', '),clase:'ok'}
    ]}))},
    herramientas:bloqueado?'':`<button type="button" class="btn btn-ghost" onclick="rotSupCopiarAnterior()">Copiar semana anterior</button><button type="button" class="btn btn-ghost" onclick="rotSupRotarAnterior()">Rotar semana anterior ↻</button>`,
    accionesFila:bloqueado?[]:[{etq:'Reemplazo / cobertura…',fn:'rotSupPrepararExcepcion'}],
    catalogo:ROT_SUP_TURNOS.map(t=>({valor:t,etq:t,clase:ROT_SUP_CLASE_TURNO[t]||'otro',horas:['DÍA','INTERMEDIO','NOCHE'].includes(t),base:ROT_SUP_HORARIOS_BASE[t]||null,atajos:ROT_SUP_ATAJOS[t]||[]})),
    bloqueado,mensajeBloqueo:'La rotación está CERRADA: reábrela para editar.',
    aplicar:'rotSupAplicarCeldaGrid',rerender:'renderRotacionSupervisores'
  };
}
/* El cuadro llama con (filaId, índiceDeDía, asignación): se traduce a (usuario, fecha). */
function rotSupAplicarCeldaGrid(username,diaIdx,asig){
  const r=rotSupObtenerVista();
  const fecha=rotSupDias(r.desde)[diaIdx];
  if(!fecha)return {ok:false,error:'Día no válido.'};
  return rotSupAplicarCelda(username,fecha,asig);
}

function renderRotacionSupervisores(){
  const main=document.getElementById('main');
  if(!main)return;
  if(!rotSupPuedeVer()){
    main.innerHTML='<div class="empty-state"><h4>Sin permiso</h4><p>No puedes gestionar la rotación de supervisores.</p></div>';
    return;
  }

  const r=rotSupObtenerVista();
  const soloVer=!rotSupPuedeGestionar();
  const dias=rotSupDias(r.desde);
  const supervisores=rotSupSupervisores();
  const prev=new Date(rotSupParseFecha(r.desde));prev.setDate(prev.getDate()-7);
  const next=new Date(rotSupParseFecha(r.desde));next.setDate(next.getDate()+7);
  const bloqueado=!rotSupPuedeGestionar() || r.estado==='CERRADA';
  const cobertura=rotSupCobertura(r,dias,supervisores);

  main.innerHTML=`
  <section class="rot-sup-page">
    <style>
      .rot-sup-page{padding:18px;max-width:1500px;margin:auto}.rot-sup-head,.rot-sup-actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
      .rot-sup-head{justify-content:space-between}.rot-sup-card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px;margin-top:14px}
            .rot-sup-badge{font-weight:800;font-size:12px;padding:6px 10px;border-radius:999px;background:#eef3f6}
      .rot-sup-badge.pub{background:#e3f4ea;color:#14532d}.rot-sup-badge.cer{background:#fde7e5;color:#8a1c13}.rot-sup-badge.bor{background:#fff4dc;color:#7a5200}
      .rot-sup-audit{font-size:12px;max-height:180px;overflow:auto}.rot-sup-muted{color:var(--muted);font-size:12px}
      .rot-sup-page{overflow-x:clip}
      .rot-sup-alerta{margin-top:12px;border:1px solid #f0b4ae;background:#fdeceb;color:#7a1d14;border-radius:10px;padding:10px 14px;font-size:13.5px;line-height:1.45}
      .rot-sup-alerta b{display:block;font-size:14px}
      .rot-sup-alerta.ok{border-color:#b7dfc5;background:#e9f6ee;color:#14532d}
      .rot-sup-sec{background:#fff;border:1px solid var(--line);border-radius:12px;margin-top:12px}
      .rot-sup-sec>summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px;font-weight:800;font-size:15px;min-height:24px}
      .rot-sup-sec>summary::-webkit-details-marker{display:none}
      .rot-sup-sec>summary::after{content:'▾';font-size:14px;color:var(--muted);transition:transform .15s}
      .rot-sup-sec[open]>summary::after{transform:rotate(180deg)}
      .rot-sup-sec>summary small{font-weight:600;color:var(--muted);font-size:12.5px;margin-left:auto}
      .rot-sup-sec-cuerpo{padding:0 14px 14px}
      .rot-sup-sec-cuerpo>.rot-sup-card{margin-top:0;border:0;padding:0}
      @media(max-width:700px){.rot-sup-page{padding:12px 10px}.rot-sup-actions .btn{min-height:44px;flex:1 1 auto}}
    </style>
    <div class="rot-sup-head">
      <div><h2 style="margin:0">Rotación de supervisores</h2>
        <div class="rot-sup-muted">Semana ${r.semana} · ${rotSupFechaVisible(r.desde)} al ${rotSupFechaVisible(r.hasta)}</div>
        ${r.estado==='PUBLICADA'?`<div class="rot-sup-muted" style="margin-top:4px">
          PUBLICADA · Última actualización: ${
            new Date(r.ultimaActualizacionPublicadaEn || r.actualizadoEn || r.publicadaEn || Date.now())
              .toLocaleString('es-PE')
          } · por ${rotSupEsc(r.actualizadoPor || r.publicadaPor || '')}
        </div>`:''}</div>
      <span class="rot-sup-badge ${r.estado==='PUBLICADA'?'pub':r.estado==='CERRADA'?'cer':'bor'}">${r.estado}</span>
    </div>

    <div class="rot-sup-actions" style="margin-top:12px">
      <button class="btn btn-ghost" onclick="rotSupSeleccionarSemana('${rotSupFechaISO(prev)}')">← Semana anterior</button>
      <button class="btn btn-ghost" onclick="rotSupSeleccionarSemana('${rotSupFechaISO(rotSupLunes(new Date()))}')">Semana actual</button>
      <button class="btn btn-ghost" onclick="rotSupSeleccionarSemana('${rotSupFechaISO(next)}')">Semana siguiente →</button>
      ${soloVer?'':`<button class="btn btn-ghost" onclick="rotSupGuardarBorrador()" ${bloqueado?'disabled':''}>${r.estado==='PUBLICADA'?'Guardar cambios':'Guardar borrador'}</button>
      <button class="btn btn-glacial" onclick="rotSupPublicar()" ${bloqueado?'disabled':''}>${r.estado==='PUBLICADA'?'Actualizar publicación':'Publicar rotación'}</button>
      ${r.estado==='PUBLICADA'?`<button class="btn btn-ghost" onclick="rotSupCerrar()">Cerrar semana</button>`:''}
      ${r.estado==='CERRADA'?`<button class="btn btn-glacial" onclick="rotSupReabrir()">Reabrir rotación</button>`:''}`}
    </div>

    ${cobertura.faltas.length?`<div class="rot-sup-alerta" role="status"><b>⚠ ${r.estado==='PUBLICADA'?'Falta cubrir':'Antes de publicar falta cubrir'} ${cobertura.faltas.length} turno${cobertura.faltas.length===1?'':'s'}</b>${rotSupEsc(cobertura.resumen)}</div>`
      :(supervisores.length?`<div class="rot-sup-alerta ok" role="status">✓ Todos los días tienen supervisor de día y de noche.</div>`:'')}

    ${window.glacialRotGrid?window.glacialRotGrid.html(rotSupConfigCuadro(r,dias,supervisores,bloqueado)):'<div class="empty-state"><p>No se cargó el cuadro de rotación.</p></div>'}

    <details class="rot-sup-sec" id="rot-sup-sec-tiempo" hidden ${rotSupSecciones.tiempo?'open':''} ontoggle="rotSupToggleSeccion('tiempo',this)">
      <summary>Tiempo extra de supervisores <small id="rot-sup-sec-tiempo-n"></small></summary>
      <div class="rot-sup-sec-cuerpo" id="rot-sup-sec-tiempo-cuerpo"></div>
    </details>

    <details class="rot-sup-sec" id="rot-sup-sec-excepciones" ${rotSupSecciones.excepciones?'open':''} ontoggle="rotSupToggleSeccion('excepciones',this)">
      <summary>Cambios / coberturas excepcionales <small>${(r.excepciones||[]).length?(r.excepciones.length+' registrado'+(r.excepciones.length===1?'':'s')):'Sin excepciones'}</small></summary>
      <div class="rot-sup-sec-cuerpo">
      ${soloVer?'':`<div class="rot-sup-actions">
        <input id="rot-sup-ex-fecha" type="date" min="${r.desde}" max="${r.hasta}" value="${r.desde}">
        <select id="rot-sup-ex-original"><option value="">Supervisor original</option>${supervisores.map(u=>`<option value="${rotSupEsc(u.username)}">${rotSupEsc(u.nombre||u.username)}</option>`).join('')}</select>
        <select id="rot-sup-ex-reemplazo"><option value="">Supervisor reemplazo</option>${supervisores.map(u=>`<option value="${rotSupEsc(u.username)}">${rotSupEsc(u.nombre||u.username)}</option>`).join('')}</select>
        <select id="rot-sup-ex-turno"><option value="">Turno</option>${['DÍA','INTERMEDIO','NOCHE'].map(t=>`<option>${t}</option>`).join('')}</select>
        <input id="rot-sup-ex-motivo" placeholder="Motivo: cobertura, falta, emergencia...">
        <button class="btn btn-ghost" onclick="rotSupAgregarExcepcion()" ${r.estado!=='PUBLICADA'?'disabled':''}>Registrar excepción</button>
      </div>${r.estado!=='PUBLICADA'?'<div class="rot-sup-muted" style="margin-top:6px">Se habilita cuando la rotación está publicada.</div>':''}`}
      ${(r.excepciones||[]).map(e=>`<div class="rot-sup-muted" style="margin-top:8px">${e.fecha} · ${rotSupEsc(e.supervisorOriginal)} → ${rotSupEsc(e.supervisorReemplazo)} · ${e.turno} · ${rotSupEsc(e.motivo)}</div>`).join('')}
      </div>
    </details>

    <details class="rot-sup-sec" id="rot-sup-sec-historial" ${rotSupSecciones.historial?'open':''} ontoggle="rotSupToggleSeccion('historial',this)">
      <summary>Historial / auditoría <small>${(r.auditoria||[]).length} movimiento${(r.auditoria||[]).length===1?'':'s'}</small></summary>
      <div class="rot-sup-sec-cuerpo"><div class="rot-sup-audit">
        ${(r.auditoria||[]).slice().reverse().map(a=>`<div>${new Date(a.fechaHora).toLocaleString('es-PE')} · <strong>${rotSupEsc(a.nombre||a.usuario)}</strong> · ${rotSupEsc(a.accion)}</div>`).join('') || 'Sin movimientos.'}
      </div></div>
    </details>
  </section>`;
  if(window.glacialRotGrid)window.glacialRotGrid.activar('rot-sup');
}

/* FECHA-OPERATIVA: el contexto se calculaba solo al iniciar sesión y quedaba congelado (un supervisor que dejaba la pantalla abierta
   pasadas las 00:00 o las 07:00 seguía con la fecha/turno anterior). Se recalcula cada minuto y solo se reemplaza si cambió la fecha o el turno. */
setInterval(function(){
  try{
    if(typeof state==='undefined' || !state.user || state.user.rol!=='Supervisor')return;
    const c=resolverContextoRotacionSupervisor(state.user);
    const a=state.user.contextoRotacion||null;
    if(c && (!a || a.fechaOperativa!==c.fechaOperativa || a.turno!==c.turno || a.estado!==c.estado))aplicarContextoRotacionSupervisor(false);
    else if(!c && a)aplicarContextoRotacionSupervisor(false);
  }catch(_){}
},60000);
