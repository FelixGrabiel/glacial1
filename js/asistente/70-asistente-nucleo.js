/* =============================================================
   GLACIAL · ASISTENTE DE PRODUCCIÓN — NÚCLEO DE CÁLCULO (puro, sin Firestore ni pantalla)
   -------------------------------------------------------------
   Diseño y diagnóstico: docs/asistente/asistente-produccion.md.
   · Cuadro = combinación programada (o producida) del bloque: fecha|bloque|línea|marca|presentación. Se une al cuadro del reporte
     diario por marca + presentación (como 35-autollenado-registro.js) para tomar lote, horas, paradas y producción efectiva.
   · Producido: cierre (cuadro.produccion.efectiva) si el reporte está FINALIZADO; si no, Paletas al corte. Nunca se suman.
   · Factores: SOLO del catálogo (apFactores) con vigencia; el más específico gana (marca+presentación > presentación > marca > línea).
     Sin factor → «Pendiente de configurar» (nunca un valor por defecto). consumo teórico = producido ÷ cantidadBase × factor
     (base UND) o paletas ÷ cantidadBase × factor (base PALETA).
   · Stock en Producción = último CONTEO + movimientos posteriores (libro inmutable). Material observado/dañado no es disponible.
   · Reservas DERIVADAS (requerimiento pendiente de cuadros abiertos), nunca guardadas → recalcular no duplica.
   · Conciliación: real = saldo inicial + entregado + transf. entrada − transf. salida − devuelto − saldo final;
     desviación = real − teórico; por revisar = desviación − merma validada (no se convierte en merma).
   · Nunca se suman unidades distintas (kg, UND, cajas…): todo se agrupa por material + unidad.
   ============================================================= */
(function instalarAsistenteNucleo(global){
  'use strict';

  const LINEAS=[
    {codigo:'PET1',nombre:'PET1',unidad:'UND',color:'0E7CC1'},
    {codigo:'PET2',nombre:'PET2',unidad:'UND',color:'1497A8'},
    {codigo:'B7L',nombre:'B7L',unidad:'UND',color:'1D7A4C'},
    {codigo:'C20L',nombre:'CAJAS 20L',unidad:'cajas',color:'B26A00'},
    {codigo:'B20L',nombre:'B20L',unidad:'UND',color:'6B4FA0'}
  ];
  const lineaInfo=c=>LINEAS.find(l=>l.codigo===c)||{codigo:c,nombre:String(c||''),unidad:'UND',color:'0E7CC1'};
  /* Acepta el código o cualquier nombre visible conocido («PET 1», «CAJAS 20L», «Cajas 20 L», «C20L»…). */
  function codigoLinea(v){
    const s=String(v||'').toUpperCase().replace(/\s+/g,'');
    if(/^CAJAS?20L$|^C20L$/.test(s))return 'C20L';
    const l=LINEAS.find(x=>x.codigo===s);return l?l.codigo:'';
  }

  const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};
  /* Redondeo sin residuos de coma flotante (evita -0.00). */
  function red(v,dec){
    if(v===null||v===undefined||v==='')return null;
    const n=Number(v);if(!Number.isFinite(n))return null;
    const f=Math.pow(10,dec===undefined?4:dec);
    const r=Math.round((n+(n>=0?1:-1)*Number.EPSILON)*f)/f;
    return Object.is(r,-0)||Math.abs(r)<1/f/2?0:r;
  }
  const norm=v=>String(v??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase()
    .replace(/(\d)\s*(litros?|lts?)(?![a-z])/g,'$1l').replace(/\s+/g,' ').trim();
  const bloqueDe=t=>String(t||'').toUpperCase().includes('NOCHE')?'NOCHE':'DIA';
  const turnosDeBloque=b=>bloqueDe(b)==='NOCHE'?['NOCHE']:['DÍA','INTERMEDIO'];
  const claveCuadro=(fecha,bloque,linea,marca,presentacion)=>[fecha,bloqueDe(bloque),linea,norm(marca),norm(presentacion)].join('|');

  /* ---------- catálogo de insumos ---------- */
  const TIPOS_INSUMO=['preforma','tapa','carton','polietileno','stretch','etiqueta','asa','bolsa','otro'];
  const UNIDADES=['UND','kg','caja','plancha','rollo','millar','paquete'];
  function validarInsumo(i){
    const e=[];
    if(!/^[A-Z0-9_]{2,40}$/.test(String(i&&i.codigo||'')))e.push('Código: 2 a 40 caracteres en MAYÚSCULAS, números o «_».');
    if(!String(i&&i.nombre||'').trim())e.push('Indica el nombre del insumo.');
    if(!UNIDADES.includes(i&&i.unidad))e.push('Elige la unidad del insumo.');
    if(!TIPOS_INSUMO.includes(i&&i.tipo))e.push('Elige el tipo de insumo.');
    return e;
  }

  /* ---------- factores de consumo ---------- */
  const fechaOk=f=>/^\d{4}-\d{2}-\d{2}$/.test(String(f||''));
  function validarFactor(f){
    const e=[];
    if(!f||!String(f.insumo||'').trim())e.push('Indica el insumo.');
    if(!f||!codigoLinea(f.linea))e.push('Elige la línea del factor.');
    if(!f||!['UND','PALETA'].includes(f.base))e.push('Elige la base del factor: por unidad producida (UND) o por paleta.');
    if(!f||!(Number(f.cantidadBase)>0))e.push('La cantidad base debe ser mayor que 0.');
    if(!f||!Number.isFinite(Number(f.factor))||Number(f.factor)<0)e.push('El factor debe ser un número ≥ 0.');
    if(!f||!fechaOk(f.vigenteDesde))e.push('Indica desde qué fecha rige el factor.');
    if(f&&f.vigenteHasta&&(!fechaOk(f.vigenteHasta)||f.vigenteHasta<f.vigenteDesde))e.push('«Vigente hasta» debe ser una fecha posterior a «Vigente desde».');
    return e;
  }
  const vigenteEn=(f,fecha)=>f&&f.activo!==false&&String(f.vigenteDesde||'')<=fecha&&(!f.vigenteHasta||fecha<=f.vigenteHasta);
  const especificidad=f=>(f.marca&&f.marca!=='*'?2:0)+(f.presentacion&&f.presentacion!=='*'?1:0)+(f.presentacion&&f.presentacion!=='*'&&f.marca&&f.marca!=='*'?1:0);
  /* Factor vigente para (insumo, línea, marca, presentación, fecha). → {factor} | {error:'SIN_FACTOR'|'AMBIGUO', candidatos} */
  function factorVigente(factores,q){
    const cand=(factores||[]).filter(f=>f&&f.insumo===q.insumo&&codigoLinea(f.linea)===codigoLinea(q.linea)&&vigenteEn(f,q.fecha)
      &&(!f.marca||f.marca==='*'||norm(f.marca)===norm(q.marca))
      &&(!f.presentacion||f.presentacion==='*'||norm(f.presentacion)===norm(q.presentacion)));
    if(!cand.length)return {error:'SIN_FACTOR'};
    const max=Math.max(...cand.map(especificidad));
    const top=cand.filter(f=>especificidad(f)===max);
    if(top.length>1){
      // Dos vigentes con la misma especificidad: gana la vigencia más reciente; si empatan, es ambiguo (se avisa, no se elige al azar).
      top.sort((a,b)=>String(b.vigenteDesde).localeCompare(String(a.vigenteDesde)));
      if(top[0].vigenteDesde===top[1].vigenteDesde)return {error:'AMBIGUO',candidatos:top};
    }
    return {factor:top[0]};
  }
  /* Consumo teórico de un insumo para lo producido. null si no hay base de cálculo (sin unidades por paleta). */
  function teorico(producido,unidadesPorPaleta,f){
    if(!f)return null;
    const base=Number(f.cantidadBase)||1,fac=Number(f.factor)||0;
    if(f.base==='PALETA'){
      if(!(Number(unidadesPorPaleta)>0))return null;
      return red(num(producido)/Number(unidadesPorPaleta)/base*fac,4);
    }
    return red(num(producido)/base*fac,4);
  }

  /* ---------- cuadros del bloque (desde Programación + reporte diario + Paletas) ---------- */
  /* entrada: {fecha, bloque, programaciones, records, produccionAlCorte(linea,fecha,turnos,marca,presentacion) → {valor,encontrada},
     unidadesPorPaleta(linea,marca,presentacion), lineas} */
  /* Reportes que cuentan en un turno (03/12/2026): por línea, los FINALIZADOS (o reabiertos) si hay; si no, el más reciente.
     Un turno puede tener 2 reportes finalizados (PET2 01/12: Scala y Fontlife) y copias «en registro» que no deben sumar. */
  const esFinal=r=>['FINALIZADO','REABIERTO'].includes(String(r&&r.estadoRegistro||''));
  /* 03/12/2026 (datos reales): un turno puede tener reportes finalizados REPETIDOS (B7L 02/12: 4 finalizados con Aro, Scala y Bells
     repetidos) → cada producto cuenta UNA vez: se toma la versión más reciente; otra con la misma marca y presentación es repetida si
     su horario se cruza o tiene la misma producción. Sin finalizados: el más reciente CON producción (no la copia vacía). */
  const minDe=h=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(h||''));return m?(+m[1])*60+(+m[2]):null;};
  const rangoDe=c=>{const a=minDe(c&&c.horaInicio),b=minDe(c&&c.horaFin);if(a===null||b===null)return null;return [a,b<=a?b+1440:b];};
  const cruza=(x,y)=>{const a=rangoDe(x),b=rangoDe(y);if(!a||!b)return true;return [-1440,0,1440].some(d=>a[0]<b[1]+d&&b[0]+d<a[1]);};
  const efeDe=c=>num(c&&c.produccion&&c.produccion.efectiva);
  const conDatos=c=>!!c&&String(c.marca||'').trim()&&(efeDe(c)>0||num(c.produccion&&c.produccion.sopladas)>0);
  const fechaAct=r=>num(r&&(r.actualizadoEn||r.finalizadoEn||r.creadoEn));
  // 03/12/2026: una marca FINALIZADA cuenta en los reportes aunque el supervisor no haya pulsado «Finalizar reporte».
  const marcaFin=c=>!!c&&!!String(c.marca||'').trim()&&String(c.estadoCuadro||'').toUpperCase()==='FINALIZADO';
  function sinRepetidos(rs,prio){
    if(rs.length<=1)return rs;
    const pr=r=>prio&&prio.has(r)?1:0;   // prio: reportes que ganan ante un repetido (marcas finalizadas frente a copias abiertas)
    const orden=rs.slice().sort((a,b)=>pr(b)-pr(a)||fechaAct(b)-fechaAct(a)),tomados=[],out=[];
    const k=c=>String(c.marca||'').trim().toUpperCase()+'|'+String(c.presentacion||'').trim().toUpperCase();
    orden.forEach(r=>{
      const cs=Array.isArray(r.cuadros)?r.cuadros:null;
      if(!cs){out.push(r);return;}
      const quedan=cs.filter(c=>{if(!c||!String(c.marca||'').trim())return false;
        const rep=tomados.some(t=>k(t)===k(c)&&(cruza(t,c)||(efeDe(t)>0&&efeDe(t)===efeDe(c))));
        if(!rep)tomados.push(c);return !rep;});
      if(quedan.length)out.push(quedan.length===cs.filter(c=>c&&String(c.marca||'').trim()).length?r:Object.assign({},r,{cuadros:quedan,__depurado:true}));
    });
    return out.sort((a,b)=>fechaAct(a)-fechaAct(b));
  }
  function elegirVigentes(l){
    if(!l.length)return [];
    // Marcas finalizadas de reportes que siguen «en registro»: cuentan solas (sin las marcas abiertas de ese reporte).
    const parcial=r=>Object.assign({},r,{cuadros:r.cuadros.filter(marcaFin),__marcasFinalizadas:true});
    const conFin=r=>!esFinal(r)&&Array.isArray(r.cuadros)&&r.cuadros.some(marcaFin);
    const f=l.filter(esFinal);
    if(f.length)return sinRepetidos(f.concat(l.filter(conFin).map(parcial)));
    const rec=l.slice().sort((a,b)=>fechaAct(b)-fechaAct(a)),con=rec.find(r=>(r.cuadros||[]).some(conDatos)),ultimo=con||rec[0];
    // Sin reportes finalizados: el más reciente con producción, más las marcas finalizadas de los otros (estas ganan ante un repetido).
    const otros=l.filter(r=>r!==ultimo&&conFin(r)).map(parcial);
    if(!otros.length)return [ultimo];
    return sinRepetidos(otros.concat([ultimo]),new Set(otros));
  }
  // Texto de una parada: la descripción; si quedó vacía, «categoría — comentario» (el comentario a veces solo estaba en «detalle»).
  const textoParadaN=p=>String(p&&p.descripcion||'').trim()||[p&&p.motivoCat,p&&p.detalle].map(v=>String(v||'').trim()).filter(Boolean).join(' — ')||String(p&&p.causa||'').trim();
  function registrosVigentes(recs){
    const por=new Map();
    (recs||[]).forEach(r=>{if(!r||r.eliminado||r.eliminadoEn)return;const k=String(r.linea||'');if(!por.has(k))por.set(k,[]);por.get(k).push(r);});
    const out=[];
    por.forEach(l=>elegirVigentes(l).forEach(x=>out.push(x)));
    return out;
  }
  function cuadrosDelBloque(e){
    const b=bloqueDe(e.bloque),turnos=turnosDeBloque(b);
    const lineas=(e.lineas&&e.lineas.length?e.lineas:LINEAS.map(l=>l.codigo));
    const grupo=b==='NOCHE'?'NOCHE':'DIA_INTERMEDIO';
    const recs=registrosVigentes((e.records||[]).filter(r=>r&&r.fecha===e.fecha&&(r.grupoTurno?r.grupoTurno===grupo:turnos.includes(String(r.turno||'').toUpperCase().replace('DIA','DÍA')))));
    const mapa=new Map();
    const agregar=(linea,marca,presentacion)=>{
      const k=claveCuadro(e.fecha,b,linea,marca,presentacion);
      if(!mapa.has(k))mapa.set(k,{clave:k,fecha:e.fecha,bloque:b,linea,marca:String(marca||''),presentacion:String(presentacion||''),
        programado:0,unidadesPorPaleta:0,programaciones:[],estado:'PENDIENTE',reporte:null});
      return mapa.get(k);
    };
    (e.programaciones||[]).forEach(p=>{
      if(!p||p.fecha!==e.fecha||!lineas.includes(p.linea))return;
      const t=String(p.turno||'').toUpperCase();
      if(!turnos.includes(t)&&!(b==='DIA'&&t==='DIA'))return;
      const c=agregar(p.linea,p.marca,p.presentacion);
      c.programado+=num(p.cantidadProgramada);
      c.unidadesPorPaleta=num(p.unidadesPorPaleta)||c.unidadesPorPaleta;
      c.programaciones.push(p.id);
      const est=p.estadoOperacion&&p.estadoOperacion.estado||'PENDIENTE';
      c.estado=PRIORIDAD_ESTADO.indexOf(est)<PRIORIDAD_ESTADO.indexOf(c.estado)?est:c.estado;
      if(p.modo==='COMPLETAR')c.completar=true;
    });
    // Cuadros del reporte diario (con marca): aportan lote, horas, efectiva y paradas; si no estaban programados, se agregan igual.
    recs.forEach(r=>{
      if(!lineas.includes(r.linea))return;
      (r.cuadros||[]).forEach((q,i)=>{
        if(!q||!String(q.marca||'').trim())return;
        const prod=num(q.produccion&&q.produccion.efectiva);
        const c=mapa.get(claveCuadro(e.fecha,b,r.linea,q.marca,q.presentacion));
        if(!c&&!(prod>0))return;
        const x=c||agregar(r.linea,q.marca,q.presentacion);
        const mermasQ=(q.mermas||[]).filter(m=>m&&(num(m.peso)>0||num(m.unidades)>0)).map(m=>({item:String(m.item||''),peso:num(m.peso),unidades:num(m.unidades)}));
        // el mismo producto en dos reportes del turno: se suman (antes el segundo pisaba al primero)
        if(x.reporte&&x.reporte.recordId!==r.id){const a=x.reporte;a.efectiva+=prod;a.finalizado=a.finalizado&&(String(r.estadoRegistro||'')==='FINALIZADO'||q.estadoCuadro==='FINALIZADO');
          a.paradasProgramadas=a.paradasProgramadas.concat((q.paradasProgramadas||[]).map(p=>({descripcion:textoParadaN(p),minutos:num(p.tiempoMin),equipo:p.equipo||''})));
          a.paradasNoProgramadas=a.paradasNoProgramadas.concat((q.paradasNoProgramadas||[]).map(p=>({descripcion:textoParadaN(p),minutos:num(p.tiempoMin),equipo:p.equipo||'',causa:p.causa||''})));
          a.mermas=(a.mermas||[]).concat(mermasQ);a.horaFin=q.horaFin||a.horaFin;
          a.calidad=num(a.calidad)+num(q.produccion&&q.produccion.calidad);a.co2=num(a.co2)+num(q.insumosBebida&&q.insumosBebida.co2Kg);a.ratioNominal=a.ratioNominal||num(q.ratioNominal);return;}
        x.reporte={recordId:r.id,mermas:mermasQ,indice:i,lote:q.lote||'',horaInicio:q.horaInicio||'',horaFin:q.horaFin||'',efectiva:prod,
          // 08/12/2026: muestras de calidad, CO2 (kg, PET2 con gas/saborizada) y ratio nominal del cuadro, para el Reporte General.
          calidad:num(q.produccion&&q.produccion.calidad),co2:num(q.insumosBebida&&q.insumosBebida.co2Kg),ratioNominal:num(q.ratioNominal),
          finalizado:String(r.estadoRegistro||'')==='FINALIZADO'||q.estadoCuadro==='FINALIZADO',
          paradasProgramadas:(q.paradasProgramadas||[]).map(p=>({descripcion:textoParadaN(p),minutos:num(p.tiempoMin),equipo:p.equipo||''})),
          paradasNoProgramadas:(q.paradasNoProgramadas||[]).map(p=>({descripcion:textoParadaN(p),minutos:num(p.tiempoMin),equipo:p.equipo||'',causa:p.causa||''})),
          supervisor:r.finalizadoPor||r.registradoPor||''};
      });
    });
    const lista=[...mapa.values()];
    lista.forEach(c=>{
      if(!c.unidadesPorPaleta&&typeof e.unidadesPorPaleta==='function'){try{c.unidadesPorPaleta=num(e.unidadesPorPaleta(c.linea,c.marca,c.presentacion));}catch(_){/* sin dato */}}
      if(c.reporte&&c.reporte.finalizado){c.producido=c.reporte.efectiva;c.fuenteProduccion='Cierre';}
      else{
        let r=null;try{r=typeof e.produccionAlCorte==='function'?e.produccionAlCorte(c.linea,c.fecha,turnos,c.marca,c.presentacion):null;}catch(_){r=null;}
        if(r&&r.encontrada){c.producido=num(r.valor);c.fuenteProduccion='Paletas';}
        else if(c.reporte&&c.reporte.efectiva>0){c.producido=c.reporte.efectiva;c.fuenteProduccion='Reporte';}
        else{c.producido=0;c.fuenteProduccion='Sin registro';}
      }
      c.saldo=Math.max(c.programado-c.producido,0);
      c.cumplimiento=c.programado>0?c.producido/c.programado:null;
      if(c.reporte&&c.reporte.finalizado&&c.estado!=='CANCELADA')c.estado='FINALIZADA';
    });
    // Código visible por línea (C01, C02…) en orden de inicio; sin hora, al final y por marca.
    lineas.forEach(l=>{
      lista.filter(c=>c.linea===l).sort((a,b2)=>String(a.reporte&&a.reporte.horaInicio||'99').localeCompare(String(b2.reporte&&b2.reporte.horaInicio||'99'))||a.marca.localeCompare(b2.marca))
        .forEach((c,i)=>{c.codigo='C'+String(i+1).padStart(2,'0');});
    });
    return lista.sort((a,b2)=>lineas.indexOf(a.linea)-lineas.indexOf(b2.linea)||a.codigo.localeCompare(b2.codigo));
  }
  const PRIORIDAD_ESTADO=['EN_PRODUCCION','PAUSA','DETENIDA','LISTA','PENDIENTE','FINALIZADA','CANCELADA'];
  const cuadroAbierto=c=>!['FINALIZADA','CANCELADA'].includes(c.estado);

  /* ---------- stock en Producción (libro de movimientos) ---------- */
  const TIPOS_MOV=['CONTEO','RECEPCION','DEVOLUCION','TRANSFERENCIA_ENTRADA','TRANSFERENCIA_SALIDA','CONSUMO','ANULACION'];
  const SIGNO={RECEPCION:1,TRANSFERENCIA_ENTRADA:1,DEVOLUCION:-1,TRANSFERENCIA_SALIDA:-1,CONSUMO:-1};
  /* Saldo por insumo (y condición). Ignora movimientos anulados. → {utilizable, observado, conteo:{cantidad,en,usuario}|null, movimientos} */
  function saldoInsumo(movs,insumo,hastaMs){
    const anulados=new Set((movs||[]).filter(m=>m&&m.tipo==='ANULACION'&&m.anulaA).map(m=>m.anulaA));
    const lista=(movs||[]).filter(m=>m&&m.insumo===insumo&&m.tipo!=='ANULACION'&&!anulados.has(m.opId)&&(!hastaMs||num(m.en)<=hastaMs))
      .sort((a,b)=>num(a.en)-num(b.en)||String(a.opId).localeCompare(String(b.opId)));
    const res={utilizable:0,observado:0,conteo:null,movimientos:0};
    let desde=0;
    // El último conteo de cada condición fija el saldo; después se suman los movimientos posteriores.
    ['UTILIZABLE','OBSERVADO'].forEach(cond=>{
      const conteos=lista.filter(m=>m.tipo==='CONTEO'&&(m.condicion||'UTILIZABLE')===cond);
      const ult=conteos[conteos.length-1];
      let s=ult?num(ult.cantidad):0;const corte=ult?num(ult.en):-Infinity;
      if(cond==='UTILIZABLE'&&ult){res.conteo={cantidad:num(ult.cantidad),en:num(ult.en),usuario:ult.usuario||''};desde=corte;}
      lista.forEach(m=>{
        if(m.tipo==='CONTEO'||num(m.en)<corte||(num(m.en)===corte&&m===ult))return;
        if((m.condicion||'UTILIZABLE')!==cond)return;
        s+=(SIGNO[m.tipo]||0)*num(m.cantidad);
      });
      res[cond==='UTILIZABLE'?'utilizable':'observado']=red(s,4);
    });
    res.movimientos=lista.filter(m=>num(m.en)>=desde).length;
    return res;
  }

  /* ---------- requerimientos, reservas y faltantes ---------- */
  /* cuadros: de cuadrosDelBloque. Para cada cuadro e insumo con factor: requerido = teórico(programado); consumido = movimientos
     CONSUMO del cuadro; pendiente = máx(requerido − consumido, 0). Reserva de otros = pendientes de OTROS cuadros abiertos.
     Disponible para el cuadro = utilizable − reservado por otros. Faltante = máx(pendiente − disponible, 0).
     Un cuadro en modo «completar» sin cierre previo queda «Pendiente del cierre» (no cero). */
  function requerimientos(e){
    const filas=[];
    const insumos=(e.insumos||[]).filter(i=>i.activo!==false);
    const consumoMov=(clave,insumo)=>(e.movimientos||[]).filter(m=>m.tipo==='CONSUMO'&&m.cuadro===clave&&m.insumo===insumo&&!anulado(e.movimientos,m)).reduce((s,m)=>s+num(m.cantidad),0);
    (e.cuadros||[]).forEach(c=>{
      insumos.forEach(i=>{
        const fv=factorVigente(e.factores,{insumo:i.codigo,linea:c.linea,marca:c.marca,presentacion:c.presentacion,fecha:c.fecha});
        if(fv.error){
          if(fv.error==='SIN_FACTOR'&&hermanoConFactor(e,i,c))return;   // otra variante del mismo grupo (p. ej. otro gramaje) es la que usa este cuadro
          if(aplicaInsumo(e.factores,i.codigo,c.linea))filas.push({cuadro:c,insumo:i,estado:fv.error==='AMBIGUO'?'FACTOR_AMBIGUO':'SIN_FACTOR'});
          return;
        }
        if(Number(fv.factor.factor)===0)return;            // «No aplica» explícito (por ejemplo, B20L sin polietileno)
        const pendCierre=c.completar&&!(c.programado>0);
        const req=pendCierre?null:teorico(c.programado,c.unidadesPorPaleta,fv.factor);
        const consumido=red(consumoMov(c.clave,i.codigo),4);
        filas.push({cuadro:c,insumo:i,factor:fv.factor,estado:pendCierre?'PENDIENTE_CIERRE':req===null?'SIN_BASE':'OK',
          requerido:req,consumido,pendiente:req===null?null:red(Math.max(req-consumido,0),4)});
      });
    });
    // Reservas: pendiente de los cuadros abiertos; cada cuadro ve lo reservado por los demás.
    const porInsumo=new Map();
    filas.forEach(f=>{if(f.estado==='OK'&&cuadroAbierto(f.cuadro)){porInsumo.set(f.insumo.codigo,(porInsumo.get(f.insumo.codigo)||0)+f.pendiente);}});
    filas.forEach(f=>{
      const s=saldoInsumo(e.movimientos,f.insumo.codigo);
      f.utilizable=s.utilizable;f.observado=s.observado;f.conteo=s.conteo;
      if(f.estado!=='OK')return;
      const propio=cuadroAbierto(f.cuadro)?f.pendiente:0;
      f.reservadoOtros=red((porInsumo.get(f.insumo.codigo)||0)-propio,4);
      f.disponible=red(Math.max(s.utilizable-f.reservadoOtros,0),4);
      f.faltante=cuadroAbierto(f.cuadro)?red(Math.max(f.pendiente-f.disponible,0),4):0;
    });
    return filas;
  }
  const anulado=(movs,m)=>(movs||[]).some(x=>x&&x.tipo==='ANULACION'&&x.anulaA===m.opId);
  /* ¿Alguna otra variante del mismo grupo (gramaje, ancho, tipo de etiqueta…) tiene factor vigente para este cuadro? */
  const hermanoConFactor=(e,i,c)=>{
    const g=i.grupo||'';if(!g)return false;
    return (e.insumos||[]).some(j=>j.codigo!==i.codigo&&(j.grupo===g||j.codigo===g)
      &&!factorVigente(e.factores,{insumo:j.codigo,linea:c.linea,marca:c.marca,presentacion:c.presentacion,fecha:c.fecha}).error);
  };
  const aplicaInsumo=(factores,insumo,linea)=>(factores||[]).some(f=>f&&f.insumo===insumo&&codigoLinea(f.linea)===codigoLinea(linea));
  /* Resumen por insumo (sin mezclar unidades): requerido, consumido, disponible, reservado y faltante del bloque. */
  function resumenInsumos(filas){
    const m=new Map();
    filas.forEach(f=>{
      const k=f.insumo.codigo;
      if(!m.has(k))m.set(k,{insumo:f.insumo,requerido:0,pendiente:0,faltante:0,utilizable:f.utilizable,observado:f.observado,conteo:f.conteo,sinFactor:0,pendienteCierre:0});
      const x=m.get(k);
      if(f.estado==='OK'){x.requerido+=f.requerido;x.pendiente+=cuadroAbierto(f.cuadro)?f.pendiente:0;}
      else if(f.estado==='PENDIENTE_CIERRE')x.pendienteCierre++;
      else x.sinFactor++;
    });
    return [...m.values()].map(x=>({...x,requerido:red(x.requerido,4),pendiente:red(x.pendiente,4),faltante:red(Math.max(x.pendiente-x.utilizable,0),4)}));
  }

  /* ---------- conciliación por cuadro e insumo ---------- */
  /* d: {saldoInicial, saldoFinal, entregado, devuelto, transfEntrada, transfSalida, teorico, mermaValidada}. Faltantes → PENDIENTE. */
  function conciliar(d){
    const falta=[];
    if(d.saldoInicial===null||d.saldoInicial===undefined||d.saldoInicial==='')falta.push('saldo inicial');
    if(d.saldoFinal===null||d.saldoFinal===undefined||d.saldoFinal==='')falta.push('saldo final');
    if(d.teorico===null||d.teorico===undefined)falta.push('factor');
    const real=(d.saldoInicial===null||d.saldoInicial===undefined||d.saldoInicial===''||d.saldoFinal===null||d.saldoFinal===undefined||d.saldoFinal==='')?null
      :red(num(d.saldoInicial)+num(d.entregado)+num(d.transfEntrada)-num(d.transfSalida)-num(d.devuelto)-num(d.saldoFinal),4);
    const desv=real===null||d.teorico===null||d.teorico===undefined?null:red(real-num(d.teorico),4);
    const desvPct=desv===null||!(num(d.teorico)>0)?null:red(desv/num(d.teorico),4);
    // Lo que explica la desviación: la merma validada del Asistente y la merma que el supervisor registró en su reporte (Registro de producción).
    let porRevisar=desv===null?null:red(desv-num(d.mermaValidada)-num(d.mermaRegistro),4),porRevisarBruto=null,dentroDeTolerancia=false;
    // Tolerancias del Panel de Administración (adminConfig/tolerancias): sin valor, todo sigue como antes. Desviación aceptable = % del teórico.
    const tol=d.toleranciaDesvPct===null||d.toleranciaDesvPct===undefined||d.toleranciaDesvPct===''?null:Number(d.toleranciaDesvPct);
    if(porRevisar!==null&&tol!==null&&Number.isFinite(tol)&&tol>=0&&num(d.teorico)>0&&Math.abs(porRevisar)<=red(tol/100*num(d.teorico),4)){porRevisarBruto=porRevisar;porRevisar=0;dentroDeTolerancia=true;}
    const tolM=d.mermaAceptablePct===null||d.mermaAceptablePct===undefined||d.mermaAceptablePct===''?null:Number(d.mermaAceptablePct);
    const mermaTotal=num(d.mermaValidada)+num(d.mermaRegistro);
    const mermaExcede=tolM!==null&&Number.isFinite(tolM)&&tolM>=0&&num(d.teorico)>0&&mermaTotal>red(tolM/100*num(d.teorico),4);
    return {real,desviacion:desv,desviacionPct:desvPct,porRevisar,porRevisarBruto,dentroDeTolerancia,mermaExcede,pendiente:falta.length>0,falta,
      texto:falta.length?'Pendiente de conciliación ('+falta.join(', ')+')':''};
  }
  /* Totales de movimientos de un cuadro e insumo para la conciliación (sin anulados). */
  function movimientosCuadro(movs,clave,insumo){
    const t={entregado:0,devuelto:0,transfEntrada:0,transfSalida:0};
    (movs||[]).forEach(m=>{
      if(!m||m.cuadro!==clave||m.insumo!==insumo||anulado(movs,m))return;
      if(m.tipo==='RECEPCION')t.entregado+=num(m.cantidad);
      else if(m.tipo==='DEVOLUCION')t.devuelto+=num(m.cantidad);
      else if(m.tipo==='TRANSFERENCIA_ENTRADA')t.transfEntrada+=num(m.cantidad);
      else if(m.tipo==='TRANSFERENCIA_SALIDA')t.transfSalida+=num(m.cantidad);
    });
    Object.keys(t).forEach(k=>{t[k]=red(t[k],4);});
    return t;
  }

  /* ---------- mermas ---------- */
  const CAUSAS_MERMA=['Arranque de línea','Cambio de formato','Calibración','Falla de máquina','Defecto de material','Problema de calidad','Manipulación','Otros'];
  const ETAPAS_MERMA=['Soplado','Llenado','Tapado','Etiquetado','Empaque','Paletizado','Almacenamiento','Otra'];
  /* Listas de la pantalla Merma: las configuradas (apParametros/causasMerma) o, si no hay, las de siempre. */
  const listaOk=(l,def)=>Array.isArray(l)&&l.filter(x=>String(x||'').trim()).length?l.map(x=>String(x).trim()).filter(Boolean):def;
  /* Valida una lista configurable (causas o etapas): 1 a 30 elementos, 2 a 40 caracteres, sin repetidos. → [errores] */
  function validarListaMerma(l,nombre){
    const e=[];const v=(l||[]).map(x=>String(x||'').trim()).filter(Boolean);
    if(!v.length)e.push('Indica al menos una '+nombre+'.');
    if(v.length>30)e.push('Máximo 30 '+nombre+'s.');
    if(v.some(x=>x.length<2||x.length>40))e.push('Cada '+nombre+' debe tener entre 2 y 40 caracteres.');
    if(new Set(v.map(x=>norm(x))).size!==v.length)e.push('Hay '+nombre+'s repetidas.');
    return e;
  }
  function validarMerma(m,causas){
    const e=[];const lista=listaOk(causas,CAUSAS_MERMA);
    if(!m||!codigoLinea(m.linea))e.push('Elige la línea de la merma.');
    if(!m||!String(m.cuadro||'').trim())e.push('Indica el cuadro (marca y presentación) al que pertenece.');
    if(!m||!['MATERIAL','PRODUCTO'].includes(m.categoria))e.push('Indica si es materia prima/empaque o producto terminado.');
    if(!m||!String(m.insumo||'').trim())e.push('Indica el material o producto.');
    if(!m||!(Number(m.cantidad)>0))e.push('La cantidad debe ser mayor que 0.');
    if(!m||!String(m.unidad||'').trim())e.push('Indica la unidad.');
    if(!m||!lista.includes(m.causa))e.push('Elige la causa.');
    if(m&&m.causa==='Otros'&&String(m.observaciones||'').trim().length<5)e.push('Con causa «Otros» describe la merma (mínimo 5 caracteres).');
    return e;
  }
  /* Merma validada de un cuadro y material (misma unidad). Las pendientes y rechazadas no cuentan. */
  const mermaValidada=(mermas,clave,insumo,unidad)=>red((mermas||[]).filter(m=>m&&m.cuadro===clave&&m.insumo===insumo&&m.unidad===unidad&&m.estado==='VALIDADA'&&m.categoria!=='PRODUCTO').reduce((s,m)=>s+num(m.cantidad),0),4);
  /* Merma que el supervisor registró en el Registro de producción para ese cuadro y ese insumo, en la MISMA unidad del insumo
     (nunca se mezclan UND con kg): tapas y etiquetas en UND, polietileno en kg. Preformas (el insumo va en cajas), cartón y stretch no se
     toman. cuadroReporte: el cuadro del reporte ({mermas:[{item,peso,unidades}]}). → {cantidad, items:[nombres]} o null si no aplica. */
  const MERMA_REGISTRO={tapa:{re:/^Tapa/i,unidad:'UND',campo:'unidades'},etiqueta:{re:/^Etiqueta/i,unidad:'UND',campo:'unidades'},polietileno:{re:/^Polietileno/i,unidad:'kg',campo:'peso'}};
  function mermaRegistro(cuadroReporte,insumo){
    const regla=insumo&&MERMA_REGISTRO[insumo.tipo];
    if(!regla||String(insumo.unidad||'').toLowerCase()!==regla.unidad.toLowerCase())return null;
    const filas=(cuadroReporte&&Array.isArray(cuadroReporte.mermas)?cuadroReporte.mermas:[]).filter(m=>m&&regla.re.test(String(m.item||''))&&num(m[regla.campo])>0);
    if(!filas.length)return null;
    return {cantidad:red(filas.reduce((s,m)=>s+num(m[regla.campo]),0),4),items:filas.map(m=>m.item)};
  }
  /* Por material + unidad (nunca se suman kg con UND). */
  function resumenMermas(mermas){
    const m=new Map();
    (mermas||[]).forEach(x=>{
      if(!x||x.estado==='RECHAZADA')return;
      const k=(x.categoria||'MATERIAL')+'|'+x.insumo+'|'+x.unidad;
      if(!m.has(k))m.set(k,{categoria:x.categoria||'MATERIAL',insumo:x.insumo,unidad:x.unidad,validada:0,pendiente:0,eventosValidados:0,eventosPendientes:0});
      const r=m.get(k);
      if(x.estado==='VALIDADA'){r.validada+=num(x.cantidad);r.eventosValidados++;}else{r.pendiente+=num(x.cantidad);r.eventosPendientes++;}
    });
    return [...m.values()].map(r=>({...r,validada:red(r.validada,4),pendiente:red(r.pendiente,4),total:red(r.validada+r.pendiente,4)}));
  }

  /* ---------- solicitudes a Almacén ---------- */
  const ESTADOS_SOLICITUD=['BORRADOR','SOLICITADA','EN_PREPARACION','ENTREGADA_PARCIAL','ENTREGADA','RECIBIDA','OBSERVADA','CANCELADA','CERRADA'];
  const TRANSICIONES={
    BORRADOR:['SOLICITADA','CANCELADA'],
    SOLICITADA:['EN_PREPARACION','CANCELADA'],
    EN_PREPARACION:['ENTREGADA_PARCIAL','ENTREGADA','CANCELADA'],
    ENTREGADA_PARCIAL:['ENTREGADA_PARCIAL','ENTREGADA','RECIBIDA','OBSERVADA'],
    ENTREGADA:['RECIBIDA','OBSERVADA'],
    RECIBIDA:['CERRADA','OBSERVADA'],
    OBSERVADA:['RECIBIDA','CERRADA','CANCELADA'],
    CANCELADA:[],CERRADA:[]
  };
  /* Quién mueve cada estado: Producción (asistente) pide, recibe, observa y cierra; Almacén prepara y entrega. */
  const ACTOR_ESTADO={SOLICITADA:'asistente',CANCELADA:'asistente',EN_PREPARACION:'almacen',ENTREGADA_PARCIAL:'almacen',ENTREGADA:'almacen',RECIBIDA:'asistente',OBSERVADA:'asistente',CERRADA:'asistente'};
  function puedeTransicion(de,a){return (TRANSICIONES[de]||[]).includes(a);}
  /* Entregar: cantidades por ítem (acumulan). Nunca más de lo solicitado salvo autorización. Devuelve el nuevo estado. */
  function aplicarEntrega(sol,entregas,opc){
    const items=(sol.items||[]).map(i=>({...i}));
    const errores=[];
    items.forEach(i=>{
      const q=num(entregas&&entregas[i.insumo]);
      if(q<0)errores.push(i.insumo+': la entrega no puede ser negativa.');
      const nuevo=red(num(i.entregado)+q,4);
      if(nuevo>num(i.solicitado)&&!(opc&&opc.permitirExceso))errores.push(i.insumo+': se entregaría más de lo solicitado.');
      i.entregado=nuevo;
    });
    if(errores.length)return {errores};
    const completo=items.every(i=>num(i.entregado)>=num(i.solicitado));
    const algo=items.some(i=>num(i.entregado)>0);
    return {items,estado:completo?'ENTREGADA':(algo?'ENTREGADA_PARCIAL':sol.estado)};
  }
  /* Recibir: Producción confirma lo realmente recibido (≤ entregado − ya recibido). Cada recepción genera un movimiento RECEPCION. */
  function aplicarRecepcion(sol,recibidos){
    const items=(sol.items||[]).map(i=>({...i}));const errores=[],movs=[];
    items.forEach(i=>{
      const q=num(recibidos&&recibidos[i.insumo]);
      if(!q)return;
      if(q<0){errores.push(i.insumo+': cantidad no válida.');return;}
      if(red(num(i.recibido)+q,4)>num(i.entregado)){errores.push(i.insumo+': se recibiría más de lo entregado por Almacén.');return;}
      i.recibido=red(num(i.recibido)+q,4);movs.push({insumo:i.insumo,unidad:i.unidad,cantidad:q});
    });
    if(errores.length)return {errores};
    const todo=items.every(i=>num(i.recibido)>=num(i.entregado));
    return {items,movimientos:movs,estado:todo&&['ENTREGADA','OBSERVADA'].includes(sol.estado)?'RECIBIDA':sol.estado};
  }

  /* ---------- alertas del resumen ---------- */
  function alertas(e){
    const a=[];
    (e.requerimientos||[]).forEach(f=>{
      const n=lineaInfo(f.cuadro.linea).nombre+' · '+f.cuadro.marca+' '+f.cuadro.presentacion;
      if(f.estado==='SIN_FACTOR')a.push({nivel:'atencion',tipo:'FACTOR',texto:n+': falta el factor de '+f.insumo.nombre+'. El cálculo de ese insumo está bloqueado.'});
      if(f.estado==='FACTOR_AMBIGUO')a.push({nivel:'critico',tipo:'FACTOR',texto:n+': hay dos factores vigentes iguales para '+f.insumo.nombre+'. Corrige el catálogo.'});
      if(f.estado==='OK'&&f.faltante>0)a.push({nivel:'critico',tipo:'DESABASTECIMIENTO',texto:n+': faltan '+fmt(f.faltante)+' '+f.insumo.unidad+' de '+f.insumo.nombre+'.'});
    });
    (e.conciliaciones||[]).forEach(c=>{if(c.porRevisar!==null&&c.porRevisar!==undefined&&Math.abs(c.porRevisar)>0.0001)a.push({nivel:'atencion',tipo:'POR_REVISAR',texto:c.etiqueta+': '+fmt(c.porRevisar)+' '+c.unidad+' por revisar (desviación no explicada por la merma validada ni por la del Registro).'});});
    (e.conciliaciones||[]).forEach(c=>{if(c.mermaExcede)a.push({nivel:'atencion',tipo:'MERMA_ALTA',texto:c.etiqueta+': la merma ('+fmt(num(c.mermaValidada)+num(c.mermaRegistro))+' '+c.unidad+') supera la merma aceptable fijada por el Administrador.'});});
    const pend=(e.mermas||[]).filter(m=>m.estado==='PENDIENTE').length;
    if(pend)a.push({nivel:'info',tipo:'MERMA',texto:pend+' merma'+(pend===1?'':'s')+' pendiente'+(pend===1?'':'s')+' de validar.'});
    const sol=(e.solicitudes||[]).filter(s=>!['CERRADA','CANCELADA','RECIBIDA'].includes(s.estado)).length;
    if(sol)a.push({nivel:'info',tipo:'SOLICITUD',texto:sol+' solicitud'+(sol===1?'':'es')+' a Almacén sin cerrar.'});
    return a;
  }
  /* El turno cierra con movimientos pendientes: solicitudes abiertas, mermas pendientes o ítems por revisar. */
  function pendientesDeCierre(e){
    return {
      solicitudes:(e.solicitudes||[]).filter(s=>!['CERRADA','CANCELADA'].includes(s.estado)).length,
      mermas:(e.mermas||[]).filter(m=>m.estado==='PENDIENTE'&&!(e.lineasSinExigirMerma||[]).includes(m.linea)).length,   // el Administrador puede no exigir la validación de merma antes de cerrar una línea
      porRevisar:(e.conciliaciones||[]).filter(c=>c.porRevisar!==null&&c.porRevisar!==undefined&&Math.abs(c.porRevisar)>0.0001).length,
      sinConciliar:(e.conciliaciones||[]).filter(c=>c.pendiente).length
    };
  }
  const fmt=v=>v===null||v===undefined?'—':Number(v).toLocaleString('es-PE',{maximumFractionDigits:2});

  /* ---------- consumo según el catálogo (lo usan el Nuevo registro y la tarjeta de Inicio) ---------- */
  /* Cantidad de un insumo con el factor vigente del catálogo. cant: {unidades, paletas?, unidadesPorPaleta?}.
     → {valor, factor} | {error:'SIN_FACTOR'|'AMBIGUO'|'SIN_PALETAS'}. Con error, quien llama usa su cálculo anterior. */
  function consumoCatalogo(factores,q,cant){
    const r=factorVigente(factores,q);if(r.error)return r;
    const f=r.factor,base=Number(f.cantidadBase)||1,fac=num(f.factor);
    if(f.base==='PALETA'){
      let pal=cant&&cant.paletas;
      if(pal===null||pal===undefined||pal===''){
        if(!(Number(cant&&cant.unidadesPorPaleta)>0))return {error:'SIN_PALETAS',factor:f};
        pal=num(cant.unidades)/Number(cant.unidadesPorPaleta);
      }
      return {valor:num(pal)/base*fac,factor:f,paletas:num(pal)};
    }
    return {valor:num(cant&&cant.unidades)/base*fac,factor:f};
  }

  /* Varias variantes de un grupo con factor para el mismo caso (04/12/2026, Fontlife 7 L: polietileno 48 «todas, No aplica» y
     polietileno 56 «Fontlife 7 L»): gana la más específica (marca/presentación); si empatan, la que no es «No aplica» (factor 0).
     Si aun así quedan dos, es ambiguo → null (quien llama usa su cálculo anterior). aciertos: [{code, r:{factor}}]. */
  function elegirVariante(aciertos){
    let c=(aciertos||[]).filter(a=>a&&a.r&&a.r.factor);
    if(c.length<=1)return c[0]||null;
    const max=Math.max(...c.map(a=>especificidad(a.r.factor)));
    c=c.filter(a=>especificidad(a.r.factor)===max);
    if(c.length>1){const conValor=c.filter(a=>Number(a.r.factor.factor)!==0);if(conValor.length)c=conValor;}
    return c.length===1?c[0]:null;
  }

  /* ---------- migración de los factores fijos del código (05-utils.js) ---------- */
  /* Lee las constantes del Nuevo registro y las convierte en factores versión 1 (origen 'codigo'). Ids deterministas: repetir la
     migración no duplica ni pisa factores ya editados. c: {CAJAS_PREFORMAS_DIVISOR, FACTOR_CARTON_PET, …, PRESENTACIONES_POR_LINEA}. */
  const INSUMOS_BASE=[
    {codigo:'CAJA_PREFORMA',nombre:'Cajas de preformas',unidad:'caja',tipo:'preforma',activo:false},
    {codigo:'CARTON',nombre:'Planchas de cartón',unidad:'plancha',tipo:'carton'},
    {codigo:'POLIETILENO',nombre:'Polietileno',unidad:'kg',tipo:'polietileno',activo:false},
    {codigo:'STRETCH',nombre:'Stretch film',unidad:'kg',tipo:'stretch',activo:false},
    {codigo:'TAPA',nombre:'Tapas',unidad:'UND',tipo:'tapa'},
    {codigo:'ETIQUETA',nombre:'Etiquetas',unidad:'UND',tipo:'etiqueta',activo:false}
  ];
  function idFactor(f){
    const s=v=>norm(v||'*').replace(/[^a-z0-9.]+/g,'-').replace(/^-|-$/g,'')||'x';
    return [f.linea,f.insumo,s(f.marca),s(f.presentacion),String(f.vigenteDesde||'').replace(/-/g,'')].join('_').slice(0,700);
  }
  function factoresDesdeCodigo(c,vigenteDesde){
    const out=[];const desde=vigenteDesde||'2020-01-01';
    const add=(linea,insumo,marca,presentacion,base,cantidadBase,factor,nota)=>{
      const f={insumo,linea,marca:marca||'*',presentacion:presentacion||'*',base,cantidadBase,factor,vigenteDesde:desde,vigenteHasta:null,activo:true,origen:'codigo',nota:nota||''};
      f.id=idFactor(f);out.push(f);
    };
    const presDe=l=>(c.PRESENTACIONES_POR_LINEA&&c.PRESENTACIONES_POR_LINEA[l])||[];
    /* Las tablas del código usan la presentación en minúsculas; varias presentaciones VIGENTES («Regular») solo figuran allí con su
       nombre anterior «Alcalina» (01-config.js: «los formatos equivalentes quedan centralizados bajo REGULAR»; normalizarPresentacionRegular).
       Se migran: (1) todas las claves tal cual (datos históricos) y (2) cada presentación vigente con su valor propio o, si no lo tiene,
       con el de su equivalente «Alcalina», anotando de dónde sale. */
    const tablas=[['CAJA_PREFORMA',c.CAJAS_PREFORMAS_DIVISOR,'UND'],['CARTON',c.FACTOR_CARTON_PET,'PALETA'],['POLIETILENO',c.FACTOR_POLIETILENO_PET,'PALETA'],['STRETCH',c.FACTOR_STRETCHFILM_PET,'PALETA']];
    const equivalente=(tabla,k)=>{
      if(tabla[k]!==undefined)return {clave:k,valor:tabla[k]};
      const alc=[k.replace('_regular_','_alcalina_'),k.replace('_regular_','_alcalina(y)_')].find(x=>tabla[x]!==undefined);
      return alc?{clave:alc,valor:tabla[alc],equivalente:true}:null;
    };
    ['PET1','PET2'].forEach(l=>{
      const claves=new Set();
      tablas.forEach(([,t])=>Object.keys(t||{}).forEach(k=>claves.add(k)));
      const vigentes=presDe(l).map(p=>String(p));
      [...claves].map(k=>({k,p:k})).concat(vigentes.map(p=>({k:p.toLowerCase(),p}))).forEach(({k,p})=>{
        tablas.forEach(([insumo,t,base])=>{
          const v=t&&equivalente(t,k);if(!v)return;
          const nota=(insumo==='CAJA_PREFORMA'?'producción ÷ '+v.valor:'')+(v.equivalente?(insumo==='CAJA_PREFORMA'?' · ':'')+'equivalente de «'+v.clave+'» (código)':'');
          if(insumo==='CAJA_PREFORMA')add(l,insumo,'*',p,base,v.valor,1,nota);
          else add(l,insumo,'*',p,base,1,v.valor,nota);
        });
      });
    });
    add('B7L','CAJA_PREFORMA','*','*','UND',2900,1,'producción ÷ 2900');
    add('B7L','CARTON','*','*','PALETA',1,num(c.CARTON_FIJO_B7L));
    add('B7L','POLIETILENO','*','*','PALETA',1,0,'No aplica (marcas sin polietileno)');
    (c.MARCAS_POLIETILENO_B7L_SI||[]).forEach(m=>add('B7L','POLIETILENO',m,'*','PALETA',1,num(c.POLIETILENO_B7L_FACTOR)));
    add('B7L','STRETCH','*','*','PALETA',1,num(c.STRETCHFILM_B7L_FACTOR));
    add('C20L','CAJA_PREFORMA','*','*','UND',1,0,'No aplica');
    add('C20L','CARTON','*','*','PALETA',1,num(c.CARTON_C20L_DEFAULT));
    add('C20L','CARTON','San Fernando','*','PALETA',1,num(c.CARTON_C20L_SAN_FERNANDO));
    add('C20L','POLIETILENO','*','*','PALETA',1,num(c.POLIETILENO_C20L_FACTOR));
    add('C20L','STRETCH','*','*','PALETA',1,num(c.STRETCHFILM_C20L_FACTOR));
    add('B20L','CAJA_PREFORMA','*','*','UND',1,0,'No aplica');
    add('B20L','CARTON','*','*','PALETA',1,num(c.CARTON_FIJO_B20L));
    add('B20L','POLIETILENO','*','*','PALETA',1,0,'No aplica');
    add('B20L','STRETCH','*','*','PALETA',1,num(c.STRETCHFILM_B20L_FACTOR));
    // Un id repetido (dos presentaciones que normalizan igual) se deja una sola vez.
    const vistos=new Set();return out.filter(f=>vistos.has(f.id)?false:(vistos.add(f.id),true));
  }

  /* ---------- variantes de insumo (gramaje de la preforma, ancho del polietileno, rollo de stretch, tipo de etiqueta) ----------
     Cada variante es su propio insumo (con `grupo` = el insumo base) para pedirla, contarla y recibirla por separado. Los factores
     (capacidad por caja, kg por paleta…) viven en la variante. Los datos salen del código (Inicio › preformas.capacidadPorGramaje,
     gramajePorPresentacion; merma «Polietileno 48cm» de B7L y «54 cm» de C20L) y de lo indicado por Producción (13/11/2026). */
  const CAPACIDAD_PREFORMA={'12.7':22000,'15.7':18000,'17.7':18500,'21.7':14000,'33.7':9928,'42.7':7500,'90':2800};
  const ROLLO_KG={STRETCH_17KG:17,STRETCH_2KG:2};
  const INSUMOS_VARIANTE=[].concat(
    Object.keys(CAPACIDAD_PREFORMA).map(g=>({codigo:'PREFORMA_'+g.replace('.','_'),nombre:'Cajas de preformas '+g+' g',unidad:'caja',tipo:'preforma',grupo:'CAJA_PREFORMA'})),
    [48,54,56].map(c=>({codigo:'POLIETILENO_'+c,nombre:'Polietileno '+c+' cm',unidad:'kg',tipo:'polietileno',grupo:'POLIETILENO'})),
    [['STRETCH_17KG','Stretch film · rollo de 17 kg',17],['STRETCH_2KG','Stretch film · rollo de 2 kg',2]].map(([codigo,nombre,kg])=>({codigo,nombre,unidad:'rollo',tipo:'stretch',grupo:'STRETCH',kgPorUnidad:kg})),
    [['ETIQUETA_RF_380','Etiqueta roll feed 380 ml'],['ETIQUETA_RF_625','Etiqueta roll feed 625 ml'],['ETIQUETA_RF_1L','Etiqueta roll feed 1 L'],['ETIQUETA_RF_1_5L','Etiqueta roll feed 1.5 L'],
     ['ETIQUETA_BOBINA_2_5L','Etiqueta bobina 2.5 L'],['ETIQUETA_B7L','Etiqueta B7L'],['ETIQUETA_B10L','Etiqueta B10L']].map(([codigo,nombre])=>({codigo,nombre,unidad:'UND',tipo:'etiqueta',grupo:'ETIQUETA'}))
  );
  /* Tamaño de la presentación («pack_regular_625mlx6und/la» → '625ML'). */
  function tamanoPresentacion(p){
    const t=norm(p).replace(/\s+/g,'');
    if(/380ml/.test(t))return '380ML';if(/625ml/.test(t))return '625ML';
    if(/1\.5l|1500ml/.test(t))return '1.5L';if(/2\.5l|2500ml/.test(t))return '2.5L';
    if(/(^|[^\d.])1l|1000ml/.test(t))return '1L';return '';
  }
  /* Gramaje de la preforma: B7L 90 g; PET por tamaño (625 ml: 15.7 regular, 17.7 saborizada, 21.7 con gas; sin dato, regular). null si no se reconoce. */
  function gramajeDe(linea,presentacion){
    if(codigoLinea(linea)==='B7L')return '90';
    const t=tamanoPresentacion(presentacion),n=norm(presentacion);
    if(t==='380ML')return '12.7';
    if(t==='625ML')return /sabor/.test(n)?'17.7':/(^|[^a-z])gas([^a-z]|$)/.test(n)?'21.7':'15.7';
    if(t==='1L')return '21.7';if(t==='1.5L')return '33.7';if(t==='2.5L')return '42.7';return null;
  }
  const ETIQUETA_POR_TAMANO={'380ML':'ETIQUETA_RF_380','625ML':'ETIQUETA_RF_625','1L':'ETIQUETA_RF_1L','1.5L':'ETIQUETA_RF_1_5L','2.5L':'ETIQUETA_BOBINA_2_5L'};
  /* Qué factores existentes pasan a variante. → [{orig, nuevos:[{insumo, linea, marca, presentacion, base, cantidadBase, factor, nota}]}] (solo los que cambian).
     Los factores «No aplica» de C20L/B20L en preformas y etiquetas se quedan en el insumo base. */
  function variantesDeFactores(factores){
    const lista=(factores||[]).filter(f=>f&&f.activo!==false&&!f.vigenteHasta);
    const presPorLinea={};
    lista.filter(f=>f.insumo==='CAJA_PREFORMA'&&f.presentacion&&f.presentacion!=='*').forEach(f=>{
      const l=codigoLinea(f.linea);(presPorLinea[l]=presPorLinea[l]||new Set()).add(f.presentacion);});
    const out=[];
    lista.forEach(f=>{
      const l=codigoLinea(f.linea),base={linea:f.linea,marca:f.marca||'*',presentacion:f.presentacion||'*',base:f.base,cantidadBase:f.cantidadBase,factor:f.factor};
      if(f.insumo==='CAJA_PREFORMA'&&['PET1','PET2','B7L'].includes(l)&&Number(f.factor)>0){
        const g=gramajeDe(f.linea,f.presentacion);if(!g)return;
        out.push({orig:f,nuevos:[{...base,insumo:'PREFORMA_'+g.replace('.','_'),cantidadBase:CAPACIDAD_PREFORMA[g],factor:1,nota:'producción ÷ '+CAPACIDAD_PREFORMA[g]+' (preforma de '+g+' g)'}]});
      }else if(f.insumo==='POLIETILENO'){
        const c=l==='B7L'?48:l==='C20L'?54:56;
        out.push({orig:f,nuevos:[{...base,insumo:'POLIETILENO_'+c,nota:(f.nota?f.nota+' · ':'')+'polietileno de '+c+' cm'}]});
      }else if(f.insumo==='STRETCH'){
        out.push({orig:f,nuevos:[{...base,insumo:'STRETCH_17KG',factor:Number(f.factor)/17,nota:'rollo de 17 kg · '+f.factor+' kg ÷ 17'}]});
      }else if(f.insumo==='ETIQUETA'&&Number(f.factor)>0){
        if(l==='B7L')out.push({orig:f,nuevos:[{...base,insumo:'ETIQUETA_B7L'}]});
        else if(['PET1','PET2'].includes(l)){
          const nuevos=[...(presPorLinea[l]||[])].map(p=>({p,t:ETIQUETA_POR_TAMANO[tamanoPresentacion(p)]})).filter(x=>x.t)
            .map(x=>({...base,presentacion:x.p,insumo:x.t,nota:'etiqueta según la presentación'}));
          if(nuevos.length)out.push({orig:f,nuevos});
        }
      }
    });
    return out;
  }
  /* Para una migración desde cero: devuelve la lista final (lo que no cambia + las variantes). */
  function aplicarVariantes(factores){
    const mapa=variantesDeFactores(factores),cambia=new Set(mapa.map(m=>m.orig)),out=(factores||[]).filter(f=>!cambia.has(f));
    mapa.forEach(m=>m.nuevos.forEach(n=>{const f={...m.orig,...n,origen:m.orig.origen||'codigo'};f.id=idFactor(f);out.push(f);}));
    const vistos=new Set();return out.filter(f=>vistos.has(f.id)?false:(vistos.add(f.id),true));
  }

  global.glacialAsistenteNucleo={
    LINEAS,lineaInfo,codigoLinea,red,norm,bloqueDe,turnosDeBloque,claveCuadro,registrosVigentes,
    TIPOS_INSUMO,UNIDADES,validarInsumo,validarFactor,vigenteEn,factorVigente,teorico,idFactor,
    cuadrosDelBloque,cuadroAbierto,TIPOS_MOV,saldoInsumo,requerimientos,resumenInsumos,
    conciliar,movimientosCuadro,CAUSAS_MERMA,ETAPAS_MERMA,listaOk,validarListaMerma,validarMerma,consumoCatalogo,elegirVariante,mermaValidada,mermaRegistro,MERMA_REGISTRO,resumenMermas,
    ESTADOS_SOLICITUD,TRANSICIONES,ACTOR_ESTADO,puedeTransicion,aplicarEntrega,aplicarRecepcion,
    alertas,pendientesDeCierre,INSUMOS_BASE,factoresDesdeCodigo,fmt,
    INSUMOS_VARIANTE,CAPACIDAD_PREFORMA,ROLLO_KG,tamanoPresentacion,gramajeDe,variantesDeFactores,aplicarVariantes
  };
})(typeof window!=='undefined'?window:globalThis);
