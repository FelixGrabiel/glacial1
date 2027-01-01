/* =============================================================
   GLACIAL · TAREO — NOMBRES PARECIDOS AL AGREGAR «PERSONAL NUEVO» (01/01/2027)
   -------------------------------------------------------------
   Antes de crear a alguien como «Personal nuevo», 42-tareo-agregar-personal.js
   pregunta «¿Es alguna de estas personas?» con los trabajadores de nombre
   parecido. Así no se repiten fichas como «EDGAR» y «PEÑA RAMOS EDGAR JOSÉ».

   Puro (sin pantalla ni base): buscar(nombre, trabajadores, max) → lista de
   {trabajador, puntos, exactas}. Se prueba con node: tests/tareo-parecidos.test.js

   Cuándo dos nombres se parecen (sin tildes ni mayúsculas; Ñ = N; se ignoran
   palabras de menos de 3 letras como DE, LA):
     · Dos palabras «iguales» = idénticas, o con una letra distinta / de más / de
       menos si tienen 4 letras o más (SANCHES ~ SANCHEZ, GERAD ~ GERARD).
     · Es parecido si TODAS las palabras de uno están en el otro (nombre
       incompleto: «EDGAR» dentro de «PEÑA RAMOS EDGAR»), o si coinciden 2
       palabras o más.
   ============================================================= */
(function(global){
  'use strict';

  const limpiar=t=>String(t==null?'':t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z\s]/g,' ');
  const palabras=t=>limpiar(t).split(/\s+/).filter(p=>p.length>=3);

  /* ¿a y b difieren como mucho en una letra (cambiada, de más o de menos)? */
  function unaLetra(a,b){
    if(a===b)return true;
    const la=a.length,lb=b.length;
    if(Math.abs(la-lb)>1)return false;
    let i=0,j=0,dif=0;
    while(i<la&&j<lb){
      if(a[i]===b[j]){i++;j++;continue;}
      if(++dif>1)return false;
      if(la>lb)i++;else if(lb>la)j++;else{i++;j++;}
    }
    return dif+(la-i)+(lb-j)<=1;
  }
  const iguales=(a,b)=>a===b||(a.length>=4&&b.length>=4&&unaLetra(a,b));

  /* Cuántas palabras de «de» tienen pareja en «en» (cada palabra de «en» se usa una vez). */
  function emparejar(de,en){
    const libres=en.slice();let n=0,exactas=0;
    de.forEach(p=>{
      let k=libres.indexOf(p);
      if(k>=0)exactas++;else k=libres.findIndex(q=>iguales(p,q));
      if(k>=0){n++;libres.splice(k,1);}
    });
    return {n,exactas};
  }

  function buscar(nombre,trabajadores,max){
    const escrito=palabras(nombre);
    if(!escrito.length)return [];
    const vistos=new Set();
    const res=[];
    (Array.isArray(trabajadores)?trabajadores:[]).forEach(w=>{
      if(!w||!w.nombre)return;
      const suyo=palabras(w.nombre);
      if(!suyo.length)return;
      const clave=w.id!=null?'id:'+w.id:'n:'+suyo.join(' ');
      if(vistos.has(clave))return;
      const {n,exactas}=emparejar(escrito,suyo);
      const completo=n===escrito.length||n===suyo.length;   // uno está dentro del otro
      if(!n||!(completo||n>=2))return;
      vistos.add(clave);
      res.push({trabajador:w,puntos:n,exactas});
    });
    const activo=w=>limpiar(w.estado).trim()==='activo'?1:0;
    res.sort((a,b)=>b.puntos-a.puntos||b.exactas-a.exactas||activo(b.trabajador)-activo(a.trabajador)||
      String(a.trabajador.nombre).localeCompare(String(b.trabajador.nombre),'es'));
    return res.slice(0,max>0?max:5);
  }

  const API={buscar,palabras,iguales};
  if(typeof module!=='undefined'&&module.exports)module.exports=API;
  if(typeof window!=='undefined')window.glacialTareoParecidos=API;
})(typeof window!=='undefined'?window:globalThis);
