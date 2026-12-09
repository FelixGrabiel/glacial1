/* =============================================================
   GLACIAL · PANEL DE ADMINISTRACIÓN · FERIADOS (09/12/2026)
   -------------------------------------------------------------
   Calendario que usa el Tareo (js/nucleo/02c-feriados.js): en un feriado, «Asistió» se guarda como «Feriado trabajado» en todas las áreas.
     · Los feriados nacionales vienen en el sistema (Jueves y Viernes Santo se calculan cada año). Aquí solo se pueden DESACTIVAR (si una ley cambia).
     · El Administrador agrega días no laborables por decreto, feriados regionales o días de la empresa, y los quita.
   Se guarda en adminConfig/feriados {dias:[{fecha,nombre,tipo}], quitados:[fecha]} con versión y motivo (113-admin-config.js; el servidor lo
   acepta desde glacial_78). Cada cambio deja su fila en la auditoría.
   Cargar después de 116-admin-etapa4.js.
   ============================================================= */
(function(){
  'use strict';
  if(typeof window==='undefined'||!window.document)return;
  const W=window,N=W.glacialAdminNucleo;
  const U=()=>W.glacialAdminUI,CF=()=>W.glacialAdminConfig,F=()=>W.glacialFeriados;
  if(!N||!U())return;
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const DIAS=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
  const TIPOS=[['no laborable','Día no laborable (decreto)'],['regional','Feriado regional'],['empresa','Día de la empresa']];
  const S={anio:0,nuevo:{fecha:'',nombre:'',tipo:'no laborable'},modal:null,msg:null,guardando:false,escuchando:false};
  const repintar=()=>{try{U().pintar();}catch(_){/* informativo */}};
  const hoy=()=>{try{return U().hoyLima();}catch(_){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}};
  const fechaTxt=f=>{const [y,m,d]=f.split('-').map(Number);return DIAS[new Date(y,m-1,d).getDay()]+' '+String(d).padStart(2,'0')+'/'+String(m).padStart(2,'0')+'/'+y;};
  const esFecha=f=>/^\d{4}-\d{2}-\d{2}$/.test(String(f||''));
  const docActual=()=>{const d=CF()&&CF().doc('feriados');return {dias:Array.isArray(d&&d.dias)?d.dias.slice():[],quitados:Array.isArray(d&&d.quitados)?d.quitados.slice():[]};};

  function arrancar(){
    if(S.escuchando)return;S.escuchando=true;
    try{if(CF()){CF().escuchar();CF().alCambiar(()=>repintar());}}catch(_){/* sin lectura */}
  }
  function html(){
    arrancar();
    if(!S.anio)S.anio=Number(hoy().slice(0,4))||new Date().getFullYear();
    const lista=F()?F().lista(S.anio):[];
    const nac=lista.filter(x=>x.origen==='nacional'),ad=lista.filter(x=>x.origen==='admin');
    const activos=nac.filter(x=>!x.desactivado).length;
    const h=hoy();
    const filas=lista.map(x=>{
      const pasado=x.fecha<h,tag=x.origen==='nacional'?(x.calculado?'Nacional · calculado':'Nacional'):'Agregado · '+esc(x.tipo);
      const acc=x.origen==='nacional'
        ?`<button type="button" class="adm-b" onclick="admFerPedir('${x.desactivado?'activar':'desactivar'}','${x.fecha}')">${x.desactivado?'Volver a activar':'Desactivar'}</button>`
        :`<button type="button" class="adm-b" onclick="admFerPedir('quitar','${x.fecha}')">Quitar</button>`;
      return `<tr style="${x.desactivado?'opacity:.55;text-decoration:line-through':''}${pasado?';color:#6b7a86':''}"><td>${fechaTxt(x.fecha)}</td><td>${esc(x.nombre)}</td><td><span class="adm-mut" style="border:1px solid #d9e4ee;border-radius:6px;padding:1px 6px;font-size:12px">${tag}</span></td><td style="text-align:right">${acc}</td></tr>`;
    }).join('');
    const n=S.nuevo;
    return `${S.msg?`<div class="adm-msg ${S.msg.t}" role="status">${esc(S.msg.x)}</div>`:''}
      <div class="adm-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2 style="margin:0">Feriados ${S.anio} · ${activos} nacionales${ad.length?' + '+ad.length+' agregado'+(ad.length===1?'':'s'):''}</h2>
        <div style="display:flex;gap:6px"><button type="button" class="adm-b" onclick="admFerAnio(-1)">← ${S.anio-1}</button><button type="button" class="adm-b" onclick="admFerAnio(1)">${S.anio+1} →</button></div></div>
        <p class="adm-mut">En estos días el Tareo guarda «Feriado trabajado» en vez de «Asistió» (Producción, Maquinistas y Mantenimiento); sus horas extras se calculan igual que un día normal y las horas del feriado se muestran aparte como dato. Los nacionales vienen en el sistema; Semana Santa se calcula sola cada año.</p>
        <div class="adm-caja"><table class="adm-t"><thead><tr><th>Fecha</th><th>Feriado</th><th>Origen</th><th></th></tr></thead><tbody>${filas||'<tr><td colspan="4">Sin feriados.</td></tr>'}</tbody></table></div></div>
      <div class="adm-card"><h2>Agregar día no laborable o regional</h2>
        <div class="adm-grid"><label>Fecha<input type="date" value="${esc(n.fecha)}" onchange="admFerNuevo('fecha',this.value)"></label>
          <label>Nombre<input maxlength="80" value="${esc(n.nombre)}" placeholder="Ej.: Día no laborable (D.S. …)" oninput="admFerNuevo('nombre',this.value)"></label>
          <label>Tipo<select onchange="admFerNuevo('tipo',this.value)">${TIPOS.map(([v,t])=>`<option value="${v}" ${n.tipo===v?'selected':''}>${t}</option>`).join('')}</select></label></div>
        <div style="display:flex;justify-content:flex-end;margin-top:10px"><button type="button" class="adm-b p" onclick="admFerPedir('agregar')">+ Agregar</button></div>
        <p class="adm-mut" style="margin-top:8px">La cuenta compartida de Mantenimiento no lee esta configuración: allí valen solo los feriados nacionales.</p></div>
      ${S.modal?`<div class="adm-mod" role="dialog" aria-modal="true"><div><h2 style="margin:0 0 6px">${esc(S.modal.titulo)}</h2>
        <label style="display:grid;gap:4px;font-weight:700;margin-top:8px">Motivo (obligatorio, mínimo ${N.MOTIVO_MIN} caracteres)<textarea maxlength="300" oninput="admFerMotivo(this.value)">${esc(S.modal.motivo||'')}</textarea></label>
        ${S.modal.error?`<div class="adm-msg e" role="alert" style="margin-top:8px">${esc(S.modal.error)}</div>`:''}
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px"><button type="button" class="adm-b" onclick="admFerCerrar()" ${S.guardando?'disabled':''}>Cancelar</button><button type="button" class="adm-b p" onclick="admFerGuardar()" ${S.guardando?'disabled':''}>${S.guardando?'Guardando…':'Guardar'}</button></div></div></div>`:''}`;
  }
  W.admFerAnio=d=>{S.anio+=d;S.msg=null;repintar();};
  W.admFerNuevo=(k,v)=>{S.nuevo[k]=v;};
  W.admFerMotivo=v=>{if(S.modal)S.modal.motivo=v;};
  W.admFerCerrar=()=>{if(S.guardando)return;S.modal=null;repintar();};
  W.admFerPedir=(accion,fecha)=>{
    S.msg=null;
    if(accion==='agregar'){
      const n=S.nuevo;
      if(!esFecha(n.fecha)){S.msg={t:'e',x:'Elige la fecha.'};repintar();return;}
      if(String(n.nombre||'').trim().length<3){S.msg={t:'e',x:'Escribe el nombre del día (mínimo 3 caracteres).'};repintar();return;}
      const ya=F()&&F().de(n.fecha);
      if(ya){S.msg={t:'e',x:'El '+fechaTxt(n.fecha)+' ya es feriado: '+ya.nombre+'.'};repintar();return;}
      S.modal={accion,fecha:n.fecha,titulo:'Agregar '+fechaTxt(n.fecha)+' · '+String(n.nombre).trim(),motivo:''};
    }else{
      const x=(F()?F().lista(Number(String(fecha).slice(0,4))):[]).find(y=>y.fecha===fecha&&(accion==='quitar'?y.origen==='admin':y.origen==='nacional'));
      if(!x)return;
      S.modal={accion,fecha,titulo:(accion==='quitar'?'Quitar ':accion==='desactivar'?'Desactivar ':'Volver a activar ')+fechaTxt(fecha)+' · '+x.nombre,motivo:''};
    }
    repintar();
  };
  W.admFerGuardar=async()=>{
    const m=S.modal;if(!m||S.guardando)return;
    const e=N.validarMotivo(m.motivo);if(e.length){m.error=e.join(' ');repintar();return;}
    const antes=docActual(),d=docActual();
    if(m.accion==='agregar'){const n=S.nuevo;d.dias.push({fecha:n.fecha,nombre:String(n.nombre).trim().slice(0,80),tipo:n.tipo});d.dias.sort((a,b)=>a.fecha<b.fecha?-1:1);}
    else if(m.accion==='quitar')d.dias=d.dias.filter(x=>x.fecha!==m.fecha);
    else if(m.accion==='desactivar'){if(!d.quitados.includes(m.fecha))d.quitados.push(m.fecha);d.quitados.sort();}
    else d.quitados=d.quitados.filter(f=>f!==m.fecha);
    S.guardando=true;m.error='';repintar();
    try{
      const r=await CF().guardar('feriados',d,m.motivo,CF().version('feriados'),{modulo:'Feriados',accion:m.titulo,antes,despues:d});
      if(!r.ok)throw new Error(r.msg);
      S.modal=null;S.msg={t:'k',x:'Guardado. El Tareo de todas las áreas lo usa en segundos.'+(r.auditoriaPendiente?' Atención: no se pudo registrar la auditoría.':'')};
      if(m.accion==='agregar')S.nuevo={fecha:'',nombre:'',tipo:'no laborable'};
    }catch(err){m.error=(err&&err.message)||String(err);}
    S.guardando=false;repintar();
  };
  U().registrar('feriados',{html});
  { const irOriginal=W.admIr; if(typeof irOriginal==='function')W.admIr=function(){S.modal=null;S.msg=null;return irOriginal.apply(this,arguments);}; }
})();
