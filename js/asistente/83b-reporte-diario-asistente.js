/* =============================================================
   GLACIAL · ASISTENTE › HISTORIAL › REPORTES · «REPORTE DIARIO POR LÍNEA» (01/12/2026)
   -------------------------------------------------------------
   Opción NUEVA (no reemplaza al Reporte General): el Reporte diario de una línea, del día y turno elegidos en el Asistente,
   separado POR MARCA. Usa el MISMO modelo que el Excel y la imagen (62b-reporte-diario.js › modelo): lo que se ve es lo que se descarga.
     · Previsualizar: selector Todas / Por marca / Total; una tarjeta por marca con su color (OEE, paradas, mermas kg·und·%, insumos,
       paradas), plegable en celular; tarjeta TOTAL; aviso de lo «Sin marca» con «Asignar marca» (abre el reporte para corregirlo).
     · Descargar Excel (62c, con las secciones por marca y la hoja «Datos por marca») e Imagen WhatsApp (62b).
     · Tiempo real: mientras la vista está abierta se vuelve a armar el modelo con los datos vivos cada pocos segundos; si algo
       cambió (otra persona corrigió una merma, una parada, una paleta…), se repinta sola, en este equipo y en cualquier otro que la tenga abierta.
     · Lo que es del Asistente (mermas pendientes y saldos de consumo) se corrige con «✎ Mermas y saldos del Asistente»; lo demás
       se corrige donde nace (Nuevo registro, Agregar paradas, Paletas).
   ============================================================= */
(function instalarReporteDiarioAsistente(W){
  'use strict';
  if(typeof document==='undefined')return;
  const U=()=>W.glacialAsistenteUI,RD=()=>W.glacialReporteDiario,RX=()=>W.glacialReporteDiarioExcel;
  const LINEAS=[['PET1','PET 1'],['PET2','PET 2'],['B7L','B7L'],['C20L','Cajas 20L'],['B20L','B20L']];
  const S={lineas:[],linea:'',id:'',vista:'marca',abiertas:new Set(),firma:'',reloj:null,msg:null,editar:'',guardando:false};
  const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};
  const f2=v=>num(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const f0=v=>Math.round(num(v)).toLocaleString('en-US');
  const pct=v=>v===null||v===undefined?'—':num(v).toFixed(1)+'%';
  const bloqueAP=()=>{const u=U();return u&&u.AP&&u.AP.bloque==='NOCHE'?'NOCHE':'DIA';};
  const turnoTxt=()=>bloqueAP()==='NOCHE'?'Noche':'Mañana + Intermedio';

  /* ---------- datos vivos ---------- */
  function registros(linea){
    const u=U(),fecha=u&&u.AP&&u.AP.fecha;
    const lista=typeof W.loadRecordsOficiales==='function'?W.loadRecordsOficiales():(typeof W.loadRecords==='function'?W.loadRecords():[]);
    const b=bloqueAP();
    return (lista||[]).filter(r=>r&&!r.eliminado&&r.linea===linea&&r.fecha===fecha&&
      ((r.grupoTurno==='NOCHE'||String(r.turno||'').toUpperCase().includes('NOCHE'))?'NOCHE':'DIA')===b)
      .sort((a,b2)=>num(a.creadoEn)-num(b2.creadoEn));
  }
  function modeloDe(rec){
    const d=typeof W.calcDerived==='function'?W.calcDerived(rec):{};
    const todos=typeof W.loadRecordsOficiales==='function'?W.loadRecordsOficiales():(typeof W.loadRecords==='function'?W.loadRecords():[rec]);
    return RD().modelo(rec,d,todos);
  }
  /* 03/12/2026: el turno es UNO aunque tenga varios reportes (PET2 01/12: Scala en uno, Fontlife en otro): se juntan los finalizados;
     las copias «en registro» de un turno ya finalizado no cuentan (62b · combinarReportes). */
  const recDe=rs=>RD()&&RD().combinarReportes?RD().combinarReportes(rs):(rs[rs.length-1]||null);
  function actual(){
    const rs=registros(S.linea),rec=rs.length?recDe(rs):null;
    if(rec)S.id=rec.id;
    return {rs,rec,m:rec?modeloDe(rec):null};
  }

  /* 04/12/2026 · Corregir aquí mismo una producción de un reporte que el supervisor no finalizó (permiso «Reabrir reportes de
     producción» o quien lo registró). Reportes combinados (varios del turno) o finalizados: no; esos se reabren desde el Historial. */
  const corregible=rec=>!!rec&&!rec.__combinado&&rec.estadoRegistro!=='FINALIZADO'&&typeof W.corregirCuadroReporteAbierto==='function'&&
    typeof W.usuarioPuedeEditarReporteAbierto==='function'&&W.usuarioPuedeEditarReporteAbierto(rec)&&!(typeof W.esModoSoloLectura==='function'&&W.esModoSoloLectura());
  function cuadroDe(rec,x){const cs=Array.isArray(rec&&rec.cuadros)?rec.cuadros:[];return cs[num(x.cuadro)-1]||null;}
  /* Índice de esa producción en el reporte GUARDADO (el modelo puede traer el reporte depurado, con menos cuadros). */
  function indiceOriginal(rec,q){
    const lista=typeof W.loadRecords==='function'?W.loadRecords():[];
    const o=(lista||[]).find(r=>r&&r.id===rec.id),cs=o&&Array.isArray(o.cuadros)?o.cuadros:[];
    let i=cs.indexOf(q);
    if(i<0)i=cs.findIndex(c=>c&&q&&c.marca===q.marca&&String(c.presentacion||'')===String(q.presentacion||'')&&String(c.horaInicio||'')===String(q.horaInicio||'')&&String(c.horaFin||'')===String(q.horaFin||''));
    return i;
  }
  function formCorregir(rec,x,u){
    const q=cuadroDe(rec,x)||{},p=q.produccion||{};
    if(q.estadoCuadro==='FINALIZADO')return `<div class="rd-nota">Esta producción ya está finalizada en el reporte: para corregirla hay que reabrirla.</div>`;
    if(indiceOriginal(rec,q)<0)return `<div class="rd-nota">No se ubicó esta producción en el reporte guardado: <a href="#" onclick="rdAsignar('${u.esc(rec.id)}');return false;">abre el reporte completo</a> para corregirla.</div>`;
    const campo=(k,et,v,tipo)=>`<label class="rd-f"><span>${et}</span><input data-rdc="${k}" type="${tipo||'number'}" ${tipo==='time'?'':'inputmode="numeric" min="0" step="1"'} value="${u.esc(v===undefined||v===null?'':v)}"></label>`;
    const desdePaletas=q.autoPaletas?`<div class="rd-nota">La PT viene de Paletas (${f0(q.autoPaletas.total)} und). Si la corriges aquí, queda escrita a mano y Paletas ya no la cambia.</div>`:'';
    return `<div class="rd-edit" data-rd-edit="${u.esc(x.clave)}"><div class="rd-sec">✎ CORREGIR ${u.esc(x.marca)} · producción ${num(x.cuadro)}</div>${desdePaletas}
      <div class="rd-fs">${campo('efectiva','Producción efectiva (PT)',num(p.efectiva))}${campo('programada','Programada',num(p.programada))}
        ${campo('sopladas','Botellas sopladas',num(p.sopladas))}${campo('calidad','Botellas calidad',num(p.calidad))}
        ${campo('horaInicio','Hora de inicio',q.horaInicio||'','time')}${campo('horaFin','Hora de fin',q.horaFin||'','time')}</div>
      <label class="rd-f rd-f-mot"><span>Motivo (obligatorio)</span><input data-rdc-motivo type="text" maxlength="200" placeholder="Ej.: faltó registrar 450 und en Paletas"></label>
      <div class="rd-acc"><button type="button" class="ap-btn" ${S.guardando?'disabled':''} onclick="rdGuardarCorreccion('${u.esc(rec.id)}',${indiceOriginal(rec,q)},'${u.esc(x.clave)}')">${S.guardando?'Guardando…':'Guardar corrección'}</button>
        <button type="button" class="ap-btn ap-btn-o" onclick="rdCorregir('')">Cancelar</button></div></div>`;
  }

  /* ---------- tarjeta en Historial › Reportes ---------- */
  function tarjeta(){
    const u=U();if(!u||!RD())return '';
    if(!u.puede('reporteGeneral'))return '';
    if(!S.linea)S.linea='PET1';
    const chips=LINEAS.map(([c,n])=>`<label class="ap-chk"><input type="radio" name="rd-linea" ${S.linea===c?'checked':''} onchange="rdLinea('${c}')"> ${u.esc(n)}</label>`).join('');
    return u.tarjeta('Reporte diario por línea',`<p class="ap-sub">El Reporte diario de una línea, del día <b>${u.esc(u.AP.fecha)}</b> · turno <b>${turnoTxt()}</b>, <b>separado por marca</b>
      (indicadores, tiempos, mermas, insumos y paradas de cada marca; el total es la suma). Es el mismo Excel e imagen del Registro.</p>
      <div class="ap-chks">${chips}</div>
      <div class="ap-acc ap-acc-wrap"><button type="button" class="ap-btn ap-btn-o" onclick="rdPrevia()">${u.ico('lista')} Previsualizar</button>
        <button type="button" class="ap-btn ap-btn-excel" onclick="rdExcel()">${u.ico('excel')} Descargar Excel</button>
        <button type="button" class="ap-btn" onclick="rdImagen()">Imagen WhatsApp</button></div>`,{icono:'excel'});
  }
  W.rdLinea=c=>{S.linea=c;S.id='';};

  /* ---------- previsualización ---------- */
  const estilos=()=>{if(document.getElementById('rd-estilos'))return;const st=document.createElement('style');st.id='rd-estilos';st.textContent=`
.rd{display:grid;gap:12px;min-width:0}.rd-cab{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;background:#0b2e4a;color:#fff;border-radius:14px;padding:12px 14px}
.rd-cab b{font-size:17px}.rd-cab small{display:block;color:#cfe3f1}.rd-igual{background:#dcfce7;color:#166534;border-radius:999px;padding:4px 10px;font-weight:800;font-size:12px}
.rd-tabs{display:flex;gap:8px;flex-wrap:wrap}.rd-tab{border:1px solid #cfdde7;background:#fff;border-radius:999px;padding:8px 16px;font-weight:700;cursor:pointer;min-height:40px}.rd-tab.sel{background:#0b2e4a;color:#fff;border-color:#0b2e4a}
.rd-card{background:#fff;border:1px solid #dce5eb;border-left:6px solid var(--c);border-radius:14px;padding:0;overflow:hidden}
.rd-card>summary{list-style:none;cursor:pointer;padding:12px 14px;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;justify-content:space-between}
.rd-card>summary::-webkit-details-marker{display:none}.rd-card>summary b{font-size:16px;color:#0b2e4a}.rd-card>summary small{color:#587087}
.rd-in{padding:0 14px 14px;display:grid;gap:10px}.rd-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.rd-kpi{background:#f2f6f9;border-radius:10px;padding:8px 10px}.rd-kpi small{display:block;color:#587087;font-size:12px}.rd-kpi b{font-size:20px}
.rd-sec{font-weight:800;color:#0877a6;font-size:13px;margin-top:4px}.rd-in>*{min-width:0}.rd .rd-t{width:100%;min-width:0!important;border-collapse:collapse;font-size:14px}   /* las tablas del Asistente piden 540 px de mínimo: aquí no */.rd-t th{font-size:12px;color:#587087;text-align:right;font-weight:700;padding:4px 6px}
.rd-t th:first-child,.rd-t td:first-child{text-align:left}.rd-t td{padding:6px 4px;border-top:1px solid #edf1f4;text-align:right;white-space:nowrap}.rd-t td:first-child{white-space:normal}
.rd-pt{background:#e2f3df;border:1px solid #9fd8b3}.rd-pt b{font-size:24px;color:#166534}.rd-pt small{display:block}.rd-v{color:#2e8b57}.rd-a{color:#d08a12}.rd-r{color:#c0392b}.rd-g{color:#5e6d78}.rd-tot{--c:#0b2e4a}.rd-sin{--c:#94a3b8;background:#f8fafc}
.rd-aviso{border:1px solid #f2cf63;background:#fff8db;color:#7a4a00;border-radius:12px;padding:10px 12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.rd-ok{border:1px solid #bcd8f5;background:#eef6ff;color:#0b4f8a;border-radius:12px;padding:10px 12px}
.rd-pie{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.rd-pie .ap-btn{width:100%;min-height:44px;white-space:normal;height:auto;line-height:1.25}.rd-nota{font-size:12.5px;color:#587087}
.rd-regs{display:flex;gap:6px;flex-wrap:wrap}
.rd-edit{border:1px dashed #0877a6;background:#f3f9fd;border-radius:12px;padding:10px 12px;display:grid;gap:8px}.rd-fs{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}
.rd-f{display:grid;gap:3px;font-size:12.5px;color:#36506a;min-width:0}.rd-f input{min-height:40px;border:1px solid #cfdde7;border-radius:8px;padding:6px 8px;font-size:15px;width:100%;box-sizing:border-box}
.rd-acc{display:flex;gap:8px;flex-wrap:wrap}.rd-corr{justify-self:start}`;document.head.appendChild(st);};
  const colorNivel=n=>n==='verde'?'rd-v':n==='ambar'?'rd-a':n==='rojo'?'rd-r':'rd-g';
  function tablaMermas(lista,u){
    const filas=(lista||[]).filter(f=>f.unidades||f.peso).map(f=>{const poli=/polietileno/i.test(f.item);
      return `<tr><td>${u.esc(f.item)}</td><td>${f2(f.peso)}</td><td>${poli?f2(f.unidades)+' rollos':f0(f.unidades)}</td><td>${poli||f.pct===undefined?'—':num(f.pct).toFixed(2)+'%'}</td></tr>`;}).join('');
    return filas?`<table class="rd-t"><thead><tr><th>Componente</th><th>kg</th><th>und</th><th>%</th></tr></thead><tbody>${filas}</tbody></table>`:'<div class="rd-nota">Sin mermas.</div>';
  }
  const tablaInsumos=(lista,u)=>{const f=(lista||[]).map(([n,v])=>`<tr><td>${u.esc(n)}</td><td>${f2(v)}</td></tr>`).join('');return `<table class="rd-t"><tbody>${f}</tbody></table>`;};
  const tablaParadas=(lista,u)=>(lista||[]).length?`<table class="rd-t"><tbody>${lista.map(p=>`<tr><td>${u.esc((p.hora?p.hora+' ':'')+p.descripcion)} · <b class="${p.tipo==='P'?'rd-a':'rd-r'}">${p.tipo}</b></td><td>${f0(p.minutos)}</td></tr>`).join('')}</tbody></table>`:'<div class="rd-nota">Sin paradas.</div>';
  function tarjetaMarca(x,u,k,rec){
    const oee=(x.indicadores||[]).find(i=>i.clave==='oee')||{},min=(x.paradas||[]).reduce((a,p)=>a+num(p.minutos),0);
    const abierta=S.abiertas.has(x.clave)||(!S.abiertas.size&&k===0)||S.vista!=='todas'&&S.abiertas.has('*');
    return `<details class="rd-card" style="--c:#${x.color}" data-rd="${u.esc(x.clave)}" ${abierta?'open':''} ontoggle="rdPlegar('${u.esc(x.clave)}',this.open)">
      <summary><b>${u.esc(x.marca+' '+(x.presentacion||''))}</b><small>${u.esc((x.inicio||'—')+'–'+(x.fin||'—'))} · ${f0(x.efectiva)} und</small>
        <small style="flex-basis:100%">Mermas ${(x.mermas||[]).filter(f=>f.unidades||f.peso).length} · Insumos ${(x.insumos||[]).length} · Paradas ${(x.paradas||[]).length}</small></summary>
      <div class="rd-in">${corregible(rec)?(S.editar===x.clave?formCorregir(rec,x,u):`<button type="button" class="ap-btn ap-btn-o ap-btn-s rd-corr" onclick="rdCorregir('${u.esc(x.clave)}')">✎ Corregir esta producción</button>`):''}<div class="rd-kpi rd-pt"><small>Producción efectiva (PT)</small><b>${f0(x.efectiva)} und</b>${x.programada?`<small>de ${f0(x.programada)} programadas</small>`:''}</div><div class="rd-kpis"><div class="rd-kpi"><small>OEE</small><b class="${colorNivel(oee.nivel)}">${pct(oee.valor)}</b></div><div class="rd-kpi"><small>Paradas</small><b>${f0(min)} min</b></div>
        <div class="rd-kpi"><small>Horas efectivas</small><b>${f2(x.horasEfectivas)}</b></div><div class="rd-kpi"><small>Cumplimiento</small><b class="${colorNivel(((x.indicadores||[]).find(i=>i.clave==='cumplimiento')||{}).nivel)}">${pct(((x.indicadores||[]).find(i=>i.clave==='cumplimiento')||{}).valor)}</b></div></div>
        <div class="rd-sec">MERMAS</div>${tablaMermas(x.mermas,u)}
        <div class="rd-sec">INSUMOS</div>${tablaInsumos(x.insumos,u)}
        <div class="rd-sec">PARADAS</div>${tablaParadas(x.paradas,u)}</div></details>`;
  }
  function tarjetaTotal(m,u){
    const oee=(m.indicadores||[]).find(i=>i.clave==='oee')||{},todas=(m.marcas||[]).reduce((a,x)=>a.concat(x.paradas||[]),[]).concat(m.sinMarca?m.sinMarca.paradas:[]);
    const P=todas.filter(p=>p.tipo==='P').reduce((a,p)=>a+p.minutos,0),NP=todas.filter(p=>p.tipo==='NP').reduce((a,p)=>a+p.minutos,0);
    const ind=(m.indicadores||[]).map(i=>`<tr><td>${u.esc({disponibilidad:'Disponibilidad',rendimiento:'Rendimiento',calidad:'Calidad',oee:'OEE',cumplimiento:'Cumplimiento',eficiencia:'Eficiencia'}[i.clave]||i.etiqueta)}</td><td class="${colorNivel(i.nivel)}"><b>${pct(i.valor)}</b></td></tr>`).join('');
    return `<details class="rd-card rd-tot" open><summary><b>TOTAL TURNO</b><small>${f0(m.total.efectiva)} und · P ${f0(P)} · NP ${f0(NP)} = ${f0(P+NP)} min</small></summary>
      <div class="rd-in"><div class="rd-kpi rd-pt"><small>Producción efectiva (PT) del turno</small><b>${f0(m.total.efectiva)} und</b>${m.total.programada?`<small>de ${f0(m.total.programada)} programadas</small>`:''}</div><div class="rd-kpis"><div class="rd-kpi"><small>OEE</small><b class="${colorNivel(oee.nivel)}">${pct(oee.valor)}</b></div><div class="rd-kpi"><small>Horas efectivas</small><b>${f2(m.turno.horasEfectivas)}</b></div></div>
        <div class="rd-sec">INDICADORES</div><table class="rd-t"><tbody>${ind}</tbody></table>
        <div class="rd-sec">MERMAS (% de la efectiva total)</div>${tablaMermas(m.mermasDetalle,u)}
        <div class="rd-sec">INSUMOS</div>${tablaInsumos(m.insumos,u)}</div></details>`;
  }
  function cuerpo(){
    const u=U(),{rs,rec,m}=actual();
    if(!rec){const tl=S.lineas.length>1?`<div class="rd-regs">${S.lineas.map(c=>`<button type="button" class="rd-tab ${c===S.linea?'sel':''}" onclick="rdVerLinea('${c}')">${u.esc((LINEAS.find(x=>x[0]===c)||[c,c])[1])}</button>`).join('')}</div>`:'';
      return `<div class="rd" id="rd-prev">${tl}<div class="rd-ok">No hay reporte de ${u.esc(S.linea)} el ${u.esc(u.AP.fecha)} en el turno ${turnoTxt()}.</div></div>`;}
    const regs=rec.__combinado?`<div class="rd-ok">Este turno tiene ${rec.__ids.length} reportes (finalizados o con marcas finalizadas): se muestran juntos.</div>`:'';
    const nombreL=c=>(LINEAS.find(x=>x[0]===c)||[c,c])[1];
    const tabsL=S.lineas.length>1?`<div class="rd-regs" aria-label="Línea">${S.lineas.map(c=>`<button type="button" class="rd-tab ${c===S.linea?'sel':''}" onclick="rdVerLinea('${c}')">${u.esc(nombreL(c))}</button>`).join('')}</div>`:'';
    const tabs=[['todas','Todas'],['marca','Por marca'],['total','Total']].map(([k,t])=>`<button type="button" class="rd-tab ${S.vista===k?'sel':''}" onclick="rdVista('${k}')" aria-pressed="${S.vista===k}">${t}</button>`).join('');
    const marcas=S.vista==='total'?'':(m.marcas||[]).map((x,k)=>tarjetaMarca(x,u,k,rec)).join('')+
      (m.sinMarca?`<details class="rd-card rd-sin" open><summary><b>SIN MARCA</b><small>no se reparte entre las marcas</small></summary><div class="rd-in"><div class="rd-sec">MERMAS</div>${tablaMermas(m.sinMarca.mermas,u)}<div class="rd-sec">INSUMOS</div>${tablaInsumos(m.sinMarca.insumos.filter(x=>x[1]),u)}<div class="rd-sec">PARADAS</div>${tablaParadas(m.sinMarca.paradas,u)}</div></details>`:'');
    const total=S.vista==='marca'&&(m.marcas||[]).length>1?'':tarjetaTotal(m,u);
    const aviso=m.sinMarca||(m.avisosMarca||[]).length?`<div class="rd-aviso" role="status"><span>⚠ ${(m.avisosMarca||[]).map(u.esc).join(' · ')}</span>${rec.estadoRegistro!=='FINALIZADO'&&!rec.__combinado?`<button type="button" class="ap-btn ap-btn-o ap-btn-s" onclick="rdAsignar('${u.esc(rec.id)}')">Asignar marca</button>`:''}</div>`
      :`<div class="rd-ok">✓ Todas las mermas, insumos y paradas tienen marca.</div>`;
    const pf=m.paradasFuera||[];
    const fuera=pf.length?`<details class="rd-card rd-sin" open><summary><b>PARADAS DE AVANCE / CIERRE FUERA DEL REPORTE</b><small>${pf.length} · ${f0(pf.reduce((t,p)=>t+p.minutos,0))} min · no cambian los indicadores</small></summary><div class="rd-in"><p class="ap-mut" style="margin:0 0 6px">Se anotaron en Avance / Cierre pero no quedaron en ningún producto del reporte del supervisor. Si corresponden, asígnalas en el registro (Agregar paradas).</p>${tablaParadas(pf.map(p=>Object.assign({},p,{descripcion:p.descripcion+(p.equipo?' · '+p.equipo:''),tipo:p.tipo==='PROGRAMADA'?'P':'NP'})),u)}</div></details>`:'';
    const msg=S.msg?`<div class="ap-msg ap-msg-${S.msg.tipo==='error'?'error':'ok'}" role="status"><span>${u.esc(S.msg.texto)}</span></div>`:'';
    return `<div class="rd" id="rd-prev">${msg}
      <div class="rd-cab"><div><small>ASISTENTE › HISTORIAL › REPORTES</small><b>Previsualizar · ${u.esc(m.nombre)}</b><small>${u.esc(m.fechaTexto)} · ${turnoTxt()} · ${(m.marcas||[]).length} marca${(m.marcas||[]).length===1?'':'s'} · ${u.esc(m.estado)}</small></div><span class="rd-igual">igual al Excel</span></div>
      ${tabsL}${regs}<div class="rd-tabs">${tabs}</div>${marcas}${total}${aviso}${fuera}
      <div class="rd-pie"><button type="button" class="ap-btn ap-btn-excel" onclick="rdExcel()">Descargar Excel</button><button type="button" class="ap-btn" onclick="rdImagen()">Imagen WhatsApp</button>
        <button type="button" class="ap-btn ap-btn-o" onclick="rdCorregirAsistente()">✎ Mermas y saldos del Asistente</button></div>
      ${corregible(rec)?`<div class="rd-nota">Este reporte sigue <b>${u.esc(String(rec.estadoRegistro||'EN_REGISTRO').replace('_',' '))}</b>: puedes corregir aquí la producción de cada marca (✎ Corregir esta producción) o <a href="#" onclick="rdAsignar('${u.esc(rec.id)}');return false;">abrir el reporte completo</a>.</div>`:''}
      <div class="rd-nota">Se actualiza solo con los datos vivos. ✎ = lo que se corrige en el Asistente (mermas pendientes y saldos, con motivo). Lo demás se corrige donde nace (Nuevo registro, Agregar paradas, Paletas).</div></div>`;
  }
  function pintar(){
    const u=U();if(!u)return;estilos();
    const html=cuerpo();
    const cont=document.getElementById('rd-prev');
    if(cont&&cont.parentElement){const t=document.createElement('div');t.innerHTML=html;cont.replaceWith(t.firstElementChild);}
    else u.modal(`Reporte diario · ${u.esc(S.linea)} · ${u.esc(u.AP.fecha)}`,html,'ap-modal-xl');
  }
  /* tiempo real: si el modelo cambió (otra persona corrigió algo), se repinta */
  function vigilar(){
    clearInterval(S.reloj);
    S.firma=JSON.stringify(actual().m||null);
    S.reloj=setInterval(()=>{
      if(!document.getElementById('rd-prev')){clearInterval(S.reloj);S.reloj=null;return;}
      if(S.editar)return;   // no se repinta mientras se corrige (se perdería lo escrito)
      let f='';try{f=JSON.stringify(actual().m||null);}catch(_){return;}
      if(f!==S.firma){S.firma=f;S.msg={tipo:'ok',texto:'Actualizado con los últimos datos.'};pintar();setTimeout(()=>{S.msg=null;},4000);}
    },2500);
  }
  /* lineas: las marcadas en «Reportes del día» (83). Con varias, la vista tiene una pestaña por línea. */
  const fijarLineas=lineas=>{if(Array.isArray(lineas)&&lineas.length){S.lineas=lineas.slice();if(!S.lineas.includes(S.linea)){S.linea=S.lineas[0];S.id='';}}else if(!S.linea)S.linea='PET1';};
  W.rdPrevia=lineas=>{fijarLineas(lineas);S.editar='';if(Array.isArray(lineas)&&!lineas.length){avisar('error','Marca al menos una línea.');return;}S.msg=null;S.abiertas.clear();pintar();vigilar();};
  W.rdVerLinea=c=>{S.linea=c;S.id='';S.editar='';S.abiertas.clear();S.msg=null;pintar();S.firma=JSON.stringify(actual().m||null);};
  W.rdVista=v=>{S.vista=v;if(v!=='todas')S.abiertas.add('*');else S.abiertas.delete('*');pintar();};
  W.rdRegistro=id=>{S.id=id;S.abiertas.clear();pintar();S.firma=JSON.stringify(actual().m||null);};
  W.rdCorregir=clave=>{S.editar=clave||'';S.msg=null;if(clave)S.abiertas.add(clave);pintar();};
  W.rdGuardarCorreccion=async(id,indice,clave)=>{
    const caja=document.querySelector('[data-rd-edit="'+clave+'"]');if(!caja||S.guardando)return;
    const guardado=(typeof W.loadRecords==='function'?W.loadRecords():[]).find(r=>r&&r.id===id),q=(guardado&&Array.isArray(guardado.cuadros)&&guardado.cuadros[indice])||{},p=q.produccion||{};
    const cambios={};
    caja.querySelectorAll('[data-rdc]').forEach(el=>{const k=el.getAttribute('data-rdc'),v=el.value;
      const antes=k==='horaInicio'||k==='horaFin'?String(q[k]||''):num(p[k]);
      if(k==='horaInicio'||k==='horaFin'){if(String(v)!==antes)cambios[k]=v;}else if(v!==''&&num(v)!==antes)cambios[k]=v;});
    const motivo=((caja.querySelector('[data-rdc-motivo]')||{}).value||'').trim();
    if(!Object.keys(cambios).length){S.msg={tipo:'error',texto:'No cambiaste ningún dato.'};pintar();return;}
    S.guardando=true;pintar();
    // pintar() vuelve a dibujar el formulario: se reponen lo escrito y el motivo
    const caja2=document.querySelector('[data-rd-edit="'+clave+'"]');
    if(caja2){Object.keys(cambios).forEach(k=>{const el=caja2.querySelector('[data-rdc="'+k+'"]');if(el)el.value=cambios[k];});const mo=caja2.querySelector('[data-rdc-motivo]');if(mo)mo.value=motivo;}
    try{
      const r=await W.corregirCuadroReporteAbierto(id,indice,cambios,motivo);
      S.guardando=false;S.editar='';
      S.msg={tipo:'ok',texto:r.cambios?'Corrección guardada ('+r.detalle.map(d=>d.campo).join(', ')+'). El Excel y la imagen ya salen con los datos corregidos.':'No había cambios.'};
      pintar();S.firma=JSON.stringify(actual().m||null);
    }catch(e){
      S.guardando=false;S.msg={tipo:'error',texto:(e&&e.message)||String(e)};pintar();
      const c3=document.querySelector('[data-rd-edit="'+clave+'"]');
      if(c3){Object.keys(cambios).forEach(k=>{const el=c3.querySelector('[data-rdc="'+k+'"]');if(el)el.value=cambios[k];});const mo=c3.querySelector('[data-rdc-motivo]');if(mo)mo.value=motivo;}
    }
  };
  W.rdPlegar=(k,abierta)=>{if(abierta)S.abiertas.add(k);else S.abiertas.delete(k);};
  W.rdAsignar=id=>{if(typeof W.closeModal==='function')W.closeModal();if(typeof W.cargarReporteParaCorreccion==='function')W.cargarReporteParaCorreccion(id);};
  W.rdCorregirAsistente=()=>{const R=W.glacialAsistenteReportes;if(R&&R.SEL)R.SEL.lineas=[S.linea];if(typeof W.apRepCorregir==='function')W.apRepCorregir('lineas');};
  const avisar=(tipo,texto)=>{S.msg={tipo,texto};if(document.getElementById('rd-prev'))pintar();else{const u=U();if(u){u.AP.msg={tipo,texto};u.pintar();}}};
  /** Desde la tarjeta (lineas = las marcadas): un Excel por línea con reporte. Desde la vista: el de la línea que se ve. */
  W.rdExcel=async lineas=>{
    const lista=Array.isArray(lineas)?lineas:[S.linea];
    if(!lista.length)return avisar('error','Marca al menos una línea.');
    const hechos=[],sin=[];
    for(const c of lista){
      const rs=registros(c),rec=rs.length?recDe(rs):null;
      if(!rec){sin.push(c);continue;}
      try{const m=modeloDe(rec),nombre=RD().nombreArchivo(m,'xlsx');const b=await RX().blob(m,nombre);if(typeof W.descargarArchivo==='function')W.descargarArchivo(b,nombre);hechos.push(nombre);}
      catch(e){return avisar('error','No se pudo generar el Excel de '+c+': '+((e&&e.message)||e));}
    }
    avisar(hechos.length?'ok':'error',(hechos.length?'Excel generado: '+hechos.join(', ')+'.':'')+(sin.length?' Sin reporte en este día y turno: '+sin.join(', ')+'.':''));
  };
  W.rdImagen=async lineas=>{
    if(Array.isArray(lineas)){
      if(!lineas.length)return avisar('error','Marca al menos una línea.');
      if(lineas.length>1){fijarLineas(lineas);S.msg={tipo:'ok',texto:'Elige la línea y toca «Imagen WhatsApp»: la imagen es de una línea.'};S.abiertas.clear();pintar();vigilar();return;}
      fijarLineas(lineas);
    }
    const {m}=actual();if(!m)return avisar('error',`No hay reporte de ${S.linea} en este día y turno.`);
    try{await RD().compartir('png',m);}catch(e){avisar('error','No se pudo preparar la imagen: '+((e&&e.message)||e));}
  };
  W.glacialReporteDiarioAsistente={tarjeta,estado:S,actual,pintar,registros};
})(typeof window!=='undefined'?window:globalThis);
