/* =============================================================
   REPORTE ELIMINADO MIENTRAS ESTABA ABIERTO (15/12/2026)
   Parte del sistema GLACIAL — registro de producción

   Caso real (B20L 14/12, noche): el Administrador eliminó un reporte desde el Historial mientras un supervisor lo tenía abierto
   en su celular. El celular seguía llenando y cada guardado automático volvía a mandar ese reporte; el servidor lo leía como
   «recuperar un reporte eliminado» y lo rechazaba (permission-denied, glacial_42). La persona solo veía el aviso genérico
   «No se pudo guardar "reportes"… no recargues la página» una y otra vez, sin saber qué hacer con lo que había llenado.

   Ahora:
   1) Apenas llega la eliminación (o un guardado falla por eso), el formulario muestra «⚠ Este reporte fue eliminado», queda en
      solo lectura y deja de intentar guardarse.
   2) «Qué hago» abre una ventana con cuatro salidas:
      · Guardar lo que llené como reporte nuevo (otro id, EN REGISTRO; avisa si ya hay uno de esa línea, fecha y turno).
      · Copiar los datos (texto para WhatsApp).
      · Recuperar el reporte eliminado (solo Administrador o permiso «Eliminar registros», que es lo que el servidor exige).
      · Descartar lo de este equipo.
   No se dice QUIÉN lo eliminó: la constancia (auditoriaRegistros) solo la leen Administrador y Jefatura.
   ============================================================= */
(function(){
  'use strict';
  if(typeof window==='undefined') return;

  let eliminadoId=null;            // id del reporte abierto que se eliminó en la nube
  let avisado=false;               // la ventana ya se abrió sola una vez para este reporte
  const vistos=new Set();          // ids de reportes que este equipo vio en la nube durante la sesión

  const esc=v=>(typeof escaparHtml==='function'?escaparHtml(v):String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
  const lista=()=>{try{return (typeof loadRecords==='function'&&loadRecords())||[];}catch(_){return [];}};
  const enNube=id=>!!id&&lista().some(r=>r&&r.id===id);
  const n=v=>typeof num==='function'?num(v):(Number(v)||0);
  const fechaTxt=f=>String(f||'').split('-').reverse().join('/');

  function activo(){ return !!eliminadoId && typeof draft!=='undefined' && !!draft && draft.id===eliminadoId; }

  /* ¿El reporte abierto se eliminó en la nube? Sí si este equipo ya lo tenía guardado (base) o lo vio en la lista y ahora no está. */
  function fueEliminado(){
    if(typeof draft==='undefined'||!draft||!draft.id) return false;
    if(activo()) return true;
    if(enNube(draft.id)) return false;
    const base=typeof baseReporteDe==='function'?baseReporteDe(draft.id):null;
    return !!base || vistos.has(draft.id);
  }

  /* El error del servidor al mandar de nuevo un reporte eliminado (glacial_42 · proteger_registros). */
  function esErrorDeEliminado(err){
    const t=String((err&&(err.message||err.code))||err||'');
    return /eliminar o recuperar/i.test(t);
  }

  function horarioTxt(r){
    const qs=(r&&r.cuadros||[]).filter(q=>q&&(q.horaInicio||q.horaFin));
    if(!qs.length) return '';
    const ini=qs[0].horaInicio||'', fin=qs[qs.length-1].horaFin||'';
    return ini||fin ? (ini+'–'+fin) : '';
  }
  function tituloReporte(r){
    return [r.linea, fechaTxt(r.fecha), [r.turno, horarioTxt(r)].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
  }

  function marcar({abrir=false}={}){
    if(typeof draft==='undefined'||!draft||!draft.id) return;
    const nuevo=eliminadoId!==draft.id;
    eliminadoId=draft.id;
    if(nuevo) avisado=false;
    try{ if(typeof detenerAutosaveReporte==='function') detenerAutosaveReporte(); }catch(_){ /* sin autosave */ }
    if(nuevo && typeof state!=='undefined' && state.currentTab==='nuevo' && typeof renderFormTab==='function'){
      try{ renderFormTab(); }catch(e){ console.warn('GLACIAL · reporte eliminado: no se pudo redibujar',e); }
    }else{
      pintarAviso();
    }
    if(abrir && !avisado){ avisado=true; abrirVentana(); }
  }

  function desmarcar(){ eliminadoId=null; avisado=false; cerrarVentana(); }

  /* ---------- 1) Aviso arriba del formulario ---------- */
  function avisoHtml(){
    return `<div class="reg-elim-aviso" id="reg-elim-aviso" role="alert">
      <div class="reg-elim-txt"><b>⚠ Este reporte fue eliminado</b>
        <span>${esc(tituloReporte(draft))} se eliminó en la nube desde otro equipo. Lo que escribas aquí <b>ya no se guarda</b>.</span></div>
      <button type="button" class="btn reg-elim-btn" data-no-autosave onclick="glacialReporteEliminado.abrir()">Qué hago</button>
    </div>`;
  }
  function pintarAviso(){
    if(typeof document==='undefined') return;
    const raiz=document.getElementById('tab-content');
    if(!raiz) return;
    raiz.querySelector('#reg-elim-aviso')?.remove();
    if(!activo()||state.currentTab!=='nuevo') return;
    raiz.insertAdjacentHTML('afterbegin',avisoHtml());
    // Solo lectura: todo deshabilitado menos el aviso, la barra y la ventana.
    raiz.querySelectorAll('input,select,textarea,button').forEach(el=>{
      if(el.closest('#reg-elim-aviso,#reg-barra,#reg-elim-modal')) return;
      el.disabled=true;
    });
    const est=document.getElementById('reporte-sync-status');
    if(est){ est.textContent='⛔ No se guarda: reporte eliminado'; est.className='reporte-sync-status error'; }
  }

  /* ---------- 2) Ventana «Qué hago» ---------- */
  function puedeRecuperar(){
    try{ return typeof tienePermiso==='function' && tienePermiso('eliminarRegistros'); }catch(_){ return false; }
  }
  function ventanaHtml(msg){
    const r=draft;
    const estado=r.estadoRegistro==='FINALIZADO'?'Finalizado':r.estadoRegistro==='REABIERTO'?'Reabierto':'En registro';
    return `<div class="reg-elim-fondo" id="reg-elim-modal" role="dialog" aria-modal="true" aria-labelledby="reg-elim-tit">
      <div class="reg-elim-caja">
        <h2 id="reg-elim-tit">Este reporte fue eliminado</h2>
        <p class="reg-elim-sub">${esc(tituloReporte(r))} · ${esc(estado)}</p>
        <p>Alguien lo eliminó en la nube mientras lo tenías abierto. Lo que llenaste en este equipo todavía no está en la nube y el sistema ya no lo intentará guardar solo.</p>
        ${msg?`<p class="reg-elim-msg" role="status">${esc(msg)}</p>`:''}
        <div class="reg-elim-acciones">
          <button type="button" class="btn btn-primary" data-no-autosave data-elim="nuevo" onclick="glacialReporteEliminado.guardarComoNuevo()">➕ Guardar lo que llené como reporte nuevo</button>
          <button type="button" class="btn btn-ghost" data-no-autosave data-elim="copiar" onclick="glacialReporteEliminado.copiar()">📋 Copiar los datos (texto para WhatsApp)</button>
          ${puedeRecuperar()?`<button type="button" class="btn btn-warning" data-no-autosave data-elim="recuperar" onclick="glacialReporteEliminado.recuperar()"><small>Solo Administrador / permiso eliminar</small>↩ Recuperar el reporte eliminado</button>`:''}
          <button type="button" class="btn btn-ghost reg-elim-descartar" data-no-autosave data-elim="descartar" onclick="glacialReporteEliminado.descartar()">Descartar lo de este equipo</button>
          <button type="button" class="btn btn-ghost" data-no-autosave data-elim="cerrar" onclick="glacialReporteEliminado.cerrar()">Cerrar</button>
        </div>
        <p class="reg-elim-nota">«Reporte nuevo» crea otro con lo que tienes en pantalla, en estado «En registro», para revisarlo y finalizarlo. Si ya existe un reporte de esa línea, fecha y turno, te avisa antes.</p>
      </div>
    </div>`;
  }
  function abrirVentana(msg){
    if(!activo()||typeof document==='undefined') return;
    cerrarVentana();
    document.body.insertAdjacentHTML('beforeend',ventanaHtml(msg));
    document.querySelector('#reg-elim-modal [data-elim="nuevo"]')?.focus();
  }
  function cerrarVentana(){ if(typeof document!=='undefined') document.getElementById('reg-elim-modal')?.remove(); }

  /* Texto para WhatsApp con lo que hay en pantalla. */
  function textoDatos(r=draft){
    const L=[];
    L.push('*Reporte de producción (no guardado en la nube)*');
    L.push(tituloReporte(r));
    (r.cuadros||[]).forEach((q,i)=>{
      if(!q) return;
      const tiene=q.marca||q.presentacion||q.horaInicio||n(q.produccion&&q.produccion.efectiva)>0;
      if(!tiene) return;
      L.push('');
      L.push(`*Producción ${n(q.numero)||i+1}*${q.marca?' · '+q.marca:''}${q.presentacion?' '+q.presentacion:''}`);
      if(q.horaInicio||q.horaFin) L.push(`Horario: ${q.horaInicio||'—'} a ${q.horaFin||'—'}`);
      const p=q.produccion||{};
      const prod=[['Programada',p.programada],['Efectiva',p.efectiva],['Sopladas',p.sopladas],['Paletas',p.paletas]].filter(([,v])=>n(v)>0);
      if(prod.length) L.push(prod.map(([k,v])=>k+': '+n(v).toLocaleString('es-PE')).join(' · '));
      const par=(lst,et)=>{
        const xs=(lst||[]).filter(x=>x&&!x.eliminada&&n(x.tiempoMin)>0);
        if(!xs.length) return;
        L.push(et+':');
        xs.forEach(x=>L.push(`- ${[x.horaInicio&&x.horaFin?x.horaInicio+'–'+x.horaFin:'',x.motivo||x.descripcion||x.tipo||'',n(x.tiempoMin)+' min'].filter(Boolean).join(' · ')}`));
      };
      par(q.paradasProgramadas,'Paradas programadas');
      par(q.paradasNoProgramadas,'Paradas no programadas');
    });
    const per=(r.personal||[]).filter(p=>p&&String(p.nombre||'').trim());
    if(per.length){ L.push(''); L.push('*Personal*'); per.forEach(p=>L.push(`- ${p.posicion?p.posicion+': ':''}${p.nombre}`)); }
    if(String(r.observaciones||'').trim()){ L.push(''); L.push('*Observaciones*'); L.push(String(r.observaciones).trim()); }
    return L.join('\n');
  }

  async function copiar(){
    if(!activo()) return false;
    const t=textoDatos();
    let ok=false;
    try{ await navigator.clipboard.writeText(t); ok=true; }catch(_){
      try{
        const ta=document.createElement('textarea'); ta.value=t; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0';
        document.body.appendChild(ta); ta.select(); ok=document.execCommand('copy'); ta.remove();
      }catch(__){ ok=false; }
    }
    window.__glxUltimoTextoReporteEliminado=t;
    abrirVentana(ok?'Datos copiados. Pégalos en WhatsApp.':'No se pudo copiar automáticamente. Mantén presionado el aviso para copiar a mano.');
    if(!ok){ const caja=document.querySelector('#reg-elim-modal .reg-elim-caja'); if(caja) caja.insertAdjacentHTML('beforeend',`<textarea class="reg-elim-texto" readonly rows="8">${esc(t)}</textarea>`); }
    return ok;
  }

  async function guardarComoNuevo(){
    if(!activo()) return false;
    const viejo=draft.id;
    const copia=JSON.parse(JSON.stringify(draft));
    copia.id='r_'+Date.now()+'_'+Math.random().toString(36).slice(2,7);
    copia.estadoRegistro='EN_REGISTRO';
    ['finalizadoPor','finalizadoEn','reabiertoPor','reabiertoEn','restauradoEn','restauradoPor','versionReporte','_avisoEliminado'].forEach(k=>delete copia[k]);
    copia.timestamp=new Date().toISOString();
    copia.auditoria=(Array.isArray(copia.auditoria)?copia.auditoria:[]).concat([{accion:'CREADO_DESDE_ELIMINADO',fecha:Date.now(),usuario:(state.user&&(state.user.nombre||state.user.username))||'',origen:viejo}]);

    // Aviso si ya hay uno de esa línea, fecha y turno.
    const otro=typeof reporteHermanoAbierto==='function'?reporteHermanoAbierto(copia):null;
    const fin=!otro&&typeof reporteFinalizadoDelTurno==='function'?reporteFinalizadoDelTurno(copia):null;
    if(otro && !confirm(`Ya hay un reporte EN REGISTRO de ${copia.linea} · ${fechaTxt(copia.fecha)} · ${copia.turno||''}.\n\nLo que llenaste se juntará con ese reporte (no se crea otro aparte). ¿Continuar?`)) return false;
    if(fin && !confirm(`Ya hay un reporte FINALIZADO de ${copia.linea} · ${fechaTxt(copia.fecha)} · ${copia.turno||''}${fin.finalizadoPor?' (de '+fin.finalizadoPor+')':''}.\n\nSe creará OTRO reporte aparte, en registro. ¿Continuar?`)) return false;

    desmarcar();
    draft=copia;
    try{ if(typeof fijarBaseReporte==='function') fijarBaseReporte(null); }catch(_){ /* sin base */ }
    try{ if(typeof marcarReporteTocadoPorUsuario==='function') marcarReporteTocadoPorUsuario(); }catch(_){ /* idem */ }
    if(typeof renderFormTab==='function') renderFormTab();
    const ok=typeof guardarAvanceReporte==='function'?await guardarAvanceReporte({silencioso:true}):false;
    if(ok===true){ if(typeof mostrarToastReporte==='function') mostrarToastReporte('Guardado como reporte nuevo (en registro).'); }
    else if(typeof mostrarToastReporte==='function') mostrarToastReporte('No se pudo guardar todavía: se reintenta solo cuando vuelvas a escribir.');
    return ok===true;
  }

  async function recuperar(){
    if(!activo()) return false;
    if(!puedeRecuperar()){ abrirVentana('Solo el Administrador o quien tiene el permiso «Eliminar registros» puede recuperar un reporte eliminado.'); return false; }
    if(typeof puedeEscribirRegistro==='function'&&!puedeEscribirRegistro()){ abrirVentana('Estás en modo VISUALIZAR (solo consulta): no se puede recuperar.'); return false; }
    if(!confirm('¿Recuperar este reporte con lo que tienes en pantalla?\n\nVuelve a la lista de reportes con el mismo número y queda una constancia.')) return false;
    const quien=(state.user&&(state.user.nombre||state.user.username))||'';
    const limpio=typeof copiaReporteParaFirestore==='function'?copiaReporteParaFirestore(draft):JSON.parse(JSON.stringify(draft));
    limpio.restauradoEn=Date.now(); limpio.restauradoPor=quien; limpio.actualizadoEn=limpio.restauradoEn; limpio.actualizadoPor=quien;
    limpio.auditoria=(Array.isArray(limpio.auditoria)?limpio.auditoria:[]).concat([{accion:'RESTAURADO',fecha:limpio.restauradoEn,usuario:quien,motivo:'Recuperado desde el formulario abierto'}]);
    const actual=lista().slice();
    if(actual.some(r=>r&&r.id===limpio.id)){ desmarcar(); if(typeof renderFormTab==='function') renderFormTab(); return true; }
    actual.push(limpio);
    const ok=typeof saveRecords==='function'?await saveRecords(actual):false;
    if(ok===false){ abrirVentana('El servidor no recuperó el reporte. Inténtalo de nuevo en un momento o usa «Guardar como reporte nuevo».'); return false; }
    // Constancia (si no se puede dejar, el reporte ya quedó recuperado igual).
    try{
      const u=typeof firebase!=='undefined'&&firebase.auth?firebase.auth().currentUser:null;
      await db.collection('auditoriaRegistros').doc('recup_'+limpio.id+'_'+Date.now()).set({
        accion:'RECUPERAR',registroId:limpio.id,linea:limpio.linea||'',fecha:limpio.fecha||'',turno:limpio.turno||'',estadoRegistro:limpio.estadoRegistro||'',
        motivo:'Recuperado desde el formulario abierto',uid:u?u.uid:'',usuario:quien,
        timestamp:firebase.firestore.FieldValue.serverTimestamp()
      });
    }catch(e){ console.warn('GLACIAL · no se pudo dejar la constancia de recuperación:',e); }
    desmarcar();
    draft=JSON.parse(JSON.stringify(limpio));
    try{ if(typeof fijarBaseReporte==='function') fijarBaseReporte(limpio); }catch(_){ /* sin base */ }
    if(typeof renderFormTab==='function') renderFormTab();
    if(typeof mostrarToastReporte==='function') mostrarToastReporte('Reporte recuperado.');
    return true;
  }

  function descartar(){
    if(!activo()) return false;
    if(!confirm('¿Descartar lo que llenaste en este equipo?\n\nNo se guarda en ningún lado y el formulario vuelve a empezar.')) return false;
    const r=draft;
    if(typeof eliminarBorradorNuevoRegistro==='function'){
      try{ eliminarBorradorNuevoRegistro(r.linea,{fecha:r.fecha,turno:r.turno}); }catch(_){ /* sin borradores */ }
    }
    desmarcar();
    draft=null;
    try{ if(typeof fijarBaseReporte==='function') fijarBaseReporte(null); }catch(_){ /* sin base */ }
    if(typeof renderMain==='function') renderMain(); else if(typeof renderFormTab==='function') renderFormTab();
    return true;
  }

  /* ---------- Enganches (los llama 06-registro.js; aquí no se reasigna ninguna función de otro archivo) ---------- */

  function barraHtml(){
    return `<div class="reg-barra" id="reg-barra" role="region" aria-label="Guardado del reporte">
      <div class="reg-barra-est error">⛔ No se guarda: reporte eliminado<small>toca «Qué hago» para no perder lo que llenaste</small></div>
      <button type="button" class="btn btn-primary" data-no-autosave onclick="glacialReporteEliminado.abrir()">Qué hago</button>
    </div>`;
  }

  // Panel de cierre: sin «Guardar avance», «Finalizar» ni «Reabrir» en un reporte eliminado.
  function cierreHtml(){
    return `<div class="reporte-cierre-panel eliminado">
      <div class="reporte-cierre-info">
        <div class="reporte-cierre-titulo">ESTADO DEL REPORTE · ELIMINADO EN LA NUBE</div>
        <div id="reporte-sync-status" class="reporte-sync-status error">⛔ No se guarda: reporte eliminado</div>
      </div>
      <div class="reporte-cierre-acciones">
        <button type="button" class="btn btn-primary" data-no-autosave onclick="glacialReporteEliminado.abrir()">Qué hago</button>
      </div>
    </div>`;
  }

  // Al guardar: si el reporte abierto ya no existe en la nube, no se manda. true = interceptado.
  function interceptarGuardado(opc){
    if(activo()) return true;
    if(fueEliminado()){ marcar({abrir:!(opc&&opc.silencioso)}); return true; }
    return false;
  }

  // Cada vez que llega la lista de reportes: recordar los ids y ver si el abierto desapareció (o si alguien lo recuperó).
  function alActualizarReportes(){
    const ls=lista();
    const ids=new Set(ls.map(r=>r&&r.id).filter(Boolean));
    const abierto=typeof draft!=='undefined'&&draft&&draft.id?draft.id:null;
    const loTenia=abierto&&vistos.has(abierto);
    ids.forEach(id=>vistos.add(id));
    const enNuevo=typeof state!=='undefined'&&state&&state.currentTab==='nuevo';
    if(abierto && eliminadoId===abierto && ids.has(abierto)){
      desmarcar();
      if(enNuevo&&typeof renderFormTab==='function') renderFormTab();
    }else if(abierto && ls.length && loTenia && !ids.has(abierto) && !activo() && enNuevo){
      marcar({abrir:false});
    }
  }

  /* Lo llama saveRecords (02-estado) cuando el servidor rechaza un guardado. true = ya se avisó aquí (no mostrar el aviso genérico). */
  function manejarErrorGuardado(err){
    if(!esErrorDeEliminado(err)) return false;
    if(typeof draft==='undefined'||!draft||!draft.id||enNube(draft.id)) return false;
    if(typeof state==='undefined'||state.currentTab!=='nuevo') return false;
    marcar({abrir:true});
    return true;
  }

  function estilos(){
    if(typeof document==='undefined'||document.getElementById('reg-elim-css')) return;
    const s=document.createElement('style'); s.id='reg-elim-css';
    s.textContent=`
      .reg-elim-aviso{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 0 12px;padding:12px 14px;
        border:1px solid #f1a9a0;border-left:5px solid #b42318;border-radius:10px;background:#fef3f2;color:#7a1a12}
      .reg-elim-txt{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 220px}
      .reg-elim-txt b:first-child{font-size:15px;color:#b42318}
      .reg-elim-btn{background:#b42318;color:#fff;border:0;min-height:44px;padding:0 18px;font-weight:700}
      .reporte-sync-status.error{color:#b42318}
      .reporte-cierre-panel.eliminado{border-color:#f1a9a0;background:#fef3f2}
      .reg-elim-fondo{position:fixed;inset:0;z-index:2000;background:rgba(16,24,40,.55);display:flex;align-items:flex-end;justify-content:center;padding:16px}
      @media (min-width:700px){.reg-elim-fondo{align-items:center}}
      .reg-elim-caja{background:#fff;color:#101828;border-radius:14px;max-width:460px;width:100%;max-height:90vh;overflow:auto;padding:18px 18px 14px;
        box-shadow:0 20px 40px rgba(16,24,40,.25)}
      .reg-elim-caja h2{margin:0 0 4px;font-size:18px;color:#b42318}
      .reg-elim-sub{margin:0 0 10px;font-weight:700;color:#344054}
      .reg-elim-caja p{margin:0 0 10px;line-height:1.45}
      .reg-elim-msg{background:#ecfdf3;border:1px solid #abefc6;color:#067647;border-radius:8px;padding:8px 10px}
      .reg-elim-acciones{display:flex;flex-direction:column;gap:8px;margin:6px 0 10px}
      .reg-elim-acciones .btn{min-height:48px;width:100%;text-align:left;justify-content:flex-start;font-weight:700}
      .reg-elim-acciones .btn small{display:block;font-size:10px;letter-spacing:.06em;text-transform:uppercase;opacity:.8;font-weight:700}
      .reg-elim-descartar{color:#b42318}
      .reg-elim-nota{font-size:12.5px;color:#475467}
      .reg-elim-texto{width:100%;box-sizing:border-box;font:13px/1.4 ui-monospace,monospace}
    `;
    document.head.appendChild(s);
  }
  if(typeof document!=='undefined'){ if(document.head) estilos(); else document.addEventListener('DOMContentLoaded',estilos); }

  window.glacialReporteEliminado={
    activo, idEliminado:()=>eliminadoId, fueEliminado, interceptarGuardado, alActualizarReportes, pintarAviso, barraHtml, cierreHtml, esErrorDeEliminado, manejarErrorGuardado, marcar, desmarcar,
    abrir:()=>abrirVentana(), cerrar:cerrarVentana, copiar, guardarComoNuevo, recuperar, descartar, textoDatos,
    _vistos:vistos
  };
})();
