/* =============================================================
   GLACIAL · ADMINISTRACIÓN › MERMAS Y CONSUMOS › «MERMAS POR LÍNEA» (parte B del rediseño, 30/11/2026)
   -------------------------------------------------------------
   Diseño del dueño («Mermas · PET1»): por línea, los componentes de merma del Registro en su orden, cómo se pesan
   (kg → unidades, unidades → kg, gramaje de la preforma del cuadro) y el peso por unidad, editable, con una PRUEBA en vivo
   («2.5 kg → antes 1,866 tapas · ahora 1,923») y el % de unidades que cambia.
   · Usa las MISMAS conversiones del Registro (apParametros/conversiones · 95-conversiones.js: planCambio / guardarCambio):
     cada cambio vale desde «Rige desde»; los reportes de fechas anteriores conservan su conversión.
   · Varios cambios se guardan juntos con una fecha y un motivo; «Aplicar también a …» copia el mismo valor a otras líneas
     que tienen ese componente con la misma forma de pesarse.
   · No cambia el orden ni la lista de componentes del Registro (siguen en el código, obtenerItemsMerma): eso queda para un paso aparte.
   Cargar después de 114b-admin-receta.js.
   ============================================================= */
(function(global){
  'use strict';
  const num=v=>{const n=Number(String(v==null?'':v).replace(',','.'));return Number.isFinite(n)?n:NaN;};
  const red=n=>Number(Number(n).toPrecision(12));

  /* ---------- núcleo puro (node): recibe el núcleo de conversiones (95) ---------- */
  /** Cómo se muestra y edita un componente: {modo, etiqueta, unidadValor, valor, prueba:{cantidad, entrada, salida}}. */
  function forma(C,cfg,item){
    const t=C.tipoDe(cfg),esRollo=t==='PESO_A_UND'&&cfg&&typeof cfg==='object'&&cfg.decimales!==undefined;
    if(!t)return {modo:'NINGUNA',texto:'Sin conversión'};
    if(t==='GRAMAJE')return {modo:'GRAMAJE',texto:'Se ingresa en kg · 1 '+singular(item)+' = gramaje de la preforma del turno',editable:false};
    if(esRollo)return {modo:'ROLLO',texto:'Se ingresa en kg · resultado en rollos ('+cfg.decimales+' decimales)',pre:'1 rollo =',unidad:'kg',valor:red(C.gramosPorUnidad(cfg)/1000),editable:true,prueba:{cantidad:56,entrada:'kg',salida:'rollos'}};
    if(t==='PESO_A_UND')return {modo:'GRAMOS',texto:'Se ingresa en kg',pre:'1 und =',unidad:'g',valor:red(C.gramosPorUnidad(cfg)),editable:true,prueba:{cantidad:2.5,entrada:'kg',salida:plural(item)}};
    if(t==='UND_A_PESO')return {modo:'UND_KG',texto:'Se ingresa en unidades · el sistema calcula el peso',pre:'1 und =',unidad:'g',valor:red(C.gramosPorUnidad(cfg)),editable:true,prueba:{cantidad:100,entrada:'und',salida:'kg'}};
    if(t==='FACTOR_PESO')return {modo:'FACTOR',texto:'Se ingresa en kg · el sistema corrige el peso',pre:'1 kg =',unidad:'kg',valor:red(cfg.factor),editable:true,prueba:{cantidad:10,entrada:'kg',salida:'kg'}};
    return {modo:'NINGUNA',texto:'—'};
  }
  const singular=i=>/^bot/i.test(i)?'botella':/^prefor/i.test(i)?'preforma':/^bid/i.test(i)?'bidón':'unidad';
  const plural=i=>{const t=String(i||'').toLowerCase();return /tapa/.test(t)?'tapas':/etiqueta/.test(t)?'etiquetas':/asa/.test(t)?'asas':/bid/.test(t)?'bidones':/prefor/.test(t)?'preformas':'und';};
  /** Valor que espera planCambio (95): gramos por unidad, o el factor (kg corregido por kg ingresado). */
  function valorParaGuardar(f,valor){return f.modo==='ROLLO'?red(valor*1000):red(valor);}
  /** Prueba en vivo con la MISMA fórmula del Registro (95 · calcular). */
  function prueba(C,cfg,f,nuevo){
    if(!f.prueba)return null;
    const r4=n=>Math.round(Number(n)*10000)/10000;   // 100 × 0.56 = 56.00000000000001 → 56
    const antes=r4(C.calcular(cfg,f.prueba.cantidad).valor),despues=r4(C.calcular(C.conValor(cfg,valorParaGuardar(f,nuevo)),f.prueba.cantidad).valor);
    return {cantidad:f.prueba.cantidad,entrada:f.prueba.entrada,salida:f.prueba.salida,antes,despues,pct:antes>0?(despues-antes)/antes*100:null};
  }
  /** Líneas a las que se puede copiar el mismo valor: tienen el componente con la misma forma de pesarse (y no es la misma línea). */
  function lineasCompatibles(C,lista,lineas,linea,item,fecha){
    const base=C.vigenteEntrada(lista,linea,item,fecha);if(!base)return [];
    const fb=forma(C,base.config,item);
    return lineas.filter(l=>l!==linea).filter(l=>{const e=C.vigenteEntrada(lista,l,item,fecha);return e&&forma(C,e.config,item).modo===fb.modo&&e.unidad===base.unidad;});
  }
  /** Merma real de los últimos días por componente (Registro: cuadros[].mermas[].unidades / produccion.efectiva). pct = unidades de merma ÷ producción × 100.
      Los componentes que se miden solo en kg (polietileno, factor de peso) muestran los kg, sin %. */
  function mermaReal(registros,linea,desde,items){
    let prod=0;const m=new Map(items.map(i=>[i,{item:i,und:0,kg:0}]));
    (registros||[]).forEach(r=>{
      if(!r||r.linea!==linea||String(r.fecha||'')<desde||r.eliminado)return;
      (Array.isArray(r.cuadros)?r.cuadros:[]).forEach(c=>{
        prod+=Number(c&&c.produccion&&c.produccion.efectiva)||0;
        (Array.isArray(c&&c.mermas)?c.mermas:[]).forEach(x=>{const o=m.get(x&&x.item);if(!o)return;o.und+=Number(x.unidades)||0;o.kg+=Number(x.peso)||0;});
      });
    });
    return {produccion:prod,filas:[...m.values()].map(o=>Object.assign(o,{pct:prod>0&&o.und>0?o.und/prod*100:(prod>0?0:null)}))};
  }
  /** ok (< 80 % del máximo) · cerca (80–100 %) · pasa (> máximo) · sin (sin máximo o sin datos). */
  function estadoTol(pct,max){if(pct===null||!(Number(max)>0))return 'sin';return pct>max?'pasa':pct>=0.8*max?'cerca':'ok';}
  const NUCLEO={forma,valorParaGuardar,prueba,lineasCompatibles,mermaReal,estadoTol};
  if(typeof module!=='undefined'&&module.exports){module.exports=NUCLEO;}
  if(typeof window==='undefined'||!window.document){global.glacialAdminMermasNucleo=NUCLEO;return;}

  /* ---------- pantalla ---------- */
  const W=window;
  const U=()=>W.glacialAdminUI,DA=()=>W.glacialAdminDatos,AN2=()=>W.glacialAdminNucleo,CN=()=>W.GlacialConversionesNucleo,CV=()=>W.glacialConversiones;
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=(n,d)=>{const x=Number(n);return Number.isFinite(x)?x.toLocaleString('es-PE',{maximumFractionDigits:d===undefined?3:d}):'—';};
  const hoy=()=>{try{return CV().panel.hoy();}catch(_){try{return U().hoyLima();}catch(__){return '';}}};
  const manana=h=>{const [y,m,d]=String(h).split('-').map(Number);const t=new Date(Date.UTC(y,m-1,d+1));const p=n=>String(n).padStart(2,'0');return t.getUTCFullYear()+'-'+p(t.getUTCMonth()+1)+'-'+p(t.getUTCDate());};
  const S={linea:'PET1',cambios:{},prueba:{},modal:null,guardando:false,msg:null,tolEdit:null,tolModal:null};
  const repintar=()=>{try{if(typeof state!=='undefined'&&state.currentTab==='asistente'&&W.glacialAsistentePantalla){W.glacialAsistentePantalla.pintar();return;}U().pintar();}catch(_){/* informativo */}};
  const lista=()=>{try{return CV().lista();}catch(_){return [];}};
  const items=l=>{try{return typeof obtenerItemsMerma==='function'?obtenerItemsMerma(l):[];}catch(_){return [];}};
  function filas(){
    const C=CN(),L=lista(),f=hoy();
    return items(S.linea).map(item=>{const e=C.vigenteEntrada(L,S.linea,item,f);return {item,entrada:e,forma:e?forma(C,e.config,item):{modo:'NINGUNA',texto:'Sin conversión: el Registro lo guarda tal cual se escribe'}};});
  }

  function estilos(){
    try{if(W.glacialAdminReceta&&W.glacialAdminReceta.estilos)W.glacialAdminReceta.estilos();}catch(_){/* estilos base de 114b */}
    if(document.getElementById('mr-estilos'))return;
    const s=document.createElement('style');s.id='mr-estilos';
    s.textContent=`.mr-fila{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 10px;align-items:center;padding:12px 0;border-bottom:1px solid #eef2f6}.mr-fila:last-child{border-bottom:0}.mr-fila.cambio{background:#f4f9ff;margin:0 -16px;padding:12px 16px}
.mr-n{font-weight:800;color:#13263a;font-size:16px}.mr-det{grid-column:1/-1;font-size:13px;color:#587087}.mr-det b.up{color:#b91c1c}.mr-det b.dn{color:#15803d}.mr-chip{display:inline-block;font-size:12px;font-weight:800;border-radius:8px;padding:3px 9px;background:#eef2f6;color:#4b5d6e;white-space:nowrap}
.mr-v{display:flex;align-items:center;gap:6px;justify-content:flex-end}.mr-v input{width:110px;min-height:44px;border-radius:12px;border:1px solid #cfdbe5;text-align:right;font:inherit;font-weight:800;font-size:16px;padding:0 10px}.mr-fila.cambio .mr-v input{border:2px solid #2563eb;background:#eef5ff}.mr-v small{color:#587087}
.mr-prueba{grid-column:1/-1;background:#eef5ff;border:1px solid #bfdcf3;border-radius:12px;padding:10px 12px;color:#0b3a73;font-size:14px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}.mr-prueba input{width:70px;min-height:34px;border-radius:8px;border:1px solid #bfdcf3;text-align:right;font:inherit;font-weight:700;padding:0 6px}
.mr-tol{padding:10px 0;border-bottom:1px solid #eef2f6;display:grid;gap:6px}.mr-tol:last-of-type{border-bottom:0}.mr-tol-c{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:15px;align-items:center}.mr-bar{height:10px;border-radius:99px;background:#eef2f6;overflow:hidden}.mr-bar i{display:block;height:100%;border-radius:99px}
.mr-aviso{background:#f2f6f9;border-radius:12px;padding:10px 12px;font-size:13px;color:#587087;margin-top:10px}
/* En el Asistente sus estilos estiran los campos a todo el ancho: aquí se fijan. */
.mr-v input{width:110px!important;flex:0 0 auto!important;max-width:110px}.mr-v small{white-space:nowrap}.mr-prueba input{width:70px!important;flex:0 0 auto!important;max-width:70px}
@media(max-width:560px){.mr-fila{grid-template-columns:minmax(0,1fr)}.mr-v{justify-content:flex-start}}`;
    document.head.appendChild(s);
  }
  function filaHtml(r){
    const f=r.forma,c=S.cambios[r.item],edit=f.editable&&puedeEditar();
    let det=esc(f.texto);
    const nuevo=c?num(c.valor):NaN;
    if(c&&r.entrada&&Number.isFinite(nuevo)&&nuevo>0){const p=prueba(CN(),r.entrada.config,f,nuevo);det+=` · antes ${fmt(f.valor)} ${esc(f.unidad)}`+(p&&p.pct!==null?` · <b class="${p.pct>0?'up':'dn'}">${p.pct>0?'+':''}${fmt(p.pct,1)} % ${f.modo==='GRAMOS'||f.modo==='ROLLO'?'unidades':'peso'}</b>`:'');}
    const val=c?c.valor:String(f.valor===undefined?'':f.valor);
    const derecha=f.modo==='GRAMAJE'?'<span class="mr-chip">gramaje del cuadro</span>':f.editable?`<div class="mr-v"><small>${esc(f.pre)}</small><input inputmode="decimal" value="${esc(val)}" data-mr-k="${esc(r.item)}" aria-label="${esc(r.item)}" ${edit?'':'disabled'}><small>${esc(f.unidad)}</small></div>`:'<span class="mr-chip">sin conversión</span>';
    const pr=c&&f.prueba&&Number.isFinite(nuevo)&&nuevo>0?pruebaHtml(r,nuevo):'';
    return `<div class="mr-fila ${c?'cambio':''}" data-mr-fila="${esc(r.item)}"><div class="mr-n">${esc(r.item)}</div>${derecha}<div class="mr-det" data-mr-det="${esc(r.item)}">${det}</div>${pr}</div>`;
  }
  function pruebaHtml(r,nuevo){
    const f=r.forma,cant=num(S.prueba[r.item]),q=Object.assign({},f,{prueba:Object.assign({},f.prueba,{cantidad:Number.isFinite(cant)&&cant>0?cant:f.prueba.cantidad})});
    const p=prueba(CN(),r.entrada.config,q,nuevo);if(!p)return '';
    const d=p.salida==='kg'||p.salida==='rollos'?2:0;
    return `<div class="mr-prueba" data-mr-prueba="${esc(r.item)}">🧮 Prueba: <input inputmode="decimal" value="${esc(String(p.cantidad))}" data-mr-p="${esc(r.item)}" aria-label="Cantidad de prueba"> ${esc(p.entrada)} → antes ${fmt(p.antes,d)} ${esc(p.salida)} · <b>ahora ${fmt(p.despues,d)} ${esc(p.salida)}</b></div>`;
  }
  const puedeEditar=()=>{try{return !W.glacialAsistenteDatos||W.glacialAsistenteDatos.puede('gestionarFactores');}catch(_){return true;}};
  function html(){
    estilos();
    try{if(CV()&&!CV().listo())CV().escuchar();}catch(_){/* sin lectura */}
    const fs=filas(),n=Object.keys(S.cambios).length;
    return `${global.glacialGuia?`<div style="display:flex;justify-content:flex-end;margin-bottom:8px">${global.glacialGuia.boton('asistente')}</div>`:''}${S.msg?`<div class="adm-msg ${S.msg.t}" role="status">${esc(S.msg.x)}</div>`:''}
      <div class="rc-chips" role="tablist">${AN2().LINEAS.map(l=>`<button type="button" role="tab" aria-selected="${l===S.linea}" class="rc-chip ${l===S.linea?'on':''}" data-mr-linea="${l}">${l}</button>`).join('')}</div>
      <div class="rc-card"><h3>Componentes de merma de ${esc(S.linea)} (${fs.length})</h3><p class="rc-sub">Cómo se pesa cada componente en el Registro y cuánto pesa una unidad</p>
        ${fs.map(filaHtml).join('')||'<p class="rc-sub">Esta línea no tiene componentes de merma.</p>'}
        <div class="mr-aviso">El orden y la lista de componentes son los del Registro de producción. Agregar, quitar u ordenar componentes es un paso aparte.</div></div>
      ${tolHtml(fs)}
      <div class="rc-barra" id="mr-barra" ${n?'':'hidden'}><p id="mr-cuenta">${n} ${n===1?'cambio':'cambios'} sin guardar · se guardan juntos con una fecha y un motivo</p>
        <div class="rc-bot"><button type="button" data-mr-descartar="1">Descartar</button><button type="button" class="p" data-mr-revisar="1">Revisar y guardar (${n})</button></div></div>
      ${S.modal?modalHtml():''}${S.tolModal?tolModalHtml():''}`;
  }

  /* ---------- tolerancia de merma (parte C): real de los últimos 30 días contra el máximo de cada componente ---------- */
  const CF=()=>W.glacialAdminConfig;
  const DIAS=30;
  const desde30=()=>{const [y,m,d]=String(hoy()).split('-').map(Number);const t=new Date(Date.UTC(y,m-1,d-DIAS));const p=n=>String(n).padStart(2,'0');return t.getUTCFullYear()+'-'+p(t.getUTCMonth()+1)+'-'+p(t.getUTCDate());};
  // Los máximos se guardan en adminConfig (solo el Administrador escribe ahí); en el Asistente los demás los ven sin botón.
  const puedeTol=()=>{try{return !!(DA()&&DA().puede());}catch(_){return false;}};
  const maximos=l=>{try{const d=CF()&&CF().doc('tolerancias');return (d&&d.lineas&&d.lineas[l]&&d.lineas[l].componentes)||{};}catch(_){return {};}};
  function tolHtml(fs){
    let regs=[];try{regs=typeof loadRecords==='function'?loadRecords():[];}catch(_){regs=[];}
    const R=mermaReal(regs,S.linea,desde30(),fs.map(r=>r.item)),mx=maximos(S.linea),ed=S.tolEdit,col={ok:'#22c55e',cerca:'#f59e0b',pasa:'#ef4444',sin:'#94a3b8'};
    const filasT=R.filas.map(o=>{
      const f=(fs.find(r=>r.item===o.item)||{}).forma||{},soloKg=f.modo==='ROLLO'||f.modo==='FACTOR',max=Number(mx[o.item]),est=soloKg?'sin':estadoTol(o.pct,max);
      const ancho=soloKg||o.pct===null?0:max>0?Math.min(100,o.pct/max*100):Math.min(100,o.pct*20);
      const valor=soloKg?`${fmt(o.kg,1)} kg`:o.pct===null?'sin datos':`${fmt(o.pct,2)} %`;
      const lim=ed?`<label style="font-size:13px;color:#587087">máx <input inputmode="decimal" data-mr-max="${esc(o.item)}" value="${esc(ed[o.item]===undefined?(mx[o.item]===undefined?'':mx[o.item]):ed[o.item])}" style="width:70px;min-height:36px;text-align:right" ${soloKg?'disabled':''}> %</label>`:(max>0?`<span style="color:#587087"> / máx ${fmt(max,2)} %</span>`:soloKg?'':'<span style="color:#94a3b8"> · sin máximo</span>');
      return `<div class="mr-tol"><div class="mr-tol-c"><span>${esc(o.item)}</span><span><b style="color:${est==='pasa'?'#b91c1c':'#13263a'}">${valor}</b>${lim}</span></div>${soloKg?'<small style="color:#587087">se mide en kg</small>':`<div class="mr-bar"><i style="width:${ancho.toFixed(1)}%;background:${col[est]}"></i></div>`}</div>`;}).join('');
    return `<div class="rc-card" style="margin-top:12px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap"><h3>Tolerancia de merma</h3><span class="rc-sub">últimos ${DIAS} días · ${fmt(R.produccion,0)} und producidas</span></div>
      <p class="rc-sub">Merma real del Registro (unidades de merma ÷ unidades producidas) frente al máximo aceptable de cada componente.</p>${filasT}
      ${puedeTol()?(ed?`<div class="rc-bot" style="margin-top:10px"><button type="button" data-mr-tolcancelar="1">Cancelar</button><button type="button" class="p" data-mr-tolrevisar="1">Guardar máximos</button></div>`:'<div style="margin-top:10px"><button type="button" class="adm-b" data-mr-toleditar="1">Editar máximos</button></div>'):''}</div>`;
  }
  function tolModalHtml(){
    const m=S.tolModal;
    return `<div class="adm-mod" id="mr-tolmod" role="dialog" aria-modal="true"><div style="max-width:520px"><small style="color:#587087;letter-spacing:.04em">TOLERANCIA DE MERMA · ${esc(S.linea)}</small><h2 style="margin:2px 0 8px">Guardar máximos</h2>
      <div class="rc-cl">${Object.keys(m.nuevos).map(i=>`<div class="rc-cb"><b>${esc(i)}</b><span>${m.antes[i]===undefined?'—':fmt(m.antes[i],2)+' %'} → <b>${m.nuevos[i]===null?'sin máximo':fmt(m.nuevos[i],2)+' %'}</b></span></div>`).join('')}</div>
      <label style="display:grid;gap:4px;font-weight:600;margin-top:10px">Motivo (obligatorio)<textarea data-mr-tm="motivo" maxlength="300" placeholder="Ej.: meta acordada con Producción para diciembre">${esc(m.motivo)}</textarea></label>
      <div class="rc-info">Vale desde ahora. Las demás líneas y las otras tolerancias no cambian.</div>
      ${m.error?`<div class="adm-msg e" style="margin-top:8px">${esc(m.error)}</div>`:''}
      <div class="rc-bot" style="margin-top:10px"><button type="button" data-mr-tolvolver="1" ${S.guardando?'disabled':''}>Volver</button><button type="button" class="p" data-mr-tolguardar="1" ${S.guardando?'disabled':''}>${S.guardando?'Guardando…':'Guardar'}</button></div></div></div>`;
  }
  async function guardarTol(){
    const m=S.tolModal,e=AN2().validarMotivo(m.motivo);
    const v=document.getElementById('mr-tolmod');const repM=()=>{const x=document.getElementById('mr-tolmod');if(x){const t=document.createElement('div');t.innerHTML=tolModalHtml();x.replaceWith(t.firstElementChild);}};
    if(e.length){m.error=e.join(' ');repM();return;}
    const doc=(CF()&&CF().doc('tolerancias'))||{},lineas=JSON.parse(JSON.stringify(doc.lineas||{})),x=lineas[S.linea]||(lineas[S.linea]={});
    const comp=Object.assign({},x.componentes||{});Object.keys(m.nuevos).forEach(i=>{if(m.nuevos[i]===null)delete comp[i];else comp[i]=m.nuevos[i];});
    x.componentes=comp;
    const norm=AN2().normalizarTolerancias(lineas);
    S.guardando=true;m.error='';repM();
    const r=await CF().guardar('tolerancias',{lineas:norm},m.motivo,CF().version('tolerancias'),{modulo:'Mermas y consumos',accion:'Cambió los máximos de merma de '+S.linea,antes:m.antes,despues:m.nuevos});
    S.guardando=false;
    if(!r||!r.ok){m.error=(r&&r.msg)||'No se pudo guardar.';repM();return;}
    S.tolModal=null;S.tolEdit=null;S.msg={t:'k',x:'Máximos de merma de '+S.linea+' guardados.'};const a=document.activeElement;if(a&&a.blur)a.blur();repintar();
  }
  /* ---------- confirmación ---------- */
  function modalHtml(){
    const m=S.modal,C=CN(),L=lista(),f=hoy(),fsm=filas().filter(r=>S.cambios[r.item]);
    const filasT=fsm.map(r=>{const nuevo=num(S.cambios[r.item].valor),p=prueba(C,r.entrada.config,r.forma,nuevo);
      return `<div class="rc-cb"><div><b>${esc(r.item)}</b><small>${esc(r.forma.pre)} … ${esc(r.forma.unidad)}</small></div><div class="rc-cv"><span>${fmt(r.forma.valor)} → <b>${fmt(nuevo)} ${esc(r.forma.unidad)}</b></span>${p&&p.pct!==null?`<b style="color:${p.pct>0?'#b91c1c':'#15803d'}">${p.pct>0?'+':''}${fmt(p.pct,1)} %</b>`:''}</div></div>`;}).join('');
    const otras=[...new Set(fsm.flatMap(r=>lineasCompatibles(C,L,AN2().LINEAS,S.linea,r.item,f)))];
    return `<div class="adm-mod" id="mr-mod" role="dialog" aria-modal="true"><div style="max-width:560px">
      <small style="color:#587087;letter-spacing:.04em">CONFIRMAR CAMBIOS · MERMAS ${esc(S.linea)}</small><h2 style="margin:2px 0 8px">${fsm.length} ${fsm.length===1?'cambio':'cambios'}</h2>
      <div class="rc-cl"><div class="rc-ch"><span>Componente</span><span>Antes → nuevo · unidades</span></div>${filasT}</div>
      <label style="display:grid;gap:4px;font-weight:600;margin-top:10px">Rige desde<input type="date" data-mr-m="desde" value="${esc(m.desde)}" min="${esc(f)}" style="min-height:44px"></label>
      ${otras.length?`<div class="rc-ap"><b>Aplicar también a:</b>${otras.map(l=>`<label><input type="checkbox" data-mr-otra="${l}" ${m.otras.includes(l)?'checked':''}> ${l} <small style="color:#587087">(mismo componente y misma forma de pesarse)</small></label>`).join('')}</div>`:''}
      <label style="display:grid;gap:4px;font-weight:600;margin-top:8px">Motivo (obligatorio)<textarea data-mr-m="motivo" maxlength="300" placeholder="Ej.: nuevo proveedor de tapas, se pesaron 100 tapas">${esc(m.motivo)}</textarea></label>
      <div class="rc-info">Los reportes <b>antes del ${esc(String(m.desde).split('-').reverse().join('/'))}</b> conservan su conversión. Desde esa fecha, el Registro calcula las unidades de merma con el nuevo peso.</div>
      ${m.error?`<div class="adm-msg e" style="margin-top:8px">${esc(m.error)}</div>`:''}
      <div class="rc-bot" style="margin-top:10px"><button type="button" data-mr-volver="1" ${S.guardando?'disabled':''}>Volver</button><button type="button" class="p" data-mr-guardar="1" ${S.guardando?'disabled':''}>${S.guardando?'Guardando…':'Guardar versión'}</button></div></div></div>`;
  }
  function repintarModal(){
    const v=document.getElementById('mr-mod');if(!v||!S.modal){repintar();return;}
    const a=document.activeElement,id=a&&a.getAttribute&&(a.getAttribute('data-mr-m')||(a.getAttribute('data-mr-otra')?'o:'+a.getAttribute('data-mr-otra'):'')),pos=a&&typeof a.selectionStart==='number'?a.selectionStart:null;
    const tmp=document.createElement('div');tmp.innerHTML=modalHtml();v.replaceWith(tmp.firstElementChild);
    if(id){const n=id.startsWith('o:')?document.querySelector(`[data-mr-otra="${id.slice(2)}"]`):document.querySelector(`[data-mr-m="${id}"]`);if(n){n.focus();if(pos!==null)try{n.setSelectionRange(pos,pos);}catch(_){}}}
  }
  const esperarVersion=async(antes)=>{for(let i=0;i<50;i++){try{if(CV().panel.version()>antes)return;}catch(_){return;}await new Promise(r=>setTimeout(r,100));}};
  async function guardar(){
    const m=S.modal,fsm=filas().filter(r=>S.cambios[r.item]);
    const e=AN2().validarMotivo(m.motivo);if(e.length){m.error=e.join(' ');repintarModal();return;}
    if(!m.desde||m.desde<hoy()){m.error='«Rige desde» no puede ser anterior a hoy: los reportes pasados conservan su conversión.';repintarModal();return;}
    for(const r of fsm){const v=num(S.cambios[r.item].valor);if(!(v>0)){m.error='Valor no válido para '+r.item+'.';repintarModal();return;}}
    S.guardando=true;m.error='';repintarModal();
    let hechos=0;
    try{
      for(const r of fsm){
        const otras=lineasCompatibles(CN(),lista(),AN2().LINEAS,S.linea,r.item,hoy()).filter(l=>m.otras.includes(l));
        const antes=CV().panel.version();
        await CV().panel.guardarCambio({item:r.item,lineas:[S.linea,...otras],valor:valorParaGuardar(r.forma,num(S.cambios[r.item].valor)),unidad:r.entrada.unidad,vigenteDesde:m.desde,motivo:m.motivo});
        hechos++;await esperarVersion(antes);
      }
      try{await DA().registrar([{modulo:'Mermas y consumos',accion:'Cambió el peso de merma de '+fsm.map(r=>r.item).join(', ')+' en '+[S.linea,...m.otras].join(', '),
        antes:fsm.map(r=>({item:r.item,valor:r.forma.valor,unidad:r.forma.unidad})),despues:fsm.map(r=>({item:r.item,valor:num(S.cambios[r.item].valor),desde:m.desde})),motivo:m.motivo}]);}catch(_){/* cola de reintento */}
      S.cambios={};S.prueba={};S.modal=null;S.msg={t:'k',x:'Mermas guardadas: '+hechos+' '+(hechos===1?'componente':'componentes')+' desde el '+m.desde.split('-').reverse().join('/')+'. Los reportes anteriores conservan su conversión.'};
    }catch(err){m.error=(hechos?'Se guardaron '+hechos+' de '+fsm.length+'. ':'')+((err&&err.message)||String(err));}
    S.guardando=false;if(S.modal)repintarModal();else{const a=document.activeElement;if(a&&a.blur)a.blur();repintar();}
  }

  /* ---------- eventos ---------- */
  function actualizarFila(item){
    const r=filas().find(x=>x.item===item),el=document.querySelector(`[data-mr-fila="${CSS.escape(item)}"]`);
    if(r&&el){const a=document.activeElement,k=a&&a.getAttribute&&(a.getAttribute('data-mr-k')?'k':a.getAttribute('data-mr-p')?'p':''),pos=a&&typeof a.selectionStart==='number'?a.selectionStart:null;
      const tmp=document.createElement('div');tmp.innerHTML=filaHtml(r);el.replaceWith(tmp.firstElementChild);
      if(k){const n=document.querySelector(`[data-mr-${k}="${CSS.escape(item)}"]`);if(n){n.focus();if(pos!==null)try{n.setSelectionRange(pos,pos);}catch(_){}}}}
    const n=Object.keys(S.cambios).length,b=document.getElementById('mr-barra');
    if(b){b.hidden=!n;const t=document.getElementById('mr-cuenta');if(t)t.textContent=n+' '+(n===1?'cambio':'cambios')+' sin guardar · se guardan juntos con una fecha y un motivo';const g=b.querySelector('[data-mr-revisar]');if(g)g.textContent='Revisar y guardar ('+n+')';}
  }
  document.addEventListener('input',ev=>{
    const t=ev.target;if(!t||!t.hasAttribute)return;
    if(t.hasAttribute('data-mr-k')){const item=t.getAttribute('data-mr-k'),r=filas().find(x=>x.item===item);if(!r)return;
      const v=num(t.value);if(t.value.trim()===''||v===r.forma.valor)delete S.cambios[item];else S.cambios[item]={valor:t.value.trim()};actualizarFila(item);return;}
    if(t.hasAttribute('data-mr-p')){S.prueba[t.getAttribute('data-mr-p')]=t.value;actualizarFila(t.getAttribute('data-mr-p'));return;}
    if(t.hasAttribute('data-mr-max')&&S.tolEdit){S.tolEdit[t.getAttribute('data-mr-max')]=t.value;return;}
    if(t.hasAttribute('data-mr-tm')&&S.tolModal){S.tolModal.motivo=t.value;return;}
    if(t.hasAttribute('data-mr-m')&&S.modal){S.modal[t.getAttribute('data-mr-m')]=t.value;if(t.getAttribute('data-mr-m')!=='motivo')repintarModal();}
  });
  document.addEventListener('change',ev=>{const t=ev.target;if(t&&t.hasAttribute&&t.hasAttribute('data-mr-otra')&&S.modal){const l=t.getAttribute('data-mr-otra');S.modal.otras=t.checked?[...new Set([...S.modal.otras,l])]:S.modal.otras.filter(x=>x!==l);repintarModal();}});
  const confirmarSalir=()=>{try{return W.confirm('Hay cambios sin guardar en estas mermas. ¿Descartarlos?');}catch(_){return false;}};
  document.addEventListener('click',ev=>{
    const g=s=>ev.target.closest&&ev.target.closest('['+s+']');let b;
    if((b=g('data-mr-linea'))){const l=b.getAttribute('data-mr-linea');if(l===S.linea)return;if(Object.keys(S.cambios).length&&!confirmarSalir())return;S.linea=l;S.cambios={};S.prueba={};S.tolEdit=null;S.msg=null;repintar();return;}
    if(g('data-mr-descartar')){S.cambios={};S.prueba={};S.msg=null;repintar();return;}
    if(g('data-mr-revisar')){S.modal={desde:manana(hoy()),motivo:'',otras:[],error:''};repintar();return;}
    if(g('data-mr-volver')){if(!S.guardando){S.modal=null;repintar();}return;}
    if(g('data-mr-guardar')){guardar();return;}
    if(g('data-mr-toleditar')){S.tolEdit={};repintar();return;}
    if(g('data-mr-tolcancelar')){S.tolEdit=null;repintar();return;}
    if(g('data-mr-tolrevisar')){
      const mx=maximos(S.linea),nuevos={};let err='';
      Object.keys(S.tolEdit||{}).forEach(i=>{const t=String(S.tolEdit[i]).trim(),v=t===''?null:num(t);if(v!==null&&!(v>=0&&v<=100)){err='El máximo de '+i+' debe ser un porcentaje entre 0 y 100.';return;}const a=mx[i]===undefined?null:Number(mx[i]);if(v!==a)nuevos[i]=v;});
      if(err){S.msg={t:'e',x:err};repintar();return;}
      if(!Object.keys(nuevos).length){S.tolEdit=null;repintar();return;}
      S.tolModal={nuevos,antes:Object.assign({},mx),motivo:'',error:''};repintar();return;}
    if(g('data-mr-tolvolver')){if(!S.guardando){S.tolModal=null;repintar();}return;}
    if(g('data-mr-tolguardar')){guardarTol();return;}
  });
  W.glacialAdminMermas=Object.assign({html,estado:S},NUCLEO);
})(typeof window!=='undefined'?window:globalThis);
