/* =============================================================
   TAREO · ENVÍO POR WHATSAPP AL FINALIZAR (30/11/2026)
   docs/personal-tareo/tareo-whatsapp.md

   El supervisor pulsa «✅ Finalizar tareo» (13-tareo.js › finalizarTareoActual): el tareo queda con finalizadoEn / finalizadoPor.
   El bot de WhatsApp (que mantiene esta página abierta con su cuenta) pregunta cada pocos minutos qué tareos de Producción se finalizaron y,
   por cada uno nuevo (o vuelto a finalizar), le pide la imagen y la envía al grupo «Equipo Glacial producción».

   · finalizados(desdeMs, area) → [{id, fecha, turno, area, finalizadoEn, finalizadoPor, personas, asistieron, faltas, descansos, pendientes}]   (puro: se prueba con node)
   · imagen(id) → {nombre, dataUrl, pie}   la misma imagen del botón «PNG» del Tareo (exportarTareoPNG), más un pie de foto con los totales.
   El bot solo LEE: no cambia nada del tareo.
   ============================================================= */
(function(raiz){
  'use strict';

  const num=v=>Number(v)||0;

  /** Tareos finalizados desde «desdeMs» (de un área; por defecto Producción), del más antiguo al más nuevo. */
  function seleccionar(tareos,desdeMs,area,areaDe){
    const a=area||'Producción';
    const de=typeof areaDe==='function'?areaDe:t=>t&&t.area;
    return (Array.isArray(tareos)?tareos:[])
      .filter(t=>t&&t.id&&!t.eliminado&&num(t.finalizadoEn)>0&&num(t.finalizadoEn)>=num(desdeMs)&&de(t)===a)
      .sort((x,y)=>num(x.finalizadoEn)-num(y.finalizadoEn)||String(x.id).localeCompare(String(y.id)))
      .map(t=>({id:String(t.id),fecha:t.fecha,turno:t.turno,area:de(t),finalizadoEn:num(t.finalizadoEn),finalizadoPor:String(t.finalizadoPor||''),personas:(t.personal||[]).length}));
  }

  function resumenDe(tareo){
    const g=typeof tareoResumenAsistencia==='function'?tareoResumenAsistencia(tareo.personal||[]):null;
    return g?{asistieron:num(g.presentes),faltas:num(g.faltas),descansos:num(g.descansos),otros:num(g.otros),pendientes:num(g.sinRegistrar)}:{};
  }

  function finalizados(desdeMs,area){
    const todos=typeof obtenerTareos==='function'?obtenerTareos():[];
    return seleccionar(todos,desdeMs,area,typeof tareoAreaDe==='function'?tareoAreaDe:null).map(f=>{
      const t=todos.find(x=>String(x.id)===f.id)||{};
      return Object.assign(f,resumenDe(t));
    });
  }

  function imagen(id){
    const t=(typeof obtenerTareos==='function'?obtenerTareos():[]).find(x=>String(x.id)===String(id));
    if(!t)throw new Error('No encontré el tareo '+id);
    if(typeof exportarTareoPNG!=='function')throw new Error('El tareo no está cargado en la página.');
    const r=exportarTareoPNG(t.id,true);
    if(!r||!r.dataUrl)throw new Error('No se pudo generar la imagen del tareo.');
    const s=resumenDe(t),f=String(t.fecha||'').split('-');
    const pie='📋 *Tareo '+(typeof tareoAreaDe==='function'?tareoAreaDe(t):'')+' · '+(f.length===3?f[2]+'/'+f[1]+'/'+f[0]:t.fecha)+' · Turno '+t.turno+'*\n'+
      'Asistieron '+num(s.asistieron)+' · Faltas '+num(s.faltas)+' · Descansos '+num(s.descansos)+(num(s.otros)?' · Otros '+num(s.otros):'')+(num(s.pendientes)?' · Sin registrar '+num(s.pendientes):'')+
      (t.finalizadoPor?'\nFinalizado por '+t.finalizadoPor:'');
    return {nombre:r.nombre,dataUrl:r.dataUrl,pie};
  }

  const API={seleccionar,finalizados,imagen};
  if(typeof module!=='undefined'&&module.exports)module.exports=API;
  if(typeof window!=='undefined')window.glacialTareoWhatsApp=API;
})(typeof window!=='undefined'?window:globalThis);
