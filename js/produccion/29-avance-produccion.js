/* =============================================================
   AVANCE Y CIERRE DE TURNO — GLACIAL
   Snapshot automático desde datos existentes.
   No modifica producción, paletas, tareos ni paradas originales.
   ============================================================= */

const AVANCE_LINEAS=['PET1','PET2','B7L','C20L','B20L','HIELO'];
const AVANCE_NOMBRES={PET1:'PET1',PET2:'PET2',B7L:'B7L',C20L:'CAJAS 20L',B20L:'B20L',HIELO:'HIELO'};
// Los avances pueden generarse en CUALQUIER momento del turno.
// Estas horas quedan solo como referencia documental; nunca bloquean la generación.
const AVANCE_HORARIOS={DÍA:['09:00','11:00','13:00','15:00','17:00','19:00'],NOCHE:['01:00','03:00','05:00','07:00']};
const avanceEstado={
  fecha:'',turno:'',horaCorte:'',tipo:'AVANCE',
  snapshots:[],todosSnapshots:[],preview:'',previewId:'',
  unsubscribe:null,mesCalendario:null,filtroTipo:'TODOS',pagina:1,
  imagenActual:null,
  paradasOperativas:[],paradasModal:null,observacionesOperativas:[]
};

function avNum(v){const n=Number(v);return Number.isFinite(n)?n:0;}
function avEsc(v){return typeof escaparHtml==='function'?escaparHtml(v??''):String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}
function avFmt(v){return Math.round(avNum(v)).toLocaleString('es-PE');}
function avFechaHoy(){return GlacialIndicadores.diaOperativo((typeof window.tareoAhoraServidor==='function'?window.tareoAhoraServidor():Date.now()));}   // día operativo (07:00), hora del servidor
function avHoraActual(){
  // FECHA-OPERATIVA: hora de Lima con el reloj del servidor (antes la del equipo)
  if(window.GlacialFecha){const l=window.GlacialFecha.ahoraLima(avAhoraMs());return `${String(l.hora).padStart(2,'0')}:${String(l.minuto).padStart(2,'0')}`;}
  const d=new Date();return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;}
function avNombreUsuario(){return state.user?.nombre||state.user?.username||'';}
function avTurnoCanon(v){
  v=String(v||'').toUpperCase();
  if(v.includes('NOCHE')||v==='TN')return 'NOCHE';
  if(v.includes('INTERMEDIO'))return 'DÍA';
  return 'DÍA';
}
function avTurnoRecord(r){return avTurnoCanon(r?.turno);}
/* Bloques productivos (sync/configIndicadores → bloques): Día (incluye Intermedio) 07:00–19:00 y Noche 21:00–07:00. */
function avBloquesCfg(){return GlacialIndicadores.normalizarBloques(typeof window.glacialConfigIndicadores==='function'?window.glacialConfigIndicadores().bloques:undefined);}
/* Sin turno asignado por la rotación, el turno actual es el del bloque vigente (de 21:00 a 07:00 es NOCHE; en la franja sin producción se queda en DÍA). */
function avTurnoPorHora(){
  try{const b=GlacialIndicadores.bloqueVigente(typeof window.tareoAhoraServidor==='function'?window.tareoAhoraServidor():Date.now(),typeof window.glacialConfigIndicadores==='function'?window.glacialConfigIndicadores().bloques:undefined);return b&&b.bloque==='noche'?'NOCHE':'DÍA';}
  catch(_){return 'DÍA';}
}
/* Nombre de pantalla del bloque (MAÑANA + INTERMEDIO / NOCHE): selectores y etiquetas de navegación. El contenido de los reportes sigue diciendo DÍA / NOCHE. */
function avNombreTurnoPantalla(t){return GlacialIndicadores.nombreBloque(t,'pantalla');}
function avCtx(){
  const c=state.user?.contextoRotacion;
  const turno=avTurnoCanon(state.user?.turnoOperativo||c?.turno||avTurnoPorHora());
  const bl=avBloquesCfg()[turno==='NOCHE'?'noche':'diaInter'];
  const r={
    turno,
    fecha:state.user?.fechaOperativa||c?.fechaOperativa||avFechaHoy(),
    inicio:state.user?.horarioOperativoInicio||c?.horarioInicio||bl.inicio,
    fin:state.user?.horarioOperativoFin||c?.horarioFin||bl.fin
  };
  // FECHA-OPERATIVA: una NOCHE nunca puede tener fecha posterior a la del turno que está en curso (de 00:00 a 07:00 es el día en que EMPEZÓ).
  // Antes, un contexto de rotación calculado con la fecha de calendario hacía buscar «16/10 NOCHE» cuando los datos estaban en 15/10.
  try{
    if(r.turno==='NOCHE'&&window.GlacialFecha){
      const op=window.GlacialFecha.fechaOperativa(avAhoraMs(),'NOCHE');
      if(r.fecha>op)r.fecha=op;
    }
  }catch(_){/* sin fuente única */}
  // CORTE 19:00 (17b-ventana-supervisor.js): el bloque del avance lo decide el RELOJ de producción, no el turno del supervisor.
  // Si la Noche ya empezó según el horario por línea (p. ej. 19:00), el supervisor intermedio (14:00–22:00) y cualquier otro usuario
  // registran en la NOCHE. El supervisor que entra 15 min antes (06:45) queda en SU turno, no en el que sale.
  // La Noche asignada por la rotación (incluida su tolerancia) no cambia: se sigue resolviendo como antes.
  try{
    const vs=window.glacialVentanaSupervisor;
    const cx=vs&&vs.contextoAvance?vs.contextoAvance(state.user?.turnoOperativo||c?.turno||''):null;
    if(cx){
      r.turno=cx.turno;r.fecha=cx.fecha;
      if(cx.inicio)r.inicio=cx.inicio;
      if(cx.fin)r.fin=cx.fin;
      if(cx.porReloj)r.porReloj=true;
      return r;
    }
  }catch(_){/* sin 17b: comportamiento de siempre */}
  // Tolerancia de Noche (51b): hasta 30 min después de su fin (07:00 → 07:30) todavía se completa el registro y el cierre de ESA Noche.
  // No adelanta aperturas, no cambia la duración productiva y no se aplica si el usuario tiene un turno asignado por rotación.
  try{
    if(window.glacialHorarios&&!state.user?.turnoOperativo&&!c?.turno){
      const tol=window.glacialHorarios.toleranciaActual(avAhoraMs());
      if(tol){r.turno='NOCHE';r.fecha=tol.fecha;r.enTolerancia=true;r.toleranciaHasta=tol.hasta;}
    }
  }catch(_){/* sin horarios configurados */}
  return r;
}
/* Etiqueta de la tolerancia (solo cuando corresponde). */
function avChipTolerancia(){
  try{const c=avCtx();return c.enTolerancia&&avanceEstado.fecha===c.fecha&&avanceEstado.turno==='NOCHE'?' <span class="av-eyebrow" style="background:#fff4d6;color:#8a5a00;padding:2px 8px;border-radius:99px">'+avEsc(window.glacialHorarios.textoTolerancia())+' (hasta '+avEsc(c.toleranciaHasta)+')</span>':'';}catch(_){return '';}
}
function avRef(){return db.collection('sync').doc('avancesTurno');}
function avSnapshotId(tipo,hora){
  if(tipo==='CIERRE')return `${avanceEstado.fecha}|${avanceEstado.turno}|CIERRE`;
  // ID único: permite varios avances incluso dentro de la misma hora/minuto.
  return `${avanceEstado.fecha}|${avanceEstado.turno}|AVANCE|${hora}|${Date.now()}`;
}

function avHoraMs(fecha,hora,turno){
  if(!fecha||!hora)return 0;
  const d=new Date(`${fecha}T${hora}:00`);
  if(turno==='NOCHE' && Number(hora.slice(0,2))<12)d.setDate(d.getDate()+1);
  return d.getTime();
}
function avHoraDesdeMs(ms){return ms?new Date(ms).toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit',hour12:false}):'';}
function avMinEntre(fecha,inicio,fin,turno){
  const a=avHoraMs(fecha,inicio,turno),b=avHoraMs(fecha,fin,turno);
  return a&&b?Math.max(0,(b-a)/60000):0;
}
function avPresentacion(linea,marca,p){
  if(typeof nombrePresentacionUI==='function')return nombrePresentacionUI(linea,marca,p);
  return String(p||'').replaceAll('_',' ');
}
function avUnidadRatio(linea){return linea==='C20L'?'C/H':'B/H';}

/* ÚLTIMO REGISTRO: hora (ms) del último ingreso de información del turno (paleta o registro) hasta el corte; 0 si no hay. */
function avUltimoRegistroMs(corteMs){
  let m=0;
  const ver=x=>{const t=avNum(x&&(x.actualizadoEn||x.creadoEn));if(t&&(!corteMs||t<=corteMs)&&t>m)m=t;};
  avPaletas().forEach(ver);
  avRegistros().forEach(ver);
  return m;
}
function avTextoUltimoRegistro(s){
  const h=avHoraDesdeMs(avNum(s&&s.ultimoRegistroMs));
  return h||'—';
}
function avRegistros(){
  const rs=typeof loadRecordsOficiales==='function'?loadRecordsOficiales():(typeof loadRecords==='function'?loadRecords():[]);
  return rs.filter(r=>r&&AVANCE_LINEAS.includes(r.linea)&&r.fecha===avanceEstado.fecha&&avTurnoRecord(r)===avanceEstado.turno);
}
function avPaletas(){
  const ps=typeof loadPaletas==='function'?loadPaletas():(typeof _paletasCache!=='undefined'?_paletasCache:[]);
  return (ps||[]).filter(p=>p&&AVANCE_LINEAS.includes(p.linea)&&p.fecha===avanceEstado.fecha&&avTurnoCanon(p.turno)===avanceEstado.turno);
}
function avProgramaciones(){
  const ps=typeof loadProgramaciones==='function'?loadProgramaciones():(typeof _programacionesCache!=='undefined'?_programacionesCache:[]);
  return (ps||[]).filter(p=>p&&AVANCE_LINEAS.includes(p.linea)&&p.fecha===avanceEstado.fecha&&avTurnoCanon(p.turno)===avanceEstado.turno);
}
/* RELEVO vs CIERRE DEL BLOQUE. El bloque productivo (Día + Intermedio 07:00–19:00, Noche 21:00–07:00; configuración en
   sync/configIndicadores → bloques) lo cierra solo «Finalizar presentación» en Producción Actual. Generar el «Cierre» antes
   de que termine el bloque es un RELEVO: deja registrado el avance del supervisor con la hora real y NO fija el fin del bloque.
   Después de terminado el bloque, el cierre se corta en el fin del bloque. */
/* Líneas habilitadas para la selección con su horario resuelto (51b). Sin reglas, todas con el horario general. */
function avHorariosLineas(){
  if(!window.glacialHorarios)return [];
  return AVANCE_LINEAS.map(l=>window.glacialHorarios.resolver(l,avanceEstado.fecha,avanceEstado.turno)).filter(Boolean);
}
function avHorarioBloque(){
  // Con reglas por línea, el bloque va desde el inicio más temprano hasta el fin más tardío de las líneas habilitadas (el cierre no corta a una línea que aún produce).
  try{
    const hs=avHorariosLineas().filter(h=>h.habilitado);
    if(hs.length){
      const base=GlacialIndicadores.horarioBloque(avanceEstado.fecha,avanceEstado.turno,typeof window.glacialBloquesConfig==='function'?window.glacialBloquesConfig():undefined);
      return {inicio:Math.min(...hs.map(h=>h.inicioMs)),fin:Math.max(...hs.map(h=>h.finMs)),bloque:base?base.bloque:'',etiqueta:base?base.etiqueta:''};
    }
  }catch(_){/* horario general */}
  return avHorarioBloqueGeneral();
}
/* Ventana productiva del turno del reporte (fecha operativa + bloque; la Noche cruza la medianoche). Lo registrado fuera de ella es de
   OTRO turno aunque se haya guardado con este turno (p. ej. una paleta de la mañana guardada como NOCHE, o un cuadro que empieza a las 07:00
   en un registro de Noche): no cuenta como producción ni como inicio de este turno. Sin horario configurado no se filtra. */
function avVentanaProduccion(){let b=null;try{b=typeof avHorarioBloque==='function'?avHorarioBloque():null;}catch(_){b=null;}return b&&b.inicio&&b.fin?{desde:b.inicio,hasta:b.fin}:null;}
function avHoraEnTurno(hora){
  const v=avVentanaProduccion(),ms=avHoraMs(avanceEstado.fecha,hora,avanceEstado.turno);
  return !v||!ms||(ms>=v.desde&&ms<v.hasta);
}
function avMsEnTurno(ms){const v=avVentanaProduccion();return !v||!ms||(ms>=v.desde&&ms<v.hasta);}
function avHorarioBloqueGeneral(){return GlacialIndicadores.horarioBloque(avanceEstado.fecha,avanceEstado.turno,typeof window.glacialBloquesConfig==='function'?window.glacialBloquesConfig():undefined);}
function avAhoraMs(){return typeof window.tareoAhoraServidor==='function'?window.tareoAhoraServidor():Date.now();}
function avEsRelevo(ahora){const b=avHorarioBloque();return !!b&&(ahora||avAhoraMs())<b.fin;}
function avCorteCierre(ahora){const b=avHorarioBloque();return b?avHoraHHMM(Math.min(ahora||avAhoraMs(),b.fin)):avCtx().fin;}
/* HH:MM de un instante (24 h, sin depender del idioma del equipo). */
function avHoraHHMM(ms){const d=new Date(ms);return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;}
/* Versión del cálculo guardada en cada snapshot nuevo (1 = anteriores sin este dato). */
const AV_VERSION_CALCULO=2;
/* Un cierre se llama siempre «CIERRE», también si se genera antes de que termine el bloque (s.relevo solo marca que el bloque sigue abierto; no cambia el título). */
function avTituloSnapshot(s){return s.tipo==='CIERRE'?'CIERRE DE PRODUCCIÓN':'AVANCE DE PRODUCCIÓN';}

function avCorteMs(hora,tipo){
  if(tipo==='CIERRE')return avHoraMs(avanceEstado.fecha,avCorteCierre(),avanceEstado.turno);
  return avHoraMs(avanceEstado.fecha,hora,avanceEstado.turno);
}

/*
   =========================================================
   PRODUCCIÓN PARA AVANCE / CIERRE
   =========================================================
   AVANCE: Paletas como fuente preferida; Producción Efectiva como respaldo.
   CIERRE: Producción Efectiva como fuente oficial; Paletas como respaldo.
   Nunca se suman ambas fuentes.
*/
function avProduccionEfectiva(linea,marca,presentacion){
  let total=0,encontrada=false,ts=0;
  avRegistros().filter(r=>r.linea===linea).forEach(r=>{
    const cuadros=typeof normalizarCuadros==='function'?normalizarCuadros(r):(r.cuadros||[]);
    cuadros.forEach(q=>{
      if(q?.marca!==marca || q?.presentacion!==presentacion)return;
      if(q?.horaInicio&&!avHoraEnTurno(q.horaInicio))return;     // cuadro de otro turno
      const efectiva=avNum(q?.produccion?.efectiva);
      if(efectiva>0){encontrada=true;total+=efectiva;ts=Math.max(ts,avNum(r.actualizadoEn||r.creadoEn));}
    });
  });
  return {valor:total,encontrada,ts};     // ts = cuándo se guardó por última vez el registro del supervisor (0 = sin dato)
}
/* Cuándo se registró la última paleta de esa marca y presentación en el turno (0 = sin dato). */
function avUltimaPaletaMs(linea,marca,presentacion){
  const m=avNormTxt(marca),pr=avNormTxt(presentacion);
  return avPaletas().filter(x=>x.linea===linea&&avNormTxt(x.marca)===m&&avNormTxt(x.presentacion)===pr).reduce((t,x)=>Math.max(t,avNum(x.creadoEn||x.actualizadoEn)),0);
}

function avProduccionPaletasHasta(linea,marca,presentacion,hora,tipo){
  // El CIERRE confía en el turno que ya trae cada paleta (fecha+turno), no en la hora del reloj: una paleta registrada
  // unos minutos después de la hora nominal de fin (p. ej. 07:11 de un turno que termina a las 07:00) sigue siendo de
  // ESE turno si así quedó marcada, y debe contar completa. Sin este corte, el AVANCE sí necesita «hasta tal hora»
  // para reconstruir lo que se sabía en ese momento al reabrir un avance antiguo. Incidente 11/11/2026 (PET2, 4 875 UND).
  const corte=tipo==='CIERRE'?0:avCorteMs(hora,tipo);
  // Servicio compartido con Producción Actual (16): último acumulado por turno, turnos del bloque sumados, hasta el corte.
  if(typeof window.glacialProduccionPaletasAlCorte==='function'){
    const turnos=avanceEstado.turno==='NOCHE'?['NOCHE']:['DÍA','INTERMEDIO'];
    const v=avVentanaProduccion();
    const r=window.glacialProduccionPaletasAlCorte(linea,avanceEstado.fecha,turnos,marca,presentacion,corte,v?v.desde:0);
    return {valor:r.valor,encontrada:r.encontrada};
  }
  const pal=avPaletas()
    .filter(x=>x.linea===linea&&x.marca===marca&&x.presentacion===presentacion)
    .map((x,indice)=>{
      let ms=Number(x.creadoEn||x.actualizadoEn||0);
      if(x.hora)ms=avHoraMs(avanceEstado.fecha,x.hora,avanceEstado.turno);
      return {registro:x,ms,indice};
    })
    .filter(x=>!x.ms||!corte||x.ms<=corte)
    .filter(x=>{const v=avVentanaProduccion();return !v||!x.ms||x.ms>=v.desde;});   // antes del inicio del turno = otro turno
  if(!pal.length)return {valor:0,encontrada:false};

  let completas=null,saldo=null;
  const reciente=(a,b)=>!a||b.ms!==a.ms?(!a||b.ms>a.ms):b.indice>a.indice;
  pal.forEach(item=>{
    const t=String(item.registro?.tipoPaleta||'').toUpperCase();
    if(t==='INCOMPLETA'){if(reciente(saldo,item))saldo=item;}
    else if(reciente(completas,item))completas=item;
  });
  return {
    valor:avNum(completas?.registro?.totalUnidades)+
          avNum(saldo?.registro?.totalUnidades??saldo?.registro?.unidadesIncompleta),
    encontrada:true
  };
}

function avProduccionHasta(linea,marca,presentacion,hora,tipo){
  const efectiva=avProduccionEfectiva(linea,marca,presentacion);
  const paletas=avProduccionPaletasHasta(linea,marca,presentacion,hora,tipo);

    // Se guarda también el valor de la otra fuente (conciliación): NUNCA se suman.
  const alt=(fuente,v)=>({fuente,valor:v.valor});
  if(tipo==='CIERRE'){
    /* Gana lo que se ingresó ÚLTIMO: si se registraron paletas DESPUÉS de que el supervisor guardó su registro, el cierre usa las paletas (si no, quedaba con una
       cifra vieja: caso real 22/11/2026, PET2 24 435 en vez de 28 020). Si el supervisor guardó después de la última paleta, manda su registro. Sin marcas de tiempo, como antes. */
    if(efectiva.encontrada&&paletas.encontrada&&paletas.valor!==efectiva.valor&&efectiva.ts>0&&avUltimaPaletaMs(linea,marca,presentacion)>efectiva.ts)
      return {valor:paletas.valor,fuente:'PALETAS',alternativa:alt('PRODUCCION_EFECTIVA',efectiva)};
    if(efectiva.encontrada)return {valor:efectiva.valor,fuente:'PRODUCCION_EFECTIVA',alternativa:paletas.encontrada?alt('PALETAS',paletas):null};
    return {valor:paletas.valor,fuente:paletas.encontrada?'PALETAS':'SIN_REGISTRO',alternativa:null};
  }

  if(paletas.encontrada&&paletas.valor>0)return {valor:paletas.valor,fuente:'PALETAS',alternativa:efectiva.encontrada?alt('PRODUCCION_EFECTIVA',efectiva):null};
  if(efectiva.encontrada)return {valor:efectiva.valor,fuente:'PRODUCCION_EFECTIVA',alternativa:null};
  return {valor:0,fuente:paletas.encontrada?'PALETAS':'SIN_REGISTRO',alternativa:null};
}

/* PERSONAL EN LÍNEA: fuente única = Distribución de personal (Tareo de Producción, 43-distribucion-personal.js).
   Se consulta el evento vigente al CORTE del reporte (no la distribución más reciente si es posterior). Sin confirmación:
   «Pendiente de confirmar» (no se inventa ni se copia otro valor). Los snapshots anteriores conservan su número. */
function avDist(){return window.glacialDistribucionPersonal||null;}
function avDistClave(){return avanceEstado.fecha+'|'+avanceEstado.turno;}
function avAsegurarDistribucion(){
  const D=avDist();if(!D||!avanceEstado.fecha||!avanceEstado.turno)return;
  if(avanceEstado._distClave!==avDistClave()){
    if(typeof avanceEstado._distCerrar==='function'){try{avanceEstado._distCerrar();}catch(_){/* ya cerrada */}}
    avanceEstado._distCerrar=D.escuchar(avanceEstado.fecha,avanceEstado.turno);
    avanceEstado._distClave=avDistClave();
  }
  if(!avanceEstado._distOyente){
    avanceEstado._distOyente=true;
    D.alCambiar(()=>{if(state.currentTab==='avance-produccion'&&document.getElementById('av-module-content'))avDibujar();});
  }
}
async function avCargarDistribucion(){
  const D=avDist();if(!D)return;
  try{await D.cargar(avanceEstado.fecha,avanceEstado.turno);}catch(e){console.error('Cargando distribución de personal:',e);}
}
function avPersonalDistribucion(linea,corteMs,inicioMs){
  const D=avDist();
  if(!D)return {origen:'LEGADO',estado:'LEGADO',cantidad:avPersonalLinea(linea),horas:null};
  const p=D.consultar(avanceEstado.fecha,avanceEstado.turno,linea,corteMs);
  const hh=D.consultarHorasHombre(avanceEstado.fecha,avanceEstado.turno,linea,inicioMs,corteMs);
  return {origen:'DISTRIBUCION',estado:p.estado,cantidad:p.cantidad,desdeMs:p.desdeMs,version:p.version,
    horas:{horas:hh.horas,estado:hh.estado,cobertura:hh.cobertura,minutosSinDato:hh.minutosSinDato}};
}
/* Texto del personal de una línea o formato (snapshot nuevo o anterior). */
function avPersonalTexto(x){
  if(x&&x.personalEstado==='PENDIENTE')return 'Pendiente de confirmar';
  return avFmt(x&&x.personal);
}
function avHorasHombreTexto(x){
  const h=x&&x.horasHombre;
  if(!h||h.horas===null||h.horas===undefined||h.estado==='SIN_DATOS')return '—';
  const v=(Math.round(avNum(h.horas)*10)/10).toLocaleString('es-PE')+' h-h';
  return h.estado==='PARCIAL'?v+' (parcial · cobertura '+Math.round(avNum(h.cobertura)*100)+'%)':v;
}
function avAjustarPersonal(){
  document.getElementById('av-float-modal')?.classList.remove('open');
  document.body.classList.remove('av-modal-open');
  state.currentTab='tareo';
  if(typeof renderSidebar==='function')renderSidebar();
  if(window.glacialDistribucionPantalla)window.glacialDistribucionPantalla.contexto(avanceEstado.fecha,avanceEstado.turno);
}
function avBotonAjustarPersonal(){
  const D=avDist();
  return D&&D.puedeEditar()?'<button class="btn btn-ghost" onclick="avAjustarPersonal()">AJUSTAR PERSONAL</button>':'';
}
function avPersonalLinea(linea){
  // Prioridad: personal realmente asignado en el reporte de línea.
  const nombres=new Set();
  avRegistros().filter(r=>r.linea===linea).forEach(r=>(r.personal||[]).forEach(p=>{
    if(String(p?.nombre||'').trim())nombres.add(String(p.nombre).trim().toLowerCase());
  }));
  if(nombres.size)return nombres.size;

  // Respaldo: tareo de Producción con línea asignada y asistencia válida.
  const ts=typeof loadTareos==='function'?loadTareos():(typeof _tareosCache!=='undefined'?_tareosCache:[]);
  const validos=new Set(['ASISTIO','ASISTIÓ','TARDANZA','FERIADO TRABAJADO','COMISION/TRABAJO EXTERNO','COMISIÓN/TRABAJO EXTERNO']);
  (ts||[]).filter(t=>t?.area==='Producción'&&t.fecha===avanceEstado.fecha&&avTurnoCanon(t.turno)===avanceEstado.turno)
    .forEach(t=>(t.personal||[]).forEach(p=>{
      if(String(p?.linea||'').toUpperCase()===linea && validos.has(String(p?.asistencia||'').toUpperCase()) && p.nombre)
        nombres.add(String(p.nombre).trim().toLowerCase());
    }));
  return nombres.size;
}

function avIdParadaRegistro(recordId,cuadroIndex,key,index,p){
  return String(p?.id||`reg:${recordId||'legacy'}:${cuadroIndex}:${key}:${index}`);
}
function avParadasRegistroLinea(linea,hora,tipo,corteMs){
  const corte=corteMs||avCorteMs(hora,tipo),out=[];
  avRegistros().filter(r=>r.linea===linea).forEach(r=>{
    (typeof normalizarCuadros==='function'?normalizarCuadros(r):(r.cuadros||[])).forEach((q,qi)=>{
      const ini=avHoraMs(avanceEstado.fecha,q.horaInicio,avanceEstado.turno);
      if(ini&&corte&&ini>corte)return;
      [['paradasProgramadas','PROGRAMADA'],['paradasNoProgramadas','NO_PROGRAMADA']].forEach(([key,tipoParada])=>{
        (q[key]||[]).forEach((p,pi)=>{
          // Las filas automáticas del registro vienen de este mismo origen: no se duplican.
          if(p?.auto||p?.eliminada)return;
          if(!p?.descripcion||avNum(p.tiempoMin)<=0)return;
          out.push({
            id:avIdParadaRegistro(r.id,qi,key,pi,p),descripcion:p.descripcion,minutos:avNum(p.tiempoMin),estadoRegistro:r.estadoRegistro||'',
            tipo:tipoParada,causa:p.causa||'',motivoCat:p.motivoCat||'',detalle:p.detalle||'',equipo:p.equipo||'',maquina:p.maquina||p.equipo||'',observacion:p.observacion||p.observaciones||'',
            origen:'REGISTRO',recordId:r.id||'',cuadroIndex:qi,key,index:pi,paradaId:p.id||'',
            marca:q.marca||'',presentacion:q.presentacion||'',cuadroHoraInicio:q.horaInicio||''      // la parada es de la marca de su cuadro (paradas por marca, 16g)
          });
        });
      });
    });
  });
  return out;
}
/* Con corteMs (snapshot): se excluyen las paradas con hora de inicio posterior al corte y las que lo cruzan se recortan al corte
   (el detalle conserva la hora fin original en horaFinOriginal). Sin corteMs (edición en el modal) no se modifica nada. */
function avParadasOperativasLinea(linea,corteMs){
  const out=[];
  (avanceEstado.paradasOperativas||[]).filter(p=>
    p&&p.fecha===avanceEstado.fecha&&avTurnoCanon(p.turno)===avanceEstado.turno&&p.linea===linea&&!p.eliminada
  ).forEach(p=>{
    const e={...p,minutos:avNum(p.minutos),origen:'AVANCE'};
    if(corteMs&&p.horaInicio){
      const ini=avHoraMs(avanceEstado.fecha,p.horaInicio,avanceEstado.turno),fin=avHoraMs(avanceEstado.fecha,p.horaFin,avanceEstado.turno);
      if(ini&&ini>=corteMs)return;
      if(ini&&fin&&fin>ini&&fin>corteMs){e.horaFinOriginal=p.horaFin;e.horaFin=avHoraDesdeMs(corteMs);e.minutos=(corteMs-ini)/60000;}
    }
    out.push(e);
  });
  return out;
}
function avParadasLinea(linea,hora,tipo,corteMs){
  // Fuente común: registros de producción + eventos generales del turno.
  // Los eventos generales NO se copian a cada marca/cuadro y por ello no duplican minutos.
  return [...avParadasRegistroLinea(linea,hora,tipo,corteMs),...avParadasOperativasLinea(linea,corteMs)];
}
/* Agregar paradas NO depende de la hora: se puede aun con el turno terminado, con la ventana del supervisor cerrada o con el cierre ya generado
   (las paradas se olvidan o se confirman después). Solo exige el permiso de Avance y Cierre y no ser usuario de solo consulta. */
function avPuedeEditarParadas(){
  if(!state?.user||typeof tienePermiso!=='function'||!tienePermiso('avanceProduccion'))return false;
  if(typeof esUsuarioSoloConsulta==='function'&&esUsuarioSoloConsulta(state.user))return false;
  return true;
}
function avCierreGenerado(){return !!avanceEstado.snapshots?.some(s=>s.tipo==='CIERRE'&&s.fecha===avanceEstado.fecha&&s.turno===avanceEstado.turno);}
/* Botón «+ AGREGAR PARADAS» para quien no puede generar avances (fuera de su ventana) o ve un turno pasado. */
function avParadasTardiasHtml(){
  if(!avPuedeEditarParadas())return '';
  return `<div class="av-module-actions"><button class="btn btn-ghost" onclick="avAbrirParadas()">+ AGREGAR PARADAS</button><button class="btn btn-ghost" onclick="avAbrirObservaciones()">+ OBSERVACIONES</button><small class="small-muted" style="align-self:center">Se pueden agregar paradas de ${avEsc(avFechaBonita(avanceEstado.fecha))} · ${avEsc(avNombreTurnoPantalla(avanceEstado.turno))} aunque el turno ya haya terminado.</small></div>`;
}
function avIdParadaNueva(){return `avp_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;}
function avCatalogoMotivos(){
  const a=typeof PARADAS_PROGRAMADAS!=='undefined'?PARADAS_PROGRAMADAS:[];
  return [...new Set(a)].filter(Boolean);
}
function avTipoMotivo(descripcion,tipoActual){
  if(avCatalogoMotivos().includes(String(descripcion||'').trim()))return 'PROGRAMADA';
  return tipoActual==='PROGRAMADA'?'NO_PROGRAMADA':(tipoActual||'NO_PROGRAMADA');
}
async function avAbrirParadas(linea,fecha,turno,opc){
  opc=opc||{};
  try{const [ad,rd]=await Promise.all([avRef().get(),db.collection('sync').doc('records').get()]);avanceEstado.avancesUpdatedAt=avNum(ad.exists?ad.data().updatedAt:0);avanceEstado.recordsUpdatedAt=avNum(rd.exists?rd.data().updatedAt:0);if(ad.exists&&Array.isArray(ad.data().paradasOperativas))avanceEstado.paradasOperativas=ad.data().paradasOperativas;}catch(e){console.error('Leyendo versión de paradas:',e);}
  if(fecha)avanceEstado.fecha=fecha;
  if(turno)avanceEstado.turno=avTurnoCanon(turno);
  linea=linea||AVANCE_LINEAS[0];
  const existentes=avParadasLinea(linea,avHoraActual(),'AVANCE').map(p=>({...p,tipoOriginal:p.tipo||''}));
  // Paradas por marca: el cierre de las marcas del turno (glacial_69) define los tramos a los que se asigna cada parada.
  if(window.glacialCierreMarcas){try{await window.glacialCierreMarcas.cargar({linea,fecha:avanceEstado.fecha,turno:avanceEstado.turno});}catch(_){}}
  avanceEstado.paradasModal={
    linea,fecha:avanceEstado.fecha,turno:avanceEstado.turno,filas:existentes,
    baseAvancesUpdatedAt:avanceEstado.avancesUpdatedAt||0,
    baseRecordsUpdatedAt:avanceEstado.recordsUpdatedAt||0,
    guardando:false,error:'',soloPendientes:!!opc.pendientes
  };
  // «+ Parada a MARCA» (panel Cierre de turno): fila nueva con la marca ya elegida.
  if(opc.tramoId)avanceEstado.paradasModal.filas.push({id:avIdParadaNueva(),descripcion:'',minutos:0,tipo:'',tipoOriginal:'',causa:'',origen:'AVANCE',nueva:true,tramoId:String(opc.tramoId),asignacion:'MANUAL'});
  // «+ Parada» desde un cuadro de Nuevo registro sin Secuencia del turno: la parada lleva la marca del cuadro (35-autollenado la copia a ese cuadro).
  else if(opc.marca)avanceEstado.paradasModal.filas.push({id:avIdParadaNueva(),descripcion:'',minutos:0,tipo:'',tipoOriginal:'',causa:'',origen:'AVANCE',nueva:true,marca:String(opc.marca),presentacion:String(opc.presentacion||'')});
  avRenderParadasModal();
}
function avCambiarLineaParadas(linea){if(!avanceEstado.paradasModal)return;avanceEstado.paradasModal.linea=linea;avanceEstado.paradasModal.filas=avParadasLinea(linea,avHoraActual(),'AVANCE').map(p=>({...p,tipoOriginal:p.tipo||''}));avRenderParadasModal();}
function avCerrarParadas(){
  if(avanceEstado.paradasModal?.guardando)return;
  document.getElementById('av-paradas-modal')?.remove();
  avanceEstado.paradasModal=null;
  if(!document.querySelector('.av-float-modal.open,.av-detail-modal.open,.av-image-modal.open'))document.body.classList.remove('av-modal-open');
}
/* 2.1 C — Cambio de formato previsto por la planificación (66b) que aún no está registrado como parada de esta línea y turno. */
function avCambiosPorRegistrar(m){
  try{
    const S=window.glacialPlanificacion&&window.glacialPlanificacion.secuencia;
    if(!S||typeof S.cambiosPlanificados!=='function'||!m)return [];
    const plan=S.cambiosPlanificados(m.linea,m.fecha,m.turno);
    if(!plan.length)return [];
    const yaHay=(m.filas||[]).filter(p=>!p.eliminarSolicitado&&/cambio/i.test(String(p.descripcion||''))).length;
    return plan.slice(yaHay);                         // los primeros ya registrados no se vuelven a proponer
  }catch(_){return [];}
}
function avParadaCambioPlanificado(i){
  const m=avanceEstado.paradasModal;if(!m||m.guardando)return;
  const c=avCambiosPorRegistrar(m)[i];if(!c)return;
  m.filas.push({id:avIdParadaNueva(),descripcion:c.tipo==='marca'?'Cambio de marca':c.tipo==='marca y formato'?'Cambio de marca y formato':'Cambio de formato',minutos:c.minutos,tipo:'PROGRAMADA',tipoOriginal:'',causa:'',origen:'AVANCE',nueva:true});
  avRenderParadasModal();
}
function avCambioPlanificadoHtml(m,puedeEditar){
  const l=avCambiosPorRegistrar(m);
  if(!l.length)return '';
  return `<div class="av-paradas-note"><b>El plan prevé cambio de producto en esta línea:</b><ul style="margin:6px 0 0 16px;padding:0">${l.map((c,i)=>`<li>${avEsc(c.rotulo)} · ${avFmt(c.minutos)} min planificados ${puedeEditar?`<button type="button" class="btn btn-ghost btn-sm" onclick="avParadaCambioPlanificado(${i})" ${m.guardando?'disabled':''}>Agregar como parada programada</button>`:''}</li>`).join('')}</ul><small>Se agrega con los minutos del plan: ajústalos a los minutos reales antes de guardar.</small></div>`;
}
function avParadaAgregarFila(){
  const m=avanceEstado.paradasModal;if(!m||m.guardando)return;
  m.filas.push({id:avIdParadaNueva(),descripcion:'',minutos:0,tipo:'',tipoOriginal:'',causa:'',origen:'AVANCE',nueva:true});
  avRenderParadasModal();
}
/* Equipo que falló: solo cuando la causa es «Falla de máquina». sel = nombre del catálogo o '__otro__'; detalle = texto de «Otro equipo». */
function avEsFalla(p){return !!(p&&p.tipo==='NO_PROGRAMADA'&&window.glacialEquipos&&window.glacialEquipos.esFalla(p.causa));}
function avEquipoEstado(p){
  const d=window.glacialEquipos?window.glacialEquipos.descomponer(p.equipo):{sel:'',detalle:''};
  return {sel:p.equipoSel!==undefined?p.equipoSel:d.sel,detalle:p.equipoDetalle!==undefined?p.equipoDetalle:d.detalle};
}
function avParadaEquipo(i,parte,valor){
  const m=avanceEstado.paradasModal,p=m?.filas?.[i];if(!p||m.guardando||!window.glacialEquipos)return;
  const e=avEquipoEstado(p);
  if(parte==='sel')e.sel=valor;else e.detalle=valor;
  p.equipoSel=e.sel;p.equipoDetalle=e.detalle;
  p.equipo=window.glacialEquipos.componer(e.sel,e.detalle);
  if(parte==='sel')avRenderParadasModal();          // «Otro equipo» muestra u oculta el detalle; escribir el detalle no redibuja (conserva el cursor)
}
/* Catálogo de causas y motivos (37e): una parada NO programada nueva o tocada usa causa › motivo › detalle; las antiguas conservan su texto libre. */
function avCat(){return window.glacialMotivosParada||null;}
function avUsaCatalogo(p){return !!(p&&p.tipo==='NO_PROGRAMADA'&&avCat()&&(p.motivoCat||p.nueva||p.catTocada));}
function avHoraTxt(ms){const d=new Date(ms);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}
function avVentanaTurno(fecha,turno){
  const bl=avBloquesCfg()[turno==='NOCHE'?'noche':'diaInter'];
  const a=avHoraMs(fecha,bl.inicio,turno);let b=avHoraMs(fecha,bl.fin,turno);
  if(a&&b&&b<=a)b+=86400000;
  return {ini:a,fin:b,txt:bl.inicio+' - '+bl.fin};
}
/* Ventana donde se aceptan las paradas del turno. El DÍA + Intermedio termina a las 19:00, pero la planta sigue hasta que arranca la Noche (21:00): una parada
   que cruza las 19:00 o se registra después se acepta hasta el inicio de la Noche. La Noche termina cuando empieza el Día (sin franja), así que no se amplía. */
function avVentanaParadas(fecha,turno){
  const w=avVentanaTurno(fecha,turno);
  if(turno==='NOCHE'||!w.ini||!w.fin)return w;
  const cfg=avBloquesCfg(),sig=avHoraMs(fecha,cfg.noche.inicio,'NOCHE');
  if(!sig||sig<=w.fin)return w;
  const d=new Date(sig);
  return {ini:w.ini,fin:sig,txt:w.txt.split(' - ')[0]+' - '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
}
/* Hora de fin = hora de inicio + minutos. */
function avHoraFinCalculada(m,p){
  const a=avHoraMs(m.fecha,p.horaInicio,m.turno);
  return a&&avNum(p.minutos)>0?avHoraTxt(a+Math.round(avNum(p.minutos))*60000):'';
}
/* Error legible o '' para una parada con catálogo: causa, motivo, detalle («Otro» pide 10 caracteres). La hora de inicio es OPCIONAL para cualquier duración; si se escribe debe caer dentro del turno. */
function avValidarCatalogoParada(m,p){
  const err=avCat().validar(p.causa,p.motivoCat,p.detalle);
  if(err)return err;
  if(p.origen==='REGISTRO')return '';                      // Nuevo registro no tiene hora de inicio en este modal
  if(!p.horaInicio)return '';                                // sin hora: vale la duración en minutos (no se inventa un horario)
  const w=avVentanaParadas(m.fecha,m.turno),a=avHoraMs(m.fecha,p.horaInicio,m.turno),b=a+Math.round(avNum(p.minutos))*60000;
  if(a<w.ini||b>w.fin)return 'la parada ('+p.horaInicio+' + '+avFmt(p.minutos)+' min) cae fuera del turno ('+w.txt+').';
  return '';
}
/* Duración e intervalo: la DURACIÓN en minutos es el dato principal y la hora de inicio/fin es opcional. Con inicio y fin, el intervalo (con cruce de
   medianoche) debe medir lo mismo que los minutos: si no coincide se pide corregir uno; nunca se sobrescribe lo escrito. Fin sin inicio no se acepta. */
function avValidarDuracionIntervalo(m,p){
  const min=Number(p.minutos);
  if(!Number.isFinite(min)||min<=0)return 'indica la duración en minutos (mayor que 0).';
  if(p.horaFin&&!p.horaInicio)return 'si escribes la hora de fin, escribe también la de inicio (o borra la de fin).';
  if(p.horaInicio&&p.horaFin){
    const a=avHoraMs(m.fecha,p.horaInicio,m.turno);let b=avHoraMs(m.fecha,p.horaFin,m.turno);
    if(!a||!b)return 'las horas de inicio y fin no son válidas.';
    if(b<=a)b+=86400000;
    const dur=Math.round((b-a)/60000);
    if(Math.abs(dur-min)>0.5)return 'la duración ('+avFmt(min)+' min) no coincide con el intervalo '+p.horaInicio+'–'+p.horaFin+' ('+avFmt(dur)+' min). Corrige uno de los dos.';
  }
  return '';
}
/* Fila de una parada antigua (texto libre): pasa a causa › motivo › detalle del catálogo; el texto anterior queda como detalle. */
function avParadaUsarCatalogo(i){
  const m=avanceEstado.paradasModal,p=m?.filas?.[i];if(!p||m.guardando||!avCat())return;
  p.catTocada=true;p.motivoCat='';p.detalle=p.detalle||String(p.descripcion||'');p.descripcion='';
  avRenderParadasModal();
}
function avBloqueMotivoHtml(i,p,m,puedeEditar,causas){
  if(avUsaCatalogo(p)){
    const C=avCat(),dis=m.guardando||!puedeEditar?'disabled':'',min=C.detalleMin(p.causa);
    return `<div class="av-parada-causa"><label>Causa</label><select onchange="avParadaCampo(${i},'causa',this.value)" ${dis}>${C.opcionesCausa(p.causa)}</select></div>
    <div class="av-parada-motivo"><label>Motivo</label><select onchange="avParadaCampo(${i},'motivoCat',this.value)" ${dis}>${C.opcionesMotivo(p.causa,p.motivoCat)}</select></div>
    <div class="av-parada-motivo"><label>Detalle ${min?'(obligatorio, mínimo '+min+' caracteres)':'(opcional)'}</label><input type="text" maxlength="120" value="${avEsc(p.detalle||'')}" oninput="avParadaCampo(${i},'detalle',this.value)" ${dis}></div>`;
  }
  return `<div class="av-parada-motivo"><label>Motivo de parada</label><input ${p.tipo==='PROGRAMADA'?'list="av-paradas-catalogo"':''} value="${avEsc(p.descripcion||'')}" placeholder="${p.tipo==='NO_PROGRAMADA'?'Ej. Calibración envasadora':'Elige del catálogo o escribe'}" oninput="avParadaCampo(${i},'descripcion',this.value)" ${m.guardando||!puedeEditar?'disabled':''}></div>
    ${p.tipo==='NO_PROGRAMADA'?`<div class="av-parada-causa"><label>Causa</label><select onchange="avParadaCampo(${i},'causa',this.value)" ${m.guardando||!puedeEditar?'disabled':''}><option value="">Seleccionar…</option>${causas.map(c=>`<option value="${avEsc(c)}" ${p.causa===c?'selected':''}>${avEsc(c)}</option>`).join('')}</select></div>`:''}`+(p.tipo==='NO_PROGRAMADA'&&avCat()&&m&&!m.guardando&&puedeEditar?`<div class="av-parada-motivo"><button type="button" class="btn btn-ghost" onclick="avParadaUsarCatalogo(${i})">Usar causa y motivo del catálogo</button></div>`:'');
}
function avParadaCampo(i,campo,valor){
  const m=avanceEstado.paradasModal,p=m?.filas?.[i];if(!p||m.guardando)return;
  p[campo]=campo==='minutos'?Number(valor||0):valor;
  if(campo==='motivoCat'||campo==='detalle'){      // el detalle no redibuja: conserva el cursor
    p.catTocada=true;
    if(avCat())p.descripcion=avCat().componerDescripcion(p.motivoCat,p.detalle);
    return;
  }
  if(campo==='causa'){
    if(avCat()&&p.tipo==='NO_PROGRAMADA'){
      // Al cambiar la causa el motivo se vuelve a elegir (si la causa tiene un solo motivo activo, queda elegido).
      p.catTocada=true;
      const ms=avCat().motivosDe(valor);
      p.motivoCat=ms.length===1?ms[0]:(ms.some(n=>n===p.motivoCat)?p.motivoCat:'');
      p.descripcion=avCat().componerDescripcion(p.motivoCat,p.detalle);
    }
    // El equipo solo existe para «Falla de máquina»: al cambiar la causa se limpia y la fila se vuelve a dibujar.
    if(!window.glacialEquipos||!window.glacialEquipos.esFalla(valor)){p.equipo='';delete p.equipoSel;delete p.equipoDetalle;}
    avRenderParadasModal();
    return;
  }
  if(campo==='tipo'){
    if(valor==='PROGRAMADA'){p.causa='';p.equipo='';delete p.equipoSel;delete p.equipoDetalle;p.motivoCat='';p.detalle='';p.catTocada=false;}
    else if(valor==='NO_PROGRAMADA'&&avCat()){p.catTocada=true;p.motivoCat='';p.detalle='';p.descripcion='';}
    // El tipo cambia la estructura de la fila (muestra/oculta Causa),
    // por eso solo en este caso es necesario volver a dibujar el modal.
    avRenderParadasModal();
    return;
  }
  // Motivo y minutos se actualizan SIN reconstruir el modal.
  // Así el input conserva foco/cursor mientras el supervisor escribe.
  if(campo==='minutos'){
    avActualizarTotalParadasModal();
    if(p.horaInicio&&avUsaCatalogo(p)&&p.origen!=='REGISTRO'){      // con hora de inicio y minutos, la hora de fin se calcula sola
      p.horaFin=avHoraFinCalculada(m,p);
      const el=document.getElementById('av-hfin-'+i);if(el)el.value=p.horaFin;
    }
  }
}
/* Hora de inicio/fin opcional: con ambas, los minutos se calculan y la parada
   se fusiona por intervalo con las registradas por botón (sin contar doble). */
function avParadaHora(i,campo,valor){
  const m=avanceEstado.paradasModal,p=m?.filas?.[i];if(!p||m.guardando)return;
  p[campo]=valor||'';
  if(campo==='horaInicio'&&p.horaInicio&&avNum(p.minutos)>0&&avUsaCatalogo(p)){
    p.horaFin=avHoraFinCalculada(m,p);                // hora de inicio + minutos = hora de fin
  }else if(p.horaInicio&&p.horaFin&&avNum(p.minutos)<=0){      // solo se completa la duración vacía; una duración ya escrita no se pisa (se valida al guardar)
    const a=avHoraMs(m.fecha,p.horaInicio,m.turno),b=avHoraMs(m.fecha,p.horaFin,m.turno);
    const fin=b<=a?b+86400000:b;
    p.minutos=Math.max(0,Math.round((fin-a)/60000));
  }
  avRenderParadasModal();
}
/* Paradas ya registradas por los botones PAUSA PROGRAMADA / DETENER LÍNEA. */
function avParadasBotonModal(m){
  if(typeof calcularTiemposLinea!=='function')return [];
  try{return calcularTiemposLinea(m.linea,m.turno,m.fecha).detalle||[];}catch(_){return [];}
}
function avParadasBotonHtml(m){
  const lista=avParadasBotonModal(m);
  if(!lista.length)return '';
  return `<div class="av-paradas-note"><b>Historial del semáforo (Producción Actual)</b> — solo informativo: DETENER/PAUSA son el estado de la línea y NO son paradas oficiales ni se suman al total. Registra aquí las paradas que deban contar:
    <ul style="margin:6px 0 0 16px;padding:0">${lista.map(p=>`<li>${avEsc(p.motivo)} · ${avHoraDesdeMs(p.inicio)}–${p.abierta?'abierta':avHoraDesdeMs(p.fin)} · ${avFmt(Math.round(p.minutos))} min · ${p.clasif==='PROGRAMADA'?'Programada':'No programada'}</li>`).join('')}</ul></div>`;
}
/* Avisa los motivos que ya existen por botón en el turno (no se suman dos veces). */
/* Los botones del semáforo ya no son paradas oficiales: no existe duplicado con ellos (se cuenta solo lo registrado aquí). */
function avDuplicadosConBoton(m,filas){return [];}
/* ---------- PARADAS POR MARCA (tramo) · 16g-paradas-tramo.js + 16f-cierre-marcas.js ----------
   Cada parada pertenece a una marca de la «Secuencia del turno»: por su hora de inicio (AUTO) o elegida a mano (MANUAL). Sin hora y sin marca queda
   PENDIENTE (aviso amarillo; bloquea «Enviar cierre de turno»). Si cruza la hora de corte se parte en dos (aviso azul). */
function avTramosModal(m){
  const PT=window.glacialParadasTramo,CM=window.glacialCierreMarcas;
  if(!PT||!CM||!m)return null;
  try{const x=CM.tramosTurno({linea:m.linea,fecha:m.fecha,turno:m.turno});return x.V&&x.V.length?{PT,V:x.V,c:{linea:m.linea,fecha:m.fecha,turno:m.turno}}:null;}catch(_){return null;}
}
const avNormProd=t=>String(t==null?'':t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[\s_]+/g,' ').trim();
function avMismoProducto(a,b){return avNormProd(a.marca)===avNormProd(b.marca)&&avNormProd(a.presentacion)===avNormProd(b.presentacion);}
/* Paletas con unidades de la línea, fecha y turno del modal de paradas. */
function avPaletasModal(m){
  const ps=typeof loadPaletas==='function'?loadPaletas():(typeof _paletasCache!=='undefined'?_paletasCache:[]);
  return (ps||[]).filter(p=>p&&!p.eliminado&&p.linea===m.linea&&p.fecha===m.fecha&&avTurnoCanon(p.turno)===m.turno&&p.marca&&(avNum(p.totalUnidades)>0||avNum(p.paletas)>0));
}
function avFormatoFilaHtml(i,p,m,puedeEditar){
  if(p.origen!=='AVANCE')return '';
  const F=avFormatosModal(m);if(F.T||F.n<2)return '';
  const dis=m.guardando||!puedeEditar?'disabled':'';
  const botones=F.productos.map((t,k)=>{const sel=!!p.marca&&avMismoProducto(t,p);
    return `<button type="button" class="av-tramo-btn ${sel?'sel':''}" onclick="avParadaProducto(${i},${k})" ${dis} aria-pressed="${sel}"><b>${sel?'✓ ':''}${avEsc(avNombreMarca(t.marca))} ${avEsc(avPresentacion(m.linea,t.marca,t.presentacion))}</b></button>`;}).join('');
  const nota=p.marca?'<small class="av-tramo-nota">✋ Elegida a mano</small>':p.horaInicio?`<small class="av-tramo-nota">🕘 Por la hora ${avEsc(p.horaInicio)}: la marca que estaba en producción</small>`:`<div class="av-tramo-aviso">Sin hora: elige la marca. ${avEsc(p.descripcion||'Parada')}${avNum(p.minutos)?' · '+avFmt(p.minutos)+' min':''}</div>`;
  return `<div class="av-parada-tramo"><label>Marca (formato) *</label><div class="av-tramo-btns">${botones}</div>${nota}</div>`;
}
function avParadaProducto(i,k){
  const m=avanceEstado.paradasModal,p=m?.filas?.[i];if(!p||m.guardando)return;
  const t=(avFormatosModal(m).productos||[])[k];if(!t)return;
  if(p.marca&&avMismoProducto(t,p)){delete p.marca;delete p.presentacion;}else{p.marca=t.marca;p.presentacion=t.presentacion;}
  avRenderParadasModal();
}
function avTramoFilaHtml(i,p,m,puedeEditar){
  const T=avTramosModal(m);if(!T)return avFormatoFilaHtml(i,p,m,puedeEditar);
  const {PT,V,c}=T;
  if(p.origen==='REGISTRO'){const r=PT.tramoDeParada(p,V,c);return `<div class="av-parada-tramo"><label>Marca (tramo)</label><small>${r.i>=0?avEsc(V[r.i].marca+' '+avPresentacion(m.linea,V[r.i].marca,V[r.i].presentacion)):avEsc((p.marca||'—')+' '+avPresentacion(m.linea,p.marca,p.presentacion))} · de su cuadro en Nuevo registro</small></div>`;}
  const r=PT.tramoDeParada(p,V,c),dis=m.guardando||!puedeEditar?'disabled':'';
  // Una marca «en espera» que YA tiene paletas en el turno también se ofrece: se produjo aunque nadie cerró la marca anterior (PET2 27/11/2026: Scala → Scala Gas sin «Cerrar marca»).
  const P=avPaletasModal(m),conPaletas=t=>P.some(x=>avMismoProducto(x,t));
  const botones=V.filter(t=>t.estado!=='espera'||conPaletas(t)||r.i===t.i).map(t=>{
    const sel=r.i===t.i,rango=t.estado==='espera'?'con paletas registradas':`${PT.hhmm(t.inicioMs)||'—'}–${t.abierto?'ahora':PT.hhmm(t.finMs)}`;
    const est=t.estado==='cerrado'?'cerrada':t.estado==='espera'?'falta cerrar la marca anterior':'en curso';
    return `<button type="button" class="av-tramo-btn ${sel?'sel':''}" onclick="avParadaTramo(${i},'${avEsc(String(t.id))}')" ${dis} aria-pressed="${sel}"><b>${sel?'✓ ':''}${avEsc(t.marca)} ${avEsc(avPresentacion(m.linea,t.marca,t.presentacion))}</b><small>${rango} · ${est}</small></button>`;
  }).join('');
  // Marcas con paletas que no están en la programación del turno: no tienen tramo, se avisa cómo asignarles paradas.
  const fuera=[];P.forEach(x=>{if(!V.some(t=>avMismoProducto(x,t))&&!fuera.some(y=>avMismoProducto(x,y)))fuera.push(x);});
  const avisoFuera=fuera.length?`<small class="av-tramo-fuera">⚠ También se produjo ${fuera.map(x=>'<b>'+avEsc(x.marca+' '+avPresentacion(m.linea,x.marca,x.presentacion))+'</b>').join(', ')} (fuera de programación). Para asignarle paradas, agrégala en la Programación de este turno.</small>`:'';
  let nota='';
  if(r.asignacion==='AUTO')nota=`<small class="av-tramo-nota">🕘 Elegida sola por la hora de inicio ${avEsc(p.horaInicio)}</small>`;
  else if(r.asignacion==='MANUAL')nota='<small class="av-tramo-nota">✋ Elegida a mano</small>';
  else nota=`<div class="av-tramo-aviso">Sin hora: elige la marca a mano. ${avEsc(p.descripcion||'Parada')}${avNum(p.minutos)?' · '+avFmt(p.minutos)+' min':''} → <b>[ Elegir marca ▾ ]</b></div>`;
  let corte='';
  if(r.porHora){const partes=PT.partirEnCorte({...p,id:p.id||'x'},V,r.i,c);if(partes.length>1)corte=`<div class="av-tramo-corte">✂ Cruza el corte (${avEsc(partes[1].horaInicio)}): ${avEsc(p.descripcion||'Parada')} · ${avEsc(p.horaInicio)} – ${avEsc(PT.hhmm(PT.hms(c.fecha,p.horaInicio,c.turno)+avNum(p.minutos)*60000))} · ${avFmt(p.minutos)} min<br>→ <b>${partes.map(x=>avEsc(V[x.i].marca)+' '+avFmt(x.minutos)+' min').join(' + ')}</b> (enlazadas, total igual)</div>`;}
  return `<div class="av-parada-tramo"><label>Marca (tramo) *</label><div class="av-tramo-btns">${botones}</div>${avisoFuera}${nota}${corte}</div>`;
}
/* 14/12/2026 (PET2 1 L + 625 ml): con MÁS DE UN FORMATO en el turno (tamaño o tipo de agua) cada parada de Avance debe tener su marca;
   antes, sin hora ni marca, quedaba en el primer formato (1 L) aunque fuera del otro. */
/* Productos del turno (programados o con paletas), uno por marca+presentación: el selector de marca cuando el turno NO tiene
   «Secuencia del turno» (PET2 14/12/2026: sin secuencia no salía ningún botón para elegir la marca). */
function avProductosTurnoModal(m){
  const ps=typeof loadProgramaciones==='function'?loadProgramaciones():(typeof _programacionesCache!=='undefined'?_programacionesCache:[]);
  const out=[];
  [...(ps||[]).filter(p=>p&&p.linea===m.linea&&p.fecha===m.fecha&&avTurnoCanon(p.turno)===m.turno&&p.marca&&p.estadoOperacion?.estado!=='CANCELADA'),...avPaletasModal(m)]
    .forEach(p=>{if(!out.some(x=>avMismoProducto(x,p)))out.push({marca:p.marca,presentacion:p.presentacion||''});});
  return out;
}
const avClaveFormatoProducto=t=>avClaveFormatoPresentacion(t.presentacion)+'|'+avTipoAgua(t.marca);
function avFormatosModal(m){
  const T=avTramosModal(m);
  if(T)return {T,n:new Set(T.V.map(avClaveFormatoProducto)).size,productos:null};
  const productos=avProductosTurnoModal(m);
  return {T:null,n:new Set(productos.map(avClaveFormatoProducto)).size,productos};
}
function avParadasSinFormatoModal(m,activas){
  const F=avFormatosModal(m);if(F.n<2)return [];
  if(!F.T)return (activas||m.filas.filter(p=>!p.eliminarSolicitado)).filter(p=>p.origen==='AVANCE'&&!p.horaInicio&&!(p.marca&&F.productos.some(t=>avMismoProducto(t,p))));
  // Ya tiene formato si su marca guardada es de la secuencia del turno, o si el tramo sale por la hora o elegido a mano.
  const conMarca=p=>p.marca&&p.presentacion&&F.T.V.some(t=>avMismoProducto(t,p));
  return (activas||m.filas.filter(p=>!p.eliminarSolicitado)).filter(p=>p.origen==='AVANCE'&&!conMarca(p)&&F.T.PT.tramoDeParada(p,F.T.V,F.T.c).i<0);
}
function avParadaTramo(i,id){
  const m=avanceEstado.paradasModal,p=m?.filas?.[i];if(!p||m.guardando)return;
  const T=avTramosModal(m);
  // Si la hora ya lleva a esa marca, queda automática (sigue a la hora); si no, a mano (queda constancia).
  const auto=T&&p.horaInicio?T.PT.tramoDeParada({...p,asignacion:'',tramoId:''},T.V,T.c):null;
  if(auto&&auto.asignacion==='AUTO'&&auto.i>=0&&String(T.V[auto.i].id)===String(id)){p.tramoId='';p.asignacion='AUTO';}
  else{p.tramoId=String(id);p.asignacion='MANUAL';}
  avRenderParadasModal();
}
function avTotalesPorMarcaHtml(m){
  const T=avTramosModal(m);if(!T)return '';
  const A=T.PT.asignar(m.filas.filter(p=>!p.eliminarSolicitado).map((p,k)=>({...p,id:p.id||('f'+k)})),T.V,T.c);
  const partes=T.V.map((t,k)=>({t,min:A.porTramo[k].reduce((s,x)=>s+avNum(x.minutos),0)})).filter(x=>x.min>0).map(x=>`${avEsc(x.t.marca)}: <b>${avFmt(x.min)} min</b>`);
  const pend=A.pendientes.reduce((s,x)=>s+avNum(x.minutos),0);
  return partes.length||pend?`<small style="display:block">${partes.join(' · ')}${pend?` · <span style="color:#8a5a00">Sin marca: <b>${avFmt(pend)} min</b></span>`:''}</small>`:'';
}
/* Constancia en glacial_70 (asignación, partición y paradas olvidadas en marcas cerradas). Va por la cola de 16g: sin conexión se reintenta y no duplica. */
function avRegistrarTramosParadas(m,operativas,previas){
  const PT=window.glacialParadasTramo,CM=window.glacialCierreMarcas;if(!PT||!CM)return;
  const c={linea:m.linea,fecha:m.fecha,turno:m.turno};
  try{PT.estado.operativas=operativas;}catch(_){}
  const M=CM.modelo(c);if(!M.V||!M.V.length)return;
  const delTurno=operativas.filter(p=>p&&!p.eliminada&&p.fecha===m.fecha&&avTurnoCanon(p.turno)===m.turno&&p.linea===m.linea);
  const ids=new Set(delTurno.map(p=>p.id));
  delTurno.forEach(p=>{
    const r=PT.tramoDeParada(p,M.V,c);
    if(r.porHora){const partes=PT.partirEnCorte(p,M.V,r.i,c);if(partes.length>1){PT.encolar('parada_tramo_partir',PT.payloadPartir(c,p,partes,M.V,{evento:PT.uuid()}));return;}}
    const t=r.i>=0?M.V[r.i]:null;
    PT.encolar('parada_tramo_asignar',PT.payloadAsignar(c,{...p,asignacion:r.asignacion},t,{evento:PT.uuid(),resumen:t&&t.estado==='cerrado'?CM.resumenPayload(M.R[r.i]):undefined}));
  });
  (previas||[]).filter(p=>p&&!ids.has(p.id)).forEach(p=>PT.encolar('parada_tramo_asignar',{...PT.payloadAsignar(c,p,null,{evento:PT.uuid()}),eliminada:true}));
}
/* Una sola parada (27/11/2026): si el supervisor guardó paradas desde «Nuevo registro», el registro abierto toma lo guardado sin esperar:
   · las paradas de Nuevo registro editadas en el formulario se copian al borrador (si no, el guardado del borrador las pisaría);
   · las de Avance se copian solas a su cuadro (35-autollenado) y se vuelve a dibujar. */
function avParadasAlRegistroAbierto(resultado){
  if(typeof draft==='undefined'||!draft||typeof state==='undefined'||state.currentTab!=='nuevo')return;
  if(resultado&&Array.isArray(resultado.records)&&draft.id){
    const g=resultado.records.find(r=>r&&r.id===draft.id);
    if(g&&Array.isArray(g.cuadros)&&Array.isArray(draft.cuadros))g.cuadros.forEach((q,i)=>{const d=draft.cuadros[i];if(d&&q){d.paradasProgramadas=JSON.parse(JSON.stringify(q.paradasProgramadas||[]));d.paradasNoProgramadas=JSON.parse(JSON.stringify(q.paradasNoProgramadas||[]));}});
  }
  if(typeof autollenarRegistro==='function')autollenarRegistro();
  if(typeof renderFormTab==='function')renderFormTab();
  if(typeof programarGuardadoAutomaticoReporte==='function')programarGuardadoAutomaticoReporte();
}
function avParadaQuitar(i){
  const m=avanceEstado.paradasModal,p=m?.filas?.[i];if(!p||m.guardando)return;
  if(p.origen==='REGISTRO')p.eliminarSolicitado=true;
  else m.filas.splice(i,1);
  avRenderParadasModal();
}
/* Aviso (no bloquea): la suma de minutos supera la duración del turno. */
function avAvisoTotalParadas(m,total){
  try{
    const w=avVentanaTurno(m.fecha,m.turno),dur=w&&w.ini&&w.fin?Math.round((w.fin-w.ini)/60000):0;
    return dur>0&&total>dur?'Revisa: el total ('+avFmt(total)+' min) supera la duración del turno ('+avFmt(dur)+' min).':'';
  }catch(_){return '';}
}
function avActualizarTotalParadasModal(){
  const m=avanceEstado.paradasModal,total=(m?.filas||[]).filter(p=>!p.eliminarSolicitado).reduce((a,p)=>a+avNum(p.minutos),0);
  const e=document.getElementById('av-paradas-total');if(e)e.textContent=`${avFmt(total)} min`;
  const w=document.getElementById('av-paradas-aviso-total');if(w)w.textContent=m?avAvisoTotalParadas(m,total):'';
}
function avRenderParadasModal(){
  avInstalarEstilos();const m=avanceEstado.paradasModal;if(!m)return;
  let modal=document.getElementById('av-paradas-modal');if(!modal){modal=document.createElement('div');modal.id='av-paradas-modal';modal.className='av-paradas-modal';document.body.appendChild(modal);}
  const opciones=avCatalogoMotivos().map(x=>`<option value="${avEsc(x)}"></option>`).join('');
  const causas=(typeof CAUSAS_PARADA_NO_PROGRAMADA!=='undefined'?CAUSAS_PARADA_NO_PROGRAMADA:[]);
  const total=m.filas.filter(p=>!p.eliminarSolicitado).reduce((a,p)=>a+avNum(p.minutos),0);
  const puedeEditar=avPuedeEditarParadas();
  modal.innerHTML=`<div class="av-paradas-dialog"><header><div><small>REGISTRO SIMPLE DE PARADAS</small><h2>Agregar paradas</h2><p>${avFechaBonita(m.fecha)} · ${avEsc(m.turno)}</p><select class="av-paradas-linea" onchange="avCambiarLineaParadas(this.value)">${AVANCE_LINEAS.map(l=>`<option value="${l}" ${m.linea===l?'selected':''}>${AVANCE_NOMBRES[l]||l}</option>`).join('')}</select></div><button onclick="avCerrarParadas()" ${m.guardando?'disabled':''}>✕</button></header>
  <div class="av-paradas-body"><datalist id="av-paradas-catalogo">${opciones}</datalist>
  <div class="av-paradas-note">Selecciona primero si la parada es <b>Programada</b> o <b>No programada</b>. Las paradas de <b>Nuevo registro</b> y <b>Avance/Cierre</b> se muestran juntas y no se copian a todas las marcas.</div>
  ${avFormatosModal(m).n>1?`<div class="av-paradas-note av-paradas-formatos" style="background:#fff7e0;border-color:#e8c56a">Esta línea tuvo <b>${avFormatosModal(m).n} formatos</b> en el turno: en cada parada elige la <b>marca</b> (o pon la hora «Desde»). Sin marca no se puede guardar.</div>`:''}
  ${avParadasBotonHtml(m)}
  ${avCambioPlanificadoHtml(m,puedeEditar)}
  ${!puedeEditar?`<div class="av-paradas-note"><b>Modo consulta:</b> tu usuario no tiene permiso para agregar paradas.</div>`:''}
  ${puedeEditar&&avCierreGenerado()?`<div class="av-paradas-note"><b>El cierre de este turno ya se generó.</b> Las paradas que agregues se guardan, pero el cierre existente no cambia: después usa <b>REGENERAR CIERRE</b> para que las incluya.</div>`:''}
  ${window.glacialCorreccionParadas&&window.glacialCorreccionParadas.puede()?`<div class="av-paradas-note"><button type="button" class="btn btn-ghost" onclick="glacialCorreccionParadas.abrirAvance()" ${m.guardando?'disabled':''}>Corregir asignación</button> Pasa paradas ya registradas a otra línea (con motivo y constancia).</div>`:''}
  ${m.error?`<div class="av-paradas-error">${avEsc(m.error)}</div>`:''}
  <div class="av-paradas-list">${m.filas.map((p,i)=>p.eliminarSolicitado?'':`<div class="av-parada-row ${p.tipo==='NO_PROGRAMADA'?'is-np':'is-p'}">
    <div class="av-parada-tipo"><label>Tipo de parada</label><select onchange="avParadaCampo(${i},'tipo',this.value)" ${m.guardando||!puedeEditar?'disabled':''}>
      <option value="" ${!p.tipo?'selected':''}>Seleccionar…</option>
      <option value="PROGRAMADA" ${p.tipo==='PROGRAMADA'?'selected':''}>Programada</option>
      <option value="NO_PROGRAMADA" ${p.tipo==='NO_PROGRAMADA'?'selected':''}>No programada</option>
    </select></div>
    ${avBloqueMotivoHtml(i,p,m,puedeEditar,causas)}
    ${avEsFalla(p)?(()=>{const e=avEquipoEstado(p),dis=m.guardando||!puedeEditar?'disabled':'';return `<div class="av-parada-equipo"><label>Equipo que falló (obligatorio)</label><select onchange="avParadaEquipo(${i},'sel',this.value)" ${dis}>${window.glacialEquipos.opciones(m.linea,p.equipo)}</select>${e.sel==='__otro__'?`<input type="text" maxlength="80" value="${avEsc(e.detalle)}" placeholder="Detalle del equipo (mínimo 5 caracteres)" oninput="avParadaEquipo(${i},'detalle',this.value)" ${dis}>`:''}</div>`;})():''}
    ${avTramoFilaHtml(i,p,m,puedeEditar)}
    <div class="av-parada-min"><label>Minutos</label><input type="number" min="1" step="1" value="${avNum(p.minutos)||''}" oninput="avParadaCampo(${i},'minutos',this.value)" onchange="avRenderParadasModal()" ${m.guardando||!puedeEditar?'disabled':''}></div>
    ${p.origen==='REGISTRO'?'':`<div class="av-parada-min"><label>${avUsaCatalogo(p)?'Hora de inicio (opc.)':'Desde (opc.)'}</label><input type="time" value="${avEsc(p.horaInicio||'')}" onchange="avParadaHora(${i},'horaInicio',this.value)" ${m.guardando||!puedeEditar?'disabled':''}></div>
    <div class="av-parada-min"><label>${avUsaCatalogo(p)?'Hasta (opc.; se calcula)':'Hasta (opc.)'}</label><input type="time" id="av-hfin-${i}" value="${avEsc(p.horaFin||'')}" onchange="avParadaHora(${i},'horaFin',this.value)" ${m.guardando||!puedeEditar?'disabled':''}></div>`}
    <button class="av-parada-remove" title="Quitar fila" onclick="avParadaQuitar(${i})" ${m.guardando||!puedeEditar?'disabled':''}>✕</button>
    <small>${p.origen==='REGISTRO'?'Origen: Nuevo registro':'Origen: Avance/Cierre'}${p.tipo?` · ${p.tipo==='PROGRAMADA'?'Programada':'No programada'}`:''}</small>
  </div>`).join('')||'<p class="small-muted">Sin paradas. Usa “+ Agregar otra”.</p>'}</div>
  <button class="btn btn-ghost av-parada-add" onclick="avParadaAgregarFila()" ${m.guardando||!puedeEditar?'disabled':''}>+ Agregar otra</button></div>
  <footer><div>Total de minutos <strong id="av-paradas-total">${avFmt(total)} min</strong>${avTotalesPorMarcaHtml(m)}<small id="av-paradas-aviso-total" style="display:block;color:#8a5a00">${avEsc(avAvisoTotalParadas(m,total))}</small></div><div><button class="btn btn-ghost" onclick="avCerrarParadas()" ${m.guardando?'disabled':''}>Cancelar</button><button class="btn btn-primary" onclick="avGuardarParadasModal()" ${m.guardando||!puedeEditar?'disabled':''}>${m.guardando?'Guardando…':'Guardar paradas'}</button></div></footer></div>`;
  modal.classList.add('open');document.body.classList.add('av-modal-open');
}
function avBuscarParadaRegistro(records,p){
  const ri=records.findIndex(r=>r?.id===p.recordId);if(ri<0)return null;
  const r=records[ri],cuadros=Array.isArray(r.cuadros)?r.cuadros:[];
  const q=cuadros[p.cuadroIndex];if(!q||!Array.isArray(q[p.key]))return null;
  let pi=p.paradaId?q[p.key].findIndex(x=>x?.id===p.paradaId):-1;
  if(pi<0)pi=p.index;
  if(pi<0||!q[p.key][pi])return null;
  return {r,q,pi,item:q[p.key][pi]};
}
/* ---------- Observaciones por línea (28/11/2026) ---------- */
async function avAbrirObservaciones(lineaFoco){
  try{const ad=await avRef().get();const d=ad.exists?ad.data():{};avanceEstado.observacionesOperativas=Array.isArray(d.observacionesOperativas)?d.observacionesOperativas:[];}catch(e){console.warn('Leyendo observaciones:',e&&e.message||e);}
  document.getElementById('av-obs-modal')?.remove();
  const m=document.createElement('div');m.id='av-obs-modal';m.className='av-paradas-modal open';
  const actual=l=>{const o=(avanceEstado.observacionesOperativas||[]).find(x=>x&&x.linea===l&&x.fecha===avanceEstado.fecha&&avTurnoCanon(x.turno)===avTurnoCanon(avanceEstado.turno));return o?{texto:o.texto||'',por:o.actualizadoPor||'',en:o.actualizadoEn||0}:{texto:'',por:'',en:0};};
  const fila=l=>{const a=actual(l);return `<label class="av-obs-fila" style="display:grid;gap:4px;padding:10px;background:#fff;border:1px solid #d7e3eb;border-radius:8px"><b style="color:#033350">${avEsc(AVANCE_NOMBRES[l]||l)}</b>
    <textarea data-av-obs="${avEsc(l)}" rows="2" maxlength="500" placeholder="Ej.: se esperó insumos de Almacén 20 min; cambio de bobina más lento" style="width:100%;box-sizing:border-box;padding:9px;border:1px solid #cfdbe3;border-radius:6px;font:inherit;min-height:56px">${avEsc(a.texto)}</textarea>
    ${a.por?`<small style="color:#5F7280">Última edición: ${avEsc(a.por)}${a.en?' · '+avEsc(new Date(a.en).toLocaleTimeString('es-PE',{timeZone:'America/Lima',hour:'2-digit',minute:'2-digit'})):''}</small>`:''}</label>`;};
  m.innerHTML=`<div class="av-paradas-dialog" role="dialog" aria-modal="true" aria-label="Observaciones por línea"><header><div><small>AVANCE Y CIERRE</small><h2>Observaciones por línea</h2><p>${avEsc(avFechaBonita(avanceEstado.fecha))} · ${avEsc(avNombreTurnoPantalla(avanceEstado.turno))}</p></div><button type="button" data-av-obs-cerrar aria-label="Cerrar">✕</button></header>
    <div class="av-paradas-body"><div class="av-paradas-note">Lo que escribas aquí sale en el Avance y el Cierre de esa línea (texto de WhatsApp e imagen). Deja vacío para quitarla.</div><div id="av-obs-error"></div><div class="av-paradas-list">${AVANCE_LINEAS.map(fila).join('')}</div></div>
    <footer><span class="small-muted">Se guardan para ${avEsc(avNombreTurnoPantalla(avanceEstado.turno))} del ${avEsc(avFechaBonita(avanceEstado.fecha))}.</span><div><button type="button" class="btn btn-ghost" data-av-obs-cerrar>Cancelar</button><button type="button" class="btn btn-primary" data-av-obs-guardar>Guardar</button></div></footer></div>`;
  document.body.appendChild(m);
  m.addEventListener('click',async e=>{
    if(e.target===m||e.target.closest('[data-av-obs-cerrar]')){m.remove();return;}
    const g=e.target.closest('[data-av-obs-guardar]');if(!g)return;
    const textos={};m.querySelectorAll('[data-av-obs]').forEach(t=>{textos[t.getAttribute('data-av-obs')]=String(t.value||'').trim().slice(0,500);});
    g.disabled=true;g.textContent='Guardando…';
    try{await avGuardarObservaciones(textos);m.remove();if(state.currentTab==='avance-produccion'&&typeof renderMain==='function')renderMain();}
    catch(err){g.disabled=false;g.textContent='Guardar';const box=m.querySelector('#av-obs-error');if(box)box.innerHTML=`<div class="av-paradas-error">${avEsc(err&&err.message||err)}</div>`;}
  });
  const foco=m.querySelector(`[data-av-obs="${lineaFoco||''}"]`)||m.querySelector('[data-av-obs]');if(foco)setTimeout(()=>foco.focus(),50);
}
/** Guarda las observaciones del turno (una por línea) en una transacción: solo toca las de esta fecha y turno; las demás se conservan. */
async function avGuardarObservaciones(textos){
  if(!avPuedeEditarParadas())throw Error('Tu usuario no puede editar el Avance y cierre.');
  const fecha=avanceEstado.fecha,turno=avTurnoCanon(avanceEstado.turno),usuario=state.user?.nombre||state.user?.username||'',ahora=Date.now();
  const operacion=db.runTransaction(async tx=>{
    const ref=avRef(),doc=await tx.get(ref),d=doc.exists?doc.data():{};
    const lista=Array.isArray(d.observacionesOperativas)?d.observacionesOperativas.slice():[];
    Object.keys(textos).forEach(linea=>{
      const i=lista.findIndex(o=>o&&o.linea===linea&&o.fecha===fecha&&avTurnoCanon(o.turno)===turno);
      const texto=textos[linea];
      if(i>=0&&String(lista[i].texto||'')===texto)return;
      if(!texto){if(i>=0)lista.splice(i,1);return;}
      const obj={id:i>=0?lista[i].id:`obs_${ahora}_${Math.random().toString(36).slice(2,7)}`,fecha,turno,linea,texto,creadoPor:i>=0?lista[i].creadoPor:usuario,creadoEn:i>=0?lista[i].creadoEn:ahora,actualizadoPor:usuario,actualizadoEn:ahora};
      if(i>=0)lista[i]=obj;else lista.push(obj);
    });
    // Se conservan ~60 días de observaciones en el documento (las más viejas se descartan).
    const limite=ahora-60*86400000;
    const final=lista.filter(o=>o&&(avNum(o.actualizadoEn)||ahora)>=limite);
    tx.set(ref,{observacionesOperativas:final,observacionesActualizadoEn:ahora},{merge:true});
    return final;
  });
  avanceEstado.observacionesOperativas=await avConTimeout(operacion,15000);
  return avanceEstado.observacionesOperativas;
}
window.avAbrirObservaciones=avAbrirObservaciones;window.avGuardarObservaciones=avGuardarObservaciones;window.avObservacionesOperativas=avObservacionesOperativas;
function avConTimeout(promesa,ms=15000){
  return Promise.race([
    promesa,
    new Promise((_,reject)=>setTimeout(()=>reject(new Error(
      'El guardado está tardando demasiado. Revisa tu conexión a internet y vuelve a abrir esta ventana para confirmar si Firestore recibió el cambio.'
    )),ms))
  ]);
}
async function avGuardarParadasModal(){
  const m=avanceEstado.paradasModal;if(!m||m.guardando||!avPuedeEditarParadas())return;
  const activas=m.filas.filter(p=>!p.eliminarSolicitado);
  // Duración en minutos obligatoria (sin importar cuántos); hora de inicio/fin opcional y coherente. Causa › motivo del catálogo: «Otro» pide detalle de 10 caracteres.
  for(const p of activas){
    const errD=avValidarDuracionIntervalo(m,p);
    if(errD){m.error='Parada «'+(String(p.descripcion||p.motivoCat||'').trim()||'sin motivo')+'»: '+errD;avRenderParadasModal();return;}
  }
  for(const p of activas){
    if(!avUsaCatalogo(p))continue;
    const err=avValidarCatalogoParada(m,p);
    if(err){m.error='Parada «'+(String(p.descripcion||p.motivoCat||'').trim()||'sin motivo')+'»: '+err;avRenderParadasModal();return;}
  }
  const invalida=activas.find(p=>!['PROGRAMADA','NO_PROGRAMADA'].includes(p.tipo)||!String(p.descripcion||'').trim()||avNum(p.minutos)<=0||(p.tipo==='NO_PROGRAMADA'&&!String(p.causa||'').trim()));
  if(invalida){m.error='Completa Tipo, Motivo y Minutos. En una parada No programada también debes seleccionar la Causa.';avRenderParadasModal();return;}
  const sinFormato=avParadasSinFormatoModal(m,activas);
  if(sinFormato.length){m.error=`Esta línea tuvo ${avFormatosModal(m).n} formatos en el turno. Elige la marca de: ${sinFormato.map(p=>'«'+String(p.descripcion||'Parada').trim()+'» ('+avFmt(p.minutos)+' min)').join(', ')}.`;avRenderParadasModal();return;}
  // «Falla de máquina»: el equipo es obligatorio (Otro equipo pide un detalle de al menos 5 caracteres).
  for(const p of activas){
    if(!avEsFalla(p))continue;
    const e=avEquipoEstado(p),err=window.glacialEquipos.validar(e.sel,e.detalle);
    if(err){m.error='Parada «'+String(p.descripcion||'').trim()+'»: '+err;avRenderParadasModal();return;}
    p.equipo=window.glacialEquipos.componer(e.sel,e.detalle);
  }

  // Motivos que ya fueron registrados por botón en este turno: se avisa y no se suman dos veces.
  const duplicadas=avDuplicadosConBoton(m,activas);
  if(duplicadas.length){
    alert('Estas paradas ya fueron registradas con el botón de Producción Actual y NO se sumarán dos veces:\n\n- '+
      duplicadas.map(p=>`${p.descripcion} (${avNum(p.minutos)} min)`).join('\n- ')+
      '\n\nPuedes quitarlas, o indicar "Desde/Hasta" si es otra parada distinta.');
  }

  // Solo tocamos sync/records si realmente se está editando/eliminando
  // una parada cuyo origen es Nuevo registro. Las paradas creadas aquí
  // viven únicamente en sync/avancesTurno.
  const requiereRecords=m.filas.some(p=>p.origen==='REGISTRO');

  m.guardando=true;m.error='';avRenderParadasModal();
  try{
    const avancesRef=avRef(),recordsRef=db.collection('sync').doc('records');
    let resultado=null;

    const operacion=db.runTransaction(async tx=>{
      const adoc=await tx.get(avancesRef);
      const ad=adoc.exists?adoc.data():{};
      if(avNum(ad.updatedAt)!==avNum(m.baseAvancesUpdatedAt)){
        throw Error('Otro usuario modificó Avance/Cierre mientras tenías abierta la ventana. Vuelve a abrirla para revisar los cambios antes de guardar.');
      }

      let rd={},records=[];
      if(requiereRecords){
        const rdoc=await tx.get(recordsRef);
        rd=rdoc.exists?rdoc.data():{};
        if(avNum(rd.updatedAt)!==avNum(m.baseRecordsUpdatedAt)){
          throw Error('Otro usuario modificó Nuevo registro mientras tenías abierta la ventana. Vuelve a abrirla para revisar los cambios antes de guardar.');
        }
        records=Array.isArray(rd.items)?JSON.parse(JSON.stringify(rd.items)):[];
      }

      const operativas=Array.isArray(ad.paradasOperativas)?ad.paradasOperativas.slice():[];
      const ahora=Date.now(),usuario=state.user?.nombre||state.user?.username||'';

      if(requiereRecords){
        m.filas.forEach(p=>{
          if(p.origen!=='REGISTRO')return;
          const ref=avBuscarParadaRegistro(records,p);
          if(!ref)throw Error(`No se encontró una parada original de Nuevo registro (${p.descripcion||p.id}).`);
          if(p.eliminarSolicitado){
            ref.q[p.key].splice(ref.pi,1);
          }else{
            const destino=p.tipo==='PROGRAMADA'?'paradasProgramadas':'paradasNoProgramadas';
            const item={...ref.item,descripcion:String(p.descripcion).trim(),tiempoMin:avNum(p.minutos)};
            if(!item.id)item.id=p.id.startsWith('reg:')?`pr_${ahora}_${Math.random().toString(36).slice(2,7)}`:p.id;
            if(destino==='paradasNoProgramadas'){item.causa=p.causa||'';if(p.motivoCat){item.motivoCat=p.motivoCat;item.detalle=p.detalle||'';}}else{delete item.causa;delete item.motivoCat;delete item.detalle;}
            if(destino==='paradasNoProgramadas'&&avEsFalla(p)&&p.equipo)item.equipo=p.equipo;else delete item.equipo;
            if(p.key===destino)ref.q[p.key][ref.pi]=item;
            else{
              ref.q[p.key].splice(ref.pi,1);
              if(!Array.isArray(ref.q[destino]))ref.q[destino]=[];
              ref.q[destino].push(item);
            }
          }
          ref.r.actualizadoEn=ahora;ref.r.actualizadoPor=usuario;
        });
      }

      const idsModal=new Set(m.filas.filter(p=>p.origen==='AVANCE').map(p=>p.id));
      for(let i=operativas.length-1;i>=0;i--){
        const p=operativas[i];
        if(p.fecha===m.fecha&&avTurnoCanon(p.turno)===m.turno&&p.linea===m.linea&&!idsModal.has(p.id))operativas.splice(i,1);
      }

      m.filas.filter(p=>p.origen==='AVANCE'&&!p.eliminarSolicitado).forEach(p=>{
        const obj={...p,descripcion:String(p.descripcion).trim(),minutos:avNum(p.minutos),tipo:p.tipo,fecha:m.fecha,turno:m.turno,linea:m.linea,origen:'AVANCE',actualizadoPor:usuario,actualizadoEn:ahora};
        delete obj.nueva;delete obj.eliminarSolicitado;delete obj.tipoOriginal;delete obj.equipoSel;delete obj.equipoDetalle;delete obj.catTocada;
        if(p.tipo!=='NO_PROGRAMADA'||!p.motivoCat){delete obj.motivoCat;delete obj.detalle;}
        if(!avEsFalla(p)||!p.equipo)delete obj.equipo;
        // Paradas por marca: se guarda la marca elegida a mano (la automática se recalcula siempre por la hora) y si es cambio de formato.
        const Tm=avTramosModal(m);
        if(Tm){const r=Tm.PT.tramoDeParada(obj,Tm.V,Tm.c);obj.asignacion=r.asignacion==='SIN_SECUENCIA'?'':r.asignacion;
          if(r.i>=0){obj.marca=Tm.V[r.i].marca;obj.presentacion=Tm.V[r.i].presentacion;}else{delete obj.marca;delete obj.presentacion;}
          if(r.asignacion!=='MANUAL')delete obj.tramoId;}
        else if(obj.asignacion!=='MANUAL'){delete obj.tramoId;}
        obj.esCambio=window.glacialParadasTramo?window.glacialParadasTramo.esCambio(obj):/cambio/i.test(obj.descripcion);
        const i=operativas.findIndex(x=>x.id===obj.id);
        if(i>=0){
          obj.creadoEn=operativas[i].creadoEn||ahora;obj.creadoPor=operativas[i].creadoPor||usuario;operativas[i]=obj;
        }else{
          obj.creadoEn=ahora;obj.creadoPor=usuario;operativas.push(obj);
        }
      });

      tx.set(avancesRef,{paradasOperativas:operativas,updatedAt:ahora},{merge:true});
      if(requiereRecords)tx.set(recordsRef,{items:records,updatedAt:ahora},{merge:true});
      return {operativas,updatedAt:ahora,records:requiereRecords?records:null};
    });

    const previasTurno=(avanceEstado.paradasOperativas||[]).filter(p=>p&&!p.eliminada&&p.fecha===m.fecha&&avTurnoCanon(p.turno)===m.turno&&p.linea===m.linea);
    resultado=await avConTimeout(operacion,15000);
    try{avRegistrarTramosParadas(m,resultado.operativas,previasTurno);}catch(e){console.warn('Paradas por marca:',e&&e.message||e);}

    // Reflejo inmediato local. onSnapshot confirmará después el mismo estado
    // en este y en los demás dispositivos.
    avanceEstado.paradasOperativas=resultado.operativas;
    avanceEstado.avancesUpdatedAt=resultado.updatedAt;
    if(typeof window.paradasOperativasGuardadas==='function')window.paradasOperativasGuardadas(resultado.operativas);
    try{avParadasAlRegistroAbierto(resultado);}catch(e){console.warn('Paradas en el registro abierto:',e&&e.message||e);}
    m.baseAvancesUpdatedAt=resultado.updatedAt;

    // Firestore ya confirmó la escritura: liberar el estado antes de cerrar.
    // avCerrarParadas() bloquea el cierre mientras guardando=true.
    m.guardando=false;
    avAviso('Paradas guardadas correctamente.');
    avCerrarParadas();
    if(state.currentTab==='avance-produccion')avDibujar();
  }catch(e){
    console.error('Guardando paradas:',e);
    m.guardando=false;
    m.error=e?.message||'No se pudieron guardar las paradas.';
    avRenderParadasModal();
  }
}

function avEstadoOperacion(linea,marca,presentacion){
  const p=avProgramaciones().find(x=>x.linea===linea&&x.marca===marca&&x.presentacion===presentacion);
  return p?.estadoOperacion||{};
}
/* Horas ordenadas por INSTANTE, no como texto: en la noche 01:00 va después de 23:00. */
function avOrdenarHoras(horas){
  return horas.slice().sort((a,b)=>avHoraMs(avanceEstado.fecha,a,avanceEstado.turno)-avHoraMs(avanceEstado.fecha,b,avanceEstado.turno));
}
/* Hora REAL de inicio de esa marca y presentación en Producción Actual (la que queda al tocar «Iniciar», o la que se puso en «Corregir hora inicio»),
   si cae dentro del turno del reporte. Manda sobre la hora del cuadro del supervisor (que suele llenarse sola con el inicio del turno): sin esto, «la más
   temprana» dejaba el 07:00 del cuadro aunque la línea hubiera iniciado a las 14:00. Marca y presentación se comparan sin importar mayúsculas, tildes ni espacios. */
const avNormTxt=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
function avInicioCorregido(linea,marca,presentacion,soloCorregida){
  const m=avNormTxt(marca),pr=avNormTxt(presentacion);
  const ms=avProgramaciones().filter(x=>(!soloCorregida||x.estadoOperacion?.inicioCorregido||x.estadoOperacion?.inicioPorCambio)&&x.linea===linea&&avNormTxt(x.marca)===m&&avNormTxt(x.presentacion)===pr&&avNum(x.estadoOperacion?.inicio)>0&&avMsEnTurno(Number(x.estadoOperacion.inicio))).map(x=>Number(x.estadoOperacion.inicio));
  return ms.length?avHoraDesdeMs(Math.min(...ms)):'';
}
function avInicioLinea(linea){
  const horas=[];
  avRegistros().filter(r=>r.linea===linea).forEach(r=>(typeof normalizarCuadros==='function'?normalizarCuadros(r):(r.cuadros||[])).forEach(q=>{
    if(q?.horaInicio&&(q?.marca||avNum(q?.produccion?.efectiva)>0)&&avHoraEnTurno(q.horaInicio)&&!avInicioCorregido(linea,q.marca,q.presentacion))horas.push(q.horaInicio);   // si Producción Actual la corrigió, vale la corregida (abajo)
  }));
  // Un inicio operativo fuera de la ventana del turno (p. ej. 07:00 en un reporte de Noche) es de otro turno: no fija el inicio.
  avProgramaciones().filter(p=>p.linea===linea).forEach(p=>{if(p?.estadoOperacion?.inicio&&avMsEnTurno(Number(p.estadoOperacion.inicio)))horas.push(avHoraDesdeMs(p.estadoOperacion.inicio));});
  return avOrdenarHoras(horas)[0]||'';
}
function avFinLinea(linea){
  const horas=[];
  avRegistros().filter(r=>r.linea===linea).forEach(r=>(typeof normalizarCuadros==='function'?normalizarCuadros(r):(r.cuadros||[])).forEach(q=>{
    if(q?.horaFin&&q?.estadoCuadro==='FINALIZADO')horas.push(q.horaFin);
  }));
  avProgramaciones().filter(p=>p.linea===linea).forEach(p=>{if(p?.estadoOperacion?.finalizadaEn)horas.push(avHoraDesdeMs(p.estadoOperacion.finalizadaEn));});
  return avOrdenarHoras(horas).slice(-1)[0]||'';
}
/* La línea terminó cuando ninguna presentación ni cuadro sigue en curso: solo entonces su fin real fija el corte.
   Si otra presentación sigue produciendo, el corte es el del reporte (un relevo no cierra el bloque). */
function avLineaTerminada(linea){
  const enCurso=avProgramaciones().some(p=>{
    if(p.linea!==linea)return false;
    const op=p.estadoOperacion||{};
    return avNum(op.inicio)>0&&!['FINALIZADA','CANCELADA'].includes(op.estado);
  });
  if(enCurso)return false;
  return !avRegistros().some(r=>r.linea===linea&&(typeof normalizarCuadros==='function'?normalizarCuadros(r):(r.cuadros||[])).some(q=>
    q?.horaInicio&&q?.marca&&!q?.horaFin&&q?.estadoCuadro!=='FINALIZADO'));
}
function avFinRealLinea(linea){return avLineaTerminada(linea)?avFinLinea(linea):'';}

function avProductosLinea(linea,hora,tipo){
  const mapa=new Map();
  const agregar=(marca,presentacion)=>{
    if(!marca||!presentacion)return;
    const k=`${marca}|${presentacion}`;
    if(!mapa.has(k))mapa.set(k,{marca,presentacion,etiqueta:avPresentacion(linea,marca,presentacion)});
  };
  // Los cuadros históricos del turno son fuente de participación aunque ya estén FINALIZADOS.
  // No filtrar aquí por estado EN_CURSO: hacerlo ocultaría líneas/productos ya terminados.
  avRegistros().filter(r=>r.linea===linea).forEach(r=>(typeof normalizarCuadros==='function'?normalizarCuadros(r):(r.cuadros||[])).forEach(q=>agregar(q?.marca,q?.presentacion)));
  avProgramaciones().filter(p=>p.linea===linea).forEach(p=>agregar(p.marca,p.presentacion));
  avPaletas().filter(p=>p.linea===linea).forEach(p=>agregar(p.marca,p.presentacion));
  return [...mapa.values()].map(x=>{
    const prod=avProduccionHasta(linea,x.marca,x.presentacion,hora,tipo);
        return {...x,produccion:prod.valor,fuenteProduccion:prod.fuente,produccionAlternativa:prod.alternativa||null};
  });
}

/* Ratio real (con paradas) = producción ÷ horas transcurridas. Es la base del Consumo (pedido del dueño 29/11/2026: consumo = ratio con paradas × litros
   de la presentación: 625 ml, 1 L, 2.5 L, 7 L, 20 L). Antes se usaba el ratio sin paradas y, con paradas casi iguales al tiempo (B7L 28/11), salía 20,580 L/H. */
function avRatioRealDe(produccion,minutosTranscurridos){const t=avNum(minutosTranscurridos);return t>0?avNum(produccion)/(t/60):0;}
function avConsumoLinea(linea,productos,ratio){
  // Reutiliza consumo explícito si existe en registros futuros/legacy.
  const vals=[];
  avRegistros().filter(r=>r.linea===linea).forEach(r=>{
    ['consumo','consumoLH','consumoLh'].forEach(k=>{if(avNum(r[k])>0)vals.push(avNum(r[k]));});
  });
  if(vals.length)return vals.reduce((a,b)=>a+b,0)/vals.length;

  // Respaldo transparente: volumen ponderado por la producción * ratio.
  let litros=0,und=0;
  productos.forEach(x=>{
    const t=String(x.presentacion||'').toLowerCase();
    let m=t.match(/(\d+(?:[.,]\d+)?)\s*ml/),l=0;
    if(m)l=Number(m[1].replace(',','.'))/1000;
    else if((m=t.match(/(\d+(?:[.,]\d+)?)\s*l/)))l=Number(m[1].replace(',','.'));
    if(!l){if(linea==='B7L')l=7;else if(linea==='C20L'||linea==='B20L')l=20;}
    litros+=x.produccion*l;und+=x.produccion;
  });
  return und&&ratio?(litros/und)*ratio:0;
}


function avProgramadoLinea(linea){
  return avProgramaciones()
    .filter(p=>p.linea===linea)
    .reduce((s,p)=>{
      const cantidad=avNum(p.cantidadProgramada);
      if(avNum(p.unidadesPorPaleta)>0)return s+cantidad;
      if(typeof obtenerUnidadesPorPalet==='function'){
        return s+(cantidad*avNum(obtenerUnidadesPorPalet(p.linea,p.marca,p.presentacion)));
      }
      return s+cantidad;
    },0);
}
/* 28/11/2026 · Observaciones escritas en Avance y cierre por el supervisor, una por LÍNEA, fecha y turno (sync/avancesTurno › observacionesOperativas).
   Entran en el Avance/Cierre (texto de WhatsApp, imagen por formato —en el primer formato de la línea— y detalle) junto con las del Nuevo registro. */
function avObservacionesOperativas(linea,fecha,turno){
  fecha=fecha||avanceEstado.fecha;turno=avTurnoCanon(turno||avanceEstado.turno);
  return (avanceEstado.observacionesOperativas||[]).filter(o=>o&&o.linea===linea&&o.fecha===fecha&&avTurnoCanon(o.turno)===turno&&String(o.texto||'').trim())
    .map(o=>String(o.texto).trim());
}
function avObservacionesLinea(linea){
  const out=[];
  avRegistros().filter(r=>r.linea===linea).forEach(r=>{
    [r.observaciones,r.observacion,r.observacionesGenerales].forEach(v=>{
      if(String(v||'').trim())out.push(String(v).trim());
    });
    (typeof normalizarCuadros==='function'?normalizarCuadros(r):(r.cuadros||[])).forEach(q=>{
      [q?.observaciones,q?.observacion].forEach(v=>{
        if(String(v||'').trim())out.push(String(v).trim());
      });
    });
  });
  return [...new Set(out)];
}

/* Una línea está EN PRODUCCIÓN en el turno si tiene unidades (> 0) registradas en su fecha y turno (productos ya filtrados por la ventana del turno). */
function avLineaEnProduccion(productos){return (productos||[]).reduce((s,x)=>s+avNum(x.produccion),0)>0;}
const AV_SIN_LINEAS='No hay líneas en producción en este turno.';

function avLineaSnapshot(linea,hora,tipo,ahoraMs){
  const productos=avProductosLinea(linea,hora,tipo);
  const inicio=avInicioLinea(linea);
  const produccionTotal=productos.reduce((s,x)=>s+x.produccion,0);
  /*
     Una línea debe aparecer en Avance/Cierre si existe cualquiera
     de estas evidencias del turno:
     - inicio operativo,
     - producción registrada en Paletas,
     - programación,
     - o registros de Paletas aunque el corte seleccionado sea
       anterior a la hora del primer registro.

     Esto evita que PET1 desaparezca del reporte solo porque su
     producción fue registrada después de la hora de corte.
  */
  // IMPORTANTE:
  // Una línea NO desaparece del Avance/Cierre por haber sido FINALIZADA.
  // Si participó en este turno, se conserva en todos los avances posteriores
  // y en el cierre. Esto aplica también a CAJAS 20L.
  const tieneRegistroTurno=avRegistros().some(r=>{
    if(r?.linea!==linea)return false;
    const cuadros=typeof normalizarCuadros==='function'?normalizarCuadros(r):(r.cuadros||[]);
    return cuadros.some(q=>
      !!q?.horaInicio ||
      avNum(q?.produccion?.efectiva)>0 ||
      !!q?.marca ||
      !!q?.presentacion
    );
  });

  const actividad=
    !!inicio ||
    tieneRegistroTurno ||
    productos.some(x=>x.produccion>0) ||
    avProgramaciones().some(p=>p.linea===linea) ||
    avPaletas().some(p=>p.linea===linea);

  if(!actividad)return null;
  // AVANCE: solo las líneas que PRODUJERON en este turno (producción > 0 dentro de su fecha y su ventana). La programación, un inicio
  // o paradas sin unidades no bastan. Una línea que produjo y ahora está parada sigue apareciendo. El CIERRE conserva el criterio de arriba.
  if(tipo!=='CIERRE'&&!avLineaEnProduccion(productos))return null;

  /* Un solo corte para la línea: la hora del reporte, o el fin real si la línea ya terminó antes (no sigue corriendo). */
  const finReal=avFinRealLinea(linea);
    const corteBloque=tipo==='CIERRE'?avCorteCierre(ahoraMs):hora;
  const msBloque=avHoraMs(avanceEstado.fecha,corteBloque,avanceEstado.turno),msFinReal=finReal?avHoraMs(avanceEstado.fecha,finReal,avanceEstado.turno):0;
  const corte=(msFinReal&&msFinReal<msBloque)?finReal:corteBloque;
  const corteMs=avHoraMs(avanceEstado.fecha,corte,avanceEstado.turno);
  const minTurno=inicio?avMinEntre(avanceEstado.fecha,inicio,corte,avanceEstado.turno):0;
  // Lista oficial ÚNICA de la línea hasta este corte: es la que se muestra y la que se envía al cálculo central.
  const paradas=avParadasLinea(linea,hora,tipo,corteMs);
  const totalParadas=paradas.reduce((s,p)=>s+p.minutos,0);

  // Ratio del reporte (oficial: producido ÷ horas efectivas):
  // producción acumulada / horas efectivas.
  // Horas efectivas = tiempo transcurrido - paradas acumuladas.
  // Las paradas oficiales (supervisor) las calcula la función central (23b-tiempos-linea.js) hasta este corte:
  // fusiona solapes y aplica duraciones estándar. DETENER LÍNEA y PAUSA PROGRAMADA del semáforo NO se descuentan.
  // (paradasOperacion queda como historial informativo del semáforo.)
    let opNoProg=0,opProg=0,minutosEfectivos=Math.max(0,minTurno-totalParadas),minutosTranscurridos=minTurno,minutosDescontados=minTurno-minutosEfectivos;
  let minProgDesc=paradas.filter(p=>p.tipo==='PROGRAMADA').reduce((s,p)=>s+p.minutos,0),minNoProgDesc=paradas.filter(p=>p.tipo!=='PROGRAMADA').reduce((s,p)=>s+p.minutos,0);
  if(typeof calcularTiemposLinea==='function'&&inicio){
    const T=calcularTiemposLinea(linea,avanceEstado.turno,avanceEstado.fecha,{
      inicioMs:avHoraMs(avanceEstado.fecha,inicio,avanceEstado.turno),
      finMs:corteMs,
      paradasOficiales:paradas
    });
    if(T.ok){
      opNoProg=T.fuentes.boton.noProgramadas;
      opProg=T.fuentes.boton.programadas;
      minutosEfectivos=T.tiempoOperativoMin;
      minutosTranscurridos=T.tiempoTranscurridoMin;
            minutosDescontados=T.paradasDescontadasMin;
      minProgDesc=T.minPausasProgramadas;minNoProgDesc=T.minParadasNoProgramadas;
    }
  }
      // Personal vigente al corte y horas hombre de asignación (desde el inicio de la línea, o del bloque, hasta el corte).
  const bloqueH=avHorarioBloque();
  const persDist=avPersonalDistribucion(linea,corteMs,inicio?avHoraMs(avanceEstado.fecha,inicio,avanceEstado.turno):(bloqueH?bloqueH.inicio:corteMs));
  // Paradas que superan el tiempo transcurrido: no se oculta con un ratio válido (queda «—» y se informa).
  const paradasExcedenTiempo=!!inicio&&totalParadas>minTurno+0.5;
  // Ratio oficial = producción ÷ horas efectivas, con precisión completa (se redondea solo al mostrar).
  // null = no disponible (sin inicio válido o sin tiempo efectivo); producción 0 con tiempo efectivo sí da ratio 0.
    const ratio=(inicio&&!paradasExcedenTiempo)?GlacialIndicadores.ratio(produccionTotal,minutosEfectivos/60):null;

  const lineaSnap={
        linea,nombre:AVANCE_NOMBRES[linea],inicio,corte,
    // Datos congelados del cálculo (pantalla, texto e imagen leen esto; nada se vuelve a consultar al reabrir).
    versionCalculo:AV_VERSION_CALCULO,bloque:avanceEstado.turno,fechaBloque:avanceEstado.fecha,
    corteMs,inicioMs:inicio?avHoraMs(avanceEstado.fecha,inicio,avanceEstado.turno):0,finProductivoMs:finReal?msFinReal:0,
    fin:tipo==='CIERRE'?(finReal||corte):'',
    productos,produccionTotal,
    programado:avProgramadoLinea(linea),
    cumplimiento:(GlacialIndicadores.cumplimiento(produccionTotal,avProgramadoLinea(linea))??0)*100,
    ratio,ratioDisponible:ratio!==null,unidadRatio:avUnidadRatio(linea),
    consumo:avConsumoLinea(linea,productos,avRatioRealDe(produccionTotal,minutosTranscurridos)),
        personal:persDist.estado==='PENDIENTE'?null:persDist.cantidad,personalEstado:persDist.estado,personalOrigen:persDist.origen,
    personalDesdeMs:persDist.desdeMs||0,personalVersion:persDist.version||0,horasHombre:persDist.horas,
    paradas,totalParadas,
    paradasProgramadas:paradas.filter(p=>p.tipo==='PROGRAMADA').reduce((s,p)=>s+p.minutos,0),
    paradasNoProgramadas:paradas.filter(p=>p.tipo==='NO_PROGRAMADA').reduce((s,p)=>s+p.minutos,0),
    observaciones:[...new Set([...avObservacionesLinea(linea),...avObservacionesOperativas(linea)])],
    observacionesAvance:avObservacionesOperativas(linea),
        minutosTranscurridos,minutosEfectivos,minutosParadasDescontadas:minutosDescontados,paradasExcedenTiempo,
    minutosParadasProgramadasDesc:minProgDesc,minutosParadasNoProgramadasDesc:minNoProgDesc,
    paradasOperacion:{noProgramadas:opNoProg,programadas:opProg},
    sinProduccion:produccionTotal<=0
  };
  // Los formatos (bloques por presentación) se calculan UNA vez y se guardan con el snapshot: pantalla, texto e imagen leen lo mismo
  // y reabrirlo después no vuelve a calcular con datos actuales.
  lineaSnap.bloques=JSON.parse(JSON.stringify(avCalcularBloquesPresentacion(lineaSnap)));
  return lineaSnap;
}

function avConstruirSnapshot(hora,tipo='AVANCE'){
  /*
     Las horas configuradas (09:00, 11:00, etc.) identifican el avance,
     pero el corte operativo es la hora REAL en que el supervisor lo genera.
  */
    const ahoraMs=avAhoraMs();   // una sola hora del servidor para todo el reporte
  const horaReal=tipo==='CIERRE'?avCorteCierre(ahoraMs):avHoraHHMM(ahoraMs);
  const lineas=AVANCE_LINEAS.map(l=>avLineaSnapshot(l,horaReal,tipo,ahoraMs)).filter(Boolean);
  if(!lineas.length&&tipo==='CIERRE')throw Error('No existe producción ni una línea iniciada para este turno.');
  // AVANCE sin líneas produciendo: el reporte se genera igual con el aviso AV_SIN_LINEAS y el resumen en 0.
  const totalParadas=lineas.reduce((s,l)=>s+l.totalParadas,0);
  const totalParadasProgramadas=lineas.reduce((s,l)=>s+avNum(l.paradasProgramadas),0);
  const totalParadasNoProgramadas=lineas.reduce((s,l)=>s+avNum(l.paradasNoProgramadas),0);
    const personalSet=lineas.reduce((s,l)=>s+(l.personalEstado==='PENDIENTE'?0:avNum(l.personal)),0);
  const personalPendientes=lineas.filter(l=>l.personalEstado==='PENDIENTE').length;
  const hhLineas=lineas.filter(l=>l.horasHombre&&l.horasHombre.horas!==null&&l.horasHombre.horas!==undefined);
  const horasHombreResumen={horas:hhLineas.length?hhLineas.reduce((s,l)=>s+avNum(l.horasHombre.horas),0):null,
    estado:!hhLineas.length?'SIN_DATOS':(lineas.every(l=>l.horasHombre&&l.horasHombre.estado==='COMPLETO')?'COMPLETO':'PARCIAL'),
    cobertura:lineas.length?lineas.reduce((s,l)=>s+(l.horasHombre?avNum(l.horasHombre.cobertura):0),0)/lineas.length:0};
  const totalPlanta=lineas.reduce((s,l)=>s+l.produccionTotal,0);
  const totalProgramado=lineas.reduce((s,l)=>s+avNum(l.programado),0);
  const cumplimiento=(GlacialIndicadores.cumplimiento(totalPlanta,totalProgramado)??0)*100;
  // Horario del TURNO QUE SE ESTÁ CERRANDO (avanceEstado.turno/fecha), nunca el de «ahora mismo» (avCtx()): si el supervisor genera
  // el cierre después de la hora de fin del turno (p. ej. cierra la Noche a las 07:29, cuando el Día ya empezó), avCtx() ya habría
  // cambiado de turno y el reporte quedaba con el horario del turno siguiente. Incidente 10/11/2026 (docs/00-general/incidente…).
  const blqTurno=avBloquesCfg()[avanceEstado.turno==='NOCHE'?'noche':'diaInter']||{};
  // Modelo del reporte por línea (61-reporte-linea.js): se calcula UNA vez y queda congelado en el snapshot.
  if(window.glacialReporteLinea){
    const idSnap=avSnapshotId(tipo,hora);
    lineas.forEach(l=>{
      try{l.reporte=window.glacialReporteLinea.modelo(l,{tipo,relevo:tipo==='CIERRE'&&avEsRelevo(ahoraMs),supervisor:avNombreUsuario(),fecha:avanceEstado.fecha,turno:avanceEstado.turno,horaCorte:horaReal,id:idSnap});}
      catch(e){console.error('Modelo del reporte de '+l.linea+':',e);}
    });
  }
  const snap={
    id:avSnapshotId(tipo,hora),fecha:avanceEstado.fecha,turno:avanceEstado.turno,
    tipo,horaCorte:horaReal,
    horaReferencia:tipo==='CIERRE'?'CIERRE':hora,
    inicioTurno:blqTurno.inicio,finTurno:blqTurno.fin,
        relevo:tipo==='CIERRE'&&avEsRelevo(ahoraMs),versionCalculo:AV_VERSION_CALCULO,corteMs:ahoraMs,    // true = relevo de turno: el bloque sigue abierto
    supervisor:avNombreUsuario(),generadoPor:state.user?.username||'',
    createdAt:Date.now(),createdBy:state.user?.username||'',
    generadoEn:Date.now(),ultimoRegistroMs:avUltimoRegistroMs(ahoraMs),estado:'GENERADO',lineas,
    resumen:{
      produccionTotal:totalPlanta,programado:totalProgramado,cumplimiento,
      faltante:Math.max(0,totalProgramado-totalPlanta),
      excedente:Math.max(0,totalPlanta-totalProgramado),
      totalParadas,totalParadasProgramadas,totalParadasNoProgramadas,
            personal:personalSet,personalPendientes,horasHombre:horasHombreResumen,lineasTrabajadas:lineas.length
    }
  };
  snap.texto=avTextoWhatsApp(snap);
  return snap;
}

/* Tipo de agua según la MARCA (MARCAS_POR_LINEA en 01-config.js lo lleva en el nombre): «Bells_Gas», «Scala_Gas», «Cuisine_Gas» → CON GAS;
   «Bells_Manzana», «Scala_Maracuya», «Bells_Piña_Kion»… → SABORIZADA; el resto → REGULAR. Regular, con gas y saborizada van en bloques distintos. */
const AV_TIPOS_AGUA={REGULAR:'REGULAR',GAS:'CON GAS',SABORIZADA:'SABORIZADA'};
function avTipoAgua(marca){
  const t=String(marca||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if(/(^|[_\s-])gas($|[_\s-])/.test(t))return 'GAS';
  if(/manzana|maracuy|pina|kion|sabor|fresa|limon|naranja|durazno|mango/.test(t))return 'SABORIZADA';
  return 'REGULAR';
}
/* «scala_Manzana» → «Scala · Manzana», «Bells_Piña_Kion» → «Bells · Piña Kion»; las marcas sin variante quedan igual. */
function avNombreMarca(marca){
  const partes=String(marca||'').trim().split('_').filter(Boolean);
  if(partes.length<2)return String(marca||'').trim();
  const base=partes[0].charAt(0).toUpperCase()+partes[0].slice(1);
  return base+' · '+partes.slice(1).join(' ');
}
function avProductoWhatsApp(p){
  const marca=avNombreMarca(p?.marca);
  const codigo=String(p?.presentacion||'').toLowerCase();
  const conSticker=codigo.includes('sticker')||codigo.includes('(y)');
  return `${marca}${conSticker?' C/S':''}`;
}
function avUnidadProduccion(linea){
  if(linea==='C20L')return 'caj';
  if(linea==='B20L')return 'bid';
  return 'und';
}

function avClaveFormatoPresentacion(presentacion){
  /*
     Agrupa por FORMATO FÍSICO (volumen), no por variante comercial
     ni por cantidad de unidades del pack.

     Ejemplos:
       2.5L x6 normal + 2.5L x6 C/S => mismo bloque 2.5 L
       1L x6 + 1L x12              => mismo bloque 1 L
       1.5L y 1L                   => bloques distintos
  */
  let t=String(presentacion||'').toLowerCase().trim();
  if(!t)return 'SIN_PRESENTACION';

  t=t
    .replace(/sticker/g,'')
    .replace(/\(y\)/g,'')
    .replace(/c\s*\/\s*s/g,'')
    .replace(/con\s*sticker/g,'')
    .replace(/_/g,' ');

  // Primero ML para evitar confundir cadenas compactas.
  let m=t.match(/(\d+(?:[.,]\d+)?)\s*ml(?=\s|x|\/|_|-|$)/i);
  if(m)return `ML:${m[1].replace(',','.')}`;

  // Admite: 1Lx12und, 1.5 L, 7 Litros, 10 litros, 20L, etc.
  m=t.match(/(\d+(?:[.,]\d+)?)\s*l(?:itro|itros)?(?=\s|x|\/|_|-|$)/i);
  if(m)return `L:${m[1].replace(',','.')}`;

  if(t.includes('caja')&&t.includes('20'))return 'L:20';
  if((t.includes('bidon')||t.includes('bidón'))&&t.includes('20'))return 'L:20';

  return t.replace(/[_\s-]+/g,'');
}

function avVolumenFormatoPresentacion(presentacion,linea){
  const t=String(presentacion||'').toLowerCase().replace(/_/g,' ');

  let m=t.match(/(\d+(?:[.,]\d+)?)\s*ml(?=\s|x|\/|_|-|$)/i);
  if(m){
    const ml=Number(m[1].replace(',','.'));
    if(ml===1000)return '1 L';
    if(ml===1500)return '1.5 L';
    if(ml===2500)return '2.5 L';
    if(ml===7000)return '7 L';
    if(ml===10000)return '10 L';
    if(ml===20000)return '20 L';
    return `${ml} ML`;
  }

  m=t.match(/(\d+(?:[.,]\d+)?)\s*l(?:itro|itros)?(?=\s|x|\/|_|-|$)/i);
  if(m)return `${m[1].replace(',','.')} L`;

  if(linea==='C20L'||linea==='B20L')return '20 L';
  return '';
}

/* Formatos (presentaciones) de una línea. Un snapshot ya generado trae sus bloques congelados (l.bloques): se leen tal cual. */
function avBloquesPresentacionLinea(l){
  return Array.isArray(l?.bloques)?l.bloques:avCalcularBloquesPresentacion(l);
}
/* Ratio de un formato: «Sin tiempo asignado» si no tiene ventana propia (varios formatos sin hora de inicio). */
function avRatioBloqueTexto(b,unidad){return b&&b.sinTiempo?'Sin tiempo asignado':avRatioTexto(b.ratio,unidad,b.ratioDisponible);}
function avRatioTexto(ratio,unidad,disponible){
  // Snapshots nuevos indican si el ratio está disponible; los anteriores guardaban 0 cuando no lo había.
  const ok=disponible===undefined?!!ratio:(disponible===true&&Number.isFinite(Number(ratio)));
  return ok?`${avFmt(ratio)} ${unidad}`:'—';
}
/* DOS RATIOS de una línea o de un formato (23/11/2026):
   · sin paradas = producción ÷ tiempo EFECTIVO (transcurrido − paradas): el ratio oficial de siempre (velocidad mientras produce).
   · real (con paradas) = producción ÷ tiempo TRANSCURRIDO (las paradas cuentan como tiempo): lo que de verdad rindió el turno.
   · diferencia = sin paradas − real (lo que se pierde por las paradas), en unidades/hora y en % del ratio sin paradas.
   Se calcula con los datos congelados del snapshot (produccionTotal, minutosTranscurridos y el ratio guardado): sirve también para avances anteriores. */
function avRatiosDobles(x){
  const vacio={sin:null,real:null,dif:null,pct:null};
  if(!x||x.sinTiempo)return vacio;
  const ok=x.ratioDisponible===undefined?!!x.ratio:(x.ratioDisponible===true&&Number.isFinite(Number(x.ratio)));
  // Sin tiempo efectivo (p. ej. paradas que suman más que el tiempo transcurrido) igual se muestra el ratio real: solo depende del tiempo transcurrido.
  if(!ok){const tr=avNum(x.minutosTranscurridos),pr=avNum(x.produccionTotal);return tr>0&&pr>0?{sin:null,real:pr/(tr/60),dif:null,pct:null}:vacio;}
  const sin=Number(x.ratio),trans=avNum(x.minutosTranscurridos);
  const real=trans>0?avNum(x.produccionTotal)/(trans/60):null;
  if(real===null)return {sin,real:null,dif:null,pct:null};
  const dif=Math.max(0,sin-real);
  return {sin,real,dif,pct:sin>0?dif/sin*100:null};
}
function avRatioRealTexto(x,unidad){const r=avRatiosDobles(x);return r.real===null?'—':`${avFmt(r.real)} ${unidad}`;}
function avRatioSinParadasTexto(x,unidad){const r=avRatiosDobles(x);return r.sin===null?(x&&x.sinTiempo?'Sin tiempo asignado':'—'):`${avFmt(r.sin)} ${unidad}`;}
function avDiferenciaRatioTexto(x,unidad){const r=avRatiosDobles(x);return r.dif===null?'—':`${avFmt(r.dif)} ${unidad}${r.pct!==null?` (${avFmt(r.pct)} %)`:''}`;}
/* Las tres líneas del texto (WhatsApp) para una línea o un formato. */
/* Aviso cuando las paradas suman más que el tiempo transcurrido (caso B7L noche 28/11/2026: 367 min de paradas en 318 min, por fallas de sopladoras
   que no detuvieron la línea). No se cambia el cálculo: se avisa para que el supervisor revise las simultáneas o las de una sola máquina. */
function avParadasExcedenMin(x){
  const tr=avNum(x&&x.minutosTranscurridos),par=[...((x&&x.paradas)||[]),...((x&&x.paradasAvance)||[])].reduce((s,p)=>s+avNum(p.minutos),0);
  return tr>0&&par>tr?{par,tr}:null;
}
function avParadasExcedenTexto(x){const e=avParadasExcedenMin(x);return e?`⚠ Las paradas (${avFmt(e.par)} min) superan el tiempo transcurrido (${avFmt(e.tr)} min): revisa las que fueron simultáneas o de una sola máquina.`:'';}
function avLineasRatioTexto(x,unidad){
  return [`Ratio real (con paradas): ${avRatioRealTexto(x,unidad)}`,`Ratio sin paradas: ${avRatioSinParadasTexto(x,unidad)}`,`Diferencia por paradas: ${avDiferenciaRatioTexto(x,unidad)}`];
}
function avCalcularBloquesPresentacion(l){
  const mapa=new Map();
  const nuevo=!!l.corte;   // snapshots nuevos fijan el corte de la línea; los anteriores conservan el cálculo con el que se generaron
  const msHora=h=>h?avHoraMs(avanceEstado.fecha,h,avanceEstado.turno):0;
  const corteMs=nuevo?msHora(l.corte):0;
  // Bloque = FORMATO (volumen) + TIPO de agua (regular / con gas / saborizada).
  const claveBloque=(presentacion,marca)=>avClaveFormatoPresentacion(presentacion)+'|'+avTipoAgua(marca);
  (l.productos||[]).filter(p=>avNum(p.produccion)>0).forEach(p=>{
    const clave=claveBloque(p.presentacion,p.marca);
    if(!mapa.has(clave))mapa.set(clave,{
      claveFormato:clave,tipo:avTipoAgua(p.marca),
      presentacion:p.presentacion||'',
      etiqueta:p.etiqueta||avPresentacion(l.linea,p.marca,p.presentacion),
      productos:[],inicio:'',fin:'',paradas:[],observaciones:[],produccionTotal:0,
            ratio:null,ratioDisponible:false,consumo:0,personal:l.personal,personalEstado:l.personalEstado,horasHombre:l.horasHombre
    });
    const b=mapa.get(clave);
    b.productos.push(p);
    b.produccionTotal+=avNum(p.produccion);
  });

  // Inicio/fin, paradas y observaciones se incorporan al bloque del mismo FORMATO.
  // Así Cuisine normal y Cuisine C/S de 2.5 L no crean dos secciones distintas.
  avRegistros().filter(r=>r.linea===l.linea).forEach(r=>{
    const cuadros=typeof normalizarCuadros==='function'?normalizarCuadros(r):(r.cuadros||[]);
    cuadros.forEach(q=>{
      const clave=claveBloque(q?.presentacion,q?.marca);
      const b=mapa.get(clave); if(!b)return;
      // Un cuadro que empieza después del corte del reporte no entra en él.
      if(corteMs&&q?.horaInicio&&msHora(q.horaInicio)>corteMs)return;
      // Se comparan INSTANTES (en la noche 01:00 es posterior a 23:00), no el texto de la hora.
      // Hora corregida a mano: manda siempre. Hora real de «Iniciar»: manda sobre la hora del cuadro (si el cuadro no trae hora, no se la inventa: el formato queda «sin tiempo asignado»).
      const hIni=avInicioCorregido(l.linea,q?.marca,q?.presentacion,true)||(q?.horaInicio?(avInicioCorregido(l.linea,q?.marca,q?.presentacion)||q.horaInicio):'');      // la hora corregida en Producción Actual reemplaza a la del cuadro
      if(hIni && (!b.inicio || msHora(hIni)<msHora(b.inicio)))b.inicio=hIni;
      if(q?.horaFin && (!b.fin || msHora(q.horaFin)>msHora(b.fin)))b.fin=q.horaFin;
      // Se conserva la identidad de cada fila (origenId/origen/auto) para no contar dos veces la misma parada.
      (q?.paradasProgramadas||[]).forEach(p=>{if(p?.descripcion&&!p.eliminada&&avNum(p.tiempoMin)>0)b.paradas.push({descripcion:p.descripcion,minutos:avNum(p.tiempoMin),tipo:'PROGRAMADA',origenId:p.origenId||'',origen:p.origen||'',auto:!!p.auto});});
      (q?.paradasNoProgramadas||[]).forEach(p=>{if(p?.descripcion&&!p.eliminada&&avNum(p.tiempoMin)>0)b.paradas.push({descripcion:p.descripcion,minutos:avNum(p.tiempoMin),tipo:'NO_PROGRAMADA',origenId:p.origenId||'',origen:p.origen||'',auto:!!p.auto});});
      [q?.observaciones,q?.observacion].forEach(v=>{if(String(v||'').trim())b.observaciones.push(String(v).trim());});
    });
  });

  /* 04/12/2026: «Terminar y cambiar de presentación» (Producción Actual) fija la hora real de fin del formato cuando ninguna de sus
     presentaciones sigue en curso (p. ej. Regular termina 10:00 y Scala Gas empieza 10:20): manda sobre la hora fin del cuadro. */
  mapa.forEach(b=>{
    const progs=avProgramaciones().filter(x=>x.linea===l.linea&&b.productos.some(p=>avNormTxt(p.marca)===avNormTxt(x.marca)&&avNormTxt(p.presentacion)===avNormTxt(x.presentacion)));
    if(progs.some(x=>['EN_PRODUCCION','PAUSA','DETENIDA','LISTA'].includes(x.estadoOperacion?.estado)))return;
    const fines=progs.filter(x=>x.estadoOperacion?.estado==='FINALIZADA'&&x.estadoOperacion?.terminadaPorCambio&&avMsEnTurno(Number(x.estadoOperacion.finalizadaEn))).map(x=>Number(x.estadoOperacion.finalizadaEn));
    if(fines.length){
      b.fin=avHoraDesdeMs(Math.max(...fines));
      // Terminada con hora real: su inicio de «Iniciar» queda confirmado aunque el cuadro no traiga hora.
      const inis=progs.filter(x=>x.estadoOperacion?.terminadaPorCambio&&avNum(x.estadoOperacion?.inicio)>0&&avMsEnTurno(Number(x.estadoOperacion.inicio))).map(x=>Number(x.estadoOperacion.inicio));
      if(!b.inicio&&inis.length)b.inicio=avHoraDesdeMs(Math.min(...inis));
    }
  });
  // La hora indicada al cambiar de presentación (o corregida) manda aunque la presentación aún no tenga cuadro en el registro.
  mapa.forEach(b=>{
    const ini=avOrdenarHoras(b.productos.map(p=>avInicioCorregido(l.linea,p.marca,p.presentacion,true)).filter(Boolean))[0];
    if(ini)b.inicio=ini;
  });
  const lista=[...mapa.values()].sort((a,b)=>(a.inicio?msHora(a.inicio):Infinity)-(b.inicio?msHora(b.inicio):Infinity));
  lista.forEach(b=>{b.observaciones=[...new Set(b.observaciones)];b.paradas=avDepurarParadasBloque(b.paradas);});
  // Observaciones de la LÍNEA escritas en Avance y cierre: una vez, en el primer formato (congeladas en el snapshot).
  if(lista[0]&&(l.observacionesAvance||[]).length)lista[0].observaciones=[...new Set([...lista[0].observaciones,...l.observacionesAvance])];
  // Las paradas de Avance/Cierre que aún no están en un cuadro se muestran UNA vez, en el primer bloque de la línea.
  // Una parada de Avance copiada al cuadro de CUALQUIER formato ya está mostrada ahí.
  const copiadasEnBloques=lista.flatMap(b=>b.paradas);
  const nuevasAvance=avParadasAvanceNuevas(l,copiadasEnBloques);
  lista.forEach((b,i)=>{b.paradasAvance=i===0?nuevasAvance:[];});
  /* 14/12/2026: con varios formatos (snapshots nuevos), cada parada de Avance va al formato de su marca; sin marca, al formato que corría a
     su hora «Desde»; sin marca ni hora queda APARTE («Paradas sin formato», en el último formato de la línea) y no se suma a ninguno. */
  if(nuevo&&lista.length>1){
    lista.forEach(b=>{b.paradasAvance=[];});
    const sinFormato=[];
    nuevasAvance.forEach(p=>{
      let b=p.marca&&p.presentacion?lista.find(x=>x.claveFormato===claveBloque(p.presentacion,p.marca)):null;
      if(!b&&p.horaInicio){
        // La marca que estaba en producción a esa hora («Iniciar» de Producción Actual), como hace el autollenado del registro.
        const t=msHora(p.horaInicio);
        const corriendo=avProgramaciones().filter(x=>x.linea===l.linea&&avNum(x.estadoOperacion?.inicio)>0&&avMsEnTurno(Number(x.estadoOperacion.inicio))&&Number(x.estadoOperacion.inicio)<=t)
          .sort((x,y)=>Number(y.estadoOperacion.inicio)-Number(x.estadoOperacion.inicio))[0];
        if(corriendo)b=lista.find(x=>x.productos.some(q=>avNormTxt(q.marca)===avNormTxt(corriendo.marca)&&avNormTxt(q.presentacion)===avNormTxt(corriendo.presentacion)))||null;
      }
      if(b)b.paradasAvance.push(p);else sinFormato.push(p);
    });
    lista[lista.length-1].paradasSinFormato=sinFormato;
  }

  lista.forEach((b,i)=>{
    if(!nuevo){
      /* Snapshot anterior: se conserva el cálculo con el que se generó (no se recalcula con datos actuales). */
      const inicioCalculo=b.inicio||l.inicio||'';
      const fin=b.fin||l.fin||avanceEstado.horaCorte||avHoraActual();
      const paradasOperativas=avParadasAvanceNuevas(l,b.paradas).reduce((s,p)=>s+avNum(p.minutos),0);
      b.totalParadas=b.paradas.reduce((a,p)=>a+avNum(p.minutos),0);
      const totalParadasCalculo=b.totalParadas+paradasOperativas;
      const min=inicioCalculo?avMinEntre(avanceEstado.fecha,inicioCalculo,fin,avanceEstado.turno):0;
      const horasEf=GlacialIndicadores.horasEfectivas({transcurridoMin:min,paradasProgramadasMin:0,paradasNoProgramadasMin:totalParadasCalculo});
      b.inicio=b.inicio||inicioCalculo;
      b.ratio=GlacialIndicadores.ratio(b.produccionTotal,horasEf) ?? 0;
      b.ratioDisponible=undefined;
      b.consumo=avConsumoLinea(l.linea,b.productos,avRatioRealDe(b.produccionTotal,min));
      return;
    }
    b.totalParadas=b.paradas.reduce((a,p)=>a+avNum(p.minutos),0);
    if(lista.length===1){
      /* Una sola presentación: ES la línea. Mismo inicio, corte, paradas oficiales y ratio que el resto del reporte. */
      b.inicio=l.inicio||b.inicio;
      b.ratio=l.ratio;b.ratioDisponible=l.ratioDisponible;
      b.minutosTranscurridos=l.minutosTranscurridos;b.minutosEfectivos=l.minutosEfectivos;
    }else{
      /* Varias presentaciones: cada una se calcula en su propia ventana con el cálculo central.
         Sus paradas son las de su cuadro; las de Avance con hora entran en la ventana en que ocurrieron y las que solo
         traen minutos se descuentan en la primera presentación (donde se muestran). */
            const inicioH=b.inicio||'';
      // Cada formato ocupa su propia ventana: termina en su hora fin, o donde empieza el siguiente formato, o en el corte.
      const siguiente=lista[i+1]&&lista[i+1].inicio?msHora(lista[i+1].inicio):0;
      const finMs=b.fin&&msHora(b.fin)<corteMs?msHora(b.fin):(siguiente&&siguiente<corteMs?siguiente:corteMs);
      // Las de Avance de este formato; las demás con hora entran solo si caen en su ventana (lo decide calcularTiemposLinea).
      const oficiales=[...b.paradas,...b.paradasAvance,...nuevasAvance.filter(p=>p.horaInicio&&p.horaFin&&!b.paradasAvance.includes(p)&&!lista.some(x=>x!==b&&x.paradasAvance.includes(p)))];
      let T=null;
      if(typeof calcularTiemposLinea==='function'&&inicioH){
        try{T=calcularTiemposLinea(l.linea,avanceEstado.turno,avanceEstado.fecha,{inicioMs:msHora(inicioH),finMs,paradasOficiales:oficiales});}catch(_){T=null;}
      }
            // Sin hora de inicio propia no se reparte el tiempo de la línea: «Sin tiempo asignado» (no se repite el total en cada formato).
      b.sinTiempo=!inicioH;
      b.inicio=b.inicio||l.inicio||'';
      b.minutosTranscurridos=T&&T.ok?T.tiempoTranscurridoMin:0;
      b.minutosEfectivos=T&&T.ok?T.tiempoOperativoMin:0;
            b.ratio=T&&T.ok&&!b.sinTiempo?GlacialIndicadores.ratio(b.produccionTotal,b.minutosEfectivos/60):null;
      b.ratioDisponible=b.ratio!==null;
    }
    b.consumo=b.sinTiempo?0:avConsumoLinea(l.linea,b.productos,avRatioRealDe(b.produccionTotal,b.minutosTranscurridos));
  });
  return lista;
}

/* Identidad de las paradas del cierre.
   · Una parada de Avance copiada al cuadro por el autollenado conserva su id en origenId: no se agrega de nuevo.
   · Una parada de botón puede venir dos veces (registro y reconstrucción histórica «legado:…»): se descarta la
     reconstrucción solo si existe la de registro del mismo origen (PAUSA/DETENER) y los mismos minutos.
   Nunca se compara por nombre: dos paradas con el mismo motivo y distinto id/hora se conservan. */
function avDepurarParadasBloque(paradas){
  const lista=paradas||[];
  return lista.filter(p=>{
    if(!p.auto||!String(p.origenId||'').startsWith('legado:'))return true;
    return !lista.some(x=>x!==p&&x.auto&&x.origen===p.origen&&!String(x.origenId||'').startsWith('legado:')&&avNum(x.minutos)===avNum(p.minutos));
  });
}
function avParadasAvanceNuevas(l,paradasBloque){
  const copiadas=new Set((paradasBloque||[]).map(p=>String(p.origenId||'')).filter(Boolean));
  return (l.paradas||[]).filter(p=>p.origen==='AVANCE'&&!copiadas.has(String(p.id||'')));
}

function avTituloPresentacion(linea,b){
  // Los snapshots anteriores a esta separación no traen tipo: su título queda como se generó.
  const tipo=b&&b.tipo&&AV_TIPOS_AGUA[b.tipo]?' · '+AV_TIPOS_AGUA[b.tipo]:'';
  return avTituloFormato(linea,b)+tipo;
}
function avTituloFormato(linea,b){
  const volumen=avVolumenFormatoPresentacion(b?.presentacion,linea);
  if(volumen)return `${AVANCE_NOMBRES[linea]||linea} – ${volumen}`;

  const etiqueta=String(b?.etiqueta||'').trim();
  if(!etiqueta)return AVANCE_NOMBRES[linea]||linea;
  const m=etiqueta.match(/\b(\d+(?:[.,]\d+)?)\s*L\b/i);
  const pres=m?`${m[1].replace(',','.')} L`:etiqueta.replace(/\s*C\/S\s*/gi,'').trim();
  return `${AVANCE_NOMBRES[linea]||linea} – ${pres}`;
}

/* FECHA-OPERATIVA: «Fecha» es la fecha operativa del turno (una NOCHE de madrugada conserva el día en que empezó); este texto añade cuándo se generó realmente (hora de Lima). */
function avTextoGenerado(s){
  const ms=avNum(s&&s.generadoEn);
  if(!ms||!window.GlacialFecha)return '';
  return ' · Generado: '+window.GlacialFecha.ahoraLima(ms).texto;
}
/* AVANCE Y CIERRE · TEXTO E IMAGEN GENERALES POR LÍNEA (paradas por marca, 26/11/2026 · regla 11):
   un solo bloque por línea con la producción de cada marca, producción total, horas efectivas, RATIO DEL TURNO, personal y UNA sola lista de
   PARADAS ordenada por hora (las sin hora al final con «—»), con el pie Programadas / No programadas / Total. Ya no se pegan las paradas de
   Avance en el primer formato. Lee los datos congelados del snapshot (no recalcula). Texto: glacialParadasTramo.textoGeneral; imagen: canvasGeneral. */
function avModeloGeneral(s){
  const PT=window.glacialParadasTramo;
  const ordenar=(l,ps)=>PT?PT.ordenarParadas(ps,s.fecha,s.turno):ps;
  return {
    titulo:avTituloSnapshot(s),turno:s.turno,fecha:String(s.fecha||'').split('-').reverse().join('/'),hora:s.horaCorte,
    ultimoRegistro:avTextoUltimoRegistro(s),generado:avTextoGenerado(s)?avTextoGenerado(s).replace(' · ',''):'',
    generadoPor:s.supervisor||s.generadoPor||'—',sinLineas:AV_SIN_LINEAS,
    lineas:(s.lineas||[]).map(l=>{
      const unidad=avUnidadProduccion(l.linea);
      const paradas=ordenar(l,(l.paradas||[]).filter(p=>p&&avNum(p.minutos)>0).map(p=>({horaInicio:p.horaInicio||'',descripcion:String(p.descripcion||'Parada'),minutos:avNum(p.minutos),tipo:p.tipo,esCambio:p.esCambio})));
      const prog=avNum(l.paradasProgramadas),noprog=avNum(l.paradasNoProgramadas);
      return {nombre:l.nombre||AVANCE_NOMBRES[l.linea]||l.linea,inicio:l.inicio,fin:l.fin,esCierre:s.tipo==='CIERRE',unidad,
        productos:(l.productos||[]).filter(p=>avNum(p.produccion)>0).map(p=>({nombre:avProductoWhatsApp(p),produccion:avNum(p.produccion)})),
        produccionTotal:avNum(l.produccionTotal),horasEf:l.inicio&&l.minutosEfectivos!==undefined?avNum(l.minutosEfectivos)/60:null,
        ratioTexto:avRatioTexto(l.ratio,l.unidadRatio,l.ratioDisponible),personalTexto:avPersonalTexto(l),
        paradas,prog,noprog,total:avNum(l.totalParadas)||prog+noprog,observaciones:l.observaciones||[]};
    })
  };
}
/* 27/11/2026 · a pedido de la planta, el Avance y Cierre (texto e imagen) vuelven a salir POR FORMATO como antes (detalle por formato, marcas,
   paradas de cada formato, ratio real con paradas / sin paradas / diferencia y resumen). El formato general por línea queda disponible
   (avTextoWhatsAppGeneral / avCanvasSnapshotGeneral) pero no se usa. */
function avTextoWhatsApp(s){
  return avTextoWhatsAppFormatos(s);
}
function avTextoWhatsAppGeneral(s){
  if(window.glacialParadasTramo)return window.glacialParadasTramo.textoGeneral(avModeloGeneral(s));
  return avTextoWhatsAppFormatos(s);
}
/* Texto por formato (el que se envía). */
function avTextoWhatsAppFormatos(s){
  const fecha=s.fecha.split('-').reverse().join('/');
  const out=[
    `*${avTituloSnapshot(s)} – TURNO ${s.turno}*`,
    '',`*Fecha: ${fecha}*`,`*Hora: ${s.horaCorte}*`,`*Último registro: ${avTextoUltimoRegistro(s)}*`+(avTextoGenerado(s)?`\n_${avTextoGenerado(s).replace(' · ','')}_`:'')];
  if(!(s.lineas||[]).length)out.push('',AV_SIN_LINEAS);

  s.lineas.forEach((l,idxLinea)=>{
    const bloques=avBloquesPresentacionLinea(l);
    if(!bloques.length){
      out.push('',`*${l.nombre}*`,'',`Inicio: ${l.inicio||'—'}`,'','Línea iniciada – Sin producción registrada.','',
        ...avLineasRatioTexto(l,l.unidadRatio),'Consumo: —',`Personal en línea: ${avPersonalTexto(l)}`,'','*PARADAS*','',
        l.paradas.length?l.paradas.map(p=>`${p.descripcion} – ${avFmt(p.minutos)} min`).join('\n'):'Sin paradas registradas.','',
        `Total paradas: ${avFmt(l.totalParadas)} min`);
    }else{
      bloques.forEach((b,idxBloque)=>{
        out.push('',`*${avTituloPresentacion(l.linea,b)}*`,'',`Inicio: ${b.inicio||l.inicio||'—'}`);
        if(s.tipo==='CIERRE')out.push(`Término: ${b.fin||l.fin||'—'}`);
        out.push('');
        b.productos.forEach(p=>out.push(`${avProductoWhatsApp(p)}: ${avFmt(p.produccion)} ${avUnidadProduccion(l.linea)}`));
        out.push('',...avLineasRatioTexto(b,l.unidadRatio),...(avParadasExcedenTexto(b)?[avParadasExcedenTexto(b)]:[]),
          `Consumo: ${b.consumo?avFmt(b.consumo)+' L/H':'—'}`,
                    `Personal en línea: ${avPersonalTexto(b)}`,
          '',`Producción total: ${avFmt(b.produccionTotal)} ${avUnidadProduccion(l.linea)}`);

        /*
           PARADAS UNIFICADAS:
           - Las de Nuevo registro pertenecientes a esta presentación.
           - Las agregadas desde Avance/Cierre se muestran una sola vez
             en el primer bloque de la línea.
           Así nunca aparecen dos títulos: PARADAS / PARADAS GENERALES.
        */
        const paradasMostrar=[...(b.paradas||[]),...(b.paradasAvance||[])];
        const totalParadasMostrar=paradasMostrar.reduce((s,p)=>s+avNum(p.minutos),0);

        out.push('','*PARADAS*','');
        if(paradasMostrar.length){
          paradasMostrar.forEach(p=>out.push(`${p.descripcion} – ${avFmt(p.minutos)} min`));
        }else{
          out.push('Sin paradas registradas.');
        }
        out.push('',`Total paradas: ${avFmt(totalParadasMostrar)} min`);
        if((b.paradasSinFormato||[]).length){
          const sf=b.paradasSinFormato;
          out.push('',`*⚠ PARADAS SIN FORMATO (${AVANCE_NOMBRES[l.linea]||l.linea})*`,'_Elige la marca en Avance y cierre_','',...sf.map(p=>`${p.descripcion} – ${avFmt(p.minutos)} min`),'',`Total sin formato: ${avFmt(sf.reduce((a,p)=>a+avNum(p.minutos),0))} min`);
        }

        if(b.observaciones.length){out.push('','*OBSERVACIONES*');b.observaciones.forEach(o=>out.push(`- ${o}`));}
        // Separación entre presentaciones de la misma línea. NO se genera "TOTAL PET2".
        if(idxBloque<bloques.length-1)out.push('','---');
      });
    }
    if(idxLinea<s.lineas.length-1)out.push('','---');
  });

  // El texto de WhatsApp termina con la última línea trabajada.
  // Se elimina TOTAL PLANTA / RESUMEN GENERAL DEL TURNO tanto en AVANCE como en CIERRE.
  out.push('','','Generado por:',s.supervisor||s.generadoPor||'—','','GLACIAL - Control de Producción');
  return out.join('\n');
}

/* Cada snapshot es su propio documento (avancesTurnoItems/{id}); sync/avancesTurno ya no crece con los avances. Crear falla si el id existe. */
async function avGuardarSnapshot(s){
  await window.glacialAvancesItems.crear(s,s.tipo==='CIERRE'
    ?'El cierre de este turno ya fue generado.'
    :`El avance ${s.horaReferencia} de este turno ya fue generado.`);
  avanceEstado.preview=s.texto;
}


function avPuedeGenerar(){
  if(!state?.user || !tienePermiso('avanceProduccion'))return false;
  if(typeof esUsuarioSoloConsulta==='function' && esUsuarioSoloConsulta(state.user))return false;
  // Supervisor fuera de su ventana de turno (17b): solo consulta. Solo el Administrador amplía el tiempo.
  try{const vs=window.glacialVentanaSupervisor;if(vs&&vs.aplicaA(state.user)&&!vs.puedeTrabajar(state.user))return false;}catch(_){}
  return true;
}
function avSlotsTurno(turno){
  // Solo referencias visuales/documentales. No restringen la generación.
  return turno==='NOCHE'?['01:00','03:00','05:00','07:00']:['09:00','11:00','13:00','15:00','17:00','19:00'];
}
function avSlotActual(){ return avHoraActual(); }
function avSnapshotPorReferencia(tipo,ref){
  if(tipo==='CIERRE')return avUltimoSnapshot('CIERRE');       // con versiones regeneradas, el vigente es el último
  return avanceEstado.snapshots.find(s=>s.tipo===tipo&&s.horaReferencia===ref)||null;
}
/* ---------- GENERAR CIERRE de una fecha y bloque seleccionados (histórico) ----------
   Opera sobre la SELECCIÓN (no sobre el turno del dispositivo), a cualquier hora y también después de la tolerancia de las 07:30. Crear o regenerar el reporte NO reabre ni finaliza
   registros de producción. Un reporte regenerado es una versión NUEVA (id con sufijo vN, motivo, referencia a la anterior); la anterior se conserva. */
function avDatosFaltantesCierre(s){
  const regs=avRegistros(),falt=[];
  (s.lineas||[]).forEach(l=>{
    const rs=regs.filter(r=>r.linea===l.linea);
    if(!rs.length)falt.push((l.nombre||l.linea)+': no hay registro de producción de ese bloque');
    else if(rs.some(r=>r.estadoRegistro!=='FINALIZADO'))falt.push((l.nombre||l.linea)+': el registro de producción no está finalizado');
  });
  return falt;
}
async function avGenerarSeleccion(opc){
  opc=opc||{};
  if(!avPuedeGenerar())throw Error('Tu usuario tiene acceso de consulta y no puede generar cierres.');
  if(!avanceEstado.fecha||!avanceEstado.turno)throw Error('Elige una fecha y un bloque.');
  const previo=avUltimoSnapshot('CIERRE');
  if(previo&&!opc.regenerar)throw Error('Ya existe un cierre de esta fecha y bloque: usa «Ver cierre» o «Regenerar cierre».');
  if(opc.regenerar&&String(opc.motivo||'').trim().length<5)throw Error('Escribe el motivo de la regeneración (mínimo 5 caracteres).');
  await avCargarDistribucion();
  const s=avConstruirSnapshot('CIERRE','CIERRE');
  const version=(previo?avNum(previo.version||1):0)+1;
  s.version=version;s.generadoDesde='SELECCION';s.historico=true;
  if(previo){s.reemplazaA=previo.id;s.motivoRegeneracion=String(opc.motivo).trim();s.id=avSnapshotId('CIERRE','CIERRE')+'|v'+version;}
  const falt=avDatosFaltantesCierre(s);
  s.datosCompletos=!falt.length;s.faltantes=falt;
  await avGuardarSnapshot(s);
  avanceEstado.previewId=s.id;
  avAviso(falt.length?'Reporte generado con datos incompletos ('+falt.join('; ')+'). No es una finalización oficial de la producción.':(previo?'Cierre regenerado (versión '+version+').':'Cierre generado correctamente.'));
  return s;
}
function avAccionesHistoricoHtml(){
  const c=avUltimoSnapshot('CIERRE');
  return `<div class="av-module-actions">${avPuedeEditarParadas()?'<button class="btn btn-ghost" onclick="avAbrirParadas()">+ AGREGAR PARADAS</button><button class="btn btn-ghost" onclick="avAbrirObservaciones()">+ OBSERVACIONES</button>':''}${c?`<button class="btn btn-ghost" onclick="avVer('${avEsc(c.id)}')">VER CIERRE${c.version>1?' (v'+c.version+')':''}</button><button class="btn btn-ghost" onclick="avAbrirCierreHistorico(true)">REGENERAR CIERRE</button>`
    :'<button class="btn btn-primary" onclick="avAbrirCierreHistorico(false)">GENERAR CIERRE</button>'}<small class="small-muted" style="align-self:center">Opera sobre ${avEsc(avanceEstado.fecha)} · ${avEsc(avNombreTurnoPantalla(avanceEstado.turno))}; no reabre ni finaliza registros de producción.</small></div>`;
}
function avAbrirCierreHistorico(regenerar){
  const previo=document.getElementById('av-cierre-hist');if(previo)previo.remove();
  const f=document.createElement('div');f.id='av-cierre-hist';
  f.style.cssText='position:fixed;inset:0;background:rgba(10,30,50,.55);z-index:10080;display:flex;align-items:center;justify-content:center;padding:14px';
  f.innerHTML=`<div role="dialog" aria-modal="true" style="background:#fff;border-radius:14px;padding:18px;max-width:460px;width:100%;box-shadow:0 20px 50px rgba(0,0,0,.3)"><h3 style="margin:0 0 8px;color:#033350">${regenerar?'Regenerar cierre':'Generar cierre'}</h3>
    <p style="font-size:13px;margin:0 0 8px">${avEsc(avanceEstado.fecha)} · ${avEsc(avNombreTurnoPantalla(avanceEstado.turno))}. ${regenerar?'Se crea una versión NUEVA del reporte; la anterior se conserva.':'Se genera el reporte con los datos válidos de esa fecha y ese bloque; lo que falte se indica, no se inventa producción cero.'} Esto no reabre ni finaliza registros de producción.</p>
    ${regenerar?'<label style="font-size:12px;font-weight:600;color:#5a6b78">Motivo de la regeneración (obligatorio)<textarea id="av-cierre-motivo" rows="2" maxlength="200" style="width:100%;box-sizing:border-box"></textarea></label>':''}
    <div id="av-cierre-err" role="alert" style="color:#c62828;font-size:12px;min-height:16px;white-space:pre-line;margin-top:6px"></div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px"><button type="button" class="btn btn-ghost" id="av-cierre-cancelar">Cancelar</button><button type="button" class="btn btn-primary" id="av-cierre-ok">${regenerar?'Regenerar':'Generar cierre'}</button></div></div>`;
  document.body.appendChild(f);
  f.querySelector('#av-cierre-cancelar').onclick=()=>f.remove();
  const ok=f.querySelector('#av-cierre-ok');
  ok.onclick=async()=>{
    ok.disabled=true;f.querySelector('#av-cierre-err').textContent='';
    try{await avGenerarSeleccion({regenerar:!!regenerar,motivo:regenerar?f.querySelector('#av-cierre-motivo').value:''});f.remove();avDibujar();}
    catch(e){f.querySelector('#av-cierre-err').textContent=(e&&e.message)||String(e);ok.disabled=false;}     // doble clic o reintento no duplican: el id es único por versión
  };
}
async function avGenerar(hora,tipo='AVANCE'){
  try{
    if(!avPuedeGenerar())throw Error('Tu usuario tiene acceso de consulta y no puede generar avances o cierres.');
    const ctx=avCtx();
    // FECHA-OPERATIVA: si el usuario eligió fecha/turno en la pantalla se respeta; solo sin selección se usa el turno en curso.
    if(!avanceEstado.manual||!avanceEstado.fecha||!avanceEstado.turno){avanceEstado.fecha=ctx.fecha;avanceEstado.turno=ctx.turno;}
    else if((avanceEstado.fecha!==ctx.fecha||avanceEstado.turno!==ctx.turno)&&typeof confirm==='function'
      &&!confirm('Vas a generar el avance de '+avFechaBonita(avanceEstado.fecha)+' · '+avanceEstado.turno+', que no es el turno en curso ('+avFechaBonita(ctx.fecha)+' · '+ctx.turno+'). ¿Continuar?'))return;
    const referencia=tipo==='CIERRE'?'CIERRE':avHoraActual();
    // Solo el CIERRE es único por turno. Los AVANCES son libres e ilimitados.
    if(tipo==='CIERRE' && avUltimoSnapshot('CIERRE')){
      throw Error('El cierre de este turno ya existe.');
    }
        await avCargarDistribucion();   // la distribución vigente al corte se lee fresca antes de generar
    const s=avConstruirSnapshot(referencia,tipo);
    await avGuardarSnapshot(s);
    avanceEstado.preview=s.texto||'';
    avanceEstado.previewId=s.id;
    avAviso(tipo==='CIERRE'?'Cierre generado correctamente.':'Avance generado correctamente.');
    // Envío automático a Google Sheets (no bloquea ni afecta el cierre si falla).
    if(tipo==='CIERRE'&&typeof sheetsEnviarCierre==='function')sheetsEnviarCierre(s,{automatico:true});
  }catch(e){
    console.error(e);
    alert(e.message||'No se pudo generar el avance.');
  }
}
async function avCopiar(id){
  const s=avanceEstado.todosSnapshots.find(x=>x.id===id)||avanceEstado.snapshots.find(x=>x.id===id);
  if(!s)return;
  const texto=s.texto||avTextoWhatsApp(s);
  try{await navigator.clipboard.writeText(texto);}
  catch{
    const ta=document.createElement('textarea');
    ta.value=texto;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();
  }
  avAviso(s.tipo==='CIERRE'?'Cierre copiado correctamente.':'Avance copiado correctamente.');
}
function avVer(id){
  const s=avanceEstado.todosSnapshots.find(x=>x.id===id)||avanceEstado.snapshots.find(x=>x.id===id);
  if(!s)return;
  avanceEstado.preview=s.texto||avTextoWhatsApp(s);
  avanceEstado.previewId=s.id;
  avAbrirDetalle(s);
}
function avAviso(t){
  const e=document.getElementById('av-estado');
  if(e)e.textContent=t;
  const f=document.getElementById('av-float-estado');
  if(f)f.textContent=t;
}
/* Escuchas en vivo de la colección: el mes que muestra el calendario, el día operativo actual y, si es de otro mes, la fecha elegida. */
function avAsegurarEscuchas(){
  const S=window.glacialAvancesItems;if(!S||!avanceEstado.unsubscribe)return;
  const mes=avanceEstado.mesCalendario||(avanceEstado.fecha||'').slice(0,7);
  if(/^\d{4}-\d{2}$/.test(mes))S.escucharRango('mes',mes+'-01',mes+'-31');
  const c=avCtx();
  if(c.fecha)S.escucharRango('operativa',c.fecha,c.fecha);
  if(avanceEstado.fecha&&avanceEstado.fecha!==c.fecha&&String(avanceEstado.fecha).slice(0,7)!==mes)S.escucharRango('sel',avanceEstado.fecha,avanceEstado.fecha);else S.cerrar('sel');
}
function avAplicarSeleccion(){
  avAsegurarEscuchas();
  avanceEstado.snapshots=avanceEstado.todosSnapshots.filter(x=>
    x.fecha===avanceEstado.fecha&&x.turno===avanceEstado.turno
  );
}
function avEscuchar(){
  if(avanceEstado.unsubscribe)avanceEstado.unsubscribe();
  const S=window.glacialAvancesItems;
  // Cambios de la colección (otros dispositivos incluidos): se recalcula la lista unida y se vuelve a dibujar sin recargar.
  if(S&&!avanceEstado.alCambiarItems){
    avanceEstado.alCambiarItems=true;
    S.alCambiar(()=>{
      if(!avanceEstado.unsubscribe)return;
      avanceEstado.todosSnapshots=S.todos();
      avAplicarSeleccion();
      if(state.currentTab==='avance-produccion')avDibujar();
      avInstalarBotonFlotante();
      if(document.getElementById('av-float-modal')?.classList.contains('open'))avDibujarFlotante();
    });
  }
  avanceEstado.unsubscribe=avRef().onSnapshot(doc=>{
    const data=doc.exists?doc.data():{};
    // sync/avancesTurno: paradas operativas y updatedAt (y, hasta migrar, los items antiguos, que se UNEN con la colección sin duplicar).
    avanceEstado.paradasOperativas=Array.isArray(data.paradasOperativas)?data.paradasOperativas:[];
    avanceEstado.observacionesOperativas=Array.isArray(data.observacionesOperativas)?data.observacionesOperativas:[];
    avanceEstado.avancesUpdatedAt=avNum(data.updatedAt);
    if(S){S.fijarLegado(data);avanceEstado.todosSnapshots=S.todos();}
    else avanceEstado.todosSnapshots=Array.isArray(data.items)?data.items:[];
    avAplicarSeleccion();
    if(state.currentTab==='avance-produccion')avDibujar();
    avInstalarBotonFlotante();
    if(document.getElementById('av-float-modal')?.classList.contains('open'))avDibujarFlotante();
  },e=>{
    console.error('Avances turno:',e);
    avAviso('No se pudo sincronizar el historial de avances.');
  });
}
// Al cerrar sesión se cierra la escucha de avances y se vacían los datos en memoria.
if(window.glacialCierresSesion)window.glacialCierresSesion.push(()=>{
  if(typeof avanceEstado.unsubscribe==='function'){try{avanceEstado.unsubscribe();}catch(_){/* ya cerrada */}}
  avanceEstado.unsubscribe=null;avanceEstado.alCambiarItems=false;
  avanceEstado.todosSnapshots=[];avanceEstado.snapshots=[];avanceEstado.paradasOperativas=[];
});
function avUltimoSnapshot(tipo){
  return avanceEstado.snapshots.filter(x=>x.tipo===tipo).slice()
    .sort((a,b)=>avNum(b.generadoEn)-avNum(a.generadoEn))[0]||null;
}
function avFechaBonita(fecha){
  if(!fecha)return '—';
  const d=new Date(fecha+'T12:00:00');
  return d.toLocaleDateString('es-PE',{day:'2-digit',month:'2-digit',year:'numeric'});
}
function avTurnoHorario(turno,s){
  if(s?.inicioTurno||s?.finTurno)return `${s.inicioTurno||'—'} - ${s.finTurno||'—'}`;
  try{       // horario de producción por línea (51b): si las líneas tienen horarios distintos no se muestra uno solo como si valiera para todas
    if(window.glacialHorarios&&avanceEstado.fecha&&(turno===avanceEstado.turno)){
      const hs=avHorariosLineas().filter(h=>h.habilitado),dist=[...new Set(hs.map(h=>h.horario))];
      if(dist.length===1)return dist[0].replace('–',' - ');
      if(dist.length>1)return 'según línea';
    }
  }catch(_){/* horario general */}
  const bl=avBloquesCfg()[turno==='NOCHE'?'noche':'diaInter'];
  return bl.inicio+' - '+bl.fin;
}
function avEstadoSlots(){
  return avanceEstado.snapshots.filter(s=>s.tipo==='AVANCE').slice().sort((a,b)=>avNum(a.generadoEn)-avNum(b.generadoEn));
}
function avProximoAvance(){ return 'Cuando lo necesites'; }

function avAbrirFlotante(){
  avInstalarEstilos();
  const ctx=avCtx();
  if(!avanceEstado.manual||!avanceEstado.fecha||!avanceEstado.turno){avanceEstado.fecha=ctx.fecha;avanceEstado.turno=ctx.turno;}   // FECHA-OPERATIVA: respeta lo elegido
  if(!avanceEstado.mesCalendario)avanceEstado.mesCalendario=ctx.fecha.slice(0,7);
  if(!avanceEstado.unsubscribe)avEscuchar(); else avAplicarSeleccion();
  let modal=document.getElementById('av-float-modal');
  if(!modal){
    modal=document.createElement('div');
    modal.id='av-float-modal';
    modal.className='av-float-modal';
    modal.addEventListener('click',e=>{if(e.target===modal)avCerrarFlotante();});
    document.body.appendChild(modal);
  }
  modal.classList.add('open');
  document.body.classList.add('av-modal-open');
  avDibujarFlotante();
}
function avCerrarFlotante(){
  document.getElementById('av-float-modal')?.classList.remove('open');
  if(!document.querySelector('.av-detail-modal.open,.av-image-modal.open'))document.body.classList.remove('av-modal-open');
}
function avDibujarFlotante(){
  const modal=document.getElementById('av-float-modal');
  if(!modal)return;
  const ctx=avCtx(),ultimo=avUltimoSnapshot('AVANCE'),cierre=avUltimoSnapshot('CIERRE');
  const slots=avEstadoSlots();
  modal.innerHTML=`
    <div class="av-float-dialog" role="dialog" aria-modal="true" aria-label="Avance y cierre de turno">
      <header class="av-float-head">
        <div>
          <span class="av-eyebrow">CONTROL OPERATIVO</span>
          <h2>AVANCE Y CIERRE DE TURNO</h2>
          <p>${avFechaBonita(ctx.fecha)} · ${avEsc(avNombreTurnoPantalla(ctx.turno))} · ${avEsc(avTurnoHorario(ctx.turno))}</p>
          <p>Supervisor: <b>${avEsc(avNombreUsuario()||'—')}</b></p>
        </div>
        <button class="av-float-x" onclick="avCerrarFlotante()" aria-label="Cerrar">✕</button>
      </header>
      <div class="av-float-body">
        <section class="av-shift-status">
          <div><small>TURNO ACTUAL</small><strong>${avEsc(avNombreTurnoPantalla(ctx.turno))}</strong><span>${avEsc(avTurnoHorario(ctx.turno))}</span></div>
          <div><small>GENERACIÓN LIBRE</small><strong>En cualquier momento</strong><span>${slots.length} avance(s) guardado(s)</span></div>
        </section>
        <div class="av-slot-strip">
          ${slots.slice(-5).map(x=>`<div class="done"><b>${avEsc(x.horaCorte||x.horaReferencia||'—')}</b><span>✓ Avance</span></div>`).join('') || '<div class="pending"><b>AHORA</b><span>○ Sin avances todavía</span></div>'}
          <div class="${cierre?'done':'pending'}"><b>CIERRE</b><span>${cierre?'✓ Generado':'○ Pendiente'}</span></div>
        </div>
        ${avPuedeGenerar()?`<div class="av-float-actions">
          <button class="btn btn-primary" onclick="avGenerarAhora()">GENERAR AVANCE AHORA</button>
          <button class="btn btn-ghost" onclick="avAbrirParadas()">+ AGREGAR PARADAS</button><button class="btn btn-ghost" onclick="avAbrirObservaciones()">+ OBSERVACIONES</button>
          ${avBotonAjustarPersonal()}
          <button class="btn btn-ghost" onclick="avGenerarCierreAhora()">GENERAR CIERRE DE TURNO</button>
        </div>`:`<div class="av-readonly">Modo consulta: puedes ver, copiar y generar imagen de los registros existentes.</div>${avPuedeEditarParadas()?'<div class="av-float-actions"><button class="btn btn-ghost" onclick="avAbrirParadas()">+ AGREGAR PARADAS</button><button class="btn btn-ghost" onclick="avAbrirObservaciones()">+ OBSERVACIONES</button></div>':''}`}
        <section class="av-float-last">
          <div class="av-float-last-head"><div><small>ÚLTIMO AVANCE</small><strong>${ultimo?`${ultimo.horaReferencia||ultimo.horaCorte} · GENERADO`:'Todavía no generado'}</strong></div></div>
          ${ultimo?avAccionesSnapshot(ultimo,true):''}
        </section>
        <section class="av-float-last">
          <div class="av-float-last-head"><div><small>CIERRE DEL TURNO</small><strong>${cierre?`${cierre.horaCorte||ctx.fin} · GENERADO`:`${ctx.fin} · PENDIENTE`}</strong></div></div>
          ${cierre?avAccionesSnapshot(cierre,true):''}
        </section>
        <div id="av-float-estado" class="av-inline-status"></div>
      </div>
      <footer class="av-float-footer"><span>GLACIAL · Control de Producción</span><button class="btn btn-ghost btn-sm" onclick="avCerrarFlotante()">CERRAR</button></footer>
    </div>`;
}
function avAccionesSnapshot(s,flotante=false){
  return `<div class="av-float-last-actions">
    <button class="btn btn-ghost btn-sm" onclick="avVer('${s.id}')">VER</button>
    <button class="btn btn-primary btn-sm" onclick="avCopiar('${s.id}')">📋 COPIAR TEXTO</button>
    <button class="btn btn-ghost btn-sm" onclick="avGenerarImagen('${s.id}')">🖼 GENERAR IMAGEN</button>
    ${s.tipo==='CIERRE'?`<button class="btn btn-ghost btn-sm" onclick="wspEnviarCierre('${s.id}')">📲 Enviar por WhatsApp</button>
    <button class="btn btn-ghost btn-sm" onclick="sheetsReenviarCierre('${s.id}')">Enviar a Google Sheets</button>`:''}
  </div>`;
}
async function avGenerarAhora(){
  await avGenerar(avHoraActual(),'AVANCE');
  avDibujarFlotante();
}
/* Trazabilidad (13/11/2026, punto 4): antes del cierre, recuerda las cajas/bobinas que siguen EN USO sin peso final. No bloquea. */
function avTextoEnUso(lista){
  const L=typeof window!=='undefined'?window.GlacialLotesEnCuadro:null;
  return (lista||[]).map(x=>L&&L.textoEnUso?L.textoEnUso(x):x.unidadId);
}
async function avGenerarCierreAhora(){
  const enUso=typeof window.lotesEnUsoTodas==='function'?await window.lotesEnUsoTodas():null;
  const aviso=enUso&&enUso.length?'\n\nℹ Quedan '+enUso.length+' caja(s)/bobina(s) EN USO sin peso final:\n• '+avTextoEnUso(enUso).slice(0,12).join('\n• ')+(enUso.length>12?'\n• … y '+(enUso.length-12)+' más':'')+
    '\n\nSi alguna se acabó en este turno, cancela y registra su peso final en el Registro de producción («Lotes de insumo usados» › «Registrar peso final»; 0 si se terminó). Si siguen en la máquina, continúa.':'';
  if(!confirm('¿Deseas generar el cierre definitivo del turno?'+aviso))return;
  await avGenerar('CIERRE','CIERRE');
  avDibujarFlotante();
}
function avVerFlotante(id){avVer(id);}

function avAbrirDetalle(s){
  let modal=document.getElementById('av-detail-modal');
  if(!modal){
    modal=document.createElement('div');modal.id='av-detail-modal';modal.className='av-detail-modal';
    modal.addEventListener('click',e=>{if(e.target===modal)avCerrarDetalle();});
    document.body.appendChild(modal);
  }
  const r=s.resumen||{};
  modal.innerHTML=`<div class="av-detail-dialog">
    <header class="av-detail-head"><div><small>${avTituloSnapshot(s)}</small><h2>${avFechaBonita(s.fecha)} · ${avEsc(s.turno)} · ${avEsc(s.horaCorte||'')}</h2></div><button onclick="avCerrarDetalle()">✕</button></header>
    <div class="av-detail-body">
      <div class="av-detail-tabs"><button onclick="avIrDetalle('avd-resumen')">RESUMEN</button><button onclick="avIrDetalle('avd-produccion')">PRODUCCIÓN</button><button onclick="avIrDetalle('avd-paradas')">PARADAS</button><button onclick="avIrDetalle('avd-personal')">PERSONAL</button><button onclick="avIrDetalle('avd-observaciones')">OBSERVACIONES</button></div>
      <section id="avd-resumen" class="av-detail-kpis">
        <div><small>PRODUCCIÓN</small><strong>${avFmt(r.produccionTotal)}</strong><span>UND equivalentes</span></div>
        <div><small>PROGRAMADO</small><strong>${avFmt(r.programado)}</strong><span>Meta del turno</span></div>
        <div><small>CUMPLIMIENTO</small><strong>${avNum(r.cumplimiento).toFixed(1)}%</strong><span>${r.faltante?`Faltan ${avFmt(r.faltante)}`:`Excedente ${avFmt(r.excedente)}`}</span></div>
        <div><small>PARADAS</small><strong>${avFmt(r.totalParadas)} min</strong><span>P ${avFmt(r.totalParadasProgramadas)} · NP ${avFmt(r.totalParadasNoProgramadas)}</span></div>
        <div><small>PERSONAL</small><strong>${avFmt(r.personal)}</strong><span>${avNum(r.personalPendientes)>0?avNum(r.personalPendientes)+' línea(s) pendiente(s) de confirmar':'Distribución confirmada'}</span></div>
      </section>
      <section id="avd-produccion" class="av-detail-section"><h3>Producción por línea</h3>
        ${(s.lineas||[]).map(l=>`<article class="av-line-card"><div class="av-line-title"><strong>${avEsc(l.nombre||l.linea)}</strong><b>${avFmt(l.produccionTotal)} ${avUnidadProduccion(l.linea).toUpperCase()}</b></div>
        <div class="av-line-metrics"><span>Inicio <b>${avEsc(l.inicio||'—')}</b></span><span>Ratio real (con paradas) <b>${avRatioRealTexto(l,l.unidadRatio)}</b></span><span>Ratio sin paradas <b>${avRatioSinParadasTexto(l,l.unidadRatio)}</b></span><span>Diferencia por paradas <b>${avDiferenciaRatioTexto(l,l.unidadRatio)}</b></span><span>Consumo <b>${l.consumo?avFmt(l.consumo)+' L/H':'—'}</b></span><span>Personal <b>${avPersonalTexto(l)}</b>${l.personalDesdeMs?` <small>desde ${avEsc(avHoraHHMM(l.personalDesdeMs))}</small>`:''}</span><span>Horas-hombre <b>${avHorasHombreTexto(l)}</b></span></div>
        ${avParadasExcedenTexto(l)?`<div class="av-aviso-paradas" role="status">${avEsc(avParadasExcedenTexto(l))}</div>`:''}<div class="av-products">${(l.productos||[]).filter(p=>p.produccion>0).map(p=>`<span>${avEsc(p.marca)} · ${avEsc(p.etiqueta)} <b>${avFmt(p.produccion)}</b></span>`).join('')||'<span>Sin producción registrada</span>'}</div>${avDetalleRatioLinea(l)}${avBotonReporteLinea(s,l)}</article>`).join('')}
      </section>
      <section id="avd-paradas" class="av-detail-section"><h3>Paradas</h3>
        ${(s.lineas||[]).filter(l=>(l.paradas||[]).length).map(l=>`<article class="av-stop-line"><strong>${avEsc(l.nombre||l.linea)}</strong>${l.paradas.map(p=>`<div><span class="${p.tipo==='NO_PROGRAMADA'?'np':'p'}">${p.tipo==='NO_PROGRAMADA'?'NO PROGRAMADA':'PROGRAMADA'}</span><b>${avEsc(p.descripcion)}</b><em>${avFmt(p.minutos)} min</em></div>`).join('')}</article>`).join('')||'<p class="small-muted">Sin paradas registradas.</p>'}
      </section>
      <section id="avd-personal" class="av-detail-section"><h3>Personal</h3><div class="av-personal-grid">${(s.lineas||[]).map(l=>`<div><span>${avEsc(l.nombre||l.linea)}</span><b>${avFmt(l.personal)}</b></div>`).join('')}</div></section>
      <section id="avd-observaciones" class="av-detail-section"><h3>Observaciones</h3>${(s.lineas||[]).filter(l=>(l.observaciones||[]).length).map(l=>`<div class="av-observation"><b>${avEsc(l.nombre||l.linea)}</b>${l.observaciones.map(o=>`<p>${avEsc(o)}</p>`).join('')}</div>`).join('')||'<p class="small-muted">Sin observaciones registradas.</p>'}</section>
      <details class="av-whatsapp-preview"><summary>VER TEXTO PARA WHATSAPP</summary><textarea readonly>${avEsc(s.texto||avTextoWhatsApp(s))}</textarea></details>
    </div>
    <footer class="av-detail-footer">${avAccionesSnapshot(s)}<button class="btn btn-ghost btn-sm" onclick="avCerrarDetalle()">CERRAR</button></footer>
  </div>`;
  modal.classList.add('open');document.body.classList.add('av-modal-open');
}
/* Pantalla: el ratio de cada formato (si hay varios) y, cuando la suma de paradas no es lo descontado, la explicación. */
/* Detalle del cálculo de una línea (datos congelados del snapshot): producción, inicio, corte, tiempos, paradas y fórmula. */
function avDetalleCalculoLinea(l){
  if(l.versionCalculo===undefined)return '';   // snapshot anterior: no trae los datos para explicarlo
  const fm=v=>avFmt(v),u=l.unidadRatio;
  const alt=(l.productos||[]).filter(p=>p.produccionAlternativa&&p.produccionAlternativa.valor!==p.produccion)
    .map(p=>`${avEsc(p.marca)}: ${p.fuenteProduccion==='PALETAS'?'Paletas':'Producción efectiva'} ${fm(p.produccion)} · ${p.produccionAlternativa.fuente==='PALETAS'?'Paletas':'Producción efectiva'} ${fm(p.produccionAlternativa.valor)} (no se suman)`);
  const formula=l.ratioDisponible
    ?`${fm(l.produccionTotal)} ÷ ((${fm(l.minutosTranscurridos)} − ${fm(l.minutosParadasProgramadasDesc+l.minutosParadasNoProgramadasDesc)}) ÷ 60) = ${fm(l.ratio)} ${u}`
    :'No disponible';
  return `<details class="av-calculo"><summary>Cómo se calculó el ratio</summary><ul style="margin:6px 0 0 16px;padding:0;font-size:12px">
    <li>Producción utilizada: <b>${fm(l.produccionTotal)}</b> (fuente: ${[...new Set((l.productos||[]).filter(p=>p.produccion>0).map(p=>p.fuenteProduccion==='PALETAS'?'Paletas':p.fuenteProduccion==='PRODUCCION_EFECTIVA'?'Producción efectiva':'sin registro'))].join(', ')||'sin registro'})</li>
    <li>Inicio <b>${avEsc(l.inicio||'—')}</b> · corte <b>${avEsc(l.corte||'—')}</b>${l.finProductivoMs?' (fin productivo de la línea)':''}</li>
    <li>Tiempo transcurrido: <b>${fm(l.minutosTranscurridos)} min</b></li>
    <li>Paradas oficiales: programadas <b>${fm(l.minutosParadasProgramadasDesc)} min</b> · no programadas <b>${fm(l.minutosParadasNoProgramadasDesc)} min</b></li>
    <li>Tiempo efectivo: <b>${fm(l.minutosEfectivos)} min</b></li>
    <li>Fórmula (sin paradas): <b>${formula}</b></li>
    <li>Ratio real (con paradas): <b>${l.ratioDisponible&&avNum(l.minutosTranscurridos)>0?`${fm(l.produccionTotal)} ÷ (${fm(l.minutosTranscurridos)} ÷ 60) = ${avRatioRealTexto(l,u)}`:'No disponible'}</b> · diferencia <b>${avDiferenciaRatioTexto(l,u)}</b></li>${alt.map(a=>`<li>Conciliación — ${a}</li>`).join('')}</ul></details>`;
}
/* Botón del reporte por línea (PNG con la plantilla aprobada) de un snapshot. */
function avBotonReporteLinea(s,l){
  return l.reporte?`<div class="av-float-last-actions" style="margin-top:8px"><button class="btn btn-ghost btn-sm" onclick="avReporteLinea('${s.id}','${l.linea}')">🖼 REPORTE ${avEsc(l.nombre||l.linea)} (PNG)</button></div>`:'';
}
async function avReporteLinea(id,linea){
  const s=avanceEstado.todosSnapshots.find(x=>x.id===id)||avanceEstado.snapshots.find(x=>x.id===id);
  const l=s&&(s.lineas||[]).find(x=>x.linea===linea);
  if(!l)return;
  if(!l.reporte||!window.glacialReporteLinea){alert('Este avance se generó antes del reporte por línea: no tiene los datos congelados para dibujarlo.');return;}
  const canvas=await window.glacialReporteLinea.dibujar(l.reporte);
  avanceEstado.imagenActual={id,canvas,snapshot:s,linea};
  avAbrirImagen(canvas,s);
}
function avDetalleRatioLinea(l){
  const out=[];
  if(l.paradasExcedenTiempo)out.push('<p class="small-muted" style="color:#B3261E">Inconsistencia: las paradas registradas ('+avFmt(l.totalParadas)+' min) superan el tiempo transcurrido ('+avFmt(l.minutosTranscurridos)+' min). Corrige las paradas; el ratio no se calcula.</p>');
  out.push(avDetalleCalculoLinea(l));
  const bl=avBloquesPresentacionLinea(l);
  if(bl.length>1)out.push(`<div class="av-products">${bl.map(b=>`<span>${avEsc(avTituloPresentacion(l.linea,b))}: real <b>${avRatioRealTexto(b,l.unidadRatio)}</b> · sin paradas <b>${avRatioSinParadasTexto(b,l.unidadRatio)}</b> · diferencia <b>${avDiferenciaRatioTexto(b,l.unidadRatio)}</b></span>`).join('')}</div>`);
  const desc=l.minutosParadasDescontadas;
  if(desc!==undefined&&Math.abs(avNum(desc)-avNum(l.totalParadas))>=0.5)
    out.push(`<p class="small-muted">Tiempo efectivo ${avFmt(l.minutosEfectivos)} min = ${avFmt(l.minutosTranscurridos)} transcurridos − ${avFmt(desc)} descontados. La suma de paradas listadas es ${avFmt(l.totalParadas)} min: los solapes, las duraciones estándar y el corte del reporte ajustan lo descontado.</p>`);
  return out.join('');
}
/* Preparación para calcular sin abrir la pestaña Avance (la usa el bot de WhatsApp en Chromium sin pantalla).
   Lee de nuevo sync/avancesTurno y deja en memoria las paradas que el supervisor guardó hasta este instante (paradasOperativas), fija el
   turno y la fecha operativos (salvo que se haya elegido otro a mano) y activa la escucha para los cambios siguientes.
   Si la lectura falla LANZA el error: no se debe generar un reporte con «0 paradas» por no haber podido leer. Devuelve cuántas paradas hay. */
window.glacialAvancePreparar=async function(){
  window.__glxBotUltimoUso=Date.now(); // 12d-version-nueva.js no recarga la página del bot mientras arma un Avance/Cierre
  const ctx=avCtx();
  if(!avanceEstado.manual||!avanceEstado.fecha||!avanceEstado.turno){avanceEstado.fecha=ctx.fecha;avanceEstado.turno=ctx.turno;}
  const doc=await avRef().get();
  const data=doc.exists?doc.data():{};
  avanceEstado.paradasOperativas=Array.isArray(data.paradasOperativas)?data.paradasOperativas:[];
  avanceEstado.observacionesOperativas=Array.isArray(data.observacionesOperativas)?data.observacionesOperativas:[];
  avanceEstado.avancesUpdatedAt=avNum(data.updatedAt);
  if(!avanceEstado.unsubscribe)avEscuchar();
  const delTurno=avanceEstado.paradasOperativas.filter(p=>p&&!p.eliminada&&p.fecha===avanceEstado.fecha&&avTurnoCanon(p.turno)===avanceEstado.turno);
  return {ok:true,fecha:avanceEstado.fecha,turno:avanceEstado.turno,paradasOperativas:delTurno.length};
};
/* Último avance o cierre guardado de una línea (sus datos congelados), para compararlo con el semáforo actual. */
window.glacialUltimoAvanceLinea=function(linea,fecha,turno){
  const t=avTurnoCanon(turno);
  const s=(avanceEstado.todosSnapshots||[]).filter(x=>x&&x.fecha===fecha&&x.turno===t&&(x.lineas||[]).some(l=>l.linea===linea))
    .sort((a,b)=>avNum(b.generadoEn)-avNum(a.generadoEn))[0];
  const l=s&&s.lineas.find(x=>x.linea===linea);
  return l?{horaCorte:s.horaCorte,tipo:s.tipo,ratio:l.ratio,ratioDisponible:l.ratioDisponible,produccion:avNum(l.produccionTotal),minutosEfectivos:avNum(l.minutosEfectivos)}:null;
};
function avCerrarDetalle(){
  document.getElementById('av-detail-modal')?.classList.remove('open');
  if(!document.querySelector('.av-float-modal.open,.av-image-modal.open'))document.body.classList.remove('av-modal-open');
}
function avIrDetalle(id){document.getElementById(id)?.scrollIntoView({behavior:'smooth',block:'start'});}

/*
  ============================================================
  TAMAÑO DE LETRAS — IMAGEN AVANCE / CIERRE
  ============================================================
  MODIFICA SOLO ESTE VALOR si quieres cambiar todas las letras:
  1.00 = original | 1.20 = +20% | 1.25 = +25% | 1.30 = +30% | 1.40 = +40%
*/
/* Letras de la imagen (1.4: más legibles cuando WhatsApp la reduce). La imagen se dibuja a doble resolución (AV_IMAGEN_RESOLUCION) para que se vea nítida al ampliar. */
const AV_IMAGEN_ESCALA_TEXTO = 1.4;
const AV_IMAGEN_RESOLUCION = 2;

function avCanvasSnapshot(s){
  // Imagen POR FORMATO (27/11/2026: la planta pidió seguir con esta). La general por línea: avCanvasSnapshotGeneral.
  return avCanvasSnapshotFormatos(s);
}
function avCanvasSnapshotGeneral(s){
  if(window.glacialParadasTramo)return window.glacialParadasTramo.canvasGeneral(avModeloGeneral(s));
  return avCanvasSnapshotFormatos(s);
}
function avCanvasSnapshotFormatos(s){
  const W=1080, PAD=28;
  const BLUE='#0877A6',DARK='#033350',INK='#172B3A',STEEL='#44535F',MUTED='#5E6D78',BG='#F3F6F8',LINE='#DCE3E8',WHITE='#FFFFFF',GOOD='#2E8B57',WARN='#D89216',BAD='#C0392B';

  /*
     IMPORTANTE:
     La imagen usa EXACTAMENTE la misma agrupación física que el texto:
       LÍNEA -> FORMATO FÍSICO -> MARCAS.
     Ejemplos:
       PET1 2.5 L: Cuisine + Cuisine C/S + Scala = UN SOLO BLOQUE.
       PET2 1.5 L y PET2 1 L = DOS BLOQUES DISTINTOS.
  */
  const grupos=[];
  (s.lineas||[]).forEach(l=>{
    const bloques=avBloquesPresentacionLinea(l);
    if(bloques.length){
      // Con más de un formato (tamaño o tipo de agua), un encabezado agrupa los de la línea: «PET2 · 3 FORMATOS».
      bloques.forEach((b,i)=>grupos.push({linea:l,bloque:b,sinProduccion:false,
        cabecera:i===0&&bloques.length>1?`${AVANCE_NOMBRES[l.linea]||l.nombre||l.linea} · ${bloques.length} FORMATOS`:''}));
    }else{
      grupos.push({linea:l,bloque:null,sinProduccion:true});
    }
  });

  /*
     ALTURA DE CADA TARJETA = la misma secuencia de pasos con la que se dibuja (no una estimación aparte).
     Antes la estimación quedaba corta: la última parada de cada tarjeta quedaba tapada por la tarjeta siguiente.
     Las descripciones largas de paradas y las observaciones se parten en varias líneas y su alto se suma.
  */
  const c=document.createElement('canvas');c.width=W;c.height=10;const x=c.getContext('2d');
  const E=Math.max(1,AV_IMAGEN_ESCALA_TEXTO),paso=v=>Math.round(v*E),fz=v=>Math.round(v*AV_IMAGEN_ESCALA_TEXTO);
  const wrap=(txt,maxWidth)=>{const words=String(txt||'').split(/\s+/);const rows=[];let row='';for(const w of words){const test=row?row+' '+w:w;if(x.measureText(test).width>maxWidth&&row){rows.push(row);row=w;}else row=test;}if(row)rows.push(row);return rows.length?rows:[''];};
  const ANCHO_DESC_PARADA=W-PAD*2-180-130;      // entre la etiqueta PROGRAMADA/NO PROG. y los minutos
  const filasParada=p=>{x.font=`${fz(14)}px Arial`;return wrap(p.descripcion,ANCHO_DESC_PARADA).slice(0,3);};
  const filasObs=o=>{x.font=`${fz(13)}px Arial`;return wrap('• '+o,W-PAD*2-60).slice(0,2);};
  const datosGrupo=g=>{
    const l=g.linea,b=g.bloque;
    return {
      prods:g.sinProduccion?[]:(b?.productos||[]),
      paradas:[...(g.sinProduccion?(l.paradas||[]):(b?.paradas||[])),...(g.sinProduccion?[]:(b?.paradasAvance||[]))],
      observaciones:g.sinProduccion?(l.observaciones||[]):(b?.observaciones||[])
    };
  };
  const altoParada=p=>paso(29)+(filasParada(p).length-1)*paso(20);
  const altoRealGrupo=g=>{
    const d=datosGrupo(g);
    let h=82+55+55+27+paso(26)+Math.max(1,d.prods.length)*paso(30)+27+paso(26);
    h+=d.paradas.length?d.paradas.reduce((s,p)=>s+altoParada(p),0):paso(29);
    if(d.observaciones.length)h+=25+23+d.observaciones.reduce((s,o)=>s+filasObs(o).length*22,0);
    const sf=g.sinProduccion?[]:(g.bloque?.paradasSinFormato||[]);
    if(sf.length)h+=27+paso(26)+paso(20)+sf.reduce((s,p)=>s+altoParada(p),0);
    return h+8;
  };

  /* RESUMEN: cada dato en su columna según su ancho real; si no caben cuatro en una fila, van en dos filas de dos. */
  const r=s.resumen||{};
  const rs=[`Producción planta: ${avFmt(r.produccionTotal)}`,`Paradas: ${avFmt(r.totalParadas)} min`,`Personal: ${avFmt(r.personal)}${avNum(r.personalPendientes)>0?' (+'+avNum(r.personalPendientes)+' pend.)':''}`,`Líneas: ${avFmt(r.lineasTrabajadas)}`];
  x.font=`700 ${fz(17)}px Arial`;
  const anchoResumen=W-PAD*2-40,GAP_RESUMEN=28;
  const columnasResumen=rs.reduce((a,t)=>a+x.measureText(t).width,0)+GAP_RESUMEN*(rs.length-1)<=anchoResumen?4:2;
  const altoResumen=columnasResumen===4?105:140;
  const altoVacio=grupos.length?0:90;

  const ALTO_CABECERA=paso(34);
  const H=Math.max(grupos.length?1350:0,250+altoVacio+grupos.reduce((a,g)=>a+altoRealGrupo(g)+18+(g.cabecera?ALTO_CABECERA:0),0)+altoResumen+180);
  const K=AV_IMAGEN_RESOLUCION;c.width=W*K;c.height=H*K;x.scale(K,K);      // dibujo en 1 080 px lógicos, lienzo al doble de resolución
  const rr=(cx,cy,cw,ch,r=10)=>{x.beginPath();x.moveTo(cx+r,cy);x.arcTo(cx+cw,cy,cx+cw,cy+ch,r);x.arcTo(cx+cw,cy+ch,cx,cy+ch,r);x.arcTo(cx,cy+ch,cx,cy,r);x.arcTo(cx,cy,cx+cw,cy,r);x.closePath();};
  const card=(cx,cy,cw,ch,fill=WHITE,stroke=LINE)=>{x.fillStyle=fill;rr(cx,cy,cw,ch,9);x.fill();x.strokeStyle=stroke;x.lineWidth=1;rr(cx,cy,cw,ch,9);x.stroke();};
  const fit=(txt,max,size=18,weight='400')=>{
    // También respeta AV_IMAGEN_ESCALA_TEXTO al ajustar textos largos.
    let z=Math.round(size*AV_IMAGEN_ESCALA_TEXTO);
    const minimo=Math.max(10,Math.round(10*AV_IMAGEN_ESCALA_TEXTO));
    do{x.font=`${weight} ${z}px Arial`;z--;}while(z>minimo&&x.measureText(String(txt)).width>max);
    return x.font;
  };
  const divider=(y)=>{x.strokeStyle=LINE;x.beginPath();x.moveTo(PAD+18,y);x.lineTo(W-PAD-18,y);x.stroke();};

  x.fillStyle=BG;x.fillRect(0,0,W,H);
  x.fillStyle=DARK;x.fillRect(0,0,W,205);
  x.fillStyle=WHITE;x.font=`700 ${Math.round(31*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText('GLACIAL',55,56);
  x.font=`700 ${Math.round(40*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText(avTituloSnapshot(s),275,62);
  x.font=`700 ${Math.round(26*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText(`TURNO ${s.turno}`,275,101);
  x.font=`${Math.round(19*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;{ // las tres columnas se colocan una tras otra según lo que miden (con letra más grande ya no caben en posiciones fijas)
    const tF=`Fecha: ${avFechaBonita(s.fecha)}`,tH=`Hora: ${s.horaCorte||'—'}`,tU=`Último registro: ${avTextoUltimoRegistro(s)}`,sep=36;
    const xH=Math.max(330,55+x.measureText(tF).width+sep),xU=Math.max(480,xH+x.measureText(tH).width+sep);
    x.fillText(tF,55,154);x.fillText(tH,xH,154);x.fillText(tU,xU,154);
  }
  x.font=`${Math.round(16*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillStyle='#D9EAF3';x.fillText(`Horario del turno: ${avTurnoHorario(s.turno,s)}${avTextoGenerado(s)}`,55,184);

  let y=228;
  x.fillStyle=BLUE;rr(PAD,y,W-PAD*2,48,8);x.fill();x.fillStyle=WHITE;x.font=`700 ${Math.round(22*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText('DETALLE DE PRODUCCIÓN POR FORMATO',48,y+31);y+=64;
  if(!grupos.length){
    card(PAD,y,W-PAD*2,72,'#F8FBFD',LINE);x.fillStyle=STEEL;x.font=`700 ${fz(17)}px Arial`;x.fillText(AV_SIN_LINEAS,PAD+20,y+44);y+=altoVacio;
  }

  grupos.forEach(g=>{
    const l=g.linea,b=g.bloque;
    const prods=g.sinProduccion?[]:(b.productos||[]);
    const paradasBloque=g.sinProduccion?(l.paradas||[]):(b.paradas||[]);
    const paradasOperativas=g.sinProduccion?[]:(b.paradasAvance||[]);
    const paradas=[...paradasBloque,...paradasOperativas];
    const observaciones=g.sinProduccion?(l.observaciones||[]):(b.observaciones||[]);
    const produccionTotal=g.sinProduccion?0:b.produccionTotal;
    const inicio=g.sinProduccion?(l.inicio||'—'):(b.inicio||l.inicio||'—');
    const fuenteRatio=g.sinProduccion?l:b;
    const ratioRealTxt=avRatioRealTexto(fuenteRatio,l.unidadRatio),ratioSinTxt=avRatioSinParadasTexto(fuenteRatio,l.unidadRatio)+(avParadasExcedenMin(fuenteRatio)?' · paradas > tiempo':''),difTxt=avDiferenciaRatioTexto(fuenteRatio,l.unidadRatio);
    const consumo=g.sinProduccion?0:b.consumo;
        const personalTxt=g.sinProduccion?avPersonalTexto(l):avPersonalTexto(b);
    const totalParadas=paradas.reduce((s,p)=>s+avNum(p.minutos),0);
    const titulo=g.sinProduccion?(l.nombre||l.linea):avTituloPresentacion(l.linea,b);
    // Usar exactamente el mismo cálculo empleado para dimensionar el canvas.
    // Así ninguna línea finalizada queda fuera de la imagen por recorte vertical.
    const h=altoRealGrupo(g);
    if(g.cabecera){
      x.fillStyle=DARK;x.font=`700 ${fz(16)}px Arial`;x.fillText(g.cabecera,PAD+4,y+paso(20));
      const fin=PAD+4+x.measureText(g.cabecera).width+12;
      x.strokeStyle=BLUE;x.globalAlpha=.35;x.lineWidth=2;x.beginPath();x.moveTo(fin,y+paso(14));x.lineTo(W-PAD,y+paso(14));x.stroke();x.globalAlpha=1;x.lineWidth=1;
      y+=ALTO_CABECERA;
    }

    card(PAD,y,W-PAD*2,h);
    x.fillStyle='#E8F7FE';rr(PAD,y,W-PAD*2,58,9);x.fill();
    // El título puede llevar el tipo de agua («PET2 – 625 ML · SABORIZADA»): se achica si no cabe junto a «PRODUCCIÓN REGISTRADA».
    x.fillStyle=DARK;fit(titulo,W-PAD*2-40-Math.round(260*AV_IMAGEN_ESCALA_TEXTO),25,'700');x.fillText(titulo,PAD+20,y+37);
    x.textAlign='right';x.fillStyle=g.sinProduccion?WARN:GOOD;x.font=`700 ${Math.round(15*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText(g.sinProduccion?'LÍNEA INICIADA':'PRODUCCIÓN REGISTRADA',W-PAD-20,y+35);x.textAlign='left';

    let cy=y+82;
    // Dos filas: datos de la línea y, debajo, los dos ratios con su diferencia (la pérdida por paradas en rojo).
    const fila=(lista,colorValor)=>{
      const mw=(W-PAD*2-40)/lista.length;
      lista.forEach((m,i)=>{const mx=PAD+20+i*mw;x.fillStyle=STEEL;x.font=`${Math.round(13*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText(m[0],mx,cy);x.fillStyle=(colorValor&&colorValor[i])||INK;fit(m[1],mw-12,17,'700');x.fillText(m[1],mx,cy+24);});
      cy+=55;
    };
    fila([
      ['Inicio',inicio],
      ['Producción',`${avFmt(produccionTotal)} ${avUnidadProduccion(l.linea).toUpperCase()}`],
      ['Consumo',consumo?`${avFmt(consumo)} L/H`:'—'],
      ['Personal',personalTxt]
    ]);
    fila([
      ['Ratio real (con paradas)',ratioRealTxt],
      ['Ratio sin paradas',ratioSinTxt],
      ['Diferencia por paradas',difTxt]
    ],[DARK,INK,difTxt==='—'?INK:BAD]);
    divider(cy);cy+=27;

    x.fillStyle=BLUE;x.font=`700 ${Math.round(15*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText('MARCAS PRODUCIDAS',PAD+20,cy);cy+=Math.round(26*Math.max(1,AV_IMAGEN_ESCALA_TEXTO));
    if(prods.length){
      prods.forEach(p=>{
        x.fillStyle=INK;x.font=`700 ${Math.round(16*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText(avProductoWhatsApp(p),PAD+28,cy);
        x.textAlign='right';x.fillStyle=DARK;x.font=`700 ${Math.round(16*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText(`${avFmt(p.produccion)} ${avUnidadProduccion(l.linea).toUpperCase()}`,W-PAD-22,cy);x.textAlign='left';cy+=Math.round(30*Math.max(1,AV_IMAGEN_ESCALA_TEXTO));
      });
    }else{x.fillStyle=MUTED;x.font=`${Math.round(14*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText('Sin producción registrada.',PAD+28,cy);cy+=Math.round(30*Math.max(1,AV_IMAGEN_ESCALA_TEXTO));}

    divider(cy);cy+=27;
    x.fillStyle=BAD;x.font=`700 ${Math.round(15*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText(`PARADAS DE ${titulo}`,PAD+20,cy);
    x.textAlign='right';x.fillText(`TOTAL: ${avFmt(totalParadas)} min`,W-PAD-20,cy);x.textAlign='left';cy+=Math.round(26*Math.max(1,AV_IMAGEN_ESCALA_TEXTO));
    if(paradas.length){
      paradas.forEach(p=>{
        x.fillStyle=p.tipo==='NO_PROGRAMADA'?BAD:WARN;x.font=`700 ${Math.round(12*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText(p.tipo==='NO_PROGRAMADA'?'NO PROG.':'PROGRAMADA',PAD+28,cy);
        x.textAlign='right';x.fillStyle=DARK;x.font=`700 ${Math.round(14*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText(`${avFmt(p.minutos)} min`,W-PAD-22,cy);x.textAlign='left';
        // Descripción larga: se parte en filas (hasta 3) y la tarjeta ya reservó ese alto (altoParada).
        const filas=filasParada(p);x.fillStyle=INK;x.font=`${fz(14)}px Arial`;
        filas.forEach((f,k)=>x.fillText(f,PAD+180,cy+k*paso(20)));
        cy+=altoParada(p);
      });
    }else{x.fillStyle=MUTED;x.font=`${Math.round(14*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText('Sin paradas registradas.',PAD+28,cy);cy+=Math.round(29*Math.max(1,AV_IMAGEN_ESCALA_TEXTO));}

    const sinFormato=g.sinProduccion?[]:(b.paradasSinFormato||[]);
    if(sinFormato.length){
      divider(cy);cy+=27;
      x.fillStyle=WARN;x.font=`700 ${fz(15)}px Arial`;x.fillText(`⚠ PARADAS SIN FORMATO · ${AVANCE_NOMBRES[l.linea]||l.linea}`,PAD+20,cy);
      x.textAlign='right';x.fillText(`TOTAL: ${avFmt(sinFormato.reduce((s,p)=>s+avNum(p.minutos),0))} min`,W-PAD-20,cy);x.textAlign='left';cy+=paso(26);
      x.fillStyle=MUTED;x.font=`${fz(13)}px Arial`;x.fillText('No se suman a ningún formato: elige su marca en Avance y cierre.',PAD+28,cy-6);cy+=paso(20);
      sinFormato.forEach(p=>{
        x.fillStyle=p.tipo==='NO_PROGRAMADA'?BAD:WARN;x.font=`700 ${fz(12)}px Arial`;x.fillText(p.tipo==='NO_PROGRAMADA'?'NO PROG.':'PROGRAMADA',PAD+28,cy);
        x.textAlign='right';x.fillStyle=DARK;x.font=`700 ${fz(14)}px Arial`;x.fillText(`${avFmt(p.minutos)} min`,W-PAD-22,cy);x.textAlign='left';
        const filas=filasParada(p);x.fillStyle=INK;x.font=`${fz(14)}px Arial`;filas.forEach((f,k)=>x.fillText(f,PAD+180,cy+k*paso(20)));
        cy+=altoParada(p);
      });
    }

    if(observaciones.length){
      divider(cy);cy+=25;x.fillStyle=BLUE;x.font=`700 ${Math.round(14*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText('OBSERVACIONES',PAD+20,cy);cy+=23;
      observaciones.forEach(o=>{x.fillStyle=STEEL;x.font=`${Math.round(13*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;const rows=wrap('• '+o,W-PAD*2-60).slice(0,2);rows.forEach(r=>{x.fillText(r,PAD+28,cy);cy+=22;});});
    }
    y+=h+18;
  });

  card(PAD,y,W-PAD*2,altoResumen,'#F8FBFD',LINE);x.fillStyle=BLUE;x.font=`700 ${Math.round(17*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText('RESUMEN DEL AVANCE',PAD+20,y+28);
  // Columnas según el ancho real de cada texto (antes eran fijas de 245 px y «Producción planta» se montaba sobre «Paradas»).
  x.font=`700 ${fz(17)}px Arial`;
  if(columnasResumen===4){
    let rx=PAD+20;rs.forEach((t,i)=>{x.fillStyle=i===1?BAD:DARK;x.fillText(t,rx,y+70);rx+=x.measureText(t).width+GAP_RESUMEN;});
  }else{
    const colW=anchoResumen/2;
    rs.forEach((t,i)=>{x.fillStyle=i===1?BAD:DARK;fit(t,colW-16,17,'700');x.fillText(t,PAD+20+(i%2)*colW,y+66+Math.floor(i/2)*38);});
  }
  y+=altoResumen+23;x.strokeStyle=LINE;x.beginPath();x.moveTo(PAD,y);x.lineTo(W-PAD,y);x.stroke();y+=28;
  x.fillStyle=STEEL;x.font=`${Math.round(15*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText(`Generado por: ${s.supervisor||s.generadoPor||'—'}`,PAD,y);
  x.textAlign='right';x.fillStyle=DARK;x.font=`700 ${Math.round(20*AV_IMAGEN_ESCALA_TEXTO)}px Arial`;x.fillText('GLACIAL · Control de Producción',W-PAD,y);x.textAlign='left';
  return c;
}

async function avGenerarImagen(id){
  const s=avanceEstado.todosSnapshots.find(x=>x.id===id)||avanceEstado.snapshots.find(x=>x.id===id);
  if(!s)return;
  const canvas=avCanvasSnapshot(s);
  avanceEstado.imagenActual={id,canvas,snapshot:s};
  avAbrirImagen(canvas,s);
}
function avAbrirImagen(canvas,s){
  let modal=document.getElementById('av-image-modal');
  if(!modal){modal=document.createElement('div');modal.id='av-image-modal';modal.className='av-image-modal';modal.addEventListener('click',e=>{if(e.target===modal)avCerrarImagen();});document.body.appendChild(modal);}
  modal.innerHTML=`<div class="av-image-dialog"><header><div><small>IMAGEN GENERADA</small><h2>${s.tipo==='CIERRE'?'CIERRE':'AVANCE'} · ${avFechaBonita(s.fecha)}</h2></div><button onclick="avCerrarImagen()">✕</button></header><div class="av-image-preview"></div><footer><button class="btn btn-primary" onclick="avDescargarImagen()">DESCARGAR PNG</button><button class="btn btn-ghost" onclick="avCopiarImagen()">COPIAR IMAGEN</button>${navigator.share?'<button class="btn btn-ghost" onclick="avCompartirImagen()">COMPARTIR</button>':''}</footer></div>`;
  modal.querySelector('.av-image-preview').appendChild(canvas);
  modal.classList.add('open');document.body.classList.add('av-modal-open');
}
function avCerrarImagen(){document.getElementById('av-image-modal')?.classList.remove('open');if(!document.querySelector('.av-float-modal.open,.av-detail-modal.open'))document.body.classList.remove('av-modal-open');}
function avCanvasBlob(){return new Promise(resolve=>avanceEstado.imagenActual?.canvas?.toBlob(resolve,'image/png',1));}
async function avDescargarImagen(){
  const blob=await avCanvasBlob();if(!blob)return;
  const s=avanceEstado.imagenActual.snapshot,a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=`GLACIAL_${s.tipo}_${avanceEstado.imagenActual.linea?avanceEstado.imagenActual.linea+'_':''}${s.fecha}_${s.turno}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function avCopiarImagen(){
  try{
    const blob=await avCanvasBlob();
    if(!blob||!navigator.clipboard||typeof ClipboardItem==='undefined')throw Error();
    await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
    avAviso('Imagen copiada al portapapeles.');
  }catch{alert('Este navegador no permite copiar imágenes directamente. Usa Descargar PNG.');}
}
async function avCompartirImagen(){
  try{
    const blob=await avCanvasBlob();if(!blob)return;
    const s=avanceEstado.imagenActual.snapshot,file=new File([blob],`GLACIAL_${s.tipo}_${s.fecha}.png`,{type:'image/png'});
    if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:`GLACIAL ${s.tipo}`});
    else alert('Tu dispositivo no permite compartir archivos desde el navegador.');
  }catch(e){if(e?.name!=='AbortError')console.error(e);}
}

function avPantallaOperativaVisible(){
  const app=document.getElementById('app-screen'),selector=document.getElementById('report-select-screen');
  return !!app&&getComputedStyle(app).display!=='none'&&(!selector||getComputedStyle(selector).display==='none');
}
/* CELULAR: el botón va fijo abajo a la derecha por CSS y por JS. Mismo punto de corte que el CSS móvil (max-width:700px).
   En móvil NO se aplican las coordenadas guardadas (left/top de escritorio) ni se arrastra: así no puede tapar el encabezado ni el horario. */
function avEsMovil(){try{return window.matchMedia('(max-width:700px)').matches;}catch(_){return innerWidth<=700;}}
/* Deja la instancia coherente con el modo actual: móvil → sin propiedades inline de posición; escritorio → posición guardada válida. */
function avNormalizarBotonFlotante(btn){
  if(!btn)return;
  const props=['left','top','right','bottom'];
  if(avEsMovil()){
    btn.classList.add('av-floating-movil');btn.classList.remove('dragging');
    props.forEach(p=>btn.style.removeProperty(p));
    btn.setAttribute('data-modo','movil');
  }else{
    btn.classList.remove('av-floating-movil');btn.setAttribute('data-modo','escritorio');
    const tieneInline=props.some(p=>btn.style.getPropertyValue(p));
    if(tieneInline){   // reubica dentro de la pantalla (p. ej. tras cambiar el tamaño de la ventana)
      const r=btn.getBoundingClientRect(),lim=avLimitarPosicionFlotante(btn,r.left,r.top);
      btn.style.left=lim.left+'px';btn.style.top=lim.top+'px';btn.style.right='auto';btn.style.bottom='auto';
    }else avRestaurarPosicionFlotante(btn);
  }
}
function avLimitarPosicionFlotante(btn,left,top){
  const margen=8,maxLeft=Math.max(margen,innerWidth-btn.offsetWidth-margen),maxTop=Math.max(margen,innerHeight-btn.offsetHeight-margen);
  return {left:Math.min(Math.max(margen,left),maxLeft),top:Math.min(Math.max(margen,top),maxTop)};
}
function avGuardarPosicionFlotante(btn){try{const r=btn.getBoundingClientRect();localStorage.setItem('glacial_avance_flotante_pos',JSON.stringify({left:Math.round(r.left),top:Math.round(r.top)}));}catch(_){}}
function avRestaurarPosicionFlotante(btn){
  if(avEsMovil())return;   // las coordenadas guardadas son de escritorio
  try{const raw=localStorage.getItem('glacial_avance_flotante_pos');if(!raw)return;const p=JSON.parse(raw),lim=avLimitarPosicionFlotante(btn,avNum(p.left),avNum(p.top));btn.style.left=lim.left+'px';btn.style.top=lim.top+'px';btn.style.right='auto';btn.style.bottom='auto';}catch(_){}
}
function avActivarArrastre(btn){
  avRestaurarPosicionFlotante(btn);
  let drag=false,movio=false,ox=0,oy=0,x0=0,y0=0;
  const UMBRAL=8;

    btn.addEventListener('pointerdown',e=>{
    if(avEsMovil())return;   // en celular no se arrastra: el botón queda fijo abajo a la derecha
    if(e.pointerType==='mouse'&&e.button!==0)return;
    const r=btn.getBoundingClientRect();
    drag=true;movio=false;
    x0=e.clientX;y0=e.clientY;
    ox=e.clientX-r.left;oy=e.clientY-r.top;
    btn.classList.add('dragging');
    try{btn.setPointerCapture(e.pointerId)}catch(_){}
  });

  btn.addEventListener('pointermove',e=>{
    if(!drag)return;
    const dx=Math.abs(e.clientX-x0),dy=Math.abs(e.clientY-y0);
    if(!movio&&dx<UMBRAL&&dy<UMBRAL)return;
    movio=true;
    const p=avLimitarPosicionFlotante(btn,e.clientX-ox,e.clientY-oy);
    btn.style.left=p.left+'px';btn.style.top=p.top+'px';
    btn.style.right='auto';btn.style.bottom='auto';
    if(e.cancelable)e.preventDefault();
  });

  const terminar=e=>{
    if(!drag)return;
    drag=false;btn.classList.remove('dragging');
    try{btn.releasePointerCapture(e.pointerId)}catch(_){}
    if(movio)avGuardarPosicionFlotante(btn);
    else avAbrirFlotante();
  };

  btn.addEventListener('pointerup',terminar);
  btn.addEventListener('pointercancel',()=>{drag=false;movio=false;btn.classList.remove('dragging');});

  // Respaldo para navegadores móviles donde Pointer Events/touch-action
  // pueden impedir que un toque corto llegue correctamente a pointerup.
    btn.addEventListener('click',e=>{
    if(avEsMovil()){avAbrirFlotante();return;}   // celular: un solo toque abre (no hay arrastre)
    if(movio){e.preventDefault();return;}
    if(!drag && e.detail===0)avAbrirFlotante();
  });
}
/* Espacio al final del contenido para poder desplazar cualquier control que quede bajo el botón (solo mientras existe). */
function avReservarEspacioFlotante(){document.body.classList.toggle('av-con-flotante',!!document.getElementById('av-floating-trigger'));}
/* Normaliza el botón al cargar, al cambiar el tamaño, al girar el teléfono y al volver de un modal. Los listeners se registran UNA vez. */
function avEnlazarNormalizacionFlotante(){
  if(window.__avFlotanteEnlazado)return;window.__avFlotanteEnlazado=true;
  let tarea=0;
  const agendar=()=>{clearTimeout(tarea);tarea=setTimeout(()=>{try{avNormalizarBotonFlotante(document.getElementById('av-floating-trigger'));}catch(_){/* sin botón */}},60);};
  window.addEventListener('resize',agendar);
  window.addEventListener('orientationchange',()=>setTimeout(agendar,200));
  try{const mq=window.matchMedia('(max-width:700px)');(mq.addEventListener?mq.addEventListener('change',agendar):mq.addListener&&mq.addListener(agendar));}catch(_){/* sin matchMedia */}
}
function avInstalarBotonFlotante(){
  avInstalarEstilos();avEnlazarNormalizacionFlotante();
  const todos=document.querySelectorAll('#av-floating-trigger,.av-floating-trigger');
  const existente=todos[0]||null;
  for(let i=1;i<todos.length;i++)todos[i].remove();   // una sola instancia
  if(!state?.user||!tienePermiso('avanceProduccion')||!avPantallaOperativaVisible()){existente?.remove();avReservarEspacioFlotante();return;}
  if(existente){avNormalizarBotonFlotante(existente);avReservarEspacioFlotante();return;}
    const b=document.createElement('button');b.id='av-floating-trigger';b.type='button';b.className='av-floating-trigger';
  b.setAttribute('aria-label','Abrir Avance y Cierre de turno');b.title='Avance y Cierre de turno';
  b.innerHTML='<span class="av-drag-handle" aria-hidden="true">⋮⋮</span><span aria-hidden="true">▤</span><b>Avance / Cierre</b>';
  document.body.appendChild(b);avActivarArrastre(b);avNormalizarBotonFlotante(b);avReservarEspacioFlotante();
}

function avMesBase(){
  const [y,m]=(avanceEstado.mesCalendario||avanceEstado.fecha.slice(0,7)).split('-').map(Number);
  return new Date(y,m-1,1,12);
}
function avMoverMes(delta){
  const d=avMesBase();d.setMonth(d.getMonth()+delta);
  avanceEstado.mesCalendario=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;avDibujar();
}
function avSeleccionarFecha(fecha){avanceEstado.manual=true;avanceEstado.fecha=fecha;avanceEstado.pagina=1;avAplicarSeleccion();avDibujar();}
function avSeleccionarTurno(turno){avanceEstado.manual=true;avanceEstado.turno=avTurnoCanon(turno);avanceEstado.pagina=1;avAplicarSeleccion();avDibujar();}
function avCalendarioHtml(){
  const d=avMesBase(),y=d.getFullYear(),m=d.getMonth(),first=(new Date(y,m,1,12).getDay()+6)%7,days=new Date(y,m+1,0).getDate();
  const titulo=d.toLocaleDateString('es-PE',{month:'long',year:'numeric'}).toUpperCase();
  let cells='';for(let i=0;i<first;i++)cells+='<span class="empty"></span>';
  for(let day=1;day<=days;day++){
    const f=`${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const regs=avanceEstado.todosSnapshots.filter(s=>s.fecha===f);
    const cierre=regs.some(s=>s.tipo==='CIERRE'),avances=regs.some(s=>s.tipo==='AVANCE');
    const cls=cierre?'closed':avances?'partial':'none';
    cells+=`<button class="${cls} ${f===avanceEstado.fecha?'selected':''}" onclick="avSeleccionarFecha('${f}')"><b>${day}</b><i></i></button>`;
  }
  return `<div class="av-calendar"><div class="av-calendar-head"><button onclick="avMoverMes(-1)">‹</button><strong>${titulo}</strong><button onclick="avMoverMes(1)">›</button></div><div class="av-week"><span>LU</span><span>MA</span><span>MI</span><span>JU</span><span>VI</span><span>SA</span><span>DO</span></div><div class="av-days">${cells}</div><div class="av-legend"><span><i class="blue"></i>Avances</span><span><i class="green"></i>Cierre</span><span><i class="gray"></i>Sin registros</span></div></div>`;
}
function avTimelineHtml(){
  const avances=avanceEstado.snapshots.filter(s=>s.tipo==='AVANCE').slice().sort((a,b)=>avNum(a.generadoEn)-avNum(b.generadoEn));
  const cierre=avUltimoSnapshot('CIERRE');
  const filas=avances.map(s=>`<div class="av-time-row done"><time>${avEsc(s.horaCorte||'—')}</time><div><b>AVANCE DE PRODUCCIÓN</b><small>Corte ${avEsc(s.horaCorte||'—')} · generado ${avEsc(avHoraDesdeMs(s.generadoEn)||s.horaCorte||'—')} por ${avEsc(s.supervisor||s.generadoPor||'—')}</small>${avAccionesSnapshot(s)}</div></div>`).join('');
  return `<div class="av-timeline">${filas||'<div class="av-time-row pending"><time>—</time><div><b>SIN AVANCES GENERADOS</b><small>Puedes generar un avance en cualquier momento del turno.</small></div></div>'}<div class="av-time-row ${cierre?'done':'pending'}"><time>${cierre?avEsc(cierre.horaCorte||'—'):'—'}</time><div><b>${cierre?'CIERRE DE TURNO':'CIERRE PENDIENTE'}</b>${cierre?`<small>Generado ${avEsc(avHoraDesdeMs(cierre.generadoEn)||cierre.horaCorte||'—')} por ${avEsc(cierre.supervisor||cierre.generadoPor||'—')}</small>${avAccionesSnapshot(cierre)}`:'<small>El cierre se genera manualmente cuando corresponda.</small>'}</div></div></div>${window.glacialCorreccionParadas?window.glacialCorreccionParadas.avisoPosterior():''}`;
}
function avHistorialGeneralHtml(){
  const tipo=avanceEstado.filtroTipo;
  let rows=avanceEstado.todosSnapshots.slice();
  if(tipo!=='TODOS')rows=rows.filter(s=>s.tipo===tipo);
  rows.sort((a,b)=>avNum(b.generadoEn)-avNum(a.generadoEn));
  const pageSize=10,pages=Math.max(1,Math.ceil(rows.length/pageSize));avanceEstado.pagina=Math.min(avanceEstado.pagina,pages);
  rows=rows.slice((avanceEstado.pagina-1)*pageSize,avanceEstado.pagina*pageSize);
  return `<section class="av-general"><div class="av-section-head"><div><h3>HISTORIAL GENERAL</h3><p>Avances y cierres guardados como snapshots.</p></div><select onchange="avanceEstado.filtroTipo=this.value;avanceEstado.pagina=1;avDibujar()"><option value="TODOS" ${tipo==='TODOS'?'selected':''}>Todos</option><option value="AVANCE" ${tipo==='AVANCE'?'selected':''}>Avances</option><option value="CIERRE" ${tipo==='CIERRE'?'selected':''}>Cierres</option></select></div><div class="av-table-wrap"><table><thead><tr><th>FECHA</th><th>TURNO</th><th>TIPO</th><th>HORA</th><th>PRODUCCIÓN</th><th>ESTADO</th><th>ACCIONES</th></tr></thead><tbody>${rows.map(s=>`<tr><td>${avFechaBonita(s.fecha)}</td><td>${avEsc(s.turno)}</td><td>${s.tipo}</td><td>${avEsc(s.horaCorte||'—')}</td><td>${avFmt(s.resumen?.produccionTotal)}</td><td><span class="av-badge-ok">GENERADO</span></td><td>${avAccionesSnapshot(s)}</td></tr>`).join('')||'<tr><td colspan="7">Sin registros.</td></tr>'}</tbody></table></div><div class="av-pages"><button ${avanceEstado.pagina<=1?'disabled':''} onclick="avanceEstado.pagina--;avDibujar()">Anterior</button><span>${avanceEstado.pagina} / ${pages}</span><button ${avanceEstado.pagina>=pages?'disabled':''} onclick="avanceEstado.pagina++;avDibujar()">Siguiente</button></div></section>`;
}
function renderAvanceProduccion(main){
  avInstalarEstilos();if(!tienePermiso('avanceProduccion'))return;
  const ctx=avCtx();
  if(!avanceEstado.fecha)avanceEstado.fecha=ctx.fecha;
  if(!avanceEstado.turno)avanceEstado.turno=ctx.turno;
  if(!avanceEstado.mesCalendario)avanceEstado.mesCalendario=avanceEstado.fecha.slice(0,7);
  main.innerHTML=`<section class="av2"><div id="av-module-content"></div></section>`;
  avInstalarBotonFlotante();
  if(!avanceEstado.unsubscribe)avEscuchar();else{avAplicarSeleccion();avDibujar();}
}
function avDibujar(){
  const root=document.getElementById('av-module-content');if(!root)return;
  avAsegurarDistribucion();
  const ctx=avCtx(),actual=avanceEstado.fecha===ctx.fecha&&avanceEstado.turno===ctx.turno;
  root.innerHTML=`
    <header class="av2-head"><div><span class="av-eyebrow">GESTIÓN OPERATIVA</span><h2>AVANCE Y CIERRE DE TURNO</h2><p>Gestión y consulta de avances/cierres con información de Producción, Paletas, Paradas y Personal.</p></div><div class="av2-context"><b>${actual?'TURNO ACTUAL':'CONSULTA HISTÓRICA'}${avChipTolerancia()} · ${avEsc(avNombreTurnoPantalla(avanceEstado.turno))}</b><span>${avFechaBonita(avanceEstado.fecha)}</span><span>Supervisor actual: ${avEsc(avNombreUsuario()||'—')}</span></div></header>
    ${actual&&avPuedeGenerar()?`<div class="av-module-actions"><button class="btn btn-primary" onclick="avGenerarAhora()">GENERAR AVANCE AHORA</button><button class="btn btn-ghost" onclick="avAbrirParadas()">+ AGREGAR PARADAS</button><button class="btn btn-ghost" onclick="avAbrirObservaciones()">+ OBSERVACIONES</button>${avBotonAjustarPersonal()}<button class="btn btn-ghost" onclick="avGenerarCierreAhora()">GENERAR CIERRE DE TURNO</button></div>`:''}
    ${!actual&&avPuedeGenerar()?avAccionesHistoricoHtml():''}
    ${!avPuedeGenerar()?avParadasTardiasHtml():''}
    ${window.glacialParadasUnicas?window.glacialParadasUnicas.avanceParadasTurnoHtml():''}
    ${avHorariosLineasHtml()}
    ${avAdminMigracionHtml()}
    <div id="av-estado" class="av-inline-status"></div>
    <div class="av-module-grid"><aside>${avCalendarioHtml()}<div class="av-turn-filter"><strong>TURNOS</strong>${['DÍA','NOCHE'].map(t=>`<button class="${avanceEstado.turno===t?'active':''}" onclick="avSeleccionarTurno('${t}')">${avNombreTurnoPantalla(t)}<small>${avTurnoHorario(t)}</small></button>`).join('')}</div></aside><main><div class="av-section-head"><div><h3>${avFechaBonita(avanceEstado.fecha)} · ${avEsc(avanceEstado.turno)}</h3><p>Historial del turno seleccionado.</p></div></div>${avTimelineHtml()}</main></div>
    ${avHistorialGeneralHtml()}`;
  avInstalarBotonFlotante();
}
/* Horario de producción por línea de la selección (solo cuando difiere entre líneas o hay líneas deshabilitadas). */
function avHorariosLineasHtml(){
  try{
    if(!window.glacialHorarios)return '';
    const hs=avHorariosLineas().filter(h=>AVANCE_LINEAS.includes(h.linea));
    const hab=hs.filter(h=>h.habilitado),des=hs.filter(h=>!h.habilitado);
    if(!hab.length||([...new Set(hab.map(h=>h.horario))].length<=1&&!des.length))return '';
    return `<div class="av-inline-status" style="font-size:12px;color:#46627a">Horario de producción por línea: ${hab.map(h=>avEsc(h.linea)+' '+avEsc(h.horario)+(h.etiqueta&&!/^(mañana|noche)/i.test(h.etiqueta)?' ('+avEsc(h.etiqueta)+')':'')).join(' · ')}${des.length?' · Deshabilitado: '+des.map(h=>avEsc(h.linea)).join(', '):''}</div>`;
  }catch(_){return '';}
}
function avVerDesdeModulo(id){avVer(id);}
/* Solo Administrador: porcentaje del documento antiguo y botón de migración (respaldo + copia verificada). */
function avAdminMigracionHtml(){
  try{
    const S=window.glacialAvancesItems;
    if(!S||String(state.user?.rol||'').trim()!=='Administrador')return '';
    const e=S.estado,legado=e.legado.length,pct=e.legadoBytes?Math.round(e.legadoBytes/S.LIMITE*1000)/10:0;
    if(!legado&&pct<S.UMBRAL*100)return '';
    return `<div class="av-inline-status" style="color:#8a5a00;background:#fff8e1;border:1px solid #f0d98c;border-radius:8px;padding:8px 12px;margin:8px 0">Administrador · sync/avancesTurno ocupa ≈${pct} % del límite de 1 MiB${legado?` y aún guarda ${legado} avances/cierres antiguos. `:'. '}${legado?'<button class="btn btn-ghost btn-sm" onclick="glacialAvancesItems.migrarUI()">MIGRAR Y RESPALDAR</button>':''}</div>`;
  }catch(_){return '';}
}
const AVANCE_CSS=`
body.av-modal-open{overflow:hidden}
.av2{padding:4px}.av-eyebrow{display:block;font-size:11px;font-weight:800;letter-spacing:.12em;color:#5f7c8c;margin-bottom:4px}
.av2-head{display:flex;justify-content:space-between;gap:18px;align-items:flex-start;padding:18px 20px;background:#f4f8fb;border:1px solid #d7e3eb;border-left:5px solid #0877A6;border-radius:10px}
.av2-head h2{margin:0;color:#033350}.av2-head p{margin:5px 0 0;color:#647987}.av2-context{display:grid;gap:4px;text-align:right;color:#24475c}
.av-module-actions{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}.av-inline-status{min-height:18px;color:#2e6b49;font-size:11px;font-weight:700}
.av-module-grid{display:grid;grid-template-columns:340px 1fr;gap:14px;margin-top:10px}.av-module-grid>aside,.av-module-grid>main,.av-general{background:#fff;border:1px solid #d7e3eb;border-radius:10px;padding:14px}
.av-calendar-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}.av-calendar-head button{border:0;background:#eef5f9;color:#0877A6;width:32px;height:32px;border-radius:6px}.av-calendar-head strong{font-size:12px;color:#033350}
.av-week,.av-days{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}.av-week span{text-align:center;font-size:11px;color:#5F7280;font-weight:800}.av-days button,.av-days .empty{min-height:38px;border:1px solid transparent;background:#f8fafb;border-radius:6px;position:relative}.av-days button:hover{border-color:#a8c7d9}.av-days button.selected{outline:2px solid #0877A6}.av-days button i{position:absolute;width:6px;height:6px;border-radius:50%;bottom:4px;left:50%;transform:translateX(-50%)}.av-days button.partial i{background:#0877A6}.av-days button.closed i{background:#2e8b57}.av-days button.none i{background:#cbd4da}
.av-legend{display:flex;gap:10px;flex-wrap:wrap;margin-top:9px;font-size:11px;color:#5C6E7B}.av-legend span{display:flex;align-items:center;gap:4px}.av-legend i{width:6px;height:6px;border-radius:50%}.av-legend .blue{background:#0877A6}.av-legend .green{background:#2e8b57}.av-legend .gray{background:#cbd4da}
.av-turn-filter{display:grid;gap:6px;margin-top:14px}.av-turn-filter>strong{font-size:11px;color:#5C6E7B}.av-turn-filter button{display:flex;justify-content:space-between;align-items:center;padding:9px;border:1px solid #dce3e8;border-radius:6px;background:#fff;color:#27495d;font-weight:700}.av-turn-filter button.active{background:#E8F7FE;border-color:#0877A6;color:#033350}.av-turn-filter small{font-weight:500;color:#5F7280}
.av-section-head{display:flex;justify-content:space-between;align-items:center;gap:10px}.av-section-head h3{margin:0;color:#033350}.av-section-head p{margin:3px 0 0;color:#5F7280;font-size:11px}.av-section-head select{padding:7px;border:1px solid #dce3e8;border-radius:6px}
.av-timeline{margin-top:12px}.av-time-row{display:grid;grid-template-columns:70px 1fr;gap:12px;padding:10px 0;border-bottom:1px solid #edf1f3}.av-time-row time{font-family:'IBM Plex Mono',monospace;font-weight:700;color:#033350}.av-time-row>div{display:grid;gap:4px}.av-time-row small{color:#5F7280}.av-time-row.done{border-left:3px solid #2e8b57;padding-left:10px}.av-time-row.pending{border-left:3px solid #d89216;padding-left:10px}
.av-general{margin-top:14px}.av-table-wrap{overflow-x:auto;margin-top:10px}.av-table-wrap table{width:100%;border-collapse:collapse;min-width:850px}.av-table-wrap th,.av-table-wrap td{padding:9px;border-bottom:1px solid #e7edf1;text-align:left;font-size:11px}.av-table-wrap th{color:#5C6E7B;background:#f8fafb}.av-badge-ok{display:inline-block;padding:3px 6px;border-radius:999px;background:#e5f4eb;color:#1F7A4D;font-size:11px;font-weight:800}.av-pages{display:flex;justify-content:flex-end;gap:8px;align-items:center;margin-top:10px}.av-pages button{border:1px solid #dce3e8;background:#fff;border-radius:5px;padding:5px 8px}
.av-floating-trigger[data-modo="movil"] .av-drag-handle{display:none}
body.av-modal-open #av-floating-trigger{visibility:hidden;pointer-events:none}
.av-floating-trigger{position:fixed;touch-action:none;user-select:none;right:22px;bottom:22px;z-index:950;display:flex;align-items:center;gap:8px;padding:12px 16px;border:0;border-radius:999px;background:#0877A6;color:#fff;box-shadow:0 10px 30px rgba(3,51,80,.28);cursor:pointer}.av-floating-trigger:hover{background:#033350}.av-floating-trigger.dragging{cursor:grabbing;opacity:.92}.av-drag-handle{font-weight:900;letter-spacing:-2px;opacity:.75;cursor:grab}
.av-float-modal,.av-detail-modal,.av-image-modal{display:none;position:fixed;inset:0;z-index:2000;background:rgba(0,31,50,.58);padding:18px;align-items:center;justify-content:center}.av-float-modal.open,.av-detail-modal.open,.av-image-modal.open{display:flex}
.av-float-dialog,.av-detail-dialog,.av-image-dialog{width:min(820px,97vw);max-height:92vh;display:flex;flex-direction:column;background:#f5f8fa;border:1px solid #d7e3eb;border-radius:12px;overflow:hidden;box-shadow:0 28px 80px rgba(0,31,50,.3)}
.av-float-head,.av-detail-head,.av-image-dialog>header{flex:0 0 auto;display:flex;justify-content:space-between;align-items:flex-start;padding:16px 18px;background:#033350;color:#fff}.av-float-head h2,.av-detail-head h2,.av-image-dialog h2{margin:0;font-size:18px}.av-float-head p{margin:3px 0 0;font-size:11px;opacity:.86}.av-float-x,.av-detail-head button,.av-image-dialog header button{width:36px;height:36px;border:0;border-radius:6px;background:rgba(255,255,255,.12);color:#fff}
.av-float-body,.av-detail-body,.av-image-preview{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:16px}.av-float-footer,.av-detail-footer,.av-image-dialog>footer{flex:0 0 auto;display:flex;justify-content:space-between;gap:7px;align-items:center;padding:10px 14px;background:#fff;border-top:1px solid #d7e3eb}.av-float-footer span{font-size:11px;color:#5F7280}
.av-shift-status{display:grid;grid-template-columns:1fr 1fr;gap:8px}.av-shift-status>div{padding:11px;background:#fff;border:1px solid #d7e3eb;border-radius:8px}.av-shift-status small,.av-shift-status span{display:block;color:#5F7280;font-size:11px}.av-shift-status strong{display:block;color:#033350;font-size:18px;margin:2px 0}
.av-slot-strip{display:grid;grid-template-columns:repeat(6,1fr);gap:5px;margin-top:9px}.av-slot-strip>div{padding:7px 5px;border-radius:6px;background:#fff;border:1px solid #dce3e8;text-align:center}.av-slot-strip b,.av-slot-strip span{display:block}.av-slot-strip b{font-size:11px}.av-slot-strip span{font-size:11px;color:#5F7280}.av-slot-strip .done{border-color:#b9dec8;background:#f2faf5}.av-slot-strip .done span{color:#1F7A4D}.av-slot-strip .pending{border-color:#ead39e;background:#fffaf0}
.av-float-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.av-readonly{margin-top:10px;padding:9px;border-radius:6px;background:#eef3f6;color:#5C6E7B;font-size:11px}.av-float-last{margin-top:10px;padding:12px;border:1px solid #d7e3eb;border-radius:8px;background:#fff}.av-float-last-head small{display:block;font-size:11px;color:#5F7280;font-weight:800}.av-float-last-head strong{color:#033350}.av-float-last-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.av-detail-dialog{width:min(1080px,98vw)}.av-detail-tabs{position:sticky;top:-16px;z-index:3;display:flex;gap:4px;overflow-x:auto;padding:7px 0;background:#f5f8fa}.av-detail-tabs button{border:1px solid #dce3e8;background:#fff;border-radius:5px;padding:6px 8px;font-size:11px;font-weight:800;color:#456273}.av-detail-kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:7px}.av-detail-kpis>div{padding:10px;background:#fff;border:1px solid #dce3e8;border-radius:7px}.av-detail-kpis small,.av-detail-kpis span{display:block;color:#5F7280;font-size:11px}.av-detail-kpis strong{display:block;color:#033350;font-size:18px;margin:3px 0}.av-detail-section{scroll-margin-top:40px;margin-top:14px}.av-detail-section h3{margin:0 0 7px;color:#033350}.av-line-card,.av-stop-line,.av-observation{padding:10px;background:#fff;border:1px solid #dce3e8;border-radius:7px;margin-top:7px}.av-line-title{display:flex;justify-content:space-between}.av-line-title b{color:#0877A6}.av-line-metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-top:7px}.av-line-metrics span,.av-products span{font-size:11px;color:#5C6E7B}.av-products{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}.av-products span{padding:4px 6px;background:#f3f7f9;border-radius:4px}.av-stop-line>div{display:grid;grid-template-columns:100px 1fr 70px;gap:6px;padding:6px 0;border-top:1px solid #edf1f3}.av-stop-line span{font-size:11px;font-weight:800}.av-stop-line .np{color:#c0392b}.av-stop-line .p{color:#8A5A00}.av-stop-line em{text-align:right;font-style:normal}.av-personal-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.av-personal-grid>div{display:flex;justify-content:space-between;padding:8px;background:#fff;border:1px solid #dce3e8;border-radius:6px}.av-whatsapp-preview{margin-top:14px;background:#fff;border:1px solid #dce3e8;border-radius:7px;padding:9px}.av-whatsapp-preview summary{cursor:pointer;font-size:11px;font-weight:800;color:#0877A6}.av-whatsapp-preview textarea{width:100%;min-height:260px;margin-top:8px;padding:9px;border:1px solid #dce3e8;border-radius:6px;resize:vertical;font-family:'IBM Plex Mono',monospace;font-size:11px}
.av-image-dialog{width:min(780px,96vw)}.av-image-preview{background:#dfe7ec;text-align:center}.av-image-preview canvas{width:min(100%,540px);height:auto;background:#fff;box-shadow:0 4px 18px rgba(0,0,0,.12)}

.av-parada-equipo{grid-column:1/-1}.av-parada-equipo input{margin-top:6px}
.av-paradas-modal{display:none;position:fixed;inset:0;z-index:2600;background:rgba(0,31,50,.62);padding:18px;align-items:center;justify-content:center}.av-paradas-modal.open{display:flex}.av-paradas-dialog{width:min(760px,98vw);max-height:92vh;display:flex;flex-direction:column;background:#f5f8fa;border-radius:12px;overflow:hidden;box-shadow:0 25px 70px rgba(0,0,0,.28)}.av-paradas-dialog>header{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:15px 18px;background:#033350;color:#fff}.av-paradas-dialog>header h2{margin:2px 0;font-size:18px}.av-paradas-dialog>header p{margin:2px 0;font-size:11px}.av-paradas-dialog>header>button{width:36px;height:36px;border:0;border-radius:6px;background:rgba(255,255,255,.12);color:#fff}.av-paradas-linea{margin-top:7px;padding:6px 8px;border-radius:6px;border:1px solid rgba(255,255,255,.35);background:#fff;color:#033350;font-weight:800}.av-paradas-body{padding:14px;overflow-y:auto}.av-paradas-note{padding:9px 10px;background:#E8F7FE;border:1px solid #c8deeb;border-radius:7px;color:#35586b;font-size:11px;margin-bottom:10px}.av-paradas-error{padding:9px 10px;background:#fff0ee;border:1px solid #efc0b9;color:#a22d22;border-radius:7px;margin-bottom:10px;font-size:11px}.av-paradas-list{display:grid;gap:8px}.av-parada-row{display:grid;grid-template-columns:150px minmax(180px,1fr) 180px 95px 38px;gap:8px;align-items:end;padding:10px;background:#fff;border:1px solid #d7e3eb;border-radius:8px}.av-parada-row label{display:block;font-size:11px;font-weight:800;color:#5C6E7B;margin-bottom:4px}.av-parada-row input,.av-parada-row select{width:100%;box-sizing:border-box;padding:9px;border:1px solid #cfdbe3;border-radius:6px;background:#fff}.av-parada-row.is-p{border-left:4px solid #2e9d62}.av-parada-row.is-np{border-left:4px solid #d16b2f}.av-parada-row:not(.is-np) .av-parada-causa{display:none}.av-parada-row small{grid-column:1/-1;color:#5F7280;font-size:11px}.av-parada-remove{height:36px;border:1px solid #efc0b9;background:#fff;color:#c0392b;border-radius:6px}.av-parada-add{margin-top:10px}.av-paradas-dialog>footer{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 14px;background:#fff;border-top:1px solid #d7e3eb}.av-paradas-dialog>footer>div:last-child{display:flex;gap:7px}.av-paradas-dialog>footer strong{color:#033350;margin-left:6px}
.av-parada-tramo{grid-column:1/-1;display:grid;gap:6px}.av-aviso-paradas{margin:8px 0;padding:8px 12px;border-radius:8px;background:#fff7e6;border:1px solid #f5c26b;color:#7a4a00;font-size:13px;font-weight:600}.av-tramo-fuera{display:block;background:#fff4e5;border:1px solid #f5c26b;border-radius:8px;padding:6px 10px;color:#7a4a00;font-size:12.5px}.av-tramo-btns{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.av-tramo-btn{min-height:48px;text-align:left;padding:8px 12px;border:1px solid #cfdbe3;border-radius:10px;background:#fff;color:#172B3A;cursor:pointer;display:grid;gap:2px}.av-tramo-btn small{font-size:11.5px;color:#5F7280}.av-tramo-btn.sel{border:2px solid #2563eb;background:#eef4ff;color:#1d4ed8}.av-tramo-nota{color:#5F7280;font-size:12px}.av-tramo-aviso{background:#fff8db;border:1px solid #f2cf63;color:#7a4a00;border-radius:8px;padding:8px 10px;font-size:12.5px}.av-tramo-corte{background:#eef4ff;border:1px solid #bcd3f6;color:#1e3a8a;border-radius:8px;padding:8px 10px;font-size:12.5px}
@media(max-width:900px){.av-module-grid{grid-template-columns:minmax(0,1fr)}.av-detail-kpis{grid-template-columns:repeat(2,1fr)}.av-slot-strip{grid-template-columns:repeat(3,1fr)}}
@media(max-width:700px){.av-paradas-modal{padding:0}.av-paradas-dialog{width:100%;height:100dvh;max-height:100dvh;border-radius:0}.av-parada-row{grid-template-columns:1fr 95px 38px}.av-parada-tipo,.av-parada-motivo,.av-parada-causa{grid-column:1/-1}.av-parada-min{grid-column:1/3}.av-paradas-dialog>footer{align-items:stretch;flex-direction:column}.av-paradas-dialog>footer>div:last-child{display:grid;grid-template-columns:1fr 1fr}.av-paradas-dialog>footer .btn{min-height:44px}.av2-head{display:block}.av2-context{text-align:left;margin-top:10px}.av-module-actions{display:grid}.av-float-modal,.av-detail-modal,.av-image-modal{padding:0}.av-float-dialog,.av-detail-dialog,.av-image-dialog{width:100%;height:100dvh;max-height:100dvh;border-radius:0}.av-float-actions{grid-template-columns:minmax(0,1fr)}.av-shift-status{grid-template-columns:1fr 1fr}.av-detail-kpis{grid-template-columns:1fr 1fr}.av-line-metrics{grid-template-columns:1fr 1fr}.av-personal-grid{grid-template-columns:minmax(0,1fr)}.av-detail-footer,.av-image-dialog>footer{flex-wrap:wrap}.av-floating-trigger{right:12px;bottom:max(12px,env(safe-area-inset-bottom));touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#av-floating-trigger.av-floating-trigger{position:fixed!important;left:auto!important;top:auto!important;right:max(14px,env(safe-area-inset-right))!important;bottom:calc(14px + env(safe-area-inset-bottom))!important;height:48px;min-height:48px;min-width:44px;padding:0 16px;gap:8px;font-size:14px;line-height:1;white-space:nowrap;touch-action:manipulation}
#av-floating-trigger .av-drag-handle{display:none}
body.av-con-flotante #app-screen .shell>.main{padding-bottom:calc(84px + env(safe-area-inset-bottom))!important}
.av-float-modal.open,.av-detail-modal.open,.av-image-modal.open{display:flex!important;visibility:visible!important;opacity:1!important}
.av-float-dialog,.av-detail-dialog,.av-image-dialog{height:100dvh;max-height:100dvh}
.av-float-head,.av-detail-head,.av-image-dialog>header{padding-top:max(16px,env(safe-area-inset-top))}
.av-float-footer,.av-detail-footer,.av-image-dialog>footer{padding-bottom:max(10px,env(safe-area-inset-bottom))}
.av-slot-strip{grid-template-columns:repeat(2,1fr)}}
`;

/* Inyectar estilos del módulo una sola vez.
   La versión anterior definía AVANCE_CSS pero no lo agregaba al <head>. */
function avInstalarEstilos(){
  if(document.getElementById('av-estilos-globales'))return;
  const style=document.createElement('style');
  style.id='av-estilos-globales';
  style.textContent=AVANCE_CSS;
  document.head.appendChild(style);
}

/* =========================================================
   BOOTSTRAP GLOBAL · BOTÓN FLOTANTE AVANCE / CIERRE
   =========================================================
   29-avance-produccion.js carga antes de 12-init.js. Por eso no
   podemos depender de que el usuario haya abierto primero el módulo
   "Avance y Cierre". Esperamos a que state.user esté disponible y
   montamos el acceso flotante globalmente.
*/
(function avBootstrapFlotante(){
  let intentos=0;

  const instalar=()=>{
    intentos++;

    try{
      if(
        typeof state!=='undefined' &&
        state?.user &&
        typeof tienePermiso==='function'
      ){
        if(tienePermiso('avanceProduccion')){
          avInstalarBotonFlotante();
          return;
        }
      }
    }catch(err){
      console.debug('Avance/Cierre: esperando inicialización...',err);
    }

    if(intentos<120){
      setTimeout(instalar,500);
    }
  };

  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',()=>setTimeout(instalar,250),{once:true});
  }else{
    setTimeout(instalar,250);
  }

  /*
     Si cambia la pantalla después del login o navegación, verificamos
     nuevamente sin duplicar el botón.
  */
  window.addEventListener('focus',()=>{
    try{ avInstalarBotonFlotante(); }catch(_){}
  });

  document.addEventListener('click',()=>{
    setTimeout(()=>{
      try{ avInstalarBotonFlotante(); }catch(_){}
    },50);
  });
})();