/* =============================================================
   GLACIAL · NUEVO REGISTRO · STRETCH FILM, CO2 Y CONCENTRADO (pedido del dueño, 30/11/2026)
   -------------------------------------------------------------
   · Todas las líneas, UNA VEZ por reporte (= por línea y turno): rollos de stretch film de 2 kg y de 17 kg usados.
     draft.stretchFilm = { rollos2kg, rollos17kg } (números; 0 y medios rollos valen).
   · PET2, en cada producción con agua CON GAS: CO2 usado (kg). Con agua SABORIZADA: CO2 (kg) y concentrado (UND).
     cuadro.insumosBebida = { co2Kg, concentradoUnd }.
   · OBLIGATORIO para finalizar: entra en «Falta para finalizar» (validarReporteParaFinalizar de 06-registro.js). Escribir no repinta.
   Tipo de agua por la marca, igual que Avance y cierre (29 · avTipoAgua): «…_Gas» → CON GAS; manzana, maracuyá, piña, kion… → SABORIZADA.
   ============================================================= */
(function(global){
  'use strict';
  const vacio=v=>v===undefined||v===null||String(v).trim()==='';
  const numOk=v=>{const n=Number(String(v).replace(',','.'));return Number.isFinite(n)&&n>=0;};
  function tipoAgua(marca){
    const t=String(marca||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
    if(/(^|[_\s-])gas($|[_\s-])/.test(t))return 'GAS';
    if(/manzana|maracuy|pina|kion|sabor|fresa|limon|naranja|durazno|mango/.test(t))return 'SABORIZADA';
    return 'REGULAR';
  }
  /** Qué insumos de bebida pide una producción: [] · ['co2'] · ['co2','concentrado']. Solo PET2. */
  function pideBebida(linea,marca){
    if(linea!=='PET2'||!marca)return [];
    const t=tipoAgua(marca);
    return t==='GAS'?['co2']:t==='SABORIZADA'?['co2','concentrado']:[];
  }
  /** Faltantes para finalizar. cuadros = los usados, con su número de producción. */
  function faltantes(d,cuadros){
    const f=[],s=(d&&d.stretchFilm)||{};
    if(vacio(s.rollos2kg)||!numOk(s.rollos2kg))f.push('Stretch film: rollos de 2 kg usados (0 si no se usó)');
    if(vacio(s.rollos17kg)||!numOk(s.rollos17kg))f.push('Stretch film: rollos de 17 kg usados (0 si no se usó)');
    (cuadros||[]).forEach(({q,n})=>{
      const pide=pideBebida(d&&d.linea,q&&q.marca),b=(q&&q.insumosBebida)||{};
      if(pide.includes('co2')&&(vacio(b.co2Kg)||!numOk(b.co2Kg)))f.push(`Producción ${n}: CO2 usado (kg)`);
      if(pide.includes('concentrado')&&(vacio(b.concentradoUnd)||!numOk(b.concentradoUnd)))f.push(`Producción ${n}: concentrado usado (UND)`);
    });
    return f;
  }
  const NUCLEO={tipoAgua,pideBebida,faltantes};
  if(typeof module!=='undefined'&&module.exports){module.exports=NUCLEO;}
  if(typeof window==='undefined'||!window.document){global.glacialRegistroInsumos=NUCLEO;return;}

  /* ---------- pantalla ---------- */
  const W=window;
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const campo=(etq,val,on,dis,id,ayuda)=>`<div class="field-sm"><label>${esc(etq)} <span style="color:#c62828">*</span></label>
    <input type="number" inputmode="decimal" min="0" step="any" value="${esc(vacio(val)?'':val)}" ${id?`id="${id}"`:''} oninput="${on}" ${dis?'disabled':''} placeholder="0">${ayuda?`<small style="color:#587087">${esc(ayuda)}</small>`:''}</div>`;
  /** Campos de una producción de PET2 (dentro de su cuadrícula de producción). */
  function htmlCuadro(i,q,d,soloLectura){
    const pide=pideBebida(d&&d.linea,q&&q.marca);if(!pide.length)return '';
    const b=(q&&q.insumosBebida)||{},t=tipoAgua(q.marca)==='GAS'?'con gas':'saborizada';
    return (pide.includes('co2')?campo('CO2 usado (kg)',b.co2Kg,`registroInsumosCuadro(${i},'co2Kg',this.value)`,soloLectura,'f_co2_'+i,'Agua '+t):'')+
      (pide.includes('concentrado')?campo('Concentrado usado (UND)',b.concentradoUnd,`registroInsumosCuadro(${i},'concentradoUnd',this.value)`,soloLectura,'f_concentrado_'+i,'Agua saborizada'):'');
  }
  /** Panel del reporte (una vez por línea y turno). */
  function htmlReporte(d,soloLectura){
    const s=(d&&d.stretchFilm)||{};
    return `<div class="panel" id="reg-stretch"><div class="panel-head"><h3>Stretch film usado en el turno <span style="color:#c62828">*</span></h3></div>
      <div class="panel-body"><p style="margin:0 0 8px;color:#587087;font-size:13px">Rollos usados en ${esc(d&&d.linea||'la línea')} en este turno. Obligatorio para finalizar: escribe 0 si no se usó; se puede poner medio rollo (0.5).</p>
      <div class="grid-auto" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px">
      ${campo('Rollos de 2 kg',s.rollos2kg,`registroInsumosStretch('rollos2kg',this.value)`,soloLectura,'f_stretch_2kg')}
      ${campo('Rollos de 17 kg',s.rollos17kg,`registroInsumosStretch('rollos17kg',this.value)`,soloLectura,'f_stretch_17kg')}</div></div></div>`;
  }
  // «Falta para finalizar» se actualiza sin repintar el formulario (no se pierde el cursor).
  const refrescarFaltan=()=>{try{const el=document.querySelector('.reporte-cierre-panel');if(el&&typeof renderEstadoCierreReporte==='function'){const t=document.createElement('div');t.innerHTML=renderEstadoCierreReporte().trim();if(t.firstElementChild)el.replaceWith(t.firstElementChild);}}catch(_){/* informativo */}};
  const marcarCambio=()=>{try{if(typeof programarGuardadoAutomaticoReporte==='function')programarGuardadoAutomaticoReporte();}catch(_){/* el guardado normal lo lleva */}};
  W.registroInsumosStretch=(k,v)=>{if(typeof draft==='undefined'||!draft)return;draft.stretchFilm=Object.assign({},draft.stretchFilm||{},{[k]:String(v).trim()===''?'':Number(String(v).replace(',','.'))});marcarCambio();refrescarFaltan();};
  W.registroInsumosCuadro=(i,k,v)=>{
    if(typeof draft==='undefined'||!draft)return;
    const q=(typeof normalizarCuadros==='function'?normalizarCuadros(draft):draft.cuadros||[])[i];if(!q||q.estadoCuadro==='FINALIZADO')return;
    q.insumosBebida=Object.assign({},q.insumosBebida||{},{[k]:String(v).trim()===''?'':Number(String(v).replace(',','.'))});marcarCambio();refrescarFaltan();
  };
  W.glacialRegistroInsumos=Object.assign({htmlCuadro,htmlReporte},NUCLEO);
})(typeof window!=='undefined'?window:globalThis);
