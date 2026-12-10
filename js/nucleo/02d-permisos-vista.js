/* =============================================================
   GLACIAL · PERMISOS DE «VER» PANTALLAS (09/12/2026)
   -------------------------------------------------------------
   Pantallas que no tenían permiso propio: ahora el Administrador decide quién las ve desde Gestionar usuarios
   y desde el Panel de Administración. Mismo mecanismo que los permisos de Hielo (02b-permisos-hielo.js):
     1) Administrador o «todos los permisos» → sí;
     2) «-permiso» (quitado a propósito por el Administrador) → no;
     3) «permiso» (dado por el Administrador) → sí;
     4) si no, el VALOR POR DEFECTO = la regla que tenía esa pantalla antes de este cambio, para que nadie pierda acceso.
   Solo deciden si se VE la pantalla: editar, armar o configurar sigue con sus permisos de siempre (y quien edita, ve).
   No cambia lo que el servidor deja leer. En «modo visualización» manda la lista de módulos (23b), no esto.
   También expone glacialPermisosFinos = Hielo + estos, que usan las pantallas de usuarios para mostrar y guardar.
   Funciona en la página y en las pruebas de Node.
   ============================================================= */
(function(raiz){
  'use strict';
  const JEFATURA=['Jefe de Producción','Jefe de Operaciones','Jefatura','Gerente General','Gerente'];
  const ROLES_LECTURA_BITACORA=JEFATURA.concat(['Supervisor','Supervisor de Producción']);           // = 43-bitacora-mantenimiento.js
  const ROLES_VER_CONVOCATORIA=['Administrador','Supervisor','Supervisor de Producción'].concat(JEFATURA); // = 49b-convocatoria-pantalla.js

  const rolDe=u=>String((u&&u.rol)||'').trim();
  const arreglo=u=>Array.isArray(u&&u.permisos)?u.permisos:[];
  const esTodo=u=>!!u&&(rolDe(u)==='Administrador'||u.permisos==='todos');
  const G=()=>(typeof globalThis!=='undefined'?globalThis:{});
  /** Permiso «normal» (no de esta lista) del usuario, tal como lo resuelve la página; en Node, su lista guardada. */
  function tiene(u,p){
    const g=G();
    if(p==='planificacion'&&typeof g.planificacionPermitida==='function')return !!g.planificacionPermitida(u);
    if(typeof g.normalizarPermisosUsuario==='function'){
      try{const n=g.normalizarPermisosUsuario(u);return n==='todos'||(Array.isArray(n)&&n.includes(p));}catch(_){/* sigue */}
    }
    if(esTodo(u))return true;
    const a=arreglo(u);
    return !a.includes('-'+p)&&a.includes(p);
  }
  const compartida=u=>{const g=G();try{return typeof g.esMantCompartido==='function'?!!g.esMantCompartido(u):rolDe(u)==='mantenimiento_compartido';}catch(_){return false;}};
  const soloConsulta=u=>{const g=G();try{return typeof g.esUsuarioSoloConsulta==='function'&&!!g.esUsuarioSoloConsulta(u);}catch(_){return false;}};
  const bitacora=u=>!compartida(u)&&(rolDe(u)==='Administrador'||ROLES_LECTURA_BITACORA.includes(rolDe(u))||tiene(u,'gestionar_rotacion_mantenimiento')||tiene(u,'ver_bitacora_mantenimiento'));

  /* clave: {etiqueta, area (la del catálogo PERMISOS_APP), defecto(u): quién la veía antes, hoy (texto para la pantalla)} */
  const PERMISOS={
    ver_reporte_semanal:{area:'reportes',etiqueta:'VER Reporte semanal de líneas (imagen semanal para WhatsApp: toda la semana, Día vs Noche, Solo Día, Solo Noche)',
      hoy:'quien tiene «Resumen / Reportes»',defecto:u=>tiene(u,'resumen')},
    ver_entrega_turno:{area:'produccion',etiqueta:'VER Entrega de turno (consulta; registrarla sigue con Paletas)',
      hoy:'todos los usuarios con sesión',defecto:u=>!compartida(u)},
    ver_resumenes_turno:{area:'produccion',etiqueta:'VER Resúmenes de turno',
      hoy:'quien ve la Bitácora de paradas',defecto:bitacora},
    ver_analisis_paradas:{area:'produccion',etiqueta:'VER Análisis de paradas (configurar metas sigue con «Configurar umbrales»)',
      hoy:'quien ve la Bitácora de paradas',defecto:bitacora},
    ver_convocatoria:{area:'tareo',etiqueta:'VER Convocatoria semanal y Descansos (solo mirar; armarla sigue con «convocatoria»)',
      hoy:'Supervisores, Jefatura, Gerencia, RRHH o quien gestiona el Tareo',
      defecto:u=>ROLES_VER_CONVOCATORIA.includes(rolDe(u))||['convocatoria','tareoGeneral','moduloRRHH','tareoProduccion'].some(p=>tiene(u,p))},
    ver_intervenciones:{area:'mantenimiento',etiqueta:'VER Intervenciones y equipos (registrar sigue con Mantenimiento)',
      hoy:'Mantenimiento, Jefatura o quien ve la Bitácora',
      defecto:u=>compartida(u)||JEFATURA.includes(rolDe(u))||soloConsulta(u)||bitacora(u)||tiene(u,'moduloMantenimiento')||tiene(u,'ver_banco_paradas')},
    ver_plan_mtto:{area:'mantenimiento',etiqueta:'VER Plan anual, Programa semanal e Historial de mantenimiento',
      hoy:'quien ve la Bitácora de paradas',defecto:bitacora},
    ver_catalogo_planificacion:{area:'planificacion',etiqueta:'VER Velocidades estándar, Productos y parámetros y Horario de producción (editarlos sigue con «Planificación» / «Configurar umbrales»)',
      hoy:'Jefatura o quien tiene algún permiso de planificación o paletas',
      defecto:u=>!compartida(u)&&(JEFATURA.includes(rolDe(u))||['planificacion','programarPaletas','paletas','avanceProduccion'].some(p=>tiene(u,p)))}
  };
  const CLAVES=Object.keys(PERMISOS);
  const esClave=k=>CLAVES.includes(k);

  /** ¿Este usuario ve esta pantalla? (Administrador, permiso dado, quitado o la regla de antes). */
  function permitido(u,clave){
    const d=PERMISOS[clave];if(!u||!d)return false;
    if(esTodo(u))return true;
    const a=arreglo(u);
    if(a.includes('-'+clave))return false;
    if(a.includes(clave))return true;
    return porDefecto(u,clave);
  }
  /** Valor si no se guarda nada: la regla de antes, mirando solo los demás permisos (no los de esta lista). */
  function porDefecto(u,clave){
    const d=PERMISOS[clave];if(!u||!d)return false;
    if(esTodo(u))return true;
    const base=Object.assign({},u,{permisos:Array.isArray(u.permisos)?u.permisos.filter(k=>!esClave(k)&&!(k&&k[0]==='-'&&esClave(k.slice(1)))):u.permisos});
    try{return !!d.defecto(base);}catch(_){return false;}
  }
  const efectivas=u=>CLAVES.filter(k=>permitido(u,k));
  /** Casillas marcadas → lo que se guarda. Marcado y ya por defecto: nada; marcado sin defecto: «permiso»; desmarcado con defecto: «-permiso». */
  function aplicar(rol,marcadas){
    const lista=(marcadas||[]).filter(Boolean);
    const m=new Set(lista.filter(esClave));
    const salida=lista.filter(k=>!esClave(k)&&!(k[0]==='-'&&esClave(k.slice(1))));
    const u={rol,permisos:salida.slice()};
    CLAVES.forEach(k=>{
      const def=porDefecto(u,k);
      if(m.has(k)){if(!def)salida.push(k);}
      else if(def)salida.push('-'+k);
    });
    return salida;
  }
  /** Para el Panel: el «hoy» de cada clave. */
  const hoyDe=k=>(PERMISOS[k]&&PERMISOS[k].hoy)||'';
  const API={PERMISOS,CLAVES,permitido,porDefecto,efectivas,aplicar,esTodo,hoyDe};

  /* ---------- Hielo + Ver pantallas, juntos, para las pantallas de usuarios ---------- */
  const HP=()=>(raiz&&raiz.glacialPermisosHielo)||(typeof require==='function'?(()=>{try{return require('./02b-permisos-hielo.js');}catch(_){return null;}})():null);
  const FINOS={
    get CLAVES(){const h=HP();return (h?h.CLAVES:[]).concat(CLAVES);},
    efectivas(u){const h=HP();return (h?h.efectivas(u):[]).concat(efectivas(u));},
    aplicar(rol,marcadas){const h=HP();return aplicar(rol,h?h.aplicar(rol,marcadas):(marcadas||[]));}
  };
  API.finos=FINOS;

  /* En la página: al catálogo de Gestionar usuarios (cada uno en su área, al final). */
  try{
    if(typeof PERMISOS_APP!=='undefined'&&Array.isArray(PERMISOS_APP))
      CLAVES.forEach(k=>{const ya=PERMISOS_APP.find(p=>p.key===k);if(ya){ya.label=PERMISOS[k].etiqueta;ya.area=PERMISOS[k].area;}else PERMISOS_APP.push({key:k,area:PERMISOS[k].area,label:PERMISOS[k].etiqueta});});
  }catch(_){/* fuera de la página */}

  if(typeof module!=='undefined'&&module.exports)module.exports=API;
  if(raiz){raiz.glacialPermisosVista=API;raiz.glacialPermisosFinos=FINOS;}
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:null));
