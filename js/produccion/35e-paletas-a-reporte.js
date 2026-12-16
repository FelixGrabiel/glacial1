/* =============================================================
   GLACIAL · «PASAR AL REPORTE» (11/12/2026)
   -------------------------------------------------------------
   Un reporte FINALIZADO no toma solo los cambios de Paletas (35-autollenado-registro.js no toca finalizados). Si alguien corrige
   una paleta después de finalizar («ERROR DIGITACION»), el Excel, los gráficos, el Asistente y el Historial seguían con el número viejo
   (PET2 y B7L 10/12/2026).
   Ahora, quien tiene el permiso «Reabrir reportes de producción» (la Asistente) ve el aviso con «Reporte dice / Paletas da ahora» y
   con un clic pasa el número al reporte, sin reabrir ni volver a finalizar:
     · en Paletas, debajo del resumen del turno que está viendo;
     · en el Historial por línea, junto a la producción del reporte.
   Solo se tocan las producciones cuya PT viene de Paletas (autoPaletas). Lo escrito a mano no se cambia.
   Cambia: PT, paletas, autoPaletas y lo que el registro recalcula de ellas (insumos, mermas automáticas); el resumen de arriba repite
   la producción 1. El reporte sigue FINALIZADO y queda en su auditoría (quién, cuándo, antes → después).
   El servidor ya lo permite (glacial_42: quien puede reabrir puede corregir un finalizado).
   16/12/2026 · También una PRODUCCIÓN finalizada dentro de un reporte que sigue EN REGISTRO (caso PET1 15/12 noche: la Asistente agregó
   2 paletas de Fontlife después de que la Producción 3 se finalizó; el reporte se quedó en 8,424 y Paletas daba 9,906). El autollenado
   no toca producciones finalizadas y antes este aviso solo salía con el reporte entero FINALIZADO. Ahora sale igual (en Paletas, en el
   Historial y debajo de esa producción en el formulario) y solo cambia las producciones finalizadas; las abiertas siguen solas.
   Cargar DESPUÉS de 06-registro.js, 16-paletas.js, 07-historial.js y 35-autollenado-registro.js.
   ============================================================= */
(function instalarPaletasAReporte(){
  'use strict';
  const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};
  const esc=t=>String(t??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const f0=n=>Math.round(num(n)).toLocaleString('es-PE');
  const f2=n=>(Math.round(num(n)*100)/100).toLocaleString('es-PE',{maximumFractionDigits:2});
  const grupo=t=>String(t||'').toUpperCase().includes('NOCHE')?'NOCHE':'DIA';
  const ocultos=new Set();   // «Ahora no»: por reporte, solo en esta sesión

  const puede=()=>typeof usuarioPuedeReabrirReporte==='function'&&usuarioPuedeReabrirReporte()&&
    (typeof puedeEscribirRegistro!=='function'||puedeEscribirRegistro());

  /* Corre fn con el reporte como «draft» (las cuentas del autollenado y del registro leen el draft) y deja todo como estaba. */
  function conDraft(r,fn){
    const previo=draft;
    try{draft=r;return fn();}finally{draft=previo;}
  }

  /** Producciones del reporte cuya PT vino de Paletas y que hoy no coinciden con Paletas. */
  function diferencias(r){
    if(!r||r.eliminado||r.eliminadoEn)return [];
    const repFin=r.estadoRegistro==='FINALIZADO';
    const I=window.__autollenadoInternos;
    if(!I||typeof I.paletasDe!=='function'||typeof normalizarCuadros!=='function')return [];
    const copia=JSON.parse(JSON.stringify(r));
    try{
      return conDraft(copia,()=>normalizarCuadros(copia).map((q,i)=>{
        if(!q||!q.marca||!q.autoPaletas||q.autoDuplicadoDe)return null;
        if(!repFin&&q.estadoCuadro!=='FINALIZADO')return null;     // abierta: el autollenado la actualiza solo
        const P=I.paletasDe(q);
        if(!P.ids.length)return null;
        const antes=num(q.produccion&&q.produccion.efectiva);
        if(Math.round(P.total)===Math.round(antes))return null;
        return {i,marca:q.marca,presentacion:q.presentacion,antes,antesPal:num(q.produccion&&q.produccion.paletas),ahora:P.total,ahoraPal:P.paletas,ids:P.ids};
      }).filter(Boolean));
    }catch(e){console.warn('Pasar al reporte (diferencias):',e);return [];}
  }

  /** Reportes FINALIZADOS de la línea, fecha y turno (DÍA e INTERMEDIO van juntos) con diferencias. */
  function pendientes(linea,fecha,turno){
    const lista=typeof loadRecords==='function'?(loadRecords()||[]):[];
    return lista.filter(r=>r&&r.linea===linea&&r.fecha===fecha&&grupo(r.turno)===grupo(turno))
      .map(r=>({r,d:diferencias(r)})).filter(x=>x.d.length);
  }

  async function pasar(id){
    if(!puede()){alert('Solo quien tiene el permiso «Reabrir reportes de producción» puede pasar Paletas al reporte.');return false;}
    const lista=(typeof loadRecords==='function'?(loadRecords()||[]):[]).slice();
    const idx=lista.findIndex(x=>x&&x.id===id);
    if(idx<0){alert('No se encontró el reporte (quizá lo eliminaron).');return false;}
    const d=diferencias(lista[idx]);
    if(!d.length){alert('El reporte ya coincide con Paletas.');return false;}
    const r=JSON.parse(JSON.stringify(lista[idx]));
    const ahora=Date.now(),usuario=state.user?.nombre||state.user?.username||'Usuario';
    conDraft(r,()=>{
      const cs=normalizarCuadros(r);
      d.forEach(x=>{
        const q=cs[x.i];if(!q)return;
        const lote=q.lote;
        q.produccion=q.produccion||{};
        q.produccion.efectiva=x.ahora;
        q.autoPaletas={ids:x.ids,total:x.ahora,paletas:x.ahoraPal};
        delete q.autoPaletasDisponible;
        if(typeof actualizarCuadro==='function')actualizarCuadro(x.i);   // paletas, insumos y mermas automáticas
        const w=normalizarCuadros(r)[x.i];
        if(w){
          if(lote!==undefined)w.lote=lote;                                  // el lote del reporte finalizado no cambia
          w.auditoriaCuadro=Array.isArray(w.auditoriaCuadro)?w.auditoriaCuadro:[];
          w.auditoriaCuadro.push({accion:'PALETAS_A_REPORTE',fecha:ahora,usuario,
            antes:{efectiva:x.antes,paletas:x.antesPal},despues:{efectiva:x.ahora,paletas:num(w.produccion&&w.produccion.paletas)}});
        }
      });
      if(typeof syncLegacyFromCuadro1==='function')syncLegacyFromCuadro1();
    });
    r.actualizadoEn=ahora;r.actualizadoPor=usuario;r.versionReporte=num(r.versionReporte)+1;
    r.auditoria=Array.isArray(r.auditoria)?r.auditoria:[];
    r.auditoria.push({accion:'PALETAS_A_REPORTE',fecha:ahora,usuario,
      motivo:d.map(x=>`Producción ${x.i+1} (${x.marca}): ${f0(x.antes)} → ${f0(x.ahora)} UND (corrección en Paletas)`).join(' · ')});
    lista[idx]=r;
    if(await saveRecords(lista)===false){
      alert('No se pudo pasar al reporte: el servidor no lo guardó. El reporte sigue como estaba; inténtalo de nuevo.');
      return false;
    }
    // Si este equipo tiene ese reporte abierto en el formulario, se le pasa lo guardado (mezclado con lo que esté escribiendo).
    try{
      if(typeof draft!=='undefined'&&draft&&draft.id===id){
        const base=typeof baseReporteDe==='function'?baseReporteDe(id):null;
        draft=base&&typeof mezclarVersionesReporte==='function'?mezclarVersionesReporte(base,draft,r):JSON.parse(JSON.stringify(r));
        if(typeof fijarBaseReporte==='function')fijarBaseReporte(r);
      }
    }catch(e){console.warn('Pasar al reporte (formulario abierto):',e);}
    if(typeof mostrarToastReporte==='function')mostrarToastReporte('Reporte actualizado con Paletas.');
    if(typeof renderMain==='function')renderMain();
    return true;
  }

  const nombreLin=k=>{try{const L=(typeof LINES!=='undefined'?LINES:[]).find(x=>x.key===k);return L?L.name:k;}catch(_){return k;}};
  const nombreTurno=t=>grupo(t)==='NOCHE'?'NOCHE':'DÍA';
  function htmlAviso(x,{enFormulario=false}={}){
    const r=x.r,repFin=r.estadoRegistro==='FINALIZADO';
    const titulo=`${esc(nombreLin(r.linea))} · ${esc(String(r.fecha||'').split('-').reverse().slice(0,2).join('/'))} · ${nombreTurno(r.turno)}`;
    const filas=x.d.map(y=>`<div class="par-prod">${repFin?'':'Producción '+(y.i+1)+' · '}${esc(y.marca)}${y.presentacion?' · '+esc(typeof nombrePresentacionUI==='function'?nombrePresentacionUI(r.linea,y.marca,y.presentacion):y.presentacion):''}</div>
      <div class="par-cmp"><div><span>Reporte dice</span><b>${f0(y.antes)}</b> UND<small>${f2(y.antesPal)} paletas</small></div>
      <div><span>Paletas da ahora</span><b>${f0(y.ahora)}</b> UND<small>${f2(y.ahoraPal)} paletas</small></div></div>`).join('');
    const acciones=puede()
      ?`<button type="button" class="btn btn-primary btn-sm" data-par-pasar="${esc(r.id)}" onclick="glacialPaletasAReporte.pasar('${esc(r.id)}')">Pasar al reporte</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="glacialPaletasAReporte.ocultar('${esc(r.id)}')">Ahora no</button>
        <div class="par-nota">${repFin?'Recalcula producción, paletas e insumos. El reporte sigue FINALIZADO':'Recalcula producción, paletas e insumos de esa producción, sin reabrirla. La producción sigue FINALIZADA'} y queda en su auditoría (quién, cuándo, antes → después).</div>`
      :`<div class="par-nota"><b>Avísale a la Asistente de Producción</b> para pasarlo al reporte.</div>`;
    const n=x.d.map(y=>y.i+1).join(', ');
    const cab=repFin
      ?`<h4>⚠️ El reporte de este turno ya está finalizado</h4><div>${titulo} — la corrección de Paletas todavía no está en el reporte (Excel, gráficos, Asistente).</div>`
      :enFormulario
        ?`<h4>⚠️ Paletas cambió después de finalizar esta producción</h4>`
        :`<h4>⚠️ La producción ya está finalizada en el reporte</h4><div>${titulo} — el reporte sigue <b>en registro</b>, pero la <b>Producción ${esc(n)}</b> ya se finalizó, así que no toma sola los cambios de Paletas.</div>`;
    return `<div class="par-aviso" data-par-aviso="${esc(r.id)}">${cab}${filas}${acciones}</div>`;
  }

  /** Aviso para la pantalla de Paletas (línea, fecha y turno que se está viendo). */
  function htmlPaletas(linea,fecha,turno){
    try{return pendientes(linea,fecha,turno).filter(x=>!ocultos.has(x.r.id)).map(htmlAviso).join('');}
    catch(e){console.warn('Pasar al reporte:',e);return '';}
  }
  /** Debajo de una producción FINALIZADA en el formulario (reporte abierto, todavía no finalizado y ya guardado en la nube). */
  function htmlCuadro(r,i){
    try{
      if(!r||!r.id||r.estadoRegistro==='FINALIZADO'||ocultos.has(r.id))return '';
      const guardado=(typeof loadRecords==='function'?(loadRecords()||[]):[]).find(x=>x&&x.id===r.id);
      if(!guardado)return '';
      const d=diferencias(guardado).filter(y=>y.i===i);
      return d.length?htmlAviso({r:guardado,d},{enFormulario:true}):'';
    }catch(e){console.warn('Pasar al reporte (formulario):',e);return '';}
  }
  /** Chip y botón para una fila del Historial. */
  function htmlHistorial(r){
    const d=diferencias(r);if(!d.length)return '';
    const ahora=d.reduce((s,x)=>s+x.ahora,0)+normalizarCuadros(JSON.parse(JSON.stringify(r))).reduce((s,q,i)=>s+(d.some(x=>x.i===i)?0:num(q&&q.produccion&&q.produccion.efectiva)),0);
    return `<span class="par-chip" title="Paletas cambió después de finalizar">⚠️ Paletas: ${f0(ahora)}</span>`+
      (puede()?` <button type="button" class="btn btn-primary btn-sm par-btn-hist" data-par-pasar="${esc(r.id)}" onclick="event.stopPropagation();glacialPaletasAReporte.pasar('${esc(r.id)}')">Pasar al reporte</button>`:'');
  }

  function estilos(){
    if(typeof document==='undefined'||document.getElementById('par-estilos'))return;
    const s=document.createElement('style');s.id='par-estilos';
    s.textContent=`.par-aviso{margin:12px 0;padding:12px 14px;background:#fff6e0;border:1px solid #efc98a;border-left:5px solid #e0a100;border-radius:12px;color:#5c4000;font-size:13px}
      .par-aviso h4{margin:0 0 6px;font-size:15px}.par-prod{margin-top:8px;font-weight:700}
      .par-cmp{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:6px 0 10px}.par-cmp>div{background:#fff;border:1px solid #ecd9a8;border-radius:8px;padding:6px 10px;min-width:0}
      .par-cmp span{display:block;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#8a6a1f}.par-cmp b{font-size:18px}.par-cmp small{display:block;color:#7a6a4a}
      .par-aviso .btn{margin:0 6px 4px 0}.par-nota{margin-top:6px;color:#7a6a4a;font-size:12px}
      .par-chip{display:inline-block;margin-top:3px;background:#fff1d6;color:#8a5300;border-radius:999px;padding:2px 8px;font-weight:700;font-size:11px;white-space:nowrap}
      .par-btn-hist{margin-top:4px}`;
    document.head.appendChild(s);
  }
  estilos();

  window.glacialPaletasAReporte={diferencias,pendientes,pasar,htmlPaletas,htmlHistorial,htmlCuadro,
    ocultar:id=>{ocultos.add(id);document.querySelectorAll('[data-par-aviso="'+id+'"]').forEach(e=>e.remove());}};
})();
