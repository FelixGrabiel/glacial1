/* =============================================================
   GLACIAL · REPORTES › «REPORTE SEMANAL» (pantalla propia · 06/12/2026)
   -------------------------------------------------------------
   Menú lateral › Reportes › Reporte semanal (junto a Resumen general e Impacto económico).
   Mismo permiso que Resumen general ('resumen'): jefatura y Administrador.
     · Semana de DOMINGO a SÁBADO; abre en la semana de la fecha operativa de hoy.
     · ‹ Semana anterior · Semana siguiente ›, la imagen completa, «Imagen WhatsApp» y «Descargar imagen».
     · Vista (09/12/2026): Toda la semana · Día vs Noche (por línea y presentación) · Solo Día · Solo Noche.
     · Imagen WhatsApp: en el celular abre el menú de compartir (en partes si es larga);
       en el computador descarga la imagen y abre WhatsApp con el resumen en texto.
   Los números salen de 62d-reporte-semanal.js (los mismos reportes que cuenta el Reporte diario).
   Envuelve renderMain, renderSidebar y ajustarVistaSegunPermisos (como 49e Descansos).
   ============================================================= */
(function instalarReporteSemanalPantalla(W){
  'use strict';
  if(typeof document==='undefined')return;
  const TAB='reporte-semanal';
  const RS=()=>W.glacialReporteSemanal;
  const S={fecha:'',msg:null,vista:'semana'};
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const puedeVer=()=>{try{return typeof state!=='undefined'&&!!state.user&&typeof tienePermiso==='function'&&tienePermiso('ver_reporte_semanal');}catch(_){return false;}};   // permiso propio (09/12/2026); por defecto, quien tiene «Resumen / Reportes»
  const hoy=()=>{try{if(W.GlacialFecha&&W.GlacialFecha.fechaOperativa)return W.GlacialFecha.fechaOperativa();}catch(_){}const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
  const registros=()=>{try{return (typeof loadRecordsOficiales==='function'?loadRecordsOficiales():(typeof loadRecords==='function'?loadRecords():[]))||[];}catch(_){return [];}};
  const modelo=()=>RS().modelo({fecha:S.fecha||hoy(),records:registros(),vista:S.vista});

  const estilos=()=>{if(document.getElementById('rsp-estilos'))return;const st=document.createElement('style');st.id='rsp-estilos';st.textContent=`
.rsp{display:grid;gap:14px;max-width:880px;min-width:0}.rsp h2{margin:0;font-size:22px;color:#0b2e4a}.rsp-sub{margin:2px 0 0;color:#587087}
.rsp-card{background:#fff;border:1px solid #dce5eb;border-radius:14px;padding:16px;display:grid;gap:12px;min-width:0}
.rsp-nav{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}.rsp-nav b{font-size:15px;color:#0b2e4a}
.rsp-btn{border:1px solid #1d6fb8;color:#1d6fb8;background:#fff;border-radius:10px;padding:9px 14px;font-weight:600;min-height:44px;cursor:pointer;font:inherit;font-weight:600}
.rsp-btn.rsp-p{background:#1d6fb8;color:#fff}.rsp-btn:hover{filter:brightness(.96)}
.rsp-vistas{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.rsp-vistas>span{font-weight:700;color:#0b2e4a;margin-right:4px}
.rsp-v{border:1px solid #cfd9e3;background:#fff;color:#0b2e4a;border-radius:999px;padding:7px 14px;min-height:38px;cursor:pointer;font:inherit;font-weight:600}.rsp-v[aria-pressed="true"]{background:#0b2e4a;border-color:#0b2e4a;color:#fff}
.rsp-img{width:100%;height:auto;border:1px solid #dce5eb;border-radius:10px;display:block}
.rsp-pie{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.rsp-nota{background:#fff8e1;border:1px solid #f0d27a;border-radius:10px;padding:8px 12px;font-size:13px;color:#5b4a12}
.rsp-vacio{border:1px solid #bcd8f5;background:#eef6ff;color:#0b4f8a;border-radius:12px;padding:12px}
.rsp-msg{border-radius:10px;padding:8px 12px;font-size:13.5px}.rsp-ok{background:#e8f6ee;border:1px solid #9fd5b4;color:#145c32}.rsp-error{background:#fdecec;border:1px solid #f1a9a9;color:#8a1c1c}`;document.head.appendChild(st);};

  function html(){
    let m;
    try{m=modelo();}catch(e){return `<div class="rsp" id="rsp"><div class="rsp-msg rsp-error">No se pudo armar el reporte: ${esc((e&&e.message)||e)}</div></div>`;}
    const msg=S.msg?`<div class="rsp-msg rsp-${S.msg.tipo==='error'?'error':'ok'}" role="status">${esc(S.msg.texto)}</div>`:'';
    const nav=`<div class="rsp-nav"><button type="button" class="rsp-btn" onclick="rsSemana(-1)">‹ Semana anterior</button><b>${esc(m.subtitulo)}</b><button type="button" class="rsp-btn" onclick="rsSemana(1)">Semana siguiente ›</button></div>`;
    const vistas=`<div class="rsp-vistas" role="group" aria-label="Vista del reporte"><span>Vista:</span>${Object.keys(RS().VISTAS).map(k=>`<button type="button" class="rsp-v" data-rs-vista="${esc(k)}" aria-pressed="${k===S.vista}" onclick="rsVista('${esc(k)}')">${esc(RS().VISTAS[k].nombre)}</button>`).join('')}</div>`;
    const cab=`<div><h2>Reporte semanal de líneas</h2><p class="rsp-sub">Agua · domingo a sábado · imagen para enviar a jefatura por WhatsApp. Cuenta los mismos reportes que el Reporte diario.</p></div>`;
    const cargando=typeof W._recordsReady!=='undefined'&&!W._recordsReady;
    if(!m.hayDatos)return `<div class="rsp" id="rsp">${cab}<div class="rsp-card">${msg}${nav}${vistas}<div class="rsp-vacio">${cargando?'Cargando reportes…':'No hay producción registrada en esta semana.'}</div></div></div>`;
    let src='';try{src=RS().dibujar(m).toDataURL('image/png');}catch(e){return `<div class="rsp" id="rsp">${cab}<div class="rsp-card">${msg}${nav}${vistas}<div class="rsp-msg rsp-error">No se pudo dibujar la imagen.</div></div></div>`;}
    const n=m.avisos.length;
    const nota=(n||m.avisoAbiertos)?`<div class="rsp-nota">⚠ La imagen lleva ${n?n+' aviso'+(n===1?'':'s')+' para revisar con el supervisor':''}${n&&m.avisoAbiertos?' y ':''}${m.avisoAbiertos?'los turnos sin «Finalizar reporte»':''} al pie.</div>`:'';
    return `<div class="rsp" id="rsp">${cab}<div class="rsp-card">${msg}${nav}${vistas}${nota}
      <img class="rsp-img" src="${src}" alt="Reporte semanal de líneas · ${esc(m.subtitulo)}">
      <div class="rsp-pie"><button type="button" class="rsp-btn rsp-p" onclick="rsImagen()">Imagen WhatsApp</button><button type="button" class="rsp-btn" onclick="rsDescargar()">Descargar imagen</button></div></div></div>`;
  }
  function pintar(main){
    main=main||document.getElementById('main');if(!main)return;estilos();
    main.innerHTML=html();
  }
  const avisar=(tipo,texto)=>{S.msg={tipo,texto};if(state.currentTab===TAB)pintar();};

  function ir(){
    if(!puedeVer()){alert('No tienes permiso para ver Resumen / Reportes.');return;}
    if(typeof confirmarAbandonoRotacionPendiente==='function'&&!confirmarAbandonoRotacionPendiente())return;
    state.currentTab=TAB;S.fecha='';S.msg=null;S.vista='semana';
    if(typeof renderSidebar==='function')renderSidebar();
    if(typeof renderMain==='function')renderMain();
  }
  W.goReporteSemanal=ir;
  W.rsVista=v=>{if(!RS().VISTAS[v])return;S.vista=v;S.msg=null;pintar();};
  W.rsSemana=n=>{S.fecha=RS().moverSemana(S.fecha||hoy(),n);S.msg=null;pintar();};
  W.rsDescargar=async()=>{
    try{const m=modelo();if(!m.hayDatos)return avisar('error','No hay producción registrada en esta semana.');
      W.descargarArchivo(await RS().blobImagen(m),RS().nombreArchivo(m,'png'));avisar('ok','Imagen descargada: '+RS().nombreArchivo(m,'png'));}
    catch(e){avisar('error','No se pudo generar la imagen: '+((e&&e.message)||e));}
  };
  W.rsImagen=async()=>{
    try{const m=modelo();if(!m.hayDatos)return avisar('error','No hay producción registrada en esta semana.');
      const r=await RS().compartir(m);if(r&&r!=='compartido'&&r!=='cancelado')avisar('ok',r);}
    catch(e){avisar('error','No se pudo preparar la imagen: '+((e&&e.message)||e));}
  };
  W.glacialReporteSemanalPantalla={TAB,estado:S,pintar,modelo,puedeVer};

  if(typeof renderMain==='function'){
    const a=renderMain;
    renderMain=function(){if(state.currentTab===TAB&&!state.showWelcome&&puedeVer()){pintar(document.getElementById('main'));return;}return a.apply(this,arguments);};
  }
  if(typeof ajustarVistaSegunPermisos==='function'){
    const a=ajustarVistaSegunPermisos;
    ajustarVistaSegunPermisos=function(){if(state.currentTab===TAB&&puedeVer())return;return a.apply(this,arguments);};
  }
  if(typeof renderSidebar==='function'){
    const a=renderSidebar;
    renderSidebar=function(){
      const r=a.apply(this,arguments),v=puedeVer(),b=document.getElementById('btn-reporte-semanal');
      if(b){b.hidden=!v;b.style.display=v?'':'none';const act=v&&state.currentTab===TAB;b.classList.toggle('active',act);if(act)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
      if(typeof actualizarGruposSidebar==='function')actualizarGruposSidebar();
      return r;
    };
  }
})(typeof window!=='undefined'?window:globalThis);
