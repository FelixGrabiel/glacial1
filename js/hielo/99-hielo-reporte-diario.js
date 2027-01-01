/* =====================================================================================================================
   GLACIAL · REPORTE HIELO · REPORTE DIARIO DE PRODUCCIÓN (mismo formato que el Excel de la planta) · docs/hielo/reporte-diario.md
   · Un «día de producción» = la NOCHE de la víspera (21:00 → 07:00) + el DÍA de la fecha (+ Intermedio), como en el Excel de la planta.
   · Kilos REALES: bolsas × kg reales por bolsa (3 kg → 3.25, 1.5 kg → 1.75; Configuración). Eficiencia = kg del turno ÷ capacidad del turno.
   · N.º de paletas = bolsas ÷ bolsas por paleta (3 kg → 300, 1.5 kg → 600; Configuración).
   · La semana va de domingo a sábado; cada columna lleva la noche de ese día y el día siguiente (domingo = noche 15/11 + día 16/11).
   Parte PURA (modelo y Excel, se prueba con node) + parte de pantalla (gráficas en canvas e imagen PNG para WhatsApp).
   ===================================================================================================================== */
(function(raiz){
  'use strict';
  const DIAS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const num=v=>{const n=Number(String(v===undefined||v===null?'':v).replace(',','.'));return Number.isFinite(n)?n:0;};
  const texto=v=>v===undefined||v===null?'':String(v).trim();
  const r2=v=>Math.round((Number(v)||0)*100)/100;
  const esFecha=f=>/^\d{4}-\d{2}-\d{2}$/.test(String(f||''));
  const ms=f=>{const [y,m,d]=f.split('-').map(Number);return Date.UTC(y,m-1,d);};
  const aFecha=t=>{const d=new Date(t);return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');};   // en UTC: sin zona horaria
  const sumar=(f,n)=>aFecha(ms(f)+n*86400000);
  const diaSemana=f=>new Date(ms(f)).getUTCDay();                 // 0 = domingo
  const dmy=f=>esFecha(f)?f.slice(8,10)+'/'+f.slice(5,7)+'/'+f.slice(2,4):'';
  const dmyLargo=f=>esFecha(f)?f.slice(8,10)+'/'+f.slice(5,7)+'/'+f.slice(0,4):'';
  const fechaLarga=f=>esFecha(f)?DIAS[diaSemana(f)].toLowerCase()+', '+Number(f.slice(8,10))+' de '+MESES[Number(f.slice(5,7))-1]+' de '+f.slice(0,4):'';
  /** Semana ISO (la «47» del reporte de la planta para el 19/11/2026). */
  function semanaISO(f){
    const d=new Date(ms(f));const dia=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-dia+3);
    const primero=new Date(Date.UTC(d.getUTCFullYear(),0,4));
    return 1+Math.round(((d-primero)/86400000-3+((primero.getUTCDay()+6)%7))/7);
  }
  const nucleo=()=>raiz.glacialHieloNucleo||(typeof require==='function'?require('./97-hielo.js'):null);
  const formato=(n,d)=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:d||0,maximumFractionDigits:d===undefined?0:d});
  const minutosDe=h=>{const m=/^(\d{2}):(\d{2})$/.exec(texto(h));return m?Number(m[1])*60+Number(m[2]):null;};

  /* ------------------------------------------------------------------ modelo (puro) */
  /** o = {fecha:'YYYY-MM-DD' (el DÍA), reportes:[hieloReportes], cfg:{pesos,bolsasPorPaleta,capacidadTurnoKg,presentaciones}, catalogo:[[marca,presentación]…]} */
  function modelo(o){
    o=o||{};const N=nucleo(),cfg=Object.assign({},N&&N.DEFECTO,o.cfg||{});
    const prodId=N&&N.PRODUCTOS&&N.PRODUCTOS[o.producto]?o.producto:'CUBOS',PROD=(N&&N.PRODUCTOS&&N.PRODUCTOS[prodId])||{id:'CUBOS',titulo:'HIELO EN CUBOS',unidad:'bolsas',una:'bolsa',metrica:'kg',unidadesPorJaba:0,presentaciones:[]};
    const enUnidades=PROD.metrica==='unidades';       // Vasos: lo que se mide son los vasos (no los kg)
    // Vista: AMBOS (día de producción: noche + día), NOCHE o DIA (solo ese turno; la fecha es la del propio turno).
    const vista=o.turno==='NOCHE'||o.turno==='DIA'?o.turno:'AMBOS',fecha=vista==='NOCHE'?sumar(o.fecha,1):o.fecha,fNoche=sumar(fecha,-1),ref=vista==='NOCHE'?fNoche:fecha;
    const reps=(o.reportes||[]).filter(Boolean).filter(r=>(N&&N.productoDe?N.productoDe(r):'CUBOS')===prodId).filter(r=>vista==='AMBOS'||(vista==='NOCHE'?r.turno==='NOCHE':r.turno!=='NOCHE'));
    const pesoReal=p=>{const v=num((cfg.pesos||{})[p]);if(v>0)return v;const f=num((PROD.pesos||{})[p]);if(f>0)return f;const d=num(((N&&N.DEFECTO)||{}).pesos&&N.DEFECTO.pesos[p]);return d>0?d:(N?N.kgNominal(p):0);};
    const peso=p=>enUnidades?1:pesoReal(p);      // peso de la medida principal del reporte: kg por bolsa, o 1 por vaso
    const porPaleta=p=>{const v=num((cfg.bolsasPorPaleta||{})[p]);return v>0?v:0;};
    const cap=!enUnidades&&num(cfg.capacidadTurnoKg)>0?num(cfg.capacidadTurnoKg):0;
    const porJaba=num(cfg.unidadesPorJaba)>0?num(cfg.unidadesPorJaba):num(PROD.unidadesPorJaba);
    const de=(f,turnos)=>reps.filter(r=>r.fecha===f&&turnos.includes(r.turno));
    const kgDe=lista=>r2(lista.reduce((s,r)=>s+(r.produccion||[]).reduce((t,p)=>t+Math.max(0,Math.round(num(p.bolsas)))*peso(texto(p.presentacion)),0),0));
    // 07/12/2026 · kg NETOS (los de Avance y cierre: 3 / 1.5) para conciliar con el bruto (3.25 / 1.75). Vasos: no aplica.
    const pesoNeto=p=>N&&N.kgNeto?N.kgNeto(p):pesoReal(p);
    const kgNetoDe=lista=>enUnidades?0:r2(lista.reduce((s,r)=>s+(r.produccion||[]).reduce((t,p)=>t+Math.max(0,Math.round(num(p.bolsas)))*pesoNeto(texto(p.presentacion)),0),0));
    const kgRealDe=lista=>r2(lista.reduce((s,r)=>s+(r.produccion||[]).reduce((t,p)=>t+Math.max(0,Math.round(num(p.bolsas)))*pesoReal(texto(p.presentacion)),0),0));
    const catalogo=(o.catalogo&&o.catalogo.length?o.catalogo:[]).map(x=>[texto(x[0]),texto(x[1])]);
    const claves=new Set(catalogo.map(x=>x[0]+'|'+x[1]));
    // Filas: el catálogo de la planta (mismo orden que el Excel) y, al final, lo producido que no esté en el catálogo.
    const extras=[];
    reps.filter(r=>(r.fecha===fNoche&&r.turno==='NOCHE')||(r.fecha===fecha&&['DÍA','INTERMEDIO'].includes(r.turno))).forEach(r=>(r.produccion||[]).forEach(p=>{
      const k=texto(p.marca)+'|'+texto(p.presentacion);if(texto(p.marca)&&texto(p.presentacion)&&!claves.has(k)){claves.add(k);extras.push([texto(p.marca),texto(p.presentacion)]);}
    }));
    const pares=catalogo.concat(extras);
    const etiqueta=(m,p)=>prodId==='VASOS'?m.toUpperCase():m.toUpperCase()+' ('+p.replace(/\s+/g,'').toUpperCase()+')';

    // Merma del turno (24/11/2026): suma por ítem, marca y unidad (UND o KG); solo cantidades mayores que 0.
    function mermasDe(lista){
      const mp=new Map();
      lista.forEach(r=>(r.mermas||[]).forEach(x=>{const c=num(x.cantidad);if(!(c>0))return;const u=texto(x.unidad)||'UND',k=texto(x.item)+'|'+texto(x.marca)+'|'+texto(x.presentacion)+'|'+u;
        const a=mp.get(k)||{item:texto(x.item)||'Sin ítem',marca:texto(x.marca),presentacion:texto(x.presentacion),unidad:u,cantidad:0};a.cantidad=Math.round((a.cantidad+c)*1000)/1000;mp.set(k,a);}));
      return [...mp.values()];
    }
    function turno(clave,nombre,lista,f){
      // mapa: por marca|presentación (todo el turno) · mapaE: por estación|marca|presentación (tabla separada por estación, 24/11/2026)
      const mapa=new Map(),mapaE=new Map();
      const sumar1=(mp,k,p,b)=>{const x=mp.get(k)||{bolsas:0,lotes:[],horas:0,vence:[],notas:[]};if(texto(p.nota)&&!x.notas.includes(texto(p.nota)))x.notas.push(texto(p.nota));
        x.bolsas+=b;if(texto(p.lote)&&!x.lotes.includes(texto(p.lote)))x.lotes.push(texto(p.lote));
        if(num(p.horas)>0)x.horas+=num(p.horas);if(texto(p.vence)&&!x.vence.includes(texto(p.vence)))x.vence.push(texto(p.vence));
        mp.set(k,x);};
      lista.forEach(r=>(r.produccion||[]).forEach(p=>{
        const b=Math.max(0,Math.round(num(p.bolsas)));if(!b)return;
        const k=texto(p.marca)+'|'+texto(p.presentacion);
        sumar1(mapa,k,p,b);sumar1(mapaE,texto(p.estacion)+'|'+k+'|'+(texto(p.bolsa)&&texto(p.bolsa).toLowerCase()!==texto(p.marca).toLowerCase()?texto(p.bolsa):''),p,b);      // por estación también por bolsa usada (24/11/2026)
      }));
      const armar=(x,p)=>{if(!x)return {bolsas:0,horas:null,paletas:null,jabas:null,lote:'',vence:'',kg:0,pesoKg:0,notas:[]};
        const pal=porPaleta(p);return {notas:x.notas,bolsas:x.bolsas,horas:x.horas>0?r2(x.horas):null,paletas:pal>0?r2(x.bolsas/pal):null,jabas:porJaba>0?r2(x.bolsas/porJaba):null,lote:x.lotes.join(' / '),vence:x.vence.join(' / '),kg:r2(x.bolsas*peso(p)),pesoKg:r2(x.bolsas*pesoReal(p))};};
      const celda=(m,p)=>armar(mapa.get(m+'|'+p),p);
      const celdaE=(e,m,p,b)=>armar(mapaE.get(e+'|'+m+'|'+p+'|'+(b||'')),p);
      const clavesE=[...mapaE.keys()];
      const porPres=new Map();
      mapa.forEach((x,k)=>{const p=k.split('|')[1];const a=porPres.get(p)||{bolsas:0,kg:0,pesoKg:0};a.bolsas+=x.bolsas;a.kg=r2(a.kg+x.bolsas*peso(p));a.pesoKg=r2(a.pesoKg+x.bolsas*pesoReal(p));porPres.set(p,a);});
      const bolsas=[...mapa.values()].reduce((s,x)=>s+x.bolsas,0),kg=kgDe(lista),pesoKg=kgRealDe(lista);
      const sup=[...new Set(lista.map(r=>texto(r.supervisor)).filter(Boolean))];
      const ini=lista.map(r=>texto(r.horaInicio)).filter(Boolean).sort(),fin=lista.map(r=>texto(r.horaFin)).filter(Boolean).sort();
      const i0=ini[0]||'',f0=fin.length?fin[fin.length-1]:'';
      let jornada=null;if(minutosDe(i0)!==null&&minutosDe(f0)!==null){jornada=r2(((minutosDe(f0)-minutosDe(i0)+1440)%1440)/60);}
      const estado=!lista.length?'SIN_REPORTE':lista.every(r=>r.estado==='FINALIZADO')?'FINALIZADO':'EN_REGISTRO';
      return {clave,nombre,fecha:f,fechaTxt:dmy(f),estado,reportes:lista.length,bolsas,kg,pesoKg,kgNeto:kgNetoDe(lista),jabas:porJaba>0?r2(bolsas/porJaba):null,personas:lista.reduce((s,r)=>Math.max(s,num(r.personas)),0)||null,personal:[...new Set(lista.flatMap(r=>Array.isArray(r.personal)?r.personal:[]))],eficiencia:cap>0&&lista.length?r2(kg/cap*100):null,
        porPresentacion:Object.fromEntries(porPres),supervisor:sup.join(', '),ingreso:i0,salida:f0,jornadaH:jornada,
        observaciones:lista.filter(r=>texto(r.observaciones)).map(r=>texto(r.observaciones)).join('\n'),
        paradas:lista.flatMap(r=>(r.paradas||[]).map(p=>({turno:r.turno,motivo:texto(p.motivo)||'Sin motivo',equipo:texto(p.equipo),minutos:Math.max(0,num(p.minutos)),nota:texto(p.nota)}))).filter(p=>p.minutos>0),
        mermas:mermasDe(lista),celda,celdaE,clavesE};
    }
    const noche=turno('NOCHE','NOCHE',de(fNoche,['NOCHE']),fNoche);
    const dia=turno('DIA','DÍA',de(fecha,['DÍA','INTERMEDIO']),fecha);
    const filas=pares.map(([m,p])=>({marca:m,presentacion:p,etiqueta:etiqueta(m,p),noche:noche.celda(m,p),dia:dia.celda(m,p)}));
    // Reporte por marca separado por estación (24/11/2026): un bloque por estación (Env. automática, Tolva manual…; sin estación al final),
    // solo con las marcas producidas allí (en el orden del catálogo) y su subtotal. Respeta la vista (solo noche / solo día).
    const clavesVista=(vista!=='DIA'?noche.clavesE:[]).concat(vista!=='NOCHE'?dia.clavesE:[]);
    const nombresE=[...new Set(clavesVista.map(k=>k.split('|')[0]))].sort((a,b)=>(a===''?1:0)-(b===''?1:0)||a.localeCompare(b,'es'));
    let nFila=0;
    const porEstacion=nombresE.map(e=>{
      // claves marca|presentación|bolsa de esta estación; orden: catálogo, luego lo que no está; la bolsa de la marca antes que otra bolsa
      const hay=[...new Set(clavesVista.filter(k=>k.split('|')[0]===e).map(k=>k.split('|').slice(1).join('|')))].map(k=>k.split('|'));
      const pos=([m,p])=>{const i=pares.findIndex(x=>x[0]===m&&x[1]===p);return i<0?1e6:i;};
      const filasE=hay.sort((a,b)=>pos(a)-pos(b)||(a[2]?1:0)-(b[2]?1:0)||String(a[2]).localeCompare(String(b[2]),'es'))
        .map(([m,p,bo])=>{const cn=noche.celdaE(e,m,p,bo),cd=dia.celdaE(e,m,p,bo);      // en «solo día» la noche no trae reportes (y al revés)
          return {n:++nFila,marca:m,presentacion:p,bolsa:bo||'',etiqueta:etiqueta(m,p)+(bo?' · '+(prodId==='VASOS'?'vaso ':'bolsa ')+bo:''),notas:[...new Set((cn.notas||[]).concat(cd.notas||[]))],noche:cn,dia:cd};});
      const sub=k=>{const l=filasE.map(x=>x[k]);
        return {bolsas:l.reduce((q,c)=>q+c.bolsas,0),paletas:r2(l.reduce((q,c)=>q+(c.paletas||0),0)),jabas:r2(l.reduce((q,c)=>q+(c.jabas||0),0)),kg:r2(l.reduce((q,c)=>q+c.kg,0)),pesoKg:r2(l.reduce((q,c)=>q+c.pesoKg,0)),horas:r2(l.reduce((q,c)=>q+(c.horas||0),0))||null};};
      return {estacion:e,nombre:e?e.toUpperCase():'SIN ESTACIÓN',filas:filasE,noche:sub('noche'),dia:sub('dia')};
    });
    // Detalle de envasado (24/11/2026): filas en otra bolsa y notas de las filas, para las observaciones del Excel, la pantalla y la imagen.
    const detalleEnvasado=porEstacion.flatMap(es=>es.filas.filter(f=>f.bolsa||f.notas.length).map(f=>{
      const b=f.noche.bolsas+f.dia.bolsas,nom=f.marca+(prodId==='VASOS'?'':' '+f.presentacion);
      return nom+(f.bolsa?' → '+formato(b)+' '+PROD.unidad+' en '+(prodId==='VASOS'?'vaso ':'bolsa ')+f.bolsa+(es.estacion?' ('+es.estacion+')':''):(es.estacion?' ('+es.estacion+')':''))+(f.notas.length?'. Nota: '+f.notas.join(' · '):'')+'.';}));
    // Merma del día: una fila por ítem + marca + unidad, con la cantidad de la noche, del día y el total (solo los turnos de la vista).
    const mermas=(()=>{const mp=new Map(),poner=(lista,k)=>lista.forEach(x=>{const c=x.item+'|'+x.marca+'|'+(x.presentacion||'')+'|'+x.unidad;const a=mp.get(c)||{item:x.item,marca:x.marca,presentacion:x.presentacion||'',unidad:x.unidad,noche:0,dia:0,total:0};a[k]=x.cantidad;a.total=Math.round((a.noche+a.dia)*1000)/1000;mp.set(c,a);});
      if(vista!=='DIA')poner(noche.mermas,'noche');if(vista!=='NOCHE')poner(dia.mermas,'dia');
      return [...mp.values()].sort((a,b)=>a.item.localeCompare(b.item)||a.marca.localeCompare(b.marca)||String(a.presentacion).localeCompare(String(b.presentacion),'es',{numeric:true})||a.unidad.localeCompare(b.unidad));})();
    // Presentaciones del resumen: las configuradas más las producidas, de mayor a menor.
    const presLista=[...new Set((cfg.presentaciones||[]).concat(Object.keys(noche.porPresentacion),Object.keys(dia.porPresentacion)))]
      .sort((a,b)=>(N?N.kgNominal(b)-N.kgNominal(a):0)||a.localeCompare(b));
    const presentaciones=presLista.map(p=>({presentacion:p,noche:noche.porPresentacion[p]||{bolsas:0,kg:0},dia:dia.porPresentacion[p]||{bolsas:0,kg:0}}));
    // Semana de domingo a sábado: cada columna = noche del día + día siguiente.
    const inicio=vista==='DIA'?sumar(fecha,-diaSemana(fecha)):sumar(fNoche,-diaSemana(fNoche));
    const dias=DIAS.map((nombre,i)=>{
      const tn=sumar(inicio,vista==='DIA'?i-1:i),td=sumar(tn,1),ln=de(tn,['NOCHE']),ld=de(td,['DÍA','INTERMEDIO']);
      const kn=kgDe(ln),kd=kgDe(ld);
      return {nombre,fechaTN:tn,fechaTD:td,kgTN:kn,kgTD:kd,total:r2(kn+kd),totalNeto:r2(kgNetoDe(ln)+kgNetoDe(ld)),hayTN:ln.length>0,hayTD:ld.length>0,hayDatos:ln.length>0||ld.length>0,fechaMostrar:vista==='DIA'?td:tn,actual:vista==='DIA'?td===fecha:tn===fNoche};
    });
    const conDatos=dias.filter(d=>d.hayDatos);
    const totalSemana=r2(dias.reduce((s,d)=>s+d.total,0));
    // Paradas con minutos registrados, por motivo (Pareto).
    const pm=new Map();noche.paradas.concat(dia.paradas).forEach(p=>{const a=pm.get(p.motivo)||{motivo:p.motivo,minutos:0,eventos:0};a.minutos+=p.minutos;a.eventos++;pm.set(p.motivo,a);});
    const paradas=[...pm.values()].sort((a,b)=>b.minutos-a.minutos);
    /* ---- Tendencias (gráficas 5 a 7) ---- */
    const dias2=[7,14,21].includes(Number(o.dias))?Number(o.dias):14,desde=sumar(ref,-(dias2-1));
    // Carta de control: un punto por día de producción (noche + día siguiente) con ambos turnos reportados, últimos 30 días. Los límites salen de los días ya
    // FINALIZADOS (método de rango móvil: promedio ± 2.66 × rango móvil medio) y solo se calculan con 8 o más.
    const puntos=[];
    for(let i=29;i>=0;i--){
      const tn=sumar(fNoche,-i),td=sumar(tn,1),ln=de(tn,['NOCHE']),ld=de(td,['DÍA','INTERMEDIO']);
      if(vista==='AMBOS'?(!ln.length||!ld.length):!(ln.length||ld.length))continue;
      puntos.push({fechaTN:tn,fechaTD:td,fechaMostrar:vista==='DIA'?td:tn,kg:r2(kgDe(ln)+kgDe(ld)),provisional:![...ln,...ld].every(r=>r.estado==='FINALIZADO')});
    }
    const base=puntos.filter(p=>!p.provisional),control={puntos,completos:base.length,suficiente:base.length>=8,mu:0,ucl:0,lcl:0,fuera:[],racha:null};
    if(base.length>=2){
      const x=base.map(p=>p.kg),mu=x.reduce((a,b)=>a+b,0)/x.length,mr=x.slice(1).map((v,i)=>Math.abs(v-x[i])),mrb=mr.reduce((a,b)=>a+b,0)/mr.length;
      control.mu=r2(mu);control.ucl=r2(mu+2.66*mrb);control.lcl=r2(Math.max(0,mu-2.66*mrb));
      if(control.suficiente){
        control.fuera=puntos.filter(p=>p.kg>control.ucl||p.kg<control.lcl).map(p=>p.fechaTN);
        // Racha: 7 o más días seguidos (los últimos) del mismo lado del promedio.
        let n=0,lado=0;for(let i=base.length-1;i>=0;i--){const l=base[i].kg>mu?1:base[i].kg<mu?-1:0;if(!l||(lado&&l!==lado))break;lado=l;n++;}
        if(n>=7)control.racha={n,lado:lado>0?'encima':'debajo'};
      }
    }
    // Mezcla por marca: kilos reales del período (los últimos 7, 14 o 21 días hasta la fecha del reporte), 3 kg y 1.5 kg por separado.
    const enPeriodo=reps.filter(r=>r.fecha>=desde&&r.fecha<=ref),mm=new Map();
    enPeriodo.forEach(r=>(r.produccion||[]).forEach(p=>{
      const b=Math.max(0,Math.round(num(p.bolsas))),mk=texto(p.marca),pr=texto(p.presentacion);if(!b||!mk)return;
      const a=mm.get(mk)||{marca:mk,bolsas:0,kgPorPres:{}};a.bolsas+=b;a.kgPorPres[pr]=r2((a.kgPorPres[pr]||0)+b*peso(pr));mm.set(mk,a);}));
    const marcas=[...mm.values()].map(a=>Object.assign(a,{kg:r2(Object.values(a.kgPorPres).reduce((s,v)=>s+v,0))})).sort((a,b)=>b.kg-a.kg);
    const presPeriodo=[...new Set(marcas.flatMap(a=>Object.keys(a.kgPorPres)))].sort((a,b)=>(N?N.kgNominal(b)-N.kgNominal(a):0)||a.localeCompare(b));
    const kgPeriodo=r2(marcas.reduce((s,a)=>s+a.kg,0));marcas.forEach(a=>{a.pct=kgPeriodo>0?r2(a.kg/kgPeriodo*100):0;});
    // Mapa de calor: una celda por fecha y turno (Día incluye Intermedio); null = sin reporte.
    const fechasMapa=Array.from({length:dias2},(_,i)=>sumar(desde,i));
    const celdaMapa=(f,ts)=>{const l=de(f,ts);return l.length?kgDe(l):null;};
    const mapa={fechas:fechasMapa,dia:fechasMapa.map(f=>celdaMapa(f,['DÍA','INTERMEDIO'])),noche:fechasMapa.map(f=>celdaMapa(f,['NOCHE']))};
    const paresMapa=fechasMapa.filter((f,i)=>mapa.dia[i]>0&&mapa.noche[i]>0);
    mapa.nochePorEncima=paresMapa.filter(f=>{const i=fechasMapa.indexOf(f);return mapa.noche[i]>mapa.dia[i];}).length;mapa.diasConAmbos=paresMapa.length;
    return {fecha,fNoche,fechaLarga:fechaLarga(ref),semanaNum:semanaISO(ref),titulo:'REPORTE DIARIO DE PRODUCCIÓN',subtitulo:PROD.titulo+(vista==='NOCHE'?' · TURNO NOCHE':vista==='DIA'?' · TURNO DÍA':''),vista,
      periodo:{dias:dias2,desde,hasta:ref},control,marcas,presPeriodo,kgPeriodo,mapa,
      mermas,porEstacion,detalleEnvasado,
      producto:prodId,unidad:PROD.unidad,una:PROD.una,unidadMetrica:enUnidades?PROD.unidad:'kg',enUnidades,extra:prodId==='CUBOS'?'paletas':(porJaba>0?'jabas':null),porJaba,
      capacidad:cap,pesos:Object.fromEntries(presLista.map(p=>[p,pesoReal(p)])),noche,dia,filas,presentaciones,
      totalDiaKg:r2(noche.kg+dia.kg),totalSemanaKg:totalSemana,
      totalDiaNeto:r2(noche.kgNeto+dia.kgNeto),totalSemanaNeto:r2(dias.reduce((s,d)=>s+d.totalNeto,0)),
      conNeto:!enUnidades&&Math.abs(r2(dias.reduce((s,d)=>s+d.totalNeto,0))-totalSemana)>=0.05,
      semana:{inicio,fin:sumar(inicio,6),dias,promedio:conDatos.length?r2(conDatos.reduce((s,d)=>s+d.total,0)/conDatos.length):0},
      paradas,paradasMin:paradas.reduce((s,p)=>s+p.minutos,0),
      hayDatos:noche.reportes+dia.reportes>0};
  }

  /* ------------------------------------------------------------------ Excel (puro: recibe ExcelJS) */
  const AZUL='FF0A2745',GRIS='FFD9D9D9',CELESTE='FFBDD7EE',NARANJA='FFFCE4D6',BLANCO='FFFFFFFF';
  const borde={top:{style:'thin',color:{argb:'FF9AA7B2'}},left:{style:'thin',color:{argb:'FF9AA7B2'}},bottom:{style:'thin',color:{argb:'FF9AA7B2'}},right:{style:'thin',color:{argb:'FF9AA7B2'}}};
  /** imgs = {capacidad, presentacion, semana, paradas}: data URL PNG (o null: se omiten las gráficas, p. ej. en las pruebas). */
  function construirExcel(ExcelJS,m,imgs){
    imgs=imgs||{};
    const wb=new ExcelJS.Workbook();wb.creator='GLACIAL';wb.created=new Date();
    const ws=wb.addWorksheet('Reporte diario',{pageSetup:{orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,paperSize:9},views:[{showGridLines:false}]});
    // Columnas de cada turno: unidades, tiempo, [paletas | jabas], lote, vencimiento y peso (Cubos: paletas · Vasos: jabas · Premium: sin esa columna).
    const extraNom=m.extra==='paletas'?'N° PALETAS':m.extra==='jabas'?'N° JABAS':null,uMay=m.unidadMetrica.toUpperCase();
    const cab=[String(m.unidad).toUpperCase(),'TIEMPO (H)'].concat(extraNom?[extraNom]:[],['LOTE','F. VENCIMIENTO','PESO (KG)']);
    const nb=cab.length,Lc=n=>String.fromCharCode(64+n),cNo=2,cDi=2+nb,ult=1+2*nb;      // cNo/cDi: primera columna del bloque de la noche y del día; ult: última columna
    const anchos=[9,9].concat(extraNom?[10]:[],[12,13,12]);
    ws.columns=[{width:26}].concat(Array.from({length:2*nb},(_,i)=>({width:anchos[i%nb]})));
    const celda=(ref,v,o)=>{o=o||{};const c=ws.getCell(ref);c.value=v;if(o.fmt)c.numFmt=o.fmt;c.font={name:'Arial',size:o.size||10,bold:!!o.bold,color:o.color?{argb:o.color}:undefined,italic:!!o.italic};
      if(o.fill)c.fill={type:'pattern',pattern:'solid',fgColor:{argb:o.fill}};c.alignment={horizontal:o.align||'center',vertical:'middle',wrapText:!!o.wrap};if(o.borde!==false)c.border=borde;return c;};
    const unir=(rango,v,o)=>{ws.mergeCells(rango);return celda(rango.split(':')[0],v,o);};
    unir('A1:'+Lc(ult)+'1',m.titulo,{size:18,bold:true,borde:false});ws.getRow(1).height=30;
    unir('A2:'+Lc(ult)+'2',m.subtitulo,{size:12,bold:true,borde:false});
    unir('A3:'+Lc(ult)+'3',m.fechaLarga.charAt(0).toUpperCase()+m.fechaLarga.slice(1),{size:10,bold:true,align:'right',borde:false});
    // Totales
    celda('A5','TURNO NOCHE',{bold:true,align:'left',color:'FFC00000'});unir('B5:C5',m.vista==='DIA'?null:m.noche.kg,{fmt:'#,##0.00',bold:true,color:'FFC00000'});celda('D5',uMay,{align:'left'});
    celda('A6','TURNO DÍA',{bold:true,align:'left',color:'FFC00000'});unir('B6:C6',m.vista==='NOCHE'?null:m.dia.kg,{fmt:'#,##0.00',bold:true,color:'FFC00000'});celda('D6',uMay,{align:'left'});
    celda('A7',m.vista==='AMBOS'?'TOTAL SEMANA':'SEMANA (SOLO '+(m.vista==='NOCHE'?'NOCHE':'DÍA')+')',{bold:true,align:'left',color:'FF2E7D32'});unir('B7:C7',m.totalSemanaKg,{fmt:'#,##0.00',bold:true,color:'FF2E7D32'});celda('D7',uMay,{align:'left'});
    celda('F5','SEMANA',{bold:true});celda('G5',m.semanaNum,{bold:true});
    if(m.capacidad){celda('F6','CAPACIDAD / TURNO',{bold:true,size:9});unir('G6:H6',m.capacidad,{fmt:'#,##0',size:9});}
    // Personal
    celda('A9','REPORTE DE PERSONAL',{bold:true,fill:BLANCO});
    [['NOCHE',m.noche,Lc(cNo),Lc(cDi-1),GRIS],['DÍA',m.dia,Lc(cDi),Lc(ult),CELESTE]].forEach(([n,t,a,b,col])=>{
      const fuera=(n==='NOCHE'&&m.vista==='DIA')||(n==='DÍA'&&m.vista==='NOCHE');
      unir(a+'9:'+b+'9',fuera?'TURNO '+n+' · NO INCLUIDO EN ESTE REPORTE':'TURNO '+n+' · '+(t.fechaTxt||''),{bold:true,fill:col});
      unir(a+'10:'+b+'10',fuera?'':'Ingreso '+(t.ingreso||'—')+' · Salida '+(t.salida||'—')+(t.jornadaH!==null?' · Jornada '+t.jornadaH.toFixed(2)+' h':''),{fill:col});
      unir(a+'11:'+b+'11',fuera?'':'Supervisor: '+(t.supervisor||'—')+(t.personas?' · Personas: '+t.personas:''),{fill:col});});
    celda('A10','INGRESO / SALIDA',{align:'left'});celda('A11','RESPONSABLE / PERSONAS',{align:'left'});
    // Tabla por marca
    celda('A13','REPORTE POR MARCA',{bold:true,fill:BLANCO});
    unir(Lc(cNo)+'13:'+Lc(cDi-1)+'13',m.vista==='DIA'?'NOCHE · NO INCLUIDO':'NOCHE · '+DIAS[diaSemana(m.fNoche)]+' '+m.noche.fechaTxt,{bold:true,fill:GRIS});
    unir(Lc(cDi)+'13:'+Lc(ult)+'13',m.vista==='NOCHE'?'DÍA · NO INCLUIDO':'DÍA · '+DIAS[diaSemana(m.fecha)]+' '+m.dia.fechaTxt,{bold:true,fill:CELESTE});
    celda('A14',m.producto==='VASOS'?'MARCA':'PRESENTACIÓN',{bold:true,align:'left'});
    cab.forEach((t,i)=>{celda(Lc(cNo+i)+'14',t,{bold:true,fill:GRIS,size:9,wrap:true});celda(Lc(cDi+i)+'14',t,{bold:true,fill:CELESTE,size:9,wrap:true});});
    let f=15;
    const valorExtra=c=>m.extra==='paletas'?c.paletas:c.jabas;
    const fmtCol=['#,##0','0.00'].concat(extraNom?['0.00']:[],[null,null,'#,##0.00']);
    // Un bloque por estación (24/11/2026): encabezado, marcas producidas allí y subtotal; luego el TOTAL del turno.
    const AMARILLO='FFFFF2CC';
    if(!m.porEstacion.length){unir('A'+f+':'+Lc(ult)+f,'Sin producción registrada',{italic:true,color:'FF6B7A88'});f++;}
    m.porEstacion.forEach(es=>{
      unir('A'+f+':'+Lc(ult)+f,es.nombre,{bold:true,align:'left',fill:AZUL,color:BLANCO});f++;
      es.filas.forEach(fi=>{
        celda('A'+f,fi.n+'  '+fi.etiqueta,{align:'left'});
        [[cNo,fi.noche],[cDi,fi.dia]].forEach(([ini,c])=>{
          const vacio=!c.bolsas,v=[vacio?null:c.bolsas,c.horas].concat(extraNom?[valorExtra(c)]:[],[c.lote||null,c.vence||null,vacio?null:c.pesoKg]);
          v.forEach((x,i)=>celda(Lc(ini+i)+f,x,{fmt:fmtCol[i]||undefined,bold:i===0||i===nb-1}));
        });
        f++;
      });
      celda('A'+f,'Subtotal '+(es.estacion||'sin estación'),{bold:true,align:'left',fill:AMARILLO});
      [[cNo,es.noche],[cDi,es.dia]].forEach(([ini,t])=>{
        const v=[t.bolsas||null,t.horas].concat(extraNom?[(valorExtra(t))||null]:[],[null,null,t.pesoKg||null]);
        v.forEach((x,i)=>celda(Lc(ini+i)+f,x,{fmt:fmtCol[i]||undefined,bold:x!==null,fill:AMARILLO}));
      });
      f++;
    });
    celda('A'+f,'TOTAL',{bold:true,align:'left',fill:'FFF2F2F2'});
    [[cNo,m.noche,'noche'],[cDi,m.dia,'dia']].forEach(([ini,t,k])=>{
      const v=[t.bolsas||null,null].concat(extraNom?[r2(m.filas.reduce((s,x)=>s+((valorExtra(x[k]))||0),0))||null]:[],[null,null,t.pesoKg||null]);
      v.forEach((x,i)=>celda(Lc(ini+i)+f,x,{fmt:fmtCol[i]||undefined,bold:x!==null,fill:'FFF2F2F2'}));
    });
    const filaTotal=f;f+=2;
    // Merma (24/11/2026): ítem, marca, presentación (04/12/2026), unidad y cantidad por turno, con el total.
    celda('A'+f,'MERMA',{bold:true,fill:BLANCO});
    const mNo=Lc(cNo)+f+':'+Lc(cNo+1)+f,mMa=Lc(cNo+2)+f,mPr=Lc(cNo+3)+f,mUn=Lc(cNo+4)+f,mN=Lc(cNo+5)+f,mD=Lc(cNo+6)+f,mT=Lc(cNo+7)+f;
    [[mNo,'ÍTEM'],[mMa,'MARCA'],[mPr,'PRESENTACIÓN'],[mUn,'UNIDAD'],[mN,'NOCHE'],[mD,'DÍA'],[mT,'TOTAL']].forEach(([rg,t])=>{const o={bold:true,size:9,fill:t==='NOCHE'?GRIS:t==='DÍA'?CELESTE:'FFF2F2F2'};rg.includes(':')?unir(rg,t,o):celda(rg,t,o);});
    f++;
    if(!m.mermas.length){unir(Lc(cNo)+f+':'+Lc(cNo+7)+f,'Sin merma registrada',{italic:true,color:'FF6B7A88'});f++;}
    m.mermas.forEach(x=>{const fmtM=x.unidad==='KG'?'#,##0.000':'#,##0.###';
      unir(Lc(cNo)+f+':'+Lc(cNo+1)+f,x.item,{align:'left'});celda(Lc(cNo+2)+f,x.marca||'—',{align:'left'});celda(Lc(cNo+3)+f,x.presentacion||'—');celda(Lc(cNo+4)+f,x.unidad);
      celda(Lc(cNo+5)+f,m.vista==='DIA'?null:(x.noche||null),{fmt:fmtM,fill:GRIS});celda(Lc(cNo+6)+f,m.vista==='NOCHE'?null:(x.dia||null),{fmt:fmtM,fill:CELESTE});
      celda(Lc(cNo+7)+f,{formula:'SUM('+Lc(cNo+5)+f+':'+Lc(cNo+6)+f+')',result:x.total},{fmt:fmtM,bold:true});f++;});
    f++;
    // Gráficas (imágenes) en 2 × 2
    const colDer=nb===6?6.15:5.2;
    const pos=[['capacidad',0,0],['presentacion',colDer,0],['semana',0,1],['paradas',colDer,1],['control',0,2],['marcas',colDer,2],['mapa',0,3]];
    const alto=17;let hayImg=false,filasImg=0;
    pos.forEach(([k,c,r])=>{
      const im=imgs[k];if(!im)return;hayImg=true;filasImg=Math.max(filasImg,r+1);
      const datos=typeof im==='string'?im:im.data,ancho=k==='mapa'?1250:(c===0?640:600),altoPx=(typeof im==='object'&&im.w&&im.h)?Math.round(ancho*im.h/im.w):alto*20-6;
      const id=wb.addImage({base64:datos,extension:'png'});
      ws.addImage(id,{tl:{col:c,row:f-1+r*alto},ext:{width:ancho,height:Math.min(altoPx,alto*20-6)}});
    });
    if(hayImg)f+=filasImg*alto+1;
    // Observaciones, merma y firmas
    celda('A'+f,'OBSERVACIONES:',{bold:true,align:'left',borde:false});
    unir('B'+f+':'+Lc(ult)+f,[m.noche.observaciones&&('NOCHE: '+m.noche.observaciones.replace(/\n/g,' · ')),m.dia.observaciones&&('DÍA: '+m.dia.observaciones.replace(/\n/g,' · '))].filter(Boolean).join('\n')||'—',{align:'left',wrap:true,borde:false});
    ws.getRow(f).height=Math.max(30,15*Math.ceil(((m.noche.observaciones+m.dia.observaciones).length||1)/120));
    if(m.detalleEnvasado&&m.detalleEnvasado.length){      // 24/11/2026: bolsa usada y notas de las filas de producción
      f++;celda('A'+f,'DETALLE DE ENVASADO:',{bold:true,align:'left',borde:false});
      unir('B'+f+':'+Lc(ult)+f,m.detalleEnvasado.join('\n'),{align:'left',wrap:true,borde:false});
      ws.getRow(f).height=Math.max(18,16*m.detalleEnvasado.length);
    }
    f+=3;
    ['Líder de línea','Encargados de máquinas de HIELO',m.noche.supervisor||m.dia.supervisor?('Supervisor(a) de Producción · '+[m.noche.supervisor,m.dia.supervisor].filter(Boolean).join(' / ')):'Supervisor(a) de Producción'].forEach((t,i)=>{
      const rango=['A'+f+':C'+f,'E'+f+':H'+f,Lc(nb===6?ult-3:ult-2)+f+':'+Lc(ult)+f][i];ws.mergeCells(rango);const c=ws.getCell(rango.split(':')[0]);c.value=t;c.font={name:'Arial',size:9,italic:true};c.alignment={horizontal:'center'};c.border={top:{style:'thin'}};});
    // ---- Hoja 2: resumen y semana
    const w2=wb.addWorksheet('Resumen y semana',{pageSetup:{orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,paperSize:9},views:[{showGridLines:false}]});
    w2.columns=[{width:30}].concat(Array.from({length:14},()=>({width:12})));
    const c2=(ref,v,o)=>{o=o||{};const c=w2.getCell(ref);c.value=v;if(o.fmt)c.numFmt=o.fmt;c.font={name:'Arial',size:o.size||10,bold:!!o.bold};if(o.fill)c.fill={type:'pattern',pattern:'solid',fgColor:{argb:o.fill}};c.alignment={horizontal:o.align||'center',vertical:'middle'};c.border=borde;return c;};
    const u2=(rango,v,o)=>{w2.mergeCells(rango);return c2(rango.split(':')[0],v,o);};
    const UN=String(m.unidad).toUpperCase();
    c2('A1','PRODUCCIÓN – '+(m.producto==='VASOS'?'MARCA':'PRESENTACIÓN'),{bold:true,align:'left'});
    u2('B1:C1','NOCHE · '+UN+' / PESO (KG)',{bold:true,fill:GRIS,size:9});u2('D1:E1','DÍA · '+UN+' / PESO (KG)',{bold:true,fill:CELESTE,size:9});
    // Vasos: una fila por marca; Cubos y Premium: una fila por presentación.
    const filasRes=m.producto==='VASOS'?m.filas.filter(x=>x.noche.bolsas||x.dia.bolsas).map(x=>({nombre:x.marca.toUpperCase(),noche:{bolsas:x.noche.bolsas,pesoKg:x.noche.pesoKg},dia:{bolsas:x.dia.bolsas,pesoKg:x.dia.pesoKg}}))
      :m.presentaciones.map(p=>({nombre:'PRESENTACIÓN '+etiquetaPres(p.presentacion),noche:{bolsas:p.noche.bolsas,pesoKg:p.noche.pesoKg},dia:{bolsas:p.dia.bolsas,pesoKg:p.dia.pesoKg}}));
    filasRes.forEach((p,i)=>{const r=2+i;c2('A'+r,p.nombre,{align:'left'});
      c2('B'+r,p.noche.bolsas||null,{fmt:'#,##0'});c2('C'+r,p.noche.pesoKg||null,{fmt:'#,##0.00'});c2('D'+r,p.dia.bolsas||null,{fmt:'#,##0'});c2('E'+r,p.dia.pesoKg||null,{fmt:'#,##0.00'});});
    let r=2+filasRes.length;
    c2('A'+r,'PRODUCCIÓN POR TURNO ('+uMay+')',{bold:true,align:'left'});u2('B'+r+':C'+r,m.noche.kg,{fmt:'#,##0.00',bold:true,fill:GRIS});u2('D'+r+':E'+r,m.dia.kg,{fmt:'#,##0.00',bold:true,fill:CELESTE});r++;
    if(m.capacidad){c2('A'+r,'EFICIENCIA REAL (%)',{bold:true,align:'left'});u2('B'+r+':C'+r,m.noche.eficiencia,{fmt:'0.00',bold:true,fill:GRIS});u2('D'+r+':E'+r,m.dia.eficiencia,{fmt:'0.00',bold:true,fill:CELESTE});r++;}
    c2('A'+r,'PRODUCCIÓN TOTAL ('+uMay+')',{bold:true,align:'left'});u2('B'+r+':E'+r,m.totalDiaKg,{fmt:'#,##0.00',bold:true,fill:'FFF8CBAD'});r++;
    if(m.conNeto){   // 07/12/2026: neto (Avance y cierre) y diferencia, para conciliar
      c2('A'+r,'PRODUCCIÓN NETA (KG) · '+pesosTxt(m,'n')+' kg por bolsa',{align:'left'});u2('B'+r+':E'+r,m.totalDiaNeto,{fmt:'#,##0.00',fill:'FFFFF2CC'});r++;
      c2('A'+r,'DIFERENCIA BRUTO − NETO (KG)',{align:'left',size:9});u2('B'+r+':E'+r,r2(m.totalDiaKg-m.totalDiaNeto),{fmt:'#,##0.00',size:9});r++;}
    if(m.enUnidades){c2('A'+r,'PESO TOTAL (KG)',{align:'left',size:9});u2('B'+r+':E'+r,r2(m.noche.pesoKg+m.dia.pesoKg),{fmt:'#,##0.00',size:9});r++;}
    if(m.capacidad){c2('A'+r,'CAPACIDAD POR TURNO (KG)',{align:'left',size:9});u2('B'+r+':E'+r,m.capacidad,{fmt:'#,##0',size:9});r++;}
    r++;
    // Personal (nombres) por turno
    const nom=(t,k)=>(t.personal&&t.personal[k])||null;
    c2('A'+r,'PERSONAL'+((m.noche.personas||m.dia.personas)?' (N.º: '+(m.noche.personas||'—')+' noche · '+(m.dia.personas||'—')+' día)':''),{bold:true,align:'left'});
    u2('B'+r+':C'+r,'NOCHE',{bold:true,fill:GRIS,size:9});u2('D'+r+':E'+r,'DÍA',{bold:true,fill:CELESTE,size:9});r++;
    // Todas las personas de cada turno (24/11/2026: antes solo las 5 primeras). La lista ya trae sus grupos y su numeración («Maquinas», «1. Moisés…»),
    // así que la columna A no numera; con menos de 5, quedan 5 filas como el formato de la planta.
    const nPers=Math.max(5,(m.noche.personal||[]).length,(m.dia.personal||[]).length);
    for(let k=0;k<nPers;k++){c2('A'+r,null,{size:9});u2('B'+r+':C'+r,nom(m.noche,k),{fill:GRIS,size:9,align:'left'});u2('D'+r+':E'+r,nom(m.dia,k),{fill:CELESTE,size:9,align:'left'});r++;}
    r++;
    // Semana
    const base=r;c2('A'+r,'SEMANA '+m.semanaNum+' · '+dmyLargo(m.semana.inicio)+' al '+dmyLargo(m.semana.fin),{bold:true,align:'left',size:9});
    m.semana.dias.forEach((d,i)=>{const a=String.fromCharCode(66+i*2),b=String.fromCharCode(67+i*2);u2(a+r+':'+b+r,d.nombre.toUpperCase(),{bold:true,fill:d.actual?'FFFFE699':'FFF2F2F2'});
      c2(a+(r+1),'TN',{bold:true,fill:GRIS,size:9});c2(b+(r+1),'TD',{bold:true,fill:CELESTE,size:9});
      c2(a+(r+2),dmy(d.fechaTN),{size:9});c2(b+(r+2),dmy(d.fechaTD),{size:9});
      c2(a+(r+3),d.hayTN?d.kgTN:null,{fmt:'#,##0.00'});c2(b+(r+3),d.hayTD?d.kgTD:null,{fmt:'#,##0.00'});
      u2(a+(r+4)+':'+b+(r+4),d.hayDatos?d.total:null,{fmt:'#,##0.00',bold:true,fill:'FFFFF2CC'});});
    c2('A'+(r+1),'',{});c2('A'+(r+2),'',{});c2('A'+(r+3),'PRODUCCIÓN TURNO ('+uMay+')',{align:'left'});c2('A'+(r+4),'PRODUCCIÓN TOTAL TURNOS ('+uMay+')',{align:'left',bold:true});
    r+=6;c2('A'+r,'PRODUCCIÓN TOTAL SEMANA ('+uMay+')',{bold:true,align:'left'});u2('B'+r+':C'+r,m.totalSemanaKg,{fmt:'#,##0.00',bold:true,fill:'FF0A2745'}).font={name:'Arial',size:10,bold:true,color:{argb:BLANCO}};
    if(m.conNeto){r++;c2('A'+r,'PRODUCCIÓN NETA SEMANA (KG)',{align:'left'});u2('B'+r+':C'+r,m.totalSemanaNeto,{fmt:'#,##0.00',fill:'FFFFF2CC'});}
    return wb;
  }

  /** «3 kg» → «3.0 KG», «1.5 kg» → «1.5 KG» (como la hoja de la planta). */
  function etiquetaPres(p){const N=nucleo(),n=N?N.kgNominal(p):0;return n>0?n.toFixed(1)+' KG':String(p).toUpperCase();}
  /** Mensaje corto para acompañar el archivo en WhatsApp (negritas de WhatsApp con *). */
  function resumenTexto(m){
    const kg=v=>formato(v,2)+' kg',efi=t=>t.eficiencia!==null?' ('+t.eficiencia.toFixed(2)+' %)':'';
    const l=['*'+m.titulo+'*',m.subtitulo,m.fechaLarga.charAt(0).toUpperCase()+m.fechaLarga.slice(1)+' · Semana '+m.semanaNum,''];
    if(m.vista!=='DIA')l.push('Noche '+m.noche.fechaTxt+': '+(m.noche.reportes?kg(m.noche.kg)+efi(m.noche):'sin reporte'));
    if(m.vista!=='NOCHE')l.push('Día '+m.dia.fechaTxt+': '+(m.dia.reportes?kg(m.dia.kg)+efi(m.dia):'sin reporte'));
    if(m.vista==='AMBOS')l.push('*Total del día: '+kg(m.totalDiaKg)+'*'+(m.conNeto?' bruto · '+kg(m.totalDiaNeto)+' neto':''));
    l.push('Semana '+m.semanaNum+(m.vista==='AMBOS'?'':' (solo '+(m.vista==='NOCHE'?'noche':'día')+')')+': '+kg(m.totalSemanaKg)+(m.conNeto?' bruto · '+kg(m.totalSemanaNeto)+' neto':''));
    if(m.conNeto)l.push('_Bruto '+pesosTxt(m,'b')+' · neto '+pesosTxt(m,'n')+' kg por bolsa_');
    if(m.detalleEnvasado&&m.detalleEnvasado.length)l.push('Envasado: '+m.detalleEnvasado.join(' '));
    if(m.mermas&&m.mermas.length)l.push('Merma: '+m.mermas.map(x=>x.item+((x.marca||x.presentacion)?' ('+[x.marca,x.presentacion].filter(Boolean).join(' ')+')':'')+' '+formato(x.total,x.unidad==='KG'?3:0)+' '+x.unidad).join(' · '));
    const obs=[m.noche.observaciones,m.dia.observaciones].filter(Boolean).join(' · ').replace(/\s+/g,' ').trim();
    if(obs)l.push('','Obs.: '+(obs.length>280?obs.slice(0,277)+'…':obs));
    return l.join('\n');
  }
  /* ------------------------------------------------------------------ Resumen de planta (todos los productos de hielo) */
  const PLANTA_PRODUCTOS=['CUBOS','PREMIUM','VASOS'];
  /** Resumen de toda la planta de hielo: kg reales de Cubos, Premium y Vasos (y los vasos) del día de producción (noche + día), de la semana y del período.
   *  o = {fecha, reportes (de todos los productos), dias (7 | 14 | 21)}. Los kg salen de bolsas (o vasos) × kg reales de cada presentación. */
  /** o = {fecha (o hasta), desde?, turno:'AMBOS'|'NOCHE'|'DIA', reportes, dias (mezcla de un solo día: 7|14|21)}.
      01/01/2027 · RANGO Y TURNO: con desde < hasta se suman todos los días de producción del rango (máx. RANGO_MAX días).
      · AMBOS: cada día = la NOCHE de la víspera + el DÍA (e Intermedio) de la fecha (como siempre).
      · NOCHE: solo las noches; la fecha es la del INICIO de la noche (la noche del 30/12 = 30/12 21:00 → 31/12 07:00).
      · DIA:   solo Día + Intermedio de la fecha.
      Un solo día (desde = hasta) y AMBOS: igual que antes (semana y mezcla de los últimos N días). */
  const RANGO_MAX=62;
  function modeloPlanta(o){
    o=o||{};const N=nucleo(),reps=(o.reportes||[]).filter(Boolean);
    const turnoV=o.turno==='NOCHE'||o.turno==='DIA'?o.turno:'AMBOS';
    let hasta=esFecha(o.hasta)?o.hasta:o.fecha;if(!esFecha(hasta))hasta=aFecha(Date.now());
    let desde=esFecha(o.desde)?o.desde:hasta;if(desde>hasta){const t=desde;desde=hasta;hasta=t;}
    let recortado=false;if((ms(hasta)-ms(desde))/86400000+1>RANGO_MAX){desde=sumar(hasta,-(RANGO_MAX-1));recortado=true;}
    const fecha=hasta,fNoche=sumar(fecha,-1),esRango=desde<hasta;
    const fechas=[];for(let f=desde;f<=hasta;f=sumar(f,1))fechas.push(f);
    const prodDe=r=>(N&&N.productoDe?N.productoDe(r):'CUBOS'),info=id=>(N&&N.PRODUCTOS&&N.PRODUCTOS[id])||{nombre:id,corto:id,unidad:'bolsas',unidadesPorJaba:0};
    const kgReal=l=>r2(l.reduce((s,r)=>s+(r.produccion||[]).reduce((t,p)=>t+Math.max(0,Math.round(num(p.bolsas)))*(N?N.kgDe(texto(p.presentacion)):0),0),0));
    const unid=l=>l.reduce((s,r)=>s+(r.produccion||[]).reduce((t,p)=>t+Math.max(0,Math.round(num(p.bolsas))),0),0);
    const de=(f,ts,id)=>reps.filter(r=>r.fecha===f&&ts.includes(r.turno)&&(!id||prodDe(r)===id));
    const NOCHE=['NOCHE'],DIA=['DÍA','INTERMEDIO'];
    /* Reportes de un día de producción f según el turno elegido: {noche:[…], dia:[…]} */
    const delDia=(f,id)=>({noche:turnoV==='DIA'?[]:de(turnoV==='NOCHE'?f:sumar(f,-1),NOCHE,id),dia:turnoV==='NOCHE'?[]:de(f,DIA,id)});
    const productos=PLANTA_PRODUCTOS.map(id=>{
      const P=info(id),ln=[],ld=[];fechas.forEach(f=>{const x=delDia(f,id);ln.push(...x.noche);ld.push(...x.dia);});
      const n={reportes:ln.length,unidades:unid(ln),kg:kgReal(ln)},d={reportes:ld.length,unidades:unid(ld),kg:kgReal(ld)};
      return {id,nombre:P.nombre,corto:P.corto,unidad:P.unidad,noche:n,dia:d,totalKg:r2(n.kg+d.kg),totalUnidades:n.unidades+d.unidades,jabas:P.unidadesPorJaba?r2((n.unidades+d.unidades)/P.unidadesPorJaba):null,hayDatos:n.reportes+d.reportes>0};
    });
    const totalKg=r2(productos.reduce((s,p)=>s+p.totalKg,0)),nocheKg=r2(productos.reduce((s,p)=>s+p.noche.kg,0)),diaKg=r2(productos.reduce((s,p)=>s+p.dia.kg,0));
    /* Día por día del rango (también para un solo día). */
    const diario=fechas.map(f=>{const porProd={},x0=delDia(f);let nk=0,dk=0;
      PLANTA_PRODUCTOS.forEach(id=>{const x=delDia(f,id),a=kgReal(x.noche),b=kgReal(x.dia);porProd[id]=r2(a+b);nk+=a;dk+=b;});
      return {fecha:f,nombre:DIAS[diaSemana(f)],fechaNoche:turnoV==='NOCHE'?f:sumar(f,-1),nocheKg:r2(nk),diaKg:r2(dk),total:r2(nk+dk),porProd,hayDatos:x0.noche.length+x0.dia.length>0};});
    const conDatosR=diario.filter(d=>d.hayDatos);
    const promedioDia=conDatosR.length?r2(totalKg/conDatosR.length):0;
    /* Semana del día «hasta» (cada columna: noche de ese día + día siguiente), como siempre. */
    const inicio=sumar(fNoche,-diaSemana(fNoche));
    const semana=DIAS.map((nombre,i)=>{const tn=sumar(inicio,i),td=sumar(tn,1);
      const porProd=Object.fromEntries(PLANTA_PRODUCTOS.map(id=>[id,r2(kgReal(de(tn,NOCHE,id))+kgReal(de(td,DIA,id)))]));
      const tot=r2(Object.values(porProd).reduce((a,b)=>a+b,0)),hay=PLANTA_PRODUCTOS.some(id=>de(tn,NOCHE,id).length||de(td,DIA,id).length);
      return {nombre,fechaTN:tn,fechaTD:td,porProd,total:tot,hayDatos:hay,actual:tn===fNoche};});
    const conDatos=semana.filter(d=>d.hayDatos);
    /* Mezcla: con rango o con un solo turno, la del propio rango; un solo día con ambos turnos, los últimos N días (como antes). */
    let periodo,enPer;
    if(esRango||turnoV!=='AMBOS'){periodo={dias:fechas.length,desde,hasta:fecha,rango:true};enPer=fechas.flatMap(f=>{const x=delDia(f);return x.noche.concat(x.dia);});}
    else{const dias2=[7,14,21].includes(Number(o.dias))?Number(o.dias):14,d0=sumar(fecha,-(dias2-1));periodo={dias:dias2,desde:d0,hasta:fecha,rango:false};enPer=reps.filter(r=>r.fecha>=d0&&r.fecha<=fecha);}
    const mezcla=PLANTA_PRODUCTOS.map(id=>{const l=enPer.filter(r=>prodDe(r)===id);return {id,nombre:info(id).nombre,kg:kgReal(l),unidades:unid(l),unidad:info(id).unidad};});
    const totalPer=r2(mezcla.reduce((s,x)=>s+x.kg,0));mezcla.forEach(x=>{x.pct=totalPer>0?r2(x.kg/totalPer*100):0;});
    const delRango=fechas.flatMap(f=>{const x=delDia(f);return x.noche.concat(x.dia);});
    const paradas=delRango.flatMap(r=>(r.paradas||[]).map(p=>({producto:prodDe(r),turno:r.turno,fecha:r.fecha,motivo:texto(p.motivo)||'Sin motivo',equipo:texto(p.equipo),minutos:Math.max(0,num(p.minutos))}))).filter(p=>p.minutos>0);
    const turnoTxt=turnoV==='NOCHE'?'Solo noche':turnoV==='DIA'?'Solo día':'Noche + día';
    const rangoTxt=esRango?'Del '+dmyLargo(desde)+' al '+dmyLargo(hasta):fechaLarga(fecha).replace(/^./,t=>t.toUpperCase());
    return {fecha,fNoche,desde,hasta,esRango,recortado,turno:turnoV,turnoTxt,rangoTxt,numDias:fechas.length,diasConDatos:conDatosR.length,promedioDia,diario,
      fechaLarga:fechaLarga(fecha),semanaNum:semanaISO(fecha),productos,totalKg,nocheKg,diaKg,semana:{inicio,fin:sumar(inicio,6),dias:semana,total:r2(semana.reduce((s,d)=>s+d.total,0)),promedio:conDatos.length?r2(conDatos.reduce((s,d)=>s+d.total,0)/conDatos.length):0},
      periodo,mezcla,totalPeriodo:totalPer,paradas,paradasMin:paradas.reduce((s,p)=>s+p.minutos,0),hayDatos:productos.some(p=>p.hayDatos)};
  }
  /* ------------------------------------------------------------------ Análisis de la planta: qué pasó (solo Hielo en cubos) · docs/hielo/reporte-diario.md
     8 preguntas sobre el período (7, 14 o 21 días de producción hasta la fecha): noche vs día, por qué y a qué hora se para, merma por marca,
     y la productividad de las máquinas de envasado (estaciones): kg/h, horas trabajadas, capacidad usada y kg/h por presentación. */
  const KGH_MAX=3000,HORAS_TURNO=12;     // kg/h de una estación por encima de esto = horas mal anotadas («revisar»): no entra a los promedios
  const claseMotivo=m=>{const t=texto(m).toLowerCase();return t==='falla de equipo'?'falla':t==='falta de insumo'?'insumo':t==='mantenimiento'?'mant':'otros';};
  /** o = {fecha:'YYYY-MM-DD' (último día de producción), reportes (de todos los productos), dias (7 | 14 | 21), capacidadTurnoKg}. */
  function analisisPlanta(o){
    o=o||{};const N=nucleo(),fecha=o.fecha,dias=[7,14,21].includes(Number(o.dias))?Number(o.dias):14,cap=num(o.capacidadTurnoKg);
    const kgDe=p=>N?N.kgDe(texto(p)):0,prodDe=r=>(N&&N.productoDe?N.productoDe(r):'CUBOS');
    const cubos=(o.reportes||[]).filter(Boolean).filter(r=>prodDe(r)==='CUBOS'),DIA=['DÍA','INTERMEDIO'];
    const filasDe=l=>l.flatMap(r=>(r.produccion||[]).map(p=>({marca:texto(p.marca),pres:texto(p.presentacion),est:texto(p.estacion)||'Sin estación',bolsas:Math.max(0,Math.round(num(p.bolsas))),horas:Math.max(0,num(p.horas))}))).filter(p=>p.bolsas>0);
    function turno(f,tipo){
      const l=cubos.filter(r=>r.fecha===f&&(tipo==='N'?r.turno==='NOCHE':DIA.includes(r.turno))),filas=filasDe(l),est={};
      filas.forEach(p=>{const e=est[p.est]||(est[p.est]={kg:0,horas:0,kgConHoras:0});const k=p.bolsas*kgDe(p.pres);e.kg+=k;if(p.horas>0){e.horas+=p.horas;e.kgConHoras+=k;}});
      Object.values(est).forEach(e=>{e.kg=r2(e.kg);e.horas=r2(e.horas);e.kgConHoras=r2(e.kgConHoras);e.kgh=e.horas>0?r2(e.kgConHoras/e.horas):null;e.dudoso=e.kgh!==null&&e.kgh>KGH_MAX;});
      const paradas=l.flatMap(r=>(r.paradas||[]).map(p=>({clase:claseMotivo(p.motivo),inicio:texto(p.inicio),minutos:Math.max(0,num(p.minutos)),fecha:f,tipo}))).filter(p=>p.minutos>0);
      const kg=r2(filas.reduce((s,p)=>s+p.bolsas*kgDe(p.pres),0));
      return {fecha:f,tipo,reportes:l.length,kg,personas:l.reduce((s,r)=>s+Math.max(0,num(r.personas)),0),caidas:l.some(r=>r.caidas===true),paradas,estaciones:est,filas,
        mermas:l.flatMap(r=>(r.mermas||[]).filter(x=>num(x.cantidad)>0)),pctCap:cap>0?r2(kg/cap*100):null};
    }
    const diasP=[];for(let i=dias-1;i>=0;i--){const D=sumar(fecha,-i);diasP.push({fecha:D,nombre:DIAS[diaSemana(D)],noche:turno(sumar(D,-1),'N'),dia:turno(D,'D')});}
    const turnos=diasP.flatMap(d=>[d.noche,d.dia]).filter(t=>t.reportes>0&&t.kg>0);
    const prom=l=>l.length?r2(l.reduce((s,x)=>s+x,0)/l.length):0;
    // 1 · noche vs día
    const tn=diasP.map(d=>d.noche).filter(t=>t.kg>0),td=diasP.map(d=>d.dia).filter(t=>t.kg>0);
    const porPer=l=>{const p=l.filter(t=>t.personas>0);const s=p.reduce((a,t)=>a+t.personas,0);return s?r2(p.reduce((a,t)=>a+t.kg,0)/s):0;};
    const turnosRes={noche:{promedio:prom(tn.map(t=>t.kg)),porPersona:porPer(tn),caidas:tn.filter(t=>t.caidas).length,n:tn.length},dia:{promedio:prom(td.map(t=>t.kg)),porPersona:porPer(td),caidas:td.filter(t=>t.caidas).length,n:td.length}};
    // 2 y 3 · paradas por día, motivo y hora
    const todas=diasP.flatMap(d=>d.noche.paradas.concat(d.dia.paradas));
    const porDia=diasP.map(d=>{const ps=d.noche.paradas.concat(d.dia.paradas),o2={falla:0,insumo:0,mant:0,otros:0};ps.forEach(p=>{o2[p.clase]+=p.minutos;});o2.total=ps.reduce((s,p)=>s+p.minutos,0);o2.kg=r2(d.noche.kg+d.dia.kg);o2.fecha=d.fecha;o2.nombre=d.nombre;return o2;});
    const totalMin=todas.reduce((s,p)=>s+p.minutos,0),porClase={falla:0,insumo:0,mant:0,otros:0};todas.forEach(p=>{porClase[p.clase]+=p.minutos;});
    const horas=Array.from({length:24},(_,i)=>({hora:(7+i)%24,minutos:0,paradas:0}));let sinHora=0;
    todas.forEach(p=>{const h=/^(\d{1,2}):\d{2}$/.exec(p.inicio);if(!h){sinHora+=p.minutos;return;}const x=horas.find(z=>z.hora===Number(h[1]));if(x){x.minutos+=p.minutos;x.paradas++;}});
    const arr=todas.filter(p=>p.tipo==='D'&&/^07:/.test(p.inicio)),diasConArr=new Set(arr.map(p=>p.fecha)).size;
    const larga=todas.reduce((m2,p)=>!m2||p.minutos>m2.minutos?p:m2,null);
    const peorFalla=porDia.reduce((m2,d)=>d.falla>0&&(!m2||d.falla>m2.falla)?d:m2,null);
    // 4 · merma de bolsas por marca (por cada 1,000 producidas) y bobina en kg
    const mm=new Map(),todosT=diasP.flatMap(d=>[d.noche,d.dia]);
    todosT.forEach(t=>t.filas.forEach(p=>{if(!p.marca)return;const a=mm.get(p.marca)||{marca:p.marca,producidas:0,mermadas:0};a.producidas+=p.bolsas;mm.set(p.marca,a);}));
    let bobinaKg=0;todosT.forEach(t=>t.mermas.forEach(x=>{const it=texto(x.item).toLowerCase(),u=texto(x.unidad).toUpperCase(),c=num(x.cantidad);
      if(/^bobina/.test(it)&&u==='KG')bobinaKg+=c;
      if(it==='bolsas'&&u!=='KG'){const k=texto(x.marca)||'Sin marca',a=mm.get(k)||{marca:k,producidas:0,mermadas:0};a.mermadas+=c;mm.set(k,a);}}));
    const mermas=[...mm.values()].map(a=>Object.assign(a,{porMil:a.producidas>0?r2(a.mermadas/a.producidas*1000):null})).sort((a,b)=>(b.porMil===null?-1:b.porMil)-(a.porMil===null?-1:a.porMil)||b.producidas-a.producidas);
    // 5 a 8 · máquinas de envasado (estaciones)
    const nombresEst=[...new Set(turnos.flatMap(t=>Object.keys(t.estaciones)))].filter(e=>e!=='Sin estación').sort((a,b)=>a.localeCompare(b,'es')).reverse();
    const turnosConHoras=turnos.filter(t=>Object.values(t.estaciones).some(e=>e.horas>0));
    const estaciones=nombresEst.map(e=>{const ok=turnos.map(t=>t.estaciones[e]).filter(x=>x&&x.horas>0&&!x.dudoso);const kg=ok.reduce((s,x)=>s+x.kgConHoras,0),h=ok.reduce((s,x)=>s+x.horas,0);const kghs=ok.map(x=>x.kgh);
      return {nombre:e,kgh:h>0?r2(kg/h):0,min:kghs.length?Math.min(...kghs):0,max:kghs.length?Math.max(...kghs):0,horasProm:turnosConHoras.length?r2(turnosConHoras.reduce((s,t)=>s+((t.estaciones[e]||{}).horas||0),0)/turnosConHoras.length):0,
        dudosos:turnos.filter(t=>t.estaciones[e]&&t.estaciones[e].dudoso).map(t=>({fecha:t.fecha,tipo:t.tipo,kgh:t.estaciones[e].kgh}))};});
    const pm=new Map();turnos.forEach(t=>t.filas.forEach(p=>{const e=t.estaciones[p.est];if(!(p.horas>0)||!e||e.dudoso)return;const k=p.pres+'|'+p.est,a=pm.get(k)||{presentacion:p.pres,estacion:p.est,kg:0,horas:0,bolsas:0};a.kg+=p.bolsas*kgDe(p.pres);a.horas+=p.horas;a.bolsas+=p.bolsas;pm.set(k,a);}));
    const presEst=[...pm.values()].map(a=>Object.assign(a,{kg:r2(a.kg),horas:r2(a.horas),kgh:r2(a.kg/a.horas),bolsasH:r2(a.bolsas/a.horas)})).sort((a,b)=>b.kgh-a.kgh);
    const capRes={capacidad:cap,promedio:cap>0?prom(turnos.map(t=>t.pctCap)):null,max:cap>0&&turnos.length?Math.max(...turnos.map(t=>t.pctCap)):null};
    // Textos: la respuesta de cada gráfica en una frase.
    const T={},kgF=v=>formato(v)+' kg',dm=f=>dmy(f).slice(0,5),tipoTxt=t=>t==='N'?'noche':'día';
    const {noche:Nn,dia:Dd}=turnosRes;
    if(Nn.promedio>0&&Dd.promedio>0){const d=Math.round((1-Nn.promedio/Dd.promedio)*100);
      T.turnos=(d>0?'La noche produce '+d+' % menos que el día':d<0?'La noche produce '+(-d)+' % más que el día':'La noche y el día producen lo mismo')+' ('+kgF(Nn.promedio)+' vs '+kgF(Dd.promedio)+' por turno)'+(Nn.porPersona&&Dd.porPersona?'; por persona: '+formato(Nn.porPersona)+' vs '+formato(Dd.porPersona)+' kg.':'.')+((Nn.caidas||Dd.caidas)?' Turnos con caídas: '+Nn.caidas+' noches y '+Dd.caidas+' días.':'');}
    if(totalMin>0){const po=Math.round(porClase.otros/totalMin*100);T.paradas=formato(totalMin)+' min parados en el período ('+formato(totalMin/60,1)+' h).'+(po>=50?' El '+po+' % está como «Otros»: no se sabe la causa real.':'')+(peorFalla?' La falla de equipo más larga fue el '+dm(peorFalla.fecha)+' ('+formato(peorFalla.falla)+' min); ese día se produjo '+kgF(peorFalla.kg)+'.':'');}
    if(totalMin>0){const ma=diasConArr?Math.round(arr.reduce((s,p)=>s+p.minutos,0)/diasConArr):0;T.horas=(arr.length?'Al arrancar el turno de las 07:00 se pierden ~'+ma+' min por día ('+arr.length+' paradas en '+diasConArr+' días).':'No hay paradas registradas al arrancar el turno de las 07:00.')+(sinHora?' '+formato(sinHora)+' min no tienen hora registrada.':'')+(larga&&larga.minutos>=240?' Revisar: una parada de '+formato(larga.minutos/60,1)+' h el '+dm(larga.fecha)+' ('+tipoTxt(larga.tipo)+').':'');}
    const conMerma=mermas.filter(x=>x.porMil>0);
    if(conMerma.length){const a=conMerma[0],b=conMerma[conMerma.length-1];T.mermas=a.marca+' pierde '+formato(a.porMil,1)+' bolsas por cada 1,000'+(conMerma.length>1&&b.porMil>0?' ('+formato(a.porMil/b.porMil,1)+' veces más que '+b.marca+', la más baja)':'')+'.'+(bobinaKg>0?' Bobina mermada: '+formato(bobinaKg,1)+' kg.':'');}
    const eOk=estaciones.filter(e=>e.kgh>0),duds=estaciones.flatMap(e=>e.dudosos.map(d=>Object.assign({estacion:e.nombre},d)));
    if(eOk.length){T.kgh=eOk.map(e=>e.nombre+': '+formato(e.kgh)+' kg/h (de '+formato(e.min)+' a '+formato(e.max)+')').join(' · ')+'.'+(duds.length?' Revisar las horas de '+duds.map(d=>d.estacion+' el '+dm(d.fecha)+' '+tipoTxt(d.tipo)+' ('+formato(d.kgh)+' kg/h)').join(', ')+'.':'');
      T.uso=eOk.map(e=>e.nombre+' trabaja '+formato(e.horasProm,1)+' h de '+HORAS_TURNO+' ('+Math.round(e.horasProm/HORAS_TURNO*100)+' % del turno)').join('; ')+'.';}
    if(capRes.promedio!==null&&turnos.length)T.capacidad='En promedio se usa el '+Math.round(capRes.promedio)+' % de la capacidad de '+kgF(cap)+' por turno; el mejor turno llegó al '+Math.round(capRes.max)+' %.'+(capRes.max<70?' O la capacidad configurada es muy alta, o hay mucha capacidad sin usar.':'');
    if(presEst.length>1)T.presentacion=presEst[0].presentacion+' en '+presEst[0].estacion+' es lo que más rinde ('+formato(presEst[0].kgh)+' kg/h); '+presEst[presEst.length-1].presentacion+' en '+presEst[presEst.length-1].estacion+' lo que menos ('+formato(presEst[presEst.length-1].kgh)+' kg/h, '+formato(presEst[presEst.length-1].bolsasH)+' bolsas/h).';
    return {fecha,dias,desde:diasP[0].fecha,hasta:fecha,diasP,turnos,turnosRes,porDia,porClase,totalMin,horas,sinHora,arranque:{paradas:arr.length,minutos:arr.reduce((s,p)=>s+p.minutos,0),dias:diasConArr},larga,
      mermas,bobinaKg:r2(bobinaKg),estaciones,presEst,capacidad:capRes,horasTurno:HORAS_TURNO,kghMax:KGH_MAX,textos:T,hayDatos:turnos.length>0};
  }
  /** Mensaje corto del Resumen de planta para WhatsApp. */
  function resumenTextoPlanta(m){
    const simple=!m.esRango&&m.turno==='AMBOS';
    const l=['*RESUMEN DE PLANTA · HIELO*',simple?m.fechaLarga.charAt(0).toUpperCase()+m.fechaLarga.slice(1)+' · Semana '+m.semanaNum:m.rangoTxt+' · '+m.turnoTxt,''];
    m.productos.forEach(p=>l.push(p.nombre+': '+(p.hayDatos?(p.id==='VASOS'?formato(p.totalUnidades)+' vasos ('+formato(p.totalKg,2)+' kg)':formato(p.totalKg,2)+' kg'):'sin reporte')));
    if(simple)l.push('','*Total del día: '+formato(m.totalKg,2)+' kg*','Semana '+m.semanaNum+': '+formato(m.semana.total,2)+' kg');
    else{l.push('','*Total'+(m.esRango?' del rango':'')+': '+formato(m.totalKg,2)+' kg*');if(m.esRango)l.push('Promedio por día con producción: '+formato(m.promedioDia,2)+' kg ('+m.diasConDatos+' de '+m.numDias+' días)');}
    if(m.paradasMin)l.push('Paradas con minutos: '+formato(m.paradasMin)+' min');
    return l.join('\n');
  }
  const API={RANGO_MAX,modelo,modeloPlanta,analisisPlanta,resumenTextoPlanta,construirExcel,resumenTexto,semanaISO,sumar,diaSemana,fechaLarga,dmy,formato,DIAS};
  if(typeof module!=='undefined'&&module.exports)module.exports=API;
  if(typeof window==='undefined'||!window.document)return;
  raiz.glacialHieloReporte=API;

  /* ------------------------------------------------------------------ gráficas (canvas) e imagen PNG */
  const COL={p3:'#6250d6',p15:'#b3a9ef',noche:'#2a78d6',dia:'#eb6834',ink:'#0e2233',mut:'#587087',grid:'#e3eaf0',pista:'#eef3f7',cap:'#0e2233',ok:'#157a3b',mal:'#c62828',fondo:'#ffffff',neutro:'#9fb0bd'};
  const FUENTE='Arial, Helvetica, sans-serif';
  function lienzo(w,h){const c=document.createElement('canvas'),k=2;c.width=w*k;c.height=h*k;c.style.width='100%';c.style.maxWidth=w+'px';c.style.height='auto';const x=c.getContext('2d');x.scale(k,k);x.fillStyle=COL.fondo;x.fillRect(0,0,w,h);x.textBaseline='alphabetic';return {c,x,w,h};}
  const txt=(x,t,px,py,o)=>{o=o||{};x.font=(o.peso||'400')+' '+(o.size||12)+'px '+FUENTE;x.fillStyle=o.color||COL.ink;x.textAlign=o.align||'left';x.fillText(String(t),px,py);};
  const nice=v=>{const p=Math.pow(10,Math.floor(Math.log10(v||1))),r=v/p;return ([1,1.2,1.6,2,2.4,3,4,5,6,8,10].find(q=>r<=q+1e-9)||10)*p;};
  const titulo=(L,t,sub)=>{txt(L.x,t,14,24,{size:15,peso:'700'});if(sub)txt(L.x,sub,14,41,{size:11,color:COL.mut});};
  const leyenda=(L,items,y)=>{let px=14;items.forEach(([c,t])=>{L.x.fillStyle=c;L.x.fillRect(px,y-9,11,11);txt(L.x,t,px+16,y,{size:11,color:COL.mut});L.x.font='11px '+FUENTE;px+=16+L.x.measureText(t).width+16;});};

  /** Producción vs capacidad por turno (reemplaza «Producción por turno» y «Eficiencia general»: se ve cuánto falta para llenar el turno). */
  function graficoCapacidad(m){
    const u=m.unidadMetrica,L=lienzo(600,230),X=L.x;titulo(L,m.capacidad?'Producción vs capacidad por turno':'Producción por turno ('+u+')',m.capacidad?'La marca vertical es la capacidad de un turno; el % es la eficiencia.':'Lo producido en cada turno.');
    const izq=64,der=24,ancho=L.w-izq-der,max=Math.max(m.capacidad,m.noche.kg,m.dia.kg,1)*1.04,esc=v=>izq+ancho*v/max;
    [['Noche',m.noche,COL.noche,92,m.vista!=='DIA'],['Día',m.dia,COL.dia,150,m.vista!=='NOCHE']].filter(x=>x[4]).forEach(([n,t,col,y0])=>{const y=m.vista==='AMBOS'?y0:112;
      txt(X,n,izq-10,y+17,{align:'right',size:13,peso:'700'});X.fillStyle=COL.pista;X.fillRect(izq,y,m.capacidad?esc(m.capacidad)-izq:ancho,26);
      X.fillStyle=col;X.fillRect(izq,y,Math.max(0,esc(t.kg)-izq),26);
      const etiqueta=formato(t.kg,m.enUnidades?0:2)+' '+u+(t.eficiencia!==null?'  ·  '+t.eficiencia.toFixed(2)+' %':'');
      const dentro=esc(t.kg)-izq>200;txt(X,etiqueta,dentro?esc(t.kg)-8:esc(t.kg)+8,y+18,{align:dentro?'right':'left',size:12,peso:'700',color:dentro?'#ffffff':COL.ink});});
    if(m.capacidad){const cx=esc(m.capacidad);X.strokeStyle=COL.cap;X.lineWidth=2;X.beginPath();X.moveTo(cx,78);X.lineTo(cx,190);X.stroke();txt(X,'Capacidad '+formato(m.capacidad)+' kg',cx,70,{align:'right',size:11,peso:'700'});}
    X.strokeStyle=COL.grid;X.lineWidth=1;X.beginPath();X.moveTo(izq,196);X.lineTo(izq+ancho,196);X.stroke();
    for(let i=0;i<=4;i++){const v=max*i/4/1.04;txt(X,formato(v),esc(v),212,{align:'center',size:10,color:COL.mut});}
    return L.c;
  }
  /** Cubos: kilos por presentación y turno · Premium: bolsas por presentación · Vasos: vasos por marca (barras agrupadas con el valor en cada barra). */
  function graficoPresentacion(m){
    const modo=m.producto==='VASOS'?'marca':m.producto==='PREMIUM'?'bolsas':'kg';
    const L=lienzo(600,230),X=L.x;titulo(L,modo==='marca'?'Vasos por marca':modo==='bolsas'?'Bolsas por presentación':'Kilos por presentación',modo==='kg'?'Con los kg reales por bolsa.':modo==='marca'?'Lo producido por cada marca en cada turno.':'Cantidad de bolsas de cada presentación.');
    leyenda(L,[[COL.noche,'Noche',m.vista!=='DIA'],[COL.dia,'Día',m.vista!=='NOCHE']].filter(x=>x[2]),56);
    const lista=modo==='marca'?m.filas.filter(f=>f.noche.bolsas||f.dia.bolsas).map(f=>({nombre:f.marca,n:f.noche.bolsas,d:f.dia.bolsas}))
      :m.presentaciones.filter(p=>p.noche.bolsas||p.dia.bolsas||(m.presentaciones.length<=2)).map(p=>({nombre:'Presentación '+p.presentacion,n:modo==='bolsas'?p.noche.bolsas:p.noche.kg,d:modo==='bolsas'?p.dia.bolsas:p.dia.kg}));
    const izq=52,der=14,top=74,base=196,ancho=L.w-izq-der,alto=base-top,max=nice(Math.max(1,...lista.flatMap(p=>[p.n,p.d]))*1.12);
    for(let i=0;i<=4;i++){const v=max*i/4,y=base-alto*i/4;X.strokeStyle=COL.grid;X.beginPath();X.moveTo(izq,y);X.lineTo(izq+ancho,y);X.stroke();txt(X,formato(v),izq-6,y+4,{align:'right',size:10,color:COL.mut});}
    if(!lista.length){txt(X,'Sin producción en este día.',L.w/2,140,{align:'center',size:13,color:COL.mut});return L.c;}
    const g=ancho/Math.max(1,lista.length),bw=Math.min(54,g/3);
    lista.forEach((p,i)=>{const cx=izq+g*(i+.5);[[p.n,COL.noche,-bw-2,m.vista!=='DIA'],[p.d,COL.dia,2,m.vista!=='NOCHE']].filter(x=>x[3]).forEach(([v,col,dx0])=>{const dx=m.vista==='AMBOS'?dx0:-bw/2;
      const h=alto*v/max;if(v>0){X.fillStyle=col;X.fillRect(cx+dx,base-h,bw,h);txt(X,formato(v,0),cx+dx+bw/2,base-h-5,{align:'center',size:11,peso:'700'});}else txt(X,'—',cx+dx+bw/2,base-4,{align:'center',size:11,color:COL.mut});});
      txt(X,p.nombre,cx,base+18,{align:'center',size:11,color:COL.mut});});
    return L.c;
  }
  /** Producción de la semana: una columna por día (noche + día siguiente) con el promedio. */
  function graficoSemana(m){
    const L=lienzo(600,250),X=L.x;titulo(L,'Producción de la semana ('+m.unidadMetrica+')',m.vista==='NOCHE'?'Cada columna: el turno noche de ese día.':m.vista==='DIA'?'Cada columna: el turno día de ese día.':'Cada columna: la noche de ese día más el día siguiente.');leyenda(L,[[COL.noche,'Noche',m.vista!=='DIA'],[COL.dia,'Día',m.vista!=='NOCHE'],[COL.cap,'Promedio',true]].filter(x=>x[2]),56);
    const izq=56,der=14,top=76,base=206,ancho=L.w-izq-der,alto=base-top,max=nice(Math.max(1,...m.semana.dias.map(d=>d.total),m.semana.promedio)*1.12);
    for(let i=0;i<=4;i++){const v=max*i/4,y=base-alto*i/4;X.strokeStyle=COL.grid;X.beginPath();X.moveTo(izq,y);X.lineTo(izq+ancho,y);X.stroke();txt(X,formato(v),izq-6,y+4,{align:'right',size:10,color:COL.mut});}
    const g=ancho/7,bw=Math.min(40,g-14);
    m.semana.dias.forEach((d,i)=>{const cx=izq+g*(i+.5),x0=cx-bw/2;
      if(d.hayDatos){const hn=alto*d.kgTN/max,hd=alto*d.kgTD/max;X.fillStyle=COL.noche;X.fillRect(x0,base-hn,bw,hn);X.fillStyle=COL.dia;X.fillRect(x0,base-hn-hd,bw,hd);
        txt(X,formato(d.total,0),cx,base-hn-hd-6,{align:'center',size:10.5,peso:'700'});}
      else{X.setLineDash([3,3]);X.strokeStyle=COL.neutro;X.strokeRect(x0,base-24,bw,24);X.setLineDash([]);txt(X,'—',cx,base-8,{align:'center',size:11,color:COL.mut});}
      txt(X,d.nombre.slice(0,3),cx,base+16,{align:'center',size:11,peso:d.actual?'700':'400',color:d.actual?COL.ink:COL.mut});txt(X,dmy(d.fechaMostrar).slice(0,5),cx,base+30,{align:'center',size:9.5,color:COL.mut});});
    if(m.semana.promedio>0){const y=base-alto*m.semana.promedio/max;X.setLineDash([6,4]);X.strokeStyle=COL.cap;X.lineWidth=1.6;X.beginPath();X.moveTo(izq,y);X.lineTo(izq+ancho,y);X.stroke();X.setLineDash([]);X.lineWidth=1;txt(X,'Prom. '+formato(m.semana.promedio),izq+ancho,y-5,{align:'right',size:10.5,peso:'700'});}
    return L.c;
  }
  /** Pareto de paradas por motivo (solo las que tienen minutos registrados). */
  function graficoParadas(m){
    const L=lienzo(600,230),X=L.x;titulo(L,'Paradas por motivo (minutos)','Solo las paradas con minutos registrados.');
    if(!m.paradas.length){txt(X,'Sin paradas con minutos registrados en este día.',L.w/2,130,{align:'center',size:13,color:COL.mut});txt(X,'Registra cada parada con su motivo y minutos para verla aquí.',L.w/2,152,{align:'center',size:11,color:COL.mut});return L.c;}
    const izq=130,der=150,top=60,fila=Math.min(34,160/m.paradas.length),ancho=L.w-izq-der-70,max=Math.max(...m.paradas.map(p=>p.minutos));let acum=0;const tot=m.paradasMin;
    m.paradas.slice(0,6).forEach((p,i)=>{acum+=p.minutos;const y=top+i*fila,w=ancho*p.minutos/max;txt(X,p.motivo,izq-8,y+fila/2+4,{align:'right',size:11.5});X.fillStyle=COL.dia;X.fillRect(izq,y+4,w,fila-10);
      txt(X,formato(p.minutos)+' min',izq+w+6,y+fila/2+4,{size:11.5,peso:'700'});txt(X,Math.round(p.minutos/tot*100)+'% · acum. '+Math.round(acum/tot*100)+'%',L.w-der+60,y+fila/2+4,{size:10,color:COL.mut});});
    return L.c;
  }
  /** Carta de control diaria: ¿el día fue normal o pasó algo real? Un punto por día de producción; límites por rango móvil. */
  function graficoControl(m){
    const c=m.control,L=lienzo(600,270),X=L.x;titulo(L,'Carta de control diaria ('+m.unidadMetrica+')',m.vista==='AMBOS'?'Cada punto: la noche más el día siguiente. Punto vacío: día aún no finalizado.':'Cada punto: un turno '+(m.vista==='NOCHE'?'noche':'día')+'. Punto vacío: turno aún no finalizado.');
    if(!c.puntos.length){txt(X,m.vista==='AMBOS'?'Todavía no hay días con noche y día reportados.':'Todavía no hay turnos reportados.',L.w/2,150,{align:'center',size:13,color:COL.mut});return L.c;}
    const izq=58,der=86,top=62,base=224,ancho=L.w-izq-der,alto=base-top;
    const mx=nice(Math.max(...c.puntos.map(p=>p.kg),c.suficiente?c.ucl:0)*1.06),n=c.puntos.length,px=i=>izq+ancho*(i+.5)/n,py=v=>base-alto*v/mx;
    for(let i=0;i<=4;i++){const v=mx*i/4,y=py(v);X.strokeStyle=COL.grid;X.beginPath();X.moveTo(izq,y);X.lineTo(izq+ancho,y);X.stroke();txt(X,m.enUnidades?formato(v,0):formato(v/1000,0)+' t',izq-6,y+4,{align:'right',size:10,color:COL.mut});}
    const raya=(v,col,et,dash)=>{X.setLineDash(dash||[]);X.strokeStyle=col;X.lineWidth=1.6;X.beginPath();X.moveTo(izq,py(v));X.lineTo(izq+ancho,py(v));X.stroke();X.setLineDash([]);X.lineWidth=1;txt(X,et+' '+formato(v),izq+ancho+6,py(v)+4,{size:10.5,color:col,peso:'700'});};
    if(c.completos>=2){raya(c.mu,'#7a8a98','Prom.');}
    if(c.suficiente){raya(c.ucl,COL.mal,'LCS',[5,4]);raya(c.lcl,COL.mal,'LCI',[5,4]);}
    X.strokeStyle=COL.noche;X.lineWidth=2;X.beginPath();c.puntos.forEach((p,i)=>{i?X.lineTo(px(i),py(p.kg)):X.moveTo(px(i),py(p.kg));});X.stroke();X.lineWidth=1;
    c.puntos.forEach((p,i)=>{const fuera=c.fuera.includes(p.fechaTN);X.beginPath();X.arc(px(i),py(p.kg),fuera?6:4.5,0,Math.PI*2);X.fillStyle=p.provisional?'#ffffff':(fuera?COL.mal:COL.noche);X.fill();X.lineWidth=2;X.strokeStyle=fuera?COL.mal:COL.noche;X.stroke();X.lineWidth=1;});
    const paso=Math.max(1,Math.ceil(n/12));c.puntos.forEach((p,i)=>{if(i%paso===0||i===n-1)txt(X,dmy(p.fechaMostrar).slice(0,5),px(i),base+16,{align:'center',size:10,color:COL.mut});});
    let msg='';if(!c.suficiente)msg='Faltan días completos para los límites: hay '+c.completos+' y se necesitan 8.';else if(c.racha)msg='Atención: '+c.racha.n+' días seguidos por '+c.racha.lado+' del promedio.';else if(c.fuera.length)msg=c.fuera.length+' día(s) fuera de los límites.';else msg='Todos los días dentro de los límites: variación normal.';
    txt(X,msg,izq,L.h-10,{size:11.5,peso:'700',color:(c.suficiente&&(c.racha||c.fuera.length))?COL.mal:COL.mut});
    return L.c;
  }
  /** Mezcla por marca: kilos reales del período, 3 kg y 1.5 kg apilados, con el % del total. */
  function graficoMarcas(m){
    const lista=m.marcas.slice(0,9),rh=29,L=lienzo(600,Math.max(150,78+lista.length*rh+26)),X=L.x;titulo(L,'Mezcla por marca ('+m.unidadMetrica+')','Últimos '+m.periodo.dias+' días hasta el '+dmy(m.periodo.hasta)+'.'+(m.vista==='AMBOS'?'':' Solo turno '+(m.vista==='NOCHE'?'noche':'día')+'.'));const PAL=[COL.p3,COL.p15,'#8e9cf5',COL.neutro],colPres=pr=>PAL[Math.max(0,(m.presPeriodo||[]).indexOf(pr))%PAL.length];
    leyenda(L,(m.presPeriodo&&m.presPeriodo.length?m.presPeriodo:['3 kg','1.5 kg']).map(pr=>[colPres(pr),m.unidad==='vasos'?'Vasos':cap1(m.unidad)+' de '+pr]),56);
    if(!lista.length){txt(X,'Sin producción en este período.',L.w/2,L.h/2+20,{align:'center',size:13,color:COL.mut});return L.c;}
    const izq=96,der=112,top=68,ancho=L.w-izq-der,mx=nice(Math.max(...lista.map(a=>a.kg))*1.2);
    lista.forEach((a,i)=>{const y=top+i*rh;txt(X,a.marca,izq-8,y+16,{align:'right',size:11.5});let x0=izq;
      Object.keys(a.kgPorPres).sort((p,q)=>(q.localeCompare(p,'es',{numeric:true}))).forEach(pr=>{const w=ancho*a.kgPorPres[pr]/mx;X.fillStyle=colPres(pr);X.fillRect(x0,y+2,w,rh-9);x0+=w;});
      txt(X,formato(a.kg)+' '+m.unidadMetrica,x0+6,y+16,{size:11,peso:'700'});txt(X,a.pct.toFixed(1)+' %',L.w-der+66,y+16,{align:'right',size:10.5,color:COL.mut});});
    return L.c;
  }
  /** Línea de abajo de la tarjeta de un turno: eficiencia si hay capacidad; si no, lo producido (vasos y jabas · bolsas) o «Sin reporte». */
  /** 07/12/2026 · «3.25 / 1.75» (b = bruto) o «3 / 1.5» (n = neto) de las presentaciones del reporte. */
  function pesosTxt(m,c){const N=nucleo(),con=new Set((m.presentaciones||[]).filter(x=>(x.noche&&x.noche.bolsas)||(x.dia&&x.dia.bolsas)).map(x=>x.presentacion));return Object.keys(m.pesos||{}).filter(p=>con.has(p)).map(p=>c==='n'&&N&&N.kgNeto?N.kgNeto(p):m.pesos[p]).map(v=>String(r2(v))).join(' / ');}
  /** «Neto 6,550.00 kg · » delante del pie de la tarjeta, cuando el bruto y el neto difieren. */
  const netoPre=(m,v)=>m.conNeto?'Neto '+formato(v,2)+' kg · ':'';
  const subTurnoBase=(m,t)=>t.eficiencia!==null?'Eficiencia '+t.eficiencia.toFixed(2)+' %':(t.reportes?(m.enUnidades?formato(t.pesoKg,2)+' kg'+(t.jabas!==null?' · '+t.jabas.toFixed(2)+' jabas':''):formato(t.bolsas)+' '+m.unidad+' · '+formato(t.pesoKg,2)+' kg'):'Sin reporte');
  const subTurno=(m,t)=>t.reportes?netoPre(m,t.kgNeto)+subTurnoBase(m,t):subTurnoBase(m,t);
  const nucleoNominal=p=>{const N=nucleo();return N?N.kgNominal(p):0;};
  const cap1=t=>String(t||'').charAt(0).toUpperCase()+String(t||'').slice(1);
  /** Valor de la medida principal con su unidad: «11,450.25 kg» · «190 vasos». */
  const fU=(m,v,d)=>formato(v,d===undefined?(m.enUnidades?0:2):d)+' '+m.unidadMetrica;
  /** Mapa de calor día × turno: miles de kg por turno; más oscuro = más producción; punteado = sin reporte. */
  function graficoMapa(m,ancho){
    const w=ancho||600,k=m.mapa,n=k.fechas.length,izq=64,ch=44,top=64,nf=m.vista==='AMBOS'?2:1,L=lienzo(w,top+ch*nf+46),X=L.x;titulo(L,'Mapa de calor día × turno ('+(m.enUnidades?m.unidad:'miles de kg')+')','Del '+dmy(m.periodo.desde)+' al '+dmy(m.periodo.hasta)+'. Punteado: turno sin reporte.');
    const cw=(w-izq-14)/n,max=Math.max(1,...k.dia.filter(Boolean),...k.noche.filter(Boolean));
    [['Día',k.dia,m.vista!=='NOCHE'],['Noche',k.noche,m.vista!=='DIA']].filter(x=>x[2]).forEach(([nom,vals],j)=>{const y=top+j*ch;txt(X,nom,izq-10,y+ch/2+4,{align:'right',size:12,peso:'700'});
      vals.forEach((v,i)=>{const x=izq+i*cw+1.5,yy=y+1.5,ww=cw-3,hh=ch-3;
        if(!v){X.setLineDash([3,3]);X.strokeStyle='#c5d3de';X.strokeRect(x,yy,ww,hh);X.setLineDash([]);return;}
        const p=v/max,r=Math.round(230-(230-10)*p),g=Math.round(241-(241-95)*p),b=Math.round(248-(248-134)*p);X.fillStyle='rgb('+r+','+g+','+b+')';X.fillRect(x,yy,ww,hh);
        if(cw>=30)txt(X,m.enUnidades?String(Math.round(v)):(v/1000).toFixed(1),x+ww/2,yy+hh/2+4,{align:'center',size:11,peso:'700',color:p>.5?'#ffffff':COL.ink});});});
    const paso=Math.max(1,Math.ceil(n/14));k.fechas.forEach((f,i)=>{if(i%paso===0||i===n-1)txt(X,f.slice(8,10)+'/'+f.slice(5,7),izq+i*cw+cw/2,top+ch*nf+16,{align:'center',size:10,color:COL.mut});});
    txt(X,m.vista!=='AMBOS'?('Solo se muestra el turno '+(m.vista==='NOCHE'?'noche':'día')+'.'):k.diasConAmbos?('La noche produjo más que el día en '+k.nochePorEncima+' de '+k.diasConAmbos+' días con los dos turnos reportados.'):'Aún no hay días con los dos turnos reportados.',izq,top+ch*nf+36,{size:11,color:COL.mut});
    return L.c;
  }
  const GRAFICOS={capacidad:graficoCapacidad,presentacion:graficoPresentacion,semana:graficoSemana,paradas:graficoParadas,control:graficoControl,marcas:graficoMarcas,mapa:m=>graficoMapa(m,1200)};
  function graficos(m){const o={};Object.keys(GRAFICOS).forEach(k=>{o[k]=GRAFICOS[k](m);});return o;}
  function cajasSolo(m){
    const n=m.vista==='NOCHE',T=n?m.noche:m.dia,pal=r2(m.filas.reduce((s,x)=>s+(((n?x.noche:x.dia)[m.extra==='jabas'?'jabas':'paletas'])||0),0));
    return [['TURNO '+T.nombre+' '+T.fechaTxt,fU(m,T.kg),subTurno(m,T),n?COL.noche:COL.dia],
      [String(m.unidad).toUpperCase(),formato(T.bolsas),m.extra?formato(pal,2)+' '+m.extra:'Peso '+formato(T.pesoKg,2)+' kg','#0a2745'],
      ['JORNADA',T.jornadaH!==null?T.jornadaH.toFixed(2)+' h':'—',T.supervisor||'Sin responsable','#6250d6'],
      ['TOTAL SEMANA '+m.semanaNum,fU(m,m.totalSemanaKg),netoPre(m,m.totalSemanaNeto)+'Solo turno '+(n?'noche':'día')+' · '+m.semana.dias.filter(d=>d.hayDatos).length+' de 7 días','#157a3b']];
  }
  /** Tabla de las marcas producidas en el turno (o en cada turno): bolsas, peso, paletas y lote. Solo filas con producción. */
  function tablaMarcas(m,W,pad){
    // Filas por estación (24/11/2026): encabezado de la estación, sus marcas y su subtotal.
    const filas=[];(m.porEstacion||[]).forEach(es=>{filas.push({tipo:'est',etiqueta:es.nombre});es.filas.forEach(f=>filas.push(f));filas.push({tipo:'sub',etiqueta:'Subtotal '+(es.estacion||'sin estación'),noche:es.noche,dia:es.dia});});
    const bl=[];if(m.vista!=='DIA')bl.push(['NOCHE',m.noche,'#d9d9d9','noche']);if(m.vista!=='NOCHE')bl.push(['DÍA',m.dia,'#bdd7ee','dia']);
    const rh=24,n=Math.max(1,filas.length),alto=84+n*rh+rh+12;
    const dibujar=(X,y)=>{
      txt(X,m.vista==='AMBOS'?'Marcas producidas por turno':'Marcas producidas en el turno '+(m.vista==='NOCHE'?'noche':'día'),pad,y+18,{size:15,peso:'700'});
      const ex=m.extra==='paletas'?'Paletas':m.extra==='jabas'?'Jabas':null,valEx=c=>m.extra==='paletas'?c.paletas:c.jabas;
      const wm=250,wb=(W-pad*2-wm)/bl.length,cols=[[cap1(m.unidad),.2,'r'],['Peso (kg)',.28,'r']].concat(ex?[[ex,.2,'r']]:[],[['Lote',ex?.32:.52,'l']]);
      const recorta=(t,w)=>{X.font='12px '+FUENTE;let r=String(t);while(r.length>1&&X.measureText(r).width>w){r=r.slice(0,-2);}return r===String(t)?r:r+'…';};
      const colX=(i,j)=>pad+wm+i*wb+cols.slice(0,j).reduce((a,c)=>a+c[1]*wb,0);
      X.fillStyle='#eef3f7';X.fillRect(pad,y+60,W-pad*2,24);txt(X,'Marca (presentación)',pad+8,y+77,{size:11.5,peso:'700',color:COL.mut});
      bl.forEach(([nom,t,col],i)=>{X.fillStyle=col;X.fillRect(pad+wm+i*wb,y+32,wb-4,26);txt(X,nom+' · '+t.fechaTxt,pad+wm+i*wb+8,y+50,{size:12.5,peso:'700'});
        cols.forEach(([c,f,al],j)=>{const x1=colX(i,j),w=f*wb;txt(X,c,al==='r'?x1+w-10:x1+8,y+77,{size:11.5,peso:'700',color:COL.mut,align:al==='r'?'right':'left'});});});
      if(!filas.length){txt(X,'Sin producción registrada.',pad+8,y+84+rh-7,{size:13,color:COL.mut});}
      filas.forEach((f,k)=>{const yy=y+84+k*rh;
        if(f.tipo==='est'){X.fillStyle='#0a2745';X.fillRect(pad,yy,W-pad*2,rh);txt(X,f.etiqueta,pad+8,yy+17,{size:12.5,peso:'700',color:'#ffffff'});return;}
        if(f.tipo==='sub'){X.fillStyle='#fff2cc';X.fillRect(pad,yy,W-pad*2,rh);}else if(k%2){X.fillStyle='#f7fafc';X.fillRect(pad,yy,W-pad*2,rh);}
        txt(X,f.etiqueta,pad+8,yy+17,{size:12.5,peso:f.tipo==='sub'?'700':'400'});
        bl.forEach(([nom,t,col,k2],i)=>{const c=k2==='noche'?f.noche:f.dia,v=[c.bolsas?formato(c.bolsas):'',c.bolsas?formato(c.pesoKg,2):''].concat(ex?[valEx(c)!==null&&valEx(c)!==undefined&&c.bolsas?formato(valEx(c),2):'']:[],[c.lote||'']);
          cols.forEach(([,fr,al],j)=>{if(!v[j])return;const x1=colX(i,j),w=fr*wb;if(j===cols.length-1)txt(X,recorta(v[j],w-12),x1+8,yy+17,{size:12});else txt(X,v[j],x1+w-10,yy+17,{size:12.5,peso:j===1||f.tipo==='sub'?'700':'400',align:'right'});});});});
      const yt=y+84+n*rh;X.strokeStyle=COL.ink;X.lineWidth=1.2;X.beginPath();X.moveTo(pad,yt);X.lineTo(W-pad,yt);X.stroke();X.lineWidth=1;
      txt(X,'TOTAL',pad+8,yt+17,{size:12.5,peso:'700'});
      bl.forEach(([nom,t,col,k2],i)=>{const pal=r2(m.filas.reduce((a,f)=>a+((valEx(k2==='noche'?f.noche:f.dia))||0),0)),v=[formato(t.bolsas),formato(t.pesoKg,2)].concat(ex?[pal?formato(pal,2):'']:[]);
        cols.slice(0,cols.length-1).forEach(([,fr],j)=>{if(v[j])txt(X,v[j],colX(i,j)+fr*wb-10,yt+17,{size:12.5,peso:'700',align:'right'});});});
    };
    return {alto,dibujar};
  }
  /** Imagen única para WhatsApp: cabecera, kilos y eficiencia por turno, y las 4 gráficas. */
  function imagen(m){
    const g=graficos(m),W=1240,pad=20,cw=(W-pad*3)/2,ch=cw*(230/600),h4=cw*(250/600);
    g.mapa=graficoMapa(m,1200);const hh=c=>cw*(c.height/c.width),hMapa=(W-pad*2)*(g.mapa.height/g.mapa.width);
    const obs=[m.noche.observaciones&&('NOCHE: '+m.noche.observaciones.replace(/\n/g,' · ')),m.dia.observaciones&&('DÍA: '+m.dia.observaciones.replace(/\n/g,' · ')),
      m.detalleEnvasado&&m.detalleEnvasado.length&&('ENVASADO: '+m.detalleEnvasado.join(' · ')),
      m.mermas&&m.mermas.length&&('MERMA: '+m.mermas.map(x=>x.item+((x.marca||x.presentacion)?' ('+[x.marca,x.presentacion].filter(Boolean).join(' ')+')':'')+' '+formato(x.total,x.unidad==='KG'?3:0)+' '+x.unidad).join(' · '))].filter(Boolean).join('   ')||'Sin observaciones.';
    // Las observaciones se parten en líneas ANTES de dimensionar la imagen (así nunca se cortan).
    const medidor=lienzo(10,10).x;medidor.font='13px '+FUENTE;const lineas=[];let acum='';
    obs.split(' ').forEach(p=>{if(acum&&medidor.measureText(acum+' '+p).width>W-pad*2){lineas.push(acum);acum=p;}else acum=(acum+' '+p).trim();});lineas.push(acum);
    const tm=tablaMarcas(m,W,pad),alto=216+tm.alto+pad+ch+pad+Math.max(ch,h4)+pad+Math.max(hh(g.control),hh(g.marcas))+pad+hMapa+pad+34+lineas.length*19+pad;const L=lienzo(W,Math.ceil(alto)),X=L.x;
    X.fillStyle='#0a2745';X.fillRect(0,0,W,96);txt(X,m.titulo,pad,40,{size:28,peso:'700',color:'#ffffff'});txt(X,m.subtitulo+' · '+m.fechaLarga.replace(/^./,s=>s.toUpperCase())+' · Semana '+m.semanaNum,pad,70,{size:15,color:'#8fc4ec'});
    const cajas=m.vista!=='AMBOS'?cajasSolo(m):[['NOCHE '+m.noche.fechaTxt,fU(m,m.noche.kg),subTurno(m,m.noche),COL.noche],
      ['DÍA '+m.dia.fechaTxt,fU(m,m.dia.kg),subTurno(m,m.dia),COL.dia],
      ['TOTAL DEL DÍA',fU(m,m.totalDiaKg),m.conNeto?'Neto '+formato(m.totalDiaNeto,2)+' kg · dif. '+formato(r2(m.totalDiaKg-m.totalDiaNeto),2):'Noche + día','#0a2745'],['TOTAL SEMANA '+m.semanaNum,fU(m,m.totalSemanaKg),m.conNeto?'Neto '+formato(m.totalSemanaNeto,2)+' kg':m.semana.dias.filter(d=>d.hayDatos).length+' de 7 días con datos','#157a3b']];
    const bw=(W-pad*5)/4;cajas.forEach(([a,b,c,col],i)=>{const x0=pad+i*(bw+pad);X.fillStyle='#f4f8fb';X.fillRect(x0,110,bw,86);X.fillStyle=col;X.fillRect(x0,110,6,86);txt(X,a,x0+18,134,{size:12,peso:'700',color:COL.mut});txt(X,b,x0+18,166,{size:24,peso:'700'});txt(X,c,x0+18,187,{size:12,color:COL.mut});});
    tm.dibujar(X,216);let y=216+tm.alto+pad;X.drawImage(g.capacidad,pad,y,cw,ch);X.drawImage(g.presentacion,pad*2+cw,y,cw,ch);y+=ch+pad;X.drawImage(g.semana,pad,y,cw,h4);X.drawImage(g.paradas,pad*2+cw,y,cw,ch);y+=Math.max(ch,h4)+pad;
    X.drawImage(g.control,pad,y,cw,hh(g.control));X.drawImage(g.marcas,pad*2+cw,y,cw,hh(g.marcas));y+=Math.max(hh(g.control),hh(g.marcas))+pad;
    X.drawImage(g.mapa,pad,y,W-pad*2,hMapa);y+=hMapa+pad;
    txt(X,'OBSERVACIONES'+(m.detalleEnvasado&&m.detalleEnvasado.length?', ENVASADO':'')+(m.mermas&&m.mermas.length?' Y MERMA':''),pad,y+14,{size:12,peso:'700',color:COL.mut});lineas.forEach((l,i)=>txt(X,l,pad,y+34+i*19,{size:13}));
    return L.c;
  }
  /* ------------------------------------------------------------------ Resumen de planta: gráficas e imagen */
  const COL_PROD={CUBOS:'#2a78d6',PREMIUM:'#6250d6',VASOS:'#1fa3a3'};
  const NOMBRE_PROD={CUBOS:'Cubos',PREMIUM:'Premium',VASOS:'Vasos'};
  /** Producción de la semana por producto (kg): una columna por día, apilada por producto, con el promedio. */
  function graficoPlantaSemana(m){
    const L=lienzo(600,260),X=L.x;titulo(L,'Producción de la semana por producto (kg)','Cada columna: la noche de ese día más el día siguiente.');leyenda(L,PLANTA_PRODUCTOS.map(id=>[COL_PROD[id],NOMBRE_PROD[id]]),56);
    const izq=56,der=14,top=76,base=210,ancho=L.w-izq-der,alto=base-top,dias=m.semana.dias,max=nice(Math.max(1,...dias.map(d=>d.total),m.semana.promedio)*1.12);
    for(let i=0;i<=4;i++){const v=max*i/4,y=base-alto*i/4;X.strokeStyle=COL.grid;X.beginPath();X.moveTo(izq,y);X.lineTo(izq+ancho,y);X.stroke();txt(X,formato(v),izq-6,y+4,{align:'right',size:10,color:COL.mut});}
    const g=ancho/7,bw=Math.min(40,g-14);
    dias.forEach((d,i)=>{const cx=izq+g*(i+.5),x0=cx-bw/2;let y=base;
      if(d.hayDatos){PLANTA_PRODUCTOS.forEach(id=>{const h=alto*d.porProd[id]/max;if(h>0){X.fillStyle=COL_PROD[id];X.fillRect(x0,y-h,bw,h);y-=h;}});txt(X,formato(d.total,0),cx,y-6,{align:'center',size:10.5,peso:'700'});}
      else{X.setLineDash([3,3]);X.strokeStyle=COL.neutro;X.strokeRect(x0,base-24,bw,24);X.setLineDash([]);txt(X,'—',cx,base-8,{align:'center',size:11,color:COL.mut});}
      txt(X,d.nombre.slice(0,3),cx,base+16,{align:'center',size:11,peso:d.actual?'700':'400',color:d.actual?COL.ink:COL.mut});txt(X,dmy(d.fechaTN).slice(0,5),cx,base+30,{align:'center',size:9.5,color:COL.mut});});
    if(m.semana.promedio>0){const y=base-alto*m.semana.promedio/max;X.setLineDash([6,4]);X.strokeStyle=COL.cap;X.lineWidth=1.6;X.beginPath();X.moveTo(izq,y);X.lineTo(izq+ancho,y);X.stroke();X.setLineDash([]);X.lineWidth=1;txt(X,'Prom. '+formato(m.semana.promedio),izq+ancho,y-5,{align:'right',size:10.5,peso:'700'});}
    return L.c;
  }
  /** 01/01/2027 · Rango de fechas: una columna por día de producción del rango, apilada por producto, con el promedio de los días con datos. */
  function graficoPlantaRango(m){
    const dias=m.diario,n=dias.length,L=lienzo(600,270),X=L.x;
    titulo(L,'Producción por día del rango (kg)',m.turno==='NOCHE'?'Cada columna: la noche que empieza ese día.':m.turno==='DIA'?'Cada columna: Día + Intermedio de ese día.':'Cada columna: la noche de la víspera más el día.');
    leyenda(L,PLANTA_PRODUCTOS.map(id=>[COL_PROD[id],NOMBRE_PROD[id]]),56);
    const izq=56,der=14,top=76,base=214,ancho=L.w-izq-der,alto=base-top,max=nice(Math.max(1,...dias.map(d=>d.total),m.promedioDia)*1.12);
    for(let i=0;i<=4;i++){const v=max*i/4,y=base-alto*i/4;X.strokeStyle=COL.grid;X.beginPath();X.moveTo(izq,y);X.lineTo(izq+ancho,y);X.stroke();txt(X,formato(v),izq-6,y+4,{align:'right',size:10,color:COL.mut});}
    const g=ancho/n,bw=Math.max(2,Math.min(40,g-(n>20?2:10))),cada=Math.max(1,Math.ceil(n/14));
    dias.forEach((d,i)=>{const cx=izq+g*(i+.5),x0=cx-bw/2;let y=base;
      if(d.hayDatos){PLANTA_PRODUCTOS.forEach(id=>{const h=alto*d.porProd[id]/max;if(h>0){X.fillStyle=COL_PROD[id];X.fillRect(x0,y-h,bw,h);y-=h;}});if(n<=14)txt(X,formato(d.total,0),cx,y-6,{align:'center',size:10,peso:'700'});}
      else if(n<=31){X.setLineDash([3,3]);X.strokeStyle=COL.neutro;X.strokeRect(x0,base-16,bw,16);X.setLineDash([]);}
      if(i%cada===0){if(n<=14)txt(X,d.nombre.slice(0,3),cx,base+16,{align:'center',size:10.5,color:COL.mut});txt(X,dmy(d.fecha).slice(0,5),cx,base+(n<=14?30:16),{align:'center',size:9.5,color:COL.mut});}});
    if(m.promedioDia>0){const y=base-alto*m.promedioDia/max;X.setLineDash([6,4]);X.strokeStyle=COL.cap;X.lineWidth=1.6;X.beginPath();X.moveTo(izq,y);X.lineTo(izq+ancho,y);X.stroke();X.setLineDash([]);X.lineWidth=1;txt(X,'Prom. '+formato(m.promedioDia),izq+ancho,y-5,{align:'right',size:10,peso:'700'});}
    return L.c;
  }
  /** Mezcla de la planta: kg de cada producto en el período, con su % del total. */
  function graficoPlantaMezcla(m){
    const L=lienzo(600,230),X=L.x;titulo(L,'Mezcla de la planta (kg)',m.periodo.rango?(m.esRango?'Del '+dmy(m.periodo.desde)+' al '+dmy(m.periodo.hasta):dmy(m.periodo.hasta))+' · '+m.turnoTxt+'.':'Últimos '+m.periodo.dias+' días hasta el '+dmy(m.periodo.hasta)+'.');
    if(!(m.totalPeriodo>0)){txt(X,'Sin producción en este período.',L.w/2,130,{align:'center',size:13,color:COL.mut});return L.c;}
    const izq=96,der=140,top=64,rh=44,ancho=L.w-izq-der-70,mx=Math.max(...m.mezcla.map(x=>x.kg),1);
    m.mezcla.forEach((x,i)=>{const y=top+i*rh,w=ancho*x.kg/mx;txt(X,NOMBRE_PROD[x.id],izq-8,y+22,{align:'right',size:12.5});X.fillStyle=COL_PROD[x.id];X.fillRect(izq,y+6,Math.max(0,w),rh-18);
      txt(X,formato(x.kg)+' kg',izq+w+6,y+22,{size:11.5,peso:'700'});txt(X,x.pct.toFixed(1)+' %'+(x.id==='VASOS'?' · '+formato(x.unidades)+' vasos':''),L.w-der+10,y+22,{size:10.5,color:COL.mut});});
    return L.c;
  }
  function graficosPlanta(m){return {semana:m.esRango?graficoPlantaRango(m):graficoPlantaSemana(m),mezcla:graficoPlantaMezcla(m)};}
  /* ------------------------------------------------------------------ Análisis de la planta: 8 gráficas (a = analisisPlanta) */
  const COL_MOT={falla:'#c62828',insumo:'#e0a400',mant:'#8e44ad',otros:'#9fb0bd'},NOM_MOT={falla:'Falla de equipo',insumo:'Falta de insumo',mant:'Mantenimiento',otros:'Otros'};
  const COL_EST=['#6250d6','#1fa3a3','#e0a400','#7d8fa0'],colEst=(a,e)=>COL_EST[Math.max(0,a.estaciones.findIndex(x=>x.nombre===e))%COL_EST.length];
  const vacio=(L,t)=>{txt(L.x,t||'Sin datos en este período.',L.w/2,L.h/2+16,{align:'center',size:13,color:COL.mut});return L.c;};
  function ejeY(L,izq,top,base,der,max,fmt){const X=L.x;for(let i=0;i<=4;i++){const v=max*i/4,y=base-(base-top)*i/4;X.strokeStyle=COL.grid;X.beginPath();X.moveTo(izq,y);X.lineTo(der,y);X.stroke();txt(X,fmt?fmt(v):formato(v),izq-6,y+4,{align:'right',size:10,color:COL.mut});}}
  /** Etiquetas de los días de producción (eje X): nombre corto + dd/mm; con 21 días, solo dd/mm y cada dos. */
  function ejeDias(L,dias,izq,g,base){const n=dias.length,cada=n>14?2:1;dias.forEach((d,i)=>{if(i%cada)return;const cx=izq+g*(i+.5);if(n<=14){txt(L.x,d.nombre.slice(0,3),cx,base+15,{align:'center',size:10.5,color:COL.mut});txt(L.x,dmy(d.fecha).slice(0,5),cx,base+28,{align:'center',size:9.5,color:COL.mut});}else txt(L.x,dmy(d.fecha).slice(0,5),cx,base+15,{align:'center',size:9.5,color:COL.mut});});}
  /** Etiquetas de los turnos (eje X): dd y D/N debajo (D día naranja · N noche azul). */
  function ejeTurnos(L,ts,izq,g,base){const cada=Math.max(1,Math.ceil(ts.length/28));ts.forEach((t,i)=>{if(i%cada)return;const cx=izq+g*(i+.5);txt(L.x,t.fecha.slice(8,10),cx,base+14,{align:'center',size:9.5,color:COL.mut});txt(L.x,t.tipo,cx,base+26,{align:'center',size:9,peso:'700',color:t.tipo==='N'?COL.noche:COL.dia});});}
  /** 1 · ¿Qué turno produce más? Noche (víspera) y día de cada día de producción; ▲ = el reporte marca caídas. */
  function graficoAnTurnos(a){
    const L=lienzo(600,280),X=L.x;titulo(L,'¿Qué turno produce más? Noche vs día (kg)','Hielo en cubos · cada día de producción: la noche de la víspera y el día. ▲ = el reporte marca «caídas».');
    leyenda(L,[[COL.noche,'Noche · prom. '+formato(a.turnosRes.noche.promedio)],[COL.dia,'Día · prom. '+formato(a.turnosRes.dia.promedio)],[COL.mal,'▲ Caídas']],60);if(!a.hayDatos)return vacio(L);
    const izq=54,der=L.w-10,top=78,base=236,ds=a.diasP,g=(der-izq)/ds.length,bw=Math.max(3,g*.36),max=nice(Math.max(1,...ds.flatMap(d=>[d.noche.kg,d.dia.kg]))*1.1);ejeY(L,izq,top,base,der,max);
    ds.forEach((d,i)=>{const cx=izq+g*(i+.5);[[d.noche,COL.noche,-1],[d.dia,COL.dia,1]].forEach(([t,c,l])=>{if(!(t.kg>0))return;const h=(base-top)*t.kg/max,x=l<0?cx-bw-1:cx+1;X.fillStyle=c;X.fillRect(x,base-h,bw,h);if(t.caidas)txt(X,'▲',x+bw/2,base-h-3,{align:'center',size:9,color:COL.mal});});});
    [[a.turnosRes.noche.promedio,COL.noche],[a.turnosRes.dia.promedio,COL.dia]].forEach(([v,c])=>{if(!(v>0))return;const y=base-(base-top)*v/max;X.setLineDash([6,4]);X.strokeStyle=c;X.lineWidth=1.5;X.beginPath();X.moveTo(izq,y);X.lineTo(der,y);X.stroke();X.setLineDash([]);X.lineWidth=1;});
    ejeDias(L,ds,izq,g,base);return L.c;
  }
  /** 2 · ¿Por qué se para? Minutos parados por día y motivo (barras) y kg del día (línea, eje derecho). */
  function graficoAnParadas(a){
    const L=lienzo(600,280),X=L.x;titulo(L,'¿Por qué se para la planta? Minutos parados por día','Barras: minutos de parada por motivo (eje izquierdo). Línea: kg del día (eje derecho).');
    const usados=['falla','insumo','mant','otros'].filter(k=>a.porClase[k]>0);leyenda(L,usados.map(k=>[COL_MOT[k],NOM_MOT[k]]).concat([[COL.ink,'kg del día']]),60);if(!(a.totalMin>0))return vacio(L,'Sin paradas con minutos en este período.');
    const izq=44,der=L.w-50,top=78,base=236,ds=a.porDia,g=(der-izq)/ds.length,bw=Math.max(4,g*.6),max=nice(Math.max(1,...ds.map(d=>d.total))*1.12),maxKg=nice(Math.max(1,...ds.map(d=>d.kg))*1.1);ejeY(L,izq,top,base,der,max);
    for(let i=0;i<=4;i++){const y=base-(base-top)*i/4;txt(X,formato(maxKg*i/4/1000,0)+' t',der+6,y+4,{size:10,color:COL.mut});}
    const pts=[];ds.forEach((d,i)=>{const cx=izq+g*(i+.5);let y=base;['falla','insumo','mant','otros'].forEach(k=>{const h=(base-top)*d[k]/max;if(h>0){X.fillStyle=COL_MOT[k];X.fillRect(cx-bw/2,y-h,bw,h);y-=h;}});if(d.total&&ds.length<=14)txt(X,formato(d.total),cx,y-4,{align:'center',size:9.5,peso:'700'});if(d.kg>0)pts.push([cx,base-(base-top)*d.kg/maxKg]);});
    X.strokeStyle=COL.ink;X.lineWidth=1.8;X.beginPath();pts.forEach((p,i)=>i?X.lineTo(p[0],p[1]):X.moveTo(p[0],p[1]));X.stroke();X.lineWidth=1;pts.forEach(p=>{X.fillStyle=COL.ink;X.beginPath();X.arc(p[0],p[1],2.6,0,Math.PI*2);X.fill();});
    ejeDias(L,a.diasP,izq,g,base);return L.c;
  }
  /** 3 · ¿A qué hora se para? Minutos de parada según la hora en que empezó (07 → 06). */
  function graficoAnHoras(a){
    const L=lienzo(600,270),X=L.x;titulo(L,'¿A qué hora se para la planta?','Minutos de parada según la hora en que empezó.'+(a.sinHora?' '+formato(a.sinHora)+' min no tienen hora.':''));if(!(a.totalMin>0))return vacio(L,'Sin paradas con minutos en este período.');
    const izq=44,der=L.w-10,top=80,base=236,g=(der-izq)/24,bw=g*.7,max=nice(Math.max(1,...a.horas.map(h=>h.minutos))*1.15);ejeY(L,izq,top,base,der,max);
    X.globalAlpha=.5;X.fillStyle=COL.dia;X.fillRect(izq,62,g*12,5);X.fillStyle=COL.noche;X.fillRect(izq+g*12,62,g*12,5);X.globalAlpha=1;txt(X,'Turno día',izq+g*6,58,{align:'center',size:10,color:COL.mut});txt(X,'Turno noche',izq+g*18,58,{align:'center',size:10,color:COL.mut});
    a.horas.forEach((h,i)=>{const cx=izq+g*(i+.5);if(h.minutos>0){const hh=(base-top)*h.minutos/max;X.fillStyle=h.hora===7?COL.mal:h.hora===12?'#e0a400':'#7d8fa0';X.fillRect(cx-bw/2,base-hh,bw,hh);txt(X,formato(h.minutos),cx,base-hh-4,{align:'center',size:9,peso:'700'});}txt(X,String(h.hora).padStart(2,'0'),cx,base+14,{align:'center',size:9.5,color:COL.mut});});
    if(a.arranque.paradas){const h7=a.horas[0],y=base-(base-top)*h7.minutos/max;txt(X,a.arranque.paradas+' paradas al arrancar',izq+g*1.3,Math.max(top,y-14),{size:10,peso:'700',color:COL.mal});}
    return L.c;
  }
  /** 4 · ¿Dónde se pierden bolsas? Bolsas mermadas por cada 1,000 producidas, por marca. */
  function graficoAnMermas(a){
    const lista=a.mermas.filter(x=>x.producidas>0).slice(0,10),rh=26,L=lienzo(600,Math.max(160,66+lista.length*rh+14)),X=L.x;
    titulo(L,'¿Dónde se pierden bolsas? Merma por marca','Bolsas mermadas por cada 1,000 producidas.'+(a.bobinaKg>0?' Además '+formato(a.bobinaKg,1)+' kg de bobina mermada.':''));if(!lista.length)return vacio(L);
    const izq=104,der=L.w-170,top=60,max=nice(Math.max(1,...lista.map(x=>x.porMil||0))*1.1);
    lista.forEach((x,i)=>{const y=top+i*rh,r=x.porMil||0,w=(der-izq)*r/max,c=r>=10?COL.mal:r>=6?'#e0a400':COL.ok;txt(X,x.marca,izq-8,y+17,{align:'right',size:12});X.fillStyle=c;X.fillRect(izq,y+6,Math.max(1.5,w),rh-11);
      txt(X,formato(r,1)+' ‰',izq+w+6,y+17,{size:11.5,peso:'700'});txt(X,(x.mermadas?formato(x.mermadas):'ninguna')+' de '+formato(x.producidas)+' bolsas',L.w-6,y+17,{align:'right',size:10.5,color:COL.mut});});
    return L.c;
  }
  /** 5 · ¿Cuánto rinde cada máquina por hora? kg/h de cada estación en cada turno (punto rojo = horas mal anotadas, fuera del promedio). */
  function graficoAnKgh(a){
    const L=lienzo(600,280),X=L.x;titulo(L,'¿Cuánto rinde cada máquina por hora? (kg/h)','Kg envasados ÷ horas anotadas de cada estación en cada turno. Rojo: más de '+formato(a.kghMax)+' kg/h (revisar horas).');
    const es=a.estaciones.filter(e=>e.kgh>0);leyenda(L,es.map(e=>[colEst(a,e.nombre),e.nombre+' · prom. '+formato(e.kgh)+' kg/h']),60);if(!es.length)return vacio(L,'No hay horas anotadas en la producción de este período.');
    const ts=a.turnos,izq=50,der=L.w-10,top=78,base=232,g=(der-izq)/ts.length,max=nice(Math.max(1,...ts.flatMap(t=>es.map(e=>{const v=(t.estaciones[e.nombre]||{}).kgh||0;return v>a.kghMax?0:v;})))*1.25);ejeY(L,izq,top,base,der,max);
    es.forEach(e=>{const c=colEst(a,e.nombre);let ant=null;ts.forEach((t,i)=>{const v=(t.estaciones[e.nombre]||{}).kgh;if(!(v>0)){ant=null;return;}const p=[izq+g*(i+.5),base-(base-top)*Math.min(v,max)/max];
      if(ant){X.strokeStyle=c;X.lineWidth=2;X.beginPath();X.moveTo(ant[0],ant[1]);X.lineTo(p[0],p[1]);X.stroke();X.lineWidth=1;}X.fillStyle=v>a.kghMax?COL.mal:c;X.beginPath();X.arc(p[0],p[1],v>a.kghMax?4:3,0,Math.PI*2);X.fill();
      if(v>a.kghMax)txt(X,formato(v)+' ↑',p[0]-6,p[1]+4,{align:'right',size:10,peso:'700',color:COL.mal});ant=p;});});
    ejeTurnos(L,ts,izq,g,base);return L.c;
  }
  /** 6 · ¿Cuántas horas trabaja cada máquina en el turno? Horas anotadas sobre las 12 h del turno. */
  function graficoAnUso(a){
    const L=lienzo(600,280),X=L.x,H=a.horasTurno;titulo(L,'¿Cuántas horas trabaja cada máquina en el turno?','Horas anotadas en la producción de cada estación, sobre las '+H+' h del turno (gris: sin producción anotada).');
    const es=a.estaciones.filter(e=>e.horasProm>0);leyenda(L,es.map(e=>[colEst(a,e.nombre),e.nombre+' · prom. '+formato(e.horasProm,1)+' h']),60);if(!es.length)return vacio(L,'No hay horas anotadas en la producción de este período.');
    const ts=a.turnos,izq=40,der=L.w-10,top=78,base=232,g=(der-izq)/ts.length,bw=Math.max(2,g*.8/es.length);ejeY(L,izq,top,base,der,H,v=>formato(v)+' h');
    ts.forEach((t,i)=>{const x0=izq+g*(i+.5)-bw*es.length/2;es.forEach((e,j)=>{const h=Math.min(H,(t.estaciones[e.nombre]||{}).horas||0),hh=(base-top)*h/H,x=x0+j*bw;X.fillStyle=COL.pista;X.fillRect(x,top,bw-1,base-top);X.fillStyle=colEst(a,e.nombre);X.fillRect(x,base-hh,bw-1,hh);});});
    ejeTurnos(L,ts,izq,g,base);return L.c;
  }
  /** 7 · ¿Cuánto de la capacidad usamos? kg del turno ÷ capacidad de un turno (Configuración). */
  function graficoAnCapacidad(a){
    const c=a.capacidad,L=lienzo(600,270),X=L.x;titulo(L,'¿Cuánto de la capacidad usamos? (% por turno)',c.capacidad>0?'Kg de cubos del turno ÷ capacidad de un turno ('+formato(c.capacidad)+' kg, Configuración).':'Falta la capacidad por turno en Configuración.');
    leyenda(L,[[COL.dia,'Turno día'],[COL.noche,'Turno noche']],60);if(!(c.capacidad>0)||!a.hayDatos)return vacio(L,c.capacidad>0?'':'Configura la capacidad por turno para ver esta gráfica.');
    const ts=a.turnos,izq=46,der=L.w-10,top=78,base=226,g=(der-izq)/ts.length,bw=Math.max(2,g*.62),max=Math.max(100,nice(Math.max(...ts.map(t=>t.pctCap))));ejeY(L,izq,top,base,der,max,v=>formato(v)+' %');
    ts.forEach((t,i)=>{const cx=izq+g*(i+.5),h=(base-top)*t.pctCap/max;X.fillStyle=t.tipo==='N'?COL.noche:COL.dia;X.fillRect(cx-bw/2,base-h,bw,h);if(ts.length<=28)txt(X,formato(t.pctCap),cx,base-h-4,{align:'center',size:9,peso:'700'});});
    if(c.promedio>0){const y=base-(base-top)*c.promedio/max;X.setLineDash([6,4]);X.strokeStyle=COL.cap;X.lineWidth=1.5;X.beginPath();X.moveTo(izq,y);X.lineTo(der,y);X.stroke();X.setLineDash([]);X.lineWidth=1;txt(X,'Prom. '+formato(c.promedio)+' %',der,y-5,{align:'right',size:10.5,peso:'700'});}
    ejeTurnos(L,ts,izq,g,base);return L.c;
  }
  /** 8 · ¿Con qué presentación rinde más cada máquina? kg/h por presentación y estación. */
  function graficoAnPresentacion(a){
    const lista=a.presEst.slice(0,6),rh=40,L=lienzo(600,Math.max(150,64+lista.length*rh+12)),X=L.x;titulo(L,'¿Con qué presentación rinde más cada máquina?','Kg por hora en el período, solo filas con horas anotadas (sin los turnos a revisar).');if(!lista.length)return vacio(L,'No hay horas anotadas en la producción de este período.');
    const izq=180,der=L.w-160,top=58,max=nice(Math.max(...lista.map(x=>x.kgh))*1.08);
    lista.forEach((x,i)=>{const y=top+i*rh,w=(der-izq)*x.kgh/max;txt(X,x.presentacion+' · '+x.estacion,izq-10,y+24,{align:'right',size:12});X.fillStyle=colEst(a,x.estacion);X.fillRect(izq,y+8,w,rh-16);
      txt(X,formato(x.kgh)+' kg/h',izq+w+8,y+24,{size:12,peso:'700'});txt(X,formato(x.bolsasH)+' bolsas/h · '+formato(x.horas,1)+' h',L.w-6,y+24,{align:'right',size:10.5,color:COL.mut});});
    return L.c;
  }
  /** Las 8 gráficas del análisis, en orden, con la frase que responde cada una. */
  const ANALISIS=[['turnos',graficoAnTurnos],['paradas',graficoAnParadas],['horas',graficoAnHoras],['mermas',graficoAnMermas],['kgh',graficoAnKgh],['uso',graficoAnUso],['capacidad',graficoAnCapacidad],['presentacion',graficoAnPresentacion]];
  function graficosAnalisis(a){return ANALISIS.map(([k,fn])=>({clave:k,canvas:fn(a),texto:a.textos[k]||''}));}
  /** Imagen del Resumen de planta (PNG para WhatsApp): cabecera, kg por producto, las dos gráficas y la tabla del día. */
  function imagenPlanta(m){
    const W=1240,pad=20,cw=(W-pad*3)/2,g=graficosPlanta(m),hh=c=>cw*(c.height/c.width);
    const alto=216+20+Math.max(hh(g.semana),hh(g.mezcla))+pad+70+m.productos.length*30+pad+(m.paradas.length?60+Math.min(6,m.paradas.length)*22:0)+pad;
    const L=lienzo(W,Math.ceil(alto)),X=L.x;
    X.fillStyle='#0a2745';X.fillRect(0,0,W,96);txt(X,'RESUMEN DE PLANTA · HIELO',pad,40,{size:28,peso:'700',color:'#ffffff'});const simple=!m.esRango&&m.turno==='AMBOS';txt(X,simple?m.fechaLarga.replace(/^./,t=>t.toUpperCase())+' · Semana '+m.semanaNum:m.rangoTxt+' · '+m.turnoTxt+(m.esRango?' · '+m.numDias+' días':''),pad,70,{size:15,color:'#8fc4ec'});
    const tTur=m.turno==='NOCHE'?'NOCHE':m.turno==='DIA'?'DÍA':'NOCHE + DÍA';const cajas=[[m.esRango?'TOTAL DEL RANGO':'TOTAL DEL DÍA',formato(m.totalKg,2)+' kg',m.esRango?'Prom. '+formato(m.promedioDia,0)+' kg/día':m.turnoTxt,'#0a2745']].concat(m.productos.map(p=>[p.corto.toUpperCase()+' · '+tTur,p.id==='VASOS'?formato(p.totalUnidades)+' vasos':formato(p.totalKg,2)+' kg',p.id==='VASOS'?formato(p.totalKg,2)+' kg · '+(p.jabas||0).toFixed(2)+' jabas':(p.hayDatos?'Noche '+formato(p.noche.kg,0)+' · Día '+formato(p.dia.kg,0):'Sin reporte'),COL_PROD[p.id]]));
    const bw=(W-pad*(cajas.length+1))/cajas.length;cajas.forEach(([a,b,c,col],i)=>{const x0=pad+i*(bw+pad);X.fillStyle='#f4f8fb';X.fillRect(x0,110,bw,86);X.fillStyle=col;X.fillRect(x0,110,6,86);txt(X,a,x0+18,134,{size:11.5,peso:'700',color:COL.mut});txt(X,b,x0+18,166,{size:22,peso:'700'});txt(X,c,x0+18,187,{size:12,color:COL.mut});});
    let y=216;X.drawImage(g.semana,pad,y,cw,hh(g.semana));X.drawImage(g.mezcla,pad*2+cw,y,cw,hh(g.mezcla));y+=Math.max(hh(g.semana),hh(g.mezcla))+pad;
    txt(X,m.esRango?'Producción del rango (kg reales)':'Producción del día de producción (kg reales)',pad,y+14,{size:14,peso:'700'});y+=26;
    const cols=[['Producto',0,'l'],['Noche',.32,'r'],['Día',.46,'r'],['Total',.6,'r'],[m.esRango?'Prom./día':'Semana',.74,'r']];X.fillStyle='#eef3f7';X.fillRect(pad,y,W-pad*2,26);
    cols.forEach(([c,f,al])=>txt(X,c,al==='r'?pad+(W-pad*2)*f+90:pad+8,y+18,{size:11.5,peso:'700',color:COL.mut,align:al==='r'?'right':'left'}));y+=26;
    m.productos.forEach(p=>{const sem=m.esRango?(m.diasConDatos?r2(p.totalKg/m.diasConDatos):0):r2(m.semana.dias.reduce((s,d)=>s+d.porProd[p.id],0));txt(X,p.nombre,pad+8,y+19,{size:13});
      [formato(p.noche.kg,2),formato(p.dia.kg,2),formato(p.totalKg,2),formato(sem,2)].forEach((v,i)=>txt(X,v,pad+(W-pad*2)*cols[i+1][1]+90,y+19,{size:13,peso:i===2?'700':'400',align:'right'}));y+=30;});
    if(m.paradas.length){y+=pad;txt(X,'Paradas con minutos (todos los productos)',pad,y+14,{size:14,peso:'700'});y+=26;m.paradas.slice(0,6).forEach(p=>{txt(X,NOMBRE_PROD[p.producto]+' · '+p.turno+' · '+(p.equipo?p.equipo+' · ':'')+p.motivo+': '+formato(p.minutos)+' min',pad+8,y+16,{size:12.5});y+=22;});}
    return L.c;
  }
  API.graficosPlanta=graficosPlanta;API.graficosAnalisis=graficosAnalisis;API.imagenPlanta=imagenPlanta;API.graficoPlantaSemana=graficoPlantaSemana;API.graficoPlantaMezcla=graficoPlantaMezcla;API.graficoPlantaRango=graficoPlantaRango;
  API.graficos=graficos;API.graficoCapacidad=graficoCapacidad;API.graficoPresentacion=graficoPresentacion;API.graficoSemana=graficoSemana;API.graficoParadas=graficoParadas;API.graficoControl=graficoControl;API.graficoMarcas=graficoMarcas;API.graficoMapa=graficoMapa;API.imagen=imagen;
})(typeof window!=='undefined'?window:globalThis);
