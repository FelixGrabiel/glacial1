/* =============================================================
   GLACIAL · GUÍA INTERACTIVA (paso a paso, 02/12/2026 · pedido del dueño)
   -------------------------------------------------------------
   «Cómo cambiar las mermas»: el usuario toca «❓ Guía» (o el botón de una tarea) y el sistema lo lleva paso a paso:
   abre la pantalla correcta, resalta lo que hay que tocar o escribir y explica qué poner. Cuando el usuario toca el
   botón resaltado, la guía pasa sola al siguiente paso. «Atrás», «Siguiente» y «Salir» siempre a mano; Esc la cierra.
   · Motor genérico: glacialGuia.registrar(id, {titulo, para, grupo, pasos:[{ir, el, titulo, texto, espera, falta}]})
       ir     : función que abre la pantalla (se ejecuta al entrar al paso)
       el     : selector CSS (o función → elemento) de lo que se resalta; se busca de nuevo en cada cuadro (las pantallas se repintan)
       espera : 'click' → al tocar el elemento resaltado pasa solo al siguiente paso
       falta  : texto si el elemento no aparece (p. ej. «No hay mermas pendientes en este turno»)
   · glacialGuia.boton(grupo) → botón «❓ Guía» que abre el menú de guías del grupo; glacialGuia.iniciar(id) empieza una guía.
   · Celular: el globo va abajo, a todo el ancho; computadora: junto a lo resaltado.
   No guarda ni cambia datos: solo muestra dónde y cómo hacerlo; el usuario hace el cambio.
   ============================================================= */
(function(W){
  'use strict';
  if(typeof document==='undefined')return;
  const GUIAS=new Map();
  const S={id:'',i:0,reloj:null,desde:0,visto:false,hecho:false};
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function estilos(){
    if(document.getElementById('gg-estilos'))return;
    const s=document.createElement('style');s.id='gg-estilos';
    s.textContent=`.gg-btn{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid #f2cf63;background:#fff8db;color:#7a4a00;font:inherit;font-weight:800;cursor:pointer;white-space:nowrap}
.gg-btn:hover{background:#ffefb0}
#gg-foco{position:fixed;z-index:10080;pointer-events:none;border:3px solid #fbbf24;border-radius:12px;box-shadow:0 0 0 9999px rgba(7,30,48,.45);transition:all .2s ease}
#gg-globo{position:fixed;z-index:10090;background:#fff;color:#13263a;border-radius:16px;box-shadow:0 12px 34px rgba(7,30,48,.35);padding:14px 16px;width:min(380px,calc(100vw - 24px));display:grid;gap:8px;font-size:15px;line-height:1.4}
#gg-globo small{color:#587087;font-weight:700;letter-spacing:.03em}#gg-globo h4{margin:0;font-size:17px;color:#0b3a5c}#gg-globo p{margin:0}
#gg-globo .gg-pie{display:flex;gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap}#gg-globo button{min-height:44px;border-radius:10px;padding:0 14px;font:inherit;font-weight:800;cursor:pointer;border:1px solid #cfdbe5;background:#fff;color:#13263a}
#gg-globo button.p{background:#0b3a5c;color:#fff;border-color:#0b3a5c}#gg-globo .gg-falta{background:#fff7e6;border:1px solid #f5c26b;color:#7a4a00;border-radius:10px;padding:8px 10px;font-size:14px}
#gg-globo .gg-ok{color:#15803d;font-weight:800}.gg-barra{height:4px;background:#eef2f6;border-radius:4px;overflow:hidden}.gg-barra i{display:block;height:100%;background:#fbbf24}
@media(max-width:600px){#gg-globo{left:12px!important;right:12px;width:auto}}
#gg-menu{position:fixed;inset:0;z-index:10095;background:rgba(7,30,48,.5);display:flex;align-items:center;justify-content:center;padding:14px}
#gg-menu>div{background:#fff;border-radius:16px;padding:16px;max-width:520px;width:100%;max-height:90vh;overflow:auto;display:grid;gap:10px}
#gg-menu h3{margin:0;color:#0b3a5c}#gg-menu .gg-op{display:grid;gap:2px;text-align:left;border:1px solid #dfe7ee;border-radius:12px;padding:12px 14px;background:#fff;cursor:pointer;font:inherit;min-height:56px}
#gg-menu .gg-op:hover{border-color:#0877a6;background:#f4f9ff}#gg-menu .gg-op b{color:#0b3a5c}#gg-menu .gg-op small{color:#587087}
#gg-menu .gg-cerrar{justify-self:end;min-height:44px;border-radius:10px;border:1px solid #cfdbe5;background:#fff;font:inherit;font-weight:800;padding:0 16px;cursor:pointer}`;
    document.head.appendChild(s);
  }

  /* ---------- motor ---------- */
  const visible=e=>!!(e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
  function buscar(paso){
    try{
      if(typeof paso.el==='function')return paso.el();
      const lista=[...document.querySelectorAll(paso.el)];
      return lista.find(visible)||null;
    }catch(_){return null;}
  }
  const guia=()=>GUIAS.get(S.id);
  const paso=()=>{const g=guia();return g&&g.pasos[S.i];};
  function quitar(){['gg-foco','gg-globo'].forEach(id=>{const e=document.getElementById(id);if(e)e.remove();});}
  function salir(){if(S.reloj)cancelAnimationFrame(S.reloj);clearInterval(S.respaldo);S.reloj=null;S.id='';quitar();}
  function entrar(i){
    const g=guia();if(!g)return;
    S.i=Math.max(0,Math.min(i,g.pasos.length-1));S.desde=Date.now();S.visto=false;S.hecho=false;
    const p=paso();
    if(p&&typeof p.ir==='function'){try{p.ir();}catch(_){/* la pantalla avisa */}}
    dibujar();
  }
  function globoHtml(el){
    const g=guia(),p=paso(),n=g.pasos.length,ult=S.i===n-1;
    const tarde=!el&&Date.now()-S.desde>4000;
    return `<small>${esc(g.titulo.toUpperCase())} · PASO ${S.i+1} DE ${n}</small><div class="gg-barra"><i style="width:${Math.round((S.i+1)/n*100)}%"></i></div>
      <h4>${esc(p.titulo)}</h4><p>${p.texto}</p>
      ${tarde?`<div class="gg-falta">${esc(p.falta||'No encuentro este paso en la pantalla. Revisa que estés en la pantalla correcta o toca «Siguiente».')}</div>`:''}
      ${S.hecho&&p.espera==='input'?'<p class="gg-ok">✓ Listo. Toca «Siguiente».</p>':''}
      ${p.espera==='click'&&el?'<p style="color:#0877a6;font-size:14px">👆 Toca lo resaltado: la guía sigue sola.</p>':''}
      <div class="gg-pie"><button type="button" data-gg="salir">Salir</button><span style="display:flex;gap:8px">${S.i>0?'<button type="button" data-gg="atras">Atrás</button>':''}
        <button type="button" class="p" data-gg="sig">${ult?'Terminar':'Siguiente'}</button></span></div>`;
  }
  function dibujar(){
    if(!S.id)return;
    estilos();
    const p=paso(),el=p?buscar(p):null;
    let foco=document.getElementById('gg-foco'),globo=document.getElementById('gg-globo');
    if(!globo){globo=document.createElement('div');globo.id='gg-globo';globo.setAttribute('role','dialog');globo.setAttribute('aria-live','polite');document.body.appendChild(globo);}
    const html=globoHtml(el);if(globo.__html!==html){globo.innerHTML=html;globo.__html=html;}
    if(el){
      if(!S.visto){S.visto=true;const alto=el.getBoundingClientRect().height>innerHeight*0.55;try{el.scrollIntoView({block:alto?'start':'center',inline:'nearest'});}catch(_){el.scrollIntoView();}}   // lo muy alto (una tabla larga) se muestra desde arriba
      if(!foco){foco=document.createElement('div');foco.id='gg-foco';document.body.appendChild(foco);}
      const r=el.getBoundingClientRect(),m=6;
      Object.assign(foco.style,{left:(r.left-m)+'px',top:(r.top-m)+'px',width:(r.width+2*m)+'px',height:(r.height+2*m)+'px'});
      if(innerWidth<=600){
        // celular: el globo va abajo; si lo resaltado queda en la mitad de abajo, el globo sube para no taparlo
        const abajo=r.top+r.height/2>innerHeight*0.5;
        globo.style.setProperty('top',abajo?'12px':'auto','important');globo.style.setProperty('bottom',abajo?'auto':'12px','important');
      }else{
        const gh=globo.offsetHeight||180,gw=globo.offsetWidth||380;
        let top=r.bottom+14;if(top+gh>innerHeight-8)top=Math.max(8,r.top-gh-14);
        const left=Math.min(Math.max(8,r.left),innerWidth-gw-8);
        Object.assign(globo.style,{top:top+'px',left:left+'px',bottom:'auto'});
      }
    }else{
      if(innerWidth<=600){globo.style.setProperty('top','auto','important');globo.style.setProperty('bottom','12px','important');}
      if(foco)foco.remove();
      if(innerWidth>600)Object.assign(globo.style,{top:'auto',bottom:'20px',left:Math.max(8,(innerWidth-(globo.offsetWidth||380))/2)+'px'});
    }
  }
  function iniciar(id){
    if(!GUIAS.has(id))return;
    cerrarMenu();salir();S.id=id;entrar(0);
    // el resaltado sigue al elemento en cada cuadro (paneles que se despliegan, pantallas que se repintan)
    const bucle=()=>{if(!S.id)return;dibujar();S.reloj=requestAnimationFrame(bucle);};S.reloj=requestAnimationFrame(bucle);
    clearInterval(S.respaldo);S.respaldo=setInterval(()=>{if(S.id)dibujar();},250);   // respaldo si el navegador frena los cuadros
  }
  function siguiente(){const g=guia();if(!g)return;if(S.i>=g.pasos.length-1){salir();return;}entrar(S.i+1);}

  document.addEventListener('click',ev=>{
    const b=ev.target.closest&&ev.target.closest('[data-gg]');
    if(b){const a=b.getAttribute('data-gg');ev.preventDefault();ev.stopPropagation();if(a==='salir')salir();else if(a==='atras')entrar(S.i-1);else if(a==='sig')siguiente();return;}
    const m=ev.target.closest&&ev.target.closest('[data-gg-ini]');
    if(m){ev.preventDefault();ev.stopPropagation();iniciar(m.getAttribute('data-gg-ini'));return;}   // no pliega/despliega el panel donde está el botón
    if(ev.target.closest&&ev.target.closest('[data-gg-cerrar]')){cerrarMenu();return;}
    if(!S.id)return;
    const p=paso();if(!p||p.espera!=='click')return;
    const el=buscar(p);
    if(el&&(el===ev.target||el.contains(ev.target))){const i=S.i;setTimeout(()=>{if(S.id&&S.i===i)siguiente();},450);}
  },true);
  document.addEventListener('input',ev=>{if(!S.id)return;const p=paso();if(!p||p.espera!=='input')return;const el=buscar(p);if(el&&(el===ev.target||el.contains(ev.target))&&String(ev.target.value||'').trim()!==''){S.hecho=true;dibujar();}},true);
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'){if(document.getElementById('gg-menu'))cerrarMenu();else if(S.id)salir();}});
  W.addEventListener('resize',()=>{if(S.id)dibujar();});
  W.addEventListener('scroll',()=>{if(S.id)dibujar();},true);   // el resaltado sigue al elemento al desplazarse

  /* ---------- menú y botón ---------- */
  function cerrarMenu(){const m=document.getElementById('gg-menu');if(m)m.remove();}
  function menu(grupo){
    estilos();cerrarMenu();
    const lista=[...GUIAS.entries()].filter(([,g])=>!grupo||g.grupo===grupo).filter(([,g])=>typeof g.disponible!=='function'||g.disponible());
    const d=document.createElement('div');d.id='gg-menu';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
    d.innerHTML=`<div><h3>❓ ¿Qué quieres hacer?</h3><p style="margin:0;color:#587087">Elige una tarea y el sistema te guía paso a paso: te lleva a la pantalla y te marca qué tocar.</p>
      ${lista.map(([id,g])=>`<button type="button" class="gg-op" data-gg-ini="${esc(id)}"><b>${esc(g.titulo)}</b><small>${esc(g.para||'')}</small></button>`).join('')||'<p>No hay guías para esta pantalla.</p>'}
      <button type="button" class="gg-cerrar" data-gg-cerrar="1">Cerrar</button></div>`;
    d.addEventListener('click',e=>{if(e.target===d)cerrarMenu();});
    document.body.appendChild(d);
  }
  const boton=(grupo,texto)=>`<button type="button" class="gg-btn" onclick="glacialGuia.menu('${esc(grupo)}')" aria-label="Guía paso a paso">❓ ${esc(texto||'Guía: cómo cambiar las mermas')}</button>`;
  const botonTarea=(id,texto)=>`<button type="button" class="gg-btn" data-gg-ini="${esc(id)}">❓ ${esc(texto||'¿Cómo se hace?')}</button>`;
  function registrar(id,def){GUIAS.set(id,def);}

  /* =========================================================
     GUÍAS DE MERMAS
     ========================================================= */
  const irAsistente=tab=>()=>{if(typeof W.apIr==='function')W.apIr(tab);else if(typeof W.goAsistente==='function'){W.goAsistente();if(typeof W.apIr==='function')W.apIr(tab);}};
  const puedeA=p=>{try{return !W.glacialAsistenteDatos||W.glacialAsistenteDatos.puede(p);}catch(_){return true;}};
  const enRegistro=()=>typeof W.state!=='undefined'&&W.state&&W.state.currentTab==='nuevo';

  /* En el celular los paneles del Registro vienen plegados: se abre el de Mermas de la producción que se ve. */
  function abrirMermasRegistro(){
    const p=[...document.querySelectorAll('#tab-content .reg-plegable.reg-cerrado')].find(x=>x.getClientRects().length&&x.querySelector('.mermas-cuadro-scroll'));
    const h=p&&p.querySelector('.panel-head');if(h)h.click();
  }
  registrar('merma-registro',{grupo:'registro',titulo:'Escribir las mermas del turno (supervisor)',para:'En Nuevo registro: kg o unidades por componente; 0 donde no hubo.',
    disponible:enRegistro,pasos:[
      {ir:abrirMermasRegistro,el:'#tab-content .mermas-cuadro-scroll',titulo:'Las mermas de esta producción',texto:'Cada producción (marca) tiene su tabla de mermas. Escribe las mermas de <b>esta</b> marca: el sistema las separa por marca en el reporte.',falta:'Abre la pestaña de la producción (marca) donde quieres escribir las mermas.'},
      {el:'#tab-content input[onchange*="updateMermaCuadro("]',espera:'input',titulo:'Escribe el peso o las unidades',texto:'Escribe los <b>kg</b> pesados (el sistema calcula las unidades) o las unidades. Si en un componente <b>no hubo merma, escribe 0</b>: un campo vacío no deja finalizar.'},
      {el:'#tab-content .reporte-cierre-panel',titulo:'Revisa lo que falta',texto:'Si falta alguna merma, aparece aquí en <b>«Falta para finalizar»</b>. Tócala y te lleva al campo. Todo se guarda solo.'}]});

  registrar('merma-nueva',{grupo:'asistente',titulo:'Registrar una merma nueva',para:'Asistente › Merma: línea, producto, insumo, cantidad y motivo.',disponible:()=>puedeA('asistenteProduccion'),pasos:[
    {ir:irAsistente('merma'),el:'#ap-m-linea',titulo:'Elige la línea',texto:'Abrí la pestaña <b>Merma</b>. Primero elige la <b>línea</b> donde ocurrió la merma.',falta:'Esta guía es para el Asistente de Producción (pestaña Merma).'},
    {el:'#ap-m-cuadro',titulo:'Elige el producto (orden)',texto:'Elige la <b>marca y presentación</b> que se estaba produciendo: así la merma queda en el reporte de esa marca.'},
    {el:'#ap-m-cat',titulo:'¿Material o producto terminado?',texto:'<b>Material o insumo</b> (preforma, tapa, etiqueta…) o <b>producto terminado</b> (botellas ya llenas).'},
    {el:'#ap-m-insumo',titulo:'Elige el insumo',texto:'El material que se perdió.'},
    {el:'#ap-m-cant',espera:'input',titulo:'Escribe la cantidad',texto:'En la unidad que se indica al lado. Si lo pesaste, el sistema muestra la conversión.'},
    {el:'#ap-m-causa',titulo:'Motivo',texto:'Elige por qué se perdió. Con <b>«Otros»</b> describe qué pasó en Descripción.'},
    {el:'button[onclick="apGuardarMerma()"]',espera:'click',titulo:'Guarda',texto:'Toca <b>«Guardar registro»</b>. La merma queda <b>pendiente</b> hasta que se valide.'},
    {el:'.ap-card table',titulo:'¡Listo!',texto:'Tu merma aparece en <b>«Registro del turno»</b> como pendiente. Si te equivocaste, usa la guía <b>«Corregir una merma pendiente»</b>.'}]});

  registrar('merma-validar',{grupo:'asistente',titulo:'Validar o rechazar una merma pendiente',para:'Aceptar la merma (queda en el reporte) o rechazarla si está mal.',disponible:()=>puedeA('validarMermas'),pasos:[
    {ir:irAsistente('merma'),el:'button[onclick^="apValidarMerma"]',espera:'click',titulo:'Revisa y valida',texto:'En <b>«Registro del turno»</b> cada merma pendiente tiene <b>Validar</b> y <b>Rechazar</b>. Revisa la cantidad y el motivo: <b>Validar</b> si está bien; <b>Rechazar</b> si está mal (luego regístrala de nuevo bien).',
      falta:'No hay mermas pendientes en este turno (o tu usuario no puede validar). Cambia la fecha o el turno arriba si buscas otra.'},
    {el:'.ap-card table',titulo:'¡Listo!',texto:'La merma cambia a <b>Validada</b> (o Rechazada). Una merma validada ya no se edita.'}]});

  registrar('merma-corregir',{grupo:'asistente',titulo:'Corregir una merma pendiente (cantidad, insumo o producto)',para:'Si se registró mal: cambia el dato original con tu nombre y un motivo.',disponible:()=>puedeA('asistenteProduccion'),pasos:[
    {ir:()=>{irAsistente('historial')();setTimeout(()=>{try{const R=W.glacialAsistenteReportes;if(R&&R.SEL)R.SEL.lineas=null;if(typeof W.apRepCorregir==='function')W.apRepCorregir(typeof W.apRepModo==='function'?W.apRepModo():'general');}catch(_){}},300);},
      el:'tr.ap-clic',espera:'click',titulo:'Elige la línea',texto:'Abrí <b>«Revisar y corregir»</b> del día y turno de arriba. Toca la <b>línea</b> de la merma que quieres corregir.',falta:'Esperando la revisión del día… si no abre, ve a Historial › Reportes del día › Consumo e insumos › Previsualizar › «✎ Revisar y corregir».'},
    {el:'button[onclick^="apRepEditarMerma"]',espera:'click',titulo:'Toca «Corregir ✎»',texto:'En la lista de mermas de esa línea, toca <b>«Corregir ✎»</b> en la merma equivocada.',falta:'Esta línea no tiene mermas pendientes. Las mermas <b>validadas</b> no se editan: pide que la rechacen y regístrala de nuevo.'},
    {el:'#ap-em-cant',espera:'input',titulo:'Cambia lo que está mal',texto:'Corrige la <b>cantidad</b>, el <b>material</b> o el <b>producto</b> (marca). Lo demás puedes dejarlo igual.'},
    {el:'#ap-em-mot',espera:'input',titulo:'Escribe el motivo',texto:'Obligatorio. Ej.: «cantidad mal digitada». Queda en el historial con tu nombre.'},
    {el:'button[onclick^="apRepGuardarMerma"]',espera:'click',titulo:'Guarda la corrección',texto:'Toca <b>«Guardar corrección»</b>. El Excel y los reportes ya usan el dato corregido.'}]});

  registrar('merma-peso',{grupo:'asistente',titulo:'Cambiar el peso por unidad de un componente',para:'Mermas por línea: cuántos gramos pesa una tapa, etiqueta, preforma… (kg → unidades).',disponible:()=>puedeA('gestionarFactores'),pasos:[
    {ir:irAsistente('mermas-linea'),el:'[data-mr-linea]',titulo:'Elige la línea',texto:'Abrí <b>«Mermas por línea»</b>. Toca la <b>línea</b> (PET1, PET2…).',falta:'Esta guía es para el Asistente de Producción (pestaña Mermas por línea).'},
    {el:'[data-mr-k]',espera:'input',titulo:'Escribe el peso nuevo',texto:'En el componente que cambió, escribe el <b>peso por unidad</b>. Abajo ves la <b>prueba</b>: cuántas unidades daba antes y cuántas da ahora con el mismo peso.'},
    {el:'[data-mr-revisar]',espera:'click',titulo:'Revisa y guarda',texto:'Toca <b>«Revisar y guardar»</b>. Puedes cambiar varios componentes y guardarlos juntos.'},
    {el:'[data-mr-m="desde"]',titulo:'¿Desde cuándo vale?',texto:'<b>«Rige desde»</b>: los reportes de antes conservan el peso anterior.'},
    {el:'[data-mr-m="motivo"]',espera:'input',titulo:'Motivo',texto:'Obligatorio. Ej.: «nuevo proveedor de tapas».'},
    {el:'[data-mr-guardar]',espera:'click',titulo:'Guarda',texto:'Toca <b>«Guardar»</b>. Desde la fecha elegida, el Registro convierte con el peso nuevo.'}]});

  registrar('merma-tolerancia',{grupo:'asistente',titulo:'Cambiar el máximo de merma permitido (tolerancia)',para:'El % máximo por componente que marca en rojo cuando se pasa. Solo Administrador.',pasos:[
    {ir:irAsistente('mermas-linea'),el:'[data-mr-toleditar]',espera:'click',titulo:'Editar máximos',texto:'En <b>«Tolerancia de merma»</b> toca <b>«Editar máximos»</b>.',falta:'Solo el Administrador puede cambiar la tolerancia de merma.'},
    {el:'[data-mr-max]',espera:'input',titulo:'Escribe el % máximo',texto:'Para cada componente, el <b>% máximo</b> de merma permitido. Se compara con el real de los últimos 30 días.'},
    {el:'[data-mr-tolrevisar]',espera:'click',titulo:'Guarda',texto:'Toca <b>«Guardar máximos»</b>.'}]});

  W.glacialGuia={registrar,iniciar,salir,menu,boton,botonTarea,estado:S,guias:GUIAS,_dibujar:dibujar};
})(typeof window!=='undefined'?window:globalThis);
