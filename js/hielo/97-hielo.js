/* =====================================================================================================================
   GLACIAL · REPORTE HIELO · docs/hielo/reporte-hielo.md
   Página propia (se abre desde la tarjeta «Reporte Hielo» de la pantalla de selección), con Inicio, Nuevo registro, Historial,
   Programación y Configuración. Un reporte por fecha operativa y turno (DÍA, INTERMEDIO o NOCHE, como Agua).
   La producción se cuenta en BOLSAS por marca y presentación; los kilos se calculan (bolsas × kg de la presentación).
   Inicio separa las bolsas por presentación (3 kg, 1.5 kg…) — pedido del dueño, 07/11/2026.
   Equipos, motivos de parada e ítems de merma NO se inventan: son listas editables en Configuración (los equipos empiezan vacíos).
   Colecciones (glacial_46): hieloReportes/{fecha_TURNO}, hieloProgramacion/{fecha_TURNO}, hieloParametros/config. Nada se borra.
   ===================================================================================================================== */
(function(){
  'use strict';
  const TURNOS=['DÍA','INTERMEDIO','NOCHE'];
  const DEFECTO={
    marcas:typeof MARCAS_HIELO!=='undefined'?MARCAS_HIELO.slice():['Glacial'],
    presentaciones:typeof PRESENTACIONES_HIELO!=='undefined'?PRESENTACIONES_HIELO.slice():['1.5 kg','3 kg','5 kg'],
    equipos:[],
    estaciones:['Tolva manual','Env. automática'],
    motivos:['Mantenimiento','Falla de equipo','Falta de insumo','Otros'],
    mermas:['Bolsas','Bobinas','Precintos','Bolsones'],     // CUBOS (27/11/2026); Premium y Vasos tienen su propia lista (PRODUCTOS.*.mermas)
    /* Kg REALES por bolsa (la bolsa «3 kg» pesa 3.25 kg y la «1.5 kg», 1.75 kg, según el reporte de la planta, 20/11/2026): con esto se calculan
       los kilos de todos los reportes. Configurable por presentación; sin dato se usa el número del nombre («3 kg» → 3). */
    pesos:{'3 kg':3.25,'1.5 kg':1.75},
    /* Capacidad de producción de un turno (kg): la eficiencia es kg del turno ÷ capacidad (33.68 % y 44.44 % en el reporte de la planta). */
    capacidadTurnoKg:34000,
    /* Vida útil (meses) para el vencimiento automático (27/11/2026). */
    vidaUtilMeses:12,
    /* Refrigerio (horas) que se descuenta de la jornada (27/11/2026): Noche 21:00–07:00 = 10 h − 1 = 9 h · Día 07:00–19:00 = 12 h − 1 = 11 h.
       La suma del «Tiempo (h)» de todas las filas con producción debe ser igual a esa jornada para finalizar. */
    refrigerioHoras:1,
    /* Bolsas por paleta, por presentación (3 kg → 300, 1.5 kg → 600): el N° de paletas del reporte es bolsas ÷ esto. */
    bolsasPorPaleta:{'3 kg':300,'1.5 kg':600}
  };
  /** Marcas que se hacen en una presentación (catálogo de la planta); sin catálogo o sin presentación, todas. */
  function marcasDe(cfg,pres){
    const pc=cfg&&cfg.producto&&PRODUCTOS[cfg.producto]&&PRODUCTOS[cfg.producto].catalogo;
    const cat=pc||(typeof PRODUCTOS_HIELO!=='undefined'?PRODUCTOS_HIELO:[]);
    const l=cat.filter(x=>x[1]===pres).map(x=>x[0]).filter(m=>cfg.marcas.includes(m));
    return l.length?l:cfg.marcas;
  }
  /* Productos de la planta de hielo (21/11/2026). CUBOS es el de siempre (sus datos y su configuración no cambian: ids «fecha_TURNO», campos de primer nivel de hieloParametros/config).
     PREMIUM y VASOS comparten las mismas colecciones: su reporte lleva «producto» y su id termina en «_PREMIUM» / «_VASOS»; su configuración va en config.productos.{PRODUCTO}.
     Datos de la planta (Excel del 16 y 20/11/2026): Premium = bolsas de 2 kg y de 1.8 kg; Vasos = 0.25 kg por vaso y 35 vasos por jaba. Todo es editable en Configuración. */
  const PRODUCTOS={
    CUBOS:{id:'CUBOS',nombre:'Hielo en cubos',corto:'Cubos',titulo:'HIELO EN CUBOS',unidad:'bolsas',una:'bolsa',presentaciones:['3 kg','1.5 kg'],mermas:['Bolsas','Bobinas','Precintos','Bolsones'],pesos:{'3 kg':3.25,'1.5 kg':1.75},capacidadTurnoKg:34000,bolsasPorPaleta:{'3 kg':300,'1.5 kg':600},unidadesPorJaba:0,catalogo:null,metrica:'kg'},
    PREMIUM:{id:'PREMIUM',nombre:'Hielo premium',corto:'Premium',titulo:'HIELO PREMIUM',unidad:'bolsas',una:'bolsa',presentaciones:['2 kg','1.8 kg'],mermas:['Bolsas','Bolsones'],pesos:{'2 kg':2,'1.8 kg':1.8},capacidadTurnoKg:0,bolsasPorPaleta:{},unidadesPorJaba:0,
      catalogo:[['Glacial','2 kg'],["Bell's",'1.8 kg'],['Cuisine & Co','2 kg']],metrica:'kg'},
    VASOS:{id:'VASOS',nombre:'Hielo en vasos',corto:'Vasos',titulo:'HIELO VASOS',unidad:'vasos',una:'vaso',presentaciones:['Vaso'],mermas:['Vasos','Tapas','Stickers'],pesos:{'Vaso':0.25},capacidadTurnoKg:0,bolsasPorPaleta:{},unidadesPorJaba:35,
      catalogo:[['Glacial','Vaso'],['OXXO','Vaso']],metrica:'unidades'}
  };
  const IDS_PRODUCTO=Object.keys(PRODUCTOS);
  /** Producto de un reporte o programación: el que trae, o CUBOS si no trae (los reportes de siempre). */
  const productoDe=r=>{const p=r&&r.producto;return PRODUCTOS[p]?p:'CUBOS';};
  const esProducto=p=>IDS_PRODUCTO.includes(p);
  const UNIDADES_MERMA=['UND','KG'];
  const num=v=>{const n=Number(String(v===undefined||v===null?'':v).replace(',','.'));return Number.isFinite(n)?n:0;};
  const texto=v=>v===undefined||v===null?'':String(v).trim();
  /* 16/12/2026: marcas sin bolsa propia preseleccionada: la «Bolsa usada» se elige siempre (obligatoria para finalizar) y se guarda aunque sea la de la marca. */
  const BOLSA_OBLIGATORIA=['SAN FERNANDO'];
  const normM=v=>texto(v).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
  const exigeBolsa=marca=>BOLSA_OBLIGATORIA.includes(normM(marca));
  /** Bolsa usada solo si es otra que la de la marca (para separar filas y avisar «envasado en bolsa …»). */
  const bolsaDistinta=p=>texto(p&&p.bolsa)&&normM(p.bolsa)!==normM(p&&p.marca)?texto(p.bolsa):'';
  const esFecha=f=>/^\d{4}-\d{2}-\d{2}$/.test(String(f||''));
  const esHora=h=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(h||''));

  /* ------------------------------------------------------------------ núcleo puro */
  /** Número del nombre: «1.5 kg» → 1.5 · «3 kg» → 3 · sin número → 0. Sirve para validar y ordenar, no para calcular kilos. */
  function kgNominal(presentacion){const m=String(presentacion||'').replace(',','.').match(/(\d+(?:\.\d+)?)/);return m?Number(m[1]):0;}
  /* Pesos reales vigentes (los de Configuración, o los de fábrica). Se actualizan con aplicarConfigPesos() cada vez que llega la configuración. */
  const pesosDeFabrica=()=>IDS_PRODUCTO.reduce((o,id)=>Object.assign(o,PRODUCTOS[id].pesos),{});
  let PESOS_ACTIVOS=Object.assign({},DEFECTO.pesos,pesosDeFabrica());
  let PESOS_NETOS={};                                                                               // kg netos de Configuración (Avance y cierre); vacío = el número del nombre
  function aplicarConfigPesos(cfg){
    const nuevo=Object.assign({},DEFECTO.pesos,pesosDeFabrica());
    const poner=p=>{if(p&&typeof p==='object')Object.keys(p).forEach(k=>{const v=num(p[k]);if(v>0)nuevo[k]=v;});};
    poner(cfg&&cfg.pesos);                                                                        // CUBOS: campo de primer nivel (como siempre)
    if(cfg&&cfg.productos&&typeof cfg.productos==='object')IDS_PRODUCTO.forEach(id=>poner(cfg.productos[id]&&cfg.productos[id].pesos));
    PESOS_ACTIVOS=nuevo;
    const neto={},ponerN=p=>{if(p&&typeof p==='object')Object.keys(p).forEach(k=>{const v=num(p[k]);if(v>0)neto[k]=v;});};
    ponerN(cfg&&cfg.pesosNeto);
    if(cfg&&cfg.productos&&typeof cfg.productos==='object')IDS_PRODUCTO.forEach(id=>ponerN(cfg.productos[id]&&cfg.productos[id].pesosNeto));
    PESOS_NETOS=neto;
  }
  /** Kg REALES de una bolsa de esa presentación (3 kg → 3.25, 1.5 kg → 1.75 por defecto); sin dato, el número del nombre. */
  /** Peso NETO (el de Configuración «Kg netos»; sin dato, el del nombre: 3 kg, 1.5 kg) que usan «Avance y cierre» y su mensaje/imagen. Los reportes (diario, Excel, planta) usan el peso real de la configuración (3.25 / 1.75). Sin kg en el nombre (Vaso) usa el peso configurado. */
  function kgNeto(presentacion){const c=PESOS_NETOS[texto(presentacion)];if(c>0)return c;const n=kgNominal(presentacion);return n>0?n:kgDe(presentacion);}
  function kgDe(presentacion){const v=PESOS_ACTIVOS[texto(presentacion)];return v>0?v:kgNominal(presentacion);}
  /** Id del reporte (o de la programación): «fecha_TURNO»; los productos nuevos agregan «_PREMIUM» / «_VASOS» (el de cubos no cambia). */
  const idReporte=(fecha,turno,producto)=>fecha+'_'+turno+(esProducto(producto)&&producto!=='CUBOS'?'_'+producto:'');
  /** Ordena las presentaciones por kg de mayor a menor (3 kg antes que 1.5 kg). */
  const ordenPres=lista=>[...new Set(lista)].sort((a,b)=>kgNominal(b)-kgNominal(a)||String(a).localeCompare(String(b)));
  /** Totales de uno o varios reportes: bolsas por presentación, bolsas, kg, paradas (min y eventos), merma por ítem+marca+presentación+unidad. */
  function totales(reportes){
    const porPres={},porMarca=new Map(),merma=new Map();
    let bolsas=0,kg=0,paradasMin=0,paradas=0;
    (reportes||[]).forEach(r=>{
      (r&&r.produccion||[]).forEach(p=>{
        const b=Math.max(0,Math.round(num(p.bolsas)));if(!b)return;
        porPres[p.presentacion]=(porPres[p.presentacion]||0)+b;bolsas+=b;kg+=b*kgDe(p.presentacion);
        const k=p.marca+'|'+p.presentacion;porMarca.set(k,(porMarca.get(k)||0)+b);
      });
      (r&&r.paradas||[]).forEach(p=>{const m=num(p.minutos);if(m>0){paradasMin+=m;paradas++;}});
      (r&&r.mermas||[]).forEach(m=>{const c=num(m.cantidad);if(c>0){const k=m.item+'|'+(m.unidad||'UND')+'|'+texto(m.marca)+'|'+texto(m.presentacion);merma.set(k,(merma.get(k)||0)+c);}});
    });
    return {porPres,bolsas,kg:Math.round(kg*100)/100,paradasMin,paradas,
      porMarca:[...porMarca.entries()].map(([k,b])=>{const [marca,presentacion]=k.split('|');return {marca,presentacion,bolsas:b};}),
      merma:[...merma.entries()].map(([k,c])=>{const [item,unidad,marca,presentacion]=k.split('|');return {item,unidad,marca:marca||'',presentacion:presentacion||'',cantidad:Math.round(c*1000)/1000};})};
  }
  /** Programado (bolsas) de una o varias programaciones, por marca+presentación y total. */
  function programado(programas){
    const m=new Map();let total=0;
    (programas||[]).forEach(p=>(p&&p.items||[]).forEach(i=>{const b=Math.max(0,Math.round(num(i.bolsas)));if(!b)return;const k=i.marca+'|'+i.presentacion;m.set(k,(m.get(k)||0)+b);total+=b;}));
    return {total,porMarca:m};
  }
  /** Filas «programado vs producido» por marca y presentación (incluye lo producido sin programar y lo programado sin producir). */
  function avance(reportes,programas){
    const t=totales(reportes),p=programado(programas);
    const claves=new Set([...p.porMarca.keys(),...t.porMarca.map(x=>x.marca+'|'+x.presentacion)]);
    const filas=[...claves].map(k=>{const [marca,presentacion]=k.split('|');const prod=(t.porMarca.find(x=>x.marca===marca&&x.presentacion===presentacion)||{}).bolsas||0;const prog=p.porMarca.get(k)||0;
      return {marca,presentacion,programado:prog,producido:prod,pct:prog>0?prod/prog:null};})
      .sort((a,b)=>kgDe(b.presentacion)-kgDe(a.presentacion)||a.marca.localeCompare(b.marca,'es'));
    return {filas,programado:p.total,producido:t.bolsas,cumplimiento:p.total>0?t.bolsas/p.total:null};
  }
  /* ---------- LOTE AUTOMÁTICO (27/11/2026 · 97l-hielo-lote.js) ----------
     El lote sale solo (turno + marca + máquina + semana + día juliano) en cada fila con producción. Molitalia, Certificado, Hoteles y las marcas sin
     código llevan el lote a mano (obligatorio para finalizar si se produjo). */
  const LH=()=>{if(typeof glacialLoteHielo!=='undefined')return glacialLoteHielo;try{return typeof require==='function'?require('./97l-hielo-lote.js'):null;}catch(_){return null;}};
  function loteDeFila(r,p){const L=LH();return L?L.loteHielo({producto:productoDe(r),marca:p.marca,presentacion:p.presentacion,estacion:p.estacion,turno:r.turno,fecha:r.fecha,bolsas:p.bolsas}):{lote:'',manual:true,motivo:''};}
  /** Vencimiento de la fila: fecha + vida útil (Noche desde el día siguiente); Molitalia, Hoteles y Certificado a mano. */
  function venceDeFila(r,p,meses){const L=LH();if(!L)return {vence:'',manual:true};let m=meses;if(!m){try{m=config(productoDe(r)).vidaUtilMeses;}catch(_){m=12;}}return L.vencimientoHielo({marca:p.marca,fecha:r.fecha,turno:r.turno,meses:m||12});}
  /** Pone el lote automático en las filas que no son «a mano» (no toca un reporte finalizado). */
  function aplicarLotes(r){
    if(!r||r.estado==='FINALIZADO'||!Array.isArray(r.produccion))return r;
    r.produccion.forEach(p=>{const L=loteDeFila(r,p);if(!L.manual)p.lote=L.lote;const V=venceDeFila(r,p);if(!V.manual&&p.marca&&V.vence)p.vence=V.vence;});
    return r;
  }
  /** Jornada del turno en horas (27/11/2026): de la hora de inicio a la de fin (cruza la medianoche) menos el refrigerio. null si faltan las horas. */
  function jornadaHoras(r,refrigerio){
    if(!r||!esHora(r.horaInicio)||!esHora(r.horaFin))return null;
    const m=h=>{const [a,b]=String(h).split(':').map(Number);return a*60+b;};
    let min=(m(r.horaFin)-m(r.horaInicio)+1440)%1440;if(min===0)min=1440;
    const ref=refrigerio===undefined||refrigerio===null||refrigerio===''?DEFECTO.refrigerioHoras:num(refrigerio);
    return Math.max(0,Math.round((min/60-(ref>0?ref:0))*100)/100);
  }
  /** Suma del «Tiempo (h)» de las filas con producción (todas juntas, sin importar la estación). */
  const horasRegistradas=r=>Math.round((r&&r.produccion||[]).filter(p=>num(p.bolsas)>0).reduce((a,p)=>a+(num(p.horas)>0?num(p.horas):0),0)*100)/100;
  /** Control de horas para la pantalla: { jornada, registradas, ok, texto }. */
  function controlHoras(r,cfg){
    const ref=cfg&&cfg.refrigerioHoras!==undefined?cfg.refrigerioHoras:DEFECTO.refrigerioHoras;
    const j=jornadaHoras(r,ref),t=horasRegistradas(r),f=x=>String(Math.round(x*100)/100).replace('.',',');
    if(j===null)return {jornada:null,registradas:t,ok:false,clase:'i',texto:'Tiempo registrado: '+f(t)+' h · indica la hora de inicio y de fin para comparar con la jornada.'};
    const ok=Math.abs(t-j)<0.01;
    return {jornada:j,registradas:t,ok,clase:ok?'k':'e',texto:(ok?'✓ ':'⚠ ')+'Tiempo registrado: '+f(t)+' h de '+f(j)+' h de jornada ('+r.horaInicio+'–'+r.horaFin+' menos '+f(num(ref)>0?num(ref):0)+' h de refrigerio)'+(ok?'':t<j?' · faltan '+f(j-t)+' h':' · sobran '+f(t-j)+' h')};
  }
  /** Personas escritas en «Personal del turno» (27/11/2026). Si la lista está numerada («1. Nombre»), solo cuentan las líneas numeradas: los títulos
   *  de grupo («Máquinas», «Tolva manual») no son personas. Sin números, cuenta cada línea. Los nombres repetidos cuentan una vez. */
  function personasEscritas(r){
    const ls=(Array.isArray(r&&r.personal)?r.personal:String(r&&r.personal||'').split('\n')).map(texto).filter(Boolean);
    const num_=/^\d{1,3}\s*[.)\-:]\s*\S/,numeradas=ls.filter(x=>num_.test(x));
    const usar=numeradas.length?numeradas.map(x=>x.replace(/^\d{1,3}\s*[.)\-:]\s*/,'')):ls;
    return new Set(usar.map(x=>x.toLowerCase().replace(/\s+/g,' '))).size;
  }
  /** Control del personal para la pantalla: { personas, escritas, ok, clase, texto }. */
  function controlPersonal(r){
    const n=texto(r&&r.personas)===''?null:num(r.personas),w=personasEscritas(r);
    if(!(n>0))return {personas:n,escritas:w,ok:false,clase:'i',texto:'Personal escrito: '+w+' · indica el N.º de personas.'};
    const ok=w===n;
    return {personas:n,escritas:w,ok,clase:ok?'k':'e',texto:(ok?'✓ ':'⚠ ')+'Personal escrito: '+w+' de '+n+(ok?'':w<n?' · faltan '+(n-w):' · sobran '+(w-n))};
  }
  /** Errores que impiden FINALIZAR (guardar el borrador siempre se puede). */
  function validarFinalizar(r,config){
    const e=[];const cfg=Object.assign({},DEFECTO,config||{});
    if(!r||!esFecha(r.fecha))e.push('Falta la fecha.');
    if(!r||!TURNOS.includes(r.turno))e.push('Elige el turno.');
    if(r&&r.horaInicio&&!esHora(r.horaInicio))e.push('Hora de inicio no válida (HH:MM).');
    if(r&&r.horaFin&&!esHora(r.horaFin))e.push('Hora de fin no válida (HH:MM).');
    const prod=(r&&r.produccion||[]).filter(p=>num(p.bolsas)>0);
    if(!prod.length)e.push('Registra al menos una producción con bolsas.');
    (r&&r.produccion||[]).forEach((p,i)=>{
      if(num(p.bolsas)<0||!Number.isInteger(num(p.bolsas)))e.push(`Producción ${i+1}: las bolsas deben ser un número entero.`);
      if(num(p.bolsas)>0&&(!p.marca||!p.presentacion))e.push(`Producción ${i+1}: elige marca y presentación.`);
      if(num(p.bolsas)>0&&!(kgDe(p.presentacion)>0))e.push(`Producción ${i+1}: la presentación «${p.presentacion}» no tiene kg.`);
      if(num(p.bolsas)>0&&p.marca){const L=loteDeFila(r,p);
        if(L.manual&&!texto(p.lote))e.push(`Producción ${i+1}: escribe el lote de ${p.marca} (obligatorio).`);
        else if(!L.manual&&!texto(p.lote)&&!L.lote)e.push(`Producción ${i+1}: no se pudo armar el lote: ${L.motivo.toLowerCase()}.`);
        if(exigeBolsa(p.marca)&&!texto(p.bolsa))e.push(`Producción ${i+1}: elige la bolsa usada para ${texto(p.marca)} (obligatorio).`);}
    });
    (r&&r.paradas||[]).forEach((p,i)=>{
      if(!(num(p.minutos)>0))e.push(`Parada ${i+1}: indica los minutos.`);
      if(!p.motivo)e.push(`Parada ${i+1}: elige el motivo.`);
      if(cfg.equipos.length&&!p.equipo)e.push(`Parada ${i+1}: elige el equipo.`);
      if(p.inicio&&!esHora(p.inicio))e.push(`Parada ${i+1}: hora no válida (HH:MM).`);
      if(p.motivo==='Otros'&&texto(p.nota).length<5)e.push(`Parada ${i+1}: con «Otros» describe la parada (mínimo 5 caracteres).`);
    });
    (r&&r.mermas||[]).forEach((m,i)=>{if(!(num(m.cantidad)>0))e.push(`Merma ${i+1}: indica la cantidad.`);if(!m.item)e.push(`Merma ${i+1}: elige el ítem.`);
      if(cfg.marcas&&cfg.marcas.length&&!texto(m.marca))e.push(`Merma ${i+1}: elige la marca.`);
      if(cfg.presentaciones&&cfg.presentaciones.length>1&&!texto(m.presentacion))e.push(`Merma ${i+1}: elige la presentación (una bolsa de 1.5 kg no es una de 3 kg).`);});   // 04/12/2026   // 23/11/2026: la merma dice de qué marca es
    (r&&r.produccion||[]).forEach((p,i)=>{
      if(texto(p.horas)!==''&&(!(num(p.horas)>=0)||num(p.horas)>24))e.push(`Producción ${i+1}: el tiempo (h) debe estar entre 0 y 24.`);
      if(texto(p.vence)!==''&&!esFecha(p.vence))e.push(`Producción ${i+1}: la fecha de vencimiento no es válida.`);
    });
    if(r&&texto(r.personas)!==''&&(!Number.isInteger(num(r.personas))||num(r.personas)<0||num(r.personas)>200))e.push('El número de personas debe ser un entero entre 0 y 200.');
    /* Obligatorios para FINALIZAR (24/11/2026). Mientras el turno sigue se puede guardar a medias. */
    if(r){
      if(!texto(r.horaInicio))e.push('Indica la hora de inicio.');
      if(!texto(r.horaFin))e.push('Indica la hora de fin.');
      if(texto(r.personas)===''||!(num(r.personas)>0))e.push('Indica el N.º de personas.');
      const pers=(Array.isArray(r.personal)?r.personal:String(r.personal||'').split('\n')).map(texto).filter(Boolean);
      if(!pers.length)e.push('Escribe el personal del turno.');
      /* 27/11/2026: el personal escrito debe ser igual al N.º de personas (si son 10, se escriben los 10). */
      else if(num(r.personas)>0){const w=personasEscritas(r);if(w!==num(r.personas))e.push(`Personal del turno: escribiste ${w} ${w===1?'persona':'personas'} y el N.º de personas es ${num(r.personas)}: deben ser iguales (si la lista va numerada, solo cuentan las líneas «1. Nombre»).`);}
      (r.produccion||[]).forEach((p,i)=>{
        if(!(num(p.bolsas)>0))return;
        if(cfg.estaciones&&cfg.estaciones.length&&!texto(p.estacion))e.push(`Producción ${i+1}: elige la estación.`);
        if(texto(p.horas)===''||!(num(p.horas)>0))e.push(`Producción ${i+1}: indica el tiempo (h).`);
        if(!texto(p.vence))e.push(`Producción ${i+1}: indica la fecha de vencimiento.`);
      });
      /* 27/11/2026: el tiempo (h) de todas las filas con producción suma la jornada sin refrigerio (Noche 9 h, Día 11 h). */
      const j=jornadaHoras(r,cfg.refrigerioHoras);
      if(j!==null&&prod.length){const t=horasRegistradas(r);
        if(Math.abs(t-j)>=0.01)e.push(`El tiempo (h) de la producción suma ${String(t).replace('.',',')} h y la jornada es ${String(j).replace('.',',')} h (${r.horaInicio}–${r.horaFin} menos ${String(num(cfg.refrigerioHoras)>0?num(cfg.refrigerioHoras):0).replace('.',',')} h de refrigerio): deben ser iguales.`);}
    }
    return e;
  }
  /** Documento a guardar (limpio): versión +1, historial y autor. accion: GUARDAR | FINALIZAR | REABRIR. */
  function planGuardar({previo,r,accion,usuario,uid,en,motivo}){
    const ahora=Number(en)||Date.now();
    const limpiar=lista=>(lista||[]).map(x=>Object.assign({},x));
    const estado=accion==='FINALIZAR'?'FINALIZADO':accion==='REABRIR'?'EN_REGISTRO':(previo&&previo.estado)||'EN_REGISTRO';
    const prod=productoDe(r);
    const doc=Object.assign({id:idReporte(r.fecha,r.turno,prod),fecha:r.fecha,turno:r.turno},prod==='CUBOS'?{}:{producto:prod},{estado,
      supervisor:texto(r.supervisor||usuario).slice(0,80),horaInicio:texto(r.horaInicio),horaFin:texto(r.horaFin),
      produccion:limpiar(r.produccion).map(p=>Object.assign({marca:texto(p.marca),presentacion:texto(p.presentacion),estacion:texto(p.estacion).slice(0,40),lote:texto(p.lote).slice(0,40),bolsas:Math.max(0,Math.round(num(p.bolsas)))},
        texto(p.horas)!==''&&num(p.horas)>=0?{horas:Math.round(Math.min(24,num(p.horas))*100)/100}:{},esFecha(p.vence)?{vence:p.vence}:{},
        // 24/11/2026: bolsa usada (solo si es otra que la de la marca, p. ej. Tottus CD envasado en bolsa Glacial; 16/12/2026: San Fernando la guarda siempre) y nota corta de la fila
        texto(p.bolsa)&&(texto(p.bolsa).toLowerCase()!==texto(p.marca).toLowerCase()||exigeBolsa(p.marca))?{bolsa:texto(p.bolsa).slice(0,40)}:{},texto(p.nota)?{nota:texto(p.nota).slice(0,120)}:{})),
      paradas:limpiar(r.paradas).map(p=>({inicio:texto(p.inicio),equipo:texto(p.equipo),motivo:texto(p.motivo),minutos:Math.max(0,Math.round(num(p.minutos))),nota:texto(p.nota).slice(0,200)})),
      mermas:limpiar(r.mermas).map(m=>({item:texto(m.item),marca:texto(m.marca),presentacion:texto(m.presentacion),cantidad:Math.max(0,num(m.cantidad)),unidad:UNIDADES_MERMA.includes(m.unidad)?m.unidad:'UND'})),
      observaciones:texto(r.observaciones).slice(0,500),caidas:!!r.caidas,
      personas:texto(r.personas)!==''&&Number.isInteger(num(r.personas))&&num(r.personas)>=0?Math.min(200,num(r.personas)):null,
      personal:(Array.isArray(r.personal)?r.personal:String(r.personal||'').split('\n')).map(x=>texto(x).slice(0,60)).filter(Boolean).slice(0,40),   // 24/11/2026: 40 líneas (antes 20): la lista lleva también los grupos («Maquinas», «Tolva manual»)
      rev:(Number(previo&&previo.rev)||0)+1,
      historial:(previo&&Array.isArray(previo.historial)?previo.historial:[]).concat(accion==='GUARDAR'&&previo?[]:[{accion,por:texto(usuario),uid:texto(uid),en:ahora,motivo:texto(motivo).slice(0,200)}]).slice(-100),
      creadoPor:previo?previo.creadoPor:texto(usuario),creadoEn:previo?previo.creadoEn:ahora,actualizadoPor:texto(usuario),actualizadoUid:texto(uid),actualizadoEn:ahora});
    if(doc.personas===null)delete doc.personas;if(!doc.personal.length)delete doc.personal;      // los reportes sin esos datos quedan igual que siempre
    return doc;
  }
  /** Listas de Configuración: limpias, sin repetidos; las presentaciones deben tener kg. */
  /** Refrigerio de la configuración (0 a 4 h, en cuartos de hora); vacío = 1 h. null si no es válido. */
  function refrigerioDe(c){const v=c.refrigerioHoras===undefined||c.refrigerioHoras===''?DEFECTO.refrigerioHoras:num(c.refrigerioHoras);return v>=0&&v<=4?Math.round(v*4)/4:null;}
  function validarConfig(c,prod){
    if(esProducto(prod)&&prod!=='CUBOS')return validarConfigProducto(c,prod);
    const e=[];const lista=v=>[...new Set((v||[]).map(texto).filter(Boolean))];
    const out={marcas:lista(c.marcas),presentaciones:ordenPres(lista(c.presentaciones)),equipos:lista(c.equipos),estaciones:lista(c.estaciones),motivos:lista(c.motivos),mermasCubos:lista(c.mermas)};
    // Kg reales por bolsa y bolsas por paleta: uno por presentación; vacío = valor de fábrica (o el número del nombre).
    const mapa=(origen,defecto,nombre,permitirDecimal)=>{
      const o={};
      out.presentaciones.forEach(pr=>{
        const crudo=origen&&origen[pr]!==undefined&&origen[pr]!==''?origen[pr]:defecto[pr];
        if(crudo===undefined)return;
        const v=num(crudo);
        if(!(v>0)||v>100000||(!permitirDecimal&&!Number.isInteger(v)))e.push(`${nombre} de «${pr}» debe ser un número ${permitirDecimal?'mayor que 0':'entero mayor que 0'}.`);
        else o[pr]=Math.round(v*1000)/1000;
      });
      return o;
    };
    out.pesos=mapa(c.pesos,DEFECTO.pesos,'Los kg reales por bolsa',true);
    out.pesosNeto=mapa(c.pesosNeto,{},'Los kg netos por bolsa',true);
    out.bolsasPorPaleta=mapa(c.bolsasPorPaleta,DEFECTO.bolsasPorPaleta,'Las bolsas por paleta',false);
    const cap=c.capacidadTurnoKg===undefined||c.capacidadTurnoKg===''?DEFECTO.capacidadTurnoKg:num(c.capacidadTurnoKg);
    if(!(cap>0)||cap>10000000)e.push('La capacidad por turno debe ser un número de kg mayor que 0.');
    out.capacidadTurnoKg=cap;
    const vu=c.vidaUtilMeses===undefined||c.vidaUtilMeses===''?DEFECTO.vidaUtilMeses:num(c.vidaUtilMeses);
    if(!Number.isInteger(vu)||vu<1||vu>120)e.push('La vida útil debe ser un número entero de meses entre 1 y 120.');else out.vidaUtilMeses=vu;
    const rf=refrigerioDe(c);if(rf===null)e.push('El refrigerio debe ser de 0 a 4 horas.');else out.refrigerioHoras=rf;
    if(!out.marcas.length)e.push('Agrega al menos una marca.');
    if(!out.mermasCubos.length)out.mermasCubos=PRODUCTOS.CUBOS.mermas.slice();                 // vacío = ítems de merma de fábrica
    if(!out.presentaciones.length)e.push('Agrega al menos una presentación.');
    out.presentaciones.forEach(p=>{if(!kgNominal(p))e.push(`La presentación «${p}» debe tener los kg (por ejemplo «3 kg»).`);});
    if(!out.motivos.length)e.push('Agrega al menos un motivo de parada.');
    return {errores:e,config:out};
  }
  /** Configuración de un producto nuevo (Premium, Vasos): listas compartidas (estaciones, equipos, motivos, mermas) + la parte del producto (marcas, presentaciones, pesos, capacidad, vasos por jaba). */
  function validarConfigProducto(c,prod){
    const P=PRODUCTOS[prod],e=[];const lista=v=>[...new Set((v||[]).map(texto).filter(Boolean))];
    const compartidas={estaciones:lista(c.estaciones),equipos:lista(c.equipos),motivos:lista(c.motivos)};
    const rf=refrigerioDe(c);if(rf===null)e.push('El refrigerio debe ser de 0 a 4 horas.');else compartidas.refrigerioHoras=rf;
    if(!compartidas.motivos.length)e.push('Agrega al menos un motivo de parada.');
    const producto={marcas:lista(c.marcas),presentaciones:ordenPres(lista(c.presentaciones)),mermas:lista(c.mermas)};
    if(!producto.mermas.length)producto.mermas=P.mermas.slice();                                  // vacío = ítems de merma de fábrica del producto
    if(!producto.marcas.length)e.push('Agrega al menos una marca.');
    if(!producto.presentaciones.length)e.push('Agrega al menos una presentación.');
    const pesos={};
    producto.presentaciones.forEach(pr=>{
      const crudo=c.pesos&&c.pesos[pr]!==undefined&&c.pesos[pr]!==''?c.pesos[pr]:P.pesos[pr];
      if(crudo===undefined){if(!kgNominal(pr))e.push(`La presentación «${pr}» necesita sus kg reales (o los kg en el nombre, por ejemplo «2 kg»).`);return;}
      const v=num(crudo);
      if(!(v>0)||v>100000)e.push(`Los kg reales por ${P.una} de «${pr}» deben ser un número mayor que 0.`);else pesos[pr]=Math.round(v*1000)/1000;
    });
    producto.pesos=pesos;
    const netos={};
    producto.presentaciones.forEach(pr=>{const crudo=c.pesosNeto&&c.pesosNeto[pr];if(crudo===undefined||crudo==='')return;const v=num(crudo);if(!(v>0)||v>100000)e.push(`Los kg netos por ${P.una} de «${pr}» deben ser un número mayor que 0.`);else netos[pr]=Math.round(v*1000)/1000;});
    producto.pesosNeto=netos;
    const cap=c.capacidadTurnoKg===undefined||c.capacidadTurnoKg===''?P.capacidadTurnoKg:num(c.capacidadTurnoKg);
    if(!(cap>=0)||cap>10000000)e.push('La capacidad por turno debe ser un número de kg (0 si no se usa).');
    producto.capacidadTurnoKg=cap>=0?cap:0;
    const vu=c.vidaUtilMeses===undefined||c.vidaUtilMeses===''?DEFECTO.vidaUtilMeses:num(c.vidaUtilMeses);
    if(!Number.isInteger(vu)||vu<1||vu>120)e.push('La vida útil debe ser un número entero de meses entre 1 y 120.');else producto.vidaUtilMeses=vu;
    if(P.unidadesPorJaba){
      const j=c.unidadesPorJaba===undefined||c.unidadesPorJaba===''?P.unidadesPorJaba:num(c.unidadesPorJaba);
      if(!(j>0)||!Number.isInteger(j)||j>100000)e.push('Los vasos por jaba deben ser un número entero mayor que 0.');else producto.unidadesPorJaba=j;
    }
    return {errores:e,config:compartidas,producto};
  }
  /** Filas para el Excel del Historial: una por producción (marca y presentación) de cada reporte. */
  function filasExcel(reportes){
    const filas=[];
    (reportes||[]).slice().sort((a,b)=>a.fecha<b.fecha?-1:a.fecha>b.fecha?1:TURNOS.indexOf(a.turno)-TURNOS.indexOf(b.turno)).forEach(r=>{
      const t=totales([r]);
      const prods=(r.produccion||[]).filter(p=>num(p.bolsas)>0);
      (prods.length?prods:[{marca:'',presentacion:'',lote:'',bolsas:0}]).forEach(p=>filas.push([r.fecha,r.turno,r.supervisor||'',p.marca,p.presentacion,p.lote||'',Math.round(num(p.bolsas)),Math.round(num(p.bolsas)*kgDe(p.presentacion)*100)/100,t.paradasMin,r.estado==='FINALIZADO'?'Finalizado':'En registro',p.bolsa||'',p.nota||'']));
    });
    return filas;
  }
    /* ---------- Avance y cierre del turno (texto para WhatsApp e imagen) ---------- */
  const f0=(n,d)=>Number(n||0).toLocaleString('es-PE',{maximumFractionDigits:d===undefined?0:d});
  const fechaDmy=f=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(f||'');return m?m[3]+'/'+m[2]+'/'+m[1]:String(f||'');};
  /** Datos del avance o cierre de un conjunto de reportes (un turno, varios o todo el día). tipo = CIERRE si todos están finalizados; si no, AVANCE. */
  /* Vasos aparte (24/11/2026): el avance de Hielo en cubos lleva los vasos en su propio bloque (m.vasos), nunca dentro de las bolsas ni de los kilos.
     Toma los reportes y programas de VASOS que lleguen (en o.reportes/o.programas o en o.vasos) y las filas «Vaso» cargadas por error en un reporte de cubos.
     Así el bot de WhatsApp, que pasa todos los reportes del turno, también los separa. */
  const esVaso=p=>/vaso/i.test(texto(p&&p.presentacion));
  function modeloAvanceCierre(o){
    o=o||{};
    const prodSel=PRODUCTOS[o.producto]?o.producto:'CUBOS';
    const todos=(o.reportes||[]).filter(Boolean),todosP=(o.programas||[]).filter(Boolean);
    let rs=todos.filter(r=>productoDe(r)===prodSel),ps=todosP.filter(p=>productoDe(p)===prodSel);
    let vasos=null;
    if(prodSel==='CUBOS'){
      const unico=l=>{const v=new Set();return l.filter(x=>{const k=x.id||JSON.stringify(x);if(v.has(k))return false;v.add(k);return true;});};
      const vr=unico(todos.filter(r=>productoDe(r)==='VASOS').concat(((o.vasos&&o.vasos.reportes)||[]).filter(r=>r&&productoDe(r)==='VASOS')));
      const vp=unico(todosP.filter(p=>productoDe(p)==='VASOS').concat(((o.vasos&&o.vasos.programas)||[]).filter(p=>p&&productoDe(p)==='VASOS')));
      // Filas «Vaso» dentro de un reporte de cubos: pasan al bloque de vasos (sin observaciones, paradas ni merma, que son del reporte de cubos).
      const sueltas=rs.filter(r=>(r.produccion||[]).some(esVaso)).map(r=>({id:r.id+'#vasos',fecha:r.fecha,turno:r.turno,estado:r.estado,producto:'VASOS',horaInicio:r.horaInicio,horaFin:r.horaFin,produccion:(r.produccion||[]).filter(esVaso)}));
      rs=rs.map(r=>(r.produccion||[]).some(esVaso)?Object.assign({},r,{produccion:(r.produccion||[]).filter(p=>!esVaso(p))}):r);
      ps=ps.map(p=>(p.items||[]).some(esVaso)?Object.assign({},p,{items:p.items.filter(i=>!esVaso(i))}):p);
      const progSueltos=todosP.filter(p=>productoDe(p)==='CUBOS'&&(p.items||[]).some(esVaso)).map(p=>({producto:'VASOS',items:p.items.filter(esVaso)}));
      const mv=vr.length||sueltas.length?modeloAvanceCierre(Object.assign({},o,{producto:'VASOS',reportes:vr.concat(sueltas),programas:vp.concat(progSueltos),vasos:null})):null;
      if(mv&&mv.bolsas>0)vasos=mv;
    }
    const t=totales(rs),prog=programado(ps);
    const todosRs=rs.concat(vasos?((o.reportes||[]).concat((o.vasos&&o.vasos.reportes)||[])).filter(r=>r&&productoDe(r)==='VASOS'):[]);
    const tipo=todosRs.length&&todosRs.every(r=>r.estado==='FINALIZADO')?'CIERRE':'AVANCE';
    const marcas=[...new Set(t.porMarca.map(x=>x.marca))].sort((a,b)=>a.localeCompare(b,'es')).map(m=>{
      const filas=t.porMarca.filter(x=>x.marca===m).sort((a,b)=>kgNeto(b.presentacion)-kgNeto(a.presentacion));
      const bolsas=filas.reduce((s,x)=>s+x.bolsas,0),kg=Math.round(filas.reduce((s,x)=>s+x.bolsas*kgNeto(x.presentacion),0)*100)/100;
      return {marca:m,filas,bolsas,kg};
    });
    const PRd=PRODUCTOS[o.producto]||PRODUCTOS.CUBOS;
    const pres=ordenPres([...new Set(PRd.presentaciones.concat(Object.keys(t.porPres)))].filter(p=>PRd.presentaciones.includes(p)||t.porPres[p]>0));
    const paradas=rs.flatMap(r=>(r.paradas||[]).map(p=>Object.assign({turno:r.turno},p))).filter(p=>num(p.minutos)>0).sort((a,b)=>String(a.inicio||'').localeCompare(String(b.inicio||'')));
    const est=new Map();
    // 24/11/2026: la fila se separa también por la bolsa usada (Tottus CD en bolsa Glacial) y junta sus notas.
    rs.forEach(r=>(r.produccion||[]).forEach(p=>{const b=Math.max(0,Math.round(num(p.bolsas)));if(!b)return;const e=texto(p.estacion),k=texto(p.marca)+'|'+texto(p.presentacion)+'|'+bolsaDistinta(p);
      if(!est.has(e))est.set(e,new Map());const a=est.get(e).get(k)||{bolsas:0,notas:[]};a.bolsas+=b;if(texto(p.nota)&&!a.notas.includes(texto(p.nota)))a.notas.push(texto(p.nota));est.get(e).set(k,a);}));
    const estaciones=[...est.entries()].map(([estacion,mp])=>({estacion,filas:[...mp.entries()].map(([k,a])=>{const [marca,presentacion,bolsa]=k.split('|');return {marca,presentacion,bolsa:bolsa||'',notas:a.notas,bolsas:a.bolsas};})
      .sort((a,b)=>a.marca.localeCompare(b.marca,'es')||kgNeto(b.presentacion)-kgNeto(a.presentacion))})).sort((a,b)=>(a.estacion===''?1:0)-(b.estacion===''?1:0));
    const horas=rs.map(r=>r.horaInicio).filter(Boolean).sort(),fines=rs.map(r=>r.horaFin).filter(Boolean).sort();
    // Detalle de envasado: filas envasadas en otra bolsa (las notas van debajo de su fila).
    const envasado=estaciones.flatMap(e=>e.filas.filter(f=>f.bolsa).map(f=>({estacion:e.estacion,marca:f.marca,presentacion:f.presentacion,bolsa:f.bolsa,bolsas:f.bolsas})));
    return {tipo,vasos,envasado,fecha:o.fecha,turnoTxt:o.turnoTxt||'',turnoCod:o.turnoCod||'',caidas:rs.some(r=>r.caidas),estaciones,hora:o.hora||'',generadoPor:o.generadoPor||'',reportes:rs.length,
      producto:PRd.id,unidad:PRd.unidad,jabas:PRd.unidadesPorJaba?Math.round(t.bolsas/PRd.unidadesPorJaba*100)/100:null,
      titulo:(tipo==='CIERRE'?'CIERRE':'AVANCE')+' DE PRODUCCIÓN HIELO'+(PRd.id==='CUBOS'?'':' '+PRd.corto.toUpperCase()),
      presentaciones:pres.map(p=>({presentacion:p,bolsas:t.porPres[p]||0,kg:Math.round((t.porPres[p]||0)*kgNeto(p)*100)/100,kgBruto:Math.round((t.porPres[p]||0)*kgDe(p)*100)/100})),marcas,
      bolsas:t.bolsas,kg:Math.round(Object.keys(t.porPres).reduce((q,k)=>q+(t.porPres[k]||0)*kgNeto(k),0)*100)/100,
      kgBruto:Math.round(Object.keys(t.porPres).reduce((q,k)=>q+(t.porPres[k]||0)*kgDe(k),0)*100)/100,   // 07/12/2026: bruto (kg reales 3.25 / 1.75) junto al neto para conciliar con los reportes
      pesosTxt:pres.filter(p=>(t.porPres[p]||0)>0).map(p=>({p,n:kgNeto(p),b:kgDe(p)})),programado:prog.total,cumplimiento:prog.total>0?t.bolsas/prog.total:null,paradas,paradasMin:t.paradasMin,merma:t.merma,
      observaciones:rs.filter(r=>texto(r.observaciones)).map(r=>({turno:r.turno,texto:texto(r.observaciones)})),
      supervisores:[...new Set(rs.map(r=>texto(r.supervisor)).filter(Boolean))],inicio:horas[0]||'',fin:fines.length?fines[fines.length-1]:'',
      ultimoRegistro:horaUltimoRegistro(rs)};
  }
  /** Hora (Lima, HH:MM) del último guardado entre los reportes: la mayor «actualizadoEn» (o «creadoEn»). '' si ninguno trae marca de tiempo. */
  function horaUltimoRegistro(rs){
    const ms=(rs||[]).reduce((q,r)=>Math.max(q,num(r&&r.actualizadoEn)||num(r&&r.creadoEn)),0);
    if(!(ms>0))return '';
    try{return new Date(ms).toLocaleTimeString('es-PE',{timeZone:'America/Lima',hour:'2-digit',minute:'2-digit',hour12:false});}catch(_){return '';}
  }
  /** Observaciones, paradas y merma del avance; las de los vasos van marcadas «Vasos:». */
  function observacionesAv(m,n0,n3){
    const de=(x,pre)=>x.observaciones.map(o=>pre+o.texto).concat(x.paradas.map(p=>pre+[p.equipo,p.motivo].filter(Boolean).join(' – ')+' ('+n0(p.minutos)+' min'+(p.nota?', '+p.nota:'')+')'),
      x.merma.map(z=>pre+'Merma '+z.item+((z.marca||z.presentacion)?' ('+[z.marca,z.presentacion].filter(Boolean).join(' ')+')':'')+': '+n3(z.cantidad)+' '+z.unidad),
      (x.envasado||[]).map(z=>pre+z.marca+(z.presentacion&&x.producto!=='VASOS'?' '+z.presentacion:'')+': '+n0(z.bolsas)+' '+(x.unidad||'bolsas')+' envasadas en '+(x.producto==='VASOS'?'vaso ':'bolsa ')+z.bolsa+(z.estacion?' ('+z.estacion+')':'')));
    return de(m,'').concat(m.vasos?de(m.vasos,'Vasos: '):[]);
  }
  /** 07/12/2026 · ¿mostrar el bruto junto al neto? Solo si difieren (cubos: 3.25 / 1.75 vs 3 / 1.5). Vasos no. */
  function conBruto(m){return !!m&&m.producto!=='VASOS'&&m.kgBruto>0&&Math.abs(m.kgBruto-m.kg)>=0.05;}
  /** «3.25 / 1.75» (bruto) o «3 / 1.5» (neto) de las presentaciones producidas. */
  function pesosBrutoTxt(m,f){return (m.pesosTxt||[]).map(x=>f(x.b)).join(' / ');}
  function pesosNetoTxt(m,f){return (m.pesosTxt||[]).map(x=>f(x.n)).join(' / ');}
  /** Texto para WhatsApp en el formato que usa la planta: «Avance de produccion HIELO TD», fecha DD_MM_AA, bloques por estación, totales por presentación. */
  function textoAvanceCierre(m){
    const pl=(n,d)=>String(Math.round(Number(n||0)*Math.pow(10,d===undefined?0:d))/Math.pow(10,d===undefined?0:d)).replace('.',',');
    const pk=p=>String(p||'').replace(/\s+/g,'');
    const fecha=(/^(\d{4})-(\d{2})-(\d{2})$/.exec(m.fecha||'')||[]);
    const UN=m.unidad||'bolsas',sinPres=m.producto==='VASOS';
    const out=[(m.tipo==='CIERRE'?'Cierre':'Avance')+' de produccion HIELO'+(m.producto&&m.producto!=='CUBOS'?' '+String(m.producto).charAt(0)+String(m.producto).slice(1).toLowerCase():'')+(m.turnoCod?' '+m.turnoCod:''),fecha[1]?fecha[3]+'_'+fecha[2]+'_'+fecha[1].slice(2):String(m.fecha||'')];
    if(m.hora)out.push('Hora: '+m.hora);
    if(m.ultimoRegistro)out.push('Último registro: '+m.ultimoRegistro);
    if(m.vasos)out.push('','*HIELO EN CUBOS*');
    if(!m.reportes){if(m.vasos)out.push('Todavía no hay reporte de hielo en cubos en este turno.');else out.push('','Todavía no hay reporte de hielo en este turno.');}
    else{
      m.estaciones.forEach(e=>{
        out.push('');
        if(e.estacion)out.push(e.estacion.toUpperCase());
        e.filas.forEach(f=>{out.push(f.marca+(sinPres?'':' '+pk(f.presentacion))+(f.bolsa?' (bolsa '+f.bolsa+')':'')+': '+pl(f.bolsas));(f.notas||[]).forEach(n=>out.push('  ↳ '+n));});
      });
      m.presentaciones.filter(p=>p.bolsas>0).forEach(p=>{if(sinPres)out.push('','Producción de '+UN+': '+pl(p.bolsas),'Peso aproximado: '+pl(p.kg,1)+'kg');else out.push('','Producción de '+UN+' '+pk(p.presentacion)+': '+pl(p.bolsas),'Producción de '+pk(p.presentacion)+': '+pl(p.kg,1)+'kg'+(conBruto(m)?' neto · '+pl(p.kgBruto,1)+'kg bruto':''));});
      if(m.jabas)out.push('','Jabas: '+pl(m.jabas,2));
      if(sinPres&&m.bolsas>0)out.push('','TOTAL VASOS: '+pl(m.bolsas));
      else if(m.kg>0&&conBruto(m))out.push('','TOTAL KILOS NETO: '+pl(m.kg,1)+'kg','TOTAL KILOS BRUTO: '+pl(m.kgBruto,1)+'kg','(bruto '+pesosBrutoTxt(m,x=>pl(x,2))+' kg por bolsa · diferencia '+pl(m.kgBruto-m.kg,1)+'kg)');
      else if(m.kg>0)out.push('','TOTAL KILOS: '+pl(m.kg,1)+'kg');          // suma de todas las presentaciones (3 kg + 1.5 kg…)
      if(m.programado>0)out.push('','Programado: '+pl(m.programado)+' '+UN+' · Cumplimiento: '+pl(m.cumplimiento*100)+' %');
    }
    if(m.vasos){       // Vasos aparte (24/11/2026)
      const v=m.vasos;out.push('','*VASOS DE HIELO*');
      v.estaciones.forEach(e=>{out.push('');if(e.estacion)out.push(e.estacion.toUpperCase());e.filas.forEach(f=>{out.push(f.marca+(f.bolsa?' (vaso '+f.bolsa+')':'')+': '+pl(f.bolsas));(f.notas||[]).forEach(n=>out.push('  ↳ '+n));});});
      out.push('','Producción de vasos: '+pl(v.bolsas),'Peso aproximado: '+pl(v.kg,1)+'kg');
      if(v.jabas)out.push('Jabas: '+pl(v.jabas,2));
      out.push('','TOTAL VASOS: '+pl(v.bolsas));
      if(v.programado>0)out.push('','Programado: '+pl(v.programado)+' vasos · Cumplimiento: '+pl(v.cumplimiento*100)+' %');
    }
    if(m.reportes||m.vasos){
      if(m.caidas||(m.vasos&&m.vasos.caidas))out.push('','🚨SE VIENE TRABAJANDO POR CAÍDAS');
      const obs=observacionesAv(m,x=>pl(x),x=>pl(x,3));
      if(obs.length){out.push('','Observaciones');obs.forEach(x=>out.push(x));}
    }
    return out.join('\n');
  }
  const N={respaldoAplicable:(b,r,u)=>respaldoAplicable(b,r,u),TURNOS,DEFECTO,PRODUCTOS,exigeBolsa,bolsaDistinta,productoDe,esProducto,marcasDe,modeloAvanceCierre,textoAvanceCierre,kgDe,kgNeto,kgNominal,aplicarConfigPesos,idReporte,ordenPres,totales,programado,avance,validarFinalizar,planGuardar,validarConfig,filasExcel,aplicarLotes,loteDeFila,venceDeFila,jornadaHoras,horasRegistradas,controlHoras,personasEscritas,controlPersonal};
  if(typeof module!=='undefined'&&module.exports)module.exports=N;
  if(typeof window==='undefined')return;
  window.glacialHieloNucleo=N;

  /* ------------------------------------------------------------------ permisos (los mismos criterios que el servidor, glacial_46) */
  const usr=()=>(typeof state!=='undefined'&&state.user)||null;
  const tiene=(u,k)=>!!u&&(u.permisos==='todos'||(Array.isArray(u.permisos)&&u.permisos.includes(k)));
  const enVista=()=>!!(window.glacialVista&&window.glacialVista.activo&&window.glacialVista.activo());
  const rol=()=>String((usr()&&usr().rol)||'');
  const esAdmin=()=>rol()==='Administrador';
  /* Permisos de Hielo (21/11/2026): siete permisos finos que el Administrador da o quita en Gestión de usuarios (js/nucleo/02b-permisos-hielo.js).
     El Administrador tiene todos. Los demás: el permiso dado, o el que trae su rol de siempre (nadie pierde acceso por este cambio), salvo que se les haya quitado.
     El servidor (glacial_66) aplica las mismas reglas a lo que se escribe; ver y descargar se aplican en pantalla. */
  const HP=()=>window.glacialPermisosHielo||null;
  const pp=k=>!!usr()&&!!HP()&&HP().permitido(usr(),k);
  const puedeVer=()=>pp('hieloVer');
  const puedeRegistrar=()=>!enVista()&&pp('hielo');
  const puedeCerrar=()=>puedeRegistrar()&&pp('hieloCerrar');
  const puedeReabrir=()=>puedeRegistrar()&&(esAdmin()||pp('hieloReabrir'));
  const puedeProgramar=()=>!enVista()&&pp('programarHielo');
  const puedeConfigurar=()=>!enVista()&&pp('configurarHielo');
  /* 09/12/2026 (glacial_77): borrar un reporte es solo del Administrador; el servidor lo vuelve a comprobar y exige la copia en hieloEliminados. */
  const puedeBorrar=()=>!enVista()&&esAdmin();
  const puedeExportar=()=>puedeVer()&&pp('hieloExportar');
  const sinExportar=()=>{if(puedeExportar())return false;S.msg={tipo:'error',texto:'No tienes permiso para descargar ni compartir reportes de Hielo.'};pintar();return true;};

  /* ------------------------------------------------------------------ datos */
  const C={reportes:'hieloReportes',programacion:'hieloProgramacion',parametros:'hieloParametros',eliminados:'hieloEliminados'};
  const DIAS=62;
  const cache={reportes:[],programacion:[],config:null,listo:{reportes:false,programacion:false,config:false},error:''};
  let cierres=[];
  const F=()=>window.GlacialFecha;
  const hoy=()=>F()?F().fechaOperativa():(()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');})();
  const turnoAhora=()=>F()?F().turnoActual():'DÍA';
  const sumarDias=(f,n)=>F()?F().sumarDias(f,n):f;
  const ahora=()=>typeof window.tareoAhoraServidor==='function'?window.tareoAhoraServidor():Date.now();
  const yo=()=>{const u=(typeof firebase!=='undefined'&&firebase.auth&&firebase.auth().currentUser)||null;return {uid:(u&&u.uid)||'',nombre:(usr()&&(usr().nombre||usr().username))||''};};
  /** Configuración vigente de un producto (por defecto, el que se está viendo). CUBOS: la de siempre. Premium y Vasos: lo de fábrica con lo guardado en config.productos.{PRODUCTO}. */
  const config=prod=>{
    prod=esProducto(prod)?prod:(typeof S!=='undefined'&&esProducto(S.producto)?S.producto:'CUBOS');
    const raw=cache.config||{},base=Object.assign({},DEFECTO,raw);
    /* Mermas por producto (27/11/2026): Cubos en «mermasCubos» (la lista vieja «mermas» era común a los tres y ya no se usa); Premium y Vasos en productos.{PRODUCTO}.mermas. */
    if(prod==='CUBOS')return Object.assign(base,{producto:'CUBOS',unidadesPorJaba:0,pesosNeto:Object.assign({},raw.pesosNeto||{}),mermas:Array.isArray(raw.mermasCubos)&&raw.mermasCubos.length?raw.mermasCubos.slice():PRODUCTOS.CUBOS.mermas.slice()});
    const P=PRODUCTOS[prod],ov=(raw.productos&&raw.productos[prod])||{};
    const marcasF=[...new Set(P.catalogo.map(x=>x[0]))];
    return Object.assign(base,{producto:prod,marcas:ov.marcas&&ov.marcas.length?ov.marcas:marcasF,presentaciones:ov.presentaciones&&ov.presentaciones.length?ov.presentaciones:P.presentaciones.slice(),
      pesos:Object.assign({},P.pesos,ov.pesos||{}),pesosNeto:Object.assign({},ov.pesosNeto||{}),capacidadTurnoKg:ov.capacidadTurnoKg!==undefined?ov.capacidadTurnoKg:P.capacidadTurnoKg,bolsasPorPaleta:Object.assign({},P.bolsasPorPaleta,ov.bolsasPorPaleta||{}),
      mermas:Array.isArray(ov.mermas)&&ov.mermas.length?ov.mermas.slice():P.mermas.slice(),unidadesPorJaba:ov.unidadesPorJaba!==undefined?ov.unidadesPorJaba:P.unidadesPorJaba,vidaUtilMeses:ov.vidaUtilMeses!==undefined?ov.vidaUtilMeses:DEFECTO.vidaUtilMeses});
  };
  function escuchar(){
    if(cierres.length||typeof db==='undefined')return;
    const desde=sumarDias(hoy(),-DIAS);cache.error='';
    const fallo=e=>{cache.error=String((e&&e.message)||e);repintar();};
    try{
      cierres.push(db.collection(C.reportes).where('fecha','>=',desde).onSnapshot(s=>{cache.reportes=masNuevos(cache.reportes,s.docs.map(d=>d.data()).filter(x=>x&&x.id));cache.listo.reportes=true;repintar();},fallo));
      cierres.push(db.collection(C.programacion).where('fecha','>=',desde).onSnapshot(s=>{cache.programacion=s.docs.map(d=>d.data()).filter(x=>x&&x.id);cache.listo.programacion=true;repintar();},fallo));
      cierres.push(db.collection(C.parametros).doc('config').onSnapshot(s=>{cache.config=s.exists?s.data():null;aplicarConfigPesos(cache.config);cache.listo.config=true;repintar();},fallo));
    }catch(e){fallo(e);}
  }
  function detener(){cierres.splice(0).forEach(c=>{try{c();}catch(_){/* ya cerrada */}});cache.listo={reportes:false,programacion:false,config:false};}
  async function guardarReporte(r,accion,motivo){
    if(!puedeRegistrar())throw new Error('No tienes permiso para registrar producción de hielo.');
    if(accion==='REABRIR'&&!puedeReabrir())throw new Error('No tienes permiso para reabrir un reporte finalizado.');
    if(accion==='FINALIZAR'&&!puedeCerrar())throw new Error('No tienes permiso para finalizar reportes de hielo.');
    if(accion==='FINALIZAR'){const e=validarFinalizar(r,config());if(e.length)throw new Error(e.join(' · '));}
    const u=yo(),id=idReporte(r.fecha,r.turno,productoDe(r)),ref=db.collection(C.reportes).doc(id);      // el id lleva el producto (_PREMIUM, _VASOS): el servidor exige que el documento se llame igual que su id
    let doc=null;
    await db.runTransaction(async tx=>{
      const s=await tx.get(ref);const previo=s.exists?s.data():null;
      // Versión distinta: si la guardó ESTE mismo usuario (un guardado anterior que se completó aunque la respuesta se cortó, o dos guardados
      // seguidos con la base lenta), no es un conflicto: se guarda encima con lo que hay en pantalla. Solo otra persona provoca el conflicto.
      const propio=previo&&String(previo.actualizadoUid||'')===String(u.uid||'')&&!!u.uid;
      if(previo&&Number(previo.rev)!==Number(r.rev||0)&&!propio)throw Object.assign(new Error('Otra persona guardó este reporte mientras lo editabas. Se cargó su versión: revisa y vuelve a guardar.'),{codigo:'CONFLICTO'});
      if(!previo&&Number(r.rev||0)>0)throw Object.assign(new Error('El reporte ya no existe.'),{codigo:'CONFLICTO'});
      if(previo&&previo.estado==='FINALIZADO'&&accion!=='REABRIR'&&!esAdmin())throw new Error('El reporte está finalizado: solo se puede reabrir (quien tenga ese permiso) o lo cambia el Administrador.');
      doc=planGuardar({previo,r,accion,usuario:u.nombre,uid:u.uid,en:ahora(),motivo});
      tx.set(ref,doc);
    });
    ponerEnCache(doc);
    return doc;
  }
  /** Borra un reporte (solo Administrador). En la MISMA transacción guarda una copia completa en hieloEliminados con el motivo, quién y cuándo
      (hora del servidor): si una de las dos cosas falla, no pasa ninguna. La copia se llama <id del reporte>__<milisegundos> para que un mismo
      turno borrado dos veces no choque con su copia anterior. */
  async function borrarReporte(id,motivo){
    if(!puedeBorrar())throw new Error('Solo el Administrador puede borrar reportes de hielo.');
    const m=texto(motivo);if(m.length<5)throw new Error('Escribe el motivo del borrado (mínimo 5 caracteres).');
    const u=yo();if(!u.uid)throw new Error('No se reconoce tu sesión: vuelve a entrar.');
    const ref=db.collection(C.reportes).doc(String(id||'')),idCopia=String(id||'')+'__'+Date.now();
    await db.runTransaction(async tx=>{
      const s=await tx.get(ref);if(!s.exists)throw new Error('El reporte ya no existe (otra persona lo borró).');
      tx.set(db.collection(C.eliminados).doc(idCopia),{id:idCopia,reporte:s.data(),motivo:m,eliminadoUid:u.uid,eliminadoPor:u.nombre,eliminadoEn:firebase.firestore.FieldValue.serverTimestamp()});
      tx.delete(ref);
    });
    cache.reportes=cache.reportes.filter(x=>!(x&&x.id===id));
    return idCopia;
  }
  /** Lista del aviso en tiempo real, pero sin volver atrás: si la copia tiene una versión más nueva del mismo reporte (recién guardada aquí), se queda esa. */
  function masNuevos(actual,llegan){
    const porId=new Map((actual||[]).filter(x=>x&&x.id).map(x=>[x.id,x]));
    return (llegan||[]).map(x=>{const a=porId.get(x.id);return a&&Number(a.rev||0)>Number(x.rev||0)?a:x;});
  }
  /* 24/11/2026: la copia de la página (cache.reportes) solo cambiaba con el aviso en tiempo real; si tardaba o se perdía, «Avance y
     cierre» seguía con lo de antes y decía AVANCE aunque el reporte ya estuviera FINALIZADO. Lo confirmado por el servidor entra al momento. */
  function ponerEnCache(doc){
    if(!doc||!doc.id)return;
    const i=cache.reportes.findIndex(x=>x&&x.id===doc.id);
    if(i>=0){if(Number(cache.reportes[i].rev||0)<=Number(doc.rev||0))cache.reportes[i]=doc;}else cache.reportes.push(doc);
  }
  /** Vuelve a leer los reportes del servidor (al entrar a «Avance y cierre»): lo que otro equipo cambió también se ve. */
  async function releerReportes(){
    if(typeof db==='undefined')return false;
    try{const s=await db.collection(C.reportes).where('fecha','>=',sumarDias(hoy(),-DIAS)).get();
      const docs=s.docs.map(d=>d.data()).filter(x=>x&&x.id);
      docs.forEach(ponerEnCache);return true;}catch(_){return false;}
  }
  async function guardarProgramacion(fecha,turno,items,revEsperada,producto,origen){
    if(!puedeProgramar())throw new Error('No tienes permiso para programar la producción de hielo.');
    const u=yo(),prod=esProducto(producto)?producto:'CUBOS',id=idReporte(fecha,turno,prod),ref=db.collection(C.programacion).doc(id);
    const limpios=(items||[]).map(i=>({marca:texto(i.marca),presentacion:texto(i.presentacion),bolsas:Math.max(0,Math.round(num(i.bolsas)))})).filter(i=>i.marca&&i.presentacion&&i.bolsas>0);
    await db.runTransaction(async tx=>{
      const s=await tx.get(ref);const previo=s.exists?s.data():null;
      if(Number(previo&&previo.rev||0)!==Number(revEsperada||0))throw new Error('Otra persona cambió esta programación. Se actualizó la pantalla: vuelve a guardar.');
      tx.set(ref,Object.assign({id,fecha,turno},prod==='CUBOS'?{}:{producto:prod},{items:limpios,rev:(Number(previo&&previo.rev)||0)+1,
        historial:(previo&&previo.historial||[]).concat([Object.assign({por:u.nombre,en:ahora(),bolsas:limpios.reduce((s,i)=>s+i.bolsas,0)},origen&&origen.tipo?{origen:origen.tipo,enviadoPor:texto(origen.enviadoPor)}:{})]).slice(-50),
        actualizadoPor:u.nombre,actualizadoUid:u.uid,actualizadoEn:ahora()}));
    });
  }
  async function guardarConfig(c,prod){
    if(!puedeConfigurar())throw new Error('No tienes permiso para cambiar la configuración de hielo.');
    const v=validarConfig(c,prod);if(v.errores.length)throw new Error(v.errores.join(' · '));
    const u=yo(),ref=db.collection(C.parametros).doc('config');
    await db.runTransaction(async tx=>{
      const s=await tx.get(ref);const previo=s.exists?s.data():null;
      if(Number(previo&&previo.rev||0)!==Number(cache.config&&cache.config.rev||0))throw new Error('Otra persona cambió la configuración. Vuelve a abrirla.');
      // Cubos: campos de primer nivel (como siempre; se conserva lo de los otros productos). Premium y Vasos: solo su parte en «productos» y las listas compartidas.
      const base=v.producto?Object.assign({},previo||{},v.config,{productos:Object.assign({},previo&&previo.productos||{},{[prod]:v.producto})}):Object.assign({},v.config,previo&&previo.productos?{productos:previo.productos}:{});
      tx.set(ref,Object.assign({id:'config'},base,{rev:(Number(previo&&previo.rev)||0)+1,
        historial:(previo&&previo.historial||[]).concat([{por:u.nombre,en:ahora()}]).slice(-50),actualizadoPor:u.nombre,actualizadoUid:u.uid,actualizadoEn:ahora()}));
    });
  }
  window.glacialHieloDatos={C,cache,alCambiar:f=>oyentes.push(f),escuchar,detener,guardarReporte,borrarReporte,guardarProgramacion,guardarConfig,config,puedeVer,puedeRegistrar,puedeCerrar,puedeReabrir,puedeProgramar,puedeConfigurar,puedeExportar,puedeBorrar,esAdmin};

  /* ------------------------------------------------------------------ pantalla */
  const esc=s=>String(s===undefined||s===null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=(n,d)=>{const x=Number(n);if(!Number.isFinite(x))return '—';const t=String(Number(Math.abs(x).toFixed(d===undefined?0:d))).split('.');return (x<0?'−':'')+t[0].replace(/\B(?=(\d{3})+(?!\d))/g,' ')+(t[1]?','+t[1]:'');};
  const fechaTxt=f=>esFecha(f)?f.split('-').reverse().join('/'):'—';
  const S={vista:'inicio',aFecha:'',aTurno:'',fecha:'',turno:'TODOS',ed:null,msg:null,guardado:'',hDesde:'',hHasta:'',hTurno:'',hMarca:'',pFecha:'',pTurno:'',pItems:null,pRev:0,menu:false,producto:'CUBOS'};
  const cap=t=>String(t||'').charAt(0).toUpperCase()+String(t||'').slice(1);
  const PR=()=>PRODUCTOS[S.producto]||PRODUCTOS.CUBOS;       // producto que se está viendo
  /** «Bolsas de 3 kg» · para un producto con una sola presentación (Vasos): solo «Vasos». */
  const etqUnidad=p=>PR().presentaciones.length===1?cap(PR().unidad):cap(PR().unidad)+' de '+p;
  /** Texto de unidades de un conjunto de totales: «2 500 bolsas de 3 kg · 300 bolsas de 1.5 kg» (Vasos: «190 vasos»). */
  const txtUnidades=t=>{const u=PR().unidad;return PR().presentaciones.length===1?fmt(t.bolsas)+' '+u:(ordenPres(Object.keys(t.porPres)).map(p=>`${fmt(t.porPres[p])} ${u} de ${esc(p)}`).join(' · ')||'0 '+u);};
  let temporizador=null;
  function raiz(){
    let r=document.getElementById('hielo-screen');
    if(!r){r=document.createElement('div');r.id='hielo-screen';r.style.display='none';document.body.appendChild(r);}
    return r;
  }
  const visible=()=>{const r=document.getElementById('hielo-screen');return !!(r&&r.style.display!=='none');};
  /* Cambios en vivo (otro usuario o el propio guardado automático): no se redibuja mientras se escribe en un campo. */
  const oyentes=[];
  function repintar(){
    oyentes.slice().forEach(f=>{try{f();}catch(_){/* un oyente no rompe a los demás */}});          // p. ej. la tarjeta de Hielo del Inicio (98-hielo-inicio.js)
    if(!visible())return;
    const a=document.activeElement;
    if((S.vista==='registro'||S.vista==='programacion'||S.vista==='config')&&a&&raiz().contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return;
    pintar();
  }
  function estilos(){return `<style>
#hielo-screen{position:fixed;inset:0;z-index:40;background:#eaf3f9;background-image:radial-gradient(1200px 500px at 85% -10%,#d6ecf8 0,rgba(214,236,248,0) 70%);overflow:auto;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#14263a;font-size:14px;line-height:1.4}
.hl-app{display:grid;grid-template-columns:240px minmax(0,1fr);min-height:100%}
.hl-side{background:linear-gradient(180deg,#0a2745 0,#0c3358 100%);color:#d6e6f7;padding:18px 12px;display:flex;flex-direction:column;gap:2px}
.hl-marca{display:flex;align-items:center;gap:10px;margin:0 6px 18px}.hl-marca b{display:grid;place-items:center;width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#38bdf8,#0ea5e9);color:#fff;font-size:20px;box-shadow:0 4px 12px rgba(14,165,233,.35)}
.hl-marca h2{font-size:15px;margin:0;color:#fff;letter-spacing:.04em}.hl-marca small{display:block;margin:1px 0 0;color:#8fc4ec;font-size:12px}
.hl-side button{display:flex;align-items:center;gap:11px;width:100%;text-align:left;border:0;background:none;color:#cfe2f5;padding:10px 12px;border-radius:10px;font:inherit;font-weight:600;cursor:pointer;min-height:44px;transition:background .15s}
.hl-side button svg{width:19px;height:19px;flex:none;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;opacity:.85}
.hl-side button:hover{background:rgba(255,255,255,.08)}
.hl-side button.act{background:rgba(56,189,248,.18);color:#fff;box-shadow:inset 3px 0 0 #38bdf8}.hl-side button.act svg{opacity:1;stroke:#7dd3fc}
.hl-sep{border-top:1px solid rgba(255,255,255,.12);margin:12px 6px}
.hl-menu-et{display:block;margin:10px 12px 4px;font-size:10.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#7fb4dc}
.hl-main{padding:22px 26px 64px;min-width:0;max-width:1240px}
.hl-cab{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 16px}
.hl-main h1{font-size:25px;letter-spacing:-.01em;margin:0 0 3px;color:#0b2a4a}.hl-sub{color:#587087;margin:0 0 16px}
.hl-card{background:#fff;border:1px solid #d9e7f1;border-radius:16px;padding:16px 18px;margin-bottom:14px;overflow-x:auto;min-width:0;box-shadow:0 1px 2px rgba(15,50,90,.04),0 6px 18px rgba(15,50,90,.05)}
.hl-card h3{font-size:12px;margin:0 0 12px;text-transform:uppercase;letter-spacing:.07em;color:#3c5a75;display:flex;align-items:center;gap:8px}
.hl-card h3::before{content:"";width:4px;height:14px;border-radius:3px;background:#38bdf8}
.hl-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(158px,1fr));gap:12px;margin-bottom:14px}
.hl-kpi{background:#fff;border:1px solid #d9e7f1;border-radius:16px;padding:14px 16px;box-shadow:0 1px 2px rgba(15,50,90,.04),0 6px 18px rgba(15,50,90,.05);position:relative;overflow:hidden}
.hl-kpi span{display:block;color:#587087;font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em}
.hl-kpi b{display:block;font-size:30px;line-height:1.15;margin:6px 0 4px;color:#0b2a4a;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.hl-kpi i{display:block;font-style:normal;font-size:12px;color:#587087}
.hl-conteo-ini{border-left:5px solid #e0a34a}.hl-conteo-ini.hl-conteo-ok{border-left-color:#2e9e5b}.hl-conteo-ini.hl-conteo-bad{border-left-color:#d0473a}.hl-conteo-ini h3{margin:0 0 2px;text-transform:uppercase;letter-spacing:.04em}
.hl-conteo-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0 0 10px}.hl-conteo-g>div{background:#f6f9fc;border:1px solid #e1eaf2;border-radius:10px;padding:6px 10px;min-width:0}
.hl-conteo-g span{display:block;font-size:10.5px;font-weight:700;color:#587087;text-transform:uppercase;letter-spacing:.05em}.hl-conteo-g b{font-size:18px;color:#0b2a4a;font-variant-numeric:tabular-nums}
@media(max-width:640px){.hl-conteo-g{grid-template-columns:repeat(2,minmax(0,1fr))}}
.hl-conteo-cif{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:4px;font-size:13px}
.hl-kpi.hl-pres{background:linear-gradient(160deg,#fff 55%,#eaf6fd 100%)}.hl-kpi.hl-pres::before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:linear-gradient(180deg,#38bdf8,#0ea5e9)}
.hl-2{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:14px}.hl-2>.hl-card{margin-bottom:14px}
.hl-main table{width:100%;border-collapse:collapse}
.hl-main th,.hl-main td{text-align:left;padding:10px 10px;border-bottom:1px solid #eaf1f7;vertical-align:middle}
.hl-main th{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#587087;background:#f4f9fd;font-weight:700}
.hl-main th:first-child{border-radius:8px 0 0 8px}.hl-main th:last-child{border-radius:0 8px 8px 0}
.hl-main tbody tr:last-child td{border-bottom:0}.hl-main td.n,.hl-main th.n{text-align:right;font-variant-numeric:tabular-nums}
.hl-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:12px}
.hl-main label{display:flex;flex-direction:column;gap:5px;font-size:11.5px;font-weight:700;color:#587087;text-transform:uppercase;letter-spacing:.05em}
.hl-main input,.hl-main select,.hl-main textarea{font:inherit;font-size:15px;font-weight:500;text-transform:none;letter-spacing:0;padding:9px 12px;border:1px solid #cddfec;border-radius:10px;min-height:44px;width:100%;box-sizing:border-box;background:#fff;color:#14263a;transition:border-color .15s,box-shadow .15s}
.hl-main input:focus,.hl-main select:focus,.hl-main textarea:focus{outline:0;border-color:#0ea5e9;box-shadow:0 0 0 3px rgba(14,165,233,.18)}
.hl-main input[readonly]{background:#f1f6fa;font-weight:800;color:#0b2a4a}
.hl-main label small{text-transform:none;letter-spacing:0;font-weight:500;font-size:12px;color:#6b8197}
.hl-main label.hl-chk{flex-direction:row;align-items:center;gap:10px;margin:0 0 10px;padding:10px 12px;border:1px solid #f2c9c9;background:#fff6f6;border-radius:10px;font-size:13.5px;font-weight:700;color:#8a2a2a;text-transform:none;letter-spacing:0;cursor:pointer;min-height:44px}
.hl-main label.hl-chk input{width:22px;height:22px;min-height:0;padding:0;flex:none;accent-color:#dc2626}
.hl-btn{border:0;border-radius:10px;padding:10px 16px;min-height:44px;font:inherit;font-weight:700;cursor:pointer;background:linear-gradient(180deg,#0e86b8,#0877A6);color:#fff;box-shadow:0 2px 6px rgba(8,119,166,.28);transition:transform .1s,box-shadow .15s}
.hl-btn:hover{box-shadow:0 4px 12px rgba(8,119,166,.35)}.hl-btn:active{transform:translateY(1px)}
.hl-btn.o{background:#fff;color:#0877A6;border:1px solid #9fd0e6;box-shadow:none}.hl-btn.o:hover{background:#f1f9fd}.hl-btn.x{min-width:44px;padding:8px}
.hl-btn:disabled{opacity:.5;cursor:not-allowed;box-shadow:none}
.hl-pg-barra{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between}.hl-pg-dia{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.hl-pg-fecha{display:flex;flex-direction:column;gap:2px;margin:0}.hl-pg-fecha span{font-size:11px;font-weight:800;color:#587087;text-transform:uppercase;letter-spacing:.04em}
.hl-pg-turnos{display:flex;gap:4px;padding:4px;background:#eef4f9;border-radius:12px;flex-wrap:wrap}.hl-pg-turnos button{border:0;background:none;padding:9px 18px;min-height:40px;border-radius:9px;font:inherit;font-weight:700;color:#3c5a75;cursor:pointer}
.hl-pg-turnos button.act{background:#0877A6;color:#fff;box-shadow:0 2px 6px rgba(8,119,166,.28)}
.hl-pg-cab{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:flex-start;justify-content:space-between;margin-bottom:10px}
.hl-pg-tot{display:grid;grid-template-columns:auto auto;gap:0 6px;align-items:baseline;background:#f4f8fb;border:1px solid #d9e7f1;border-radius:12px;padding:8px 14px}.hl-pg-tot b{font-size:20px;color:#0a2745;text-align:right}.hl-pg-tot span{font-size:12px;color:#587087}
@media(min-width:700px){.hl-pg-tot{grid-template-columns:repeat(6,auto)}}
.hl-pg-tw{overflow-x:auto}.hl-pg-t td.n,.hl-pg-t th.n{text-align:right;white-space:nowrap}.hl-pg-t tfoot th{background:#0a2745;color:#fff;padding:9px 10px;text-align:left}.hl-pg-t tfoot th.n{text-align:right}
.hl-pg-grupo th{background:#eaf4fb;text-align:left;padding:7px 10px;text-transform:none;letter-spacing:0}.hl-pg-grupo th div{display:flex;gap:6px 12px;align-items:center;flex-wrap:wrap}
.hl-pg-grupo th span{font-weight:800;color:#0a2745;font-size:14px}.hl-pg-grupo th b{font-weight:600;color:#3c5a75;font-size:13px}.hl-pg-grupo th .hl-btn{margin-left:auto;min-height:32px;padding:4px 12px;font-size:13px}
.hl-pg-t td{vertical-align:middle}.hl-pg-t td[data-label="Marca"] select{max-width:280px}.hl-pg-t input[type=number]{max-width:140px}
@media(max-width:700px){.hl-pg-grupo th .hl-btn{margin-left:0}}
.hl-pg-pres{margin-top:4px;font-size:12px}.hl-pg-ok{color:#157a3b;font-weight:800}.hl-pg-falta{color:#b45309;font-weight:800}
.hl-pg-acc{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center}.hl-pg-esp{flex:1}
.hl-pg-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:10px}
.hl-pg-card{display:flex;flex-direction:column;gap:3px;text-align:left;border:1px solid #d9e7f1;border-radius:12px;background:#fff;padding:10px 12px;cursor:pointer;font:inherit;color:#0a2745}
.hl-pg-card:hover{border-color:#0877A6}.hl-pg-card.sel{border:2px solid #0877A6;background:#f2f9fd}
.hl-pg-c1{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap}.hl-pg-c1 small{color:#587087}.hl-pg-c2{font-size:22px;font-weight:800}.hl-pg-c2 small{font-size:12px;font-weight:600;color:#587087}
.hl-pg-c3{font-size:12px;color:#587087}.hl-pg-c4{font-size:12px;color:#3c5a75}
.hl-pg-tn{margin-left:auto;font-size:11px;font-weight:800;border-radius:999px;padding:2px 9px}.hl-pg-d{background:#fff4e0;color:#8a4b00}.hl-pg-i{background:#e8f1fb;color:#0b4f8a}.hl-pg-n{background:#ede7fb;color:#4c2fb8}
.hl-pill{display:inline-block;font-size:11px;font-weight:800;padding:3px 10px;border-radius:999px;white-space:nowrap;letter-spacing:.02em}
.hl-oculto{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.hl-btn.hl-borrar{background:#fff;color:#b42318;border:1px solid #f3b4ae;box-shadow:none;padding:6px 10px;font-size:12.5px}.hl-btn.hl-borrar:hover{background:#fdecec}
.hl-bcol{width:1%;white-space:nowrap;text-align:right}
.hl-modal-f{position:fixed;inset:0;z-index:80;background:rgba(10,34,52,.45);display:flex;align-items:center;justify-content:center;padding:16px}
.hl-modal{background:#fff;border-radius:14px;max-width:460px;width:100%;max-height:calc(100dvh - 32px);overflow:auto;padding:18px 18px 16px;box-shadow:0 18px 50px rgba(10,34,52,.35)}
.hl-modal h3{margin:0 0 10px;color:#991b1b;font-size:17px}.hl-modal dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:0 0 12px;font-size:13.5px}.hl-modal dt{color:#587087}.hl-modal dd{margin:0;font-weight:700;color:#033350}
.hl-modal textarea{width:100%;box-sizing:border-box}.hl-modal .hl-acc{justify-content:flex-end;margin-top:12px}
.hl-btn.hl-rojo{background:#b42318;border-color:#b42318;color:#fff}.hl-btn.hl-rojo:disabled{opacity:.45;cursor:not-allowed}
.hl-ok{background:#dff5e7;color:#157a3b}.hl-av{background:#ffedd5;color:#b45309}.hl-gr{background:#e8eef4;color:#587087}
.hl-bar{height:10px;border-radius:999px;background:#e2edf5;overflow:hidden;min-width:90px}.hl-bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#38bdf8,#0ea5e9)}
.hl-msg{border-radius:12px;padding:11px 14px;margin:0 0 14px}.hl-msg.e{background:#fdecec;color:#991b1b;border:1px solid #f5b5b5}.hl-msg.k{background:#e7f6ec;color:#15803d;border:1px solid #b7e4c7}.hl-msg.i{background:#eaf5fc;color:#0b4a6b;border:1px solid #bfdcec}
.hl-acc{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.hl-vacio{color:#587087;padding:16px;border:1px dashed #c3d8e8;border-radius:12px;text-align:center;background:#fafcfe}
.hl-filtros{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin:0 0 14px;padding:12px 14px;background:#fff;border:1px solid #d9e7f1;border-radius:16px;box-shadow:0 1px 2px rgba(15,50,90,.04)}
.hl-clic{cursor:pointer}.hl-clic:hover td{background:#f1f8fd}
.hl-prod{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 14px;padding:5px;background:#fff;border:1px solid #d9e7f1;border-radius:14px;width:fit-content;max-width:100%;box-shadow:0 1px 2px rgba(15,50,90,.04)}
.hl-prod button{border:0;background:none;padding:9px 18px;min-height:44px;border-radius:10px;font:inherit;font-weight:700;color:#3c5a75;cursor:pointer}.hl-prod button:hover{background:#eef6fb}
.hl-prod button.act{background:linear-gradient(180deg,#0e86b8,#0877A6);color:#fff;box-shadow:0 2px 6px rgba(8,119,166,.28)}
.hl-an-dato{margin:0;padding:8px 12px;background:#f4f8fb;border-top:1px solid #e3eaf0;font-size:12.5px;line-height:1.45;color:#0e2233}
.hl-rd-graficos{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:14px}.hl-rd-ancho{grid-column:1/-1}.hl-rd-g{min-width:0;border:1px solid #e3eaf0;border-radius:10px;overflow:hidden}
.hl-rd-t td:first-child{white-space:nowrap}.hl-rd-t td.n{text-align:right;font-variant-numeric:tabular-nums}.hl-rd-t th{font-size:11px}.hl-rd-t tr.tot td{background:#f2f2f2;border-top:2px solid #9aa7b2}
@media(max-width:700px){.hl-ed thead{display:none}.hl-ed tr{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px 0;border-bottom:1px solid #e2ebf2}
 .hl-ed td{display:flex;flex-direction:column;gap:4px;border:0!important;padding:0!important}.hl-ed td[data-label]:not([data-label=""])::before{content:attr(data-label);font-size:12px;font-weight:700;color:#587087}
 .hl-ed td[data-label=""]{grid-column:1/-1;align-items:flex-end}}
.hl-2>.hl-card{container-type:inline-size}
/* Producción (24/11/2026: con «Bolsa usada» y «Nota» son 11 columnas): en tarjetas de 4 columnas cuando el recuadro mide menos de 1180 px. */
.hl-prodtab{container-type:inline-size}
.hl-req{color:#c62828;font-weight:700}.hl-bolsa-falta{border:2px solid #c62828!important;background:#fff5f5!important}.hl-bolsa-hint{font-size:11px;color:#c62828;margin-top:3px}.hl-lote-auto{background:#EEF4F8!important;color:#0B3A5C;font-weight:700;letter-spacing:.03em}.hl-lote-man{border-color:#E0A800!important;background:#FFFBEA}
@container (max-width:1180px){.hl-prodtab .hl-ed thead{display:none}.hl-prodtab .hl-ed tr{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px 10px;padding:12px 0;border-bottom:1px solid #e2ebf2}
 .hl-prodtab .hl-ed td{display:flex;flex-direction:column;gap:4px;border:0!important;padding:0!important}.hl-prodtab .hl-ed td[data-label]:not([data-label=""])::before{content:attr(data-label);font-size:12px;font-weight:700;color:#587087}
.hl-prodtab .hl-ed td[data-label="Nota"]{grid-column:span 2}.hl-prodtab .hl-ed td[data-label=""]{align-items:flex-end;justify-content:flex-end}.hl-prodtab .hl-ed select,.hl-prodtab .hl-ed input{width:100%}}
@container (max-width:560px){.hl-prodtab .hl-ed tr{grid-template-columns:1fr 1fr}.hl-prodtab .hl-ed td[data-label="Nota"]{grid-column:1/-1}.hl-prodtab .hl-ed td[data-label=""]{grid-column:1/-1}}
@container (max-width:560px){.hl-ed thead{display:none}.hl-ed tr{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px 0;border-bottom:1px solid #e2ebf2}
 .hl-ed td{display:flex;flex-direction:column;gap:4px;border:0!important;padding:0!important}.hl-ed td[data-label]:not([data-label=""])::before{content:attr(data-label);font-size:12px;font-weight:700;color:#587087}
 .hl-ed td[data-label=""]{grid-column:1/-1;align-items:flex-end}.hl-ed select,.hl-ed input{width:100%}}
.hl-top,.hl-fondo{display:none}
@media(max-width:860px){.hl-app{grid-template-columns:minmax(0,1fr)}.hl-side{flex-direction:row;gap:4px;overflow-x:auto;padding:8px;position:sticky;top:0;z-index:2}.hl-marca,.hl-sep{display:none}

 .hl-2{grid-template-columns:minmax(0,1fr)}.hl-main{padding:14px 16px 60px}.hl-main h1{font-size:22px}}
/* Teléfono (igual que el menú de Agua): barra con botón ☰ y menú lateral que se abre encima, con fondo oscuro. */
@media(max-width:700px){
#hielo-screen.hl-menu-abierto{overflow:hidden}
.hl-top{display:flex;align-items:center;gap:10px;position:sticky;top:0;z-index:30;padding:8px 12px;background:#fff;border-bottom:1px solid #d9e7f1;box-shadow:0 2px 8px rgba(15,50,90,.06)}
.hl-hamb{display:inline-flex;align-items:center;justify-content:center;flex:none;width:42px;height:42px;border:1px solid #d7e4ed;border-radius:9px;background:#f7fbfe;color:#0877A6;cursor:pointer;padding:0}
.hl-hamb svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round}.hl-hamb:focus-visible{outline:2px solid #0877A6;outline-offset:2px}
.hl-top-t{display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap}.hl-top-t b{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:linear-gradient(135deg,#38bdf8,#0ea5e9);color:#fff;font-size:16px;flex:none}
.hl-top-t strong{font-size:15px;letter-spacing:.04em;color:#033350}.hl-top-t small{color:#587087;font-size:13px;font-weight:600}.hl-top-t small::before{content:'· '}
.hl-app .hl-side{position:fixed;top:0;left:0;bottom:0;z-index:60;flex-direction:column;gap:2px;overflow-x:hidden;overflow-y:auto;width:min(320px,86vw);height:100dvh;padding:18px 12px;border-radius:0 14px 14px 0;box-shadow:12px 0 40px rgba(10,34,52,.28);transform:translateX(-110%);transition:transform .22s ease;visibility:hidden;pointer-events:none}
.hl-app.hl-abierto .hl-side{transform:translateX(0);visibility:visible;pointer-events:auto}
.hl-app .hl-marca{display:flex}.hl-app .hl-sep{display:block}
.hl-app .hl-side button{white-space:normal;width:100%}
.hl-app .hl-fondo{position:fixed;inset:0;z-index:50;width:100%;height:100%;padding:0;border:0;background:rgba(7,30,48,.48);cursor:pointer}.hl-app.hl-abierto .hl-fondo{display:block}
}
</style>`;}
  const opciones=(lista,sel,vacio)=>(vacio!==undefined?`<option value="">${esc(vacio)}</option>`:'')+lista.map(x=>`<option ${x===sel?'selected':''}>${esc(x)}</option>`).join('');
  const reportesDe=(fecha,turno)=>cache.reportes.filter(r=>productoDe(r)===S.producto&&r.fecha===fecha&&(turno==='TODOS'||r.turno===turno));
  const programasDe=(fecha,turno)=>cache.programacion.filter(p=>productoDe(p)===S.producto&&p.fecha===fecha&&(turno==='TODOS'||p.turno===turno));
  function aviso(){
    const m=S.msg?`<div class="hl-msg ${S.msg.tipo==='error'?'e':S.msg.tipo==='info'?'i':'k'}" role="${S.msg.tipo==='error'?'alert':'status'}">${esc(S.msg.texto)}</div>`:'';
    const e=cache.error?`<div class="hl-msg e" role="alert">No se pudieron leer los datos de hielo: ${esc(cache.error)}</div>`:'';
    const c=!cache.error&&!(cache.listo.reportes&&cache.listo.config)?'<div class="hl-msg i">Consultando los datos de hielo…</div>':'';
    return e+c+m;
  }
  /* ---------- Inicio ---------- */
  function vistaInicio(){
    const f=S.fecha||hoy(),t=S.turno;
    const rs=reportesDe(f,t),ps=programasDe(f,t);
    const tot=totales(rs),av=avance(rs,ps);
    const pres=ordenPres(config().presentaciones.filter(p=>PR().presentaciones.includes(p)||tot.porPres[p]||av.filas.some(x=>x.presentacion===p)).concat(Object.keys(tot.porPres)));
    const progPres=p=>av.filas.filter(x=>x.presentacion===p).reduce((s,x)=>s+x.programado,0);
    const kpisPres=pres.map(p=>`<div class="hl-kpi hl-pres"><span>${esc(etqUnidad(p))}</span><b>${fmt(tot.porPres[p]||0)}</b><i>${progPres(p)?'de '+fmt(progPres(p))+' programadas':'sin programación'} · ${fmt((tot.porPres[p]||0)*kgDe(p),1)} kg</i></div>`).join('');
    const estado=rs.length?(rs.every(r=>r.estado==='FINALIZADO')?'<span class="hl-pill hl-ok">finalizado</span>':'<span class="hl-pill hl-av">en curso</span>'):'<span class="hl-pill hl-gr">sin reporte</span>';
    const filas=av.filas.map(x=>`<tr><td>${esc(x.marca)}</td><td>${esc(x.presentacion)}</td><td class="n">${x.programado?fmt(x.programado):'—'}</td><td class="n">${fmt(x.producido)}</td><td>${x.pct===null?'<span class="hl-pill hl-gr">sin programar</span>':`<div class="hl-bar" title="${fmt(x.pct*100)} %"><i style="width:${Math.min(100,x.pct*100)}%"></i></div>`}</td></tr>`).join('');
    const paradas=rs.flatMap(r=>(r.paradas||[]).map(p=>Object.assign({turno:r.turno},p))).filter(p=>num(p.minutos)>0).sort((a,b)=>String(a.inicio).localeCompare(String(b.inicio)));
    const turnos=['TODOS'].concat(TURNOS).map(x=>`<option value="${x}" ${x===t?'selected':''}>${x==='TODOS'?'Todo el día':x}</option>`).join('');
    return `<h1>Inicio · ${esc(PR().nombre)}</h1><p class="hl-sub">${fechaTxt(f)} · ${t==='TODOS'?'todo el día':'turno '+esc(t)} ${estado}</p>
      <div class="hl-filtros"><label>Fecha<input type="date" value="${esc(f)}" onchange="hlSet('fecha',this.value)"></label><label>Turno<select onchange="hlSet('turno',this.value)">${turnos}</select></label></div>
      ${tarjetasConteoInicio(f,t)}
      <div class="hl-kpis">${kpisPres}
        <div class="hl-kpi"><span>Kilos producidos</span><b>${fmt(tot.kg,1)} kg</b><i>${fmt(tot.bolsas)} ${PR().unidad} en total</i></div>
        <div class="hl-kpi"><span>Cumplimiento</span><b>${av.cumplimiento===null?'—':fmt(av.cumplimiento*100)+' %'}</b><i>${av.programado?fmt(av.producido)+' de '+fmt(av.programado)+' '+PR().unidad:'sin programación'}</i></div>
        <div class="hl-kpi"><span>Paradas</span><b>${fmt(tot.paradasMin)} min</b><i>${tot.paradas} evento${tot.paradas===1?'':'s'}</i></div></div>
      <div class="hl-2"><div class="hl-card"><h3>Producción por marca y presentación</h3>${filas?`<table><thead><tr><th>Marca</th><th>Presentación</th><th class="n">Programado</th><th class="n">Producido</th><th>Avance</th></tr></thead><tbody>${filas}</tbody></table>`:'<div class="hl-vacio">Sin producción ni programación.</div>'}</div>
        <div class="hl-card"><h3>Paradas</h3>${paradas.length?`<table><thead><tr><th>Hora</th><th>Turno</th><th>Equipo</th><th>Motivo</th><th class="n">Min</th></tr></thead><tbody>${paradas.map(p=>`<tr><td>${esc(p.inicio||'—')}</td><td>${esc(p.turno)}</td><td>${esc(p.equipo||'—')}</td><td>${esc(p.motivo)}${p.nota?`<br><small class="hl-sub">${esc(p.nota)}</small>`:''}</td><td class="n">${fmt(p.minutos)}</td></tr>`).join('')}</tbody></table>`:'<div class="hl-vacio">Sin paradas.</div>'}</div></div>
      <div class="hl-card"><h3>Merma</h3>${tot.merma.length?`<table><thead><tr><th>Ítem</th><th>Marca</th><th>Presentación</th><th class="n">Cantidad</th></tr></thead><tbody>${tot.merma.map(m=>`<tr><td>${esc(m.item)}</td><td>${esc(m.marca||'—')}</td><td>${esc(m.presentacion||'—')}</td><td class="n">${fmt(m.cantidad,3)} ${esc(m.unidad)}</td></tr>`).join('')}</tbody></table>`:'<div class="hl-vacio">Sin merma registrada.</div>'}</div>`;
  }
  /* ---------- Nuevo registro ---------- */
  /* 29/12/2026 · Guardado seguro. Con la base lenta (consultas cortadas a los 8 s) el guardado automático fallaba, la pantalla solo decía
     «No se guardó» y lo escrito vivía solo en la memoria de la página: si la app se recargaba o se renovaba la sesión, se perdía y había
     que volver a escribirlo (Hielo Día 29/12: la lista del personal). Ahora: cada cambio queda copiado en el equipo (localStorage) hasta
     que el servidor lo confirma; al volver a abrir el reporte se recupera solo; un guardado fallido se reintenta solo (15 s, 30 s, 60 s…)
     y mientras haya algo sin guardar se ve una barra roja fija. Lógica pura en respaldoAplicable (node). */
  const CLAVE_RESPALDO='glacial-hielo-pendiente:';
  const claveRespaldo=r=>CLAVE_RESPALDO+idReporte(r.fecha,r.turno,productoDe(r));
  function leerRespaldo(id){try{const t=localStorage.getItem(CLAVE_RESPALDO+id);const b=t?JSON.parse(t):null;return b&&b.ed?b:null;}catch(_){return null;}}
  function borrarRespaldo(id){try{localStorage.removeItem(CLAVE_RESPALDO+id);}catch(_){/* sin almacenamiento */}}
  function respaldar(){
    if(!S.ed||S.ed.estado==='FINALIZADO')return;
    try{localStorage.setItem(claveRespaldo(S.ed),JSON.stringify({ed:S.ed,base:Number(S.ed.rev||0),en:Date.now(),uid:yo().uid}));}catch(_){/* sin almacenamiento: sigue el reintento */}
  }
  const horaCorta=ms=>{const h=new Date(ms);return String(h.getHours()).padStart(2,'0')+':'+String(h.getMinutes()).padStart(2,'0');};
  /** ¿Se recupera el respaldo b sobre el reporte del servidor r? 'recuperar' | 'descartar' (finalizado o ya guardado) | 'otro' (otra persona guardó después). */
  function respaldoAplicable(b,r,uid){
    if(!b||!b.ed)return 'descartar';
    if(!r)return 'recuperar';                                   // aún sin la lista del servidor: se recupera y el guardado decide
    if(r.estado==='FINALIZADO')return 'descartar';
    if(Number(r.rev||0)===Number(b.base||0))return 'recuperar';
    if(Number(r.rev||0)<Number(b.base||0))return 'recuperar';
    const propio=!!uid&&String(r.actualizadoUid||'')===String(uid);
    if(propio&&Number(b.en||0)>Number(r.actualizadoEn||0))return 'recuperar';
    if(propio)return 'descartar';
    return 'otro';
  }
  function abrirEdicion(fecha,turno){
    const id=idReporte(fecha,turno,S.producto),r=cache.reportes.find(x=>x.id===id);
    S.ed=r?JSON.parse(JSON.stringify(r)):{producto:S.producto,fecha,turno,estado:'EN_REGISTRO',supervisor:yo().nombre,horaInicio:'',horaFin:'',produccion:[],paradas:[],mermas:[],observaciones:'',personas:'',personal:[],rev:0};
    if(r)S.ed.producto=productoDe(r);
    if(!r){ // nuevo: una fila por lo programado de ese turno, o una vacía
      const prog=programasDe(fecha,turno).flatMap(p=>p.items||[]);
      S.ed.produccion=prog.length?prog.map(i=>({marca:i.marca,presentacion:i.presentacion,estacion:'',lote:'',bolsas:'',horas:'',vence:''})):[{marca:config().marcas[0]||'',presentacion:config().presentaciones[0]||'',estacion:'',lote:'',bolsas:'',horas:'',vence:''}];
    }
    S.guardado=r?'Guardado':'';
    S.pendiente=false;
    const b=leerRespaldo(id),que=b?respaldoAplicable(b,r,yo().uid):'';
    if(que==='recuperar'){
      S.ed=b.ed;S.ed.rev=r?Number(r.rev||0):Number(b.base||0);if(r)S.ed.producto=productoDe(r);
      S.pendiente=true;S.guardado='Recuperado: cambios sin guardar de las '+horaCorta(b.en);
      if(puedeRegistrar()){clearTimeout(temporizador);temporizador=setTimeout(()=>{temporizador=null;window.hlGuardar('GUARDAR',true);},1500);}
    }else if(que==='otro'){
      borrarRespaldo(id);
      S.msg=S.avisoRespaldo={tipo:'error',texto:'Tenías cambios sin guardar de las '+horaCorta(b.en)+', pero otra persona guardó este reporte después: se muestra su versión. Revisa y vuelve a escribir lo que falte.'};
    }else if(b)borrarRespaldo(id);
  }
  function vistaRegistro(){
    if(!S.ed)abrirEdicion(hoy(),turnoAhora());
    const r=S.ed,cfg=config(),fin=r.estado==='FINALIZADO';
    aplicarLotes(r);      // lote automático (97l)
    const bloq=fin&&!esAdmin()||!puedeRegistrar();
    const dis=bloq?'disabled':'';
    const t=totales([r]);
    // Bolsa usada: la de la marca primero, después las demás marcas (24/11/2026).
    const RQ=' <b class="hl-req" title="Obligatorio para finalizar">*</b>';      // 24/11/2026: campos obligatorios al finalizar
    const bolsasDe=(c,p)=>{const l=[...new Set([texto(p.marca)].concat(c.marcas||[],texto(p.bolsa)?[texto(p.bolsa)]:[]).filter(Boolean))];return l;};
    const prod=r.produccion.map((p,i)=>`<tr><td data-label="Marca *"><select ${dis} onchange="hlCampo('produccion',${i},'marca',this.value)">${opciones(marcasDe(cfg,p.presentacion).includes(p.marca)||!p.marca?marcasDe(cfg,p.presentacion):[p.marca].concat(marcasDe(cfg,p.presentacion)),p.marca,'— marca —')}</select></td>
      <td data-label="Presentación *"><select ${dis} onchange="hlCampo('produccion',${i},'presentacion',this.value)">${opciones(cfg.presentaciones.includes(p.presentacion)||!p.presentacion?cfg.presentaciones:[p.presentacion].concat(cfg.presentaciones),p.presentacion,'—')}</select></td>
      <td data-label="Estación *"><select ${dis} onchange="hlCampo('produccion',${i},'estacion',this.value)">${opciones(cfg.estaciones.includes(p.estacion)||!p.estacion?cfg.estaciones:[p.estacion].concat(cfg.estaciones),p.estacion,'— estación —')}</select></td>
      ${(()=>{const ob=N.exigeBolsa(p.marca),falta=ob&&!texto(p.bolsa);      // 16/12/2026: San Fernando elige la bolsa (sin preselección)
        return `<td data-label="${PR().id==='VASOS'?'Vaso usado':'Bolsa usada'}${ob?' *':''}"><select ${dis} onchange="hlCampo('produccion',${i},'bolsa',this.value)" aria-label="Bolsa usada"${falta?' class="hl-bolsa-falta" data-hl-bolsa-falta="1"':''}>${opciones(bolsasDe(cfg,p),ob?texto(p.bolsa):(texto(p.bolsa)||texto(p.marca)),ob?'— elige la bolsa —':PR().id==='VASOS'?'— vaso —':'— bolsa —')}</select>${falta?`<div class="hl-bolsa-hint">Obligatorio para ${esc(texto(p.marca))}${RQ}</div>`:''}</td>`;})()}
      <td data-label="Lote${loteDeFila(r,p).manual&&num(p.bolsas)>0?' *':''}">${(()=>{const L=loteDeFila(r,p);
        if(L.manual||fin)return `<input ${dis} maxlength="40" value="${esc(p.lote)}" placeholder="${L.manual?'a mano (obligatorio)':''}" oninput="hlCampo('produccion',${i},'lote',this.value)" aria-label="Lote del producto"${L.manual?' class="hl-lote-man"':''}>`;
        return `<input readonly tabindex="-1" id="hl-lote-${i}" class="hl-lote-auto" value="${esc(L.lote)}" placeholder="automático" title="${esc(L.lote?'Lote automático: turno + marca + máquina + semana + día juliano':L.motivo)}" aria-label="Lote automático">`;})()}</td>
      <td data-label="Tiempo (h) *"><input ${dis} type="number" min="0" max="24" step="0.25" inputmode="decimal" value="${esc(p.horas)}" placeholder="horas" oninput="hlCampo('produccion',${i},'horas',this.value)" aria-label="Tiempo en horas"></td>
      <td data-label="Vence *">${(()=>{const V=venceDeFila(r,p);
        if(V.manual||fin||!p.marca)return `<input ${dis} type="date" value="${esc(p.vence)}" onchange="hlCampo('produccion',${i},'vence',this.value)" aria-label="Fecha de vencimiento"${V.manual?' class="hl-lote-man" title="Vencimiento a mano (obligatorio)"':''}>`;
        return `<input readonly tabindex="-1" type="date" id="hl-vence-${i}" class="hl-lote-auto" value="${esc(V.vence)}" title="Vencimiento automático: fecha de producción + vida útil${r.turno==='NOCHE'?' (turno Noche: desde el día siguiente)':''}" aria-label="Fecha de vencimiento automática">`;})()}</td>
      <td data-label="${cap(PR().unidad)} *"><input ${dis} type="number" min="0" step="1" inputmode="numeric" value="${esc(p.bolsas)}" oninput="hlCampo('produccion',${i},'bolsas',this.value)" aria-label="${cap(PR().unidad)}"></td>
      <td data-label="Kilos"><input readonly tabindex="-1" id="hl-kg-${i}" value="${fmt(num(p.bolsas)*kgDe(p.presentacion),1)}" aria-label="Kilos"></td>
      <td data-label="Nota"><input ${dis} maxlength="120" value="${esc(p.nota||'')}" placeholder="opcional" oninput="hlCampo('produccion',${i},'nota',this.value)" aria-label="Nota de la producción"></td>
      <td data-label="">${bloq?'':`<button type="button" class="hl-btn o x" onclick="hlQuitar('produccion',${i})" aria-label="Quitar producción">✕</button>`}</td></tr>`).join('');
    const par=r.paradas.map((p,i)=>`<tr><td data-label="Hora"><input ${dis} type="time" value="${esc(p.inicio)}" onchange="hlCampo('paradas',${i},'inicio',this.value)" aria-label="Hora"></td>
      <td data-label="Equipo">${cfg.equipos.length?`<select ${dis} onchange="hlCampo('paradas',${i},'equipo',this.value)">${opciones(cfg.equipos,p.equipo,'— equipo —')}</select>`:'<small class="hl-sub">Sin equipos en Configuración</small>'}</td>
      <td data-label="Motivo"><select ${dis} onchange="hlCampo('paradas',${i},'motivo',this.value)">${opciones(cfg.motivos,p.motivo,'— motivo —')}</select></td>
      <td data-label="Minutos"><input ${dis} type="number" min="0" step="1" inputmode="numeric" value="${esc(p.minutos)}" oninput="hlCampo('paradas',${i},'minutos',this.value)" aria-label="Minutos"></td>
      <td data-label="Detalle"><input ${dis} maxlength="200" value="${esc(p.nota)}" placeholder="detalle" oninput="hlCampo('paradas',${i},'nota',this.value)" aria-label="Detalle"></td>
      <td data-label="">${bloq?'':`<button type="button" class="hl-btn o x" onclick="hlQuitar('paradas',${i})" aria-label="Quitar parada">✕</button>`}</td></tr>`).join('');
    // Marca de la merma: primero las marcas producidas en este turno, después el resto del catálogo del producto.
    const marcasTurno=[...new Set((r.produccion||[]).map(p=>texto(p.marca)).filter(Boolean))];
    const marcasMerma=[...marcasTurno,...(cfg.marcas||[]).filter(x=>!marcasTurno.includes(x))];
    // Presentación de la merma (04/12/2026): primero las producidas en este turno.
    const presTurno=[...new Set((r.produccion||[]).map(p=>texto(p.presentacion)).filter(Boolean))],presMerma=[...presTurno,...(cfg.presentaciones||[]).filter(x=>!presTurno.includes(x))];
    const mer=r.mermas.map((m,i)=>`<tr><td data-label="Ítem"><select ${dis} onchange="hlCampo('mermas',${i},'item',this.value)">${opciones(m.item&&!cfg.mermas.includes(m.item)?cfg.mermas.concat([m.item]):cfg.mermas,m.item,'— ítem —')}</select></td>
      <td data-label="Marca"><select ${dis} onchange="hlCampo('mermas',${i},'marca',this.value)" aria-label="Marca de la merma">${opciones(marcasMerma,m.marca,'— marca —')}</select></td>
      <td data-label="Presentación"><select ${dis} onchange="hlCampo('mermas',${i},'presentacion',this.value)" aria-label="Presentación de la merma">${opciones(m.presentacion&&!presMerma.includes(m.presentacion)?presMerma.concat([m.presentacion]):presMerma,m.presentacion,'— presentación —')}</select></td>
      <td data-label="Cantidad"><input ${dis} type="number" min="0" step="any" inputmode="decimal" value="${esc(m.cantidad)}" oninput="hlCampo('mermas',${i},'cantidad',this.value)" aria-label="Cantidad"></td>
      <td data-label="Unidad"><select ${dis} onchange="hlCampo('mermas',${i},'unidad',this.value)">${opciones(UNIDADES_MERMA,m.unidad||'UND')}</select></td>
      <td data-label="">${bloq?'':`<button type="button" class="hl-btn o x" onclick="hlQuitar('mermas',${i})" aria-label="Quitar merma">✕</button>`}</td></tr>`).join('');
    const pres=ordenPres(Object.keys(t.porPres));
    return `<h1>${r.rev?'Reporte':'Nuevo registro'} · ${esc(PR().nombre)}</h1><p class="hl-sub">Un reporte por fecha y turno. ${fin?'<span class="hl-pill hl-ok">Finalizado</span>':'<span class="hl-pill hl-av">En registro</span>'} <span id="hl-guardado" class="hl-pill ${S.reintento&&S.pendiente?'hl-mal':'hl-gr'}"${S.reintento&&S.pendiente?' style="background:#fdecec;color:#8a1f1f"':''}>${esc(S.guardado||'Sin guardar')}</span></p>
      ${!puedeRegistrar()?'<div class="hl-msg i">Solo consulta: tu usuario no registra producción de hielo.</div>':''}
      <div class="hl-card"><h3>Datos del turno</h3><div class="hl-form">
        <label>Fecha<input type="date" value="${esc(r.fecha)}" onchange="hlCambiarTurno(this.value,null)"></label>
        <label>Turno<select onchange="hlCambiarTurno(null,this.value)">${opciones(TURNOS,r.turno)}</select></label>
        <label>Supervisor<input ${dis} maxlength="80" value="${esc(r.supervisor)}" oninput="hlDato('supervisor',this.value)"></label>
        <label><span>Hora inicio <b class="hl-req" title="Obligatorio para finalizar">*</b></span><input ${dis} type="time" value="${esc(r.horaInicio)}" onchange="hlDato('horaInicio',this.value)"></label>
        <label><span>Hora fin <b class="hl-req" title="Obligatorio para finalizar">*</b></span><input ${dis} type="time" value="${esc(r.horaFin)}" onchange="hlDato('horaFin',this.value)"></label>
        <label><span>N.º de personas <b class="hl-req" title="Obligatorio para finalizar">*</b></span><input ${dis} type="number" min="0" max="200" step="1" inputmode="numeric" value="${esc(r.personas)}" placeholder="personas" oninput="hlDato('personas',this.value)"></label></div>
        <label style="margin-top:12px"><span>Personal del turno <b class="hl-req" title="Obligatorio para finalizar">*</b> <small>(un nombre por línea)</small></span><textarea ${dis} rows="3" maxlength="900" placeholder="Nombre y apellido" oninput="hlDato('personal',this.value)">${esc(Array.isArray(r.personal)?r.personal.join('\n'):String(r.personal||''))}</textarea></label>
        ${(()=>{const K=controlPersonal(r);return `<div id="hl-pers" class="hl-msg ${K.clase}" role="status" style="margin:8px 0 0">${esc(K.texto)}</div>`;})()}</div>
      <div class="hl-card hl-prodtab"><h3>Producción (${PR().unidad})</h3>
        ${prod?`<table class="hl-ed"><thead><tr><th>Marca${RQ}</th><th>Presentación${RQ}</th><th>Estación${RQ}</th><th title="Con qué bolsa (o vaso) se envasó, si no es la de la marca">${PR().id==='VASOS'?'Vaso usado':'Bolsa usada'}</th><th>Lote</th><th>Tiempo (h)${RQ}</th><th>Vence${RQ}</th><th>${cap(PR().unidad)}${RQ}</th><th>Kilos</th><th>Nota</th><th></th></tr></thead><tbody>${prod}</tbody></table>`:'<div class="hl-vacio">Sin producción.</div>'}
        <div class="hl-acc" style="margin-top:8px">${bloq?'':'<button type="button" class="hl-btn o" onclick="hlAgregar(\'produccion\')">+ Agregar marca</button>'}
          <span class="hl-sub" id="hl-tot" style="margin:0">${txtUnidades(t)} · <b>${fmt(t.kg,1)} kg</b>${PR().unidadesPorJaba?' · '+fmt(t.bolsas/PR().unidadesPorJaba,2)+' jabas':''}</span></div></div>
        ${(()=>{const H=controlHoras(r,config());return (r.produccion||[]).some(p=>num(p.bolsas)>0)?`<div id="hl-horas" class="hl-msg ${H.clase}" role="status" style="margin-top:8px">${esc(H.texto)}</div>`:'<div id="hl-horas"></div>';})()}
      <div class="hl-2"><div class="hl-card"><h3>Paradas</h3>
        ${par?`<table class="hl-ed"><thead><tr><th>Hora</th><th>Equipo</th><th>Motivo</th><th>Min</th><th>Detalle</th><th></th></tr></thead><tbody>${par}</tbody></table>`:'<div class="hl-vacio">Sin paradas.</div>'}
        ${bloq?'':'<div class="hl-acc" style="margin-top:8px"><button type="button" class="hl-btn o" onclick="hlAgregar(\'paradas\')">+ Agregar parada</button></div>'}
        ${!cfg.equipos.length?'<p class="hl-sub" style="margin:8px 0 0">Los equipos de la planta se agregan en Configuración.</p>':''}</div>
        <div class="hl-card"><h3>Merma</h3>
        ${mer?`<table class="hl-ed"><thead><tr><th>Ítem</th><th>Marca</th><th>Presentación</th><th>Cantidad</th><th>Unidad</th><th></th></tr></thead><tbody>${mer}</tbody></table>`:'<div class="hl-vacio">Sin merma.</div>'}
        ${bloq?'':'<div class="hl-acc" style="margin-top:8px"><button type="button" class="hl-btn o" onclick="hlAgregar(\'mermas\')">+ Agregar merma</button></div>'}</div></div>
      <div class="hl-card"><h3>Observaciones</h3><label class="hl-chk"><input type="checkbox" ${dis} ${r.caidas?'checked':''} onchange="hlDato('caidas',this.checked)"> 🚨 Se viene trabajando por caídas</label><textarea ${dis} rows="3" maxlength="500" oninput="hlDato('observaciones',this.value)">${esc(r.observaciones)}</textarea></div>
      <div class="hl-acc">${puedeRegistrar()&&!fin?'<button type="button" class="hl-btn o" onclick="hlGuardar(\'GUARDAR\')">Guardar</button>'+(puedeCerrar()?'<button type="button" class="hl-btn" onclick="hlGuardar(\'FINALIZAR\')">Finalizar reporte</button>':'<span class="hl-sub" style="margin:0">Tu usuario no finaliza reportes.</span>'):''}
        ${fin&&puedeReabrir()?'<button type="button" class="hl-btn o" onclick="hlReabrir()">'+(esAdmin()?'Reabrir (Administrador)':'Reabrir reporte')+'</button>':''}
        ${puedeBorrar()&&r.rev>0&&cache.reportes.some(x=>x&&x.id===idReporte(r.fecha,r.turno,productoDe(r)))?`<button type="button" class="hl-btn hl-borrar" onclick="hlBorrarPedir('${esc(idReporte(r.fecha,r.turno,productoDe(r)))}')">🗑 Borrar reporte (Administrador)</button>`:''}</div>`;
  }
  /* ---------- Historial ---------- */
  function filtradosHistorial(){
    const d=S.hDesde||sumarDias(hoy(),-13),h=S.hHasta||hoy();
    return cache.reportes.filter(r=>productoDe(r)===S.producto&&r.fecha>=d&&r.fecha<=h&&(!S.hTurno||r.turno===S.hTurno)&&(!S.hMarca||(r.produccion||[]).some(p=>p.marca===S.hMarca&&num(p.bolsas)>0)))
      .sort((a,b)=>a.fecha<b.fecha?1:a.fecha>b.fecha?-1:TURNOS.indexOf(b.turno)-TURNOS.indexOf(a.turno));
  }
  function vistaHistorial(){
    const d=S.hDesde||sumarDias(hoy(),-13),h=S.hHasta||hoy(),lista=filtradosHistorial(),cfg=config();
    const tot=totales(lista),pres=ordenPres(cfg.presentaciones.concat(Object.keys(tot.porPres))).filter(p=>tot.porPres[p]||PR().presentaciones.includes(p));
    const borra=puedeBorrar();
    const filas=lista.map(r=>{const t=totales([r]);return `<tr class="hl-clic" onclick="hlAbrir('${esc(r.fecha)}','${esc(r.turno)}')"><td>${fechaTxt(r.fecha)}</td><td>${esc(r.turno)}</td><td>${esc(r.supervisor)}</td>${pres.map(p=>`<td class="n">${fmt(t.porPres[p]||0)}</td>`).join('')}<td class="n">${fmt(t.kg,1)}</td><td class="n">${fmt(t.paradasMin)}</td><td>${r.estado==='FINALIZADO'?'<span class="hl-pill hl-ok">Finalizado</span>':'<span class="hl-pill hl-av">En registro</span>'}</td>${borra?`<td class="hl-bcol"><button type="button" class="hl-btn hl-borrar" aria-label="Borrar el reporte del ${fechaTxt(r.fecha)}, turno ${esc(r.turno)}" onclick="event.stopPropagation();hlBorrarPedir('${esc(r.id)}')">🗑 Borrar</button></td>`:''}</tr>`;}).join('');
    return `<h1>Historial · ${esc(PR().nombre)}</h1><p class="hl-sub">Toca un reporte para abrirlo. Se guardan los últimos ${DIAS} días en pantalla.</p>
      <div class="hl-filtros"><label>Desde<input type="date" value="${esc(d)}" onchange="hlSet('hDesde',this.value)"></label><label>Hasta<input type="date" value="${esc(h)}" onchange="hlSet('hHasta',this.value)"></label>
        <label>Turno<select onchange="hlSet('hTurno',this.value)">${opciones(TURNOS,S.hTurno,'Todos')}</select></label><label>Marca<select onchange="hlSet('hMarca',this.value)">${opciones(cfg.marcas,S.hMarca,'Todas')}</select></label></div>
      <div class="hl-card"><div class="hl-acc" style="justify-content:space-between;margin-bottom:8px"><span class="hl-sub" style="margin:0">${lista.length} reporte${lista.length===1?'':'s'} · ${pres.map(p=>fmt(tot.porPres[p]||0)+' '+PR().unidad+(PR().presentaciones.length===1?'':' de '+esc(p))).join(' · ')} · ${fmt(tot.kg,1)} kg</span>
        ${puedeExportar()?`<button type="button" class="hl-btn o" onclick="hlExcel()" ${lista.length?'':'disabled'}>Descargar Excel</button>`:''}</div>
        ${filas?`<table><thead><tr><th>Fecha</th><th>Turno</th><th>Supervisor</th>${pres.map(p=>`<th class="n">${esc(etqUnidad(p))}</th>`).join('')}<th class="n">Kg</th><th class="n">Paradas (min)</th><th>Estado</th>${borra?'<th><span class="hl-oculto">Acciones</span></th>':''}</tr></thead><tbody>${filas}</tbody></table>`:'<div class="hl-vacio">Sin reportes en ese rango.</div>'}</div>`;
  }
  /* ---------- Borrar un reporte (solo Administrador, glacial_77) ---------- */
  function modalBorrar(){
    const B=S.borrar,r=cache.reportes.find(x=>x&&x.id===B.id);
    if(!r)return '';
    const t=totales([r]),fin=r.estado==='FINALIZADO',conProd=t.bolsas>0||t.kg>0;
    return `<div class="hl-modal-f" onclick="if(event.target===this)hlBorrarCancelar()"><div class="hl-modal" role="dialog" aria-modal="true" aria-labelledby="hl-bt">
      <h3 id="hl-bt">🗑 Borrar reporte de hielo</h3>
      <dl><dt>Fecha</dt><dd>${fechaTxt(r.fecha)}</dd><dt>Turno</dt><dd>${esc(r.turno)}</dd><dt>Producto</dt><dd>${esc(PRODUCTOS[productoDe(r)].nombre)}</dd><dt>Supervisor</dt><dd>${esc(r.supervisor)||'—'}</dd>
        <dt>Producción</dt><dd>${txtUnidades(t)} · ${fmt(t.kg,1)} kg</dd><dt>Paradas</dt><dd>${fmt(t.paradasMin)} min</dd><dt>Estado</dt><dd>${fin?'Finalizado':'En registro'}</dd></dl>
      ${fin&&conProd?'<div class="hl-msg e" role="alert" style="margin:0 0 10px">Este reporte está <b>FINALIZADO</b> y tiene producción: al borrarlo deja de contar en el Reporte diario, Avance y cierre, Resumen de planta e Historial.</div>':''}
      <div class="hl-msg i" style="margin:0 0 10px">Se guarda una copia completa con tu nombre, la hora y el motivo. Solo el Administrador ve este botón.</div>
      <label><span>Motivo del borrado <b class="hl-req">*</b> <small>(mínimo 5 caracteres)</small></span><textarea id="hl-bmotivo" rows="2" maxlength="300" placeholder="Ej.: reporte duplicado, abierto por error" oninput="hlBorrarMotivo(this.value)">${esc(B.motivo)}</textarea></label>
      <div class="hl-acc"><button type="button" class="hl-btn o" onclick="hlBorrarCancelar()">Cancelar</button><button type="button" id="hl-bok" class="hl-btn hl-rojo" ${texto(B.motivo).length>=5&&!B.enCurso?'':'disabled'} onclick="hlBorrarConfirmar()">${B.enCurso?'Borrando…':'Borrar definitivamente'}</button></div></div></div>`;
  }
  /* ---------- Programación ---------- */
  /* Programación (26/11/2026: rediseño). Día anterior/siguiente y turno en botones; la tabla del turno agrupada por presentación con kg, paletas y
     lo producido; total del turno; origen WhatsApp; próximos turnos en tarjetas. La tabla se vuelve a leer sola cuando la programación cambia
     (otra persona o la carga por WhatsApp) y no la estás editando: antes se quedaba con lo que había al abrir y decía «Sin programación». */
  const DIA_SEM=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  const diaSemana=f=>{const [y,m,d]=String(f).split('-').map(Number);return DIA_SEM[new Date(y,m-1,d).getDay()]||'';};
  const TURNO_ETQ={'DÍA':'Día','INTERMEDIO':'Intermedio','NOCHE':'Noche'};
  const origenDe=doc=>{const h=doc&&Array.isArray(doc.historial)?doc.historial[doc.historial.length-1]:null;return h&&h.origen?h:null;};
  function vistaProgramacion(){
    if(!S.pTurno)S.pTurno=turnoAhora()==='NOCHE'?'NOCHE':'DÍA';
    const f=S.pFecha||hoy(),t=S.pTurno,cfg=config(),P=PR(),UN=cap(P.unidad),esCubos=P.id==='CUBOS';
    const doc=cache.programacion.find(p=>p.id===idReporte(f,t,S.producto));
    const revDoc=doc?Number(doc.rev)||0:0;
    // sin cambios propios: siempre lo último guardado
    if(S.pItems===null||(!S.pSucio&&revDoc!==S.pRev)){S.pItems=doc?JSON.parse(JSON.stringify(doc.items||[])):[];S.pRev=revDoc;S.pSucio=false;}
    const cambioAjeno=S.pSucio&&revDoc!==S.pRev;
    const ed=puedeProgramar(),dis=ed?'':'disabled';
    const kgReal=pr=>kgDe(pr),porPal=pr=>{const v=num((cfg.bolsasPorPaleta||{})[pr]);return v>0?v:0;};
    // producido del turno (para comparar)
    const rs=cache.reportes.filter(r=>productoDe(r)===S.producto&&r.fecha===f&&r.turno===t);
    const prodDe=(m,p)=>rs.reduce((s,r)=>s+(r.produccion||[]).filter(x=>texto(x.marca)===texto(m)&&texto(x.presentacion)===texto(p)).reduce((q,x)=>q+Math.max(0,Math.round(num(x.bolsas))),0),0);
    const hayRep=rs.length>0;
    // filas agrupadas por presentación (índice original k para editar)
    const pres=ordenPres([...new Set(cfg.presentaciones.concat(S.pItems.map(i=>texto(i.presentacion)).filter(Boolean)))]);
    const grupos=pres.map(pr=>({pr,filas:S.pItems.map((i,k)=>({i,k})).filter(x=>texto(x.i.presentacion)===pr)})).filter(g=>g.filas.length);
    const sinPres=S.pItems.map((i,k)=>({i,k})).filter(x=>!texto(x.i.presentacion));
    if(sinPres.length)grupos.push({pr:'',filas:sinPres});
    const cols=3+(esCubos?1:0)+(hayRep?1:0)+(ed?1:0);
    const fila=({i,k})=>{const b=Math.max(0,Math.round(num(i.bolsas))),pr=texto(i.presentacion),kg=b*kgReal(pr),pal=porPal(pr),hecho=hayRep&&i.marca?prodDe(i.marca,pr):0;
      return `<tr><td data-label="Marca"><select ${dis} onchange="hlPItem(${k},'marca',this.value)" aria-label="Marca">${opciones(marcasDe(cfg,pr),i.marca,'— marca —')}</select>
</td>
        <td data-label="${UN}"><input ${dis} type="number" min="0" step="1" inputmode="numeric" value="${esc(i.bolsas)}" oninput="hlPItem(${k},'bolsas',this.value,true)" onchange="hlPItem(${k},'bolsas',this.value)" aria-label="${UN}"></td>
        <td class="n" data-label="Kg">${b?fmt(kg,0):'—'}</td>${esCubos?`<td class="n" data-label="Paletas">${b&&pal?fmt(b/pal,2):'—'}</td>`:''}
        ${hayRep?`<td class="n" data-label="Producido">${hecho?fmt(hecho)+(b?` <small class="${hecho>=b?'hl-pg-ok':'hl-pg-falta'}">${Math.round(hecho/b*100)}%</small>`:''):'—'}</td>`:''}
        ${ed?`<td data-label=""><button type="button" class="hl-btn o x" onclick="hlPQuitar(${k})" aria-label="Quitar">✕</button></td>`:''}</tr>`;};
    const sub=g=>{const b=g.filas.reduce((s,x)=>s+Math.max(0,Math.round(num(x.i.bolsas))),0),pal=porPal(g.pr);
      return `<tr class="hl-pg-grupo"><th colspan="${cols}"><div><span>${g.pr?'Presentación '+esc(g.pr):'Sin presentación'}</span><b>${fmt(b)} ${esc(P.unidad)} · ${fmt(b*kgReal(g.pr),0)} kg${esCubos&&pal?' · '+fmt(b/pal,2)+' paletas':''}</b>${ed&&g.pr?`<button type="button" class="hl-btn o" onclick="hlPAgregar('${esc(g.pr)}')">+ Agregar ${esc(g.pr)}</button>`:''}</div></th></tr>`;};
    const totB=S.pItems.reduce((s,i)=>s+Math.max(0,Math.round(num(i.bolsas))),0),totKg=S.pItems.reduce((s,i)=>s+Math.max(0,Math.round(num(i.bolsas)))*kgReal(texto(i.presentacion)),0);
    const totPal=S.pItems.reduce((s,i)=>{const p=porPal(texto(i.presentacion));return s+(p?Math.max(0,Math.round(num(i.bolsas)))/p:0);},0);
    const totHecho=hayRep?rs.reduce((s,r)=>s+(r.produccion||[]).reduce((q,x)=>q+Math.max(0,Math.round(num(x.bolsas))),0),0):0;
    const og=origenDe(doc);
    const tabla=S.pItems.length?`<div class="hl-pg-tw"><table class="hl-ed hl-pg-t"><thead><tr><th>Marca</th><th>${UN}</th><th class="n">Kg</th>${esCubos?'<th class="n">Paletas</th>':''}${hayRep?'<th class="n">Producido</th>':''}${ed?'<th></th>':''}</tr></thead>
      <tbody>${grupos.map(g=>sub(g)+g.filas.map(fila).join('')).join('')}</tbody>
      <tfoot><tr><th>Total del turno</th><th style="padding-left:24px">${fmt(totB)}</th><th class="n">${fmt(totKg,0)}</th>${esCubos?`<th class="n">${fmt(totPal,2)}</th>`:''}${hayRep?`<th class="n">${fmt(totHecho)}${totB?` <small>${Math.round(totHecho/totB*100)}%</small>`:''}</th>`:''}${ed?'<th></th>':''}</tr></tfoot></table></div>`
      :`<div class="hl-vacio">Sin programación para este turno.${ed?' Agrega las marcas o copia la del día anterior.':''}</div>`;
    const turnosBtn=TURNOS.map(x=>`<button type="button" class="${x===t?'act':''}" aria-pressed="${x===t}" onclick="hlPSel(null,'${x}')">${TURNO_ETQ[x]||x}</button>`).join('');
    const prox=cache.programacion.filter(p=>productoDe(p)===S.producto&&p.fecha>=hoy()&&(p.items||[]).length).sort((a,b)=>a.fecha<b.fecha?-1:a.fecha>b.fecha?1:TURNOS.indexOf(a.turno)-TURNOS.indexOf(b.turno)).slice(0,12);
    const tarjeta=p=>{const items=p.items||[],b=items.reduce((s,i)=>s+num(i.bolsas),0),kg=items.reduce((s,i)=>s+num(i.bolsas)*kgReal(i.presentacion),0);
      const porP=ordenPres([...new Set(items.map(i=>i.presentacion))]).map(pr=>esc(pr)+': <b>'+fmt(items.filter(i=>i.presentacion===pr).reduce((s,i)=>s+num(i.bolsas),0))+'</b>').join(' · ');
      const o=origenDe(p),sel=p.fecha===f&&p.turno===t;
      return `<button type="button" class="hl-pg-card${sel?' sel':''}" onclick="hlPSel('${esc(p.fecha)}','${esc(p.turno)}')" aria-pressed="${sel}">
        <span class="hl-pg-c1"><b>${fechaTxt(p.fecha).slice(0,5)}</b> <small>${esc(diaSemana(p.fecha))}</small><span class="hl-pg-tn hl-pg-${esc(p.turno==='NOCHE'?'n':p.turno==='INTERMEDIO'?'i':'d')}">${esc(TURNO_ETQ[p.turno]||p.turno)}</span></span>
        <span class="hl-pg-c2">${fmt(b)} <small>${esc(P.unidad)}</small></span><span class="hl-pg-c3">${fmt(kg,0)} kg · ${items.length} marca${items.length===1?'':'s'}${o?' · 📲 WhatsApp':''}</span><span class="hl-pg-c4">${porP}</span></button>`;};
    return `<h1>Programación · ${esc(P.nombre)}</h1><p class="hl-sub">${UN} a producir por turno, por marca y presentación.</p>
      ${!ed?'<div class="hl-msg i">Solo consulta: programan Planificación, el Jefe de Producción y el Administrador.</div>':''}
      <div class="hl-card hl-pg-barra">
        <div class="hl-pg-dia"><button type="button" class="hl-btn o" onclick="hlPDia(-1)" aria-label="Día anterior">◀</button>
          <label class="hl-pg-fecha"><span>${esc(diaSemana(f))}</span><input type="date" value="${esc(f)}" onchange="hlPSel(this.value,null)" aria-label="Fecha"></label>
          <button type="button" class="hl-btn o" onclick="hlPDia(1)" aria-label="Día siguiente">▶</button>${f!==hoy()?'<button type="button" class="hl-btn o" onclick="hlPSel(\''+hoy()+'\',null)">Hoy</button>':''}</div>
        <div class="hl-pg-turnos" role="group" aria-label="Turno">${turnosBtn}</div></div>
      <div class="hl-card">
        <div class="hl-pg-cab"><div><h3 style="margin:0">${esc(cap(diaSemana(f)))} ${fechaTxt(f)} · Turno ${esc(TURNO_ETQ[t]||t)}</h3>
          ${og?`<span class="hl-pill hl-ok" title="Cargada desde WhatsApp">📲 WhatsApp · ${esc(og.enviadoPor||og.por||'')}</span> `:''}${doc&&doc.actualizadoPor?`<small class="hl-sub" style="margin:0">Última modificación: ${esc(doc.actualizadoPor)} · versión ${esc(doc.rev)}</small>`:''}</div>
          <div class="hl-pg-tot"><b>${fmt(totB)}</b><span>${esc(P.unidad)}</span><b>${fmt(totKg,0)}</b><span>kg</span>${esCubos?`<b>${fmt(totPal,1)}</b><span>paletas</span>`:''}</div></div>
        ${cambioAjeno?`<div class="hl-msg i" role="status">Esta programación cambió mientras la editabas (otra persona o WhatsApp). <button type="button" class="hl-btn o" onclick="hlPSel(null,null)">Ver la nueva</button></div>`:''}
        ${S.pSucio?'<div class="hl-msg i" role="status">Tienes cambios sin guardar.</div>':''}
        ${tabla}
        ${ed?`<div class="hl-acc hl-pg-acc">${cfg.presentaciones.filter(pr=>!grupos.some(g=>g.pr===pr)).map(pr=>`<button type="button" class="hl-btn o" onclick="hlPAgregar('${esc(pr)}')">+ Agregar ${esc(pr)}</button>`).join('')}${!S.pItems.length?'<button type="button" class="hl-btn o" onclick="hlPCopiar()">Copiar del día anterior</button>':''}
          <span class="hl-pg-esp"></span>${S.pSucio?'<button type="button" class="hl-btn o" onclick="hlPSel(null,null)">Descartar cambios</button>':''}<button type="button" class="hl-btn" onclick="hlPGuardar()" ${S.pSucio?'':'disabled'}>Guardar programación</button></div>`:''}</div>
      <div class="hl-card"><h3>Próximos turnos programados</h3>${prox.length?`<div class="hl-pg-cards">${prox.map(tarjeta).join('')}</div>`:'<div class="hl-vacio">No hay turnos programados desde hoy.</div>'}</div>`;
  }
  /* ---------- Configuración ---------- */
  function vistaConfig(){
    const P=PR(),esCubos=P.id==='CUBOS',c=config(),ed=puedeConfigurar(),dis=ed?'':'disabled';
    const area=(id,t,v,ayuda)=>`<label>${t}<textarea id="${id}" ${dis} rows="7">${esc(v.join('\n'))}</textarea><span class="hl-sub" style="font-weight:400;margin:0">${ayuda}</span></label>`;
    return `<h1>Configuración · ${esc(P.nombre)}</h1><p class="hl-sub">Una por línea. Quitar una opción no cambia los reportes ya guardados. Marcas, presentaciones y kilos son de este producto; los ítems de merma también son de este producto; estaciones, equipos y motivos de parada son los mismos para todos los productos de hielo.</p>
      ${!ed?'<div class="hl-msg i">Solo consulta: la cambian el Administrador y los jefes.</div>':''}
      ${!cache.config?'<div class="hl-msg i">Todavía no se guardó la configuración: se muestran las marcas y presentaciones del programa.</div>':''}
      <div class="hl-card"><div class="hl-form">${area('hl-c-marcas','Marcas',c.marcas,'')}${area('hl-c-pres','Presentaciones',c.presentaciones,P.id==='VASOS'?'Por ejemplo «Vaso».':'Con sus kg, por ejemplo «'+(esCubos?'3':'2')+' kg».')}
        ${area('hl-c-estaciones','Estaciones de producción',c.estaciones,'Para agrupar el avance (ej. Tolva manual).')}${area('hl-c-equipos','Equipos de la planta',c.equipos,'Para las paradas.')}${area('hl-c-motivos','Motivos de parada',c.motivos,'«Otros» pide describir la parada.')}${area('hl-c-mermas','Ítems de merma',c.mermas,'')}</div>
        <h3 style="margin:18px 0 6px">${esCubos?'Kilos reales, paletas y capacidad':P.unidadesPorJaba?'Peso del vaso, vasos por jaba y capacidad':'Kilos reales y capacidad'}</h3>
        <p class="hl-sub" style="margin:0 0 8px">Con esto se calculan los kilos${esCubos?', el N.º de paletas':P.unidadesPorJaba?' y el N.º de jabas':''} y la eficiencia. <b>Kg reales</b>: los usan el reporte diario, el Excel y el resumen de planta. <b>Kg netos</b>: los usa Avance y cierre (su mensaje e imagen). Vacío = valor de fábrica${esCubos?' (reales 3.25 y 1.75; netos 3 y 1.5 kg)':' (netos: los kg del nombre)'}.</p>
        <div style="overflow-x:auto"><table class="hl-ed"><thead><tr><th>Presentación</th><th>Kg reales por ${P.una} <small>(reportes)</small></th><th>Kg netos por ${P.una} <small>(Avance y cierre)</small></th>${esCubos?'<th>Bolsas por paleta</th>':''}</tr></thead><tbody>${c.presentaciones.map(pr=>`<tr><td data-label="Presentación"><b>${esc(pr)}</b></td>
          <td data-label="Kg reales por ${P.una}"><input type="number" step="0.01" min="0" ${dis} data-hl-peso="${esc(pr)}" value="${esc((c.pesos&&c.pesos[pr])!==undefined?c.pesos[pr]:'')}" aria-label="Kg reales por ${P.una} de ${esc(pr)}" placeholder="${esc(PRODUCTOS[S.producto].pesos[pr]!==undefined?PRODUCTOS[S.producto].pesos[pr]:(DEFECTO.pesos[pr]!==undefined?DEFECTO.pesos[pr]:kgNominal(pr)))}"></td>
          <td data-label="Kg netos por ${P.una}"><input type="number" step="0.01" min="0" ${dis} data-hl-neto="${esc(pr)}" value="${esc((c.pesosNeto&&c.pesosNeto[pr])!==undefined?c.pesosNeto[pr]:'')}" aria-label="Kg netos por ${P.una} de ${esc(pr)}" placeholder="${esc(kgNominal(pr)>0?kgNominal(pr):kgDe(pr))}"></td>
          ${esCubos?`<td data-label="Bolsas por paleta"><input type="number" step="1" min="1" ${dis} data-hl-paleta="${esc(pr)}" value="${esc((c.bolsasPorPaleta&&c.bolsasPorPaleta[pr])!==undefined?c.bolsasPorPaleta[pr]:'')}" aria-label="Bolsas por paleta de ${esc(pr)}"></td>`:''}</tr>`).join('')}</tbody></table></div>
        <div class="hl-form" style="margin-top:10px"><label>Capacidad de un turno (kg)<input type="number" step="100" min="${esCubos?1:0}" id="hl-c-capacidad" ${dis} value="${esc(c.capacidadTurnoKg)}"><span class="hl-sub" style="font-weight:400;margin:0">La eficiencia del reporte diario es los kg del turno ÷ esta capacidad.${esCubos?'':' Con 0 no se calcula la eficiencia.'}</span></label>
          <label>Vida útil (meses)<input type="number" step="1" min="1" max="120" id="hl-c-vida" ${dis} value="${esc(c.vidaUtilMeses||12)}"><span class="hl-sub" style="font-weight:400;margin:0">El vencimiento sale solo: fecha de producción + vida útil (el turno Noche cuenta desde el día siguiente).</span></label>
          <label>Refrigerio (h)<input type="number" step="0.25" min="0" max="4" id="hl-c-refri" ${dis} value="${esc(c.refrigerioHoras!==undefined?c.refrigerioHoras:1)}"><span class="hl-sub" style="font-weight:400;margin:0">Se descuenta de la jornada: el tiempo (h) de la producción debe sumar hora fin − hora inicio − refrigerio (Noche 9 h, Día 11 h) para finalizar.</span></label>
          ${P.unidadesPorJaba?`<label>Vasos por jaba<input type="number" step="1" min="1" id="hl-c-jaba" ${dis} value="${esc(c.unidadesPorJaba)}"><span class="hl-sub" style="font-weight:400;margin:0">Con esto se calcula el N.º de jabas del reporte.</span></label>`:''}</div>
        ${ed?'<div class="hl-acc" style="margin-top:10px"><button type="button" class="hl-btn" onclick="hlGuardarConfig()">Guardar configuración</button></div>':''}
        ${cache.config&&cache.config.actualizadoPor?`<p class="hl-sub" style="margin:8px 0 0">Última modificación: ${esc(cache.config.actualizadoPor)} · versión ${esc(cache.config.rev)}</p>`:''}</div>`;
  }
  /* ---------- Avance y cierre (texto para WhatsApp e imagen del turno) ---------- */
  const TURNOS_AV=[['DI','Día + Intermedio'],['DÍA','Día'],['INTERMEDIO','Intermedio'],['NOCHE','Noche'],['TODOS','Todo el día']];
  const turnosDeAv=t=>t==='TODOS'?TURNOS:t==='DI'?['DÍA','INTERMEDIO']:[t];
  function avPorDefecto(){
    if(S.aFecha&&S.aTurno)return;
    S.aFecha=hoy();S.aTurno=turnoAhora()==='NOCHE'?'NOCHE':'DI';
    const hay=(f,t)=>cache.reportes.some(r=>productoDe(r)===S.producto&&r.fecha===f&&turnosDeAv(t).includes(r.turno));
    if(hay(S.aFecha,S.aTurno))return;
    // El turno en curso aún no tiene reporte: se muestra el último que sí tiene (p. ej. a las 20:30, el Día recién cerrado).
    const ult=cache.reportes.filter(r=>productoDe(r)===S.producto&&r.fecha<=S.aFecha).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha))||TURNOS.indexOf(b.turno)-TURNOS.indexOf(a.turno))[0];
    if(ult){S.aFecha=ult.fecha;S.aTurno=ult.turno==='NOCHE'?'NOCHE':'DI';}
  }
  function modeloAv(){
    avPorDefecto();const ts=turnosDeAv(S.aTurno),etq=(TURNOS_AV.find(x=>x[0]===S.aTurno)||[])[1]||S.aTurno;
    const hora=F()?F().ahoraLima(ahora()).texto.slice(-5):'';
    return N.modeloAvanceCierre({fecha:S.aFecha,turnoTxt:'Turno '+etq,turnoCod:({TODOS:'TD',DI:'D+I',DÍA:'DÍA',INTERMEDIO:'INT',NOCHE:'NOCHE'})[S.aTurno]||'',producto:S.producto,reportes:cache.reportes.filter(r=>productoDe(r)===S.producto&&r.fecha===S.aFecha&&ts.includes(r.turno)),programas:cache.programacion.filter(p=>productoDe(p)===S.producto&&p.fecha===S.aFecha&&ts.includes(p.turno)),hora,generadoPor:yo().nombre,
      // Cubos: los vasos del mismo turno van en su propio bloque del avance (24/11/2026).
      vasos:S.producto==='CUBOS'?{reportes:cache.reportes.filter(r=>productoDe(r)==='VASOS'&&r.fecha===S.aFecha&&ts.includes(r.turno)),programas:cache.programacion.filter(p=>productoDe(p)==='VASOS'&&p.fecha===S.aFecha&&ts.includes(p.turno))}:null});
  }
  function vistaAvance(){
    const m=modeloAv(),texto=N.textoAvanceCierre(m);
    const pill=!m.reportes?'<span class="hl-pill hl-gr">sin reporte</span>':m.tipo==='CIERRE'?'<span class="hl-pill hl-ok">CIERRE · todos los reportes finalizados</span>':'<span class="hl-pill hl-av">AVANCE · hay reportes en registro</span>';
    return `<h1>Avance y cierre · ${esc(PR().nombre)}</h1><p class="hl-sub">Arma el texto para WhatsApp y la imagen del turno con lo registrado. ${pill}</p>
      <div class="hl-filtros"><label>Fecha<input type="date" value="${esc(S.aFecha)}" onchange="hlAvSet('aFecha',this.value)"></label>
        <label>Turno<select onchange="hlAvSet('aTurno',this.value)">${TURNOS_AV.map(([k,t])=>`<option value="${k}" ${k===S.aTurno?'selected':''}>${t}</option>`).join('')}</select></label></div>
      ${lineaConteoAv()}
      <div class="hl-card"><h3>Texto para WhatsApp</h3><textarea id="hl-av-texto" readonly rows="16" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;line-height:1.45">${esc(texto)}</textarea>
        ${puedeExportar()?'<div class="hl-acc" style="margin-top:10px"><button type="button" class="hl-btn" onclick="hlAvCopiar()">📋 Copiar texto</button><button type="button" class="hl-btn o" onclick="hlAvWsp()">📲 Abrir en WhatsApp</button><button type="button" class="hl-btn" style="background:#1fa855;border-color:#1fa855;color:#fff" onclick="hlAvCompartir()">📲 Compartir imagen por WhatsApp</button><button type="button" class="hl-btn o" onclick="hlAvImagen()">🖼 Descargar imagen</button></div>':''}
        <p class="hl-sub" style="margin:10px 0 0">Se arma al momento con lo guardado: si falta algo, regístralo en «Nuevo registro» y vuelve aquí. El cierre se marca cuando todos los reportes del turno están finalizados.</p></div>`;
  }
  window.hlAvSet=(k,v)=>{S[k]=v;pintar();};
  /* ---------- Conteo de máquinas (11/12/2026, solo Hielo en cubos) · docs/hielo/conteo-maquinas.md ----------
     La tarjeta es la de 98c-hielo-conteo.js (mismo cálculo, aviso, datos y permisos); aquí solo se elige la fecha y el turno. */
  function vistaConteo(){
    if(!S.cFecha)S.cFecha=hoy();
    if(!S.cTurno)S.cTurno=turnoAhora()==='NOCHE'?'NOCHE':'DÍA';
    const C=window.glacialHieloConteo;
    return `<h1>Conteo de máquinas · ${esc(PR().nombre)}</h1><p class="hl-sub">Con las máquinas vacías: bolsas y minutos por caída de cada máquina. El sistema avisa si alcanza para la programación del turno.</p>
      <div class="hl-filtros"><label>Fecha<input type="date" value="${esc(S.cFecha)}" onchange="hlSet('cFecha',this.value)"></label>
        <label>Turno<select onchange="hlSet('cTurno',this.value)"><option value="DÍA" ${S.cTurno!=='NOCHE'?'selected':''}>Día + Intermedio</option><option value="NOCHE" ${S.cTurno==='NOCHE'?'selected':''}>Noche</option></select></label></div>
      ${C&&C.htmlModulo?C.htmlModulo(S.cFecha,S.cTurno):'<div class="hl-vacio">El conteo de máquinas no está disponible.</div>'}`;
  }
  window.hlIrConteo=(f,t)=>{S.cFecha=f;S.cTurno=t==='NOCHE'?'NOCHE':'DÍA';window.hlVista('conteo');};
  /** Línea del conteo de máquinas en «Avance y cierre» (Hielo en cubos, turno Día + Intermedio / Día / Intermedio / Noche). */
  /** Estilos del aviso del conteo según nivel (ok verde, bad rojo, info azul). */
  const fmtC=n=>Number(n||0).toLocaleString('es-PE',{maximumFractionDigits:0});   // mismo formato que la pantalla del conteo (14,651)
  const estConteo=n=>n==='ok'?'background:#e6f4ea;border:1px solid #a6d8b5;color:#0f5a32':n==='bad'?'background:#fdecea;border:1px solid #f5b5ae;color:#8a1c14':'background:#f3f8fc;border:1px solid #d6e1ea;color:#264c6b';
  const icoConteo=n=>n==='ok'?'✅ ':n==='bad'?'⚠️ ':'';
  /** Mini resumen del conteo de máquinas en «Avance y cierre» (11/12/2026): aviso + bolsas/caída, kg de programado y %. */
  function lineaConteoAv(){
    const C=window.glacialHieloConteo;
    if(S.producto!=='CUBOS'||!C||!C.resumen||S.aTurno==='TODOS')return '';
    const t=S.aTurno==='NOCHE'?'NOCHE':'DÍA',r=C.resumen(S.aFecha,t);
    const ir=`<div style="margin-top:8px"><button type="button" class="hl-btn o" style="padding:4px 12px;background:#fff" onclick="hlIrConteo('${esc(S.aFecha)}','${t}')">${r?'Ver conteo':'Anotar conteo'}</button></div>`;
    if(!r)return `<div class="hl-msg hl-conteo-mini" role="status" style="margin:0 0 12px;${estConteo('info')}">Conteo de máquinas: sin conteo en este turno.${ir}</div>`;
    const cifras=r.bolsasPorCaida?`<div class="hl-conteo-cif"><span>${fmtC(r.bolsasPorCaida)} bolsas/caída</span><span><b>${fmtC(r.kg)}</b>${r.kgProgramado>0?' de '+fmtC(r.kgProgramado):''} kg</span>${r.cumplimiento!==null&&r.cumplimiento!==undefined?`<span><b>${fmtC(Math.round(r.cumplimiento*100))} %</b></span>`:''}</div>`:'';
    return `<div class="hl-msg hl-conteo-mini" role="status" style="margin:0 0 12px;${estConteo(r.nivel)}"><b>${icoConteo(r.nivel)}Conteo: ${esc(r.titulo)}</b>${cifras}${ir}</div>`;
  }
  /** Tarjeta(s) del conteo de máquinas en Inicio (Hielo en cubos). «Todo el día»: Día + Intermedio y Noche. */
  function tarjetasConteoInicio(f,t){
    const C=window.glacialHieloConteo;
    if(S.producto!=='CUBOS'||!C||!C.resumen)return '';
    const bloques=t==='TODOS'?['DÍA','NOCHE']:[t==='NOCHE'?'NOCHE':'DÍA'];
    return bloques.map(b=>{
      const r=C.resumen(f,b),nom=b==='NOCHE'?'NOCHE':'DÍA + INTERMEDIO';
      const ir=`<button type="button" class="hl-btn o" style="padding:5px 14px" onclick="hlIrConteo('${esc(f)}','${b}')">${r?'Ver conteo':'Anotar conteo'}</button>`;
      if(!r)return `<div class="hl-card hl-conteo-ini"><h3>Conteo de máquinas · ${nom}</h3><div class="hl-vacio" style="margin:6px 0 10px">Sin conteo en este turno.</div>${ir}</div>`;
      const k=(l,v)=>`<div><span>${l}</span><b>${v}</b></div>`;
      return `<div class="hl-card hl-conteo-ini hl-conteo-${r.nivel}"><h3>Conteo de máquinas · ${nom}</h3>
        <small class="hl-sub">${r.por?'Guardado por '+esc(r.por):''}${r.inicio&&r.fin?(r.por?' · ':'')+esc(r.inicio)+' → '+esc(r.fin):''}</small>
        <div class="hl-msg" role="status" style="margin:8px 0;font-weight:700;${estConteo(r.nivel)}">${icoConteo(r.nivel)}${esc(r.titulo)}</div>
        <div class="hl-conteo-g">${k('Bolsas por caída',fmtC(r.bolsasPorCaida||0))}${k('Hielo en el turno',fmtC(r.kg)+' kg')}${k('Programado',r.kgProgramado>0?fmtC(r.kgProgramado)+' kg':'—')}${k('Cumplimiento',r.cumplimiento!==null&&r.cumplimiento!==undefined?fmtC(Math.round(r.cumplimiento*100))+' %':'—')}</div>
        ${ir}</div>`;}).join('');
  }
  window.hlAvCopiar=async()=>{
    if(sinExportar())return;
    const t=N.textoAvanceCierre(modeloAv());
    try{await navigator.clipboard.writeText(t);ok('Texto copiado. Pégalo en WhatsApp.');}
    catch(_){const a=document.getElementById('hl-av-texto');if(a){a.removeAttribute('readonly');a.select();try{document.execCommand('copy');ok('Texto copiado. Pégalo en WhatsApp.');}catch(e){mal('No se pudo copiar: selecciona el texto y cópialo a mano.');}a.setAttribute('readonly','');}}
  };
  window.hlAvWsp=()=>{if(sinExportar())return;window.open('https://wa.me/?text='+encodeURIComponent(N.textoAvanceCierre(modeloAv())),'_blank','noopener');};
  /** Imagen PNG del avance o cierre: encabezado, bolsas por presentación, totales, paradas y merma. */
  /** Imagen PNG con el mismo estilo que la del Avance de Agua: cabecera oscura, tarjeta por estación, resumen y pie. */
  function dibujarImagen(m){
    const W=1080,PAD=28,E=1.25,fz=v=>Math.round(v*E);
    const BLUE='#0877A6',DARK='#033350',INK='#172B3A',STEEL='#667784',MUTED='#87949D',BG='#F3F6F8',LINE='#DCE3E8',WHITE='#FFFFFF',GOOD='#2E8B57',WARN='#D89216',BAD='#C0392B';
    const pk=v=>String(v||'').replace(/\s+/g,'');
    const grupos=(m.estaciones||[]).map(e=>({titulo:e.estacion||'PRODUCCIÓN',filas:e.filas}));
    const obs=observacionesAv(m,v=>f0(v),v=>f0(v,3));
    const pres=m.presentaciones.filter(p=>p.bolsas>0),V=m.vasos;      // V: bloque de vasos aparte (solo en el avance de cubos)
    function pintar(c,H){
      const x=c.getContext('2d');
      const rr=(cx,cy,cw,ch,r)=>{x.beginPath();x.moveTo(cx+r,cy);x.arcTo(cx+cw,cy,cx+cw,cy+ch,r);x.arcTo(cx+cw,cy+ch,cx,cy+ch,r);x.arcTo(cx,cy+ch,cx,cy,r);x.arcTo(cx,cy,cx+cw,cy,r);x.closePath();};
      const card=(cx,cy,cw,ch,fill)=>{x.fillStyle=fill||WHITE;rr(cx,cy,cw,ch,9);x.fill();x.strokeStyle=LINE;x.lineWidth=1;rr(cx,cy,cw,ch,9);x.stroke();};
      const wrap=(t,max)=>{const out=[];let row='';String(t||'').split(/\s+/).forEach(w=>{const q=row?row+' '+w:w;if(x.measureText(q).width>max&&row){out.push(row);row=w;}else row=q;});if(row)out.push(row);return out.length?out:[''];};
      x.fillStyle=BG;x.fillRect(0,0,W,H);
      // Notas de una fila de producción (24/11/2026): debajo de la fila, en gris e itálica.
      const notasFila=(f,cy)=>{(f.notas||[]).forEach(n=>{x.fillStyle=STEEL;x.font='italic '+fz(14)+'px Arial';x.fillText('↳ '+(n.length>90?n.slice(0,88)+'…':n),PAD+44,cy-fz(8));cy+=fz(26);});return cy;};
      const altoFilas=l=>l.reduce((q,f)=>q+fz(34)+(f.notas||[]).length*fz(26),0);
      x.fillStyle=DARK;x.fillRect(0,0,W,205);x.fillStyle=WHITE;
      x.font='700 '+fz(31)+'px Arial';x.fillText('GLACIAL',55,56);
      x.font='700 '+fz(34)+'px Arial';x.fillText(m.titulo||((m.tipo==='CIERRE'?'CIERRE':'AVANCE')+' DE PRODUCCIÓN HIELO'),275,62);
      x.font='700 '+fz(26)+'px Arial';x.fillText((m.turnoTxt||'').toUpperCase(),275,101);
      x.font=fz(19)+'px Arial';x.fillText('Fecha: '+fechaDmy(m.fecha),55,154);if(m.hora)x.fillText('Hora: '+m.hora,330,154);
      if(m.inicio||m.fin){x.font=fz(16)+'px Arial';x.fillStyle='#D9EAF3';x.fillText('Inicio: '+(m.inicio||'—')+(m.tipo==='CIERRE'&&m.fin?' · Término: '+m.fin:''),55,184);}
      if(m.ultimoRegistro){x.font=fz(16)+'px Arial';x.fillStyle='#D9EAF3';x.fillText('Último registro: '+m.ultimoRegistro,330,184);}
      let y=228;
      x.fillStyle=BLUE;rr(PAD,y,W-PAD*2,48,8);x.fill();x.fillStyle=WHITE;x.font='700 '+fz(22)+'px Arial';x.fillText(V?'HIELO EN CUBOS · PRODUCCIÓN POR ESTACIÓN':'DETALLE DE PRODUCCIÓN POR ESTACIÓN',48,y+31);y+=64;
      if(!m.reportes){card(PAD,y,W-PAD*2,72,'#F8FBFD');x.fillStyle=STEEL;x.font='700 '+fz(17)+'px Arial';x.fillText(V?'Todavía no hay reporte de hielo en cubos en este turno.':'Todavía no hay reporte de hielo en este turno.',PAD+20,y+44);y+=90;}
      grupos.forEach(g=>{
        const h=58+16+altoFilas(g.filas);
        card(PAD,y,W-PAD*2,h);x.fillStyle='#E8F7FE';rr(PAD,y,W-PAD*2,58,9);x.fill();
        x.fillStyle=DARK;x.font='700 '+fz(22)+'px Arial';x.fillText(g.titulo.toUpperCase(),PAD+20,y+38);
        const tot=g.filas.reduce((q,f)=>q+f.bolsas,0);x.textAlign='right';x.fillStyle=GOOD;x.font='700 '+fz(15)+'px Arial';x.fillText(f0(tot)+' '+String(m.unidad||'bolsas').toUpperCase(),W-PAD-20,y+36);x.textAlign='left';
        let cy=y+58+30;
        g.filas.forEach(f=>{x.fillStyle=INK;x.font='700 '+fz(16)+'px Arial';x.fillText(f.marca+(m.producto==='VASOS'?'':' '+pk(f.presentacion)),PAD+28,cy);
          if(f.bolsa){const w=x.measureText(f.marca+(m.producto==='VASOS'?'':' '+pk(f.presentacion))+' ').width;x.fillStyle=WARN;x.fillText('('+(m.producto==='VASOS'?'vaso ':'bolsa ')+f.bolsa+')',PAD+28+w,cy);}
          x.textAlign='right';x.fillStyle=DARK;x.fillText(f0(f.bolsas)+' '+(m.unidad||'bolsas'),W-PAD-22,cy);x.textAlign='left';cy+=fz(34);cy=notasFila(f,cy);});
        y+=h+18;
      });
      if(!V||m.reportes){
      const CB=conBruto(m),filasR=Math.max(1,pres.length),hR=48+filasR*fz(62)+(m.kg>0?(CB?fz(118):fz(56)):0)+(m.programado>0?fz(34):0);
      card(PAD,y,W-PAD*2,hR,'#F8FBFD');x.fillStyle=BLUE;x.font='700 '+fz(17)+'px Arial';x.fillText(V?'RESUMEN · HIELO EN CUBOS':'RESUMEN DEL AVANCE',PAD+20,y+30);
      let ry=y+30+fz(36);
      pres.forEach(p=>{x.fillStyle=DARK;x.font='700 '+fz(17)+'px Arial';x.fillText('Producción de '+(m.unidad||'bolsas')+(m.producto==='VASOS'?'':' '+pk(p.presentacion))+': '+f0(p.bolsas),PAD+20,ry);x.fillStyle=STEEL;x.font=fz(16)+'px Arial';x.fillText('Producción de '+pk(p.presentacion)+': '+f0(p.kg,1)+' kg'+(CB?' neto · '+f0(p.kgBruto,1)+' kg bruto':''),PAD+20,ry+fz(26));ry+=fz(62);});
      if(m.kg>0){      // total de kilos de todas las presentaciones, destacado
        x.strokeStyle=LINE;x.lineWidth=1;x.beginPath();x.moveTo(PAD+20,ry-fz(16));x.lineTo(W-PAD-20,ry-fz(16));x.stroke();
        const fila=(et,v,yy)=>{x.fillStyle=BLUE;x.font='700 '+fz(19)+'px Arial';x.fillText(et,PAD+20,yy);x.textAlign='right';x.fillStyle=DARK;x.font='700 '+fz(24)+'px Arial';x.fillText(f0(v,1)+' kg',W-PAD-22,yy);x.textAlign='left';};
        if(CB){   // 07/12/2026: neto y bruto juntos para conciliar con el Reporte diario
          fila(V?'TOTAL KILOS NETO (CUBOS)':'TOTAL KILOS NETO',m.kg,ry+fz(14));fila(V?'TOTAL KILOS BRUTO (CUBOS)':'TOTAL KILOS BRUTO',m.kgBruto,ry+fz(48));
          x.fillStyle=STEEL;x.font=fz(15)+'px Arial';x.fillText('Neto '+pesosNetoTxt(m,v=>f0(v,2))+' · bruto '+pesosBrutoTxt(m,v=>f0(v,2))+' kg por bolsa',PAD+20,ry+fz(78));
          x.textAlign='right';x.fillText('Dif. '+f0(m.kgBruto-m.kg,1)+' kg',W-PAD-22,ry+fz(78));x.textAlign='left';ry+=fz(118);
        }else{fila(V?'TOTAL KILOS (CUBOS)':'TOTAL KILOS',m.kg,ry+fz(14));ry+=fz(56);}
      }
      if(m.programado>0){x.fillStyle=DARK;x.font='700 '+fz(17)+'px Arial';x.fillText('Programado: '+f0(m.programado)+' '+(m.unidad||'bolsas')+' · Cumplimiento: '+f0(m.cumplimiento*100)+' %',PAD+20,ry-fz(8));}
      y+=hR+18;
      }
      if(V){      // Vasos de hielo: su propio bloque (vasos, jabas, peso aproximado y su total)
        const TEAL='#1FA3A3',TEALD='#168787';
        x.fillStyle=TEAL;rr(PAD,y,W-PAD*2,48,8);x.fill();x.fillStyle=WHITE;x.font='700 '+fz(22)+'px Arial';x.fillText('VASOS DE HIELO',48,y+31);y+=64;
        V.estaciones.forEach(e=>{
          const h=58+16+altoFilas(e.filas);
          card(PAD,y,W-PAD*2,h);x.fillStyle='#E3F6F5';rr(PAD,y,W-PAD*2,58,9);x.fill();
          x.fillStyle=DARK;x.font='700 '+fz(22)+'px Arial';x.fillText((e.estacion||'PRODUCCIÓN').toUpperCase(),PAD+20,y+38);
          x.textAlign='right';x.fillStyle=GOOD;x.font='700 '+fz(15)+'px Arial';x.fillText(f0(e.filas.reduce((q,f)=>q+f.bolsas,0))+' VASOS',W-PAD-20,y+36);x.textAlign='left';
          let cy=y+58+30;
          e.filas.forEach(f=>{x.fillStyle=INK;x.font='700 '+fz(16)+'px Arial';x.fillText(f.marca,PAD+28,cy);
            if(f.bolsa){const w=x.measureText(f.marca+' ').width;x.fillStyle=WARN;x.fillText('(vaso '+f.bolsa+')',PAD+28+w,cy);}
            x.textAlign='right';x.fillStyle=DARK;x.fillText(f0(f.bolsas)+' vasos',W-PAD-22,cy);x.textAlign='left';cy+=fz(34);cy=notasFila(f,cy);});
          y+=h+18;
        });
        const hV=48+fz(62)+fz(56)+(V.programado>0?fz(34):0);
        card(PAD,y,W-PAD*2,hV,'#F8FBFD');x.fillStyle=TEALD;x.font='700 '+fz(17)+'px Arial';x.fillText('RESUMEN · VASOS',PAD+20,y+30);
        let vy=y+30+fz(36);
        x.fillStyle=DARK;x.font='700 '+fz(17)+'px Arial';x.fillText('Producción de vasos: '+f0(V.bolsas),PAD+20,vy);
        x.fillStyle=STEEL;x.font=fz(16)+'px Arial';x.fillText((V.jabas?'Jabas: '+f0(V.jabas,2)+' · ':'')+'Peso aproximado: '+f0(V.kg,1)+' kg',PAD+20,vy+fz(26));vy+=fz(62);
        x.strokeStyle=LINE;x.lineWidth=1;x.beginPath();x.moveTo(PAD+20,vy-fz(16));x.lineTo(W-PAD-20,vy-fz(16));x.stroke();
        x.fillStyle=TEALD;x.font='700 '+fz(19)+'px Arial';x.fillText('TOTAL VASOS',PAD+20,vy+fz(14));
        x.textAlign='right';x.fillStyle=DARK;x.font='700 '+fz(24)+'px Arial';x.fillText(f0(V.bolsas)+' vasos',W-PAD-22,vy+fz(14));x.textAlign='left';vy+=fz(56);
        if(V.programado>0){x.fillStyle=DARK;x.font='700 '+fz(17)+'px Arial';x.fillText('Programado: '+f0(V.programado)+' vasos · Cumplimiento: '+f0(V.cumplimiento*100)+' %',PAD+20,vy-fz(8));}
        y+=hV+18;
      }
      if(m.caidas||(V&&V.caidas)){const h=fz(46);x.fillStyle='#FDECEA';rr(PAD,y,W-PAD*2,h,9);x.fill();x.strokeStyle=BAD;rr(PAD,y,W-PAD*2,h,9);x.stroke();x.fillStyle=BAD;x.font='700 '+fz(17)+'px Arial';x.fillText('🚨 SE VIENE TRABAJANDO POR CAÍDAS',PAD+20,y+fz(30));y+=h+18;}
      if(obs.length){
        x.font=fz(15)+'px Arial';const filas=obs.slice(0,12).map(o=>wrap('• '+o,W-PAD*2-60).slice(0,2));
        const h=fz(40)+filas.reduce((q,f)=>q+f.length*fz(24),0)+16;
        card(PAD,y,W-PAD*2,h);x.fillStyle=BLUE;x.font='700 '+fz(15)+'px Arial';x.fillText('OBSERVACIONES',PAD+20,y+fz(28));
        let oy=y+fz(28)+fz(10);x.fillStyle=STEEL;x.font=fz(15)+'px Arial';filas.forEach(f=>f.forEach(r=>{oy+=fz(24);x.fillText(r,PAD+28,oy);}));y+=h+18;
      }
      y+=10;x.strokeStyle=LINE;x.beginPath();x.moveTo(PAD,y);x.lineTo(W-PAD,y);x.stroke();y+=36;
      x.fillStyle=STEEL;x.font=fz(15)+'px Arial';x.fillText('Generado por: '+(m.generadoPor||m.supervisores.join(', ')||'—'),PAD,y);
      x.textAlign='right';x.fillStyle=DARK;x.font='700 '+fz(18)+'px Arial';x.fillText('GLACIAL · Control de Producción',W-PAD,y);x.textAlign='left';
      return y+36;
    }
    /* primera pasada en un lienzo alto para medir; la segunda ya con el alto exacto */
    const t=document.createElement('canvas');t.width=W;t.height=4000;const H=pintar(t,4000);
    const c=document.createElement('canvas');c.width=W;c.height=H;pintar(c,H);
    return c;
  }
  /* Expuesta para el bot de WhatsApp (proyecto glacial-whatsapp › servicio-hielo.js): dibuja la MISMA imagen que «Descargar imagen», así no hay una copia que mantener. Solo lectura. */
  N.dibujarImagen=dibujarImagen;
  window.hlAvImagen=()=>{
    if(sinExportar())return;
    try{
      const m=modeloAv(),c=dibujarImagen(m);
      c.toBlob(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='hielo-'+m.tipo.toLowerCase()+'-'+m.fecha+'.png';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},800);ok('Imagen descargada.');},'image/png');
    }catch(e){mal('No se pudo generar la imagen: '+((e&&e.message)||e));}
  };
  /* 27/11/2026 · Compartir la imagen del Avance / Cierre directo a WhatsApp, como el de Agua (29-avance-produccion › avCompartirImagen):
     en el celular abre el menú de compartir del teléfono con la IMAGEN (se elige WhatsApp y el chat); en PC o si el navegador no comparte archivos,
     la descarga y abre WhatsApp con el texto del avance para adjuntarla. */
  window.hlAvCompartir=()=>{
    if(sinExportar())return;
    try{
      const m=modeloAv(),nombre='GLACIAL_HIELO_'+m.tipo+'_'+m.fecha+'.png';
      dibujarImagen(m).toBlob(async b=>{
        try{
          if(!b)throw new Error('No se pudo crear la imagen.');
          const archivo=new File([b],nombre,{type:'image/png'});
          if(typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[archivo]})){
            try{await navigator.share({files:[archivo],title:'GLACIAL Hielo · '+m.tipo});ok('Elige WhatsApp en el menú para enviarla.');return;}catch(e){if(e&&e.name==='AbortError')return;}
          }
          const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=nombre;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},800);
          const w=window.open('https://wa.me/?text='+encodeURIComponent(N.textoAvanceCierre(m)),'_blank','noopener');
          ok(w===null?'Se descargó '+nombre+'. Abre WhatsApp y adjúntala en el chat.':'Se descargó '+nombre+' y se abrió WhatsApp con el texto: adjunta la imagen en el chat.');
        }catch(e){mal('No se pudo compartir la imagen: '+((e&&e.message)||e));}
      },'image/png');
    }catch(e){mal('No se pudo compartir la imagen: '+((e&&e.message)||e));}
  };
  /* ---------- Reporte diario (formato del Excel de la planta; js/hielo/99-hielo-reporte-diario.js) ---------- */
  const RD=()=>window.glacialHieloReporte||null;
  const modeloReporte=f=>RD().modelo({fecha:f,turno:S.rTurno||'AMBOS',producto:S.producto,dias:S.rDias||14,reportes:cache.reportes,cfg:config(),catalogo:PR().catalogo||(typeof PRODUCTOS_HIELO!=='undefined'?PRODUCTOS_HIELO:[])});
  function vistaReporteDiario(){
    if(!RD())return '<h1>Reporte diario</h1><div class="hl-msg e">El reporte diario no está disponible en esta versión.</div>';
    const f=S.rFecha||hoy(),m=modeloReporte(f);S._rdModelo=m;
    // Formato del Excel de la planta (11,450.25), igual que las gráficas y el archivo descargado.
    const n2=v=>Number(v||0).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2}),n0=v=>Number(v||0).toLocaleString('es-PE',{maximumFractionDigits:0}),est={FINALIZADO:'Finalizado',EN_REGISTRO:'En registro',SIN_REPORTE:'Sin reporte'};
    const kpi=(t,v,s,c)=>`<div class="hl-kpi"${c?` style="border-top:4px solid ${c}"`:''}><span>${t}</span><b>${v}</b><i>${s}</i></div>`;
    const UN=cap(m.unidad),nm=x=>m.enUnidades?n0(x):n2(x),uM=m.unidadMetrica;       // unidad principal del reporte: kg (cubos y premium) o vasos
    const netoP=v=>m.conNeto?'Neto '+n2(v)+' kg · ':'';   // 07/12/2026: neto (Avance y cierre) junto al bruto
    const subT=t=>(t.reportes?netoP(t.kgNeto):'')+subTBase(t);
    const subTBase=t=>t.eficiencia!==null?'Eficiencia '+n2(t.eficiencia)+' %':(t.reportes?(m.enUnidades?n2(t.pesoKg)+' kg'+(t.jabas!==null?' · '+n2(t.jabas)+' jabas':''):n0(t.bolsas)+' '+m.unidad+' · '+n2(t.pesoKg)+' kg'):'Sin reporte');
    const exNom=m.extra==='paletas'?'N° paletas':m.extra==='jabas'?'N° jabas':null,valEx=c=>m.extra==='paletas'?c.paletas:c.jabas,nCol=exNom?6:5;
    const celdas=c=>`<td class="n" data-label="${UN}">${c.bolsas?n0(c.bolsas):''}</td><td class="n" data-label="Tiempo (h)">${c.horas!==null?n2(c.horas):''}</td>${exNom?`<td class="n" data-label="${exNom}">${valEx(c)!==null&&c.bolsas?n2(valEx(c)):''}</td>`:''}<td data-label="Lote">${esc(c.lote)}</td><td data-label="F. venc.">${esc(c.vence)}</td><td class="n" data-label="Peso (kg)">${c.bolsas?n2(c.pesoKg):''}</td>`;
    const v=m.vista,solo=v!=='AMBOS',T=v==='NOCHE'?m.noche:m.dia,bl=solo?[v==='NOCHE'?'n':'d']:['n','d'],nomT=v==='NOCHE'?'noche':'día';
    // Separado por estación (24/11/2026): encabezado, marcas producidas allí y subtotal.
    const subCeldas=t=>`<td class="n"><b>${t.bolsas?n0(t.bolsas):''}</b></td><td class="n">${t.horas?n2(t.horas):''}</td>${exNom?`<td class="n"><b>${valEx(t)?n2(valEx(t)):''}</b></td>`:''}<td></td><td></td><td class="n"><b>${t.bolsas?n2(t.pesoKg):''}</b></td>`;
    const filas=(m.porEstacion||[]).map(es=>`<tr class="hl-rd-est"><td colspan="${1+nCol*bl.length}" style="background:#0a2745;color:#fff;font-weight:700">${esc(es.nombre)}</td></tr>`+
      es.filas.map(x=>`<tr><td data-label="${m.producto==='VASOS'?'Marca':'Presentación'}"><b>${x.n}</b> ${esc(x.etiqueta)}</td>${bl.map(b=>celdas(b==='n'?x.noche:x.dia)).join('')}</tr>`).join('')+
      `<tr style="background:#fff2cc"><td><b>Subtotal ${esc(es.estacion||'sin estación')}</b></td>${bl.map(b=>subCeldas(b==='n'?es.noche:es.dia)).join('')}</tr>`).join('')||`<tr><td colspan="${1+nCol*bl.length}" class="hl-sub">Sin producción registrada.</td></tr>`;
    const pal=t=>m.filas.reduce((s,x)=>s+((valEx(t==='n'?x.noche:x.dia))||0),0);
    const turnoFila=(t,n)=>`<tr><td data-label="Turno"><b>${n}</b> · ${esc(t.fechaTxt)} <span class="hl-pill">${est[t.estado]}</span></td><td data-label="Ingreso">${esc(t.ingreso||'—')}</td><td data-label="Salida">${esc(t.salida||'—')}</td><td data-label="Jornada">${t.jornadaH!==null?n2(t.jornadaH)+' h':'—'}</td><td data-label="Responsable">${esc(t.supervisor||'—')}</td><td data-label="Personas">${t.personas?n0(t.personas):'—'}</td><td data-label="Personal">${esc((t.personal||[]).join(', ')||'—')}</td></tr>`;
    const tot=b=>{const t=b==='n'?m.noche:m.dia;return `<td class="n"><b>${n0(t.bolsas)}</b></td><td></td>${exNom?`<td class="n"><b>${n2(pal(b))}</b></td>`:''}<td></td><td></td><td class="n"><b>${n2(t.pesoKg)}</b></td>`;};
    const kpis=solo?`${kpi('Turno '+nomT+' · '+esc(T.fechaTxt),nm(T.kg)+' '+uM,subT(T),v==='NOCHE'?'#2a78d6':'#eb6834')}${kpi(UN,n0(T.bolsas),exNom?n2(pal(bl[0]))+' '+m.extra:'Peso '+n2(T.pesoKg)+' kg','#0a2745')}${kpi('Jornada',T.jornadaH!==null?n2(T.jornadaH)+' h':'—',esc(T.supervisor||'Sin responsable'),'#6250d6')}${kpi('Semana '+m.semanaNum,nm(m.totalSemanaKg)+' '+uM,netoP(m.totalSemanaNeto)+'Solo turno '+nomT+' · '+m.semana.dias.filter(d=>d.hayDatos).length+' de 7 días','#157a3b')}`
      :`${kpi('Turno noche · '+esc(m.noche.fechaTxt),nm(m.noche.kg)+' '+uM,subT(m.noche),'#2a78d6')}${kpi('Turno día · '+esc(m.dia.fechaTxt),nm(m.dia.kg)+' '+uM,subT(m.dia),'#eb6834')}${kpi('Total del día',nm(m.totalDiaKg)+' '+uM,m.conNeto?'Neto '+n2(m.totalDiaNeto)+' kg · dif. '+n2(m.totalDiaKg-m.totalDiaNeto):'Noche + día','#0a2745')}${kpi('Semana '+m.semanaNum,nm(m.totalSemanaKg)+' '+uM,m.conNeto?'Neto '+n2(m.totalSemanaNeto)+' kg':m.semana.dias.filter(d=>d.hayDatos).length+' de 7 días con datos','#157a3b')}`;
    const obs=[m.noche.observaciones&&`<p><b>Noche:</b> ${esc(m.noche.observaciones).replace(/\n/g,'<br>')}</p>`,m.dia.observaciones&&`<p><b>Día:</b> ${esc(m.dia.observaciones).replace(/\n/g,'<br>')}</p>`].filter(Boolean).join('')||'<p class="hl-sub">Sin observaciones.</p>';
    return `<h1>Reporte diario de producción · ${esc(PR().nombre)}</h1><p class="hl-sub">${solo?`Solo el <b>turno ${nomT} del ${esc(fechaTxt(v==='NOCHE'?m.fNoche:f))}</b>.`:`Igual que el Excel de la planta: la <b>noche del ${esc(fechaTxt(m.fNoche))}</b> más el <b>día del ${esc(fechaTxt(f))}</b>.`} Kilos reales (${Object.keys(m.pesos).filter(k=>m.presentaciones.some(p=>p.presentacion===k)||PR().presentaciones.includes(k)).map(k=>esc(k)+' = '+esc(String(m.pesos[k]))+' kg').join(' · ')} por ${m.una}).</p>
      ${S.msg?`<div class="hl-msg ${S.msg.tipo==='ok'?'k':'e'}" role="status">${esc(S.msg.texto)}</div>`:''}
      <div class="hl-card"><div class="hl-acc" style="justify-content:space-between;flex-wrap:wrap;gap:10px"><span style="display:flex;gap:12px;flex-wrap:wrap"><label>Reporte de<select onchange="hlRDTurno(this.value)" aria-label="Turno del reporte">${[['AMBOS','Día de producción (noche + día)'],['NOCHE','Solo turno noche'],['DIA','Solo turno día']].map(([k,t])=>`<option value="${k}" ${(S.rTurno||'AMBOS')===k?'selected':''}>${t}</option>`).join('')}</select></label>
          <label>${solo?'Fecha del turno':'Día de producción'}<input type="date" value="${esc(f)}" onchange="hlRDFecha(this.value)" aria-label="Día de producción"></label>
          <label>Período de la mezcla y el mapa<select onchange="hlRDDias(this.value)" aria-label="Período de la mezcla por marca y el mapa de calor">${[7,14,21].map(n=>`<option value="${n}" ${(S.rDias||14)===n?'selected':''}>Últimos ${n} días</option>`).join('')}</select></label></span>
        ${puedeExportar()?`<span style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="hl-btn" onclick="hlRDExcel()" ${m.hayDatos?'':'disabled'}>Descargar Excel</button><button type="button" class="hl-btn o" onclick="hlRDImagen()" ${m.hayDatos?'':'disabled'}>Descargar imagen</button><button type="button" class="hl-btn" style="background:#1fa855;border-color:#1fa855;color:#fff" onclick="hlRDCompartir('img')" ${m.hayDatos?'':'disabled'}>Compartir imagen por WhatsApp</button><button type="button" class="hl-btn" style="background:#1fa855;border-color:#1fa855;color:#fff" onclick="hlRDCompartir('xlsx')" ${m.hayDatos?'':'disabled'}>Compartir Excel por WhatsApp</button></span>`:''}</div></div>
      ${m.hayDatos?'':`<div class="hl-msg i">${solo?`No hay reporte del turno ${nomT} del ${esc(fechaTxt(v==='NOCHE'?m.fNoche:f))}.`:`No hay reportes de la noche del ${esc(fechaTxt(m.fNoche))} ni del día del ${esc(fechaTxt(f))}.`}</div>`}
      <div class="hl-kpis">${kpis}</div>
      <div class="hl-card"><h3 style="margin:0 0 8px">Reporte de personal</h3><div style="overflow-x:auto"><table class="hl-ed"><thead><tr><th>Turno</th><th>Ingreso</th><th>Salida</th><th>Jornada</th><th>Responsable</th><th>Personas</th><th>Personal</th></tr></thead><tbody>${v!=='DIA'?turnoFila(m.noche,'NOCHE'):''}${v!=='NOCHE'?turnoFila(m.dia,'DÍA'):''}</tbody></table></div></div>
      <div class="hl-card"><h3 style="margin:0 0 8px">Reporte por marca</h3><div style="overflow-x:auto"><table class="hl-ed hl-rd-t"><thead><tr><th rowspan="2">${m.producto==='VASOS'?'Marca':'Presentación'}</th>${v!=='DIA'?`<th colspan="${nCol}" style="background:#d9d9d9">NOCHE · ${esc(m.noche.fechaTxt)}</th>`:''}${v!=='NOCHE'?`<th colspan="${nCol}" style="background:#bdd7ee">DÍA · ${esc(m.dia.fechaTxt)}</th>`:''}</tr>
        <tr>${[UN,'Tiempo (h)'].concat(exNom?[exNom]:[],['Lote','F. venc.','Peso (kg)']).map(t=>`<th>${t}</th>`).join('').repeat(bl.length)}</tr></thead><tbody>${filas}
        <tr class="tot"><td><b>TOTAL</b></td>${bl.map(tot).join('')}</tr></tbody></table></div>
        <p class="hl-sub" style="margin:8px 0 0">El tiempo (h) y el vencimiento se anotan en «Nuevo registro» (opcionales: salen vacíos si no se anotan).${m.extra==='paletas'?' Paletas = bolsas ÷ bolsas por paleta (Configuración).':m.extra==='jabas'?' Jabas = vasos ÷ vasos por jaba (Configuración).':''}</p></div>
      <div class="hl-card"><h3 style="margin:0 0 8px">Merma</h3>${(m.mermas||[]).length?`<div style="overflow-x:auto"><table class="hl-ed"><thead><tr><th>Ítem</th><th>Marca</th><th>Presentación</th><th>Unidad</th>${v!=='DIA'?'<th class="n">Noche</th>':''}${v!=='NOCHE'?'<th class="n">Día</th>':''}<th class="n">Total</th></tr></thead><tbody>${m.mermas.map(x=>`<tr><td>${esc(x.item)}</td><td>${esc(x.marca||'—')}</td><td>${esc(x.presentacion||'—')}</td><td>${esc(x.unidad)}</td>${v!=='DIA'?`<td class="n">${x.noche?fmt(x.noche,3):'—'}</td>`:''}${v!=='NOCHE'?`<td class="n">${x.dia?fmt(x.dia,3):'—'}</td>`:''}<td class="n"><b>${fmt(x.total,3)}</b></td></tr>`).join('')}</tbody></table></div>`:'<p class="hl-sub">Sin merma registrada.</p>'}</div>
      <div class="hl-card"><div id="hl-rd-graficos" class="hl-rd-graficos"></div></div>
      <div class="hl-card"><h3 style="margin:0 0 8px">Observaciones</h3>${obs}${(m.detalleEnvasado||[]).length?`<p><b>Detalle de envasado:</b><br>${m.detalleEnvasado.map(esc).join('<br>')}</p>`:''}</div>`;
  }
  /* ---------- Resumen de planta (Cubos + Premium + Vasos) ---------- */
  /* 01/01/2027 · Rango (Desde/Hasta) y turno (Ambos / Solo noche / Solo día). S.plFecha = «Hasta»; S.plDesde = «Desde» (vacío = un solo día). */
  const plHasta=()=>S.plFecha||hoy(),plDesde=()=>{const d=S.plDesde||plHasta();return d>plHasta()?plHasta():d;},plMin=()=>sumarDias(hoy(),-(DIAS-1));
  const modeloPl=()=>RD().modeloPlanta({desde:plDesde(),hasta:plHasta(),turno:S.plTurno||'AMBOS',reportes:cache.reportes,dias:S.rDias||14});
  function vistaPlanta(){
    if(!RD()||!RD().modeloPlanta)return '<h1>Resumen de planta</h1><div class="hl-msg e">El resumen de planta no está disponible en esta versión.</div>';
    const f=plHasta(),m=modeloPl();S._plModelo=m;
    const tv=m.turno,verN=tv!=='DIA',verD=tv!=='NOCHE',simple=!m.esRango&&tv==='AMBOS';
    const n2=v=>Number(v||0).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2}),n0=v=>Number(v||0).toLocaleString('es-PE',{maximumFractionDigits:0});
    const kpi=(t,v,s2,c)=>`<div class="hl-kpi"${c?` style="border-top:4px solid ${c}"`:''}><span>${t}</span><b>${v}</b><i>${s2}</i></div>`;
    const COLP={CUBOS:'#2a78d6',PREMIUM:'#6250d6',VASOS:'#1fa3a3'};
    const nd=x=>[verN?'Noche '+n2(x.noche.kg):'',verD?'Día '+n2(x.dia.kg):''].filter(Boolean).join(' · ');
    const kpis=kpi(m.esRango?'Planta · total del rango':'Planta · total del día',n2(m.totalKg)+' kg',nd({noche:{kg:m.nocheKg},dia:{kg:m.diaKg}})+(m.esRango?'<br>Prom./día '+n2(m.promedioDia)+' kg':''),'#0a2745')
      +m.productos.map(p=>kpi(esc(p.nombre),p.id==='VASOS'?n0(p.totalUnidades)+' vasos':n2(p.totalKg)+' kg',p.hayDatos?(p.id==='VASOS'?n2(p.totalKg)+' kg · '+n2(p.jabas)+' jabas':nd(p)):'Sin reporte',COLP[p.id])).join('');
    const u=p=>p.id==='VASOS'?x=>n2(x.kg)+' kg ('+n0(x.unidades)+')':x=>n2(x.kg);
    const extra=p=>simple?m.semana.dias.reduce((s2,d)=>s2+d.porProd[p.id],0):(m.diasConDatos?p.totalKg/m.diasConDatos:0);
    const colExtra=simple?'Semana '+m.semanaNum:'Prom./día';
    const filas=m.productos.map(p=>`<tr><td data-label="Producto"><b>${esc(p.nombre)}</b></td>${verN?`<td class="n" data-label="Noche (kg)">${p.noche.reportes?u(p)(p.noche):'—'}</td>`:''}${verD?`<td class="n" data-label="Día (kg)">${p.dia.reportes?u(p)(p.dia):'—'}</td>`:''}<td class="n" data-label="Total (kg)"><b>${n2(p.totalKg)}</b></td><td class="n" data-label="${esc(colExtra)} (kg)">${n2(extra(p))}</td></tr>`).join('');
    const totExtra=simple?m.semana.total:m.promedioDia;
    const par=m.paradas.length?`<div class="hl-card"><h3>Paradas con minutos (todos los productos)</h3><div style="overflow-x:auto"><table><thead><tr>${m.esRango?'<th>Fecha</th>':''}<th>Producto</th><th>Turno</th><th>Equipo</th><th>Motivo</th><th class="n">Min</th></tr></thead><tbody>${m.paradas.map(p=>`<tr>${m.esRango?`<td>${esc(fechaTxt(p.fecha))}</td>`:''}<td>${esc(PRODUCTOS[p.producto].corto)}</td><td>${esc(p.turno)}</td><td>${esc(p.equipo||'—')}</td><td>${esc(p.motivo)}</td><td class="n">${n0(p.minutos)}</td></tr>`).join('')}</tbody></table></div></div>`:'';
    const diaPorDia=m.esRango?`<div class="hl-card"><h3>Día por día</h3><div style="overflow-x:auto"><table class="hl-ed hl-rd-t"><thead><tr><th>Fecha</th>${verN?`<th class="n">${tv==='NOCHE'?'Noche':'Noche (víspera)'}</th>`:''}${verD?'<th class="n">Día</th>':''}<th class="n">Total</th><th class="n">Cubos</th><th class="n">Premium</th><th class="n">Vasos (kg)</th></tr></thead><tbody>${m.diario.map(d=>`<tr${d.hayDatos?'':' style="color:#8a9aa8"'}><td data-label="Fecha">${esc(d.nombre.slice(0,3))} ${esc(fechaTxt(d.fecha))}</td>${verN?`<td class="n" data-label="Noche">${d.hayDatos?n2(d.nocheKg):'—'}</td>`:''}${verD?`<td class="n" data-label="Día">${d.hayDatos?n2(d.diaKg):'—'}</td>`:''}<td class="n" data-label="Total"><b>${d.hayDatos?n2(d.total):'—'}</b></td><td class="n" data-label="Cubos">${d.porProd.CUBOS?n2(d.porProd.CUBOS):'—'}</td><td class="n" data-label="Premium">${d.porProd.PREMIUM?n2(d.porProd.PREMIUM):'—'}</td><td class="n" data-label="Vasos">${d.porProd.VASOS?n2(d.porProd.VASOS):'—'}</td></tr>`).join('')}
        <tr class="tot"><td><b>TOTAL</b></td>${verN?`<td class="n"><b>${n2(m.nocheKg)}</b></td>`:''}${verD?`<td class="n"><b>${n2(m.diaKg)}</b></td>`:''}<td class="n"><b>${n2(m.totalKg)}</b></td>${m.productos.map(p=>`<td class="n"><b>${n2(p.totalKg)}</b></td>`).join('')}</tr></tbody></table></div></div>`:'';
    const sub=simple?`Los tres productos juntos: la <b>noche del ${esc(fechaTxt(m.fNoche))}</b> más el <b>día del ${esc(fechaTxt(f))}</b>.`
      :`Los tres productos juntos: <b>${esc(m.esRango?'del '+fechaTxt(m.desde)+' al '+fechaTxt(m.hasta):fechaTxt(f))}</b> · <b>${esc(m.turnoTxt)}</b>${m.esRango?' · '+m.numDias+' días de producción ('+m.diasConDatos+' con reportes)':''}.${tv==='NOCHE'?' Cada noche va con la fecha en que empieza.':tv==='AMBOS'?' Cada día de producción = la noche de la víspera más el día.':' Día = Día + Intermedio.'}`;
    const vacio=simple?`No hay reportes de hielo de la noche del ${esc(fechaTxt(m.fNoche))} ni del día del ${esc(fechaTxt(f))}.`:'No hay reportes de hielo en este rango y turno.';
    const atajos=[['hoy','Hoy'],['ayer','Ayer'],['semana','Esta semana'],['7','Últimos 7'],['mes','Este mes']].map(([k,t])=>`<button type="button" class="hl-btn o hl-pl-atajo" onclick="hlPlAtajo('${k}')">${t}</button>`).join('');
    const turnos=[['AMBOS','Ambos'],['NOCHE','Solo noche'],['DIA','Solo día']].map(([k,t])=>`<button type="button" class="hl-btn ${tv===k?'':'o'}" aria-pressed="${tv===k}" onclick="hlPlTurno('${k}')">${t}</button>`).join('');
    return `<h1>Resumen de planta · Hielo</h1><p class="hl-sub">${sub} Todo en kg reales (los vasos también en vasos y jabas).</p>
      ${S.msg?`<div class="hl-msg ${S.msg.tipo==='ok'?'k':'e'}" role="status">${esc(S.msg.texto)}</div>`:''}
      <div class="hl-card"><div class="hl-acc" style="justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:flex-end"><span style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end">
          <label>Desde<input type="date" value="${esc(plDesde())}" min="${esc(plMin())}" max="${esc(f)}" onchange="hlPlDesde(this.value)" aria-label="Desde (día de producción)"></label>
          <label>Hasta<input type="date" value="${esc(f)}" min="${esc(plMin())}" onchange="hlPlFecha(this.value,true)" aria-label="Hasta (día de producción)"></label>
          <span><span style="display:block;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#587087;margin-bottom:4px">Turno</span><span style="display:flex;gap:6px;flex-wrap:wrap" role="group" aria-label="Turno del resumen de planta">${turnos}</span></span>
          ${simple?`<label>Período de la mezcla<select onchange="hlRDDias(this.value)" aria-label="Período de la mezcla de la planta">${[7,14,21].map(n=>`<option value="${n}" ${(S.rDias||14)===n?'selected':''}>Últimos ${n} días</option>`).join('')}</select></label>`:''}</span>
        ${puedeExportar()?`<span style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="hl-btn o" onclick="hlPlImagen()" ${m.hayDatos?'':'disabled'}>Descargar imagen</button><button type="button" class="hl-btn" style="background:#1fa855;border-color:#1fa855;color:#fff" onclick="hlPlCompartir()" ${m.hayDatos?'':'disabled'}>Compartir por WhatsApp</button></span>`:''}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;align-items:center"><span class="hl-sub" style="margin:0">Atajos:</span>${atajos}</div>
        <p class="hl-sub" style="margin:8px 0 0">Se pueden ver hasta ${DIAS-1} días hacia atrás (desde el ${esc(fechaTxt(plMin()))}) y hasta ${RD().RANGO_MAX||62} días de una vez.${m.recortado?' <b>El rango era más largo: se muestran los últimos '+(RD().RANGO_MAX||62)+' días.</b>':''}</p></div>
      ${m.hayDatos?'':`<div class="hl-msg i">${vacio}</div>`}
      <div class="hl-kpis">${kpis}</div>
      <div class="hl-card"><h3>Producción por producto (kg reales)</h3><div style="overflow-x:auto"><table class="hl-ed hl-rd-t"><thead><tr><th>Producto</th>${verN?'<th class="n">Noche</th>':''}${verD?'<th class="n">Día</th>':''}<th class="n">${m.esRango?'Total del rango':'Total del día'}</th><th class="n">${esc(colExtra)}</th></tr></thead><tbody>${filas}
        <tr class="tot"><td><b>PLANTA</b></td>${verN?`<td class="n"><b>${n2(m.nocheKg)}</b></td>`:''}${verD?`<td class="n"><b>${n2(m.diaKg)}</b></td>`:''}<td class="n"><b>${n2(m.totalKg)}</b></td><td class="n"><b>${n2(totExtra)}</b></td></tr></tbody></table></div></div>
      ${diaPorDia}
      <div class="hl-card"><div id="hl-pl-graficos" class="hl-rd-graficos"></div></div>${par}
      ${RD().analisisPlanta?`<div class="hl-card"><h3 style="margin:0 0 4px">¿Qué pasó en la planta?</h3><p class="hl-sub" style="margin:0 0 10px">Hielo en cubos · últimos ${S.rDias||14} días de producción hasta el ${esc(fechaTxt(f))} (noche y día). Las máquinas son las estaciones de envasado; el kg/h sale de las horas anotadas en cada fila de producción.</p>${simple?'':`<label style="display:inline-flex;gap:8px;align-items:center;margin:0 0 10px">Período del análisis<select onchange="hlRDDias(this.value)">${[7,14,21].map(n=>`<option value="${n}" ${(S.rDias||14)===n?'selected':''}>Últimos ${n} días</option>`).join('')}</select></label>`}<div id="hl-pl-analisis" class="hl-rd-graficos"></div></div>`:''}`;
  }
  function pintarGraficosPlanta(){
    const c=document.getElementById('hl-pl-graficos');if(!c||!RD()||!S._plModelo)return;
    try{const g=RD().graficosPlanta(S._plModelo);['semana','mezcla'].forEach(k=>{const w=document.createElement('div');w.className='hl-rd-g';w.appendChild(g[k]);c.appendChild(w);});}
    catch(e){c.innerHTML='<p class="hl-sub">No se pudieron dibujar las gráficas en este navegador.</p>';}    const an=document.getElementById('hl-pl-analisis');if(!an||!RD().graficosAnalisis)return;
    try{const a=RD().analisisPlanta({fecha:plHasta(),reportes:cache.reportes,dias:S.rDias||14,capacidadTurnoKg:config('CUBOS').capacidadTurnoKg});
      RD().graficosAnalisis(a).forEach(x=>{const w=document.createElement('div');w.className='hl-rd-g hl-an';w.dataset.grafico=x.clave;w.appendChild(x.canvas);if(x.texto){const p=document.createElement('p');p.className='hl-an-dato';p.textContent=x.texto;w.appendChild(p);}an.appendChild(w);});}
    catch(e){an.innerHTML='<p class="hl-sub">No se pudo armar el análisis de la planta en este navegador.</p>';}
  }
  /* Un solo día (hlPlFecha(v)) o solo el «Hasta» (hlPlFecha(v,true): si queda antes del «Desde», el rango se vuelve un solo día). */
  window.hlPlFecha=(v,soloHasta)=>{if(!esFecha(v))return;S.plFecha=v;if(!soloHasta||(S.plDesde&&S.plDesde>v))S.plDesde=v;S.msg=null;pintar();};
  window.hlPlDesde=v=>{if(!esFecha(v))return;S.plDesde=v;if(v>plHasta())S.plFecha=v;S.msg=null;pintar();};
  window.hlPlTurno=v=>{S.plTurno=v==='NOCHE'||v==='DIA'?v:'AMBOS';S.msg=null;pintar();};
  window.hlPlAtajo=k=>{const h=hoy();let d=h,a=h;
    if(k==='ayer'){d=a=sumarDias(h,-1);}
    else if(k==='semana'){const dw=new Date(h+'T12:00:00Z').getUTCDay();d=sumarDias(h,-dw);}      // la semana de la planta va de domingo a sábado
    else if(k==='7'){d=sumarDias(h,-6);}
    else if(k==='mes'){d=h.slice(0,8)+'01';}
    if(d<plMin())d=plMin();S.plDesde=d;S.plFecha=a;S.msg=null;pintar();};
  const nombrePl=()=>'Resumen-planta-Hielo-'+(plDesde()<plHasta()?plDesde()+'_a_':'')+plHasta()+(S.plTurno==='NOCHE'?'-noche':S.plTurno==='DIA'?'-dia':'')+'.png';
  window.hlPlImagen=()=>{
    if(sinExportar())return;
    try{RD().imagenPlanta(modeloPl()).toBlob(b=>{if(!b)return mal('No se pudo crear la imagen.');rdBajar(b,nombrePl());ok('Imagen generada.');},'image/png');}
    catch(e){mal('No se pudo generar la imagen: '+((e&&e.message)||e));}
  };
  window.hlPlCompartir=()=>{
    if(sinExportar())return;
    try{
      const m=modeloPl(),texto=RD().resumenTextoPlanta(m),nombre=nombrePl();
      RD().imagenPlanta(m).toBlob(async b=>{
        try{
          if(!b)throw new Error('No se pudo crear la imagen.');
          const archivo=new File([b],nombre,{type:'image/png'}),movil=/Android|iPhone|iPad|iPod/i.test(String(navigator.userAgent||''));
          if(movil&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[archivo]})){
            try{await navigator.share({files:[archivo],text:texto,title:'Resumen de planta de Hielo'});ok('Elige WhatsApp en el menú para enviarlo.');return;}catch(e){if(e&&e.name==='AbortError')return;}
          }
          rdBajar(b,nombre);const w=window.open('https://wa.me/?text='+encodeURIComponent(texto),'_blank','noopener');
          ok(w===null?'Se descargó '+nombre+'. Abre WhatsApp y adjúntalo en el chat.':'Se descargó '+nombre+' y se abrió WhatsApp con el resumen: adjunta el archivo en el chat.');
        }catch(e){mal('No se pudo preparar el envío por WhatsApp: '+((e&&e.message)||e));}
      },'image/png');
    }catch(e){mal('No se pudo preparar el envío por WhatsApp: '+((e&&e.message)||e));}
  };
  function pintarGraficosReporte(){
    const c=document.getElementById('hl-rd-graficos');if(!c||!RD()||!S._rdModelo)return;
    try{const g=RD().graficos(S._rdModelo);['capacidad','presentacion','semana','paradas','control','marcas','mapa'].forEach(k=>{const w=document.createElement('div');w.className='hl-rd-g'+(k==='mapa'?' hl-rd-ancho':'');w.appendChild(g[k]);c.appendChild(w);});}
    catch(e){c.innerHTML='<p class="hl-sub">No se pudieron dibujar las gráficas en este navegador.</p>';}
  }
  window.hlRDTurno=v=>{S.rTurno=v==='NOCHE'||v==='DIA'?v:'AMBOS';S.msg=null;pintar();};
  window.hlRDDias=v=>{S.rDias=[7,14,21].includes(Number(v))?Number(v):14;pintar();};
  window.hlRDFecha=v=>{if(esFecha(v)){S.rFecha=v;S.msg=null;pintar();}};
  const XLSX_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const nombreRD=(f,ext)=>'Reporte-diario-Hielo'+(S.producto==='CUBOS'?'':'-'+S.producto.toLowerCase())+'-'+f+(S.rTurno==='NOCHE'?'-noche':S.rTurno==='DIA'?'-dia':'')+'.'+ext;
  const rdBlobImagen=f=>new Promise((res,rej)=>{RD().imagen(modeloReporte(f)).toBlob(b=>b?res(b):rej(new Error('No se pudo crear la imagen.')),'image/png');});
  async function rdBlobExcel(f){
    const m=modeloReporte(f);
    const ExcelJS=typeof cargarScriptExterno==='function'?await cargarScriptExterno('https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js','ExcelJS'):window.ExcelJS;
    if(!ExcelJS)throw new Error('No se pudo cargar la librería de Excel.');
    const g=RD().graficos(m),imgs={};g.mapa=RD().graficoMapa(m,1200);Object.keys(g).forEach(k=>{imgs[k]={data:g[k].toDataURL('image/png').split(',')[1],w:g[k].width/2,h:g[k].height/2};});
    const wb=RD().construirExcel(ExcelJS,m,imgs);
    if(window.glacialVistaExcel&&window.glacialVistaExcel.conCorrecciones)await window.glacialVistaExcel.conCorrecciones(wb,nombreRD(f,'xlsx'));      // correcciones guardadas (glacial_71)
    const buf=await wb.xlsx.writeBuffer();return new Blob([buf],{type:XLSX_MIME});
  }
  function rdBajar(blob,nombre){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nombre;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}
  window.hlRDExcel=async()=>{
    if(sinExportar())return;
    try{const f=S.rFecha||hoy();rdBajar(await rdBlobExcel(f),nombreRD(f,'xlsx'));ok('Excel generado.');}
    catch(e){mal('No se pudo generar el Excel: '+((e&&e.message)||e));}
  };
  window.hlRDImagen=async()=>{
    if(sinExportar())return;
    try{const f=S.rFecha||hoy();rdBajar(await rdBlobImagen(f),nombreRD(f,'png'));ok('Imagen generada.');}
    catch(e){mal('No se pudo generar la imagen: '+((e&&e.message)||e));}
  };
  /* Compartir por WhatsApp. En el celular abre el menú de compartir del teléfono con el archivo (se elige WhatsApp y el chat).
     En el computador (o si el menú no está disponible) descarga el archivo y abre WhatsApp con el resumen para que se adjunte. */
  window.hlRDCompartir=async tipo=>{
    if(sinExportar())return;
    try{
      const f=S.rFecha||hoy(),img=tipo!=='xlsx',nombre=nombreRD(f,img?'png':'xlsx'),texto=RD().resumenTexto(modeloReporte(f));
      const blob=img?await rdBlobImagen(f):await rdBlobExcel(f),archivo=new File([blob],nombre,{type:blob.type||(img?'image/png':XLSX_MIME)});
      const movil=/Android|iPhone|iPad|iPod/i.test(String(navigator.userAgent||''));
      if(movil&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[archivo]})){
        try{await navigator.share({files:[archivo],text:texto,title:'Reporte diario de Hielo'});ok('Elige WhatsApp en el menú para enviarlo.');return;}
        catch(e){if(e&&e.name==='AbortError')return;}   // si el menú falla, se descarga
      }
      rdBajar(blob,nombre);
      const w=window.open('https://wa.me/?text='+encodeURIComponent(texto),'_blank','noopener');
      ok(w===null?'Se descargó '+nombre+'. Abre WhatsApp y adjúntalo en el chat.':'Se descargó '+nombre+' y se abrió WhatsApp con el resumen: adjunta el archivo en el chat.');
    }catch(e){mal('No se pudo preparar el envío por WhatsApp: '+((e&&e.message)||e));}
  };
  /** Selector de producto (Cubos · Premium · Vasos): todas las pantallas muestran el producto elegido. */
  function selectorProducto(){
    return `<div class="hl-prod" role="group" aria-label="Producto de hielo">${IDS_PRODUCTO.map(id=>`<button type="button" class="${S.producto===id?'act':''}" aria-pressed="${S.producto===id}" onclick="hlProducto('${id}')">${esc(PRODUCTOS[id].nombre)}</button>`).join('')}</div>`;
  }
  function pintar(){
    const r=raiz();
    const MENU=[['inicio','Inicio'],['registro','Nuevo registro'],['avance','Avance y cierre'],['conteo','Conteo de máquinas'],['reporte','Reporte diario'],['planta','Resumen de planta'],['historial','Historial'],['programacion','Programación'],['config','Configuración']];
    const conConteo=S.producto==='CUBOS'&&!!window.glacialHieloConteo;    // el conteo de máquinas es solo de Hielo en cubos
    if(S.vista==='conteo'&&!conConteo)S.vista='inicio';
    const GRUPOS=[['Día a día',['inicio','registro','avance'].concat(conConteo?['conteo']:[])],['Reportes',['reporte','planta','historial']],['Gestión',['programacion','config']]];
    const cuerpo={inicio:vistaInicio,registro:vistaRegistro,avance:vistaAvance,conteo:vistaConteo,reporte:vistaReporteDiario,planta:vistaPlanta,historial:vistaHistorial,programacion:vistaProgramacion,config:vistaConfig}[S.vista]||vistaInicio;
    const y=r.scrollTop;
    const IC={producto:'<path d="M4 8l8-4 8 4-8 4-8-4Z"/><path d="M4 12l8 4 8-4M4 16l8 4 8-4"/>',planta:'<path d="M4 20V9M10 20V4M16 20v-8M22 20H2"/><path d="M3 7l5-4 5 3 7-4"/>',reporte:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',inicio:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',registro:'<path d="M12 5v14M5 12h14"/>',conteo:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2"/>',avance:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',historial:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',programacion:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',config:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',volver:'<path d="M15 6l-6 6 6 6"/>'};
    const ico=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]||''}</svg>`;
    const titulo=(MENU.find(x=>x[0]===S.vista)||MENU[0])[1];
    r.classList.toggle('hl-menu-abierto',!!S.menu);
    r.innerHTML=`${estilos()}<div class="hl-app${S.menu?' hl-abierto':''}"><header class="hl-top"><button type="button" class="hl-hamb" aria-label="${S.menu?'Cerrar':'Abrir'} menú de Hielo" aria-controls="hl-menu" aria-expanded="${S.menu?'true':'false'}" onclick="hlMenu()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><div class="hl-top-t"><b aria-hidden="true">❄</b><strong>GLACIAL · HIELO</strong><small>${esc(titulo)}</small></div></header>
      <button type="button" class="hl-fondo" aria-label="Cerrar menú" tabindex="-1" onclick="hlMenu(false)"></button><nav class="hl-side" id="hl-menu" aria-label="Menú de Hielo"><div class="hl-marca"><b aria-hidden="true">❄</b><div><h2>GLACIAL · HIELO</h2><small>Reporte Hielo</small></div></div>
      ${GRUPOS.map(([et,ks],g)=>`${g?'<div class="hl-sep"></div>':''}<small class="hl-menu-et">${et}</small>${ks.map(k=>`<button type="button" class="${S.vista===k?'act':''}" ${S.vista===k?'aria-current="page"':''} onclick="hlVista('${k}')">${ico(k)}<span>${(MENU.find(x=>x[0]===k)||[])[1]}</span></button>`).join('')}`).join('')}
      <div class="hl-sep"></div><button type="button" onclick="hlSalir()">${ico('volver')}<span>Volver a Reporte Agua</span></button></nav>
      <main class="hl-main">${window.glacialSupervisorTurno?window.glacialSupervisorTurno.htmlBarraHielo():''}${S.vista==='planta'?'':selectorProducto()}${aviso()}${cuerpo()}</main></div>${S.borrar?modalBorrar():''}`;
    r.scrollTop=y;
    if(S.vista==='reporte')pintarGraficosReporte();
    if(S.vista==='planta')pintarGraficosPlanta();
  }
  /* ---------- acciones ---------- */
  const ok=t=>{S.msg={tipo:'ok',texto:t};pintar();};
  const mal=e=>{S.msg={tipo:'error',texto:String(e&&e.message||e)};pintar();};
  window.hlMenu=abrir=>{S.menu=abrir===undefined?!S.menu:!!abrir;pintar();if(S.menu)setTimeout(()=>{const b=document.querySelector('#hl-menu button');if(b)b.focus();},30);else{const h=document.querySelector('.hl-hamb');if(h)h.focus();}};
  if(typeof document.addEventListener==='function')document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.borrar&&visible()){window.hlBorrarCancelar();return;}if(e.key==='Escape'&&S.menu&&visible())window.hlMenu(false);});
  window.hlVista=v=>{S.vista=v;S.menu=false;S.msg=null;if(v==='programacion')S.pItems=null;pintar();
    if(v==='avance')releerReportes().then(ok=>{if(ok&&S.vista==='avance')pintar();});};
  window.hlSet=(k,v)=>{S[k]=v;S.msg=null;pintar();};
  window.hlProducto=id=>{
    if(!esProducto(id))return;
    if(id===S.producto){if(S.vista==='planta'){S.vista='inicio';S.menu=false;pintar();}else if(S.menu){S.menu=false;pintar();}return;}
    if(S.vista==='planta')S.vista='inicio';S.menu=false;
    if(temporizador){clearTimeout(temporizador);temporizador=null;if(S.ed&&puedeRegistrar()&&S.ed.estado!=='FINALIZADO')window.hlGuardar('GUARDAR',true);}   // lo que se estaba escribiendo se guarda antes de cambiar
    S.producto=id;S.ed=null;S.pItems=null;S.msg=null;S.hMarca='';
    try{localStorage.setItem('glacial-hielo-producto',id);}catch(_){/* sin almacenamiento: vale para esta sesión */}
    pintar();
  };
  window.hlAbrir=(f,t)=>{S.avisoRespaldo=null;abrirEdicion(f,t);S.vista='registro';S.msg=S.avisoRespaldo||null;S.avisoRespaldo=null;pintar();};
  window.hlCambiarTurno=(f,t)=>{
    if(S.ed&&temporizador){clearTimeout(temporizador);temporizador=null;}
    S.avisoRespaldo=null;abrirEdicion(f||S.ed.fecha,t||S.ed.turno);S.msg=S.avisoRespaldo||null;S.avisoRespaldo=null;pintar();
  };
  function cambio(rehacer){
    S.cambios=(S.cambios||0)+1;S.pendiente=true;respaldar();
    if(!S.reintento)S.guardado='Cambios sin guardar';pintarEstadoGuardado();
    if(rehacer)pintar();else actualizarTotales();
    // guardado automático del borrador (no finaliza)
    if(puedeRegistrar()&&S.ed&&S.ed.estado!=='FINALIZADO'){clearTimeout(temporizador);temporizador=setTimeout(()=>{temporizador=null;window.hlGuardar('GUARDAR',true);},2500);}
  }
  function actualizarTotales(){
    const r=S.ed;if(!r)return;const t=totales([r]);
    r.produccion.forEach((p,i)=>{const e=document.getElementById('hl-kg-'+i);if(e)e.value=fmt(num(p.bolsas)*kgDe(p.presentacion),1);});
    aplicarLotes(r);r.produccion.forEach((p,i)=>{const e=document.getElementById('hl-lote-'+i);if(e){const L=loteDeFila(r,p);e.value=L.manual?e.value:L.lote;e.title=L.lote?'Lote automático: turno + marca + máquina + semana + día juliano':L.motivo;}
      const v=document.getElementById('hl-vence-'+i);if(v){const V=venceDeFila(r,p);if(!V.manual)v.value=V.vence;}});
    const hp=document.getElementById('hl-pers');if(hp){const K=controlPersonal(r);hp.className='hl-msg '+K.clase;hp.textContent=K.texto;}
    const hh=document.getElementById('hl-horas');if(hh){const H=controlHoras(r,config()),hay=(r.produccion||[]).some(p=>num(p.bolsas)>0);hh.className=hay?'hl-msg '+H.clase:'';hh.setAttribute('role','status');hh.style.marginTop=hay?'8px':'';hh.textContent=hay?H.texto:'';}
    const e=document.getElementById('hl-tot');if(e)e.innerHTML=txtUnidades(t)+` · <b>${fmt(t.kg,1)} kg</b>`+(PR().unidadesPorJaba?' · '+fmt(t.bolsas/PR().unidadesPorJaba,2)+' jabas':'');
  }
  window.hlDato=(k,v)=>{if(!S.ed)return;S.ed[k]=v;cambio(false);};
  window.hlCampo=(lista,i,k,v)=>{if(!S.ed||!S.ed[lista][i])return;
    if(lista==='produccion'&&k==='bolsa'&&!exigeBolsa(S.ed[lista][i].marca)&&texto(v).toLowerCase()===texto(S.ed[lista][i].marca).toLowerCase())v='';      // la bolsa de la propia marca no se anota (salvo San Fernando, 16/12/2026)
    S.ed[lista][i][k]=v;
    if(lista==='produccion'&&k==='marca'&&!exigeBolsa(v)&&texto(S.ed[lista][i].bolsa).toLowerCase()===texto(v).toLowerCase())S.ed[lista][i].bolsa='';if(lista==='produccion'&&k==='presentacion'&&S.ed[lista][i].marca&&!marcasDe(config(),v).includes(S.ed[lista][i].marca))S.ed[lista][i].marca='';cambio(k==='presentacion'||k==='motivo'||(lista==='produccion'&&(k==='marca'||(k==='bolsa'&&exigeBolsa(S.ed[lista][i].marca)))));};
  window.hlAgregar=lista=>{if(!S.ed)return;const c=config();
    S.ed[lista].push(lista==='produccion'?{marca:'',presentacion:c.presentaciones[0]||'',estacion:'',lote:'',bolsas:'',horas:'',vence:''}:lista==='paradas'?{inicio:'',equipo:'',motivo:'',minutos:'',nota:''}:{item:c.mermas[0]||'',marca:(()=>{const ms=[...new Set((S.ed.produccion||[]).map(p=>texto(p.marca)).filter(Boolean))];return ms.length===1?ms[0]:'';})(),presentacion:(()=>{const ps=[...new Set((S.ed.produccion||[]).map(p=>texto(p.presentacion)).filter(Boolean))];return ps.length===1?ps[0]:(c.presentaciones||[]).length===1?c.presentaciones[0]:'';})(),cantidad:'',unidad:'UND'});cambio(true);};
  window.hlQuitar=(lista,i)=>{if(!S.ed)return;S.ed[lista].splice(i,1);cambio(true);};
  /* Los guardados van DE A UNO: con la base lenta, un guardado automático podía salir mientras el anterior seguía en curso, con la versión
     vieja, y chocar consigo mismo («cambió mientras se guardaba», 10 y 11/11/2026). Si hay uno en curso, el automático queda pendiente y
     sale al terminar; Guardar / Finalizar esperan a que termine. */
  let guardandoAhora=null,repetirAuto=false;
  /* Estado del guardado en pantalla: el rótulo junto al título y, si hay algo sin guardar que falló, una barra roja fija abajo. */
  function pintarEstadoGuardado(){
    const g=document.getElementById('hl-guardado');
    const falla=!!S.reintento&&S.pendiente;
    if(g){g.textContent=S.guardado||'Sin guardar';g.className='hl-pill '+(falla?'hl-mal':'hl-gr');g.style.background=falla?'#fdecec':'';g.style.color=falla?'#8a1f1f':'';}
    let barra=document.getElementById('hl-nosave');
    const ver=falla&&visible();
    if(ver&&!barra){barra=document.createElement('div');barra.id='hl-nosave';barra.setAttribute('role','alert');
      barra.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#b42318;color:#fff;font-weight:700;padding:10px max(16px,env(safe-area-inset-left,0px)) calc(10px + env(safe-area-inset-bottom,0px));text-align:center;font-size:14px';
      document.body.appendChild(barra);}
    if(barra){if(ver)barra.textContent='⚠ NO GUARDADO · '+(S.reintentoTxt||'reintentando…')+' No cierres ni recargues la app.';else barra.remove();}
  }
  function programarReintento(e){
    S.fallos=(S.fallos||0)+1;
    const seg=Math.min(60,15*Math.pow(2,S.fallos-1));
    clearTimeout(S.reintento);
    S.reintento=setTimeout(()=>{S.reintento=null;if(S.ed&&S.pendiente&&S.ed.estado!=='FINALIZADO'&&puedeRegistrar())window.hlGuardar('GUARDAR',true);else pintarEstadoGuardado();},seg*1000);
    S.reintentoTxt='se reintenta solo en '+seg+' s.';
    S.guardado='No se guardó · se reintenta en '+seg+' s';
    console.warn('GLACIAL · Hielo: no se guardó, se reintenta en '+seg+' s:',e&&e.message||e);
    pintarEstadoGuardado();
  }
  function limpiarReintento(){clearTimeout(S.reintento);S.reintento=null;S.fallos=0;S.reintentoTxt='';}
  if(typeof window!=='undefined'&&window.addEventListener){
    // Al volver la conexión, se reintenta enseguida.
    window.addEventListener('online',()=>{if(S.ed&&S.pendiente&&S.reintento){clearTimeout(S.reintento);S.reintento=null;window.hlGuardar('GUARDAR',true);}});
    // Cerrar o recargar con cambios sin guardar: el navegador pregunta (lo escrito igual queda copiado en el equipo).
    window.addEventListener('beforeunload',ev=>{if(S.ed&&S.pendiente&&S.ed.estado!=='FINALIZADO'){ev.preventDefault();ev.returnValue='';}});
  }
  window.hlGuardar=async(accion,auto)=>{
    if(!S.ed)return;
    if(accion!=='GUARDAR'&&temporizador){clearTimeout(temporizador);temporizador=null;}
    if(guardandoAhora){
      if(auto){repetirAuto=true;return;}
      try{await guardandoAhora;}catch(_){/* el anterior ya informó su error */}
    }
    let fin;guardandoAhora=new Promise(res=>{fin=res;});
    const cambiosAntes=S.cambios||0,edAntes=S.ed;
    try{
      aplicarLotes(S.ed);      // lote automático al día con marca, estación, turno y fecha
      const doc=await guardarReporte(S.ed,accion);
      const enPantalla=S.ed;
      if(enPantalla&&enPantalla.fecha===doc.fecha&&enPantalla.turno===doc.turno){enPantalla.rev=doc.rev;enPantalla.estado=doc.estado;enPantalla.historial=doc.historial;}
      // Confirmado por el servidor: si no hubo cambios mientras se guardaba, la copia del equipo ya no hace falta; si los hubo, se actualiza su versión.
      limpiarReintento();
      if(S.ed===edAntes&&(S.cambios||0)===cambiosAntes){S.pendiente=false;borrarRespaldo(doc.id);}else if(S.ed===edAntes)respaldar();
      if(doc.estado==='FINALIZADO')borrarRespaldo(doc.id);
      const h=new Date(doc.actualizadoEn);S.guardado=(S.pendiente?'Cambios sin guardar · último guardado ':'Guardado ')+String(h.getHours()).padStart(2,'0')+':'+String(h.getMinutes()).padStart(2,'0');
      if(auto){pintarEstadoGuardado();return;}
      if(accion==='FINALIZAR'){S.aFecha=doc.fecha;S.aTurno=doc.turno==='NOCHE'?'NOCHE':'DI';}
      ok(accion==='FINALIZAR'?'Reporte finalizado. En «Avance y cierre» ya sale como CIERRE.':'Reporte guardado.');
    }catch(e){
      if(e&&e.codigo==='CONFLICTO'&&S.ed){limpiarReintento();borrarRespaldo(idReporte(S.ed.fecha,S.ed.turno,productoDe(S.ed)));abrirEdicion(S.ed.fecha,S.ed.turno);}
      // Falla del servidor o de la red (no un error de datos ni de permiso): queda copiado en el equipo y se reintenta solo.
      const deRed=!(e&&e.codigo==='CONFLICTO')&&accion==='GUARDAR'&&S.ed&&S.pendiente&&!/permiso|finalizado|Escribe|obligatori/i.test(String(e&&e.message||e));
      if(deRed)programarReintento(e);
      if(auto){if(!deRed){S.guardado='No se guardó: '+String(e&&e.message||e);pintarEstadoGuardado();}if(e&&e.codigo==='CONFLICTO')mal(e);return;}
      mal(deRed?new Error('No se pudo guardar (el servidor está lento o sin conexión). Lo escrito quedó copiado en este equipo y se vuelve a intentar solo. No cierres la app.'):e);
    }finally{
      guardandoAhora=null;fin();
      // cambios hechos mientras se guardaba: un guardado automático más, ya con la versión nueva
      if(repetirAuto){repetirAuto=false;if(S.ed&&S.ed.estado!=='FINALIZADO'&&puedeRegistrar())setTimeout(()=>window.hlGuardar('GUARDAR',true),0);}
    }
  };
  window.hlReabrir=async()=>{
    const m=typeof prompt==='function'?prompt('Motivo para reabrir el reporte (mínimo 5 caracteres):'):'';
    if(m===null)return;if(String(m||'').trim().length<5)return mal('Escribe el motivo (mínimo 5 caracteres).');
    try{const doc=await guardarReporte(S.ed,'REABRIR',m);S.ed.rev=doc.rev;S.ed.estado=doc.estado;ok('Reporte reabierto.');}catch(e){mal(e);}
  };
  window.hlBorrarPedir=id=>{if(!puedeBorrar())return mal('Solo el Administrador puede borrar reportes de hielo.');if(!cache.reportes.some(x=>x&&x.id===id))return mal('El reporte ya no existe.');
    S.borrar={id,motivo:'',enCurso:false};S.msg=null;pintar();setTimeout(()=>{const m=document.getElementById('hl-bmotivo');if(m)m.focus();},30);};
  window.hlBorrarMotivo=v=>{if(!S.borrar)return;S.borrar.motivo=v;const b=document.getElementById('hl-bok');if(b)b.disabled=texto(v).length<5||S.borrar.enCurso;};
  window.hlBorrarCancelar=()=>{if(S.borrar&&S.borrar.enCurso)return;S.borrar=null;pintar();};
  window.hlBorrarConfirmar=async()=>{
    const B=S.borrar;if(!B||B.enCurso)return;if(texto(B.motivo).length<5)return;
    B.enCurso=true;pintar();
    const r=cache.reportes.find(x=>x&&x.id===B.id);
    try{await borrarReporte(B.id,B.motivo);S.borrar=null;
      if(S.ed&&idReporte(S.ed.fecha,S.ed.turno,productoDe(S.ed))===B.id){S.ed=null;S.vista='historial';}
      ok('Reporte borrado'+(r?' ('+fechaTxt(r.fecha)+' · '+r.turno+')':'')+'. Quedó una copia con el motivo.');}
    catch(e){S.borrar=null;mal(e);}
  };
  window.hlPSel=(f,t)=>{S.pFecha=f||S.pFecha||hoy();S.pTurno=t||S.pTurno||(turnoAhora()==='NOCHE'?'NOCHE':'DÍA');S.pItems=null;S.pSucio=false;S.vista='programacion';S.msg=null;pintar();};
  window.hlPDia=n=>hlPSel(sumarDias(S.pFecha||hoy(),n),null);
  window.hlPItem=(k,campo,v,sinPintar)=>{if(!S.pItems||!S.pItems[k])return;S.pItems[k][campo]=v;S.pSucio=true;if(campo==='presentacion'&&S.pItems[k].marca&&!marcasDe(config(),v).includes(S.pItems[k].marca))S.pItems[k].marca='';if(!sinPintar)pintar();};
  window.hlPAgregar=pr=>{const c=config();S.pItems.push({marca:'',presentacion:pr||c.presentaciones[0]||'',bolsas:''});S.pSucio=true;pintar();};
  window.hlPQuitar=k=>{S.pItems.splice(k,1);S.pSucio=true;pintar();};
  /* Copia la programación del mismo turno del día anterior (se revisa y se guarda). */
  window.hlPCopiar=()=>{const f=S.pFecha||hoy(),t=S.pTurno||'DÍA',ant=cache.programacion.find(p=>p.id===idReporte(sumarDias(f,-1),t,S.producto));
    if(!ant||!(ant.items||[]).length){mal('No hay programación del turno '+(TURNO_ETQ[t]||t).toLowerCase()+' del '+fechaTxt(sumarDias(f,-1))+'.');return;}
    S.pItems=JSON.parse(JSON.stringify(ant.items));S.pSucio=true;S.msg=null;pintar();};
  window.hlPGuardar=async()=>{try{await guardarProgramacion(S.pFecha||hoy(),S.pTurno||'DÍA',S.pItems,S.pRev,S.producto);S.pItems=null;S.pSucio=false;ok('Programación guardada.');}catch(e){S.pItems=null;S.pSucio=false;mal(e);}};
  window.hlGuardarConfig=async()=>{
    const v=id=>((document.getElementById(id)||{}).value||'').split('\n');
    const mapa=atributo=>{const o={};document.querySelectorAll('['+atributo+']').forEach(i=>{o[i.getAttribute(atributo)]=i.value;});return o;};
    try{await guardarConfig({marcas:v('hl-c-marcas'),presentaciones:v('hl-c-pres'),estaciones:v('hl-c-estaciones'),equipos:v('hl-c-equipos'),motivos:v('hl-c-motivos'),mermas:v('hl-c-mermas'),
      pesos:mapa('data-hl-peso'),pesosNeto:mapa('data-hl-neto'),bolsasPorPaleta:mapa('data-hl-paleta'),capacidadTurnoKg:(document.getElementById('hl-c-capacidad')||{}).value,unidadesPorJaba:(document.getElementById('hl-c-jaba')||{}).value,vidaUtilMeses:(document.getElementById('hl-c-vida')||{}).value,refrigerioHoras:(document.getElementById('hl-c-refri')||{}).value},S.producto);ok('Configuración guardada.');}catch(e){mal(e);}
  };
  window.hlExcel=async()=>{
    if(sinExportar())return;
    try{
      const lista=filtradosHistorial();
      const ExcelJS=typeof cargarScriptExterno==='function'?await cargarScriptExterno('https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js','ExcelJS'):window.ExcelJS;
      if(!ExcelJS)throw new Error('No se pudo cargar la librería de Excel.');
      const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Hielo',{views:[{state:'frozen',ySplit:3}]});
      const COL=['Fecha','Turno','Supervisor','Marca','Presentación','Lote','Bolsas','Kg','Paradas del turno (min)','Estado','Bolsa usada','Nota'];
      ws.addRow(['GLACIAL · Historial de producción de hielo']).font={bold:true,size:14};
      ws.addRow([`${lista.length} reportes · generado ${new Date().toLocaleString('es-PE')}`]);
      const cab=ws.addRow(COL);cab.font={bold:true,color:{argb:'FFFFFFFF'}};cab.eachCell(c=>{c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF0B2A4A'}};});
      const filas=filasExcel(lista);filas.forEach(f=>ws.addRow(f));
      ws.addRow(['Total','','','','','',filas.reduce((s,f)=>s+f[6],0),Math.round(filas.reduce((s,f)=>s+f[7],0)*100)/100]).font={bold:true};
      [12,12,22,16,14,14,10,10,12,12,14,30].forEach((w,i)=>{ws.getColumn(i+1).width=w;});
      ws.autoFilter={from:{row:3,column:1},to:{row:3,column:COL.length}};
      const buf=await wb.xlsx.writeBuffer();const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download='Historial-Hielo.xlsx';
      document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
    }catch(e){mal('No se pudo generar el Excel: '+((e&&e.message)||e));}
  };
  function abrir(prod){
    if(!puedeVer()){alert('No tienes permiso para ver Hielo. Pídelo a un Administrador.');return;}
    const sel=document.getElementById('report-select-screen'),app=document.getElementById('app-screen');
    S.desdeAgua=!!(app&&app.style.display!=='none'&&getComputedStyle(app).display!=='none');      // se abrió con el botón del Reporte Agua
    if(sel)sel.style.display='none';if(app)app.style.display='none';
    if(esProducto(prod)){S.producto=prod;S.productoElegido=true;S.ed=null;S.pItems=null;if(S.vista==='planta')S.vista='inicio';try{localStorage.setItem('glacial-hielo-producto',prod);}catch(_){/* sin almacenamiento */}}      // «Hielo Premium» / «Hielo en vasos» de la pantalla de módulos abren directo ese producto
    else try{const g=localStorage.getItem('glacial-hielo-producto');if(esProducto(g)&&!S.productoElegido){S.producto=g;S.productoElegido=true;}}catch(_){/* sin almacenamiento */}
    raiz().style.display='block';escuchar();if(!S.fecha)S.fecha=hoy();pintar();
  }
  window.hlSalir=()=>{
    if(temporizador){clearTimeout(temporizador);temporizador=null;window.hlGuardar('GUARDAR',true);}
    S.menu=false;raiz().classList.remove('hl-menu-abierto');raiz().style.display='none';
    const app=document.getElementById('app-screen'),sel=document.getElementById('report-select-screen');
    if(S.desdeAgua&&app){app.style.display='block';if(typeof renderMain==='function')try{renderMain();}catch(_){/* vuelve igual */}}
    else if(sel)sel.style.display='flex';
  };
  // La tarjeta «Reporte Hielo» de la pantalla de selección abre esta página (antes mostraba «en desarrollo», 03-auth.js).
  window.goReporteHielo=abrir;
  if(window.glacialCierresSesion)window.glacialCierresSesion.push(()=>{detener();cache.reportes=[];cache.programacion=[];cache.config=null;S.ed=null;const r=document.getElementById('hielo-screen');if(r){r.style.display='none';r.innerHTML='';}});
  window.glacialHieloUI={abrir,pintar,S};
})();
