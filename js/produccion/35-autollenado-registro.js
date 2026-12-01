/* =============================================================
   GLACIAL · AUTOLLENADO DEL NUEVO REGISTRO (Paletas + paradas)
   -------------------------------------------------------------
   Llave común: fecha + turno + línea + marca + presentación.
   (DÍA e INTERMEDIO comparten reporte; NOCHE usa la fecha de inicio
   del turno, igual que Paletas y la programación.)

   PALETAS  → solo la cantidad total en UND va a produccion.efectiva
              del cuadro con esa marca y presentación.
   PARADAS  → solo MINUTOS (sin horas) + motivo + tipo. Fuente oficial:
                · AGREGAR PARADAS    (Avance/Cierre)
              (PAUSA PROGRAMADA y DETENER LÍNEA del semáforo ya NO se importan: son estado de la línea.)
              Las de Avance/Cierre
              se asignan a la marca que estaba corriendo; si no se puede
              saber, el supervisor elige.

   Campos NUEVOS (nada existente cambia ni se crea ningún documento):
     draft.autollenadoV1              registro creado con esta función
     draft.asignacionParadasAvance    {idParada: indiceCuadro}
     cuadro.autoPaletas {ids,total,paletas}   marca la UND como automática (paletas: las de Paletas)
     cuadro.autoParadasSig            firma de lo importado (para avisar cambios)
     fila.auto/origen/origenId        marcan cada parada automática

   Se marcan (draft.autollenadoV1) los registros nuevos y los que siguen
   EN_REGISTRO; finalizados y reabiertos no se tocan (sin la marca no se
   llena ni se avisa nada).
   Cargar DESPUÉS de 06-registro.js, 16-paletas.js, 23b y 29; antes de 12-init.js.
   ============================================================= */
(function instalarAutollenadoRegistro(){
  'use strict';

  const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};
  const norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim();
  const esc=t=>typeof escaparHtml==='function'?escaparHtml(t):String(t??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  /* Misma normalización que Paletas (16-paletas.js): sin tildes, minúsculas, sin espacios, «7 Litros» = «7L». */
  const clave=v=>typeof normalizarClavePaletas==='function'?normalizarClavePaletas(v):String(v??'');
  const mismaFecha=(a,b)=>typeof claveCombinacionPaletas==='function'?claveCombinacionPaletas('',a)===claveCombinacionPaletas('',b):a===b;
  const grupo=t=>clave(t).includes('noche')?'NOCHE':'DIA_INTERMEDIO';
  const canonAvance=t=>String(t||'').toUpperCase().includes('NOCHE')?'NOCHE':'DÍA';
  const mismaLineaYFecha=p=>clave(p.linea)===clave(draft.linea)&&mismaFecha(p.fecha,draft.fecha)&&grupo(p.turno)===grupo(draft.turno);

  function mismaPresentacion(a,b){
    if(clave(a)===clave(b))return true;
    if(typeof clavePresentacionVisualPaletas==='function'){
      const ca=clavePresentacionVisualPaletas(a),cb=clavePresentacionVisualPaletas(b);
      return !!ca&&ca===cb;
    }
    return false;
  }
  const mismoProducto=(x,q)=>clave(x.marca)===clave(q.marca)&&mismaPresentacion(x.presentacion,q.presentacion);

  /* ---------- lo ya reportado en OTRO reporte del mismo turno (01/12/2026) ----------
     Un turno puede tener dos reportes de la misma línea (se finaliza uno a media jornada y se abre otro). Paletas, programación y
     paradas de Avance son del TURNO: sin esto el segundo reporte volvía a cargar lo ya finalizado (PET2 30/11: Scala_Gas 25,740
     repetido en las producciones 1, 3 y 4). Ahora se descuenta lo reportado en los otros reportes finalizados (o reabiertos). */
  function otrosReportes(){
    if(typeof draft==='undefined'||!draft)return [];
    const lista=typeof loadRecords==='function'?(loadRecords()||[]):[];
    return lista.filter(r=>r&&r.id!==draft.id&&!r.eliminado&&!r.eliminadoEn&&['FINALIZADO','REABIERTO'].includes(r.estadoRegistro)&&mismaLineaYFecha(r));
  }
  /** Lo que los otros reportes del turno ya tienen de este producto: {efectiva, programada, paletas, ids:Set}. */
  function yaReportado(q){
    const r={efectiva:0,programada:0,paletas:0,ids:new Set(),hay:false};
    otrosReportes().forEach(x=>(Array.isArray(x.cuadros)&&x.cuadros.length?x.cuadros:[x]).forEach(c=>{
      if(!c||!c.marca||!mismoProducto(c,q))return;
      r.hay=true;r.efectiva+=num(c.produccion&&c.produccion.efectiva);r.programada+=num(c.produccion&&c.produccion.programada);
      r.paletas+=num(c.autoPaletas?c.autoPaletas.paletas:c.produccion&&c.produccion.paletas);
      (c.autoPaletas&&c.autoPaletas.ids||[]).forEach(id=>r.ids.add(id));
    }));
    return r;
  }
  /** Ids de paradas de Avance que ya están en otro reporte del turno. */
  function paradasEnOtros(){
    const ids=new Set();
    otrosReportes().forEach(x=>{
      Object.keys(x.asignacionParadasAvance||{}).forEach(k=>{const v=x.asignacionParadasAvance[k];if(v!==null&&v!==undefined&&v!==SIN_ASIGNAR)ids.add(k);});
      (Array.isArray(x.cuadros)?x.cuadros:[x]).forEach(c=>[...(c&&c.paradasProgramadas||[]),...(c&&c.paradasNoProgramadas||[])].forEach(f=>{if(f&&f.origen==='AVANCE'&&f.origenId)ids.add(f.origenId);}));
    });
    return ids;
  }

  const activo=()=>typeof draft!=='undefined'&&draft&&draft.autollenadoV1===true&&
    !(typeof reporteEstaBloqueado==='function'&&reporteEstaBloqueado());

  /* ---------- fuentes ---------- */
  /* Cantidad programada (UND) de la combinación, con el plan compartido DÍA/INTERMEDIO. */
  function programadoDe(q){
    if(typeof resumenProgramacionCombinacionTurnos!=='function')return 0;
    const items=itemsLinea().filter(p=>mismoProducto(p,q));
    if(items.length&&items.every(p=>p.estadoOperacion?.estado==='CANCELADA'))return 0;
    const turnos=grupo(draft.turno)==='NOCHE'?['NOCHE']:['DÍA','INTERMEDIO'];
    try{
      const r=resumenProgramacionCombinacionTurnos(draft.linea,draft.fecha,turnos,q.marca,q.presentacion);
      const ya=yaReportado(q);
      return Math.max(0,Math.round(num(r&&r.cantidadProgramada)-ya.programada));
    }catch(_){return 0;}
  }

  function paletasDe(q){
    const T=paletasDelTurno(q),ya=yaReportado(q);
    if(!ya.hay)return T;
    const total=Math.max(0,Math.round(T.total-ya.efectiva));
    if(!(total>0))return {ids:[],total:0,paletas:0};
    const ids=T.ids.filter(id=>!ya.ids.has(id));
    return {ids:ids.length?ids:T.ids,total,paletas:Math.max(0,Math.round((T.paletas-ya.paletas)*100)/100)};
  }
  function paletasDelTurno(q){
    const lista=typeof loadPaletas==='function'?(loadPaletas()||[]):[];
    const ids=[];let suma=0;
    lista.forEach(p=>{
      if(!p||!mismaLineaYFecha(p)||!mismoProducto(p,q))return;
      ids.push(p.id);suma+=num(p.totalUnidades);
    });
    if(!ids.length)return {ids,total:0,paletas:0};
    /*
       Las paletas se registran como cantidades ACUMULADAS (ej. "Completa 4 → 1,296 und",
       luego "Completa 5 → 1,620 und"): NO se pueden sumar. El total del turno lo calcula
       el propio módulo de Paletas (el mismo que usa Producción Actual).
    */
    if(typeof resumenProgramacionCombinacionTurnos==='function'){
      const turnos=grupo(draft.turno)==='NOCHE'?['NOCHE']:['DÍA','INTERMEDIO'];
      try{
        const r=resumenProgramacionCombinacionTurnos(draft.linea,draft.fecha,turnos,q.marca,q.presentacion);
        // paletas: las registradas en Paletas (completas + saldo en equivalente), para el campo «Paletas» del cuadro.
        return {ids,total:Math.round(num(r&&r.unidadesProducidas)),paletas:Math.round(num(r&&r.paletasEquivalentes)*100)/100};
      }catch(_){/* se usa el respaldo */}
    }
    return {ids,total:Math.round(suma),paletas:0};
  }

  function itemsLinea(){
    const lista=typeof loadProgramaciones==='function'?(loadProgramaciones()||[]):[];
    return lista.filter(p=>p&&mismaLineaYFecha(p));
  }

  const causaDe=motivo=>{
    const causas=typeof CAUSAS_PARADA_NO_PROGRAMADA!=='undefined'?CAUSAS_PARADA_NO_PROGRAMADA:[];
    return causas.find(c=>norm(c)===norm(motivo))||'Otro';
  };

  /* DETENER LÍNEA / PAUSA PROGRAMADA del semáforo son ESTADO de la línea, no paradas oficiales: ya no se copian al registro.
     Las paradas oficiales son las de Avance/Cierre (y las manuales del registro). */
  function paradasBoton(q){
    return [];
  }

  function paradasAvance(){
    const lista=typeof paradasOperativasActuales==='function'?(paradasOperativasActuales()||[]):[];
    const turno=canonAvance(draft.turno),otros=paradasEnOtros();
    return lista.filter(p=>p&&!p.eliminada&&p.linea===draft.linea&&p.fecha===draft.fecha&&canonAvance(p.turno)===turno&&num(p.minutos)>0&&!otros.has(p.id));
  }

  function cuadrosConProducto(){
    return (normalizarCuadros(draft)||[]).map((q,i)=>({q,i})).filter(({q})=>q.marca&&q.presentacion);
  }

  /* Cuadro (índice) al que corresponde una parada de Avance/Cierre, o null. */
  const SIN_ASIGNAR=-1;      // «Quitar de esta marca» (29b-correccion-paradas.js): la parada queda pendiente y NO se reasigna sola
  function cuadroDeAvance(p){
    const asign=draft.asignacionParadasAvance||{};
    if(asign[p.id]===SIN_ASIGNAR)return null;
    if(asign[p.id]!==undefined&&asign[p.id]!==null)return Number(asign[p.id]);
    const cand=cuadrosConProducto();
    // Una sola parada (27/11/2026): la marca elegida en «Agregar paradas» (o la de su tramo) manda: va al cuadro de esa marca y presentación.
    if(p.marca&&p.presentacion){const c=cand.find(({q})=>norm(q.marca)===norm(p.marca)&&norm(q.presentacion)===norm(p.presentacion));if(c)return c.i;}
    if(cand.length===1)return cand[0].i;
    // Con hora "Desde": la marca que estaba corriendo a esa hora.
    if(p.horaInicio&&typeof calcularTiemposLinea==='function'){
      const [h,m]=String(p.horaInicio).split(':').map(Number);
      const d=new Date(draft.fecha+'T00:00:00');d.setHours(h,m,0,0);
      if(canonAvance(draft.turno)==='NOCHE'&&h<12)d.setDate(d.getDate()+1);
      const t=d.getTime();
      const corriendo=itemsLinea()
        .filter(x=>num(x.estadoOperacion?.inicio)&&num(x.estadoOperacion.inicio)<=t)
        .sort((a,b)=>num(b.estadoOperacion.inicio)-num(a.estadoOperacion.inicio))[0];
      if(corriendo){
        const c=cand.find(({q})=>mismoProducto(corriendo,q));
        if(c)return c.i;
      }
    }
    return null;
  }

  const filaAvance=p=>{
    const prog=p.tipo==='PROGRAMADA';
    return {
      id:'auto:'+p.id,descripcion:p.descripcion||'',tiempoMin:Math.round(num(p.minutos)),
      causa:prog?undefined:(p.causa||'Otro'),auto:true,origen:'AVANCE',origenId:p.id,
      tipo:prog?'PROGRAMADA':'NO_PROGRAMADA'
    };
  };

  /* Paradas de Avance/Cierre que todavía no tienen cuadro. */
  function paradasSinAsignar(){
    if(!activo())return [];
    return paradasAvance().filter(p=>cuadroDeAvance(p)===null);
  }

  /* ---------- llenado ---------- */
  const firma=filas=>filas.map(f=>`${f.origenId}|${f.tiempoMin}|${f.descripcion}|${f.tipo}`).sort().join(';');
  const vacia=r=>!String(r.descripcion||'').trim()&&!num(r.tiempoMin);

  function paradasDeseadas(i,q){
    const filas=[...paradasBoton(q)];
    paradasAvance().forEach(p=>{if(cuadroDeAvance(p)===i)filas.push(filaAvance(p));});
    return filas;
  }

  /* Llena el cuadro i. Devuelve true si algo cambió. forzar = también cuadros finalizados. */
  function llenarCuadro(i,forzar,campo){
    const q=normalizarCuadros(draft)[i];
    if(!q)return false;
    if(!q.marca||!q.presentacion)return q.estadoCuadro==='FINALIZADO'?false:limpiarAutomatico(i);
    if(q.estadoCuadro==='FINALIZADO'&&!forzar)return false;
    let cambio=false;

    // 1) Paletas → solo la cantidad en UND
    // Todo lo que consulta normalizarCuadros() se calcula ANTES de escribir: cada llamada
    // crea objetos nuevos y dejaría huérfano el cuadro que se está modificando.
    // El mismo producto (marca + presentación) en dos o más cuadros: Paletas y la programación son totales del PRODUCTO en el turno,
    // así que se cargan solo en el primer cuadro de ese producto; los siguientes no los repiten (antes se sumaban dos veces).
    const primero=cuadrosConProducto().find(({q:x})=>mismoProducto(x,q));
    const repetido=!!primero&&primero.i!==i;
    const P=repetido?{ids:[],total:0,paletas:0}:paletasDe(q);
    const Pr=repetido?0:programadoDe(q);
    const deseadas=paradasDeseadas(i,q);
    const w=normalizarCuadros(draft)[i];
    if(!w)return false;
    const dupDe=repetido?primero.i+1:undefined;
    if(w.autoDuplicadoDe!==dupDe){if(dupDe)w.autoDuplicadoDe=dupDe;else delete w.autoDuplicadoDe;cambio=true;}
    const forzarEf=forzar&&(!campo||campo==='paletas');
    const forzarPr=forzar&&(!campo||campo==='programada');
    {
    // 0) Programación → Programada (UND / cajas / bidones según la línea)
    if(Pr>0){
      const manualPr=num(w.produccion.programada)>0&&!w.autoProgramada;
      if(manualPr&&!forzarPr){
        if(w.autoProgramadaDisponible!==Pr){w.autoProgramadaDisponible=Pr;cambio=true;}
      }else{
        if(num(w.produccion.programada)!==Pr){w.produccion.programada=Pr;cambio=true;}
        if(!w.autoProgramada||w.autoProgramada.total!==Pr){w.autoProgramada={total:Pr};cambio=true;}
        if(w.autoProgramadaDisponible!==undefined){delete w.autoProgramadaDisponible;cambio=true;}
      }
    }else{
      if(w.autoProgramada){w.produccion.programada=0;delete w.autoProgramada;cambio=true;}
      if(w.autoProgramadaDisponible!==undefined){delete w.autoProgramadaDisponible;cambio=true;}
    }

    if(P.ids.length){
      const manual=num(w.produccion.efectiva)>0&&!w.autoPaletas;
      if(manual&&!forzarEf){
        if(w.autoPaletasDisponible!==P.total){w.autoPaletasDisponible=P.total;cambio=true;}
      }else{
        if(num(w.produccion.efectiva)!==P.total){w.produccion.efectiva=P.total;cambio=true;}
        if(!w.autoPaletas||w.autoPaletas.total!==P.total||w.autoPaletas.ids.length!==P.ids.length||w.autoPaletas.paletas!==P.paletas){
          w.autoPaletas={ids:P.ids,total:P.total,paletas:P.paletas};cambio=true;
        }
        if(w.autoPaletasDisponible!==undefined){delete w.autoPaletasDisponible;cambio=true;}
      }
    }else{
      if(w.autoPaletas){w.produccion.efectiva=0;delete w.autoPaletas;cambio=true;}
      if(w.autoPaletasDisponible!==undefined){delete w.autoPaletasDisponible;cambio=true;}
    }

    // 2) Paradas → solo minutos
    const sig=firma(deseadas);
    const actual=[...(w.paradasProgramadas||[]),...(w.paradasNoProgramadas||[])].filter(r=>r&&r.auto);
    if(firma(actual.map(r=>({origenId:r.origenId,tiempoMin:r.tiempoMin,descripcion:r.descripcion,tipo:r.tipo})))!==sig||
       (w.autoParadasSig||'')!==sig){
      const manualesP=(w.paradasProgramadas||[]).filter(r=>r&&!r.auto&&!vacia(r));
      const manualesN=(w.paradasNoProgramadas||[]).filter(r=>r&&!r.auto&&!vacia(r));
      const bloqueVacio=esNP=>({id:generarIdParadaProduccion(),descripcion:'',tiempoMin:0,...(esNP?{causa:''}:{})});
      w.paradasProgramadas=[...deseadas.filter(f=>f.tipo==='PROGRAMADA'),...manualesP];
      w.paradasNoProgramadas=[...deseadas.filter(f=>f.tipo==='NO_PROGRAMADA'),...manualesN];
      if(!w.paradasProgramadas.length)w.paradasProgramadas.push(bloqueVacio(false));
      if(!w.paradasNoProgramadas.length)w.paradasNoProgramadas.push(bloqueVacio(true));
      w.autoParadasSig=sig;
      cambio=true;
    }
    }
    return cambio;
  }

  /* Cuadro al que se le quitó la marca (01/12/2026): lo que puso el llenado automático (UND de Paletas, programada, paradas de Avance,
     horas y la presentación puesta sola) se quita; lo escrito a mano queda. Antes quedaba con 25,740 UND y pedía «marca» para finalizar. */
  function limpiarAutomatico(i,obj){
    const w=obj||normalizarCuadros(draft)[i];if(!w)return false;   // obj: el cuadro ya en mano (no se vuelve a normalizar)
    let cambio=false;w.produccion=w.produccion||{};
    if(w.autoPaletas){if(num(w.produccion.paletas)===num(w.autoPaletas.paletas))w.produccion.paletas=0;w.produccion.efectiva=0;delete w.autoPaletas;cambio=true;}
    if(w.autoPaletasDisponible!==undefined){delete w.autoPaletasDisponible;cambio=true;}
    if(w.autoProgramada){w.produccion.programada=0;delete w.autoProgramada;cambio=true;}
    if(w.autoProgramadaDisponible!==undefined){delete w.autoProgramadaDisponible;cambio=true;}
    const autoP=[...(w.paradasProgramadas||[]),...(w.paradasNoProgramadas||[])].some(r=>r&&r.auto);
    if(autoP||w.autoParadasSig!==undefined){
      const bloqueVacio=esNP=>({id:generarIdParadaProduccion(),descripcion:'',tiempoMin:0,...(esNP?{causa:''}:{})});
      w.paradasProgramadas=(w.paradasProgramadas||[]).filter(r=>r&&!r.auto);w.paradasNoProgramadas=(w.paradasNoProgramadas||[]).filter(r=>r&&!r.auto);
      if(!w.paradasProgramadas.length)w.paradasProgramadas.push(bloqueVacio(false));
      if(!w.paradasNoProgramadas.length)w.paradasNoProgramadas.push(bloqueVacio(true));
      delete w.autoParadasSig;cambio=true;
    }
    if(w.autoHoras){if(w.horaInicio&&w.horaInicio===w.autoHoras.inicio)w.horaInicio='';if(w.horaFin&&w.horaFin===w.autoHoras.fin)w.horaFin='';delete w.autoHoras;cambio=true;}
    if(w.autoMarca&&!w.marca){if(w.presentacion){w.presentacion='';w.ratioNominal=0;}delete w.autoMarca;cambio=true;}
    return cambio;
  }

  /* Llena todos los cuadros abiertos. */
  function autollenarRegistro(opts){
    const o=opts||{};
    if(!activo()&&!o.forzar)return false;
    let cambio=false;
    normalizarCuadros(draft).forEach((_,i)=>{
      if(o.solo!==undefined&&o.solo!==i)return;
      if(llenarCuadro(i,!!o.forzar,o.campo)){cambio=true;if(typeof actualizarCuadro==='function')actualizarCuadro(i);}
    });
    if(cambio&&typeof syncLegacyFromCuadro1==='function')syncLegacyFromCuadro1();
    return cambio;
  }
  window.autollenarRegistro=autollenarRegistro;
  window.__autollenadoInternos={yaReportado,otrosReportes,paradasEnOtros,limpiarAutomatico,programadoDe,paradasBoton,paradasAvance,itemsLinea,paradasDeseadas,paletasDe,cuadroDeAvance,cuadrosConProducto,SIN_ASIGNAR};

  /* ---------- enlaces "Editar en origen" ---------- */
  function editarEnOrigen(origen,i){
    if(origen==='paletas'){
      state.currentLine=draft.linea;state.currentTab='paletas';state.viewingRecordId=null;
      if(typeof renderSidebar==='function')renderSidebar();
      renderMain();
    }else if(origen==='AVANCE'){
      if(typeof avAbrirParadas==='function')avAbrirParadas(draft.linea,draft.fecha,draft.turno);
    }else if(typeof goProduccionActual==='function'){
      goProduccionActual();
    }
  }
  window.registroEditarEnOrigen=editarEnOrigen;

  window.registroUsarPaletas=function(i){
    const q=normalizarCuadros(draft)[i];
    if(!q)return;
    if(!confirm('¿Reemplazar la producción escrita a mano por la de Paletas ('+num(q.autoPaletasDisponible).toLocaleString('es-PE')+' UND)?'))return;
    autollenarRegistro({forzar:true,solo:i,campo:'paletas'});
    renderFormTab();
    if(typeof programarGuardadoAutomaticoReporte==='function')programarGuardadoAutomaticoReporte();
  };

  window.registroUsarProgramada=function(i){
    const q=normalizarCuadros(draft)[i];
    if(!q)return;
    if(!confirm('¿Reemplazar la cantidad programada escrita a mano por la de la programación ('+num(q.autoProgramadaDisponible).toLocaleString('es-PE')+')?'))return;
    autollenarRegistro({forzar:true,solo:i,campo:'programada'});
    renderFormTab();
    if(typeof programarGuardadoAutomaticoReporte==='function')programarGuardadoAutomaticoReporte();
  };

  window.registroAsignarParada=function(id,i){
    if(!draft)return;
    draft.asignacionParadasAvance=draft.asignacionParadasAvance||{};
    draft.asignacionParadasAvance[id]=i===''?null:Number(i);
    autollenarRegistro();
    renderFormTab();
    if(typeof programarGuardadoAutomaticoReporte==='function')programarGuardadoAutomaticoReporte();
  };

  /* Registro cerrado/guardado: lo agregado después no lo modifica; se avisa. */
  window.registroActualizarCuadro=async function(i){
    if(typeof reporteEstaBloqueado==='function'&&reporteEstaBloqueado()){
      alert('El reporte está finalizado. Reábrelo para actualizar sus datos.');return;
    }
    if(!confirm('Hay paletas o paradas nuevas. ¿Actualizar el registro con esos datos?'))return;
    autollenarRegistro({forzar:true,solo:i});
    if(typeof guardarAvanceReporte==='function')await guardarAvanceReporte({silencioso:true});
    renderFormTab();
  };

  /* ---------- filas automáticas en la tabla de paradas ---------- */
  window.registroFilaAuto=function(r,i,key,cuadroIndex,esProgramada){
    if(!r||!r.auto)return '';
    const origenTxt=r.origen==='PAUSA'?'Pausa programada':r.origen==='DETENER'?'Detener línea':'Avance/Cierre';
    return `<tr class="fila-auto">
      <td style="padding:5px;"><strong>${esc(r.descripcion)}</strong>
        <div><small>${origenTxt}</small></div></td>
      ${esProgramada?'':`<td style="padding:5px;">${esc(r.causa||'Otro')}</td>`}
      <td style="padding:5px;text-align:center;"><input type="number" value="${num(r.tiempoMin)}" readonly
        style="width:100%;box-sizing:border-box;text-align:center;font-weight:600;background:#f1f3f5;cursor:not-allowed;"></td>
      <td>${r.origen==='AVANCE'&&r.origenId&&window.glacialCorreccionParadas&&window.glacialCorreccionParadas.puede()?
        `<button type="button" class="btn btn-ghost btn-sm" data-no-autosave title="Quitar de esta marca o reasignar" onclick="glacialCorreccionParadas.abrirRegistro(${Number(cuadroIndex)},'${esc(r.origenId)}')">Corregir asignación</button>`:''}</td></tr>`;
  };

  /* Notas bajo la tabla: etiqueta Manual y aviso de posible duplicado. */
  window.registroNotaParadas=function(rows){
    const lista=Array.isArray(rows)?rows:[];
    const autos=lista.filter(r=>r&&r.auto);
    const manuales=lista.filter(r=>r&&!r.auto&&!vacia(r));
    if(!autos.length&&!manuales.length)return '';
    const dup=manuales.filter(m=>autos.some(a=>norm(a.descripcion)===norm(m.descripcion)));
    return `<div class="nota-auto">
      ${manuales.length?`<span class="tag-manual">Manual</span> ${manuales.length} fila${manuales.length>1?'s':''} escrita${manuales.length>1?'s':''} a mano `:''}
      ${dup.length?`<span class="aviso-dup">⚠ Posible duplicado de una parada ya registrada: ${dup.map(d=>esc(d.descripcion)).join(', ')}</span>`:''}
    </div>`;
  };

  /* ---------- avisos e inyección en pantalla ---------- */
  function estilos(){
    if(document.getElementById('autollenado-css'))return;
    const s=document.createElement('style');s.id='autollenado-css';
    s.textContent=`
      .tag-auto{display:inline-block;padding:1px 7px;border-radius:999px;background:#e3f1fb;color:#0877A6;font-size:11px;font-weight:800;}
      .tag-manual{display:inline-block;padding:1px 7px;border-radius:999px;background:#eceff2;color:#5a7083;font-size:11px;font-weight:800;}
      .link-origen{margin-left:6px;font-size:11px;color:#0877A6;text-decoration:underline;}
      .fila-auto td{background:#f6fbff;}
      .nota-auto{margin:6px 5px 0;font-size:11px;color:#5C6E7B;}
      .aviso-dup{color:#a86f00;font-weight:700;}
      .auto-aviso{margin:0 0 12px;padding:10px 12px;border:1px solid #efc98a;border-left:4px solid #e0a100;border-radius:8px;background:#fff8e6;color:#6b4a00;font-size:13px;}
      .auto-aviso select{margin-left:8px;}
    `;
    document.head.appendChild(s);
  }

  function inyectarAvisos(){
    const main=document.getElementById('main');
    if(!main||typeof draft==='undefined'||!draft||draft.autollenadoV1!==true)return;
    main.querySelectorAll('.auto-aviso').forEach(e=>e.remove());

    // Paradas de Avance/Cierre que necesitan que el supervisor elija la producción.
    const pend=paradasSinAsignar();
    const primera=main.querySelector('.production-card');
    if(pend.length&&primera){
      const cand=cuadrosConProducto();
      const div=document.createElement('div');div.className='auto-aviso';
      div.innerHTML=`<strong>Paradas de Avance/Cierre por asignar:</strong> elige a qué producción pertenece cada una.`+
        pend.map(p=>`<div style="margin-top:6px;">${esc(p.descripcion)} · ${Math.round(num(p.minutos))} min
          <select onchange="registroAsignarParada('${esc(p.id)}',this.value)">
            <option value="">Elegir producción…</option>
            ${cand.map(({q,i})=>`<option value="${i}">Producción ${i+1} · ${esc(q.marca)}</option>`).join('')}
          </select></div>`).join('');
      primera.parentNode.insertBefore(div,primera);
    }

    // Registro cerrado/finalizado: aviso si hay datos nuevos en origen.
    main.querySelectorAll('.production-card[data-cuadro-index]').forEach(card=>{
      const i=Number(card.dataset.cuadroIndex);
      const q=normalizarCuadros(draft)[i];
      if(!q||!q.marca||!q.presentacion)return;
      const congelado=q.estadoCuadro==='FINALIZADO'||(typeof reporteEstaBloqueado==='function'&&reporteEstaBloqueado());
      if(!congelado)return;
      const P=paletasDe(q);
      const Pr=programadoDe(q);
      const nuevasPaletas=(P.ids.length&&(!q.autoPaletas||q.autoPaletas.total!==P.total))||
        (Pr>0&&q.autoProgramada&&q.autoProgramada.total!==Pr);
      const nuevasParadas=firma(paradasDeseadas(i,q))!==(q.autoParadasSig||'');
      if(!nuevasPaletas&&!nuevasParadas)return;
      const div=document.createElement('div');div.className='auto-aviso';
      div.innerHTML=`Hay paletas, programación o paradas nuevas para esta producción. <button type="button" class="btn btn-sm btn-primary" style="margin-left:8px;" onclick="registroActualizarCuadro(${i})">Actualizar registro</button>`;
      card.insertBefore(div,card.firstChild);
    });
  }

  /* ---------- enganches ---------- */
  /* Devuelve true si el llenado cambió algo. */
  function preparar(){
    if(typeof draft==='undefined'||!draft||state.currentTab!=='nuevo')return false;
    // Se marcan los registros nuevos y los que siguen EN REGISTRO. Antes solo se marcaban los que aún no tenían id:
    // si el autoguardado le daba id antes de un nuevo render (el borrador se crea dentro del render original, después
    // de esta función), el registro quedaba sin marca y Programada/Efectiva/Paletas no se llenaban nunca.
    // Finalizados y reabiertos (corrección de un histórico) no se marcan. Lo escrito a mano no se pisa (solo se ofrece «Usar»).
    const abierto=!draft.id||!draft.estadoRegistro||draft.estadoRegistro==='EN_REGISTRO';
    if(draft.autollenadoV1===undefined&&abierto)draft.autollenadoV1=true;
    // Punto 4: el cuadro 1 de un reporte abierto toma el producto de la programación en vez de la 1.ª marca del catálogo.
    let cambioCuadro1=false;
    if(abierto&&activo()&&typeof cuadro1DesdeProgramacion==='function'){
      try{cambioCuadro1=cuadro1DesdeProgramacion();}catch(e){console.warn('Autollenado (cuadro 1):',e);}
    }
    const cambio=autollenarRegistro()||cambioCuadro1;
    if(cambio&&typeof programarGuardadoAutomaticoReporte==='function'){
      programarGuardadoAutomaticoReporte();
    }
    return cambio;
  }

  if(typeof renderFormTab==='function'){
    const original=renderFormTab;
    renderFormTab=function(){
      try{preparar();}catch(e){console.warn('Autollenado:',e);}
      let r=original.apply(this,arguments);
      // El render original crea el borrador (o entra al reporte compartido): se llena ese y, si cambió, se pinta una vez más.
      let cambio=false;
      try{cambio=preparar();}catch(e){console.warn('Autollenado:',e);}
      if(cambio)r=original.apply(this,arguments);
      try{estilos();inyectarAvisos();}catch(e){console.warn('Autollenado (avisos):',e);}
      return r;
    };
    window.renderFormTab=renderFormTab;
  }

  /* Tiempo real: si cambian paletas, programación (botones) o paradas de Avance. */
  let esperando=null;
  function refrescar(){
    if(typeof state==='undefined'||!state.user||state.currentTab!=='nuevo'||!activo())return;
    const main=document.getElementById('main');
    const a=document.activeElement;
    const escribiendo=main&&a&&main.contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
    let cambioCuadro1=false;
    if(!escribiendo&&typeof cuadro1DesdeProgramacion==='function'){
      try{cambioCuadro1=cuadro1DesdeProgramacion();}catch(_){cambioCuadro1=false;}
    }
    if(!autollenarRegistro()&&!cambioCuadro1){
      // Aunque no cambie el llenado, los avisos pueden cambiar.
      if(!escribiendo)inyectarAvisos();
      return;
    }
    if(typeof programarGuardadoAutomaticoReporte==='function')programarGuardadoAutomaticoReporte();
    if(escribiendo){
      // No se interrumpe lo que escribe el supervisor: se reintenta en unos segundos.
      clearTimeout(esperando);esperando=setTimeout(refrescar,3000);
      return;
    }
    renderFormTab();
  }
  window.registroAutoRefrescar=refrescar;

  ['onPaletasUpdated','onProgramacionesUpdated'].forEach(nombre=>{
    const anterior=globalThis[nombre];
    if(typeof anterior!=='function')return;
    globalThis[nombre]=function(){
      const r=anterior.apply(this,arguments);
      try{refrescar();}catch(e){console.warn('Autollenado:',e);}
      return r;
    };
  });

  // Minutos de pausas/detenciones abiertas siguen corriendo.
  setInterval(()=>{try{refrescar();}catch(_){/* siguiente ciclo */}},60000);
})();
