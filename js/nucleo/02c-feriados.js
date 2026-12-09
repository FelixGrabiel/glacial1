/* =============================================================
   GLACIAL · CALENDARIO DE FERIADOS (09/12/2026)
   -------------------------------------------------------------
   El sistema sabe qué días son feriado en el Perú:
     · Feriados nacionales: vienen en el código (fechas fijas) y Jueves y Viernes Santo se calculan cada año (Pascua, calendario gregoriano).
       No dependen de internet ni de una página externa.
     · Días que agrega el Administrador (no laborables por decreto, regionales o de la empresa) y nacionales que desactiva:
       adminConfig/feriados (glacial_78; mismo control de versión y motivo que el resto de adminConfig, js/admin/113-admin-config.js).
       Sin ese documento (o antes de leerlo) valen solo los nacionales.
   Uso:
     glacialFeriados.de('2026-12-08')  → {fecha, nombre, origen:'nacional'|'admin', tipo} o null
     glacialFeriados.lista(2026)        → todos los del año, ordenados (nacionales activos + agregados), con desactivado:true en los nacionales quitados
     glacialFeriados.nacionales(2026)   → solo los nacionales del código
   El Tareo (13-tareo.js) lo usa para guardar «Feriado trabajado» en vez de «Asistió» en un día feriado, en todas las áreas.
   ============================================================= */
(function(){
  'use strict';
  const W=typeof window!=='undefined'?window:globalThis;
  const FIJOS=[
    ['01-01','Año Nuevo'],
    ['05-01','Día del Trabajo'],
    ['06-07','Batalla de Arica y Día de la Bandera'],
    ['06-29','San Pedro y San Pablo'],
    ['07-23','Día de la Fuerza Aérea del Perú'],
    ['07-28','Fiestas Patrias'],
    ['07-29','Fiestas Patrias'],
    ['08-06','Batalla de Junín'],
    ['08-30','Santa Rosa de Lima'],
    ['10-08','Combate de Angamos'],
    ['11-01','Día de Todos los Santos'],
    ['12-08','Inmaculada Concepción'],
    ['12-09','Batalla de Ayacucho'],
    ['12-25','Navidad']
  ];
  const pad=n=>String(n).padStart(2,'0');
  const esFecha=f=>/^\d{4}-\d{2}-\d{2}$/.test(String(f||''));
  /** Domingo de Pascua (algoritmo anónimo gregoriano). */
  function pascua(anio){
    const a=anio%19,b=Math.floor(anio/100),c=anio%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),
      h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),
      mes=Math.floor((h+l-7*m+114)/31),dia=((h+l-7*m+114)%31)+1;
    return anio+'-'+pad(mes)+'-'+pad(dia);
  }
  const sumar=(f,n)=>{const [y,m,d]=f.split('-').map(Number);const x=new Date(Date.UTC(y,m-1,d+n));return x.getUTCFullYear()+'-'+pad(x.getUTCMonth()+1)+'-'+pad(x.getUTCDate());};
  const cacheNac={};
  function nacionales(anio){
    anio=Number(anio);if(!Number.isInteger(anio)||anio<1900||anio>2200)return [];
    if(cacheNac[anio])return cacheNac[anio].map(x=>Object.assign({},x));
    const p=pascua(anio);
    const l=FIJOS.map(([md,nombre])=>({fecha:anio+'-'+md,nombre,origen:'nacional',tipo:'nacional'}))
      .concat([{fecha:sumar(p,-3),nombre:'Jueves Santo',origen:'nacional',tipo:'nacional',calculado:true},{fecha:sumar(p,-2),nombre:'Viernes Santo',origen:'nacional',tipo:'nacional',calculado:true}])
      .sort((a,b)=>a.fecha<b.fecha?-1:a.fecha>b.fecha?1:0);
    cacheNac[anio]=l;
    return l.map(x=>Object.assign({},x));
  }
  /** Documento adminConfig/feriados: {dias:[{fecha,nombre,tipo}], quitados:['AAAA-MM-DD']}. Se puede inyectar en pruebas con glacialFeriados.usarDoc(d). */
  let docPrueba;
  function docAdmin(){
    if(docPrueba!==undefined)return docPrueba;
    try{const A=W.glacialAdminConfig;return A&&typeof A.doc==='function'?A.doc('feriados'):null;}catch(_){return null;}
  }
  const texto=v=>v===undefined||v===null?'':String(v).trim();
  function extras(){
    const d=docAdmin();
    const dias=(d&&Array.isArray(d.dias)?d.dias:[]).filter(x=>x&&esFecha(x.fecha)&&texto(x.nombre))
      .map(x=>({fecha:x.fecha,nombre:texto(x.nombre),origen:'admin',tipo:texto(x.tipo)||'no laborable'}));
    const quitados=new Set((d&&Array.isArray(d.quitados)?d.quitados:[]).filter(esFecha));
    return {dias,quitados};
  }
  function lista(anio){
    const E=extras(),pre=String(anio)+'-';
    const nac=nacionales(anio).map(x=>E.quitados.has(x.fecha)?Object.assign(x,{desactivado:true}):x);
    const ad=E.dias.filter(x=>x.fecha.startsWith(pre));
    return nac.concat(ad).sort((a,b)=>a.fecha<b.fecha?-1:a.fecha>b.fecha?1:(a.origen==='nacional'?-1:1));
  }
  function de(fecha){
    const f=texto(fecha).slice(0,10);if(!esFecha(f))return null;
    const E=extras();
    const ad=E.dias.find(x=>x.fecha===f);if(ad)return ad;
    if(E.quitados.has(f))return null;
    return nacionales(Number(f.slice(0,4))).find(x=>x.fecha===f)||null;
  }
  W.glacialFeriados={de,lista,nacionales,pascua,esFeriado:f=>!!de(f),usarDoc:d=>{docPrueba=d;}};
  if(typeof module!=='undefined'&&module.exports)module.exports=W.glacialFeriados;
})();
