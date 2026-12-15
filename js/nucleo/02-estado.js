/* =============================================================
   ESTADO DE LA APP, ALMACENAMIENTO LOCAL/FIRESTORE Y PERMISOS
   Parte del sistema GLACIAL — dividido a partir de app.js
   ============================================================= */


/* =========================================================
   BASE DE DATOS LOCAL
   ========================================================= */

const DB_SESSION = 'rdp_session_v1';


/* =========================================================
   ESTADO DE LA APLICACIÓN
   ========================================================= */

let state = {

  user: null,

  currentLine: LINES[0].key,

  currentTab: 'nuevo',

  viewingRecordId: null,

  charts: {}

};


let draft = null;


/* =========================================================
   ALMACENAMIENTO
   ========================================================= */

/* =========================================================
   ALMACENAMIENTO EN TIEMPO REAL (FIRESTORE)
   =========================================================

   Cada "tabla" (usuarios, reportes, trabajadores) vive como
   UN SOLO documento en Firestore, con un campo "items" que
   contiene el arreglo completo — el mismo formato que antes
   se guardaba en localStorage.

   Se escucha cada documento con onSnapshot(): en cuanto una
   computadora guarda un cambio, Firestore lo empuja a todas
   las demás automáticamente (sin recargar la página).

   loadUsers() / loadRecords() / loadWorkers() se mantienen
   síncronas (devuelven el caché local ya actualizado) para
   no tener que reescribir el resto de la aplicación.
   saveUsers() / saveRecords() / saveWorkers() actualizan el
   caché al instante (para que la persona que guarda vea el
   cambio ya mismo) y además lo suben a Firestore.
*/

let _usersCache = [];
let _recordsCache = [];
let _workersCache = [];
let _rotacionesCache = [];
let _rotacionesMantenimientoCache = [];
let _rotacionMaquinistasCache = [];
let _tareosCache = [];
let _paletasCache = [];
let _programacionesCache = [];

let _usersReady = false;
let _recordsReady = false;
let _workersReady = false;
let _rotacionesReady = false;
let _rotacionesMantenimientoReady = false;
let _tareosReady = false;
let _paletasReady = false;
let _programacionesReady = false;


/*
   AVISO DE ERROR AL GUARDAR EN FIRESTORE
   =========================================================

   Antes, si Firestore rechazaba una escritura (por ejemplo,
   por permisos), el error solo quedaba en la consola del
   navegador (F12) y la persona veía el mensaje de "guardado
   con éxito" igual, porque el caché local sí se actualiza
   al instante. Eso hacía that un registro pareciera guardado
   en la computadora que lo creó, pero nunca llegara a existir
   de verdad en la nube — y por lo tanto no apareciera en
   ninguna otra computadora o celular, ni sobreviviera a un
   refresco de página.

   Esta función se usa en TODOS los save*() de abajo para que,
   si Firestore rechaza el guardado, la persona se entere en
   el momento (con una alerta clara) en vez de que el dato
   "desaparezca" silenciosamente más tarde.
*/

/* PROTECCIÓN DE LISTAS COMPLETAS (incidente del 21/10/2026, 102 reportes de líneas dados de baja):
   saveRecords / saveTareos / savePaletas / … envían la lista ENTERA. Si el equipo todavía no terminó de cargar esa lista (carga lenta o fallida),
   guardar «uno solo» le diría al servidor que los demás ya no existen. Por eso, mientras la lista no esté cargada, NO se guarda nada
   (ni se toca la copia local) y se avisa. Además el servidor rechaza bajas masivas de reportes (glacial_30). */
function _puedeGuardarLista(nombreDato, listo){
  if(listo) return true;
  console.error('Guardado de "' + nombreDato + '" bloqueado: la lista aún no terminó de cargar en este equipo.');
  alert(
    'Todavía se están cargando los datos de "' + nombreDato + '".\n\n' +
    'No se guardó nada para no borrar lo que otras personas ya registraron.\n' +
    'Espera unos segundos y vuelve a intentarlo. Si el aviso se repite, recarga la página (Ctrl + F5) y revisa tu conexión.'
  );
  return false;
}
window._puedeGuardarLista = _puedeGuardarLista;


function _avisarErrorGuardado(nombreDato, error){

  console.error(
    'Error guardando "' + nombreDato + '" en Firestore:',
    error
  );

  // Mensaje según el tipo real de error (13n-tareo-nube.js · clasificarError): antes se decía «falta permiso o internet» para todo,
  // incluso para un conflicto de versiones entre dos equipos.
  const c = window.TareoNube ? window.TareoNube.clasificarError(error) : null;
  const explicacion = !c ? 'Revisa la conexión a internet y los permisos de tu usuario.'
    : c.tipo === 'conflicto' ? 'Otro equipo cambió estos datos al mismo tiempo. Vuelve a intentarlo: los datos se actualizarán.'
    : c.tipo === 'permisos' ? 'Tu usuario no tiene permiso para guardar estos datos (reglas de Firestore).'
    : c.tipo === 'sin_conexion' ? 'Sin conexión a internet.'
    : c.tipo === 'tamano' ? 'El documento superó el tamaño máximo que admite Firestore.'
    : 'No fue posible sincronizar ahora.';
  alert(
    'No se pudo guardar "' + nombreDato + '" en la nube.\n\n' + explicacion + '\n\n' +
    'Lo que acabas de hacer todavía no está en la nube: no recargues la página antes de reintentarlo.\n\n' +
    'Detalle técnico: ' + (error && error.message ? error.message : error)
  );

}


/* =========================================================
   PUESTOS Y PERMISOS DE USUARIOS
   ========================================================= */
const PERMISOS_APP=[
  {key:'nuevo',area:'produccion',label:'Nuevo registro'},
  {key:'historial',area:'produccion',label:'Historial'},
  {key:'graficos',area:'reportes',label:'Gráficos'},
  {key:'resumen',area:'reportes',label:'Resumen / Reportes'},
  {key:'perdidasSoles',area:'reportes',label:'Impacto Económico (paradas no programadas)'},
  {key:'paletas',area:'produccion',label:'Paletas (registro en tiempo real)'},
  {key:'programarPaletas',area:'planificacion',label:'Programar producción / Secuencia del turno'},
  {key:'planificacion',area:'planificacion',label:'Planificación (crear y editar la programación y el catálogo, aprobar solicitudes)'},
    {key:'distribuirPersonal',area:'tareo',label:'Distribución de personal por línea (confirmar y cambiar en Tareo de Producción)'},
  {key:'gestionar_rotacion_supervisores',area:'tareo',label:'Gestionar rotación de supervisores'},
  {key:'convocatoria',area:'tareo',label:'Armar la convocatoria semanal de operarios (su turno; Jefatura y Administrador ambos turnos)'},
  {key:'gestionar_rotacion_mantenimiento',area:'mantenimiento',label:'Gestionar rotación de Mantenimiento y de maquinistas (Rotación semanal MTTO / Rotación maquinista)'},
  {key:'produccionActual',area:'produccion',label:'Producción Actual (ver paletas de TODAS las líneas — Ventas)'},
  {key:'inicioOperativo',area:'inicio',label:'Ver Inicio Operativo / Mi turno'},
  {key:'ver_inicio_ejecutivo',area:'inicio',label:'Ver Inicio Ejecutivo (resumen corto de planta — Gerencia / Jefatura)'},
  {key:'ver_programacion_turno',area:'inicio',label:'Inicio Operativo: ver Programación del turno'},
  {key:'ver_insumos_turno',area:'inicio',label:'Inicio Operativo: ver Insumos del turno'},
  {key:'avanceProduccion',area:'produccion',label:'Avance y Cierre de Turno'},
  {key:'control_operativo_lineas',area:'mantenimiento',label:'Control operativo de líneas (Detener / Reanudar / Intervención terminada)'},
  {key:'recibirAlertasProduccion',area:'inicio',label:'Recibir notificaciones y alertas de producción'},
  {key:'gestionarPersonal',area:'administracion',label:'Gestionar usuarios y trabajadores (Administración / Supervisores)'},
  {key:'verLineasProduccion',area:'produccion',label:'Ver líneas de producción en el menú lateral'},
  {key:'tareoProduccion',area:'tareo',label:'GESTIONAR Tareo de Producción (registrar, editar, validar)'},
  {key:'ver_tareo_produccion',area:'tareo',label:'VER Tareo de Producción (solo visualización)'},
  {key:'tareoGeneral',area:'tareo',label:'Tareo General (solo lectura — RRHH, ambas áreas)'},
  {key:'horasExtras',area:'tareo',label:'REGISTRAR Horas extras con justificación y autorización (junto con gestionar el Tareo de esa área; RRHH ambas áreas)'},
  {key:'moduloMantenimiento',area:'mantenimiento',label:'Módulo de Mantenimiento (Tareo y demás secciones del área — gestiona)'},
  {key:'gestionar_tareo_mantenimiento',area:'mantenimiento',label:'GESTIONAR Tareo de Mantenimiento (registrar, editar, validar)'},
  {key:'ver_tareo_mantenimiento',area:'mantenimiento',label:'VER Tareo de Mantenimiento (solo visualización)'},
  {key:'ver_bitacora_mantenimiento',area:'mantenimiento',label:'VER Bitácora de Mantenimiento y Análisis de paradas (solo lectura)'},
  {key:'ver_banco_paradas',area:'mantenimiento',label:'VER el Banco de paradas por clasificar (solo lectura; también lee la bitácora de paradas. Reclasificar lo hacen el Supervisor de Mantenimiento y el Administrador)'},
  {key:'completar_motivo_parada',area:'mantenimiento',label:'Completar el motivo de paradas pendientes (necesita ver la bitácora)'},
  {key:'gestionar_tareo_maquinistas',area:'mantenimiento',label:'GESTIONAR solo el Tareo de maquinistas (registrar, editar, validar; desde el 07/12/2026)'},
  {key:'editar_salida_maquinistas',area:'mantenimiento',label:'Editar SOLO la hora de salida de maquinistas (con motivo; no cambia asistencia ni refrigerio)'},
  {key:'moduloRRHH',area:'rrhh',label:'Módulo de RRHH (Tareo, Tareo General, Historial y Resumen mensual — con edición y eliminación)'},
  {key:'exportarExcel',area:'reportes',label:'Exportar Excel'},
  {key:'exportarExcelGeneral',area:'reportes',label:'Exportar Excel general de planta'},
  {key:'exportarJPG',area:'reportes',label:'Exportar JPG'},
  {key:'todasLasLineas',area:'produccion',label:'Todas las líneas'},
  {key:'eliminarRegistros',area:'produccion',label:'Eliminar registros'},
  {key:'reabrirReporteProduccion',area:'produccion',label:'Reabrir reportes de producción finalizados'},
  {key:'reabrirProduccion',area:'produccion',label:'Reabrir producción finalizada'},
  {key:'corregir_paradas',area:'produccion',label:'Corregir y reasignar paradas (quitarlas de una marca o pasarlas a otra marca/línea, con motivo)'},
  {key:'configurar_umbrales',area:'administracion',label:'Configurar umbrales de avisos, metas de disponibilidad y velocidades estándar'},
  {key:'configuracion',area:'administracion',label:'Configuración'},
  {key:'administracion',area:'administracion',label:'Administración'},
  {key:'moduloAlmacen',area:'almacen',label:'Módulo de Almacén (entregas de insumos y recepción de producto terminado)'},
  /* Hielo (21/11/2026): permisos finos; el valor por defecto de cada rol y las reglas están en js/nucleo/02b-permisos-hielo.js (las etiquetas se mantienen iguales; lo comprueba tests/permisos-hielo.test.js). */
  {key:'hieloVer',area:'hielo',label:'Ver Hielo (Inicio, Historial y Reporte diario)'},
  {key:'hielo',area:'hielo',label:'Registrar Hielo (Nuevo registro y guardar el avance del turno)'},
  {key:'hieloCerrar',area:'hielo',label:'Finalizar (cerrar) el reporte de un turno de Hielo'},
  {key:'hieloReabrir',area:'hielo',label:'Reabrir un reporte de Hielo finalizado'},
  {key:'programarHielo',area:'hielo',label:'Programar Hielo (Programación)'},
  {key:'configurarHielo',area:'hielo',label:'Configurar Hielo (kilos por bolsa, capacidad, marcas, equipos y listas)'},
  {key:'hieloExportar',area:'hielo',label:'Descargar y compartir reportes de Hielo (Excel, imagen, WhatsApp)'},
];

/* Áreas del catálogo (el orden es el de la pantalla de usuarios). */
const AREAS_PERMISOS=[
  {clave:'inicio',titulo:'Inicio y avisos'},
  {clave:'produccion',titulo:'Producción (Agua)'},
  {clave:'planificacion',titulo:'Planificación y programación'},
  {clave:'hielo',titulo:'Hielo'},
  {clave:'tareo',titulo:'Tareo de Producción y general'},
  {clave:'mantenimiento',titulo:'Mantenimiento'},
  {clave:'rrhh',titulo:'Recursos Humanos (RRHH)'},
  {clave:'asistente',titulo:'Asistente de Producción e Inventario de insumos'},
  {clave:'almacen',titulo:'Almacén'},
  {clave:'reportes',titulo:'Reportes, gráficos y exportación'},
  {clave:'administracion',titulo:'Administración y configuración'}
];

/* Lista de permisos agrupada por área, con el mismo marcado de siempre (checkbox + etiqueta).
   o.clase: clase de cada casilla · o.onchange: manejador existente · o.seleccionados: claves marcadas
   o.deshabilitado: bloquear (administrador principal). Cada área tiene un botón «marcar toda el área». */
function htmlPermisosPorArea(o){
  const op=Object.assign({clase:'permiso-check',onchange:'',seleccionados:[],deshabilitado:false},o||{});
  return AREAS_PERMISOS.map(a=>{
    const lista=PERMISOS_APP.filter(p=>p.area===a.clave);
    if(!lista.length)return '';
    const marcados=lista.filter(p=>op.seleccionados.includes(p.key)).length;
    return '<details open data-perm-modulo="'+a.clave+'" data-clase="'+op.clase+'" style="grid-column:1/-1;margin-top:10px;border:1px solid #d5dee6;border-radius:10px;padding:0 12px 10px;">'+
      '<summary style="display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;padding:10px 0;list-style:none;">'+
      '<strong style="font-size:13px;color:#033350;letter-spacing:.03em;">'+a.titulo.toUpperCase()+
      ' <span data-perm-cuenta="'+a.clave+'" style="font-weight:600;color:#5d7283;letter-spacing:0;">· '+marcados+' de '+lista.length+'</span></strong>'+
      (op.deshabilitado?'':'<button type="button" class="btn btn-ghost btn-sm" data-perm-area-btn="'+a.clave+'" '+
        'onclick="event.preventDefault();event.stopPropagation();marcarAreaPermisos(\''+a.clave+'\',\''+op.clase+'\')">Marcar / quitar todo</button>')+'</summary>'+
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px 16px;">'+
      lista.map(p=>'<label style="display:flex;align-items:center;gap:8px;cursor:'+(op.deshabilitado?'not-allowed':'pointer')+';font-size:13px;">'+
        '<input type="checkbox" class="'+op.clase+'" value="'+p.key+'" data-area="'+a.clave+'"'+
        (op.seleccionados.includes(p.key)?' checked':'')+(op.deshabilitado?' disabled':'')+
        (op.onchange?' onchange="'+op.onchange+'"':'')+'>'+p.label+'</label>').join('')+'</div></details>';
  }).join('');
}

/* Cuenta «n de m» de cada módulo en la cabecera (se actualiza al marcar). */
function actualizarCuentaPermisos(){
  document.querySelectorAll('details[data-perm-modulo]').forEach(d=>{
    const c=Array.from(d.querySelectorAll('input[type=checkbox]')),n=d.querySelector('[data-perm-cuenta]');
    if(n)n.textContent='· '+c.filter(x=>x.checked).length+' de '+c.length;
  });
}
if(typeof document!=='undefined')document.addEventListener('change',e=>{if(e.target&&e.target.closest&&e.target.closest('details[data-perm-modulo]'))actualizarCuentaPermisos();});

/* Marca o quita todas las casillas de un área y avisa a los manejadores existentes. */
function marcarAreaPermisos(area,clase){
  const cajas=Array.from(document.querySelectorAll('input.'+clase+'[data-area="'+area+'"]')).filter(c=>!c.disabled);
  if(!cajas.length)return;
  const marcar=cajas.some(c=>!c.checked);
  cajas.forEach(c=>{c.checked=marcar;});
  cajas[cajas.length-1].dispatchEvent(new Event('change',{bubbles:true}));
}

const ROLES_SOLO_CONSULTA = new Set([
  'Jefe de Producción','Jefe de Operaciones','Jefatura','Gerente General','Gerente'
]);
const PERMISOS_SOLO_CONSULTA = [
  'produccionActual','ver_inicio_ejecutivo','resumen','perdidasSoles',
  'moduloMantenimiento','moduloRRHH','ver_tareo_produccion','ver_tareo_mantenimiento',
  'exportarExcel','exportarExcelGeneral','exportarJPG'
];

function esUsuarioSoloConsulta(usuario){
  return !!usuario && ROLES_SOLO_CONSULTA.has(String(usuario.rol||'').trim());
}


/* =========================================================
   GESTIÓN DE TURNO DEL SUPERVISOR
   La configuración vive en el usuario (sync/users), no fija
   en el código. Compatible con usuarios antiguos sin horario.
   ========================================================= */

function minutosHoraTurno(valor){
  const m=String(valor||'').match(/^(\d{1,2}):(\d{2})$/);
  if(!m) return null;
  const h=Number(m[1]), min=Number(m[2]);
  if(h<0 || h>23 || min<0 || min>59) return null;
  return h*60+min;
}

function clasificarTurnoPorHorario(inicio,fin){
  const a=minutosHoraTurno(inicio);
  const b=minutosHoraTurno(fin);
  if(a===null || b===null) return '';
  if(b<=a || a>=20*60) return 'NOCHE';
  if(a>=12*60) return 'INTERMEDIO';
  return 'DÍA';
}

function fechaLocalISO(fecha=new Date()){
  return [
    fecha.getFullYear(),
    String(fecha.getMonth()+1).padStart(2,'0'),
    String(fecha.getDate()).padStart(2,'0')
  ].join('-');
}

// FECHA-OPERATIVA: «hoy» operativo (07:00→07:00, hora de Lima): de 00:00 a 07:00 sigue siendo el día anterior.
function fechaOperativaDeAhora(ahora){
  const ms=ahora instanceof Date ? ahora.getTime() : Date.now();
  return window.GlacialFecha ? window.GlacialFecha.fechaOperativa(ms) : fechaLocalISO(new Date(ms));
}

function contextoTurnoUsuario(usuario=state.user, ahora=new Date(window.GlacialFecha ? window.GlacialFecha.ahoraMs() : Date.now())){
  if(!usuario) return null;

  /*
     Para Supervisores, la fuente oficial es la ROTACIÓN SEMANAL
     PUBLICADA. El horario permanente del usuario deja de decidir
     su turno operativo.
  */
  if(
    String(usuario.rol||'')==='Supervisor' &&
    typeof resolverContextoRotacionSupervisor==='function'
  ){
    const rotacion=resolverContextoRotacionSupervisor(usuario,ahora);
    if(rotacion) return rotacion;

    if(typeof _rotacionesReady!=='undefined' && _rotacionesReady){
      return {
        turno:'',
        horarioInicio:'',
        horarioFin:'',
        fechaOperativa:fechaOperativaDeAhora(ahora),   // FECHA-OPERATIVA: antes día de calendario
        estado:'SIN_ROTACION',
        automatico:true,
        origen:'ROTACION_SEMANAL'
      };
    }
  }

  // Compatibilidad para usuarios no Supervisor y durante la carga inicial.
  const inicio=String(usuario.horarioInicio||'').trim();
  const fin=String(usuario.horarioFin||'').trim();
  const turnoConfigurado=String(usuario.turnoSupervisor||'').trim();
  const turno=turnoConfigurado || clasificarTurnoPorHorario(inicio,fin);

  if(!turno){
    return {
      turno:'',
      horarioInicio:inicio,
      horarioFin:fin,
      fechaOperativa:fechaOperativaDeAhora(ahora),   // FECHA-OPERATIVA: antes día de calendario
      estado:'SIN_CONFIGURAR',
      automatico:false
    };
  }

  // FECHA-OPERATIVA: NOCHE de madrugada (antes de su hora de fin, 07:00 si no hay) = día en que empezó el turno.
  const GF=window.GlacialFecha;
  const msAhora=ahora.getTime();
  const ini=minutosHoraTurno(inicio);
  const finMin=minutosHoraTurno(fin);
  const actual=GF ? GF.ahoraLima(msAhora).minutos : ahora.getHours()*60+ahora.getMinutes();
  let fechaOperativa=GF ? GF.fechaISOLocal(msAhora) : fechaLocalISO(ahora);

  if(turno==='NOCHE' && (ini===null || finMin===null || finMin<=ini) && actual<(finMin!==null && finMin<720 ? finMin : 420)){
    fechaOperativa=GF ? GF.sumarDias(fechaOperativa,-1) : fechaLocalISO(new Date(msAhora-86400000));
  }

  let activo=true;
  if(ini!==null && finMin!==null){
    activo=finMin>ini
      ? actual>=ini && actual<finMin
      : actual>=ini || actual<finMin;
  }

  return {
    turno,
    horarioInicio:inicio,
    horarioFin:fin,
    fechaOperativa,
    estado:activo?'ACTIVO':'FUERA_DE_HORARIO',
    automatico:true,
    origen:'USUARIO_LEGACY'
  };
}

function turnoAutomaticoUsuario(usuario=state.user){
  return contextoTurnoUsuario(usuario)?.turno || '';
}

function puedeGestionarPersonal(){
  return !!state.user &&
    ['Administrador','Supervisor'].includes(state.user.rol) &&
    tienePermiso('gestionarPersonal');
}

function permisosPorRolAnterior(rol){
  if(rol==='Administrador') return 'todos';
  if(ROLES_SOLO_CONSULTA.has(rol)) return [...PERMISOS_SOLO_CONSULTA];
  if(rol==='Supervisor') return ['inicioOperativo','verLineasProduccion','nuevo','historial','graficos','paletas','programarPaletas','avanceProduccion','tareoProduccion','exportarExcel','exportarJPG'];
  return ['nuevo','historial','graficos','paletas'];
}

function normalizarPermisosUsuario(u){
  if(!u) return [];

  // ADMINISTRADOR: acceso total siempre.
  // El rol prevalece sobre cualquier arreglo de permisos guardado en Firestore.
  if(String(u.rol||'').trim()==='Administrador'){
    return 'todos';
  }

  // Los cargos de solo consulta conservan el bloqueo de edición, pero
  // respetan en tiempo real los permisos de VISUALIZACIÓN asignados por
  // Administración. Así Historial/Gráficos pueden activarse o retirarse
  // sin convertir al usuario en un perfil operativo.
  if(esUsuarioSoloConsulta(u)){
    const asignados = Array.isArray(u.permisos)
      ? u.permisos
      : [...PERMISOS_SOLO_CONSULTA];

    const permitidosSoloConsulta = new Set([
      ...PERMISOS_SOLO_CONSULTA,
      'historial',
      'graficos',
      'verLineasProduccion',
      'todasLasLineas',
      'gestionar_rotacion_supervisores',
      'recibirAlertasProduccion',
      'inicioOperativo'
    ]);

    const base = asignados.filter(p => permitidosSoloConsulta.has(p));

    // La rotación de supervisores NO se concede por cargo.
    // Se respeta exclusivamente el permiso guardado por Administración,
    // permitiendo activarlo o retirarlo en tiempo real vía sync/users.
    return [...new Set(base)];
  }
  if(u.permisos==='todos') return 'todos';
  if(Array.isArray(u.permisos)){
    // Los permisos del Supervisor son explícitos. Nunca se concede
    // automáticamente acceso a Gestión de usuarios/trabajadores.
    if(u.rol==='Supervisor'){
      return [...new Set([
        ...u.permisos.filter(p=>p!=='gestionarPersonal'),
        'avanceProduccion'
      ])];
    }
    return u.permisos;
  }
  return permisosPorRolAnterior(u.rol);
}

/* Alias con nombre funcional. Reutilizan permisos ya guardados en
   sync/users; no crean datos nuevos ni duplican permisos. */
const PERMISOS_ALIAS={
  ver_produccion_actual:['produccionActual'],
  gestionar_produccion:['paletas','programarPaletas'],
  gestionar_tareo_produccion:['tareoProduccion']
};

/* Puertas de entrada de menú a los tareos. VER ≠ GESTIONAR: la edición
   se valida aparte en 13-tareo.js (tareoAutorizadoEscribir). */
function puedeEntrarTareoProduccion(){
  return tienePermiso('tareoProduccion') || tienePermiso('tareoGeneral') ||
    tienePermiso('ver_tareo_produccion');
}
function puedeEntrarMantenimiento(){
  // Jefatura/Gerencia solo consultan: entran únicamente con ver_tareo_mantenimiento.
  if(esUsuarioSoloConsulta(state.user))return tienePermiso('ver_tareo_mantenimiento');
  return tienePermiso('moduloMantenimiento') ||
    tienePermiso('gestionar_tareo_mantenimiento') ||
    tienePermiso('ver_tareo_mantenimiento') ||
    tienePermiso('gestionar_tareo_maquinistas');
}

/* Permiso «planificacion»: por defecto lo tienen el Administrador, el Jefe de Producción y los roles Planificación
   y Ventas y Planificación. El Administrador lo da o lo quita a cualquier usuario: darlo = 'planificacion' en
   sus permisos; quitarlo a un rol que lo trae por defecto = '-planificacion'. */
/* Permisos que recibe por defecto un usuario nuevo según su rol (plantillas). Los usa Gestionar usuarios y el Panel de Administración. */
const PERMISOS_SUGERIDOS_POR_ROL = {
  'Supervisor': ['inicioOperativo','ver_programacion_turno','ver_insumos_turno','verLineasProduccion','nuevo','historial','graficos','paletas','programarPaletas','avanceProduccion','tareoProduccion','horasExtras','exportarExcel','exportarJPG'],
  'Gerente General': PERMISOS_SOLO_CONSULTA,
  'Jefe de Producción': [...PERMISOS_SOLO_CONSULTA,'inicioOperativo','planificacion'],
  'Jefe de Operaciones': PERMISOS_SOLO_CONSULTA,
  'Mantenimiento': ['moduloMantenimiento','horasExtras','produccionActual','control_operativo_lineas'],
  'mantenimiento_compartido': ['ver_tareo_mantenimiento','produccionActual','control_operativo_lineas'],
  'almacen_compartido': ['moduloAlmacen'],
  'RRHH': ['moduloRRHH','horasExtras'],
  'Ventas': ['produccionActual'],
  'Planificación': ['produccionActual','planificacion'],
  'Ventas y Planificación': ['produccionActual','planificacion']
};

const ROLES_PLANIFICACION=['Administrador','Jefe de Producción','Planificación','Ventas y Planificación'];
function planificacionPermitida(u){
  if(!u) return false;
  const rol=String(u.rol||'').trim();
  if(rol==='Administrador' || u.permisos==='todos') return true;
  const arr=Array.isArray(u.permisos)?u.permisos:[];
  if(arr.includes('-planificacion')) return false;
  if(arr.includes('planificacion')) return true;
  return ROLES_PLANIFICACION.includes(rol);
}

/* Permiso «distribuirPersonal»: por defecto Administrador, Supervisor y Jefe de Producción. Jefatura/Gerencia solo consultan.
   El Administrador lo da ('distribuirPersonal') o lo quita ('-distribuirPersonal'). Mismas reglas en firestore.rules.etapa2.txt. */
const ROLES_DISTRIBUCION_PERSONAL=['Administrador','Supervisor','Jefe de Producción'];
function distribucionPersonalPermitida(u){
  if(!u) return false;
  const rol=String(u.rol||'').trim();
  if(rol==='Administrador' || u.permisos==='todos') return true;
  const arr=Array.isArray(u.permisos)?u.permisos:[];
  if(arr.includes('-distribuirPersonal')) return false;
  if(arr.includes('distribuirPersonal')) return true;
  return ROLES_DISTRIBUCION_PERSONAL.includes(rol);
}

function tienePermiso(permiso){
  if(!state.user) return false;
  if(permiso==='planificacion') return planificacionPermitida(state.user);
  if(permiso==='distribuirPersonal') return distribucionPersonalPermitida(state.user);
  if(PERMISOS_ALIAS[permiso]) return PERMISOS_ALIAS[permiso].some(k=>tienePermiso(k));
  // Permisos de «ver» pantallas (02d-permisos-vista.js): dado, quitado o la regla de antes. En modo visualización manda la lista de módulos.
  const PV=window.glacialPermisosVista;
  if(PV&&PV.CLAVES.includes(permiso)&&!(window.glacialVista&&window.glacialVista.activo&&window.glacialVista.activo()))return PV.permitido(state.user,permiso);
  const p=normalizarPermisosUsuario(state.user);
  return p==='todos'||p.includes(permiso);
}

function escaparHtml(v){
  return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
}

function cambiarTodosLosPermisos(checked){
  document.querySelectorAll('.permiso-check').forEach(c=>c.checked=checked);
}

function actualizarEstadoTodosLosPermisos(){
  const checks=Array.from(document.querySelectorAll('.permiso-check'));
  const master=document.getElementById('nu-permisos-todos');
  if(master&&checks.length) master.checked=checks.every(c=>c.checked);
}

/* =========================================================
   ESCUCHAS RESTRINGIDAS (rotaciones, borradores)
   La cuenta compartida de Mantenimiento no puede leer estos
   documentos (ver firestore.rules.etapa2.txt), así que no se
   escuchan para ese rol: evita errores de permiso en consola.
   - Reglas abiertas (etapa 1): arrancan al inicio, como siempre,
     y se detienen al entrar si el rol es Mantenimiento compartido.
   - Reglas estrictas (etapa 2): arrancan al entrar a la app, ya con
     sesión, y solo si el rol no es Mantenimiento compartido.
   ========================================================= */

const _escuchasRestringidas = {};

function _escuchaRestringida(nombre, iniciar){

  _escuchasRestringidas[nombre] = _escuchasRestringidas[nombre] ||
    { iniciar:null, detener:null, activa:false };

  _escuchasRestringidas[nombre].iniciar = iniciar;

  const estricto =
    typeof REGLAS_ESTRICTAS !== 'undefined' && REGLAS_ESTRICTAS;

  if(!estricto) activarEscuchaRestringida(nombre);

}

function activarEscuchaRestringida(nombre){

  const e = _escuchasRestringidas[nombre];

  if(!e || e.activa || typeof e.iniciar !== 'function') return;

  e.detener = e.iniciar();
  e.activa = true;

}

function detenerEscuchaRestringida(nombre){

  const e = _escuchasRestringidas[nombre];

  if(!e || !e.activa) return;

  if(typeof e.detener === 'function') e.detener();

  e.detener = null;
  e.activa = false;

}

/* Se llama al entrar a la app (enterApp), con state.user ya definido. */
function sincronizarEscuchasPorRol(){

  const soloMantenimiento =
    typeof esMantCompartido === 'function' && esMantCompartido();

  Object.keys(_escuchasRestringidas).forEach(nombre =>
    soloMantenimiento
      ? detenerEscuchaRestringida(nombre)
      : activarEscuchaRestringida(nombre)
  );

}


/* ---------------------------------------------------------
   CIERRE DE SESIÓN: cerrar las escuchas de Firestore
   Con reglas estrictas (etapa 2) la sincronización arranca al iniciar
   sesión (36-seguridad-auth.js). Al cerrar sesión se cierran TODAS las
   escuchas y se vacían las copias en memoria; el siguiente inicio de
   sesión en la misma pestaña las vuelve a abrir desde cero.
   Con reglas abiertas (etapa 1) la sincronización es de toda la página
   y no se toca. Los demás módulos registran su cierre en
   window.glacialCierresSesion (lo ejecuta handleLogout).
   --------------------------------------------------------- */
const _desuscribirSync = [];
window.glacialCierresSesion = window.glacialCierresSesion || [];

function detenerSincronizacion(){

  if(typeof REGLAS_ESTRICTAS === 'undefined' || !REGLAS_ESTRICTAS) return;

  _desuscribirSync.splice(0).forEach(f => {
    try{ f(); }catch(_){ /* ya cerrada */ }
  });

  Object.keys(_escuchasRestringidas).forEach(detenerEscuchaRestringida);

  _usersCache = [];
  _recordsCache = [];
  _workersCache = [];
  _rotacionesCache = [];
  _rotacionesMantenimientoCache = [];
  _rotacionMaquinistasCache = [];
  _tareosCache = [];
  _paletasCache = [];
  _programacionesCache = [];

  _usersReady = false;
  _recordsReady = false;
  _workersReady = false;
  _rotacionesReady = false;
  _rotacionesMantenimientoReady = false;
  _tareosReady = false;
  _paletasReady = false;
  _programacionesReady = false;

  if(typeof window.reiniciarSincronizacionSegura === 'function'){
    window.reiniciarSincronizacionSegura();
  }

}

function glacialCerrarEscuchasDeSesion(){
  (window.glacialCierresSesion || []).forEach(f => {
    try{ f(); }catch(e){ console.warn('Cierre de sesión:', e && e.message || e); }
  });
}

window.glacialCierresSesion.push(detenerSincronizacion);


function initRealtimeSync(){

  _desuscribirSync.push(db.collection('sync').doc('users')

    .onSnapshot(

      snap => {

        /*
           SEGURIDAD: Firestore es la fuente oficial de usuarios.
           Nunca sembrar usuarios predeterminados automáticamente aquí,
           porque una respuesta vacía/incompleta podría reemplazar una
           lista real de usuarios. Los defaults quedan disponibles solo
           como referencia/arranque manual, no como escritura automática.
        */
        if(
          snap.exists &&
          Array.isArray(snap.data().items)
        ){

          _usersCache = snap.data().items;

        } else {

          _usersCache = [];

          console.error(
            'sync/users no existe o no contiene un arreglo items válido. ' +
            'Por seguridad NO se crearán usuarios predeterminados automáticamente.'
          );

        }

        _usersReady = true;

        if(typeof window.glacialLiberarTurnoCarga === 'function') window.glacialLiberarTurnoCarga();   // ya llegaron los usuarios: empiezan las demás lecturas

        onUsersUpdated();

      },

      err => {

        console.error(
          'Error de sincronización (usuarios):', err
        );

      }

    ));


  _desuscribirSync.push(db.collection('sync').doc('records')

    .onSnapshot(

      snap => {

        _recordsCache =
          (snap.exists && snap.data().items)
            ? snap.data().items
            : [];

        _recordsReady = true;

        onRecordsUpdated();

      },

      err => {

        console.error(
          'Error de sincronización (reportes):', err
        );

      }

    ));


  _desuscribirSync.push(db.collection('sync').doc('workers')

    .onSnapshot(

      snap => {

        _workersCache =
          (snap.exists && snap.data().items)
            ? snap.data().items
            : [];

        _workersReady = true;

        onWorkersUpdated();

      },

      err => {

        console.error(
          'Error de sincronización (trabajadores):', err
        );

      }

    ));


  /*
     ROTACIÓN SEMANAL (TAREO)

     Se sincroniza igual que usuarios/reportes/trabajadores:
     un solo documento en Firestore con un campo "items" que
     contiene el arreglo completo de rotaciones cargadas
     (cada una con su semana y su lista de personal, tal
     como viene del Excel). Así la rotación queda visible
     en tiempo real en cualquier computadora, sin depender
     de guardarse solo en este navegador.
  */

  _escuchaRestringida('rotaciones', () => db.collection('sync').doc('rotaciones')

    .onSnapshot(

      snap => {

        _rotacionesCache =
          (snap.exists && snap.data().items)
            ? snap.data().items
            : [];

        _rotacionesReady = true;

        onRotacionesUpdated();

      },

      err => {

        console.error(
          'Error de sincronización (rotación semanal):', err
        );

      }

    ));


  /*
     ROTACIÓN SEMANAL DE MANTENIMIENTO

     Documento independiente de la rotación de Producción.
     Contiene las asignaciones semanales de los técnicos de
     Mantenimiento: turno (Día / Intermedio / Noche) y horario.
  */

  _desuscribirSync.push(db.collection('sync').doc('rotacionesMantenimiento')

    .onSnapshot(

      snap => {

        _rotacionesMantenimientoCache =
          (snap.exists && snap.data().items)
            ? snap.data().items
            : [];

        _rotacionesMantenimientoReady = true;

        onRotacionesMantenimientoUpdated();

      },

      err => {

        console.error(
          'Error de sincronización (rotación semanal de mantenimiento):', err
        );

      }

    ));


  /*
     ROTACIÓN SEMANAL DE MAQUINISTAS (nodo nuevo e independiente)

     sync/rotacionMaquinistas → items: una semana por elemento, con la
     grilla lunes–domingo (DÍA / NOCHE / DESCANSO) y la línea de cada
     maquinista. No modifica ninguna otra rotación.
  */

  _desuscribirSync.push(db.collection('sync').doc('rotacionMaquinistas')

    .onSnapshot(

      snap => {

        _rotacionMaquinistasCache =
          (snap.exists && snap.data().items)
            ? snap.data().items
            : [];

        if(typeof onRotacionMaquinistasUpdated === 'function'){
          onRotacionMaquinistasUpdated();
        }

      },

      err => {

        console.error(
          'Error de sincronización (rotación de maquinistas):', err
        );

      }

    ));


  /*
     TAREOS (ASISTENCIA DIARIA DE PERSONAL)

     Antes, cada tareo creado se guardaba SOLO con
     localStorage.setItem(...) (13-tareo.js), es decir,
     únicamente en el navegador de la computadora donde se
     creó. Por eso al abrir el sistema desde otra PC o
     celular el tareo "desaparecía": nunca había viajado a
     Firestore, así que no había forma de que otro equipo lo
     viera.

     Se sincroniza ahora exactamente igual que usuarios,
     reportes, trabajadores y rotación semanal: un solo
     documento en Firestore con un campo "items" con el
     arreglo completo de tareos.
  */

  // Con TAREO_POR_DOCUMENTO (01-config.js) cada tareo vive en tareos/{id}: se leen ambas fuentes y se combinan
  // (13n-tareo-nube.js · combinar): sync/tareos queda como historial de solo lectura durante la transición.
  let _tareosLegado = null, _tareosDocs = null;
  const _tareosPorDocumento = !!window.TAREO_POR_DOCUMENTO;
  const _tareosPublicar = () => {
    if(_tareosLegado === null || (_tareosPorDocumento && _tareosDocs === null)) return;     // se espera a tener las dos fuentes
    const combinados = (_tareosPorDocumento && window.TareoNube)
      ? window.TareoNube.combinar(_tareosLegado, _tareosDocs)
      : _tareosLegado;
    // Lo recibido se reconcilia con las ediciones propias todavía no confirmadas (45-tareo-edicion-continua.js):
    // reemplazar el caché a ciegas revertía marcaciones recién hechas y hacía que el formulario se reiniciara.
    _tareosCache = window.TareoEd ? window.TareoEd.reconciliar(combinados) : combinados;
    _tareosReady = true;
    onTareosUpdated();
  };

  _desuscribirSync.push(db.collection('sync').doc('tareos')

    .onSnapshot(

      snap => {

        _tareosLegado = (snap.exists && Array.isArray(snap.data().items)) ? snap.data().items : [];

        _tareosPublicar();

      },

      err => {

        console.error(
          'Error de sincronización (tareos):', err
        );

      }

    ));

  if(_tareosPorDocumento){

    _desuscribirSync.push(db.collection('tareos')

      .onSnapshot(

        q => {

          _tareosDocs = q.docs.map(d => ({ id: d.id, data: d.data() }));

          _tareosPublicar();

        },

        err => {

          console.error(
            'Error de sincronización (tareos por documento). ¿Se publicaron las reglas con match /tareos/{id}?', err
          );

        }

      ));

  }


  // Planificación: catálogo y solicitudes (51-planificacion-nucleo.js). Se cierran con glacialCierresSesion.
  if(typeof glacialPlanificacionEscuchas==='function') glacialPlanificacionEscuchas();

  // Información económica: solo si el rol es Gerencia se escucha valoresUnitarios (55-valores-economicos.js).
  if(typeof glacialEconomicoEscuchas==='function') glacialEconomicoEscuchas();

  // Catálogo de insumos y factores del Asistente (71-asistente-datos.js): lo usan el Nuevo registro y la tarjeta de Inicio.
  if(typeof glacialFactoresCatalogoEscuchas==='function') glacialFactoresCatalogoEscuchas();

  // Conversiones de mermas (95-conversiones.js): el Registro elige la vigente por la fecha del reporte.
  if(typeof glacialConversionesEscuchas==='function') glacialConversionesEscuchas();



  /*
     PALETAS (REGISTRO EN TIEMPO REAL DE PALETAS PRODUCIDAS)

     Un solo documento en Firestore con el arreglo completo de
     registros de paletas (cada uno: línea, fecha, turno, marca,
     presentación, hora, cantidad de paletas y unidades, usuario
     y observaciones — ver 16-paletas.js). Se sincroniza igual
     que el resto: en cuanto un supervisor guarda "+N paletas"
     desde una computadora o celular, aparece de inmediato en
     cualquier otro equipo conectado (incluyendo, a futuro, una
     vista de solo lectura para Ventas).
  */

  _desuscribirSync.push(db.collection('sync').doc('paletas')

    .onSnapshot(

      snap => {

        _paletasCache =
          (snap.exists && snap.data().items)
            ? snap.data().items
            : [];

        _paletasReady = true;

        onPaletasUpdated();

      },

      err => {

        console.error(
          'Error de sincronización (paletas):', err
        );

      }

    ));


  /*
     PROGRAMACIÓN DE PALETAS POR TURNO (CANTIDAD PROGRAMADA)

     Un solo documento en Firestore con el arreglo completo de
     "cuánto se debe producir" por cada combinación de línea +
     fecha + turno + marca + presentación (ver 16-paletas.js).

     Es un documento APARTE de 'paletas': mientras 'paletas' es
     un historial que se acumula (cada +N queda como un registro
     nuevo), aquí cada combinación tiene UNA sola cantidad
     programada, que se reemplaza (no se duplica) cada vez que
     el supervisor la actualiza, y contra la cual se compara la
     suma de los registros de 'paletas' de esa misma combinación.
  */

  _desuscribirSync.push(db.collection('sync').doc('programaciones')

    .onSnapshot(

      snap => {

        _programacionesCache =
          (snap.exists && snap.data().items)
            ? snap.data().items
            : [];

        _programacionesReady = true;

        onProgramacionesUpdated();

      },

      err => {

        console.error(
          'Error de sincronización (programación de paletas):', err
        );

      }

    ));

}


/*
   Se llama automáticamente cada vez que llega un cambio en
   tiempo real desde Firestore (de esta u otra computadora),
   para refrescar la parte de la pantalla que corresponda.
*/

function onUsersUpdated(){

  /*
     Mantener la sesión actual sincronizada con Firestore.
     Antes _usersCache se actualizaba, pero state.user conservaba
     la copia de permisos obtenida al iniciar sesión.
  */
  if(state.user){

    const usernameActual=
      String(state.user.username || '').trim().toLowerCase();

    const usuarioActualizado=
      (_usersCache || []).find(
        u =>
          String(u?.username || '').trim().toLowerCase()
          === usernameActual
      );

    if(usuarioActualizado){

      const permisosAntes=
        JSON.stringify(normalizarPermisosUsuario(state.user));

      state.user={
        ...state.user,
        ...usuarioActualizado
      };

      const permisosAhora=
        JSON.stringify(normalizarPermisosUsuario(state.user));

      /*
         Si el administrador cambió permisos desde otro usuario/equipo,
         refrescar la interfaz actual para aplicar el cambio sin relogin.
      */
      // Información económica: si cambió el rol, se vuelve a decidir qué escuchar (55-valores-economicos.js).
      if(typeof glacialEconomicoEscuchas === 'function') glacialEconomicoEscuchas();

      if(permisosAntes !== permisosAhora){

        if(typeof renderSidebar === 'function'){
          renderSidebar();
        }

        if(typeof renderMain === 'function'){
          renderMain();
        }

      }

    }

  }


  if(document.getElementById('userlist')){

    renderUserList();

  }

}


function onWorkersUpdated(){

  if(typeof tareoControlActualizar === 'function') tareoControlActualizar();

  if(document.getElementById('workerlist')){

    renderWorkerList();

  }


  const datalist =
    document.getElementById(
      'personal-workers-datalist'
    );

  if(datalist && draft){

    datalist.innerHTML =

      findWorkersForLine(draft.linea).map(

        w => `
          <option value="${escaparHtml(w.nombre)}">${escaparHtml(w.cargo || '')}</option>
        `

      ).join('');

  }

}


function onRotacionesUpdated(){

  if(typeof aplicarContextoRotacionSupervisor==='function'){
    aplicarContextoRotacionSupervisor(false);
  }

  if(
    state.user &&
    state.currentTab==='rotacion-supervisores' &&
    typeof renderRotacionSupervisores==='function'
  ){
    renderRotacionSupervisores();
  }

  /*
     Si la persona tiene abierta la pantalla de "Rotación
     semanal" del Tareo (identificada por el contenedor de
     la vista previa de importación), se refresca la lista
     de rotaciones para reflejar lo que se acaba de cargar
     desde esta u otra computadora.
  */

  if(
    document.getElementById('tareo-rotacion-preview') &&
    typeof renderRotacionSemanal === 'function'
  ){

    renderRotacionSemanal();

  }

}


function onRotacionesMantenimientoUpdated(){

  if(
    document.getElementById('mtto-rotacion-semanal-view') &&
    typeof renderRotacionSemanalMantenimiento === 'function'
  ){

    renderRotacionSemanalMantenimiento();

  }

}


function onTareosUpdated(){

  if(typeof tareoControlActualizar === 'function') tareoControlActualizar();

  /*
     Si la persona tiene abierta la lista principal de Tareo
     o el Historial de Tareo (identificadas por el id que
     lleva su contenedor), se refresca para mostrar los
     tareos tal como quedaron en Firestore — incluyendo los
     creados desde otra computadora o celular.
  */

  if(
    document.getElementById('tareo-principal-view') &&
    typeof renderTareoPrincipal === 'function'
  ){

    renderTareoPrincipal();

  }

  if(
    document.getElementById('tareo-historial-view') &&
    typeof renderHistorialTareo === 'function'
  ){

    renderHistorialTareo();

  }


  /*
     Tareo en tiempo real: si la persona tiene abierto el
     formulario de asistencia (supervisor) o el Tareo General
     (RRHH), se actualiza con lo que marcaron desde otros
     equipos. El formulario no se redibuja mientras la persona
     está escribiendo en un campo, ni mientras haya un guardado
     propio en camino (ver tareoRefrescarFormularioRemoto).
  */

  if(
    document.getElementById('tareo-form-view') &&
    typeof tareoRefrescarFormularioRemoto === 'function'
  ){

    tareoRefrescarFormularioRemoto();

  }

  if(
    document.getElementById('tareo-general-view') &&
    typeof renderTareoGeneral === 'function'
  ){

    renderTareoGeneral();

  }

}


function onPaletasUpdated(){

  /*
     A diferencia de onRecordsUpdated (que vuelve a dibujar
     toda la pestaña), aquí NO se llama a renderMain()/
     renderPaletasTab(): eso reconstruiría también el
     formulario y le haría perder el foco a quien esté
     escribiendo una cantidad en ese momento.

     En su lugar, se delega a actualizarVistaPaletas()
     (16-paletas.js), que solo reemplaza el bloque de
     resultados (KPIs + agrupado + tabla) si la pestaña
     Paletas está abierta ahora mismo.
  */

  if(
    state.user &&
    state.currentTab === 'paletas' &&
    typeof actualizarVistaPaletas === 'function'
  ){

    actualizarVistaPaletas();

  }

  /*
     "Producción Actual" (Ventas) no tiene ningún campo de
     tipeo libre que se pueda interrumpir — solo fecha/turno
     por select — así que ahí sí se puede volver a dibujar la
     pestaña completa cada vez que llega un cambio.
  */

  if(
    state.user &&
    state.currentTab === 'produccion-actual' &&
    typeof renderProduccionActualTab === 'function'
  ){

    renderProduccionActualTab();

  }

}


function onProgramacionesUpdated(){

  // Planificación (51-52): repinta sus pantallas con la programación recién sincronizada.
  if(typeof glacialPlanificacionRefrescar==='function') glacialPlanificacionRefrescar();

  /*
     Igual que onPaletasUpdated: NO se reconstruye todo el
     formulario (eso le haría perder el foco a quien esté
     escribiendo). Solo se refresca el bloque de resultados
     (que incluye programado/producido/pendiente/cumplimiento)
     si la pestaña Paletas está abierta ahora mismo — así una
     programación cargada desde otra computadora se refleja de
     inmediato en la vista de "Producción del turno".
  */

  if(
    state.user &&
    state.currentTab === 'paletas' &&
    typeof actualizarVistaPaletas === 'function'
  ){

    actualizarVistaPaletas();

  }

  if(
    state.user &&
    state.currentTab === 'produccion-actual' &&
    typeof renderProduccionActualTab === 'function'
  ){

    renderProduccionActualTab();

  }

}


function onRecordsUpdated(){

  if(!state.user){
    return;
  }

  /*
     Solo se refresca si la persona está viendo resumen,
     historial, gráficos o Impacto Económico — así no se
     interrumpe a nadie que esté llenando un registro nuevo.

     'perdidas' (Impacto Económico) se agrega aquí porque esa
     vista también depende de _recordsReady: si el usuario la
     abre antes de que lleguen los reportes desde Firestore,
     necesita este refresco para salir de "Cargando datos...".
  */

  if(
    state.currentTab === 'resumen' ||
    state.currentTab === 'historial' ||
    state.currentTab === 'graficos' ||
    state.currentTab === 'perdidas' ||
    state.currentTab === 'reporte-semanal'
  ){

    renderMain();

  }

}


function loadUsers(){

  return _usersCache;

}


function saveUsers(u){

  if(!Array.isArray(u)){
    console.error('saveUsers(): se rechazó un valor que no es un arreglo.', u);
    alert('No se guardaron los usuarios: la lista recibida no es válida.');
    return Promise.resolve(false);
  }

  /*
     Guardar el documento completo sigue siendo compatible con la arquitectura
     actual, pero primero se consulta Firestore para impedir que un caché vacío
     o incompleto sobrescriba silenciosamente una lista mayor.

     Las reducciones intencionales NO pasan por aquí: el Administrador elimina con
     eliminarUsuarioEnFirestore(username) (más abajo), que quita exactamente a ese
     usuario de la lista ACTUAL de Firestore dentro de una transacción. Así esta
     protección sigue activa contra cualquier otra lista desactualizada o incompleta.
  */
  const nuevaLista = u.map(usuario => ({ ...usuario }));
  const anteriorCache = Array.isArray(_usersCache)
    ? _usersCache.map(usuario => ({ ...usuario }))
    : [];

  return db.collection('sync').doc('users').get()
    .then(snap => {
      const remotos =
        snap.exists && Array.isArray(snap.data().items)
          ? snap.data().items
          : [];

      if(remotos.length > nuevaLista.length){
        console.error(
          'Protección de usuarios: escritura bloqueada porque Firestore contiene ' +
          remotos.length + ' usuarios y se intentó guardar solo ' +
          nuevaLista.length + '.',
          { remotos, nuevaLista }
        );

        _usersCache = remotos;
        onUsersUpdated();

        alert(
          'Guardado de usuarios bloqueado por seguridad.\n\n' +
          'Firestore contiene ' + remotos.length + ' usuario(s), pero esta operación ' +
          'intentó guardar solo ' + nuevaLista.length + '.\n\n' +
          'La lista de Firestore se conservó sin cambios.'
        );

        return false;
      }

      _usersCache = nuevaLista;

      return db.collection('sync').doc('users').set({
        items: nuevaLista,
        updatedAt: Date.now()
      }).then(() => true);
    })
    .catch(err => {
      _usersCache = anteriorCache;
      _avisarErrorGuardado('usuarios', err);
      return false;
    });

}


/* Eliminación intencional de UN usuario (solo Administrador).
   - Parte de la lista actual de Firestore (no del caché del navegador) y quita únicamente a
     ese usuario, dentro de una transacción: si alguien más agregó o cambió usuarios, se conservan.
   - Devuelve { ok, eliminado, motivo }. 'eliminado' es el registro tal como estaba en Firestore
     (con authEmail/authUid, para anotar la cuenta antigua).
   - No se puede eliminar 'admin' ni al último Administrador. */
function eliminarUsuarioEnFirestore(username){
  const nombre = String(username || '').trim();
  const clave = x => String((x && x.username) || '').trim();
  const esAdmin = x => String((x && x.rol) || '').trim() === 'Administrador';
  const anteriorCache = Array.isArray(_usersCache) ? _usersCache : [];

  if(!nombre) return Promise.resolve({ ok:false, motivo:'Usuario no válido.' });
  if(nombre === 'admin')
    return Promise.resolve({ ok:false, motivo:'El usuario administrador principal no puede eliminarse.' });

  const ref = db.collection('sync').doc('users');

  return db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const remotos = snap.exists && Array.isArray(snap.data().items) ? snap.data().items : [];
    const objetivo = remotos.find(x => clave(x) === nombre);

    if(!objetivo) return { ok:true, yaNoExiste:true, lista:remotos, eliminado:null };

    const nueva = remotos.filter(x => clave(x) !== nombre);

    if(nueva.length !== remotos.length - 1)
      return { ok:false, motivo:'Había más de un registro con ese nombre de usuario. No se eliminó nada.' };

    if(esAdmin(objetivo) && !nueva.some(esAdmin))
      return { ok:false, motivo:'No se puede eliminar al único Administrador.' };

    tx.set(ref, { items:nueva, updatedAt:Date.now() });
    return { ok:true, lista:nueva, eliminado:{ ...objetivo } };
  }).then(r => {
    if(r.ok && Array.isArray(r.lista)){
      _usersCache = r.lista.map(x => ({ ...x }));
      onUsersUpdated();
    }
    return r;
  }).catch(err => {
    _usersCache = anteriorCache;
    _avisarErrorGuardado('usuarios', err);
    return { ok:false, motivo:'No se pudo guardar: ' + ((err && err.message) || err) };
  });
}
window.eliminarUsuarioEnFirestore = eliminarUsuarioEnFirestore;


function loadRecords(){

  return _recordsCache;

}


function saveRecords(r){
  if(!_puedeGuardarLista('reportes', _recordsReady)) return Promise.resolve(false);

  const previo = _recordsCache;
  _recordsCache = r;

  /* Devuelve true si el servidor lo guardó y false si no (antes devolvía lo mismo en los dos casos y quien guardaba un reporte creía que había quedado
     guardado: «Finalizar reporte» seguía de largo y el reporte aparecía luego EN REGISTRO sin lo que se había hecho). */
  return db.collection('sync').doc('records').set({
    items: r,
    updatedAt: Date.now()
  }).then(() => true, err => {
    // El servidor no lo aceptó (p. ej. quitaba demasiados reportes de golpe): la copia local vuelve a lo que había y se recarga lo del servidor.
    if(_recordsCache === r) _recordsCache = previo;
    // El reporte abierto se eliminó en la nube (06f-reporte-eliminado.js): en vez del aviso genérico, se explica qué pasó y qué hacer.
    if(window.glacialReporteEliminado && window.glacialReporteEliminado.manejarErrorGuardado(err)) return false;
    _avisarErrorGuardado('reportes', err);
    return false;
  });
}


/* =========================================================
   TRABAJADORES (OPERARIOS, SUPERVISORES, TÉCNICOS, ETC.)
   ========================================================= */

function loadWorkers(){

  return _workersCache;

}


function saveWorkers(w){

  if(!_puedeGuardarLista('trabajadores', _workersReady)) return;

  _workersCache = w;

  db.collection('sync').doc('workers').set({
    items: w,
    updatedAt: Date.now()
  }).catch(err => _avisarErrorGuardado('trabajadores', err));

}


/* =========================================================
   ROTACIÓN SEMANAL (TAREO)
   ========================================================= */

function loadRotaciones(){

  return _rotacionesCache;

}


function saveRotaciones(r){

  if(!_puedeGuardarLista('rotación semanal', _rotacionesReady)) return;

  _rotacionesCache = r;

  db.collection('sync').doc('rotaciones').set({
    items: r,
    updatedAt: Date.now()
  }).catch(err => _avisarErrorGuardado('rotación semanal', err));

}


/* =========================================================
   ROTACIÓN SEMANAL DE MANTENIMIENTO
   ========================================================= */

function loadRotacionesMantenimiento(){

  return _rotacionesMantenimientoCache;

}


function saveRotacionesMantenimiento(r){

  if(!_puedeGuardarLista('rotación semanal de mantenimiento', _rotacionesMantenimientoReady)) return;

  _rotacionesMantenimientoCache = Array.isArray(r) ? r : [];

  db.collection('sync').doc('rotacionesMantenimiento').set({
    items: _rotacionesMantenimientoCache,
    updatedAt: Date.now()
  }).catch(err => _avisarErrorGuardado('rotación semanal de mantenimiento', err));

}


/* =========================================================
   ROTACIÓN SEMANAL DE MAQUINISTAS
   ========================================================= */

function loadRotacionMaquinistas(){

  return _rotacionMaquinistasCache;

}


function saveRotacionMaquinistas(r){

  _rotacionMaquinistasCache = Array.isArray(r) ? r : [];

  db.collection('sync').doc('rotacionMaquinistas').set({
    items: _rotacionMaquinistasCache,
    updatedAt: Date.now()
  }).catch(err => _avisarErrorGuardado('rotación de maquinistas', err));

}


/* =========================================================
   TAREOS (ASISTENCIA DIARIA DE PERSONAL)
   ========================================================= */

function loadTareos(){

  return _tareosCache;

}


function saveTareos(t){

  if(!_puedeGuardarLista('tareo', _tareosReady)) return;

  _tareosCache = t;

  db.collection('sync').doc('tareos').set({
    items: t,
    updatedAt: Date.now()
  }).catch(err => _avisarErrorGuardado('tareo', err));

}


/* =========================================================
   PALETAS (REGISTRO EN TIEMPO REAL DE PALETAS PRODUCIDAS)
   ========================================================= */

function loadPaletas(){

  return _paletasCache;

}


function savePaletas(p){

  if(!_puedeGuardarLista('paletas', _paletasReady)) return Promise.resolve(false);

  _paletasCache = p;

  return db.collection('sync').doc('paletas').set({
    items: p,
    updatedAt: Date.now()
  }).catch(err => _avisarErrorGuardado('paletas', err));

}


/* =========================================================
   PROGRAMACIÓN DE PALETAS POR TURNO (CANTIDAD PROGRAMADA)
   ========================================================= */

function loadProgramaciones(){

  return _programacionesCache;

}


function saveProgramaciones(p){

  if(!_puedeGuardarLista('programación de paletas', _programacionesReady)) return Promise.resolve(false);

  _programacionesCache = p;

  return db.collection('sync').doc('programaciones').set({
    items: p,
    updatedAt: Date.now()
  }).catch(err => _avisarErrorGuardado('programación de paletas', err));

}


/*
   Busca un trabajador activo por nombre y apellido
   (comparación insensible a mayúsculas y espacios extra),
   usado para autocompletar el cargo en la tabla de
   personal del reporte diario.
*/

function findWorkerByNombre(nombre){

  const target =
    normalizarTexto(
      (nombre || '').trim()
    );

  if(!target){
    return null;
  }

  return loadWorkers().find(

    w =>
      w.estado !== 'Inactivo' &&
      normalizarTexto(w.nombre.trim()) === target

  ) || null;

}


/*
   Devuelve los trabajadores activos visibles para una
   línea determinada: los asignados a esa línea, más los
   asignados a "Todas las líneas" (linea vacío/null).
*/

function findWorkersForLine(linea){

  return loadWorkers().filter(

    w =>
      w.estado !== 'Inactivo' &&
      (
        !w.linea ||
        w.linea === linea
      )

  );

}
