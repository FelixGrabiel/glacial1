/* =============================================================
   GLACIAL · ADMINISTRACIÓN › MERMAS Y CONSUMOS › «RECETA POR LÍNEA» (parte A del rediseño, 30/11/2026)
   -------------------------------------------------------------
   Diseño del dueño («Consumo de insumos» + «Confirmar cambios»), adaptado a los datos reales: los factores cambian por
   PRESENTACIÓN (en PET1 hay 25), así que se elige la LÍNEA y después la PRESENTACIÓN, y se ve su receta.
   · Usa los mismos factores (apFactores) y el mismo guardado con versión (glacialAsistenteDatos.guardarFactor: cierra la
     vigencia anterior y crea una nueva desde «Rige desde»). El Asistente y los Excel siguen leyendo igual.
   · Varios cambios se guardan juntos con UNA fecha y UN motivo; la confirmación muestra antes / nuevo / % e impacto en un turno típico.
   · «Aplica a»: solo esta presentación (si el factor vigente es general «*», se crea uno propio de la presentación, que gana por ser
     más específico) o todas las presentaciones de la línea con ese insumo (solo si todas tienen hoy el mismo valor).
   · Partes B (mermas por línea) y C («Real» de 30 días y barras de tolerancia) vienen después.
   Cargar después de 114-admin-etapa2.js.
   ============================================================= */
(function(global){
  'use strict';
  const num=v=>{const n=Number(String(v==null?'':v).replace(',','.'));return Number.isFinite(n)?n:NaN;};
  const normP=v=>String(v==null?'':v).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();

  /* ---------- núcleo puro (node) ---------- */
  const vigenteEn=(f,fecha)=>f&&f.activo!==false&&String(f.vigenteDesde||'')<=fecha&&(!f.vigenteHasta||String(f.vigenteHasta)>=fecha);
  /** Presentaciones de una línea según sus factores (sin repetir, sin «*»). */
  function presentaciones(factores,linea){
    const m=new Map();
    (factores||[]).forEach(f=>{if(f&&f.linea===linea&&f.presentacion&&f.presentacion!=='*'){const k=normP(f.presentacion);if(!m.has(k))m.set(k,f.presentacion);}});
    /* 04/12/2026: en B7L las presentaciones son pocas y fijas (7 y 10 Litros). Si alguna tiene un factor propio (Fontlife 7 L), las demás
       también se muestran para que su receta (la general) siga a la vista. */
    const fijas=linea==='B7L'?['7 Litros','10 Litros']:[];
    if(m.size)fijas.forEach(p=>{const k=normP(p);if(!m.has(k))m.set(k,p);});
    return [...m.values()].sort((a,b)=>tamano(a)-tamano(b)||String(a).localeCompare(String(b),'es'));
  }
  /** Tamaño en ml de una presentación («pack_regular_625mlx15und/ln» → 625, «2.5Lx6und» → 2500), para ordenar. */
  function tamano(p){const t=normP(p);let m=t.match(/(\d+(?:[.,]\d+)?)\s*ml/);if(m)return Number(m[1].replace(',','.'));m=t.match(/(\d+(?:[.,]\d+)?)\s*l/);return m?Number(m[1].replace(',','.'))*1000:99999;}
  /** Nombre corto: «pack_regular_625mlx15und/ln» → «Regular 625 ml × 15 · LN». */
  function nombrePres(p){
    const t=String(p||'');if(t==='*')return 'Todas las presentaciones';
    const tipo=/alcalina\(y\)/i.test(t)?'Alcalina (Y)':/alcalina/i.test(t)?'Alcalina':/regular/i.test(t)?'Regular':'';
    const tam=tamano(t),vol=tam>=1000?(tam/1000).toLocaleString('es-PE')+' L':tam<99999?tam+' ml':'';
    const und=(t.match(/x\s*(\d+)\s*und/i)||[])[1],suf=(t.match(/\/(l[an])\s*$/i)||[])[1];
    const extra=[/c\/sticker/i.test(t)?'c/sticker':'',/_sc_/i.test(t)?'SC':'',/_tp_/i.test(t)?'TP':''].filter(Boolean).join(' ');
    const s=[tipo,vol,und?'× '+und:'',extra].filter(Boolean).join(' ')+(suf?' · '+suf.toUpperCase():'');
    return s.trim()||t;
  }
  /** Receta vigente de (línea, presentación) en una fecha: una fila por insumo (y marca, si hay factores por marca). Gana el más específico. */
  function receta(factores,linea,pres,fecha){
    const pn=normP(pres),cand=(factores||[]).filter(f=>f&&f.linea===linea&&vigenteEn(f,fecha)&&(f.presentacion==='*'||!f.presentacion||normP(f.presentacion)===pn));
    const m=new Map();
    cand.forEach(f=>{
      const k=f.insumo+'|'+(f.marca||'*'),act=m.get(k),esp=(f.presentacion&&f.presentacion!=='*')?1:0;
      if(!act||esp>act.esp||(esp===act.esp&&String(f.vigenteDesde)>String(act.f.vigenteDesde)))m.set(k,{f,esp});
    });
    return [...m.values()].map(({f,esp})=>({insumo:f.insumo,marca:f.marca||'*',base:f.base==='PALETA'?'PALETA':'UND',factor:f,alcance:esp?'PRESENTACION':'LINEA',modo:modoEdicion(f)}))
      .sort((a,b)=>(a.base===b.base?0:a.base==='UND'?-1:1)||String(a.insumo).localeCompare(String(b.insumo)));
  }
  /** «cada»: 1 insumo cada N unidades (cajas de preforma: 1 caja cada 18,750) → se edita N. «factor»: cantidad por unidad o por paleta → se edita el factor. */
  function modoEdicion(f){return f&&f.base!=='PALETA'&&Number(f.factor)===1&&Number(f.cantidadBase)>1?'cada':'factor';}
  const valorDe=(f,modo)=>modo==='cada'?Number(f.cantidadBase):Number(f.factor);
  /** Consumo por unidad base (para comparar en %): factor ÷ cantidadBase. */
  const porUnidad=(f,modo,valor)=>modo==='cada'?1/valor:valor/(Number(f.cantidadBase)||1);
  function variacion(f,modo,nuevo){const a=porUnidad(f,modo,valorDe(f,modo)),b=porUnidad(f,modo,nuevo);return a>0&&Number.isFinite(b)?(b-a)/a*100:null;}
  /** Factor nuevo (sin id ni versión) a partir del vigente y el valor escrito. */
  function factorNuevo(f,modo,nuevo,desde,presentacion){
    const n=Object.assign({},f,modo==='cada'?{cantidadBase:nuevo}:{factor:nuevo},{vigenteDesde:desde,vigenteHasta:null,activo:true,origen:'manual'});
    if(presentacion!==undefined)n.presentacion=presentacion;
    delete n.id;delete n.version;delete n.actualizadoPor;delete n.actualizadoEn;delete n.creadoPor;delete n.creadoEn;
    return n;
  }
  /** Plan de guardado: qué factores se cierran y cuáles se crean. aplica: 'PRESENTACION' | 'LINEA'. */
  function plan(factores,linea,pres,fecha,cambios,aplica,desde){
    const ops=[],errores=[];
    const vig=(factores||[]).filter(f=>f&&f.linea===linea&&vigenteEn(f,fecha));
    cambios.forEach(c=>{
      const f=c.factor,v=num(c.valor);
      if(!(v>0)){errores.push('Valor no válido para '+c.nombre+'.');return;}
      const objetivos=aplica==='LINEA'?vig.filter(x=>x.insumo===f.insumo&&(x.marca||'*')===(f.marca||'*')):[f];
      if(aplica==='LINEA'&&objetivos.some(x=>valorDe(x,c.modo)!==valorDe(f,c.modo)||x.base!==f.base||(c.modo==='factor'&&Number(x.cantidadBase)!==Number(f.cantidadBase)))){
        errores.push(c.nombre+': las presentaciones de '+linea+' tienen valores distintos; cámbialo presentación por presentación.');return;
      }
      objetivos.forEach(x=>{
        if(String(desde)<=String(x.vigenteDesde)){errores.push(c.nombre+': «Rige desde» debe ser posterior al '+x.vigenteDesde+'.');return;}
        if(aplica==='PRESENTACION'&&(x.presentacion==='*'||!x.presentacion))ops.push({anteriorId:null,nuevo:factorNuevo(x,c.modo,v,desde,pres),de:x});
        else ops.push({anteriorId:x.id,nuevo:factorNuevo(x,c.modo,v,desde),de:x});
      });
    });
    return {ops,errores:[...new Set(errores)]};
  }
  /* ---------- tamaños y grupos (04/12/2026) ----------
     La lista de 20+ presentaciones se simplifica: primero el tamaño (380 ml · 625 ml · 1 L · 2.5 L · 7 L…) y, dentro, las
     presentaciones con la MISMA receta hoy forman un grupo (Alcalina/Regular y LA/LN no cambian la receta; el pack ×15/×6 o la «(Y)» sí).
     Un cambio en un grupo se guarda en todas sus presentaciones. */
  const nombreTam=t=>t>=99999?'Otras':t>=1000?(t/1000).toLocaleString('es-PE')+' L':t+' ml';
  function tamanos(factores,linea){return [...new Set(presentaciones(factores,linea).map(tamano))].sort((a,b)=>a-b);}
  /** Lo que distingue a una presentación dentro de su tamaño: «(Y) × 15», «× 12 SC», «× 6 c/sticker». */
  function variante(p){const t=String(p||''),und=(t.match(/x\s*(\d+)\s*und/i)||[])[1];
    return [/\(y\)/i.test(t)?'(Y)':'',und?'× '+und:'',/c\/sticker/i.test(t)?'c/sticker':'',/_sc_/i.test(t)?'SC':'',/_tp_/i.test(t)?'TP':''].filter(Boolean).join(' ');}
  const firmaReceta=(factores,linea,p,fecha)=>receta(factores,linea,p,fecha).map(r=>[r.insumo,r.marca,r.base,Number(r.factor.factor),Number(r.factor.cantidadBase)||1].join('|')).join(';');
  /** Grupos de un tamaño: [{clave, etiqueta, detalle, presentaciones}] (presentaciones con receta idéntica hoy). */
  function grupos(factores,linea,tam,fecha){
    const m=new Map();
    presentaciones(factores,linea).filter(p=>tamano(p)===tam).forEach(p=>{const k=firmaReceta(factores,linea,p,fecha);if(!m.has(k))m.set(k,[]);m.get(k).push(p);});
    return [...m.values()].map(ps=>{
      const vs=[...new Set(ps.map(variante).filter(Boolean))],tipos=[...new Set(ps.map(p=>/alcalina/i.test(p)?'Alcalina':/regular/i.test(p)?'Regular':'').filter(Boolean))].sort(),
        sufs=[...new Set(ps.map(p=>((String(p).match(/\/(l[an])\s*$/i)||[])[1]||'').toUpperCase()).filter(Boolean))].sort();
      return {clave:normP(ps[0]),etiqueta:vs.join(' / ')||nombreTam(tam),detalle:[tipos.join(' y '),sufs.join(' y ')].filter(Boolean).join(' · '),presentaciones:ps};
    }).sort((a,b)=>{const y=g=>/\(Y\)/.test(g.etiqueta)?1:0,u=g=>Number((g.etiqueta.match(/× (\d+)/)||[])[1])||0;return y(a)-y(b)||u(b)-u(a)||String(a.etiqueta).localeCompare(String(b.etiqueta),'es');});
  }
  /** Plan para un grupo: el mismo cambio en cada presentación del grupo (cada una con su propio factor). aplica 'LINEA' = plan de siempre. */
  function planGrupo(factores,linea,grupo,fecha,cambios,aplica,desde){
    const ps=(grupo&&grupo.length)?grupo:['*'];
    if(aplica==='LINEA')return plan(factores,linea,ps[0],fecha,cambios,aplica,desde);
    const ops=[],errores=[],vistos=new Set();
    ps.forEach(p=>{
      const rs=receta(factores,linea,p,fecha);
      const cs=cambios.map(c=>{const r=rs.find(x=>x.insumo===c.factor.insumo&&x.marca===(c.factor.marca||'*'));
        if(!r){errores.push(c.nombre+': '+nombrePres(p)+' no tiene ese insumo.');return null;}return Object.assign({},c,{factor:r.factor,modo:r.modo});}).filter(Boolean);
      const pl=plan(factores,linea,p,fecha,cs,'PRESENTACION',desde);
      errores.push(...pl.errores);
      pl.ops.forEach(o=>{const k=o.anteriorId?'id:'+o.anteriorId:'n:'+normP(o.nuevo.presentacion)+'|'+o.nuevo.insumo+'|'+(o.nuevo.marca||'*');if(!vistos.has(k)){vistos.add(k);ops.push(o);}});
    });
    return {ops,errores:[...new Set(errores)]};
  }
  /** Mañana (Lima) en AAAA-MM-DD. */
  // Aritmética de calendario sin zona horaria (como GlacialFecha.sumarDias): nunca toISOString sobre fechas de negocio.
  const manana=h=>{const [y,m,d]=String(h).split('-').map(Number);const t=new Date(Date.UTC(y,m-1,d+1));const p=n=>String(n).padStart(2,'0');return t.getUTCFullYear()+'-'+p(t.getUTCMonth()+1)+'-'+p(t.getUTCDate());};
  /* ---------- «Por insumo» (01/12/2026): un insumo en todas las presentaciones de la línea ----------
     Ej.: PET2 › Etiqueta RF 625 → las 8 presentaciones de 625 ml que la usan, cada una con su valor, y se cambian de una vez. */
  /** Insumos que la línea usa hoy (con algún factor vigente), sin repetir. */
  function insumosDeLinea(factores,linea,fecha){return [...new Set((factores||[]).filter(f=>f&&f.linea===linea&&vigenteEn(f,fecha)).map(f=>f.insumo))];}
  /** Una fila por presentación (y marca) que usa el insumo: {pres, marca, factor, modo, alcance}. */
  function filasInsumo(factores,linea,ins,fecha){
    const out=[];
    presentaciones(factores,linea).forEach(p=>receta(factores,linea,p,fecha).filter(r=>r.insumo===ins).forEach(r=>out.push(Object.assign({pres:p},r))));
    return out;
  }
  /** Plan de guardado del modo «Por insumo»: cada cambio va a SU presentación. Si su valor de hoy es el general («*»), se crea uno propio. */
  function planInsumo(factores,linea,fecha,cambios,desde){
    const ops=[],errores=[];
    (cambios||[]).forEach(c=>{
      const f=c.factor,v=num(c.valor);
      if(!(v>0)){errores.push('Valor no válido para '+c.nombre+'.');return;}
      if(String(desde)<=String(f.vigenteDesde)){errores.push(c.nombre+': «Rige desde» debe ser posterior al '+f.vigenteDesde+'.');return;}
      if(f.presentacion==='*'||!f.presentacion)ops.push({anteriorId:null,nuevo:factorNuevo(f,c.modo,v,desde,c.pres),de:f,pres:c.pres});
      else ops.push({anteriorId:f.id,nuevo:factorNuevo(f,c.modo,v,desde),de:f,pres:c.pres});
    });
    return {ops,errores:[...new Set(errores)]};
  }
  const NUCLEO={presentaciones,nombrePres,tamano,tamanos,nombreTam,variante,grupos,planGrupo,receta,modoEdicion,valorDe,variacion,factorNuevo,plan,manana,normP,insumosDeLinea,filasInsumo,planInsumo};
  if(typeof module!=='undefined'&&module.exports){module.exports=NUCLEO;}
  if(typeof window==='undefined'||!window.document){global.glacialAdminRecetaNucleo=NUCLEO;return;}

  /* ---------- pantalla ---------- */
  const W=window;
  const U=()=>W.glacialAdminUI,DA=()=>W.glacialAdminDatos,AD=()=>W.glacialAsistenteDatos,AN=()=>W.glacialAsistenteNucleo,AN2=()=>W.glacialAdminNucleo;
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=(n,d)=>{const x=Number(n);return Number.isFinite(x)?x.toLocaleString('es-PE',{maximumFractionDigits:d===undefined?3:d}):'—';};
  const hoy=()=>{try{return U().hoyLima();}catch(_){try{return GlacialFecha.fechaOperativa();}catch(__){return '';}}};
  const R={linea:'PET1',pres:'',tam:null,grupo:'',cambios:{},modal:null,guardando:false,msg:null,modo:'pres',ins:'',cambiosI:{}};   // modo: 'pres' (por presentación) | 'insumo'
  // Se muestra en Administración › Mermas y consumos y en Asistente de Producción › «Receta por línea» (pedido del dueño 30/11/2026): repinta la pantalla donde está.
  const repintar=()=>{try{if(typeof state!=='undefined'&&state.currentTab==='asistente'&&W.glacialAsistentePantalla){W.glacialAsistentePantalla.pintar();return;}U().pintar();}catch(_){/* informativo */}};
  const FACT=()=>((AD()&&AD().cache.factores)||[]);
  const insumo=cod=>((AD()&&AD().cache.insumos)||[]).find(i=>i.codigo===cod)||{codigo:cod,nombre:cod,unidad:''};
  const clave=r=>r.insumo+'|'+r.marca+'|'+r.factor.id;
  const puedeEditar=()=>{try{return !AD()||typeof AD().puede!=='function'||AD().puede('gestionarFactores');}catch(_){return true;}};

  function estilos(){
    if(document.getElementById('rc-estilos'))return;
    const s=document.createElement('style');s.id='rc-estilos';
    s.textContent=`.adm-b{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid #9fd0e6;background:#fff;color:#0877a6;font:inherit;font-weight:700;cursor:pointer}.adm-b:disabled{opacity:.5}.adm-msg{border-radius:10px;padding:10px 14px;margin:0 0 12px}.adm-msg.e{background:#fdecec;color:#991b1b;border:1px solid #f5b5b5}.adm-msg.k{background:#e7f6ec;color:#15803d;border:1px solid #b7e4c7}
.adm-mod{position:fixed;inset:0;z-index:10050;background:rgba(7,30,48,.5);display:flex;align-items:center;justify-content:center;padding:14px}.adm-mod>div{background:#fff;border-radius:14px;padding:18px;max-width:560px;width:100%;max-height:90vh;overflow:auto}
.rc-chips{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 10px}.rc-chip{min-height:44px;padding:0 18px;border-radius:99px;border:1px solid #cfdbe5;background:#fff;color:#0b3a5c;font:inherit;font-weight:800;cursor:pointer}
.rc-chip.on{background:#0b3a5c;color:#fff;border-color:#0b3a5c}.rc-var .rc-chip{min-height:36px;font-size:14px;padding:0 14px}.rc-var .rc-chip.on{background:#005B96;border-color:#005B96}.rc-sel{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-bottom:10px}.rc-sel select{min-height:46px;border-radius:12px;border:1px solid #cfdbe5;padding:0 12px;font:inherit;font-size:15px;background:#fff}
.rc-card{background:#fff;border:1px solid #dfe7ee;border-radius:16px;padding:14px 16px;display:grid;gap:0}.rc-card h3{margin:0;font-size:17px;color:#0b3a5c}.rc-sub{color:#587087;font-size:13px;margin:2px 0 6px}
.rc-fila{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 10px;align-items:center;padding:12px 0;border-bottom:1px solid #eef2f6}.rc-fila:last-child{border-bottom:0}.rc-fila.cambio{background:#f4f9ff;margin:0 -16px;padding:12px 16px}
.rc-n{font-weight:800;color:#13263a;font-size:15px}.rc-tag{display:inline-block;font-size:11.5px;font-weight:800;border-radius:8px;padding:2px 8px;margin-left:6px;background:#eef2f6;color:#587087;vertical-align:middle}.rc-tag.solo{background:#dcfce7;color:#166534}
.rc-v{display:flex;align-items:center;gap:6px;justify-content:flex-end}.rc-v input{width:110px;min-height:44px;border-radius:12px;border:1px solid #cfdbe5;text-align:right;font:inherit;font-weight:800;font-size:16px;padding:0 10px}.rc-fila.cambio .rc-v input{border:2px solid #2563eb;background:#eef5ff}
.rc-v small{color:#587087;font-size:13px;white-space:nowrap}.rc-det{grid-column:1/-1;font-size:13px;color:#587087}.rc-det b.up{color:#b91c1c}.rc-det b.dn{color:#15803d}.rc-sec{font-weight:900;color:#0b3a5c;font-size:13px;letter-spacing:.04em;margin-top:10px;padding-top:6px}
.rc-aviso{background:#fff7e6;border:1px solid #f5c26b;color:#7a4a00;border-radius:12px;padding:10px 12px;margin-bottom:10px;font-size:14px}.rc-barra{position:sticky;bottom:8px;margin-top:12px;display:grid;gap:8px;background:#eef5ff;border:1px solid #bfdcf3;border-radius:14px;padding:10px 12px}
.rc-barra p{margin:0;color:#0b4f8a;font-size:14px}.rc-bot{display:grid;grid-template-columns:1fr 1fr;gap:8px}.rc-bot button{min-height:48px;border-radius:12px;font:inherit;font-weight:800;cursor:pointer;border:1px solid #cfdbe5;background:#fff;color:#13263a}.rc-bot button.p{background:#0b3a5c;color:#fff;border-color:#0b3a5c}
.rc-t{width:100%;border-collapse:collapse;font-size:14px}.rc-t th{font-weight:600;color:#587087;text-align:right;padding:6px 4px;border-bottom:1px solid #dfe7ee}.rc-t th:first-child,.rc-t td:first-child{text-align:left}.rc-t td{padding:8px 4px;border-bottom:1px solid #eef2f6;text-align:right}
.rc-imp{background:#f2f6f9;border-radius:12px;padding:10px 12px;margin:10px 0;display:grid;gap:4px}.rc-imp div{display:flex;justify-content:space-between;gap:8px}.rc-info{background:#eaf3fd;border:1px solid #bfdcf3;color:#0b4f8a;border-radius:12px;padding:10px 12px;font-size:14px;margin-top:8px}
.rc-ap{border:1px solid #cfdbe5;border-radius:12px;padding:10px 12px;display:grid;gap:6px;margin-top:8px}.rc-ap label{display:flex;gap:8px;align-items:flex-start;font-weight:600}.rc-ap input{min-height:auto;margin-top:3px}
.rc-cl{display:grid;border-top:1px solid #dfe7ee}.rc-ch{display:flex;justify-content:space-between;color:#587087;font-size:12.5px;padding:6px 0;border-bottom:1px solid #dfe7ee}.rc-cb{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;padding:10px 0;border-bottom:1px solid #eef2f6}.rc-cb small{display:block;color:#587087;font-size:12.5px}.rc-cv{display:flex;gap:12px;align-items:baseline;margin-left:auto}
/* En el Asistente sus estilos estiran los campos a todo el ancho: aquí se fijan. */
.rc-v input{width:110px!important;flex:0 0 auto!important;max-width:130px}.rc-v small{white-space:nowrap}.rc-sel select{width:100%}
@media(max-width:560px){.rc-fila{grid-template-columns:minmax(0,1fr)}.rc-v{justify-content:flex-start}.rc-v input{width:130px}.rc-n{display:inline}}`;
    document.head.appendChild(s);
  }

  /* Tamaño → grupo (misma receta) → la primera presentación del grupo es la que se muestra; los cambios van a todo el grupo. */
  function presActual(){
    const ps=presentaciones(FACT(),R.linea),ts=tamanos(FACT(),R.linea);
    if(!ts.includes(R.tam))R.tam=ts.length?(ts.includes(tamano(R.pres))?tamano(R.pres):ts[0]):null;
    const gs=R.tam===null?[]:grupos(FACT(),R.linea,R.tam,hoy());
    let g=gs.find(x=>x.clave===R.grupo)||gs.find(x=>x.presentaciones.some(p=>normP(p)===normP(R.pres)))||gs[0]||null;
    R.grupo=g?g.clave:'';R.pres=g?g.presentaciones[0]:(ps[0]||'*');R.nGrupo=g?g.presentaciones.length:1;
    return {ps,ts,gs,g};
  }
  const grupoAct=()=>presActual().g;
  const nombreGrupo=g=>g?nombreTam(R.tam)+(g.etiqueta&&g.etiqueta!==nombreTam(R.tam)?' '+g.etiqueta:''):nombrePres(R.pres);
  function filas(){return receta(FACT(),R.linea,R.pres,hoy());}
  function pendientes(){
    // Insumos que esta línea ya usa (tienen algún factor) y que faltan para esta presentación.
    const usados=new Set(FACT().filter(f=>f.linea===R.linea&&(!f.marca||f.marca==='*')).map(f=>f.insumo)),tiene=new Set(filas().map(r=>r.insumo));
    return [...usados].filter(i=>!tiene.has(i)).map(insumo);
  }
  function filaHtml(r){
    const k=clave(r),c=R.cambios[k],ins=insumo(r.insumo),val=c?c.valor:String(valorDe(r.factor,r.modo)),dis=puedeEditar()?'':'disabled';
    const p=c?variacion(r.factor,r.modo,num(c.valor)):null;
    const unidadTxt=r.modo==='cada'?'und':String(ins.unidad||'').toLowerCase()+' por '+(r.base==='PALETA'?'paleta':Number(r.factor.cantidadBase)>1?fmt(r.factor.cantidadBase,0)+' und':'und');
    const pre=r.modo==='cada'?`<small>1 ${esc(ins.unidad||'')} cada</small>`:'';
    const tag=r.alcance==='PRESENTACION'?`<span class="rc-tag solo">${(R.nGrupo||1)>1?'este grupo':'esta presentación'}</span>`:'<span class="rc-tag">todas las presentaciones</span>';
    const marca=r.marca&&r.marca!=='*'?`<span class="rc-tag">marca ${esc(r.marca)}</span>`:'';
    const det=c?`Antes ${fmt(valorDe(r.factor,r.modo))} · <b class="${p>0?'up':'dn'}">${p===null?'—':(p>0?'+':'')+fmt(p,1)+' %'}</b>${r.modo==='cada'?' en consumo':''}`:`Vigente desde ${esc(r.factor.vigenteDesde)}`;
    return `<div class="rc-fila ${c?'cambio':''}"><div><span class="rc-n">${esc(ins.nombre)}</span>${tag}${marca}</div>
      <div class="rc-v">${pre}<input inputmode="decimal" value="${esc(val)}" aria-label="${esc(ins.nombre)}" data-rc-k="${esc(k)}" ${dis}><small>${esc(unidadTxt)}</small></div>
      <div class="rc-det" data-rc-det="${esc(k)}">${det}</div></div>`;
  }
  /* ---------- modo «Por insumo» ---------- */
  const claveI=r=>r.pres+'|'+r.marca+'|'+r.factor.id;
  function insActual(){
    const lista=insumosDeLinea(FACT(),R.linea,hoy()).map(insumo).sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre),'es'));
    if(!lista.some(i=>i.codigo===R.ins)){const et=lista.find(i=>/etiq/i.test(i.codigo+' '+i.nombre));R.ins=(et||lista[0]||{}).codigo||'';}
    return lista;
  }
  function filasI(){return filasInsumo(FACT(),R.linea,R.ins,hoy());}
  function htmlInsumo(){
    const lista=insActual(),fs=filasI(),ins=insumo(R.ins),n=Object.keys(R.cambiosI).length,dis=puedeEditar()?'':'disabled';
    const filaI=r=>{const k=claveI(r),c=R.cambiosI[k],val=c?c.valor:String(valorDe(r.factor,r.modo)),p=c?variacion(r.factor,r.modo,num(c.valor)):null;
      const unidadTxt=r.modo==='cada'?'und':String(ins.unidad||'').toLowerCase()+' por '+(r.base==='PALETA'?'paleta':Number(r.factor.cantidadBase)>1?fmt(r.factor.cantidadBase,0)+' und':'und');
      return `<div class="rc-fila ${c?'cambio':''}"><div><span class="rc-n">${esc(nombrePres(r.pres))}</span>${r.alcance==='PRESENTACION'?'':'<span class="rc-tag">valor general</span>'}${r.marca&&r.marca!=='*'?`<span class="rc-tag">marca ${esc(r.marca)}</span>`:''}</div>
        <div class="rc-v">${r.modo==='cada'?`<small>1 ${esc(ins.unidad||'')} cada</small>`:''}<input inputmode="decimal" value="${esc(val)}" aria-label="${esc(nombrePres(r.pres))}" data-rc-ki="${esc(k)}" ${dis}><small>${esc(unidadTxt)}</small></div>
        <div class="rc-det" data-rc-deti="${esc(k)}">${c?`Antes ${fmt(valorDe(r.factor,r.modo))} · <b class="${p>0?'up':'dn'}">${p===null?'—':(p>0?'+':'')+fmt(p,1)+' %'}</b>`:`Vigente desde ${esc(r.factor.vigenteDesde)}`}</div></div>`;};
    return `<div class="rc-sel"><select data-rc-ins aria-label="Insumo">${lista.map(i=>`<option value="${esc(i.codigo)}" ${i.codigo===R.ins?'selected':''}>${esc(i.nombre)}</option>`).join('')}</select></div>
      <div class="rc-card"><h3>${esc(ins.nombre)} en ${esc(R.linea)}</h3><p class="rc-sub">${fs.length} ${fs.length===1?'presentación lo usa':'presentaciones lo usan'} · cambia una, varias o todas y guarda una sola vez</p>
        ${puedeEditar()&&fs.length>1?`<div class="rc-fila"><div><span class="rc-n">Poner el mismo valor en todas</span></div><div class="rc-v"><input inputmode="decimal" data-rc-todas placeholder="valor" aria-label="Valor para todas"><button type="button" class="adm-b" data-rc-todas-ok="1">Aplicar</button></div></div>`:''}
        ${fs.map(filaI).join('')||'<p class="rc-sub">Ninguna presentación usa este insumo.</p>'}</div>
      <div class="rc-barra" id="rc-barra" ${n?'':'hidden'}><p id="rc-cuenta">${n} ${n===1?'cambio':'cambios'} sin guardar · se guardan juntos con una fecha y un motivo</p>
        <div class="rc-bot"><button type="button" data-rc-descartar="1">Descartar</button><button type="button" class="p" data-rc-revisar="1">Revisar y guardar (${n})</button></div></div>
      ${R.modal?modalHtml():''}`;
  }
  const modoHtml=()=>`<div class="rc-chips" role="tablist" aria-label="Ver la receta"><button type="button" class="rc-chip ${R.modo==='pres'?'on':''}" data-rc-modo="pres" aria-selected="${R.modo==='pres'}">Por presentación</button><button type="button" class="rc-chip ${R.modo==='insumo'?'on':''}" data-rc-modo="insumo" aria-selected="${R.modo==='insumo'}">Por insumo (ej. etiquetas)</button><button type="button" class="rc-chip ${R.modo==='etiquetas'?'on':''}" data-rc-modo="etiquetas" aria-selected="${R.modo==='etiquetas'}">Conversiones de etiquetas</button></div>`;

  function html(){
    estilos();
    // 04/12/2026: etiquetas por KG (ROLL FEED / ANTIGUA (TERMO)) con versiones · 95b-conversiones-etiquetas.js
    if(R.modo==='etiquetas')return `${modoHtml()}${W.glacialEtiquetasUI?W.glacialEtiquetasUI.html():'<div class="adm-msg e">Las conversiones de etiquetas no están disponibles en esta versión.</div>'}`;
    if(R.modo==='insumo'){const err=AD()&&AD().cache.error&&(AD().cache.error.factores||AD().cache.error.insumos);
      return `${R.msg?`<div class="adm-msg ${R.msg.t}" role="status">${esc(R.msg.x)}</div>`:''}${err?`<div class="adm-msg e">${esc(err)}</div>`:''}
      <div class="rc-chips" role="tablist">${AN2().LINEAS.map(l=>`<button type="button" role="tab" aria-selected="${l===R.linea}" class="rc-chip ${l===R.linea?'on':''}" data-rc-linea="${l}">${l}</button>`).join('')}</div>${modoHtml()}${htmlInsumo()}`;}
    const PA=presActual(),fs=filas(),und=fs.filter(r=>r.base==='UND'),pal=fs.filter(r=>r.base==='PALETA'),pend=pendientes(),n=Object.keys(R.cambios).length;
    const err=AD()&&AD().cache.error&&(AD().cache.error.factores||AD().cache.error.insumos);
    return `${R.msg?`<div class="adm-msg ${R.msg.t}" role="status">${esc(R.msg.x)}</div>`:''}${err?`<div class="adm-msg e">${esc(err)}</div>`:''}
      <div class="rc-chips" role="tablist">${AN2().LINEAS.map(l=>`<button type="button" role="tab" aria-selected="${l===R.linea}" class="rc-chip ${l===R.linea?'on':''}" data-rc-linea="${l}">${l}</button>`).join('')}</div>
      ${modoHtml()}${PA.ts.length?`<div class="rc-chips rc-tam" role="tablist" aria-label="Tamaño">${PA.ts.map(t=>`<button type="button" role="tab" aria-selected="${t===R.tam}" class="rc-chip ${t===R.tam?'on':''}" data-rc-tam="${t}">${esc(nombreTam(t))}</button>`).join('')}</div>`:''}
      ${PA.gs.length>1?`<div class="rc-chips rc-var" role="tablist" aria-label="Pack">${PA.gs.map(g=>`<button type="button" role="tab" aria-selected="${g.clave===R.grupo}" class="rc-chip ${g.clave===R.grupo?'on':''}" data-rc-grupo="${esc(g.clave)}">${esc(g.etiqueta)}</button>`).join('')}</div>`:''}
      ${pend.length?`<div class="rc-aviso">⚠ <b>${pend.length} ${pend.length===1?'insumo':'insumos'} sin factor</b> en esta presentación (${R.linea} los usa en otras): ${esc(pend.slice(0,4).map(i=>i.nombre).join(' · '))}${pend.length>4?' y '+(pend.length-4)+' más':''} <button type="button" class="adm-b" style="min-height:36px" data-rc-completar="1">Completar</button></div>`:''}
      <div class="rc-card"><h3>Receta de ${esc(R.linea)} · ${esc(nombreGrupo(PA.g))}</h3><p class="rc-sub">${PA.g?`Vale para ${PA.g.presentaciones.length} ${PA.g.presentaciones.length===1?'presentación':'presentaciones'}${PA.g.detalle?' ('+esc(PA.g.detalle)+')':''} · `:''}valor por unidad producida o por paleta · vigente hoy ${esc(hoy().split('-').reverse().slice(0,2).join('/'))}</p>
        ${und.map(filaHtml).join('')||'<p class="rc-sub">Sin insumos por unidad.</p>'}
        ${pal.length?`<div class="rc-sec">POR PALETA</div>${pal.map(filaHtml).join('')}`:''}
        ${puedeEditar()?'<div class="rc-fila"><button type="button" class="adm-b" data-rc-agregar="1">+ Agregar insumo</button></div>':''}</div>
      <div class="rc-barra" id="rc-barra" ${n?'':'hidden'}><p id="rc-cuenta">${n} ${n===1?'cambio':'cambios'} sin guardar · se guardan juntos con una fecha y un motivo</p>
        <div class="rc-bot"><button type="button" data-rc-descartar="1">Descartar</button><button type="button" class="p" data-rc-revisar="1">Revisar y guardar (${n})</button></div></div>
      ${R.modal?modalHtml():''}`;
  }

  /* ---------- confirmación ---------- */
  function upp(){ // unidades por paleta de la presentación: de la última paleta anotada, si hay
    try{const ps=(typeof loadPaletas==='function'?loadPaletas():(W._paletasCache||[])).filter(p=>p&&p.linea===R.linea&&normP(p.presentacion)===normP(R.pres)&&p.tipoPaleta==='COMPLETA'&&Number(p.paletas)>0&&Number(p.totalUnidades)>0);
      const u=ps.length?ps[ps.length-1]:null;return u?Math.round(Number(u.totalUnidades)/Number(u.paletas)):0;}catch(_){return 0;}
  }
  function modalInsumoHtml(){
    const m=R.modal,cs=Object.values(R.cambiosI),ins=insumo(R.ins);
    const filasT=cs.map(c=>{const p=variacion(c.factor,c.modo,num(c.valor));
      return `<div class="rc-cb"><div><b>${esc(nombrePres(c.pres))}</b><small>${c.factor.presentacion==='*'?'hoy usa el valor general: quedará con su propio valor':'su propio valor'}</small></div><div class="rc-cv"><span>${fmt(valorDe(c.factor,c.modo))} → <b>${fmt(num(c.valor))}</b></span><b style="color:${p>0?'#b91c1c':'#15803d'}">${p===null?'—':(p>0?'+':'')+fmt(p,1)+' %'}</b></div></div>`;}).join('');
    const pl=planInsumo(FACT(),R.linea,hoy(),cs.map(c=>Object.assign({nombre:nombrePres(c.pres)},c)),m.desde);
    return `<div class="adm-mod" id="rc-mod" role="dialog" aria-modal="true"><div style="max-width:560px">
      <small style="color:#587087;letter-spacing:.04em">CONFIRMAR CAMBIOS · ${esc(R.linea)}</small><h2 style="margin:2px 0 8px">${esc(ins.nombre)} · ${cs.length} ${cs.length===1?'presentación':'presentaciones'}</h2>
      <div class="rc-cl"><div class="rc-ch"><span>Presentación</span><span>Antes → nuevo · cambio</span></div>${filasT}</div>
      <label style="display:grid;gap:4px;font-weight:600;margin-top:8px">Rige desde<input type="date" data-rc-m="desde" value="${esc(m.desde)}" min="${esc(hoy())}" style="min-height:44px"></label>
      <label style="display:grid;gap:4px;font-weight:600;margin-top:8px">Motivo (obligatorio)<textarea data-rc-m="motivo" maxlength="300" placeholder="Ej.: nueva etiqueta del proveedor">${esc(m.motivo)}</textarea></label>
      <div class="rc-info">Los reportes <b>antes del ${esc(String(m.desde).split('-').reverse().join('/'))}</b> conservan su cálculo. Desde esa fecha, el Asistente y los Excel usan los nuevos valores.${pl.ops.length?` Se guardan <b>${pl.ops.length}</b> ${pl.ops.length===1?'factor':'factores'}.`:''}</div>
      ${pl.errores.length||m.error?`<div class="adm-msg e" style="margin-top:8px">${esc([...pl.errores,m.error||''].filter(Boolean).join(' '))}</div>`:''}
      <div class="rc-bot" style="margin-top:10px"><button type="button" data-rc-volver="1" ${R.guardando?'disabled':''}>Volver</button><button type="button" class="p" data-rc-guardar="1" ${R.guardando||pl.errores.length?'disabled':''}>${R.guardando?'Guardando…':'Guardar versión'}</button></div></div></div>`;
  }
  function modalHtml(){
    if(R.modo==='insumo')return modalInsumoHtml();
    const m=R.modal,cs=Object.values(R.cambios),prod=num(m.prod)||0,u=num(m.upp)||0,A=AN();
    const filasT=cs.map(c=>{const ins=insumo(c.factor.insumo),p=variacion(c.factor,c.modo,num(c.valor)),u2=c.modo==='cada'?'und':(ins.unidad||'');
      return `<div class="rc-cb"><div><b>${esc(ins.nombre)}</b><small>${c.factor.base==='PALETA'?'por paleta':'por unidad'}${c.modo==='cada'?' · 1 '+esc(ins.unidad||'')+' cada':''}</small></div><div class="rc-cv"><span>${fmt(valorDe(c.factor,c.modo))} → <b>${fmt(num(c.valor))} ${esc(u2)}</b></span><b style="color:${p>0?'#b91c1c':'#15803d'}">${p===null?'—':(p>0?'+':'')+fmt(p,1)+' %'}</b></div></div>`;}).join('');
    const imp=cs.map(c=>{const ins=insumo(c.factor.insumo),a=A.teorico(prod,u,c.factor),b=A.teorico(prod,u,factorNuevo(c.factor,c.modo,num(c.valor),'x'));
      return `<div><span>${esc(ins.nombre)}</span><span>${a===null||b===null?'<small>escribe unidades por paleta</small>':`${fmt(a,2)} → <b>${fmt(b,2)} ${esc(ins.unidad||'')}</b>`}</span></div>`;}).join('');
    const G=grupoAct(),GP=G?G.presentaciones:[R.pres];
    const pl=planGrupo(FACT(),R.linea,GP,hoy(),cs.map(c=>Object.assign({nombre:insumo(c.factor.insumo).nombre},c)),m.aplica,m.desde);
    return `<div class="adm-mod" id="rc-mod" role="dialog" aria-modal="true"><div style="max-width:560px">
      <small style="color:#587087;letter-spacing:.04em">CONFIRMAR CAMBIOS · RECETA ${esc(R.linea)}</small><h2 style="margin:2px 0 8px">${cs.length} ${cs.length===1?'cambio':'cambios'} · ${esc(nombreGrupo(G))}</h2>
      <div class="rc-cl"><div class="rc-ch"><span>Insumo</span><span>Antes → nuevo · cambio</span></div>${filasT}</div>
      <div class="rc-imp"><small style="color:#587087">Impacto en un turno típico de ${esc(R.linea)}</small>${imp}
        <div style="gap:8px;flex-wrap:wrap"><label style="font-size:13px">Producción (und) <input data-rc-m="prod" inputmode="numeric" value="${esc(m.prod)}" style="width:110px;min-height:36px"></label><label style="font-size:13px">Und por paleta <input data-rc-m="upp" inputmode="numeric" value="${esc(m.upp)}" style="width:90px;min-height:36px"></label></div></div>
      <label style="display:grid;gap:4px;font-weight:600">Rige desde<input type="date" data-rc-m="desde" value="${esc(m.desde)}" min="${esc(hoy())}" style="min-height:44px"></label>
      <div class="rc-ap"><b>Aplica a:</b>
        <label><input type="radio" name="rc-ap" value="PRESENTACION" ${m.aplica==='PRESENTACION'?'checked':''}> Solo ${esc(nombreGrupo(G))} (${GP.length} ${GP.length===1?'presentación':'presentaciones'}${G&&G.detalle?': '+esc(G.detalle):''})</label>
        <label><input type="radio" name="rc-ap" value="LINEA" ${m.aplica==='LINEA'?'checked':''}> Todas las presentaciones de ${esc(R.linea)} que usan ese insumo</label>
        <small style="color:#587087">Si el valor de hoy es de «todas las presentaciones» y eliges «Solo…», esta presentación queda con su propio valor.</small></div>
      <label style="display:grid;gap:4px;font-weight:600;margin-top:8px">Motivo (obligatorio)<textarea data-rc-m="motivo" maxlength="300" placeholder="Ej.: nuevo proveedor de stretch">${esc(m.motivo)}</textarea></label>
      <div class="rc-info">Los reportes <b>antes del ${esc(String(m.desde).split('-').reverse().join('/'))}</b> conservan su cálculo. Desde esa fecha, el Asistente y los Excel usan los nuevos valores.${pl.ops.length?` Se guardan <b>${pl.ops.length}</b> ${pl.ops.length===1?'factor':'factores'}.`:''}</div>
      ${pl.errores.length||m.error?`<div class="adm-msg e" style="margin-top:8px">${esc([...pl.errores,m.error||''].filter(Boolean).join(' '))}</div>`:''}
      <div class="rc-bot" style="margin-top:10px"><button type="button" data-rc-volver="1" ${R.guardando?'disabled':''}>Volver</button><button type="button" class="p" data-rc-guardar="1" ${R.guardando||pl.errores.length?'disabled':''}>${R.guardando?'Guardando…':'Guardar versión'}</button></div></div></div>`;
  }
  async function guardarInsumo(){
    const m=R.modal,cs=Object.values(R.cambiosI),N2=AN2(),ins=insumo(R.ins);
    const e=N2.validarMotivo(m.motivo);if(e.length){m.error=e.join(' ');repintarModal();return;}
    const pl=planInsumo(FACT(),R.linea,hoy(),cs.map(c=>Object.assign({nombre:nombrePres(c.pres)},c)),m.desde);
    if(pl.errores.length||!pl.ops.length){m.error=pl.errores.join(' ')||'Nada que guardar.';repintarModal();return;}
    R.guardando=true;m.error='';repintarModal();
    let hechos=0;
    try{
      for(const o of pl.ops){await AD().guardarFactor(o.nuevo,o.anteriorId);hechos++;}
      try{await DA().registrar([{modulo:'Mermas y consumos',accion:'Cambió '+ins.nombre+' en '+R.linea+' ('+cs.length+' presentaciones)',
        antes:cs.map(c=>({presentacion:c.pres,valor:valorDe(c.factor,c.modo),desde:c.factor.vigenteDesde})),despues:cs.map(c=>({presentacion:c.pres,valor:num(c.valor),desde:m.desde})),motivo:m.motivo}]);}catch(_){/* cola de reintento */}
      R.cambiosI={};R.modal=null;R.msg={t:'k',x:ins.nombre+' guardado en '+hechos+' '+(hechos===1?'presentación':'presentaciones')+' desde el '+m.desde.split('-').reverse().join('/')+'. Los reportes anteriores conservan su cálculo.'};
    }catch(err){m.error=(hechos?'Se guardaron '+hechos+' de '+pl.ops.length+'. ':'')+((err&&err.message)||String(err));}
    R.guardando=false;if(R.modal)repintarModal();else{const a=document.activeElement;if(a&&a.blur)a.blur();repintar();}
  }
  async function guardar(){
    if(R.modo==='insumo')return guardarInsumo();
    const m=R.modal,cs=Object.values(R.cambios),N2=AN2();
    const e=N2.validarMotivo(m.motivo);if(e.length){m.error=e.join(' ');repintarModal();return;}
    const G=grupoAct(),GP=G?G.presentaciones:[R.pres];
    const pl=planGrupo(FACT(),R.linea,GP,hoy(),cs.map(c=>Object.assign({nombre:insumo(c.factor.insumo).nombre},c)),m.aplica,m.desde);
    if(pl.errores.length||!pl.ops.length){m.error=pl.errores.join(' ')||'Nada que guardar.';repintarModal();return;}
    R.guardando=true;m.error='';repintarModal();
    let hechos=0;
    try{
      for(const o of pl.ops){await AD().guardarFactor(o.nuevo,o.anteriorId);hechos++;}
      try{await DA().registrar([{modulo:'Mermas y consumos',accion:'Cambió la receta de '+R.linea+' · '+nombreGrupo(G)+(m.aplica==='LINEA'?' (todas las presentaciones)':GP.length>1?' ('+GP.length+' presentaciones)':''),
        antes:cs.map(c=>({insumo:c.factor.insumo,valor:valorDe(c.factor,c.modo),desde:c.factor.vigenteDesde})),despues:cs.map(c=>({insumo:c.factor.insumo,valor:num(c.valor),desde:m.desde})),motivo:m.motivo}]);}catch(_){/* cola de reintento */}
      R.cambios={};R.modal=null;R.msg={t:'k',x:'Receta guardada: '+hechos+' '+(hechos===1?'factor':'factores')+' desde el '+m.desde.split('-').reverse().join('/')+'. Los reportes anteriores conservan su cálculo.'};
    }catch(err){m.error=(hechos?'Se guardaron '+hechos+' de '+pl.ops.length+'. ':'')+((err&&err.message)||String(err));}
    R.guardando=false;if(R.modal)repintarModal();else{const a=document.activeElement;if(a&&a.blur)a.blur();repintar();}
  }

  /* El panel no se repinta mientras el foco está en un campo de una ventana (112 · pintar); la confirmación se redibuja sola,
     conservando el campo con foco y la posición del cursor. */
  function repintarModal(){
    const v=document.getElementById('rc-mod');if(!v||!R.modal){repintar();return;}
    const a=document.activeElement,id=a&&a.getAttribute&&(a.getAttribute('data-rc-m')||(a.name==='rc-ap'?'ap:'+a.value:'')),pos=a&&typeof a.selectionStart==='number'?a.selectionStart:null;
    const tmp=document.createElement('div');tmp.innerHTML=modalHtml();v.replaceWith(tmp.firstElementChild);
    if(id){const n=id.startsWith('ap:')?document.querySelector(`input[name="rc-ap"][value="${id.slice(3)}"]`):document.querySelector(`[data-rc-m="${id}"]`);if(n){n.focus();if(pos!==null)try{n.setSelectionRange(pos,pos);}catch(_){}}}
  }
  /* ---------- eventos (delegados; escribir no repinta: no se pierde el foco) ---------- */
  function actualizarFila(k){
    const c=R.cambios[k],d=document.querySelector(`[data-rc-det="${CSS.escape(k)}"]`),n=Object.keys(R.cambios).length;
    const r=filas().find(x=>clave(x)===k);
    if(d&&r){const p=c?variacion(r.factor,r.modo,num(c.valor)):null;d.innerHTML=c?`Antes ${fmt(valorDe(r.factor,r.modo))} · <b class="${p>0?'up':'dn'}">${p===null?'—':(p>0?'+':'')+fmt(p,1)+' %'}</b>`:`Vigente desde ${esc(r.factor.vigenteDesde)}`;const fila=d.closest('.rc-fila');if(fila)fila.classList.toggle('cambio',!!c);}
    const b=document.getElementById('rc-barra');if(b){b.hidden=!n;const t=document.getElementById('rc-cuenta');if(t)t.textContent=n+' '+(n===1?'cambio':'cambios')+' sin guardar · se guardan juntos con una fecha y un motivo';const g=b.querySelector('[data-rc-revisar]');if(g)g.textContent='Revisar y guardar ('+n+')';}
  }
  function actualizarFilaI(k){
    const c=R.cambiosI[k],d=document.querySelector(`[data-rc-deti="${CSS.escape(k)}"]`),n=Object.keys(R.cambiosI).length,r=filasI().find(x=>claveI(x)===k);
    if(d&&r){const p=c?variacion(r.factor,r.modo,num(c.valor)):null;d.innerHTML=c?`Antes ${fmt(valorDe(r.factor,r.modo))} · <b class="${p>0?'up':'dn'}">${p===null?'—':(p>0?'+':'')+fmt(p,1)+' %'}</b>`:`Vigente desde ${esc(r.factor.vigenteDesde)}`;const fila=d.closest('.rc-fila');if(fila)fila.classList.toggle('cambio',!!c);}
    const b=document.getElementById('rc-barra');if(b){b.hidden=!n;const t=document.getElementById('rc-cuenta');if(t)t.textContent=n+' '+(n===1?'cambio':'cambios')+' sin guardar · se guardan juntos con una fecha y un motivo';const g=b.querySelector('[data-rc-revisar]');if(g)g.textContent='Revisar y guardar ('+n+')';}
  }
  const hayCambios=()=>Object.keys(R.cambios).length+Object.keys(R.cambiosI).length>0;
  document.addEventListener('input',ev=>{
    const t=ev.target;if(!t||!t.hasAttribute)return;
    if(t.hasAttribute&&t.hasAttribute('data-rc-k')){
      const k=t.getAttribute('data-rc-k'),r=filas().find(x=>clave(x)===k);if(!r)return;
      const v=num(t.value);
      if(t.value.trim()===''||v===valorDe(r.factor,r.modo))delete R.cambios[k];else R.cambios[k]={factor:r.factor,modo:r.modo,valor:t.value.trim()};
      actualizarFila(k);return;
    }
    if(t.hasAttribute('data-rc-ki')){
      const k=t.getAttribute('data-rc-ki'),r=filasI().find(x=>claveI(x)===k);if(!r)return;
      const v=num(t.value);
      if(t.value.trim()===''||v===valorDe(r.factor,r.modo))delete R.cambiosI[k];else R.cambiosI[k]={factor:r.factor,modo:r.modo,valor:t.value.trim(),pres:r.pres};
      actualizarFilaI(k);return;
    }
    if(t.hasAttribute&&t.hasAttribute('data-rc-m')&&R.modal){R.modal[t.getAttribute('data-rc-m')]=t.value;if(t.getAttribute('data-rc-m')!=='motivo')repintarModal();}
  });
  document.addEventListener('change',ev=>{
    const t=ev.target;if(!t)return;
    if(t.hasAttribute&&t.hasAttribute('data-rc-ins')){if(Object.keys(R.cambiosI).length&&!confirmarSalir())return void(t.value=R.ins);R.ins=t.value;R.cambiosI={};R.msg=null;repintar();return;}
    if(t.hasAttribute&&t.hasAttribute('data-rc-pres')){if(Object.keys(R.cambios).length&&!confirmarSalir())return void(t.value=R.pres);R.pres=t.value;R.cambios={};R.msg=null;repintar();return;}
    if(t.name==='rc-ap'&&R.modal){R.modal.aplica=t.value;repintarModal();}
  });
  const confirmarSalir=()=>{try{return W.confirm('Hay cambios sin guardar en esta receta. ¿Descartarlos?');}catch(_){return false;}};
  document.addEventListener('click',ev=>{
    const g=s=>ev.target.closest&&ev.target.closest('['+s+']');let b;
    if((b=g('data-rc-linea'))){const l=b.getAttribute('data-rc-linea');if(l===R.linea)return;if(hayCambios()&&!confirmarSalir())return;R.linea=l;R.pres='';R.tam=null;R.grupo='';R.ins='';R.cambios={};R.cambiosI={};R.msg=null;repintar();return;}
    if((b=g('data-rc-tam'))){const t=Number(b.getAttribute('data-rc-tam'));if(t===R.tam)return;if(Object.keys(R.cambios).length&&!confirmarSalir())return;R.tam=t;R.grupo='';R.pres='';R.cambios={};R.msg=null;repintar();return;}
    if((b=g('data-rc-grupo'))){const k=b.getAttribute('data-rc-grupo');if(k===R.grupo)return;if(Object.keys(R.cambios).length&&!confirmarSalir())return;R.grupo=k;R.pres='';R.cambios={};R.msg=null;repintar();return;}
    if((b=g('data-rc-modo'))){const md=b.getAttribute('data-rc-modo');if(md===R.modo)return;if(hayCambios()&&!confirmarSalir())return;R.modo=md;R.cambios={};R.cambiosI={};R.msg=null;repintar();return;}
    if(g('data-rc-todas-ok')){const inp=document.querySelector('[data-rc-todas]'),v=inp&&inp.value.trim();if(!v||!(num(v)>0))return;
      filasI().forEach(r=>{const k=claveI(r);if(num(v)===valorDe(r.factor,r.modo))delete R.cambiosI[k];else R.cambiosI[k]={factor:r.factor,modo:r.modo,valor:v,pres:r.pres};});R.msg=null;repintar();return;}
    if(g('data-rc-descartar')){R.cambios={};R.cambiosI={};R.msg=null;repintar();return;}
    if(g('data-rc-revisar')){const u=upp();R.modal={desde:manana(hoy()),aplica:'PRESENTACION',motivo:'',prod:'10000',upp:u?String(u):'',error:''};repintar();return;}
    if(g('data-rc-volver')){if(!R.guardando){R.modal=null;repintar();}return;}
    if(g('data-rc-guardar')){guardar();return;}
    if(g('data-rc-agregar')||g('data-rc-completar')){
      // En el Asistente se agrega en su pestaña de Factores; en Administración, con el formulario de factor nuevo del panel.
      if(typeof state!=='undefined'&&state.currentTab==='asistente'&&typeof W.apIr==='function'){W.apIr('insumos','factores');return;}
      if(typeof W.adm2NuevoFactor==='function')W.adm2NuevoFactor(R.linea,'*',R.pres);return;}
  });

  W.glacialAdminReceta=Object.assign({html,estado:R,estilos},NUCLEO);
})(typeof window!=='undefined'?window:globalThis);
