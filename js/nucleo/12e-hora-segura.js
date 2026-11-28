/* =============================================================
   GLACIAL · CAMPOS DE HORA QUE NO SE REINICIAN (28/11/2026)
   -------------------------------------------------------------
   Problema: en un <input type="time"> con hora ya puesta, al escribir el primer número el navegador cambia el valor en el acto
   (21:00 → 02:00) y avisa «input/change». Varias pantallas (Agregar paradas, Secuencia de planificación, Maquinistas, Hielo…)
   redibujan todo con ese aviso: el campo nuevo pierde el foco y hay que volver a seleccionarlo para escribir el segundo número.

   Arreglo general, para todas las pantallas: mientras la persona ESCRIBE con el teclado en un campo de hora, el aviso se guarda y
   se entrega una sola vez cuando termina: al salir del campo (Tab o clic en otro lado) o al pulsar Enter.
   - Con el selector del celular (sin teclado) no cambia nada: el aviso llega al momento, como antes.
   - Si termina con un clic (por ejemplo «Guardar»), el aviso se entrega justo ANTES de que el botón reciba el clic: el dato ya está
     guardado cuando el botón actúa y el clic no se pierde aunque la pantalla se redibuje.
   - Tras entregar el aviso, si la pantalla se redibujó y se perdió el foco, se devuelve al campo equivalente (misma posición).
   ============================================================= */
(function instalarHoraSegura(global){
  'use strict';
  if(typeof document==='undefined'||global.glacialHoraSegura)return;
  const esHora=el=>!!(el&&el.tagName==='INPUT'&&String(el.type).toLowerCase()==='time');
  const pendientes=new Map();          // campo → valor al empezar a escribir
  let pasando=false,punteroAbajo=false,esperaClic=null,relojRespaldo=null;

  function entregar(el){
    if(!pendientes.has(el))return;
    pendientes.delete(el);
    const foco=document.activeElement,todos=foco&&foco!==document.body?[...document.querySelectorAll('input,select,textarea,button')]:[],pos=todos.indexOf(foco);
    pasando=true;
    try{
      el.dispatchEvent(new Event('input',{bubbles:true}));
      el.dispatchEvent(new Event('change',{bubbles:true}));
    }finally{pasando=false;}
    // Si al redibujar se perdió el foco, volver al campo que estaba en esa misma posición.
    if(pos>=0&&(!document.activeElement||document.activeElement===document.body||!document.contains(foco))){
      const nuevo=document.querySelectorAll('input,select,textarea,button')[pos];
      if(nuevo&&nuevo.focus&&!nuevo.disabled)try{nuevo.focus({preventScroll:true});}catch(_){}
    }
  }
  function entregarTodo(){clearTimeout(relojRespaldo);relojRespaldo=null;esperaClic=null;[...pendientes.keys()].forEach(entregar);}

  // Escribir con el teclado marca el campo; Enter entrega en el acto.
  global.addEventListener('keydown',e=>{
    const el=e.target;if(!esHora(el))return;
    el.__horaTecleo=true;
    if(e.key==='Enter')entregar(el);
  },true);
  global.addEventListener('focusin',e=>{if(esHora(e.target)){e.target.__horaTecleo=false;e.target.__horaFoco=true;}},true);

  // Aviso del navegador mientras se escribe: se guarda para después.
  function retener(e){
    const el=e.target;
    // (Chrome a veces avisa con document.activeElement en <body>: se usa la marca propia de foco del campo.)
    if(pasando||!esHora(el)||!el.__horaTecleo||!el.__horaFoco)return;
    e.stopImmediatePropagation();
    if(!pendientes.has(el))pendientes.set(el,true);
  }
  global.addEventListener('input',retener,true);
  global.addEventListener('change',retener,true);

  // Salida del campo: con el puntero apretado se espera al clic (se entrega antes de que el botón lo reciba); si no, al momento.
  global.addEventListener('pointerdown',()=>{punteroAbajo=true;},true);
  global.addEventListener('mousedown',()=>{punteroAbajo=true;},true);
  const soltar=()=>{punteroAbajo=false;if(esperaClic){clearTimeout(relojRespaldo);relojRespaldo=setTimeout(entregarTodo,350);}};
  global.addEventListener('pointerup',soltar,true);
  global.addEventListener('mouseup',soltar,true);
  global.addEventListener('pointercancel',soltar,true);
  global.addEventListener('click',()=>{if(esperaClic)entregarTodo();},true);
  global.addEventListener('focusout',e=>{
    const el=e.target;if(!esHora(el))return;
    el.__horaFoco=false;if(!pendientes.has(el))return;
    if(punteroAbajo){esperaClic=true;clearTimeout(relojRespaldo);relojRespaldo=setTimeout(entregarTodo,1500);}
    else setTimeout(()=>entregar(el),0);
  },true);

  global.glacialHoraSegura={pendientes:()=>pendientes.size,entregarTodo};
})(typeof window!=='undefined'?window:globalThis);
