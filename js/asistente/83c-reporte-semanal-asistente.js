/* =============================================================
   GLACIAL · ASISTENTE › HISTORIAL › REPORTES DEL DÍA · «REPORTE SEMANAL DE LÍNEAS» (06/12/2026)
   -------------------------------------------------------------
   Tercera opción de la tarjeta «Reportes del día» (83): la semana de DOMINGO a SÁBADO del día elegido arriba.
     · Ver: la imagen tal cual saldrá, con ‹ semana anterior · semana siguiente ›, «Imagen WhatsApp» y «Descargar imagen».
     · Imagen WhatsApp: en el celular abre el menú de compartir; en el computador descarga la imagen y abre WhatsApp.
   Los números salen de 62d-reporte-semanal.js (los mismos reportes que cuenta el Reporte diario).
   ============================================================= */
(function instalarReporteSemanalAsistente(W){
  'use strict';
  if(typeof document==='undefined')return;
  const U=()=>W.glacialAsistenteUI,RS=()=>W.glacialReporteSemanal,N=()=>W.glacialAsistenteNucleo;
  const S={fecha:'',msg:null};
  const registros=()=>typeof W.loadRecordsOficiales==='function'?W.loadRecordsOficiales():(typeof W.loadRecords==='function'?W.loadRecords():[]);
  const fechaBase=()=>S.fecha||(U()&&U().AP&&U().AP.fecha)||'';
  const modelo=()=>RS().modelo({fecha:fechaBase(),records:registros()||[],lineas:N()&&N().LINEAS?N().LINEAS.map(l=>({codigo:l.codigo,nombre:l.nombre})):null});
  const rangoTxt=f=>{const d=RS().semanaDomingo(f);return d.length?d[0].slice(8)+'/'+d[0].slice(5,7)+' al '+d[6].slice(8)+'/'+d[6].slice(5,7):'—';};

  /** Caja dentro de «Reportes del día» (paso 2). */
  function caja(){
    const u=U();if(!u||!RS())return '';
    return `<div class="ap-rep"><h4>${u.ico('lista')} Reporte semanal de líneas</h4><p class="ap-mut">Semana de <b>domingo a sábado</b> (${u.esc(rangoTxt(u.AP.fecha))}): producción de cada línea por presentación y marca, cumplimiento, eficiencia, paradas no programadas y producción por día, en <b>una imagen para WhatsApp</b>. Cuenta los mismos reportes que el Reporte diario. <i>Para jefatura, al cerrar la semana.</i></p>
      <div class="ap-acc"><button type="button" class="ap-btn ap-btn-o" onclick="rsVer()">${u.ico('lista')} Ver</button>
      <button type="button" class="ap-btn" onclick="rsImagen()">Imagen WhatsApp</button></div></div>`;
  }

  const estilos=()=>{if(document.getElementById('rs-estilos'))return;const st=document.createElement('style');st.id='rs-estilos';st.textContent=`
.rs{display:grid;gap:12px;min-width:0}.rs-nav{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.rs-nav b{font-size:15px;color:#0b2e4a}.rs-img{width:100%;height:auto;border:1px solid #dce5eb;border-radius:10px;display:block}
.rs-pie{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.rs-pie .ap-btn{width:100%;min-height:44px}
.rs-vacio{border:1px solid #bcd8f5;background:#eef6ff;color:#0b4f8a;border-radius:12px;padding:12px}.rs-nota{font-size:12.5px;color:#587087}`;document.head.appendChild(st);};

  function cuerpo(){
    const u=U();let m;
    try{m=modelo();}catch(e){return `<div class="rs" id="rs-prev"><div class="ap-msg ap-msg-error">No se pudo armar el reporte: ${u.esc((e&&e.message)||e)}</div></div>`;}
    const msg=S.msg?`<div class="ap-msg ap-msg-${S.msg.tipo==='error'?'error':'ok'}" role="status"><span>${u.esc(S.msg.texto)}</span></div>`:'';
    const nav=`<div class="rs-nav"><button type="button" class="ap-btn ap-btn-o ap-btn-s" onclick="rsSemana(-1)">‹ Semana anterior</button><b>${u.esc(m.subtitulo)}</b><button type="button" class="ap-btn ap-btn-o ap-btn-s" onclick="rsSemana(1)">Semana siguiente ›</button></div>`;
    if(!m.hayDatos)return `<div class="rs" id="rs-prev">${msg}${nav}<div class="rs-vacio">No hay producción registrada en esta semana.</div></div>`;
    let src='';try{src=RS().dibujar(m).toDataURL('image/png');}catch(e){return `<div class="rs" id="rs-prev">${msg}${nav}<div class="ap-msg ap-msg-error">No se pudo dibujar la imagen.</div></div>`;}
    const av=m.avisos.length+(m.avisoAbiertos?1:0);
    return `<div class="rs" id="rs-prev">${msg}${nav}
      ${av?`<div class="rs-nota">⚠ La imagen lleva ${m.avisos.length?m.avisos.length+' aviso'+(m.avisos.length===1?'':'s')+' para revisar con el supervisor':''}${m.avisos.length&&m.avisoAbiertos?' y ':''}${m.avisoAbiertos?'los turnos sin «Finalizar reporte»':''} al pie.</div>`:''}
      <img class="rs-img" src="${src}" alt="Reporte semanal de líneas · ${u.esc(m.subtitulo)}">
      <div class="rs-pie"><button type="button" class="ap-btn" onclick="rsImagen()">Imagen WhatsApp</button><button type="button" class="ap-btn ap-btn-o" onclick="rsDescargar()">Descargar imagen</button></div></div>`;
  }
  function pintar(){
    const u=U();if(!u)return;estilos();
    const html=cuerpo(),cont=document.getElementById('rs-prev');
    if(cont&&cont.parentElement){const t=document.createElement('div');t.innerHTML=html;cont.replaceWith(t.firstElementChild);}
    else u.modal('Reporte semanal de líneas',html,'ap-modal-xl');
  }
  const avisar=(tipo,texto)=>{S.msg={tipo,texto};if(document.getElementById('rs-prev'))pintar();else{const u=U();if(u){u.AP.msg={tipo,texto};u.pintar();}}};
  W.rsVer=()=>{S.fecha='';S.msg=null;pintar();};
  W.rsSemana=n=>{S.fecha=RS().moverSemana(fechaBase(),n);S.msg=null;pintar();};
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
  W.glacialReporteSemanalAsistente={caja,estado:S,pintar,modelo};
})(typeof window!=='undefined'?window:globalThis);
