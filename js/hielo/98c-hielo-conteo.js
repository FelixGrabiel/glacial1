/* =====================================================================================================================
   HIELO · CONTEO DE MÁQUINAS (09/12/2026) · docs/hielo/conteo-maquinas.md
   Pedido: «conteo de máquinas y que el sistema avise si se llega a cumplir todo lo de la programación o no».
   El supervisor, con las máquinas vacías, anota las bolsas por caída de cada máquina (M1, M2, M3 L1, M3 L2, M4…M7) y los minutos por caída.
   Desde el INICIO del turno hasta el fin: caídas = minutos del turno ÷ minutos por caída (enteras); kg = caídas × bolsas × 3.25 kg.
   Se compara con los kg programados del turno (bolsas programadas × kg reales de cada presentación) y el Inicio de Hielo muestra
   «Alcanza» (verde) o «No alcanza: faltan X kg» (rojo).
   Datos: hieloConteos/{fecha_TURNO} (TURNO = DÍA o NOCHE, el bloque del Inicio; Día incluye el Intermedio). Servidor: glacial_80.
   Lógica pura y pruebas: tests/hielo-conteo.test.js. Cargar después de 98-hielo-inicio.js.
   ===================================================================================================================== */
(function(raiz){
  'use strict';
  const N=raiz.glacialHieloNucleo||(typeof require!=='undefined'?require('./97-hielo.js'):null);
  const MAQUINAS=['M1','M2','M3 L1','M3 L2','M4','M5','M6','M7'];
  const KG_BOLSA=3.25;
  const HORARIO={'DÍA':['07:00','19:00'],NOCHE:['19:00','07:00']};
  const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=n=>Number(n||0).toLocaleString('es-PE',{maximumFractionDigits:0});
  const num=v=>{const n=Number(String(v==null?'':v).replace(',','.'));return Number.isFinite(n)?n:0;};
  const esHora=h=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(h||''));
  const bloque=t=>String(t||'').toUpperCase()==='NOCHE'?'NOCHE':'DÍA';
  const idConteo=(fecha,turno)=>fecha+'_'+bloque(turno);
  /** Nombre de máquina normalizado: «m3l1», «M3 - L1», «M3 lado 1» → «M3 L1»; «m4» → «M4». '' si no es una máquina conocida. */
  function maquinaDe(t){
    const s=String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/LADO/g,'L').replace(/[^A-Z0-9]/g,'');
    const m=/^M(\d)(?:L(\d))?$/.exec(s);if(!m)return '';
    const n=m[2]?'M'+m[1]+' L'+m[2]:'M'+m[1];
    return MAQUINAS.includes(n)?n:'';
  }
  /** Texto de WhatsApp «*CONTEO MAQUINAS DE HIELO* M4: 41 …» → {valores:{M4:41,…}, errores:[]}. */
  function interpretarTexto(texto){
    const valores={},errores=[];
    String(texto||'').split(/\r?\n/).forEach(l=>{
      const lin=l.replace(/\*/g,'').trim();if(!lin||/conteo/i.test(lin))return;
      const m=/^(.+?)\s*[:=\-]\s*(\d+)\s*$/.exec(lin);
      if(!m){errores.push('No se entiende: «'+lin+'»');return;}
      const q=maquinaDe(m[1]);if(!q){errores.push('Máquina desconocida: «'+m[1].trim()+'»');return;}
      valores[q]=Number(m[2]);
    });
    return {valores,errores};
  }
  /** Minutos entre dos horas (cruza la medianoche). */
  function minutosTurno(inicio,fin){
    if(!esHora(inicio)||!esHora(fin))return 0;
    const m=h=>{const [a,b]=h.split(':').map(Number);return a*60+b;};
    let d=(m(fin)-m(inicio)+1440)%1440;return d===0?1440:d;
  }
  /** Kg y bolsas programadas de un turno (programas = documentos de hieloProgramacion del bloque). */
  function programadoKg(programas,kgDe){
    let kg=0,bolsas=0;const kd=kgDe||(N&&N.kgDe)||(()=>0);
    (programas||[]).forEach(p=>(p&&p.items||[]).forEach(i=>{const b=Math.max(0,Math.round(num(i.bolsas)));bolsas+=b;kg+=b*kd(i.presentacion);}));
    return {kg:Math.round(kg*100)/100,bolsas};
  }
  /** Cálculo PURO. conteo={inicio,fin,maquinas:{M1:{bolsas,min}}}. */
  function calcular(conteo,programas,opc){
    const o=opc||{},kgBolsa=o.kgBolsa>0?o.kgBolsa:KG_BOLSA,c=conteo||{},mins=minutosTurno(c.inicio,c.fin);
    const filas=MAQUINAS.map(q=>{const x=(c.maquinas||{})[q]||{},b=Math.max(0,Math.round(num(x.bolsas))),mn=Math.max(0,num(x.min));
      const activa=b>0&&mn>0,caidas=activa?Math.floor(mins/mn):0,bt=caidas*b;
      return {maquina:q,bolsas:b,min:mn,activa,caidas,bolsasTurno:bt,kg:Math.round(bt*kgBolsa*100)/100,kgMin:activa?b*kgBolsa/mn:0};});
    const act=filas.filter(f=>f.activa),kg=Math.round(act.reduce((s,f)=>s+f.kg,0)*100)/100,kgMin=act.reduce((s,f)=>s+f.kgMin,0);
    const p=programadoKg(programas,o.kgDe),falta=Math.max(0,Math.round((p.kg-kg)*100)/100);
    const sinMin=filas.filter(f=>f.bolsas>0&&!(f.min>0)).map(f=>f.maquina);
    return {minutos:mins,filas,activas:act.length,bolsasPorCaida:act.reduce((s,f)=>s+f.bolsas,0),bolsasTurno:act.reduce((s,f)=>s+f.bolsasTurno,0),kg,
      kgProgramado:p.kg,bolsasProgramadas:p.bolsas,cumplimiento:p.kg>0?kg/p.kg:null,alcanza:p.kg>0?kg>=p.kg:null,faltaKg:falta,
      faltaMin:falta>0&&kgMin>0?Math.ceil(falta/kgMin):null,sinMinutos:sinMin,kgBolsa};
  }
  const durTxt=m=>{if(!(m>0))return '';const h=Math.floor(m/60),r=m%60;return (h?h+' h':'')+(h&&r?' ':'')+(r?r+' min':'');};
  /** Mensaje del aviso: {nivel:'ok'|'bad'|'info', titulo, detalle}. */
  function aviso(r,c){
    const fin=c&&c.fin?' hasta las '+c.fin:'';
    if(!r.activas)return {nivel:'info',titulo:'Falta el conteo de máquinas',detalle:'Anota las bolsas por caída y los minutos por caída de cada máquina (con las máquinas vacías).'};
    if(!r.minutos)return {nivel:'info',titulo:'Falta el horario del turno',detalle:'Anota la hora de inicio y de fin del turno.'};
    if(r.kgProgramado<=0)return {nivel:'info',titulo:'Sin programación en este turno',detalle:'Las máquinas darían '+fmt(r.kg)+' kg'+fin+'.'};
    const pct=Math.round(r.cumplimiento*100);
    if(r.alcanza)return {nivel:'ok',titulo:'Alcanza para la programación',detalle:'Las máquinas dan '+fmt(r.kg)+' kg'+fin+': '+pct+' % de lo programado (sobran '+fmt(r.kg-r.kgProgramado)+' kg).'};
    return {nivel:'bad',titulo:'No alcanza para la programación: faltan '+fmt(r.faltaKg)+' kg'+(r.faltaMin?' (≈ '+durTxt(r.faltaMin)+' más de máquinas)':''),
      detalle:'Con lo que dan las máquinas'+fin+' se cubre el '+pct+' % de lo programado. Revisa arrancar otra máquina o mover parte de la programación a otro turno.'};
  }
  const API={MAQUINAS,KG_BOLSA,HORARIO,maquinaDe,interpretarTexto,minutosTurno,programadoKg,calcular,aviso,idConteo,bloque};
  if(typeof module!=='undefined'&&module.exports)module.exports=API;
  if(typeof window==='undefined'||raiz!==window)return;

  /* ---------- datos ---------- */
  const COL='hieloConteos';
  const D=()=>window.glacialHieloDatos;
  const usr=()=>(typeof state!=='undefined'&&state.user)||null;
  const S={docs:[],escucha:null,ed:null,clave:'',msg:'',guardando:false};
  const puedeEditar=()=>{try{return !!(D()&&D().puedeRegistrar&&D().puedeRegistrar());}catch(_){return false;}};
  const hoyMenos=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
  function escuchar(){
    if(S.escucha||typeof db==='undefined')return;
    try{S.escucha=db.collection(COL).where('fecha','>=',hoyMenos(7)).onSnapshot(s=>{S.docs=masNuevos(S.docs,s.docs.map(d=>d.data()).filter(x=>x&&x.id));
      // Llegó otra versión del conteo que se está viendo y aquí no hay nada escrito sin guardar: se muestra la nueva.
      if(S.ed&&!S.sucio){const g=S.docs.find(d=>d.id===S.clave);if(g&&Number(g.rev||0)!==Number(S.ed.rev||0))S.ed=null;}
      pintar();pintarHist();
      // «Avance y cierre» del módulo de Hielo muestra el aviso del conteo guardado: se repinta cuando llega.
      try{const U=window.glacialHieloUI,h=document.getElementById('hielo-screen');if(U&&U.S&&(U.S.vista==='avance'||U.S.vista==='inicio')&&h&&h.style.display!=='none')U.pintar();}catch(_){/* sin módulo */}},e=>{S.msg='No se pudo leer el conteo: '+((e&&e.message)||e);pintar();});}catch(_){/* sin base */}
  }
  if(window.glacialCierresSesion)window.glacialCierresSesion.push(()=>{if(typeof S.escucha==='function'){try{S.escucha();}catch(_){}}S.escucha=null;S.docs=[];S.ed=null;S.sucio=false;});
  /* 11/12/2026: el aviso en tiempo real puede llegar DESPUÉS de guardar; sin esto la pantalla volvía al conteo «nuevo» (rev 0) y el
     siguiente «Guardar conteo» decía «Otra persona guardó este conteo» aunque nadie más lo había tocado. Se queda la versión más nueva. */
  function masNuevos(actual,llegan){
    const porId=new Map((actual||[]).filter(x=>x&&x.id).map(x=>[x.id,x]));
    return (llegan||[]).map(x=>{const a=porId.get(x.id);return a&&Number(a.rev||0)>Number(x.rev||0)?a:x;});
  }

  /* 11/12/2026: la tarjeta también vive DENTRO del módulo de Hielo (menú «Conteo de máquinas», solo Hielo en cubos), con su propia
     fecha y turno. El Inicio general sigue teniendo la suya: se trabaja con la caja de la pantalla que se ve. */
  const enModulo=()=>{const h=document.getElementById('hielo-screen');return !!(h&&h.style.display!=='none'&&h.querySelector('[data-hlc-caja]'));};
  const caja=()=>{const h=document.getElementById('hielo-screen');
    return (enModulo()&&h.querySelector('[data-hlc-caja]'))||document.querySelector('#main [data-hlc-caja]')||document.querySelector('[data-hlc-caja]');};
  /** Fecha y bloque que muestra el Inicio (el selector de arriba), o los del módulo de Hielo si se está ahí. */
  function contexto(){
    if(S.ctxModulo&&enModulo())return {fecha:S.ctxModulo.fecha,turno:bloque(S.ctxModulo.turno)};
    let fecha='',turno='';
    try{const e=typeof cpDatosEjecutivo==='function'?cpDatosEjecutivo():null;if(e){fecha=e.fecha;turno=e.turno;}}catch(_){/* sin resumen */}
    if(!fecha){const c=(typeof cpCtx==='function'?cpCtx():null)||{};fecha=c.fechaOperativa;turno=c.turno;}
    return {fecha,turno:bloque(turno)};
  }
  function programasDe(fecha,turno){
    const ts=turno==='NOCHE'?['NOCHE']:['DÍA','INTERMEDIO'];
    return ((D()&&D().cache.programacion)||[]).filter(p=>p&&(!p.producto||p.producto==='CUBOS')&&p.fecha===fecha&&ts.includes(p.turno));
  }
  /** Conteo guardado o uno nuevo con el horario del reporte del turno (o el de siempre). */
  function base(fecha,turno){
    const g=S.docs.find(d=>d.id===idConteo(fecha,turno));
    if(g)return JSON.parse(JSON.stringify(g));
    const rep=((D()&&D().cache.reportes)||[]).find(r=>r&&(!r.producto||r.producto==='CUBOS')&&r.fecha===fecha&&r.turno===turno);
    const h=HORARIO[turno];
    return {id:idConteo(fecha,turno),fecha,turno,inicio:rep&&esHora(rep.horaInicio)?rep.horaInicio:h[0],fin:rep&&esHora(rep.horaFin)?rep.horaFin:h[1],maquinas:{},rev:0,nuevo:true};
  }

  /* ---------- pantalla ---------- */
  function estilos(){
    if(document.getElementById('hlc-css'))return;
    const s=document.createElement('style');s.id='hlc-css';
    s.textContent='.hlc-card{border:1px solid #dfe4ea;border-left:8px solid #f0a33a;border-radius:12px;background:#fff;padding:12px 16px;margin-bottom:12px;box-shadow:0 3px 12px rgba(17,57,91,.055)}'+
      '.hlc-card h3{margin:0;font-size:14px;letter-spacing:.04em;color:#033350}.hlc-sub{font-size:12px;color:#5a6b7b;margin:2px 0 0}'+
      '.hlc-maq{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:8px;margin-top:10px}.hlc-m{border:1px solid #d6e1ea;border-radius:10px;padding:6px 8px;text-align:center}'+
      '.hlc-m b{display:block;font-size:13px;color:#033350}.hlc-m label{display:block;font-size:10px;font-weight:700;color:#5a6b7b;text-transform:uppercase;margin-top:4px}'+
      '.hlc-m input{width:100%;box-sizing:border-box;text-align:center;font-weight:700;border:1px solid #cfd9e3;border-radius:7px;padding:4px;font-size:15px}.hlc-m input.hlc-b.hlc-b{border:1.5px solid #f0a33a !important;background:#fff8ee !important;font-size:18px}'+
      '.hlc-m.hlc-off{opacity:.55}.hlc-m small{display:block;font-size:11px;color:#7a8794;margin-top:3px}'+
      '.hlc-fila{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin-top:10px}.hlc-fila label{font-size:12px;font-weight:600;color:#46627a}.hlc-fila input[type=time]{display:block;padding:6px;border:1px solid #cfd9e3;border-radius:7px}'+
      '.hlc-fila textarea{display:block;width:260px;max-width:100%;height:38px;padding:6px;border:1px solid #cfd9e3;border-radius:7px;font-size:12px}'+
      '.hlc-av{border-radius:12px;padding:12px 14px;margin-top:12px}.hlc-av h4{margin:0;font-size:16px}.hlc-av p{margin:4px 0 0;font-size:13px}'+
      '.hlc-ok{background:#e6f4ea;border:1px solid #a6d8b5;color:#0f5a32}.hlc-bad{background:#fdecea;border:1px solid #f5b5ae;color:#8a1c14}.hlc-info{background:#f3f8fc;border:1px solid #d6e1ea;color:#264c6b}'+
      '.hlc-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-top:10px}.hlc-k div{background:#fff;border:1px solid #e1edf5;border-radius:10px;padding:6px 10px;color:#033350}'+
      '.hlc-k span{display:block;font-size:10px;font-weight:700;color:#46627a;text-transform:uppercase}.hlc-k b{font-size:19px}'+
      '.hlc-det{margin-top:10px}.hlc-det summary{cursor:pointer;font-size:13px;font-weight:600;color:#0b6aa2}.hlc-tab{overflow-x:auto}.hlc-tab table{width:100%;border-collapse:collapse;font-size:13px;margin-top:6px}'+
      '.hlc-tab th,.hlc-tab td{padding:5px 8px;border-bottom:1px solid #eef2f6;text-align:right}.hlc-tab th:first-child,.hlc-tab td:first-child{text-align:left}.hlc-msg{font-size:12px;margin-top:6px;color:#8a1c14}'+
      '.hlc-hist{border-left-color:#0b6aa2}.hlc-hist .hlc-tab td{vertical-align:top}.hlc-acc{white-space:nowrap}.hlc-res{font-weight:700}.hlc-res-ok{color:#0f5a32}.hlc-res-bad{color:#8a1c14}.hlc-res-info{color:#5a6b7b}'+
      '.hlc-camb td{background:#f7fafc;text-align:left!important;font-size:12px;color:#33475b}.hlc-camb div{padding:2px 0}.hlc-btn-rojo{color:#9b1c1c;border-color:#f5b5ae}'+
      '.hlc-borrar{display:grid;gap:8px;max-width:520px}.hlc-borrar label{display:grid;gap:4px;font-weight:600}.hlc-borrar textarea{width:100%;box-sizing:border-box;min-height:54px;padding:6px;border:1px solid #cfd9e3;border-radius:7px;font:inherit}';
    document.head.appendChild(s);
  }
  function html(){return htmlCon(contexto());}
  function htmlCon(ctx){
    if(!ctx||!ctx.fecha)return '';
    const clave=idConteo(ctx.fecha,ctx.turno);
    if(!S.ed||S.clave!==clave){S.ed=base(ctx.fecha,ctx.turno);S.clave=clave;S.sucio=false;}
    const c=S.ed,ed=puedeEditar(),dis=ed?'':' disabled',r=calcular(c,programasDe(ctx.fecha,ctx.turno)),a=aviso(r,c);
    const guardado=S.docs.find(d=>d.id===clave);
    const pct=r.cumplimiento===null?'—':Math.round(r.cumplimiento*100)+' %';
    return '<div class="hlc-top"><h3>CONTEO DE MÁQUINAS · '+(ctx.turno==='NOCHE'?'Noche':'Día + Intermedio')+'</h3>'+
      '<p class="hlc-sub">Con las máquinas vacías: bolsas por caída y minutos por caída de cada máquina. Se cuenta desde el inicio del turno ('+KG_BOLSA+' kg por bolsa). Deja vacía una máquina parada.</p></div>'+
      '<div class="hlc-maq">'+MAQUINAS.map(q=>{const x=c.maquinas[q]||{},f=r.filas.find(y=>y.maquina===q);
        return '<div class="hlc-m'+(f.activa?'':' hlc-off')+'"><b>'+q+'</b><label>Bolsas/caída</label><input class="hlc-b" inputmode="numeric" data-hlc-q="'+q+'" data-hlc-k="bolsas" value="'+esc(x.bolsas||'')+'" aria-label="'+q+' bolsas por caída"'+dis+'>'+
          '<label>Min/caída</label><input inputmode="numeric" data-hlc-q="'+q+'" data-hlc-k="min" value="'+esc(x.min||'')+'" aria-label="'+q+' minutos por caída"'+dis+'>'+
          '<small>'+(f.activa?f.caidas+' caídas':'parada')+'</small></div>';}).join('')+'</div>'+
      '<div class="hlc-fila"><label>Inicio del turno<input type="time" data-hlc-h="inicio" value="'+esc(c.inicio)+'"'+dis+'></label><label>Fin<input type="time" data-hlc-h="fin" value="'+esc(c.fin)+'"'+dis+'></label>'+
      (ed?'<label>Pegar texto de WhatsApp<textarea data-hlc-pegar placeholder="*CONTEO MAQUINAS DE HIELO* M4: 41 …"></textarea></label><button type="button" class="btn btn-primary btn-sm" data-hlc-guardar'+(S.guardando?' disabled':'')+'>'+(S.guardando?'Guardando…':'Guardar conteo')+'</button>':'')+
      (guardado?'<span class="hlc-sub">Guardado por '+esc(guardado.actualizadoPor||'—')+'</span>':'<span class="hlc-sub">Sin guardar</span>')+'</div>'+
      (S.msg?'<div class="hlc-msg"'+(S.msg==='Conteo guardado.'?' style="color:#0f5a32;font-weight:600"':'')+' role="status">'+esc(S.msg)+'</div>':'')+
      '<div class="hlc-av hlc-'+a.nivel+'" role="status"><h4>'+(a.nivel==='ok'?'✅ ':a.nivel==='bad'?'⚠️ ':'')+esc(a.titulo)+'</h4><p>'+esc(a.detalle)+'</p>'+
      (r.activas?'<div class="hlc-k"><div><span>Bolsas por caída</span><b>'+fmt(r.bolsasPorCaida)+'</b></div><div><span>Hielo en el turno</span><b>'+fmt(r.kg)+' kg</b></div>'+
        '<div><span>Programado</span><b>'+fmt(r.kgProgramado)+' kg</b></div><div><span>Cumplimiento</span><b>'+pct+'</b></div></div>':'')+'</div>'+
      (r.activas?'<details class="hlc-det"><summary>Detalle por máquina</summary><div class="hlc-tab"><table><thead><tr><th>Máquina</th><th>Bolsas/caída</th><th>Min/caída</th><th>Caídas</th><th>Bolsas</th><th>Kg</th></tr></thead><tbody>'+
        r.filas.filter(f=>f.activa).map(f=>'<tr><td>'+f.maquina+'</td><td>'+f.bolsas+'</td><td>'+f.min+'</td><td>'+f.caidas+'</td><td>'+fmt(f.bolsasTurno)+'</td><td>'+fmt(f.kg)+'</td></tr>').join('')+
        '</tbody></table></div><p class="hlc-sub">Turno de '+durTxt(r.minutos)+'. Programado: '+fmt(r.bolsasProgramadas)+' bolsas × kg real de cada presentación.</p></details>':'')+
      (r.sinMinutos.length?'<div class="hlc-msg">Falta el tiempo por caída de: '+r.sinMinutos.join(', ')+'.</div>':'');
  }
  function pintar(){
    const el=caja();if(!el)return;
    const foco=document.activeElement&&el.contains(document.activeElement)?document.activeElement:null;
    if(foco&&foco.tagName!=='BUTTON')return;      // no interrumpir mientras se escribe
    el.innerHTML=html();
  }
  function repintarCalculo(){
    const el=caja();if(!el)return;
    const ae=document.activeElement,sel=ae&&ae.dataset?(ae.dataset.hlcQ?'[data-hlc-q="'+ae.dataset.hlcQ+'"][data-hlc-k="'+ae.dataset.hlcK+'"]':ae.dataset.hlcH?'[data-hlc-h="'+ae.dataset.hlcH+'"]':''):'';
    el.innerHTML=html();
    if(sel){const n=el.querySelector(sel);if(n){n.focus();try{const v=n.value.length;n.setSelectionRange(v,v);}catch(_){/* time */}}}
  }
  async function guardar(){
    if(!puedeEditar()||S.guardando)return;
    const D_=D(),c=S.ed,u=(typeof firebase!=='undefined'&&firebase.auth&&firebase.auth().currentUser)||null,nombre=(usr()&&(usr().nombre||usr().username))||'';
    const maq={};MAQUINAS.forEach(q=>{const x=c.maquinas[q]||{},b=Math.max(0,Math.round(num(x.bolsas))),m=Math.max(0,num(x.min));if(b>0||m>0)maq[q]={bolsas:b,min:m};});
    const r=calcular(Object.assign({},c,{maquinas:maq}),programasDe(c.fecha,c.turno));
    if(!r.activas){S.msg='Anota al menos una máquina con sus bolsas y minutos por caída.';pintar();return;}
    if(r.sinMinutos.length){S.msg='Falta el tiempo por caída de: '+r.sinMinutos.join(', ')+'.';pintar();return;}
    if(!r.minutos){S.msg='Anota la hora de inicio y de fin del turno.';pintar();return;}
    S.guardando=true;S.msg='';pintar();
    try{
      const ref=db.collection(COL).doc(c.id),en=typeof window.tareoAhoraServidor==='function'?window.tareoAhoraServidor():Date.now();
      let nuevo=null;
      await db.runTransaction(async tx=>{
        const s=await tx.get(ref),prev=s.exists?s.data():null;
        if(Number(prev&&prev.rev||0)!==Number(c.rev||0)){
          const e=new Error('conflicto');e.prev=prev;throw e;
        }
        nuevo={id:c.id,fecha:c.fecha,turno:c.turno,inicio:c.inicio,fin:c.fin,maquinas:maq,kgBolsa:KG_BOLSA,
          resultado:{kg:r.kg,kgProgramado:r.kgProgramado,alcanza:r.alcanza,faltaKg:r.faltaKg},rev:(Number(prev&&prev.rev)||0)+1,
          // Cada guardado deja su foto completa (quién, cuándo, máquinas y horario) para el historial del conteo.
          historial:(prev&&prev.historial||[]).concat([{por:nombre,en,kg:r.kg,inicio:c.inicio,fin:c.fin,maquinas:maq}]).slice(-30),actualizadoPor:nombre,actualizadoUid:(u&&u.uid)||'',actualizadoEn:en};
        tx.set(ref,nuevo);
      });
      // Lo guardado queda en pantalla con su número de versión: el siguiente «Guardar conteo» ya no choca consigo mismo.
      S.docs=S.docs.filter(d=>d.id!==nuevo.id).concat([nuevo]);
      S.ed=JSON.parse(JSON.stringify(nuevo));S.sucio=false;S.msg='Conteo guardado.';
      H.borrados=(H.borrados||[]).filter(x=>x!==nuevo.id);setTimeout(pintarHist,0);
    }catch(e){
      if(e&&e.message==='conflicto'){
        // Otra persona guardó antes: NO se pierde lo escrito. Se toma su versión como base y se pide confirmar.
        const p=e.prev||{},hora=p.actualizadoEn?new Date(Number(p.actualizadoEn)).toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit',hour12:false}):'';
        S.ed.rev=Number(p.rev||0);if(p.id)S.docs=S.docs.filter(d=>d.id!==p.id).concat([p]);
        S.msg='No se guardó: '+(p.actualizadoPor||'otra persona')+(hora?' guardó este conteo a las '+hora:' guardó este conteo')+'. Tus números siguen en pantalla: revisa y pulsa «Guardar conteo» otra vez para dejar los tuyos.';
      }else S.msg='No se guardó: '+((e&&e.message)||e);
    }
    S.guardando=false;if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();pintar();
  }
  if(typeof document!=='undefined'){
    document.addEventListener('input',e=>{
      const t=e.target;if(!t||!t.closest||!t.closest('[data-hlc-caja]')||!S.ed)return;
      S.sucio=true;if(S.msg==='Conteo guardado.')S.msg='';
      if(t.dataset.hlcQ){const q=t.dataset.hlcQ;S.ed.maquinas[q]=Object.assign({},S.ed.maquinas[q],{[t.dataset.hlcK]:t.value.replace(/[^\d.,]/g,'')});repintarCalculo();}
      else if(t.dataset.hlcH){S.ed[t.dataset.hlcH]=t.value;repintarCalculo();}
      else if(t.hasAttribute('data-hlc-pegar')){
        const p=interpretarTexto(t.value);if(!Object.keys(p.valores).length)return;
        Object.keys(p.valores).forEach(q=>{S.ed.maquinas[q]=Object.assign({},S.ed.maquinas[q],{bolsas:String(p.valores[q])});});
        S.msg=p.errores.length?p.errores.join(' · '):'';t.value='';t.blur();pintar();
      }
    });
    document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('[data-hlc-guardar]'))guardar();});
    // Historial de conteos
    document.addEventListener('change',e=>{
      const t=e.target;if(!t||!t.dataset||!t.dataset.hlcHf)return;
      H[t.dataset.hlcHf]=t.value;H.msg='';
      if(t.dataset.hlcHf==='turno')pintarHist();else{H.lista=null;cargarHistorial();}
    });
    document.addEventListener('input',e=>{const t=e.target;if(t&&t.hasAttribute&&t.hasAttribute('data-hlc-hmotivo')&&H.borrar){H.borrar.motivo=t.value;
      const b=document.querySelector('#hlc-hist [data-hlc-hconf]');if(b)b.disabled=!(t.value.trim().length>=5)||H.borrar.enCurso;}});
    document.addEventListener('click',async e=>{
      const t=e.target&&e.target.closest?e.target.closest('#hlc-hist button'):null;if(!t)return;
      if(t.dataset.hlcHver){const [f,tu]=t.dataset.hlcHver.split('|');if(typeof window.hlIrConteo==='function')window.hlIrConteo(f,tu);
        const h=document.getElementById('hielo-screen');if(h)h.scrollTop=0;return;}
      if(t.dataset.hlcHcamb){const id=t.dataset.hlcHcamb;H.abiertos[id]=!H.abiertos[id];pintarHist();return;}
      if(t.dataset.hlcHborrar){if(!esAdmin())return;H.borrar={id:t.dataset.hlcHborrar,motivo:'',enCurso:false,error:''};H.msg='';pintarHist();
        const m=document.querySelector('#hlc-hist [data-hlc-hmotivo]');if(m)m.focus();return;}
      if(t.hasAttribute('data-hlc-hcancel')){H.borrar=null;pintarHist();return;}
      if(t.hasAttribute('data-hlc-hconf')&&H.borrar&&!H.borrar.enCurso){
        const B=H.borrar;B.enCurso=true;if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();pintarHist();
        try{
          await borrarConteo(B.id,B.motivo);
          H.borrados=(H.borrados||[]).concat([B.id]);H.lista=(H.lista||[]).filter(x=>x.id!==B.id);S.docs=S.docs.filter(x=>x.id!==B.id);
          if(S.clave===B.id){S.ed=null;S.clave='';}
          H.borrar=null;H.msg='Conteo borrado. Quedó una copia con el motivo.';
          const U=window.glacialHieloUI;if(U&&U.pintar)U.pintar();else{pintar();pintarHist();}
        }catch(err){B.enCurso=false;B.error='No se borró: '+((err&&err.message)||err);pintarHist();}
      }
    });
  }
  if(D()&&D().alCambiar)D().alCambiar(pintar);
  if(typeof renderCentroPerfil==='function'){
    const anterior=renderCentroPerfil;
    renderCentroPerfil=function(main){
      const r=anterior.apply(this,arguments);
      try{
        const m=main||document.getElementById('main'),hi=m&&m.querySelector('#hli-inicio');
        if(hi&&!m.querySelector('#hlc-conteo')){estilos();escuchar();hi.insertAdjacentHTML('afterend','<section id="hlc-conteo" data-hlc-caja class="hlc-card" aria-label="Conteo de máquinas de hielo">'+html()+'</section>');}
      }catch(e){console.warn('Conteo de máquinas de Hielo:',e&&e.message||e);}
      return r;
    };
    window.renderCentroPerfil=renderCentroPerfil;
  }
  /** Tarjeta para la pantalla «Conteo de máquinas» del módulo de Hielo (97-hielo.js), con el historial debajo. */
  function htmlModulo(fecha,turno){
    estilos();escuchar();S.ctxModulo={fecha,turno:bloque(turno)};
    if(!H.lista&&!H.cargando)setTimeout(cargarHistorial,0);
    return '<section id="hlc-conteo-mod" data-hlc-caja class="hlc-card" aria-label="Conteo de máquinas de hielo">'+htmlCon({fecha,turno:bloque(turno)})+'</section>'+
      '<section id="hlc-hist" class="hlc-card hlc-hist" aria-label="Historial de conteos">'+htmlHistorial()+'</section>';
  }

  /* ---------- Historial de conteos y borrado (solo Administrador) · 11/12/2026 ----------
     Lista los conteos guardados entre dos fechas: máquinas, kg, programado, resultado y quién. «Ver» lo abre arriba; «Cambios» muestra cada
     guardado (hora, quién, kg y bolsas por máquina). «Borrar» solo lo ve el Administrador: pide motivo y deja una copia en
     hieloConteosEliminados en la misma transacción (servidor: glacial_81). */
  const COL_ELIM='hieloConteosEliminados';
  const H={desde:'',hasta:'',turno:'TODOS',lista:null,cargando:false,error:'',abiertos:{},borrar:null};
  const esAdmin=()=>{try{return !!(D()&&D().esAdmin&&D().esAdmin());}catch(_){return false;}};
  const fechaCorta=f=>{const p=String(f||'').split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:String(f||'');};
  const horaDe=ms=>{const n=Number(ms);if(!(n>0))return '';const d=new Date(n);return d.toLocaleDateString('es-PE',{day:'2-digit',month:'2-digit'})+' '+d.toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit',hour12:false});};
  async function cargarHistorial(){
    if(typeof db==='undefined')return;
    if(!H.hasta)H.hasta=hoyMenos(0);if(!H.desde)H.desde=hoyMenos(7);
    H.cargando=true;H.error='';pintarHist();
    try{
      const snap=await db.collection(COL).where('fecha','>=',H.desde).get();
      H.lista=snap.docs.map(d=>d.data()).filter(x=>x&&x.id&&x.fecha<=H.hasta);
    }catch(e){H.error='No se pudo leer el historial: '+((e&&e.message)||e);H.lista=H.lista||[];}
    H.cargando=false;pintarHist();
  }
  function filasHistorial(){
    // Lo recién guardado en esta pantalla (o recibido en vivo) manda sobre lo leído al abrir el historial.
    const porId=new Map((H.lista||[]).map(x=>[x.id,x]));
    S.docs.forEach(d=>{if(d.fecha>=H.desde&&d.fecha<=H.hasta){const a=porId.get(d.id);if(!a||Number(d.rev||0)>=Number(a.rev||0))porId.set(d.id,d);}});
    (H.borrados||[]).forEach(id=>porId.delete(id));
    return [...porId.values()].filter(x=>H.turno==='TODOS'||x.turno===H.turno)
      .sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha))||(a.turno==='NOCHE'?-1:1)-(b.turno==='NOCHE'?-1:1));
  }
  function resultadoTxt(x){
    const r=calcular(x,programasDe(x.fecha,x.turno));
    if(!r.activas)return {txt:'Sin máquinas',cls:'info',r};
    if(r.kgProgramado<=0)return {txt:'Sin programación',cls:'info',r};
    const pct=Math.round(r.cumplimiento*100);
    return r.alcanza?{txt:'✅ '+pct+' %',cls:'ok',r}:{txt:'⚠️ faltan '+fmt(r.faltaKg)+' kg ('+pct+' %)',cls:'bad',r};
  }
  function htmlHistorial(){
    const adm=esAdmin(),filas=H.lista?filasHistorial():[];
    const B=H.borrar;
    const cab='<div class="hlc-top"><h3>HISTORIAL DE CONTEOS</h3><p class="hlc-sub">Conteos guardados por turno. «Cambios» muestra cada vez que se guardó.'+(adm?' Solo el Administrador puede borrar (con motivo; queda una copia).':'')+'</p></div>'+
      '<div class="hlc-fila"><label>Desde<input type="date" data-hlc-hf="desde" value="'+esc(H.desde||hoyMenos(7))+'"></label><label>Hasta<input type="date" data-hlc-hf="hasta" value="'+esc(H.hasta||hoyMenos(0))+'"></label>'+
      '<label>Turno<select data-hlc-hf="turno"><option value="TODOS"'+(H.turno==='TODOS'?' selected':'')+'>Todos</option><option value="DÍA"'+(H.turno==='DÍA'?' selected':'')+'>Día + Intermedio</option><option value="NOCHE"'+(H.turno==='NOCHE'?' selected':'')+'>Noche</option></select></label></div>';
    if(H.error)return cab+'<div class="hlc-msg">'+esc(H.error)+'</div>';
    if(!H.lista)return cab+'<p class="hlc-sub" style="margin-top:10px">Cargando…</p>';
    if(!filas.length)return cab+'<p class="hlc-sub" style="margin-top:10px">No hay conteos guardados entre esas fechas.</p>'+(H.msg?'<div class="hlc-msg" style="color:#0f5a32">'+esc(H.msg)+'</div>':'');
    return cab+(H.msg?'<div class="hlc-msg" style="color:#0f5a32" role="status">'+esc(H.msg)+'</div>':'')+
      '<div class="hlc-tab"><table><thead><tr><th>Fecha</th><th>Turno</th><th>Máquinas</th><th>Hielo</th><th>Programado</th><th>Resultado</th><th>Guardó</th><th></th></tr></thead><tbody>'+
      filas.map(x=>{
        const R=resultadoTxt(x),hist=(x.historial||[]),abierto=!!H.abiertos[x.id];
        const cambios=abierto?'<tr class="hlc-camb"><td colspan="8">'+(hist.length?hist.slice().reverse().map(h=>
            '<div><b>'+esc(horaDe(h.en))+'</b> · '+esc(h.por||'—')+' · '+fmt(h.kg)+' kg'+(h.maquinas?' · '+MAQUINAS.filter(q=>h.maquinas[q]&&h.maquinas[q].bolsas>0).map(q=>q+': '+h.maquinas[q].bolsas+' bolsas / '+h.maquinas[q].min+' min').join(' · '):'')+(h.inicio?' · '+esc(h.inicio)+'–'+esc(h.fin||''):'')+'</div>').join(''):'<div>Sin cambios registrados.</div>')+'</td></tr>':'';
        const borrando=B&&B.id===x.id?'<tr class="hlc-camb"><td colspan="8"><div class="hlc-borrar"><b>Borrar el conteo del '+esc(fechaCorta(x.fecha))+' · '+(x.turno==='NOCHE'?'Noche':'Día + Intermedio')+'</b>'+
            '<label>Motivo (mínimo 5 letras)<textarea data-hlc-hmotivo maxlength="300" placeholder="Ej.: conteo de prueba, duplicado">'+esc(B.motivo)+'</textarea></label>'+
            '<div><button type="button" class="btn btn-sm" data-hlc-hcancel>Cancelar</button> <button type="button" class="btn btn-sm hlc-btn-rojo" data-hlc-hconf'+(String(B.motivo||'').trim().length>=5&&!B.enCurso?'':' disabled')+'>'+(B.enCurso?'Borrando…':'Borrar definitivamente')+'</button></div>'+
            (B.error?'<div class="hlc-msg">'+esc(B.error)+'</div>':'')+'</div></td></tr>':'';
        return '<tr><td>'+esc(fechaCorta(x.fecha))+'</td><td>'+(x.turno==='NOCHE'?'Noche':'Día + I.')+'</td><td>'+R.r.activas+'</td><td>'+fmt(R.r.kg)+' kg</td><td>'+(R.r.kgProgramado>0?fmt(R.r.kgProgramado)+' kg':'—')+'</td>'+
          '<td><span class="hlc-res hlc-res-'+R.cls+'">'+esc(R.txt)+'</span></td><td>'+esc(x.actualizadoPor||'—')+'<br><small>'+esc(horaDe(x.actualizadoEn))+'</small></td>'+
          '<td class="hlc-acc"><button type="button" class="btn btn-sm" data-hlc-hver="'+esc(x.fecha)+'|'+esc(x.turno)+'">Ver</button> '+
          '<button type="button" class="btn btn-sm" data-hlc-hcamb="'+esc(x.id)+'" aria-expanded="'+abierto+'">Cambios ('+hist.length+')</button>'+
          (adm?' <button type="button" class="btn btn-sm hlc-btn-rojo" data-hlc-hborrar="'+esc(x.id)+'">🗑 Borrar</button>':'')+'</td></tr>'+cambios+borrando;
      }).join('')+'</tbody></table></div>';
  }
  function pintarHist(){
    const el=document.getElementById('hlc-hist');if(!el)return;
    const ae=document.activeElement;
    if(ae&&el.contains(ae)&&ae.hasAttribute&&ae.hasAttribute('data-hlc-hmotivo'))return;   // no interrumpir mientras se escribe el motivo
    el.innerHTML=htmlHistorial();
  }
  async function borrarConteo(id,motivo){
    if(!esAdmin())throw new Error('Solo el Administrador puede borrar conteos.');
    const m=String(motivo||'').trim();if(m.length<5)throw new Error('Escribe el motivo del borrado (mínimo 5 letras).');
    const u=(typeof firebase!=='undefined'&&firebase.auth&&firebase.auth().currentUser)||null;if(!u||!u.uid)throw new Error('No se reconoce tu sesión: vuelve a entrar.');
    const nombre=(usr()&&(usr().nombre||usr().username))||'';
    const ref=db.collection(COL).doc(id),idCopia=id+'__'+Date.now();
    await db.runTransaction(async tx=>{
      const s=await tx.get(ref);if(!s.exists)throw new Error('El conteo ya no existe (otra persona lo borró).');
      tx.set(db.collection(COL_ELIM).doc(idCopia),{id:idCopia,conteo:s.data(),motivo:m,eliminadoUid:u.uid,eliminadoPor:nombre,eliminadoEn:firebase.firestore.FieldValue.serverTimestamp()});
      tx.delete(ref);
    });
    return idCopia;
  }
  /** Aviso corto del conteo GUARDADO de un turno (para «Avance y cierre»): {nivel,titulo} o null si no hay conteo. */
  function resumen(fecha,turno){
    escuchar();
    const g=S.docs.find(d=>d.id===idConteo(fecha,turno));if(!g)return null;
    const r=calcular(g,programasDe(fecha,bloque(turno)));const a=aviso(r,g);
    return {nivel:a.nivel,titulo:a.titulo,detalle:a.detalle,kg:r.kg,kgProgramado:r.kgProgramado,bolsasPorCaida:r.bolsasPorCaida,cumplimiento:r.cumplimiento,alcanza:r.alcanza,faltaKg:r.faltaKg,
      inicio:g.inicio||'',fin:g.fin||'',por:g.actualizadoPor||''};
  }
  window.glacialHieloConteo=Object.assign({},API,{estado:S,historial:H,pintar,htmlModulo,resumen,borrarConteo,cargarHistorial});
})(typeof window!=='undefined'?window:globalThis);
