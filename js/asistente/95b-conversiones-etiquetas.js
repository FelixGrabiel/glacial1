/* =====================================================================================================================
   GLACIAL · CONVERSIONES DE ETIQUETAS (ROLL FEED / ANTIGUA (TERMO)) · docs/asistente/conversiones-etiquetas.md
   Cuántas ETIQUETAS trae un ROLLO, por tipo de etiqueta y presentación. NO es cuántas etiquetas lleva cada botella:
   eso sigue siendo el factor de la receta (apFactores, «Receta por línea»).
     Rollos equivalentes = Etiquetas requeridas ÷ Etiquetas por rollo
     Etiquetas requeridas = Producción (UND) × factor de la receta (etiquetas por unidad)
   Se guarda con precisión (consumo teórico). Solo «rollos completos a entregar» redondea hacia arriba.
   Valores oficiales (04/12/2026) en el código = versión 0, «desde siempre». Cada cambio es una versión NUEVA que se AGREGA al
   documento apParametros/conversionesEtiquetas (nunca se reescribe una anterior: la base de datos solo deja agregar, glacial_76):
     { id:'conversionesEtiquetas', version, conversiones:[{id, accion:'CAMBIO'|'ANULAR', clave:'TIPO|ml', tipo, ml, valor, antes,
       vigenteDesde, anulaA, motivo, por, uid, en, version}], historial:[...] , actualizadoUid, actualizadoPor, actualizadoEn }
   Reglas: vale desde su fecha de vigencia (fecha de la producción ≥ vigencia); la vigencia no puede ser anterior a hoy
   (los reportes pasados conservan su cálculo); no puede haber dos versiones de la misma conversión con la misma fecha;
   una versión PROGRAMADA (aún no vigente) se puede anular, con motivo, y queda en el historial.
   ===================================================================================================================== */
(function(){
  'use strict';
  const TIPOS={ROLL_FEED:'ROLL FEED',ANTIGUA:'ANTIGUA (TERMO)'};
  const ORDEN_TIPOS=['ROLL_FEED','ANTIGUA'];
  const PRES_TXT={380:'380 ml',625:'625 ml',1000:'1 LT',1500:'1.5 LT',2500:'2.5 LT'};
  /* Tabla oficial. No se intercambian valores entre tipos ni presentaciones: cada (tipo, presentación) es una conversión aparte. */
  const OFICIAL={ROLL_FEED:{380:5000,625:3500,1000:2250,1500:1600},ANTIGUA:{380:1562,625:1100,1000:1000,2500:570}};
  const DESDE_CODIGO='2000-01-01';
  const TOLERANCIA=0.03;          // desviación aceptada (3 %) — además debe pasar de 1 rollo para avisar (no por redondeo)
  const FACTOR_SOSPECHOSO=5;      // > 5 etiquetas por botella: casi seguro se escribió «etiquetas por rollo» en la receta
  const esFecha=f=>/^\d{4}-\d{2}-\d{2}$/.test(String(f||''));
  const num=v=>{const n=Number(String(v==null?'':v).replace(',','.'));return Number.isFinite(n)?n:NaN;};
  const red=(n,d)=>{const x=Number(n);if(!Number.isFinite(x))return x;const p=Math.pow(10,d===undefined?6:d);return Math.round(x*p)/p;};
  const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
  const clave=(tipo,ml)=>tipo+'|'+Number(ml);

  /* ------------------------------------------------------------------ núcleo puro */
  function existe(tipo,ml){return !!(OFICIAL[tipo]&&OFICIAL[tipo][Number(ml)]!==undefined);}
  function presentaciones(tipo){return Object.keys(OFICIAL[tipo]||{}).map(Number).sort((a,b)=>a-b);}
  function base(){
    const out=[];
    ORDEN_TIPOS.forEach(t=>presentaciones(t).forEach(ml=>out.push({id:'CE-'+t+'-'+ml+'-v0',accion:'CAMBIO',clave:clave(t,ml),tipo:t,ml,valor:OFICIAL[t][ml],
      vigenteDesde:DESDE_CODIGO,version:0,origen:'codigo',motivo:'Tabla oficial de conversiones (04/12/2026)'})));
    return out;
  }
  /* Lista completa = tabla oficial (versión 0) + las versiones guardadas. */
  function completa(guardadas){return base().concat((guardadas||[]).filter(x=>x&&x.clave));}
  function anuladas(lista){return new Set((lista||[]).filter(x=>x&&x.accion==='ANULAR'&&x.anulaA).map(x=>x.anulaA));}
  function activas(lista,k){const an=anuladas(lista);return (lista||[]).filter(x=>x&&x.clave===k&&x.accion!=='ANULAR'&&!an.has(x.id));}
  /* Conversión vigente en una fecha: la de mayor vigenteDesde ≤ fecha (a igual fecha, la versión mayor). */
  function vigenteEntrada(lista,tipo,ml,fecha){
    const c=activas(lista,clave(tipo,ml)).filter(x=>esFecha(x.vigenteDesde)&&(!esFecha(fecha)||x.vigenteDesde<=fecha));
    if(!c.length)return null;
    c.sort((a,b)=>a.vigenteDesde<b.vigenteDesde?-1:a.vigenteDesde>b.vigenteDesde?1:(Number(a.version)||0)-(Number(b.version)||0));
    return c[c.length-1];
  }
  function porRollo(lista,tipo,ml,fecha){const e=vigenteEntrada(lista,tipo,ml,fecha);return e?Number(e.valor):null;}
  /* Versiones de una conversión, de la más nueva a la más antigua, con su estado para la fecha «hoy». */
  function versiones(lista,tipo,ml,hoy){
    const k=clave(tipo,ml),an=anuladas(lista),vig=vigenteEntrada(lista,tipo,ml,hoy);
    return (lista||[]).filter(x=>x&&x.clave===k&&x.accion!=='ANULAR').map(x=>Object.assign({},x,{
      estado:an.has(x.id)?'ANULADA':vig&&x.id===vig.id?'VIGENTE':x.vigenteDesde>hoy?'PROGRAMADA':'REEMPLAZADA',
      anulacion:(lista||[]).find(a=>a&&a.accion==='ANULAR'&&a.anulaA===x.id)||null}))
      .sort((a,b)=>a.vigenteDesde<b.vigenteDesde?1:a.vigenteDesde>b.vigenteDesde?-1:(Number(b.version)||0)-(Number(a.version)||0));
  }
  const siguienteVersion=(lista,k)=>Math.max(0,...(lista||[]).filter(x=>x&&x.clave===k).map(x=>Number(x.version)||0))+1;
  /* Nueva versión → {nueva} o {errores}. p: {tipo, ml, valor, vigenteDesde, motivo, hoy, por, uid, en} */
  function planCambio(lista,p){
    const errores=[];
    const tipo=String(p.tipo||''),ml=Number(p.ml);
    if(!TIPOS[tipo])errores.push('Elige el tipo de etiqueta: ROLL FEED o ANTIGUA (TERMO).');
    else if(!existe(tipo,ml))errores.push(`${TIPOS[tipo]} no tiene la presentación ${PRES_TXT[ml]||ml}.`);
    const valor=num(p.valor);
    if(!(Number.isInteger(valor)&&valor>0))errores.push('Las etiquetas por rollo deben ser un número entero mayor que 0.');
    else if(valor>100000)errores.push('Las etiquetas por rollo no pueden pasar de 100 000: revisa el número.');
    if(!esFecha(p.vigenteDesde))errores.push('Indica la fecha de vigencia.');
    else if(esFecha(p.hoy)&&p.vigenteDesde<p.hoy)errores.push('La fecha de vigencia no puede ser anterior a hoy: las producciones pasadas conservan su conversión.');
    const motivo=String(p.motivo||'').trim();
    if(motivo.length<5)errores.push('Escribe el motivo del cambio (mínimo 5 caracteres).');
    if(errores.length)return {errores};
    const k=clave(tipo,ml);
    if(activas(lista,k).some(x=>x.vigenteDesde===p.vigenteDesde&&x.origen!=='codigo'))
      return {errores:[`Ya hay una versión de ${TIPOS[tipo]} ${PRES_TXT[ml]} con vigencia ${p.vigenteDesde.split('-').reverse().join('/')}. Anúlala o elige otra fecha.`]};
    const ant=vigenteEntrada(lista,tipo,ml,p.vigenteDesde);
    if(ant&&Number(ant.valor)===valor)return {errores:[`Desde esa fecha ya rige ${valor} etiquetas por rollo: no hay cambio.`]};
    const version=siguienteVersion(lista,k);
    return {nueva:{id:'CE-'+tipo+'-'+ml+'-v'+version,accion:'CAMBIO',clave:k,tipo,ml,valor,antes:ant?Number(ant.valor):null,vigenteDesde:p.vigenteDesde,
      version,origen:'manual',motivo,por:p.por||'',uid:p.uid||'',en:p.en||0}};
  }
  /* Anular una versión PROGRAMADA (todavía no vigente). Las vigentes o pasadas no se anulan: se reemplazan con otra versión. */
  function planAnulacion(lista,p){
    const x=(lista||[]).find(v=>v&&v.id===p.id&&v.accion!=='ANULAR');
    if(!x||x.origen==='codigo')return {errores:['Esa versión no existe o es la tabla oficial.']};
    if(anuladas(lista).has(x.id))return {errores:['Esa versión ya está anulada.']};
    if(!(esFecha(p.hoy)&&x.vigenteDesde>p.hoy))return {errores:['Solo se anula una versión programada (que aún no rige). Para corregir una vigente, registra una nueva versión.']};
    const motivo=String(p.motivo||'').trim();
    if(motivo.length<5)return {errores:['Escribe el motivo de la anulación (mínimo 5 caracteres).']};
    const version=siguienteVersion(lista,x.clave);
    return {nueva:{id:x.id+'-anulada',accion:'ANULAR',anulaA:x.id,clave:x.clave,tipo:x.tipo,ml:x.ml,valor:x.valor,antes:null,vigenteDesde:x.vigenteDesde,
      version,origen:'manual',motivo,por:p.por||'',uid:p.uid||'',en:p.en||0}};
  }
  /* Rollos equivalentes con precisión (consumo teórico). */
  function rollos(etiquetas,etqPorRollo){const e=Number(etiquetas),r=Number(etqPorRollo);return Number.isFinite(e)&&r>0?e/r:null;}
  /* Rollos completos a entregar desde Almacén: ÚNICO caso en que se redondea hacia arriba. */
  function rollosCompletos(etiquetas,etqPorRollo){const x=rollos(etiquetas,etqPorRollo);return x===null?null:Math.ceil(red(x,6));}
  /* Tipo de etiqueta de un insumo: campo etiquetaTipo si existe; si no, por su código o nombre (RF / roll feed; bobina / termo / antigua). */
  function tipoDeInsumo(ins){
    if(!ins)return null;
    if(TIPOS[ins.etiquetaTipo])return ins.etiquetaTipo;
    const t=norm((ins.codigo||'')+' '+(ins.nombre||''));
    if(!/etiq/.test(t))return null;
    if(/(^|[^a-z])rf([^a-z]|$)|roll\s*feed|rollfeed/.test(t))return 'ROLL_FEED';
    if(/bobina|termo|antigua/.test(t))return 'ANTIGUA';
    return null;
  }
  /* Presentación en ml: la del insumo («Etiqueta roll feed 1.5 L», ETIQUETA_RF_1_5L) o, si no la dice, la de la presentación producida. */
  function mlDe(texto){
    const t=norm(texto).replace(/_/g,' ');
    let m=t.match(/(\d{3})\s*ml/)||t.match(/(?:^|[^\d.])(380|625)(?:[^\d]|$)/);if(m)return Number(m[1]);
    m=t.match(/(\d+)[.,\s](\d)\s*l(?:t|ts|itro)?(?:[^a-z]|$)/);if(m)return Math.round(Number(m[1]+'.'+m[2])*1000);
    m=t.match(/(?:^|[^\d.])(\d+)\s*l(?:t|ts|itro)?(?:[^a-z]|$)/);if(m)return Number(m[1])*1000;
    return null;
  }
  function mlDeInsumo(ins,presentacion){
    const t=tipoDeInsumo(ins);
    const a=mlDe(String(ins&&ins.codigo||'').replace(/^ETIQUETA_?(RF|BOBINA)?_?/i,' ')+' '+(ins&&ins.nombre||''));
    if(a&&(!t||existe(t,a)))return a;
    const b=mlDe(presentacion);return b||a||null;
  }
  /* Una fila de consumo: {fecha, bloque, linea, cuadro, marca, presentacion, insumo, producido, factorPorUnd, realUnd|null}
     → con tipo, conversión vigente EN LA FECHA DE LA PRODUCCIÓN, etiquetas requeridas, rollos y comparación con lo real. */
  function calcularFila(f,lista,o){
    o=o||{};const tol=o.tolerancia===undefined||o.tolerancia===null?TOLERANCIA:Number(o.tolerancia);
    const tipo=tipoDeInsumo(f.insumo);if(!tipo)return null;
    const ml=mlDeInsumo(f.insumo,f.presentacion);
    const conv=ml?vigenteEntrada(lista,tipo,ml,f.fecha):null;
    const producido=Number(f.producido)||0;
    const factor=f.factorPorUnd===null||f.factorPorUnd===undefined?null:Number(f.factorPorUnd);
    const etiquetas=factor===null?null:producido*factor;
    const etqRollo=conv?Number(conv.valor):null;
    const teo=etiquetas===null?null:rollos(etiquetas,etqRollo);
    const realUnd=f.realUnd===null||f.realUnd===undefined||f.realUnd===''?null:Number(f.realUnd);
    const real=realUnd===null?null:rollos(realUnd,etqRollo);
    const dif=real===null||teo===null?null:real-teo;
    const pct=dif===null||!(teo>0)?null:dif/teo;
    let estado;
    if(!conv)estado='SIN_CONVERSION';else if(factor===null)estado='SIN_FACTOR';else if(real===null)estado='SIN_REAL';
    else estado=Math.abs(dif)<1||Math.abs(pct)<=tol?'NORMAL':(dif>0?'EXCESO':'DEFECTO');      // < 1 rollo = redondeo, no se avisa
    return Object.assign({},f,{tipo,tipoTexto:TIPOS[tipo],ml,presentacionEtiqueta:ml?(PRES_TXT[ml]||ml+' ml'):'—',conversionId:conv?conv.id:'',conversionVersion:conv?Number(conv.version)||0:null,
      etqPorRollo:etqRollo,factor,etiquetas,rollos:teo,rollosCompletos:etiquetas===null?null:rollosCompletos(etiquetas,etqRollo),realUnd,realRollos:real,difRollos:dif,difPct:pct,estado,
      factorSospechoso:factor!==null&&factor>FACTOR_SOSPECHOSO});
  }
  /* Totales por las claves pedidas (p. ej. ['fecha','bloque'], ['linea'], ['tipo'], ['linea','tipo','ml']). La diferencia solo se
     calcula con las filas que tienen consumo real registrado por Almacén. */
  function agrupar(filas,claves,o){
    o=o||{};const tol=o.tolerancia===undefined||o.tolerancia===null?TOLERANCIA:Number(o.tolerancia);
    const m=new Map();
    (filas||[]).filter(Boolean).forEach(f=>{
      const k=claves.map(c=>f[c]).join('|');
      if(!m.has(k))m.set(k,Object.assign({},...claves.map(c=>({[c]:f[c]})),{producido:0,etiquetas:0,rollos:0,teoConReal:0,realRollos:0,filas:0,conReal:0,sinConversion:0,factorSospechoso:0}));
      const x=m.get(k);x.filas++;x.producido+=Number(f.producido)||0;
      if(f.estado==='SIN_CONVERSION'){x.sinConversion++;return;}
      if(f.factorSospechoso)x.factorSospechoso++;
      if(f.etiquetas!==null)x.etiquetas+=f.etiquetas;
      if(f.rollos!==null)x.rollos+=f.rollos;
      if(f.realRollos!==null&&f.rollos!==null){x.conReal++;x.realRollos+=f.realRollos;x.teoConReal+=f.rollos;}
    });
    return [...m.values()].map(x=>{
      const dif=x.conReal?x.realRollos-x.teoConReal:null,pct=dif===null||!(x.teoConReal>0)?null:dif/x.teoConReal;
      const estado=dif===null?'SIN_REAL':(Math.abs(dif)<1||Math.abs(pct)<=tol?'NORMAL':(dif>0?'EXCESO':'DEFECTO'));
      return Object.assign(x,{rollos:red(x.rollos),etiquetas:red(x.etiquetas),realRollos:x.conReal?red(x.realRollos):null,difRollos:dif===null?null:red(dif),difPct:pct===null?null:red(pct),estado});
    });
  }
  /* Avisos (Asistente, informes y GLACIAL AI). Nunca por diferencias de redondeo: hace falta ≥ 1 rollo Y más que la tolerancia. */
  function alertas(filas,o){
    o=o||{};const tol=o.tolerancia===undefined||o.tolerancia===null?TOLERANCIA:Number(o.tolerancia);
    const out=[];const ok=(filas||[]).filter(Boolean);
    const sosp=new Map();ok.filter(f=>f.factorSospechoso).forEach(f=>{const k=f.linea+'|'+(f.insumo&&f.insumo.codigo);if(!sosp.has(k))sosp.set(k,f);});
    sosp.forEach(f=>out.push({nivel:'critico',tipo:'ETIQUETA_FACTOR',texto:`Receta de ${f.linea}: ${f.insumo.nombre} tiene ${red(f.factor,4)} etiquetas por unidad. Parece el número de etiquetas por rollo; revisa el factor en Receta por línea.`,linea:f.linea,insumo:f.insumo.codigo}));
    agrupar(ok.filter(f=>!f.factorSospechoso),['linea','tipo','ml'],{tolerancia:tol}).forEach(g=>{
      if(g.estado!=='EXCESO'&&g.estado!=='DEFECTO')return;
      const p=Math.abs(g.difPct)*100;
      out.push({nivel:p>2*tol*100?'critico':'atencion',tipo:g.estado==='EXCESO'?'ETIQUETA_EXCESO':'ETIQUETA_DEFECTO',linea:g.linea,
        texto:`${g.linea} · ${TIPOS[g.tipo]} ${PRES_TXT[g.ml]||g.ml}: ${g.estado==='EXCESO'?'se usaron':'faltan justificar'} ${red(Math.abs(g.difRollos),2)} rollos ${g.estado==='EXCESO'?'más':'menos'} que el estándar (${g.difPct>0?'+':'−'}${red(p,1)} %).`});
    });
    const sinC=new Set(ok.filter(f=>f.estado==='SIN_CONVERSION').map(f=>f.tipoTexto+' '+(f.ml?PRES_TXT[f.ml]||f.ml+' ml':'(sin presentación)')));
    sinC.forEach(t=>out.push({nivel:'info',tipo:'ETIQUETA_SIN_CONVERSION',texto:`Sin conversión de etiquetas por rollo para ${t}: no se calculan rollos.`}));
    return out;
  }
  /* ROLL FEED frente a ANTIGUA (TERMO): etiquetas reales por cada 1 000 unidades frente a las teóricas. */
  function comparativoTipos(filas){
    return agrupar(filas,['tipo']).map(g=>{
      const conReal=(filas||[]).filter(f=>f&&f.tipo===g.tipo&&f.realUnd!==null&&f.rollos!==null);
      const prodR=conReal.reduce((s,f)=>s+(Number(f.producido)||0),0),realU=conReal.reduce((s,f)=>s+f.realUnd,0),teoU=conReal.reduce((s,f)=>s+f.etiquetas,0);
      return Object.assign(g,{tipoTexto:TIPOS[g.tipo],teoPorMil:prodR>0?red(teoU/prodR*1000,2):null,realPorMil:prodR>0?red(realU/prodR*1000,2):null});
    }).sort((a,b)=>ORDEN_TIPOS.indexOf(a.tipo)-ORDEN_TIPOS.indexOf(b.tipo));
  }

  const N={TIPOS,ORDEN_TIPOS,PRES_TXT,OFICIAL,DESDE_CODIGO,TOLERANCIA,FACTOR_SOSPECHOSO,clave,existe,presentaciones,base,completa,vigenteEntrada,porRollo,versiones,
    planCambio,planAnulacion,rollos,rollosCompletos,tipoDeInsumo,mlDe,mlDeInsumo,calcularFila,agrupar,alertas,comparativoTipos};
  if(typeof module!=='undefined'&&module.exports)module.exports=N;
  if(typeof window==='undefined')return;
  window.GlacialEtiquetasNucleo=N;

  /* ------------------------------------------------------------------ datos (apParametros/conversionesEtiquetas) */
  const DOC='conversionesEtiquetas';
  const cache={doc:null,listo:false,error:''};
  let cierre=null;const oyentes=[];
  const avisar=()=>oyentes.slice().forEach(f=>{try{f();}catch(_){/* una vista no rompe a otra */}});
  const hayDb=()=>typeof db!=='undefined'&&db&&typeof db.collection==='function';
  function escuchar(){
    if(cierre||!hayDb())return;
    const rol=typeof state!=='undefined'&&state.user?String(state.user.rol||''):'';
    if(rol==='mantenimiento_compartido')return;
    cache.listo=false;cache.error='';
    try{
      cierre=db.collection('apParametros').doc(DOC).onSnapshot(s=>{cache.doc=s.exists?s.data():null;cache.listo=true;cache.error='';avisar();},
        e=>{cache.error=String((e&&e.message)||e);cache.listo=false;avisar();});
    }catch(e){cache.error=String((e&&e.message)||e);}
  }
  function detener(){if(cierre){try{cierre();}catch(_){/* ya cerrada */}}cierre=null;cache.doc=null;cache.listo=false;cache.error='';}
  if(window.glacialCierresSesion)window.glacialCierresSesion.push(detener);
  const guardadas=()=>cache.doc&&Array.isArray(cache.doc.conversiones)?cache.doc.conversiones:[];
  const lista=()=>completa(guardadas());
  const hoy=()=>{
    if(typeof fechaOperativaDeAhora==='function')return fechaOperativaDeAhora();
    const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  const D=()=>window.glacialAsistenteDatos;
  const AN=()=>window.glacialAsistenteNucleo;
  const puede=k=>!!(D()&&D().puede(k));
  const vistaActiva=()=>!!(window.glacialVista&&typeof window.glacialVista.activo==='function'&&window.glacialVista.activo());
  const puedeEditar=()=>puede('gestionarFactores')&&!vistaActiva();
  const usuario=()=>{
    const u=(typeof firebase!=='undefined'&&firebase.auth&&firebase.auth().currentUser)||null;
    return {uid:(u&&u.uid)||'',nombre:(typeof state!=='undefined'&&state.user&&(state.user.nombre||state.user.username))||''};
  };
  const ahoraMs=()=>typeof window.tareoAhoraServidor==='function'?window.tareoAhoraServidor():Date.now();
  /* Agrega UNA versión (cambio o anulación). Comprueba que nadie haya guardado otra mientras tanto. */
  async function agregar(plan,p){
    if(!puedeEditar())throw new Error('No tienes permiso para cambiar conversiones de etiquetas (solo Administración).');
    const ref=db.collection('apParametros').doc(DOC);const u=usuario();
    const versionEsperada=Number(cache.doc&&cache.doc.version)||0;
    let nueva=null;
    await db.runTransaction(async tx=>{
      const s=await tx.get(ref);const antes=s.exists?s.data():null;
      if((Number(antes&&antes.version)||0)!==versionEsperada)throw new Error('Otra persona cambió las conversiones mientras editabas. Vuelve a abrir el cambio.');
      const previas=antes&&Array.isArray(antes.conversiones)?antes.conversiones:[];
      const r=plan(completa(previas),Object.assign({},p,{hoy:hoy(),por:u.nombre,uid:u.uid,en:ahoraMs()}));
      if(r.errores)throw new Error(r.errores.join(' · '));
      nueva=r.nueva;
      const sello=firebase.firestore.FieldValue.serverTimestamp();
      const hist={accion:nueva.accion,id:nueva.id,clave:nueva.clave,valor:nueva.valor,antes:nueva.antes,vigenteDesde:nueva.vigenteDesde,motivo:nueva.motivo,por:u.nombre,uid:u.uid,en:nueva.en};
      tx.set(ref,{id:DOC,version:versionEsperada+1,conversiones:[...previas,nueva],historial:[...((antes&&antes.historial)||[]),hist],
        actualizadoUid:u.uid,actualizadoPor:u.nombre,actualizadoEn:sello});
      tx.set(db.collection('apAuditoria').doc(),{coleccion:'apParametros',docId:DOC,operacion:nueva.accion==='ANULAR'?'ANULAR_CONVERSION_ETIQUETA':'CAMBIAR_CONVERSION_ETIQUETA',
        antes:{clave:nueva.clave,valor:nueva.antes},despues:JSON.parse(JSON.stringify(nueva)),uid:u.uid,usuario:u.nombre,en:sello});
    });
    return nueva;
  }
  const guardarCambio=p=>agregar(planCambio,p);
  const anular=p=>agregar(planAnulacion,p);

  /* ---------- consumo en rollos desde la producción registrada ---------- */
  const conciliacionesPeriodo={desde:'',docs:[],cargando:false,error:''};
  async function cargarConciliaciones(desde){
    if(!hayDb()||conciliacionesPeriodo.cargando||conciliacionesPeriodo.desde===desde)return;
    conciliacionesPeriodo.cargando=true;
    try{const s=await db.collection('apConciliaciones').where('fecha','>=',desde).get();conciliacionesPeriodo.docs=s.docs.map(d=>d.data());conciliacionesPeriodo.desde=desde;conciliacionesPeriodo.error='';}
    catch(e){conciliacionesPeriodo.error=String((e&&e.message)||e);}
    finally{conciliacionesPeriodo.cargando=false;avisar();}
  }
  const sumarDias=(f,n)=>{const [y,m,d]=String(f).split('-').map(Number);const x=new Date(y,m-1,d+n);return [x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-');};
  function cuadrosDeFecha(fecha){
    const n=AN();if(!n)return [];
    const base={fecha,lineas:n.LINEAS.map(l=>l.codigo),programaciones:typeof loadProgramaciones==='function'?loadProgramaciones():[],
      records:typeof loadRecordsOficiales==='function'?loadRecordsOficiales():(typeof loadRecords==='function'?loadRecords():[]),
      produccionAlCorte:window.glacialProduccionPaletasAlCorte,unidadesPorPaleta:typeof obtenerUnidadesPorPalet==='function'?obtenerUnidadesPorPalet:null};
    return ['DIA','NOCHE'].flatMap(b=>n.cuadrosDelBloque(Object.assign({},base,{bloque:b})));
  }
  /* Consumo REAL registrado por Almacén/Producción (nunca estimado): consumos confirmados; si no hay, la conciliación con saldos
     (saldo inicial + entregado − devuelto − saldo final). Sin ninguno de los dos: null («sin registro»). */
  function realUnd(c,ins,movs,concils){
    const n=AN();
    const an=new Set((movs||[]).filter(m=>m&&m.tipo==='ANULACION'&&m.anulaA).map(m=>m.anulaA));
    const cons=(movs||[]).filter(m=>m&&m.tipo==='CONSUMO'&&!an.has(m.opId)&&m.cuadro===c.clave&&m.insumo===ins.codigo);
    if(cons.length)return cons.reduce((s,m)=>s+(Number(m.cantidad)||0),0);
    const doc=(concils||[]).find(x=>x&&x.cuadro===c.clave&&x.insumo===ins.codigo);
    if(!doc||doc.saldoInicial===null||doc.saldoInicial===undefined||doc.saldoInicial===''||doc.saldoFinal===null||doc.saldoFinal===undefined||doc.saldoFinal==='')return null;
    const mv=n.movimientosCuadro(movs,c.clave,ins.codigo);
    return Number(doc.saldoInicial)+mv.entregado+mv.transfEntrada-mv.transfSalida-mv.devuelto-Number(doc.saldoFinal);
  }
  /* Filas de un período [desde, hasta] (fechas de producción) para las etiquetas ROLL FEED / ANTIGUA. */
  function filasPeriodo(desde,hasta,o){
    o=o||{};const n=AN(),C=D()&&D().cache;if(!n||!C)return [];
    const L=lista(),tol=window.glacialAdminConfig&&o.linea?window.glacialAdminConfig.tolerancia(o.linea,'desviacionPct'):null;
    const ins=(C.insumos||[]).filter(i=>i.activo!==false&&tipoDeInsumo(i));
    const concils=(C.conciliaciones||[]).concat(conciliacionesPeriodo.docs||[]);
    const out=[];
    for(let f=desde;f<=hasta;f=sumarDias(f,1)){
      cuadrosDeFecha(f).forEach(c=>{
        if(o.linea&&c.linea!==o.linea)return;
        ins.forEach(i=>{
          const fv=n.factorVigente(C.factores,{insumo:i.codigo,linea:c.linea,marca:c.marca,presentacion:c.presentacion,fecha:c.fecha});
          if(fv.error||!fv.factor||Number(fv.factor.factor)===0)return;
          const fa=fv.factor;
          const porUnd=fa.base==='PALETA'?(Number(c.unidadesPorPaleta)>0?Number(fa.factor)/Number(fa.cantidadBase||1)/Number(c.unidadesPorPaleta):null):Number(fa.factor)/Number(fa.cantidadBase||1);
          const fila=calcularFila({fecha:c.fecha,bloque:c.bloque,linea:c.linea,cuadro:c.codigo,clave:c.clave,marca:c.marca,presentacion:c.presentacion,insumo:i,
            producido:Number(c.producido)||0,factorPorUnd:porUnd,realUnd:realUnd(c,i,C.movimientos,concils)},L,{tolerancia:tol});
          if(fila)out.push(fila);
        });
      });
    }
    return out;
  }
  /* Para GLACIAL AI, informes y avisos: un solo objeto con todo el análisis del período. */
  function analisis(desde,hasta,o){
    const filas=filasPeriodo(desde,hasta,o);
    return {desde,hasta,filas,porTurno:agrupar(filas,['fecha','bloque']),porLinea:agrupar(filas,['linea']),porPresentacion:agrupar(filas,['linea','tipo','ml']),
      porTipo:comparativoTipos(filas),alertas:alertas(filas),conversionesVigentes:ORDEN_TIPOS.flatMap(t=>presentaciones(t).map(ml=>{const e=vigenteEntrada(lista(),t,ml,hasta);
        return {tipo:t,tipoTexto:TIPOS[t],ml,presentacion:PRES_TXT[ml],etiquetasPorRollo:e?Number(e.valor):null,version:e?Number(e.version)||0:null,vigenteDesde:e?e.vigenteDesde:''};}))};
  }
  window.glacialEtiquetas={
    listo:()=>cache.listo&&!cache.error,lista,guardadas:()=>{escuchar();return guardadas();},escuchar,detener,hoy,
    porRollo:(tipo,ml,fecha)=>{escuchar();return porRollo(lista(),tipo,ml,esFecha(fecha)?fecha:hoy());},
    vigenteEntrada:(tipo,ml,fecha)=>vigenteEntrada(lista(),tipo,ml,esFecha(fecha)?fecha:hoy()),
    calcularFila:(f,o)=>calcularFila(f,lista(),o),filasPeriodo,analisis,cargarConciliaciones,guardarCambio,anular,
    alCambiar:f=>{oyentes.push(f);return ()=>{const i=oyentes.indexOf(f);if(i>=0)oyentes.splice(i,1);};}
  };

  /* ------------------------------------------------------------------ pantalla */
  const esc=s=>String(s===undefined||s===null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=(n,d)=>{const x=Number(n);return n===null||n===undefined||!Number.isFinite(x)?'—':x.toLocaleString('es-PE',{maximumFractionDigits:d===undefined?2:d});};
  const fechaTxt=f=>f===DESDE_CODIGO?'Tabla oficial':esFecha(f)?f.split('-').reverse().join('/'):'—';
  const enTxt=ms=>{if(!ms)return '';const d=new Date(Number(ms));return isNaN(d)?'':d.toLocaleString('es-PE',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});};
  const UI={tipo:'ROLL_FEED',ml:380,modal:null,msg:null,dias:1,calcProd:'50000',calcFactor:'1'};
  let quitar=null;
  const repintar=()=>{try{if(typeof state!=='undefined'&&state.currentTab==='asistente'&&window.glacialAsistentePantalla){window.glacialAsistentePantalla.pintar();return;}
    if(window.glacialAdminUI)window.glacialAdminUI.pintar();}catch(_){/* informativo */}};
  function estilos(){
    if(document.getElementById('ce-estilos'))return;
    const s=document.createElement('style');s.id='ce-estilos';
    s.textContent=`.ce{--ce-az:#005B96;--ce-az2:#e8f1f8;--ce-tx:#13263a;--ce-mut:#587087;--ce-ln:#dfe7ee;--ce-ok:#15803d;--ce-okbg:#e7f6ec;--ce-am:#8a4b00;--ce-ambg:#fff7e6;--ce-rj:#b91c1c;--ce-rjbg:#fdecec;--ce-bg:#fff;display:grid;gap:12px;color:var(--ce-tx)}
.ce-grupos{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}
.ce-grupo{border:1px solid var(--ce-ln);border-radius:16px;background:var(--ce-bg);overflow:hidden}
.ce .ce-grupo>h3{margin:0;padding:12px 16px;font-size:15px;letter-spacing:.06em;color:#fff!important;background:var(--ce-az)}
.ce .ce-grupo.ant>h3{background:#5b3f8c}
.ce-grupo>p{margin:0;padding:8px 16px;font-size:12.5px;color:var(--ce-mut);background:var(--ce-az2)}
.ce-grupo.ant>p{background:#f1ecf8}
.ce-it{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:12px 16px;border-top:1px solid var(--ce-ln);cursor:pointer;background:none;border-left:0;border-right:0;border-bottom:0;font:inherit;text-align:left;width:100%;min-height:56px;color:inherit}
.ce-it:hover,.ce-it.on{background:#f3f9fc}.ce-it.on{box-shadow:inset 4px 0 0 var(--ce-az)}
.ce-pres{font-weight:800;font-size:15px}.ce-val{font-weight:900;font-size:18px;color:var(--ce-az);text-align:right;white-space:nowrap}.ce-val small{font-size:11.5px;font-weight:600;color:var(--ce-mut);display:block}
.ce-tag{display:inline-block;font-size:11px;font-weight:800;border-radius:8px;padding:2px 8px;margin-left:6px;vertical-align:middle}
.ce-t-vig{background:var(--ce-okbg);color:var(--ce-ok)}.ce-t-prog{background:var(--ce-ambg);color:var(--ce-am)}.ce-t-old{background:#eef2f6;color:var(--ce-mut)}.ce-t-an{background:var(--ce-rjbg);color:var(--ce-rj)}
.ce-card{border:1px solid var(--ce-ln);border-radius:16px;background:var(--ce-bg);padding:14px 16px;display:grid;gap:10px;min-width:0}
.ce-card h3{margin:0;font-size:16px;color:#0b3a5c}.ce-sub{color:var(--ce-mut);font-size:13px;margin:0}
.ce-tw{overflow-x:auto}.ce-t{width:100%;border-collapse:collapse;font-size:13.5px}.ce-t th{font-weight:700;color:var(--ce-mut);text-align:left;padding:6px;border-bottom:1px solid var(--ce-ln);white-space:nowrap}
.ce-t td{padding:8px 6px;border-bottom:1px solid #eef2f6;vertical-align:top}.ce-t .n{text-align:right;white-space:nowrap}
.ce-b{min-height:44px;padding:0 16px;border-radius:10px;border:1px solid #9fd0e6;background:#fff;color:var(--ce-az);font:inherit;font-weight:800;cursor:pointer}.ce-b.p{background:var(--ce-az);border-color:var(--ce-az);color:#fff}.ce-b:disabled{opacity:.5;cursor:default}
.ce-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}.ce-form label{display:grid;gap:4px;font-size:12.5px;font-weight:700;color:var(--ce-mut)}
.ce-form input,.ce-form select,.ce-form textarea{font:inherit;font-size:15px;padding:9px 10px;border:1px solid #cfdbe5;border-radius:10px;min-height:44px;width:100%;box-sizing:border-box;background:#fff;color:var(--ce-tx)}
.ce-calc{display:flex;flex-wrap:wrap;gap:10px;align-items:end}.ce-calc label{display:grid;gap:4px;font-size:12.5px;font-weight:700;color:var(--ce-mut)}.ce-calc input{width:130px;min-height:44px;border:1px solid #cfdbe5;border-radius:10px;padding:0 10px;font:inherit;font-size:15px}
.ce-res{font-size:20px;font-weight:900;color:#0b3a5c}.ce-msg{border-radius:10px;padding:10px 14px}.ce-msg.e{background:var(--ce-rjbg);color:var(--ce-rj);border:1px solid #f5b5b5}.ce-msg.k{background:var(--ce-okbg);color:var(--ce-ok);border:1px solid #b7e4c7}.ce-msg.i{background:#eaf3fd;color:#0b4f8a;border:1px solid #bfdcf3}.ce-msg.a{background:var(--ce-ambg);color:var(--ce-am);border:1px solid #f5c26b}
.ce-res-cmp{display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#f2f6f9;border-radius:12px;padding:10px 12px}.ce-res-cmp div{display:grid}.ce-res-cmp b{font-size:18px}
.ce-mod{position:fixed;inset:0;z-index:10050;background:rgba(7,30,48,.5);display:flex;align-items:center;justify-content:center;padding:14px}.ce-mod>div{background:#fff;border-radius:14px;padding:18px;max-width:560px;width:100%;max-height:90vh;overflow:auto;display:grid;gap:10px;color:var(--ce-tx)}
.ce-acc{display:flex;gap:8px;flex-wrap:wrap}.ce-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.ce-kpi{border:1px solid var(--ce-ln);border-radius:12px;padding:10px 12px;display:grid;gap:2px}.ce-kpi span{font-size:12px;color:var(--ce-mut);font-weight:700}.ce-kpi b{font-size:20px;color:#0b3a5c}
.ce-up{color:var(--ce-rj);font-weight:800}.ce-dn{color:var(--ce-am);font-weight:800}.ce-okt{color:var(--ce-ok);font-weight:800}
@media(max-width:560px){.ce-res-cmp{grid-template-columns:minmax(0,1fr)}.ce-calc input{width:100%}.ce-calc label{flex:1 1 100%}}`;
    document.head.appendChild(s);
  }
  const tagEstado=e=>e==='VIGENTE'?'<span class="ce-tag ce-t-vig">Vigente</span>':e==='PROGRAMADA'?'<span class="ce-tag ce-t-prog">Programada</span>':e==='ANULADA'?'<span class="ce-tag ce-t-an">Anulada</span>':'<span class="ce-tag ce-t-old">Reemplazada</span>';
  function grupoHtml(tipo,L,h){
    const items=presentaciones(tipo).map(ml=>{
      const e=vigenteEntrada(L,tipo,ml,h),prog=versiones(L,tipo,ml,h).filter(v=>v.estado==='PROGRAMADA');
      const on=UI.tipo===tipo&&UI.ml===ml;
      return `<button type="button" class="ce-it ${on?'on':''}" data-ce-sel="${tipo}|${ml}" aria-pressed="${on}"><span><span class="ce-pres">${esc(PRES_TXT[ml])}</span>${prog.length?'<span class="ce-tag ce-t-prog">Cambio programado</span>':''}<br><small class="ce-sub">${e&&e.origen==='codigo'?'Tabla oficial':'v'+esc(e&&e.version)+' desde '+esc(fechaTxt(e&&e.vigenteDesde))}</small></span>
        <span class="ce-val">${fmt(e&&e.valor,0)}<small>etiquetas por rollo</small></span></button>`;}).join('');
    return `<section class="ce-grupo ${tipo==='ANTIGUA'?'ant':''}"><h3>${esc(TIPOS[tipo])}</h3><p>${tipo==='ANTIGUA'?'Etiqueta antigua de rollo termoencogible (bobina).':'Etiqueta en rollo continuo de la etiquetadora roll feed.'}</p>${items}</section>`;
  }
  function detalleHtml(L,h){
    const tipo=UI.tipo,ml=UI.ml,e=vigenteEntrada(L,tipo,ml,h),vs=versiones(L,tipo,ml,h),ed=puedeEditar();
    const prod=num(UI.calcProd),fac=num(UI.calcFactor),etq=Number.isFinite(prod)&&Number.isFinite(fac)?prod*fac:null;
    const r=e&&etq!==null?rollos(etq,e.valor):null;
    const hist=vs.map(v=>`<tr><td>${esc(v.origen==='codigo'?'Oficial':'v'+v.version)} ${tagEstado(v.estado)}</td><td class="n">${v.antes===null||v.antes===undefined?'—':fmt(v.antes,0)}</td><td class="n"><b>${fmt(v.valor,0)}</b></td>
      <td>${esc(fechaTxt(v.vigenteDesde))}</td><td>${esc(v.origen==='codigo'?'—':enTxt(v.en))}</td><td>${esc(v.por||'—')}</td><td>${esc(v.motivo||'')}${v.anulacion?`<br><small class="ce-sub">Anulada por ${esc(v.anulacion.por||'')} el ${esc(enTxt(v.anulacion.en))}: ${esc(v.anulacion.motivo)}</small>`:''}</td>
      <td>${ed&&v.estado==='PROGRAMADA'?`<button type="button" class="ce-b" data-ce-anular="${esc(v.id)}">Anular</button>`:''}</td></tr>`).join('');
    return `<section class="ce-card"><div class="ce-acc" style="justify-content:space-between;align-items:center"><div><h3>${esc(TIPOS[tipo])} · ${esc(PRES_TXT[ml])}</h3>
        <p class="ce-sub">Vigente hoy: <b>${fmt(e&&e.valor,0)} etiquetas por rollo</b>${e?` · ${e.origen==='codigo'?'tabla oficial':'versión '+esc(e.version)+' desde '+esc(fechaTxt(e.vigenteDesde))}`:''}</p></div>
        ${ed?`<button type="button" class="ce-b p" data-ce-cambiar="1">Modificar conversión</button>`:''}</div>
      <div class="ce-calc"><label>Producción (UND)<input inputmode="decimal" data-ce-calc="calcProd" value="${esc(UI.calcProd)}"></label>
        <label>Etiquetas por unidad (receta)<input inputmode="decimal" data-ce-calc="calcFactor" value="${esc(UI.calcFactor)}"></label>
        <div><div class="ce-sub">Rollos equivalentes</div><div class="ce-res" id="ce-res">${r===null?'—':fmt(r,4)+' rollos'}</div><div class="ce-sub" id="ce-res2">${r===null?'':`${fmt(etq,0)} etiquetas ÷ ${fmt(e.valor,0)} · Almacén entrega ${fmt(rollosCompletos(etq,e.valor),0)} rollos completos`}</div></div></div>
      <p class="ce-sub">Rollos = etiquetas requeridas ÷ etiquetas por rollo. Las etiquetas requeridas salen de la producción × el factor de la receta (no siempre 1 por unidad).</p></section>
      <section class="ce-card"><h3>Versiones e historial</h3><div class="ce-tw"><table class="ce-t"><thead><tr><th>Versión</th><th class="n">Valor anterior</th><th class="n">Valor nuevo</th><th>Vigente desde</th><th>Registrado</th><th>Usuario</th><th>Motivo</th><th></th></tr></thead><tbody>${hist}</tbody></table></div>
      <p class="ce-sub">Cada cambio crea una versión nueva; las anteriores no se modifican. Cada producción usa la conversión vigente en su fecha.</p></section>`;
  }
  function modalHtml(L,h){
    const m=UI.modal;if(!m)return '';
    if(m.tipo==='anular'){
      const v=L.find(x=>x.id===m.id)||{};
      return `<div class="ce-mod" role="dialog" aria-modal="true" aria-label="Anular versión"><div><h3 style="margin:0">Anular versión programada</h3>
        <p>${esc(TIPOS[v.tipo]||'')} ${esc(PRES_TXT[v.ml]||'')}: <b>${fmt(v.valor,0)}</b> etiquetas por rollo desde ${esc(fechaTxt(v.vigenteDesde))}. Queda en el historial como anulada.</p>
        <div class="ce-form"><label style="grid-column:1/-1">Motivo (obligatorio)<textarea data-ce-m="motivo" maxlength="300">${esc(m.motivo||'')}</textarea></label></div>
        ${m.error?`<div class="ce-msg e" role="alert">${esc(m.error)}</div>`:''}
        <div class="ce-acc"><button type="button" class="ce-b" data-ce-cerrar="1">Volver</button><button type="button" class="ce-b p" data-ce-ok-anular="1" ${m.guardando?'disabled':''}>Anular versión</button></div></div></div>`;
    }
    const e=vigenteEntrada(L,UI.tipo,UI.ml,m.desde||h),nuevo=num(m.valor),pct=e&&nuevo>0?(nuevo-e.valor)/e.valor*100:null;
    const conf=m.paso==='confirmar';
    const resumen=conf?`<div class="ce-msg a"><b>Confirma el cambio</b><br>${esc(TIPOS[UI.tipo])} ${esc(PRES_TXT[UI.ml])}: ${fmt(e&&e.valor,0)} → <b>${fmt(nuevo,0)}</b> etiquetas por rollo (${pct>0?'+':''}${fmt(pct,1)} %) desde ${esc(fechaTxt(m.desde))}.<br>
        Ejemplo con 50 000 etiquetas: ${fmt(rollos(50000,e&&e.valor),2)} → ${fmt(rollos(50000,nuevo),2)} rollos. Las producciones con fecha anterior no cambian.<br>Motivo: ${esc(m.motivo)}</div>`:'';
    return `<div class="ce-mod" role="dialog" aria-modal="true" aria-label="Modificar conversión"><div><h3 style="margin:0">Modificar ${esc(TIPOS[UI.tipo])} · ${esc(PRES_TXT[UI.ml])}</h3>
      <p class="ce-sub">Ahora: <b>${fmt(e&&e.valor,0)} etiquetas por rollo</b>. Es la cantidad de etiquetas que trae UN rollo, no las que lleva cada botella.</p>
      <div class="ce-form"><label>Tipo de etiqueta<select data-ce-m="tipo" ${conf?'disabled':''}>${ORDEN_TIPOS.map(t=>`<option value="${t}" ${t===UI.tipo?'selected':''}>${esc(TIPOS[t])}</option>`).join('')}</select></label>
        <label>Presentación<select data-ce-m="ml" ${conf?'disabled':''}>${presentaciones(UI.tipo).map(x=>`<option value="${x}" ${x===UI.ml?'selected':''}>${esc(PRES_TXT[x])}</option>`).join('')}</select></label>
        <label>Etiquetas por rollo<input data-ce-m="valor" inputmode="numeric" value="${esc(m.valor)}" ${conf?'disabled':''}></label>
        <label>Vigente desde<input type="date" data-ce-m="desde" min="${esc(h)}" value="${esc(m.desde)}" ${conf?'disabled':''}></label>
        <label style="grid-column:1/-1">Motivo (obligatorio)<textarea data-ce-m="motivo" maxlength="300" placeholder="Ej.: el proveedor cambió el largo del rollo" ${conf?'disabled':''}>${esc(m.motivo)}</textarea></label></div>
      ${resumen}${m.error?`<div class="ce-msg e" role="alert">${esc(m.error)}</div>`:''}
      <div class="ce-acc">${conf?`<button type="button" class="ce-b" data-ce-atras="1">Corregir</button><button type="button" class="ce-b p" data-ce-guardar="1" ${m.guardando?'disabled':''}>Confirmar y guardar</button>`
        :`<button type="button" class="ce-b" data-ce-cerrar="1">Cancelar</button><button type="button" class="ce-b p" data-ce-revisar="1">Revisar cambio</button>`}</div></div></div>`;
  }
  /* Administración de conversiones (Receta por línea › Conversiones de etiquetas). */
  function html(){
    estilos();escuchar();if(!quitar)quitar=window.glacialEtiquetas.alCambiar(repintar);
    const L=lista(),h=hoy();
    if(!existe(UI.tipo,UI.ml)){UI.tipo='ROLL_FEED';UI.ml=380;}
    const estado=cache.error?`<div class="ce-msg e" role="alert">No se pudieron leer los cambios guardados (${esc(cache.error)}). Se muestra la tabla oficial.</div>`
      :!cache.listo&&hayDb()?'<div class="ce-msg i">Consultando las conversiones…</div>':'';
    return `<div class="ce">${estado}${UI.msg?`<div class="ce-msg ${UI.msg.t}" role="status">${esc(UI.msg.x)}</div>`:''}
      <section class="ce-card"><h3>CONVERSIONES DE ETIQUETAS</h3><p class="ce-sub">Cuántas etiquetas trae <b>cada rollo</b>, por tipo y presentación. No es el consumo por botella: ese es el factor de la receta. ${puedeEditar()?'':'Solo Administración puede modificarlas.'}</p></section>
      <div class="ce-grupos">${ORDEN_TIPOS.map(t=>grupoHtml(t,L,h)).join('')}</div>${detalleHtml(L,h)}${modalHtml(L,h)}</div>`;
  }
  /* Consumo en rollos (Producción y Almacén): por presentación, turno y línea, con lo real registrado. */
  function htmlConsumo(fecha){
    estilos();escuchar();if(!quitar)quitar=window.glacialEtiquetas.alCambiar(repintar);
    const hasta=esFecha(fecha)?fecha:hoy(),desde=sumarDias(hasta,-(UI.dias-1));
    if(UI.dias>1)cargarConciliaciones(desde);
    const A=analisis(desde,hasta);
    const est=x=>x==='NORMAL'?'<span class="ce-okt">Normal</span>':x==='EXCESO'?'<span class="ce-up">Consumo alto</span>':x==='DEFECTO'?'<span class="ce-dn">Consumo bajo</span>':x==='SIN_CONVERSION'?'Sin conversión':x==='SIN_FACTOR'?'Sin factor':'Sin registro de Almacén';
    const dif=x=>x.difRollos===null||x.difRollos===undefined?'—':`${x.difRollos>0?'+':''}${fmt(x.difRollos,2)} (${x.difPct>0?'+':''}${fmt(x.difPct*100,1)} %)`;
    const filas=A.filas.map(f=>`<tr><td>${esc(fechaTxt(f.fecha))} · ${f.bloque==='NOCHE'?'Noche':'Día'}</td><td>${esc(f.linea)}</td><td>${esc(f.cuadro)} · ${esc(f.marca)}<br><small class="ce-sub">${esc(f.presentacion)}</small></td>
      <td>${esc(f.tipoTexto)} · ${esc(f.presentacionEtiqueta)}</td><td class="n">${fmt(f.producido,0)}</td><td class="n">${fmt(f.factor,4)}${f.factorSospechoso?' <span class="ce-up" title="Parece etiquetas por rollo">⚠</span>':''}</td>
      <td class="n">${fmt(f.etiquetas,0)}</td><td class="n">${fmt(f.etqPorRollo,0)}</td><td class="n"><b>${fmt(f.rollos,2)}</b></td><td class="n">${fmt(f.realRollos,2)}</td><td class="n">${dif(f)}</td><td>${est(f.estado)}</td></tr>`).join('');
    const tot=(arr,cols)=>arr.map(g=>`<tr>${cols.map(c=>`<td>${esc(c(g))}</td>`).join('')}<td class="n">${fmt(g.producido,0)}</td><td class="n">${fmt(g.etiquetas,0)}</td><td class="n"><b>${fmt(g.rollos,2)}</b></td><td class="n">${fmt(g.realRollos,2)}</td><td class="n">${dif(g)}</td><td>${est(g.estado)}</td></tr>`).join('');
    const cab=c=>`<thead><tr>${c.map(x=>`<th>${x}</th>`).join('')}<th class="n">Producción</th><th class="n">Etiquetas req.</th><th class="n">Rollos teóricos</th><th class="n">Rollos reales</th><th class="n">Diferencia</th><th>Estado</th></tr></thead>`;
    const avisos=A.alertas.map(a=>`<div class="ce-msg ${a.nivel==='critico'?'e':a.nivel==='atencion'?'a':'i'}">${esc(a.texto)}</div>`).join('');
    const cmp=A.porTipo.map(g=>`<div class="ce-kpi"><span>${esc(g.tipoTexto)}</span><b>${fmt(g.rollos,2)} rollos</b><small class="ce-sub">${fmt(g.etiquetas,0)} etiquetas · real ${g.realRollos===null?'sin registro':fmt(g.realRollos,2)+' rollos'}${g.realPorMil!==null?` · ${fmt(g.realPorMil,1)} etq. reales por 1 000 und (estándar ${fmt(g.teoPorMil,1)})`:''}</small></div>`).join('');
    return `<div class="ce">${avisos}
      <section class="ce-card"><div class="ce-acc" style="justify-content:space-between;align-items:center"><h3>Etiquetas en rollos</h3>
        <label class="ce-sub">Período <select data-ce-dias>${[[1,'Solo el '+fechaTxt(hasta)],[7,'Últimos 7 días'],[30,'Últimos 30 días']].map(([n,t])=>`<option value="${n}" ${n===UI.dias?'selected':''}>${esc(t)}</option>`).join('')}</select></label></div>
        <p class="ce-sub">Teórico = producción × etiquetas por unidad de la receta ÷ etiquetas por rollo vigentes en la fecha de cada producción. Real = consumo registrado por Almacén (entregas, devoluciones y saldos conciliados); si no hay registro no se estima.</p>
        ${cmp?`<div class="ce-kpis">${cmp}</div>`:''}</section>
      <section class="ce-card"><h3>Por presentación y tipo</h3><div class="ce-tw"><table class="ce-t">${cab(['Línea','Etiqueta'])}<tbody>${tot(A.porPresentacion,[g=>g.linea,g=>TIPOS[g.tipo]+' · '+(PRES_TXT[g.ml]||g.ml)])||'<tr><td colspan="8">Sin producción con etiquetas ROLL FEED o ANTIGUA en el período.</td></tr>'}</tbody></table></div></section>
      <section class="ce-card"><h3>Por turno</h3><div class="ce-tw"><table class="ce-t">${cab(['Fecha','Turno'])}<tbody>${tot(A.porTurno,[g=>fechaTxt(g.fecha),g=>g.bloque==='NOCHE'?'Noche':'Día'])||'<tr><td colspan="8">—</td></tr>'}</tbody></table></div></section>
      <section class="ce-card"><h3>Por línea</h3><div class="ce-tw"><table class="ce-t">${cab(['Línea'])}<tbody>${tot(A.porLinea,[g=>g.linea])||'<tr><td colspan="7">—</td></tr>'}</tbody></table></div></section>
      <section class="ce-card"><h3>Detalle por orden de producción</h3><div class="ce-tw"><table class="ce-t"><thead><tr><th>Fecha</th><th>Línea</th><th>Orden</th><th>Etiqueta</th><th class="n">Producción</th><th class="n">Etq./und</th><th class="n">Etiquetas req.</th><th class="n">Etq./rollo</th><th class="n">Rollos</th><th class="n">Rollos reales</th><th class="n">Diferencia</th><th>Estado</th></tr></thead><tbody>${filas||'<tr><td colspan="12">—</td></tr>'}</tbody></table></div></section></div>`;
  }

  /* ---------- eventos ---------- */
  function abrirCambio(){UI.modal={tipo:'cambio',paso:'editar',valor:String(porRollo(lista(),UI.tipo,UI.ml,hoy())||''),desde:hoy(),motivo:'',error:''};repintar();}
  function validarModal(){
    const m=UI.modal;const r=planCambio(lista(),{tipo:UI.tipo,ml:UI.ml,valor:m.valor,vigenteDesde:m.desde,motivo:m.motivo,hoy:hoy()});
    return r.errores?r.errores.join(' · '):'';
  }
  async function guardarModal(){
    const m=UI.modal;if(!m||m.guardando)return;m.guardando=true;m.error='';repintar();
    try{
      if(m.tipo==='anular'){await anular({id:m.id,motivo:m.motivo});UI.msg={t:'k',x:'Versión anulada. Queda en el historial.'};}
      else{const n=await guardarCambio({tipo:UI.tipo,ml:UI.ml,valor:m.valor,vigenteDesde:m.desde,motivo:m.motivo});
        UI.msg={t:'k',x:`${TIPOS[n.tipo]} ${PRES_TXT[n.ml]}: ${fmt(n.valor,0)} etiquetas por rollo desde ${fechaTxt(n.vigenteDesde)} (versión ${n.version}).`};}
      UI.modal=null;
    }catch(e){m.guardando=false;m.error=String(e&&e.message||e);}
    repintar();
  }
  if(typeof document!=='undefined'){
    document.addEventListener('click',ev=>{
      const g=s=>ev.target.closest&&ev.target.closest('['+s+']');let b;
      if((b=g('data-ce-sel'))){const [t,ml]=b.getAttribute('data-ce-sel').split('|');UI.tipo=t;UI.ml=Number(ml);UI.msg=null;repintar();return;}
      if(g('data-ce-cambiar')){if(puedeEditar())abrirCambio();return;}
      if((b=g('data-ce-anular'))){if(puedeEditar()){UI.modal={tipo:'anular',id:b.getAttribute('data-ce-anular'),motivo:'',error:''};repintar();}return;}
      if(g('data-ce-cerrar')){if(UI.modal&&!UI.modal.guardando){UI.modal=null;repintar();}return;}
      if(g('data-ce-atras')){if(UI.modal){UI.modal.paso='editar';UI.modal.error='';repintar();}return;}
      if(g('data-ce-revisar')){const m=UI.modal;if(!m)return;m.error=validarModal();if(!m.error)m.paso='confirmar';repintar();return;}
      if(g('data-ce-guardar')||g('data-ce-ok-anular')){guardarModal();return;}
    });
    document.addEventListener('input',ev=>{
      const t=ev.target;if(!t||!t.getAttribute)return;
      const k=t.getAttribute('data-ce-m');if(k&&UI.modal){UI.modal[k]=t.value;return;}
      const c=t.getAttribute('data-ce-calc');
      if(c){UI[c]=t.value;const L=lista(),e=vigenteEntrada(L,UI.tipo,UI.ml,hoy()),etq=num(UI.calcProd)*num(UI.calcFactor),r=e&&Number.isFinite(etq)?rollos(etq,e.valor):null;
        const o=document.getElementById('ce-res'),o2=document.getElementById('ce-res2');
        if(o)o.textContent=r===null?'—':fmt(r,4)+' rollos';if(o2)o2.textContent=r===null?'':`${fmt(etq,0)} etiquetas ÷ ${fmt(e.valor,0)} · Almacén entrega ${fmt(rollosCompletos(etq,e.valor),0)} rollos completos`;}
    });
    document.addEventListener('change',ev=>{
      const t=ev.target;if(!t||!t.getAttribute)return;
      const k=t.getAttribute('data-ce-m');
      if(k==='tipo'&&UI.modal){UI.tipo=t.value;if(!existe(UI.tipo,UI.ml))UI.ml=presentaciones(UI.tipo)[0];UI.modal.valor=String(porRollo(lista(),UI.tipo,UI.ml,hoy())||'');repintar();return;}
      if(k==='ml'&&UI.modal){UI.ml=Number(t.value);UI.modal.valor=String(porRollo(lista(),UI.tipo,UI.ml,hoy())||'');repintar();return;}
      if(t.hasAttribute('data-ce-dias')){UI.dias=Number(t.value)||1;repintar();}
    });
  }
  window.glacialEtiquetasUI={html,htmlConsumo,estado:UI};
})();
