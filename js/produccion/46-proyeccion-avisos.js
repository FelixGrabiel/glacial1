/* =========================================================
   LOTE 2 · PROYECCIÓN DEL TURNO + AVISOS (se muestran en el Centro de alertas de 25-alertas-lineas.js)
   · Reutiliza lo que ya existe: proyección de 23b (proyectarCierreLinea), filas del resumen ejecutivo del
     semáforo (glacialResumenEjecutivoLineas) y datos en vivo de programaciones, paletas y tareos.
     NO hace lecturas nuevas: lo único que escucha es el documento sync/configAlertas (umbrales).
   · Avisos (se calculan en cada dispositivo con la hora del servidor, así que todos ven lo mismo):
       a) Parada abierta más de N min                      (paradaMin, 30)
       b) Línea en producción sin paletas en N min          (sinRegistroMin, 60)
       c) Proyección realista < N % pasada la mitad del turno (proyeccionAlertaPct, 90)
       d) Programación sin iniciar N min después del inicio del turno (noIniciadaMin, 15)
       e) Tareo con pendientes que se bloquea en menos de N min (tareoBloqueoMin, 30)
       h) Reporte de producción sin finalizar N min después de terminar su bloque (finalizarGraciaMin, 120), hasta N días atrás (finalizarDiasMax, 7)
   · Cada aviso desaparece solo cuando la condición se resuelve. «Visto» se guarda en el dispositivo.
   · Cada rol ve lo suyo (ver ambito()). La cuenta compartida de Mantenimiento solo ve paradas.
   · Umbrales: sync/configAlertas, escuchado en vivo; se editan con una transacción que cambia SOLO los
     campos modificados (Administrador y Jefatura).
   Cargar después de 25-alertas-lineas.js y de 43/44.
   ========================================================= */
(function(){
  'use strict';

  const DEFECTOS={
    paradaMin:30,sinRegistroMin:60,proyeccionAlertaPct:90,noIniciadaMin:15,tareoBloqueoMin:30,
    proyeccionVerdePct:100,proyeccionAmbarPct:90,finalizarGraciaMin:120,finalizarDiasMax:7,entregaGraciaMin:60,entregaDiasMax:3
  };
  const ETIQUETAS=[
    ['paradaMin','Parada abierta más de (min)',1,1440],
    ['sinRegistroMin','Línea en producción sin paletas en (min)',1,1440],
    ['proyeccionAlertaPct','Alerta si la proyección es menor a (%), pasada la mitad del turno',1,200],
    ['noIniciadaMin','Programación sin iniciar tras el inicio del turno (min)',1,1440],
    ['tareoBloqueoMin','Tareo con pendientes que se bloquea en menos de (min)',1,1440],
    ['proyeccionVerdePct','Proyección en verde desde (%)',1,300],
    ['proyeccionAmbarPct','Proyección en ámbar desde (%)',1,300],
    ['finalizarGraciaMin','Reporte sin finalizar: avisar tras terminar el bloque (min)',1,1440],
    ['finalizarDiasMax','Reporte sin finalizar: avisar hasta (días atrás)',1,60],
    ['entregaGraciaMin','Entrega de turno pendiente: avisar tras terminar el turno (min)',1,1440],
    ['entregaDiasMax','Entrega de turno pendiente: avisar hasta (días atrás)',1,30]
  ];
  const JEFATURA=['Jefe de Producción','Jefe de Operaciones','Jefatura','Gerente General','Gerente'];   // = reglas etapa 2
  const TODOS=['parada','paletas','proyeccion','noiniciada','tareo','finalizar','entrega','sinprogramacion'];
  const MS_MIN=60000;

  const ahora=()=>typeof window.tareoAhoraServidor==='function'?window.tareoAhoraServidor():Date.now();
  const esc=t=>typeof escaparHtml==='function'?escaparHtml(t):String(t==null?'':t).replace(/[&<>"']/g,
    c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const hhmm=ms=>new Date(ms).toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit',hour12:false});
  const fmt=n=>Math.round(n).toLocaleString('es-PE');
  const norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').trim();

  /* Falta la programación del bloque: avisa desde 60 min antes de que empiece y hasta que termina; en rojo si ya empezó.
     No avisa mientras la programación no haya cargado (listo=false) ni fuera del horario de producción (bv.activo). Función pura. */
  function avisoSinProgramacion(bv,prog,n,listo,nombre){
    if(!listo||!bv||!bv.activo||!bv.inicio||!bv.fin||!(n>=bv.inicio-60*MS_MIN&&n<bv.fin))return null;
    const tp=bv.bloque==='noche'?'noche':'diaInter';
    const hay=(Array.isArray(prog)?prog:[]).some(p=>p&&p.fecha===bv.fecha&&Number(p.cantidadProgramada)>0&&(p.turno==='NOCHE'?'noche':'diaInter')===tp&&!(p.estadoOperacion&&p.estadoOperacion.estado==='CANCELADA'));
    if(hay)return null;
    return {id:'sinprog|'+bv.fecha+'|'+bv.bloque,texto:'No hay programación cargada para '+(nombre||'el turno')+' del '+bv.fecha+' (Planificación → Programación turno)',desde:bv.inicio-60*MS_MIN,severidad:n>=bv.inicio?'roja':'ambar'};
  }

  /* ---------- umbrales (sync/configAlertas) ---------- */
  let remota={},desubConfig=null,configListo=false;
  function limpiar(o){
    const r={};
    Object.keys(DEFECTOS).forEach(k=>{const v=Number(o&&o[k]);if(Number.isFinite(v)&&v>0)r[k]=v;});
    return r;
  }
  /* Entrega de turno: el aviso cuenta solo los turnos desde esta fecha (la función se estrenó con esa fecha; antes nadie entregaba y no tiene sentido avisar de todo el pasado).
     Se puede cambiar guardando entregaDesde = 'AAAA-MM-DD' en sync/configAlertas. */
  const ENTREGA_DESDE='2026-10-31';
  const fechaIsoValida=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00'));
  function config(){return Object.assign({},DEFECTOS,limpiar(remota),{entregaDesde:fechaIsoValida(remota&&remota.entregaDesde)?remota.entregaDesde:ENTREGA_DESDE});}
  window.glacialConfigAlertas=config;

  function escucharConfig(){
    if(desubConfig||typeof db==='undefined'||typeof state==='undefined'||!state.user)return;
    try{
      desubConfig=db.collection('sync').doc('configAlertas').onSnapshot(snap=>{
        remota=snap.exists?(snap.data()||{}):{};configListo=true;
        recalcular(true);
        // Los colores de la proyección dependen de los umbrales: repinta Producción Actual si está abierta.
        try{if(state.currentTab==='produccion-actual'&&typeof renderProduccionActualTab==='function')renderProduccionActualTab();}catch(_){/* informativo */}
      },()=>{desubConfig=null;});          // sin permiso o sin sesión: se reintenta en el siguiente ciclo
    }catch(_){desubConfig=null;}
  }
  /* Salud del sistema (glacial_40): el servidor se revisa una vez al día y publica saludSistema/actual; solo el Administrador lo puede leer. */
  let salud=null,desubSalud=null;
  const HORAS_SIN_REVISION=36;
  function escucharSalud(){
    if(desubSalud||typeof db==='undefined'||typeof state==='undefined'||!state.user||String(state.user.rol||'').trim()!=='Administrador')return;
    try{
      desubSalud=db.collection('saludSistema').doc('actual').onSnapshot(snap=>{salud=snap.exists?(snap.data()||null):null;recalcular(true);},()=>{desubSalud=null;});   // sin la migración: no hay documento y no pasa nada
    }catch(_){desubSalud=null;}
  }
  /* Avisos de la salud del sistema (puro sobre el documento): un aviso por problema y uno si la revisión diaria dejó de correr. */
  function avisosSalud(doc,ahoraMs){
    if(!doc||typeof doc!=='object')return [];
    const lista=[],rev=Number(doc.revisadoEn)||0;
    (Array.isArray(doc.problemas)?doc.problemas:[]).forEach((p,i)=>{if(p&&p.texto)lista.push({id:'sis|'+rev+'|'+i,texto:String(p.texto),severidad:p.nivel==='roja'?'roja':'ambar',desdeMs:rev});});
    if(rev&&ahoraMs-rev>HORAS_SIN_REVISION*3600000)lista.push({id:'sis|sinrevision',texto:'La revisión diaria del sistema no se ha ejecutado en más de '+HORAS_SIN_REVISION+' horas.',severidad:'ambar',desdeMs:rev});
    return lista;
  }
  function detenerConfig(){
    if(desubConfig){try{desubConfig();}catch(_){/* ya cerrado */}}
    desubConfig=null;remota={};configListo=false;
    if(desubSalud){try{desubSalud();}catch(_){/* ya cerrado */}}
    desubSalud=null;salud=null;
  }

  /* ---------- quién ve qué ---------- */
  function ambito(u){
    u=u||(typeof state!=='undefined'?state.user:null);
    if(!u||!u.username)return null;
    const rol=String(u.rol||'').trim();
    const tiene=p=>{try{return typeof tienePermiso==='function'&&tienePermiso(p);}catch(_){return false;}};
    if(typeof esMantCompartido==='function'&&esMantCompartido(u))return {tipos:['parada'],lineas:null,tareo:null};
    if(rol==='Administrador')return {tipos:TODOS.concat(['sistema']),lineas:null,tareo:'todas'};              // «sistema» (salud del servidor) solo para el Administrador
    if(JEFATURA.includes(rol))return {tipos:TODOS.slice(),lineas:null,tareo:'todas'};
    if(rol==='Supervisor'||rol==='Supervisor de Producción')return {tipos:TODOS.slice(),lineas:u.linea||null,tareo:'Producción'};
    /* 16/12/2026: la Asistente de Producción descarga el Reporte General; recibe «Reporte sin finalizar» de todas las líneas (antes no veía nada). */
    if(rol==='Asistente de Producción'||tiene('asistenteProduccion'))return {tipos:['finalizar'].concat(tiene('planificacion')?['sinprogramacion']:[]),lineas:null,tareo:null};
    if(tiene('planificacion'))return {tipos:['sinprogramacion'],lineas:null,tareo:null};     // quien planifica recibe los avisos de Planificación (saldos, solicitudes)
    if(rol==='Mantenimiento'||tiene('moduloMantenimiento')||tiene('control_operativo_lineas')||tiene('recibirAlertasProduccion'))
      return {tipos:['parada'],lineas:null,tareo:null};
    return null;
  }
  const puede=()=>ambito()!==null;
  const puedeConfigurar=()=>{
    const u=typeof state!=='undefined'?state.user:null;
    if(!u)return false;
    const rol=String(u.rol||'').trim();
    return rol==='Administrador'||JEFATURA.includes(rol)||(typeof tienePermiso==='function'&&tienePermiso('configurar_umbrales'));
  };
  const puedeVerProyeccion=a=>!!a&&a.tipos.includes('proyeccion');

  /* ---------- «visto» en el dispositivo ---------- */
  const claveVistos=()=>'glacial_avisos_vistos_v1_'+((typeof state!=='undefined'&&state.user&&state.user.username)||'');
  function leerVistos(){try{return JSON.parse(localStorage.getItem(claveVistos())||'{}')||{};}catch(_){return {};}}
  function guardarVistos(v){try{localStorage.setItem(claveVistos(),JSON.stringify(v));}catch(_){/* almacenamiento bloqueado */}}

  /* ---------- cálculo de avisos ---------- */
  function paradasAbiertas(umbralMin){
    const salida=[];
    let prog=[];
    try{prog=typeof loadProgramaciones==='function'?(loadProgramaciones()||[]):[];}catch(_){prog=[];}
    /* 24b-pausas-sin-cerrar.js: solo paradas reales de las últimas 24 h (sin «cambio temporal» mientras la línea produce otra presentación y con los
       umbrales por tipo: refrigerio 60 min, cambio temporal 30 min). Las pausas olvidadas se revisan en «PARADAS DE HOY › Pausas sin cerrar». */
    if(window.glacialPausas){
      return window.glacialPausas.analizar(prog,ahora(),{umbralRojoMin:umbralMin}).abiertas
        .map(a=>({linea:a.linea,motivo:a.motivo,desde:a.desde,tipo:a.tipo,estandarMin:a.estandarMin,umbralMin:a.umbralMin}));
    }
    prog.forEach(p=>{
      const op=p&&p.estadoOperacion;
      if(!op)return;
      let desde=0,motivo='',tipo='DETENCION';
      if(op.estado==='DETENIDA'||op.estado==='LISTA'){desde=Number(op.detenidaDesde)||0;motivo=op.motivo||'';}
      else if(op.estado==='PAUSA'){desde=Number(op.pausaDesde)||0;motivo=op.motivoPausa||'Pausa programada';tipo='PAUSA';}
      else return;
      if(!desde)return;
      const abierta=(Array.isArray(op.paradas)?op.paradas:[]).filter(x=>x&&!Number(x.fin)).slice(-1)[0];
      salida.push({linea:p.linea||'',motivo,desde,tipo,estandarMin:Number(abierta&&abierta.estandarMin)||0});
    });
    return salida;
  }

  function nombreLinea(k){
    try{const l=(typeof LINES!=='undefined'?LINES:[]).find(x=>x.key===k);return l?l.name:k;}catch(_){return k;}
  }
  const enAmbito=(a,linea)=>!a.lineas||a.lineas===linea;

  function inicioTurnoMs(fecha,turno){
    try{
      const r=window.__tiemposLineaInternos&&window.__tiemposLineaInternos.rangoTurno(fecha,turno,false);
      return r?{ini:r.inicio,fin:r.fin}:null;
    }catch(_){return null;}
  }

  function pendientesTareo(t){
    const personal=Array.isArray(t&&t.personal)?t.personal:[];
    const canon=typeof tareoEstadoCanonico==='function'?tareoEstadoCanonico:(v=>v);
    let sinEstado=0,sinSalida=0;
    personal.forEach(p=>{
      if(!canon(p.asistencia))sinEstado++;
      else if(p.horaIngreso&&!p.horaSalida)sinSalida++;
    });
    return {sinEstado,sinSalida,total:sinEstado+sinSalida};
  }

  /* Reportes sin finalizar de TODAS las líneas, sin filtrar por quién mira (la página y el bot usan este mismo cálculo).
     opciones.linea limita a una línea. Devuelve {generadoEn,total,items[{…,texto}],mensaje}; `mensaje` es el texto listo para WhatsApp. */
  function pendientesFinalizar(opciones){
    const cfg=config();
    let regs=[];try{regs=loadRecordsOficiales()||[];}catch(_){regs=[];}
    let bloques=null;try{bloques=typeof window.glacialConfigIndicadores==='function'?(window.glacialConfigIndicadores()||{}).bloques:null;}catch(_){bloques=null;}
    const lista=GlacialIndicadores.reportesSinFinalizar(regs,ahora(),bloques,{graciaMin:cfg.finalizarGraciaMin,diasMax:cfg.finalizarDiasMax,linea:opciones&&opciones.linea});
    return {generadoEn:ahora(),total:lista.length,items:lista.map(x=>Object.assign({},x,{texto:GlacialIndicadores.textoReporteSinFinalizar(x),textoCorto:GlacialIndicadores.textoReporteSinFinalizar(x,true)})),mensaje:GlacialIndicadores.mensajeReportesSinFinalizar(lista)};
  }
  /* Entregas de turno que faltan (todas las líneas; la página y el bot usan este mismo cálculo). Solo se calcula cuando la lista de entregas ya cargó:
     antes de eso no se sabe si faltan o aún no llegaron (no se avisa en falso). */
  function pendientesEntrega(){
    const cfg=config();
    const G=window.glacialEntregaTurno,est=G&&typeof G.estado==='function'?G.estado():null;
    if(!est||!est.listo||est.error)return {generadoEn:ahora(),total:0,items:[],mensaje:'',listo:false};
    let regs=[];try{regs=loadRecordsOficiales()||[];}catch(_){regs=[];}
    let bloques=null;try{bloques=typeof window.glacialConfigIndicadores==='function'?(window.glacialConfigIndicadores()||{}).bloques:null;}catch(_){bloques=null;}
    const lista=GlacialIndicadores.entregasPendientes(regs,(est.docs||[]).map(d=>d.id),ahora(),bloques,{graciaMin:cfg.entregaGraciaMin,diasMax:cfg.entregaDiasMax,desde:cfg.entregaDesde});
    return {generadoEn:ahora(),total:lista.length,listo:true,items:lista.map(x=>Object.assign({},x,{texto:GlacialIndicadores.textoEntregaPendiente(x)})),mensaje:GlacialIndicadores.mensajeEntregasPendientes(lista)};
  }
  function calcular(){
    const a=ambito();
    if(!a)return [];
    const cfg=config();
    const n=ahora();
    const lista=[];
    // Franja sin producción (entre el fin de Día + Intermedio y el inicio de Noche): sin alertas de línea.
    const franja=typeof window.glacialEnFranjaSinProduccion==='function'&&window.glacialEnFranjaSinProduccion();
    const add=(id,tipo,linea,texto,desde,extra)=>lista.push(Object.assign({id,tipo,linea,texto,desdeMs:desde,severidad:'ambar'},extra||{}));

    /* a) paradas abiertas */
    if(a.tipos.includes('parada')&&!franja){
      paradasAbiertas(cfg.paradaMin).forEach(p=>{
        if(!enAmbito(a,p.linea))return;
        const min=(n-p.desde)/MS_MIN;
        const umbral=p.tipo==='PAUSA'?(p.umbralMin>0?p.umbralMin:Math.max(cfg.paradaMin,p.estandarMin)):cfg.paradaMin;
        if(min>umbral)add('par|'+p.linea+'|'+p.desde,'parada',p.linea,
          (p.tipo==='PAUSA'?'Pausa programada':'Parada')+' abierta hace '+fmt(min)+' min'+(p.motivo?' · '+p.motivo:''),
          p.desde,{severidad:'roja'});
      });
    }

    /* b, c) a partir de las filas del semáforo (misma fuente que el Inicio) */
    let resumen=null;
    if(a.tipos.some(t=>['paletas','proyeccion'].includes(t))&&typeof window.glacialResumenEjecutivoLineas==='function'){
      try{resumen=window.glacialResumenEjecutivoLineas();}catch(_){resumen=null;}
    }
    if(!franja&&resumen&&Array.isArray(resumen.filas)){
      resumen.filas.forEach(f=>{
        if(!enAmbito(a,f.linea)||f.estado!=='EN_CURSO'||!f.tiempos||!f.tiempos.enCurso)return;
        if(a.tipos.includes('paletas')){
          const ultimo=Math.max(Number(f.ultimoMs)||0,Number(f.tiempos.inicioMs)||0);
          if(ultimo&&n-ultimo>cfg.sinRegistroMin*MS_MIN)
            add('pal|'+f.linea+'|'+resumen.fecha+'|'+resumen.turno,'paletas',f.linea,
              'Sin registrar paletas desde las '+hhmm(ultimo)+' ('+fmt((n-ultimo)/MS_MIN)+' min)',ultimo);
        }
        if(a.tipos.includes('proyeccion')&&f.proyeccion&&f.proyeccion.estado==='OK'){
          const r=inicioTurnoMs(resumen.fecha,resumen.turno);
          const mitad=r?r.ini+(r.fin-r.ini)/2:null;
          if(mitad&&n>mitad&&f.proyeccion.pct<cfg.proyeccionAlertaPct)
            add('proy|'+f.linea+'|'+resumen.fecha+'|'+resumen.turno,'proyeccion',f.linea,
              'Proyección de cierre '+f.proyeccion.pct.toFixed(0)+' % del programa ('+(f.proyeccion.diferencia<0?'faltarían '+fmt(-f.proyeccion.diferencia):'sobrarían '+fmt(f.proyeccion.diferencia))+' UND)',
              mitad,{severidad:f.proyeccion.nivel==='roja'?'roja':'ambar'});
        }
      });
    }

    /* d) programación que no se inició a tiempo */
    if(a.tipos.includes('noiniciada')&&!franja&&typeof window.glacialBloqueVigente==='function'){
      // Por BLOQUE productivo (Día + Intermedio / Noche), no por turno de tareo.
      let bv=null;try{bv=window.glacialBloqueVigente();}catch(_){bv=null;}
      const tv=bv&&bv.activo?{fecha:bv.fecha,turno:bv.bloque==='noche'?'NOCHE':'DÍA',bloque:bv.bloque}:null;
      const r=tv?{ini:bv.inicio,fin:bv.fin}:null;
      if(r&&n>r.ini+cfg.noIniciadaMin*MS_MIN){
        const porLinea=new Map();
        let prog=[];try{prog=loadProgramaciones()||[];}catch(_){prog=[];}
        prog.forEach(p=>{
          if(!p||p.fecha!==tv.fecha||Number(p.cantidadProgramada)<=0)return;
          const delTurno=(p.turno==='NOCHE'?'noche':'diaInter')===tv.bloque;
          if(!delTurno)return;
          const e=p.estadoOperacion&&p.estadoOperacion.estado;
          if(e==='CANCELADA')return;
          const o=porLinea.get(p.linea)||{iniciada:false};
          if(e&&e!=='PENDIENTE')o.iniciada=true;
          porLinea.set(p.linea,o);
        });
        porLinea.forEach((o,linea)=>{
          if(o.iniciada||!enAmbito(a,linea))return;
          add('ini|'+linea+'|'+tv.fecha+'|'+tv.turno,'noiniciada',linea,
            'Programación sin iniciar desde las '+hhmm(r.ini+cfg.noIniciadaMin*MS_MIN)+' ('+GlacialIndicadores.nombreBloque(tv.bloque==='noche'?'NOCHE':'DÍA','pantalla','titulo')+')',r.ini+cfg.noIniciadaMin*MS_MIN);
        });
      }
    }

    /* d2) falta la programación del bloque (ver avisoSinProgramacion). Solo quien ve todas las líneas. */
    if(a.tipos.includes('sinprogramacion')&&!franja&&a.lineas==null&&typeof window.glacialBloqueVigente==='function'){
      let bv=null,prog=[];
      try{bv=window.glacialBloqueVigente();}catch(_){bv=null;}
      try{prog=loadProgramaciones()||[];}catch(_){prog=[];}
      const listo=typeof _programacionesReady!=='undefined'&&_programacionesReady;
      const nom=bv&&bv.bloque?GlacialIndicadores.nombreBloque(bv.bloque==='noche'?'NOCHE':'DÍA','pantalla','titulo'):'';
      const x=avisoSinProgramacion(bv,prog,n,listo,nom);
      if(x)add(x.id,'sinprogramacion','',x.texto,x.desde,{severidad:x.severidad});
    }

    /* e) tareo con pendientes que se bloquea pronto */
    if(a.tipos.includes('tareo')&&a.tareo&&typeof loadTareos==='function'&&typeof window.tareoBloqueoInfo==='function'){
      let tareos=[];try{tareos=loadTareos()||[];}catch(_){tareos=[];}
      const corte=GlacialFecha.fechaISOLocal(n-8*86400000)/* FECHA-OPERATIVA: antes UTC */;
      tareos.forEach(t=>{
        if(!t||(t.fecha||'')<corte)return;
        if(a.tareo!=='todas'&&t.area!==a.tareo)return;
        let info;try{info=window.tareoBloqueoInfo(t);}catch(_){return;}
        if(!info||info.bloqueado||info.faltaMs==null||info.faltaMs<=0||info.faltaMs>cfg.tareoBloqueoMin*MS_MIN)return;
        const p=pendientesTareo(t);
        if(!p.total)return;
        add('tar|'+(t.id||t.area+'|'+t.fecha+'|'+t.turno),'tareo',t.area,
          'Tareo '+t.area+' · '+t.turno+' ('+t.fecha+'): '+(p.sinEstado?p.sinEstado+' sin estado':'')+(p.sinEstado&&p.sinSalida?' y ':'')+(p.sinSalida?p.sinSalida+' sin salida':'')+
          ' · se bloquea en '+fmt(info.faltaMs/MS_MIN)+' min',info.bloqueaEn-cfg.tareoBloqueoMin*MS_MIN,
          {area:t.area,fecha:t.fecha,turno:t.turno,severidad:'ambar'});
      });
    }

    /* h) reportes de producción sin finalizar (bloques ya terminados): para supervisores de la línea, Jefatura, Administrador y Asistente de Producción. El mismo cálculo lo usa el bot (pendientesFinalizar). */
    if(a.tipos.includes('finalizar')){
      pendientesFinalizar().items.forEach(x=>{
        if(!enAmbito(a,x.linea))return;
        add('fin|'+x.id,'finalizar',x.linea,x.textoCorto,x.finMs+cfg.finalizarGraciaMin*MS_MIN,{severidad:x.nivel,fecha:x.fecha,turno:x.turno,registroId:x.id});
      });
    }

    /* i) entrega de turno pendiente: para supervisores, Jefatura y Administrador (el mismo cálculo lo puede usar el bot: pendientesEntrega) */
    if(a.tipos.includes('entrega')){
      pendientesEntrega().items.forEach(x=>add('ent|'+x.id,'entrega','',x.texto,x.finMs+cfg.entregaGraciaMin*MS_MIN,{severidad:x.nivel,fecha:x.fecha,turno:x.turno}));
    }

    /* j) salud del servidor (solo Administrador): lo que revisa el servidor cada día */
    if(a.tipos.includes('sistema')){
      escucharSalud();
      avisosSalud(salud,n).forEach(x=>add(x.id,'sistema','',x.texto,x.desdeMs,{severidad:x.severidad}));
    }

    /* f) solicitudes de programación (54-planificacion-solicitudes.js): pendientes para quien planifica, resultado para quien las pidió */
    if(window.glacialPlanificacion&&typeof window.glacialPlanificacion.avisos==='function'){
      try{window.glacialPlanificacion.avisos().forEach(x=>add(x.id,x.tipo||'solicitud',x.linea||'',x.texto,x.desdeMs,{severidad:x.severidad||'ambar',fecha:x.fecha||'',bloque:x.bloque||''}));}catch(_){/* informativo */}
    }

    /* g) Mantenimiento (67e-preventivos.js): preventivo próximo/vencido, intervención en espera y seguimiento pendiente; solo para quien corresponde */
    if(typeof window.glacialMantAvisos==='function'){
      try{window.glacialMantAvisos().forEach(x=>add(x.id,'mant',x.linea||'',x.texto,x.desdeMs,{severidad:x.severidad||'ambar',abrir:x.abrir||'',tab:x.tab||''}));}catch(_){/* informativo */}
    }

    const vistos=leerVistos();
    const activos=new Set(lista.map(x=>x.id));
    let cambio=false;
    Object.keys(vistos).forEach(k=>{if(!activos.has(k)){delete vistos[k];cambio=true;}});   // el aviso se resolvió: se olvida
    if(cambio)guardarVistos(vistos);
    lista.forEach(x=>{x.visto=!!vistos[x.id];});
    const orden={roja:0,ambar:1};
    return lista.sort((x,y)=>(x.visto-y.visto)||(orden[x.severidad]-orden[y.severidad])||x.desdeMs-y.desdeMs);
  }

  function marcarVisto(id){
    const v=leerVistos();v[id]=ahora();guardarVistos(v);
    repintar();
  }
  function ir(id){
    const x=calcular().find(a=>a.id===id);
    if(!x)return;
    try{
      if(x.tipo==='tareo'){
        if(typeof tareoAbrir==='function'&&x.area&&x.fecha&&x.turno){state.currentTab='tareo';if(typeof renderSidebar==='function')renderSidebar();tareoAbrir(x.area,x.fecha,x.turno);return;}
        if(typeof goTareo==='function')goTareo();
        return;
      }
      if(x.tipo==='sistema')return;                                       // solo informa: se resuelve en el servidor (Supabase)
      if(x.tipo==='sinprogramacion'){if(typeof goPlanificacion==='function'){goPlanificacion();if(window.glacialPlanificacion&&window.glacialPlanificacion.irAProgramacion)window.glacialPlanificacion.irAProgramacion();}return;}
      if(x.tipo==='entrega'){if(typeof window.goEntregaTurno==='function')window.goEntregaTurno();return;}
      if(x.tipo==='finalizar'){if(x.registroId&&typeof cargarReporteParaCorreccion==='function'){cargarReporteParaCorreccion(x.registroId);}else if(typeof goHistorial==='function'){goHistorial();}return;}
      if(x.tipo==='mant'){if(typeof window.intervencionesAbrir==='function')window.intervencionesAbrir({tab:x.tab||'intervenciones',abrir:x.abrir||undefined});return;}
      if(x.tipo==='plan'){if(typeof goPlanificacion==='function'){goPlanificacion();if(window.glacialPlanificacion&&window.glacialPlanificacion.irAProgramacion)window.glacialPlanificacion.irAProgramacion(x.fecha,x.bloque);}return;}
      if(x.tipo==='solicitud'){if(typeof goPlanificacion==='function'){goPlanificacion();if(window.glacialPlanificacion)window.glacialPlanificacion.irASolicitudes();}return;}
      if(typeof goProduccionActual==='function')goProduccionActual();
    }catch(e){console.warn('Aviso: no se pudo abrir la pantalla:',e&&e.message||e);}
  }

  /* ---------- repintado solo cuando cambia algo ---------- */
  let firmaPrevia='';
  function repintar(){
    try{if(typeof window.glacialAlertasPintar==='function')window.glacialAlertasPintar();}catch(_){/* informativo */}
  }
  function recalcular(forzar){
    if(typeof state==='undefined'||!state.user)return;
    escucharConfig();
    const firma=calcular().map(x=>x.id+(x.visto?'v':'')).join(',')+'|'+(window.glacialEstadoDatos&&window.glacialEstadoDatos.enLinea);
    if(forzar||firma!==firmaPrevia){firmaPrevia=firma;repintar();}
    pintarTarjeta();
  }
  setInterval(()=>recalcular(false),20000);
  ['onProgramacionesUpdated','onPaletasUpdated','onTareosUpdated'].forEach(nombre=>{
    const anterior=globalThis[nombre];
    if(typeof anterior!=='function')return;
    globalThis[nombre]=function(){
      const r=anterior.apply(this,arguments);
      try{recalcular(false);}catch(_){/* informativo */}
      return r;
    };
  });
  if(typeof handleLogout==='function'){
    const salirAnterior=handleLogout;
    handleLogout=function(){
      const r=salirAnterior.apply(this,arguments);
      detenerConfig();firmaPrevia='';
      return r;
    };
  }

  /* ---------- editor de umbrales (Administrador y Jefatura) ---------- */
  function abrirConfig(){
    if(!puedeConfigurar()){alert('Solo el Administrador o Jefatura pueden cambiar los umbrales.');return;}
    escucharConfig();
    const actual=config();
    const fondo=document.createElement('div');
    fondo.style.cssText='position:fixed;inset:0;background:rgba(10,30,50,.6);display:flex;align-items:center;justify-content:center;z-index:10060;padding:16px;';
    fondo.innerHTML='<div class="modal" style="max-width:520px;width:100%;max-height:90vh;overflow:auto;background:#fff;border-radius:12px;padding:16px">'+
      '<h3 style="margin:0 0 6px">Umbrales de avisos y proyección</h3>'+
      '<p class="small-muted" style="margin:0 0 10px">Los cambios se ven en todos los dispositivos en segundos. Solo se guardan los campos que cambies.</p>'+
      ETIQUETAS.map(([k,txt,mi,ma])=>'<label style="display:block;margin:8px 0;font-size:13px">'+esc(txt)+
        '<input type="number" data-umbral="'+k+'" min="'+mi+'" max="'+ma+'" value="'+actual[k]+'" style="display:block;width:100%;padding:6px;margin-top:3px"></label>').join('')+
      '<div data-umbral-error style="color:#c62828;font-size:12px;min-height:16px"></div>'+
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px">'+
      '<button type="button" class="btn btn-ghost" data-umbral-x>Cancelar</button>'+
      '<button type="button" class="btn btn-primary" data-umbral-ok>Guardar</button></div></div>';
    document.body.appendChild(fondo);
    const err=t=>{const e=fondo.querySelector('[data-umbral-error]');if(e)e.textContent=t;};
    fondo.querySelector('[data-umbral-x]').onclick=()=>fondo.remove();
    fondo.querySelector('[data-umbral-ok]').onclick=async()=>{
      const nuevos={};
      for(const [k,txt,mi,ma] of ETIQUETAS){
        const el=fondo.querySelector('[data-umbral="'+k+'"]');
        const v=Number(el&&el.value);
        if(!Number.isFinite(v)||v<mi||v>ma){err(txt+': debe estar entre '+mi+' y '+ma+'.');return;}
        if(v!==actual[k])nuevos[k]=v;
      }
      const verde=nuevos.proyeccionVerdePct??actual.proyeccionVerdePct,ambar=nuevos.proyeccionAmbarPct??actual.proyeccionAmbarPct;
      if(ambar>verde){err('El umbral ámbar no puede ser mayor que el verde.');return;}
      if(!Object.keys(nuevos).length){fondo.remove();return;}
      if(window.glacialEstadoDatos&&!window.glacialEstadoDatos.enLinea){err('Sin conexión: no se guardó. Inténtalo cuando vuelva la conexión.');return;}
      err('Guardando…');
      try{
        const ref=db.collection('sync').doc('configAlertas');
        await db.runTransaction(async tx=>{
          await tx.get(ref);
          // Solo los campos cambiados: nunca se reescribe el documento con lo que este equipo tenía en memoria.
          tx.set(ref,Object.assign({},nuevos,{actualizadoPor:(state.user&&state.user.username)||'',actualizadoEn:ahora()}),{merge:true});
        });
        fondo.remove();
        alert('Umbrales guardados. Se actualizan en todos los dispositivos.');
      }catch(e){
        err('No se pudo guardar (¿sin conexión o sin permiso?): '+((e&&e.message)||e));
      }
    };
  }

  /* ---------- tarjeta «Proyección del turno» (Inicio) ---------- */
  const ORDEN_NIVEL={roja:0,ambar:1,verde:2,gris:3};
  function filasProyeccion(){
    const a=ambito();
    if(!puedeVerProyeccion(a)||typeof window.glacialResumenEjecutivoLineas!=='function')return null;
    let r=null;try{r=window.glacialResumenEjecutivoLineas();}catch(_){r=null;}
    if(!r||!Array.isArray(r.filas))return null;
    const filas=r.filas.filter(f=>enAmbito(a,f.linea)&&f.tiempos&&f.tiempos.enCurso&&f.proyeccion&&f.proyeccion.estado!=='SIN_PROYECCION');
    filas.sort((x,y)=>(ORDEN_NIVEL[x.proyeccion.nivel]??3)-(ORDEN_NIVEL[y.proyeccion.nivel]??3)||(x.proyeccion.pct??999)-(y.proyeccion.pct??999));
    return {turno:r.turno,fecha:r.fecha,filas};
  }
  function htmlTarjetaProyeccion(){
    const d=filasProyeccion();
    if(!d)return '';
    const chip=window.glacialEstadoDatos?window.glacialEstadoDatos.chip():'';
    const cuerpo=d.filas.length?d.filas.map(f=>{
      const p=f.proyeccion;
      let detalle;
      if(p.estado==='CALCULANDO')detalle='<span class="pry-det">Calculando… (primeros 30 min de la programación)</span>';
      else if(p.estado!=='OK')detalle='<span class="pry-det"><b>'+esc(p.etiqueta||'—')+'</b>'+(p.motivo?' · '+esc(p.motivo):'')+'</span>';
      else{
        const dif=p.diferencia>=0?'<b class="pry-ok">sobrarían '+fmt(p.diferencia)+'</b>':'<b class="pry-mal">faltarían '+fmt(-p.diferencia)+'</b>';
        const hora=p.cumplido?'programa cumplido':(p.horaEstimadaMs?'se completaría hacia las '+hhmm(p.horaEstimadaMs)+(p.minAdicionales>0.5?' (+'+fmt(p.minAdicionales)+' min tras el fin del turno)':''):'');
        detalle='<span class="pry-det"><b>'+esc(p.etiqueta||'')+'</b> · <b>'+fmt(p.siguenIgual)+' UND</b> ('+p.pct.toFixed(0)+' %) · '+dif+' · ritmo necesario <b>'+(p.ritmoNecesario==null?'—':fmt(p.ritmoNecesario))+'</b> vs ratio <b>'+
          (p.ritmoActual==null?'—':fmt(p.ritmoActual))+'</b> UND/h · '+hora+(p.detenida?' · <b class="pry-mal">línea detenida</b>':'')+'</span>';
      }
      return '<div class="pry-fila pry-'+(p.nivel||'gris')+'"><strong>'+esc(f.nombre||f.linea)+'</strong>'+detalle+'</div>';
    }).join(''):'<div class="pry-vacio">No hay líneas con programación activa en este turno.</div>';
    return '<div class="pry-top"><h3>PROYECCIÓN DEL TURNO · '+esc(d.turno)+'</h3>'+chip+'</div>'+cuerpo+
      '<div class="pry-nota">«Si las paradas siguen igual» según lo registrado en paletas. Las líneas en riesgo van primero.</div>';
  }
  function estilos(){
    if(document.getElementById('pry-css'))return;
    const s=document.createElement('style');s.id='pry-css';
    s.textContent='.pry-card{border:1px solid #dfe4ea;border-left:8px solid #9aa9b8;border-radius:12px;background:#fff;padding:12px 16px;margin-bottom:12px;box-shadow:0 3px 12px rgba(17,57,91,.055)}'+
      '.pry-top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.pry-top h3{margin:0;font-size:14px;letter-spacing:.04em;color:#033350}'+
      '.pry-fila{display:flex;flex-direction:column;gap:2px;margin-top:6px;padding:6px 10px;border-radius:8px;border-left:5px solid #9aa9b8;background:#f7f9fb;font-size:13px}'+
      '.pry-fila.pry-verde{border-left-color:#13814a;background:#effbf4}.pry-fila.pry-ambar{border-left-color:#df8b00;background:#fffbea}.pry-fila.pry-roja{border-left-color:#d93a3a;background:#fff5f5}'+
      '.pry-ok{color:#13814a}.pry-mal{color:#a92f27}.pry-nota,.pry-vacio{font-size:11.5px;color:#5a6b7b;margin-top:6px}';
    document.head.appendChild(s);
  }
  function pintarTarjeta(){
    const el=document.getElementById('pry-turno');
    if(el)el.innerHTML=htmlTarjetaProyeccion();
  }

  if(typeof renderCentroPerfil==='function'){
    const anterior=renderCentroPerfil;
    renderCentroPerfil=function(main){
      const r=anterior.apply(this,arguments);
      try{
        const m=main||document.getElementById('main');
        const a=ambito();
        if(m&&puedeVerProyeccion(a)&&state.currentTab==='centro-perfil'&&!m.querySelector('#pry-turno')){
          const shell=m.querySelector&&m.querySelector('.cp-shell');
          if(shell){
            estilos();
            const html='<section id="pry-turno" class="pry-card" aria-label="Proyección del turno">'+htmlTarjetaProyeccion()+'</section>';
            const pp=m.querySelector('#pp-hoy');
            const titulo=shell.querySelector('.cp-title-row');
            if(pp&&pp.insertAdjacentHTML)pp.insertAdjacentHTML('afterend',html);
            else if(titulo)titulo.insertAdjacentHTML('afterend',html);
            else shell.insertAdjacentHTML('afterbegin',html);
          }
        }
      }catch(e){console.warn('Tarjeta «Proyección del turno»:',e&&e.message||e);}
      return r;
    };
    window.renderCentroPerfil=renderCentroPerfil;
  }

  window.glacialAvisos={avisoSinProgramacion,puede,ambito,listar:calcular,visto:marcarVisto,ir,puedeConfigurar,abrirConfig,
    recalcular,escucharConfig,defectos:DEFECTOS,pendientesFinalizar,pendientesEntrega,avisosSalud};
})();
