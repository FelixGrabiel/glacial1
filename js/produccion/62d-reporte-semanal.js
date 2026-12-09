/* =============================================================
   GLACIAL · REPORTE SEMANAL DE LÍNEAS (06/12/2026) · imagen para WhatsApp
   -------------------------------------------------------------
   Semana de DOMINGO a SÁBADO de la fecha elegida (Asistente › Historial › Reportes del día).
   Qué reportes cuentan: los MISMOS que el Reporte diario (62b · vigentes) por línea, fecha y turno:
     los finalizados (sin repetidos) y las marcas finalizadas; si el turno no tiene finalizados, el más reciente con producción.
     Se suman TODAS las marcas (cuadros) de cada reporte que cuenta.
   Por línea → presentación → marca: producción efectiva (und), paletas, programado, cumplimiento (efectiva ÷ programada),
     eficiencia (efectiva ÷ ratio nominal × horas, como 08-graficos.js) y minutos de paradas NO programadas; producción por día.
   Avisos al pie (no cambian los números, piden revisar):
     · turnos sin «Finalizar reporte» (cuentan, pero pueden cambiar);
     · la misma producción, a la misma hora, en dos reportes con otra presentación o marca (puede estar contada dos veces);
     · otro reporte del turno con mucha más producción de esa marca que el que cuenta (el que cuenta puede estar mal);
     · la misma marca en dos reportes finalizados (se cuenta una vez).
   Imagen: un canvas de 1080 px (×2): resumen por línea, una tarjeta por línea con barras por marca, producción por día y avisos.
   En el celular se comparte en partes cortadas entre tarjetas (WhatsApp achica las imágenes muy largas).
   Puro en Node (modelo); el dibujo y el envío solo en el navegador.
   ============================================================= */
(function instalarReporteSemanal(raiz){
  'use strict';
  const RD=()=>raiz.glacialReporteDiario;
  const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};
  const fmt=v=>Math.round(num(v)).toLocaleString('en-US');
  const fmt1=v=>num(v).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1});
  const LINEAS_DEF=[['PET1','PET 1'],['PET2','PET 2'],['B7L','B7L'],['C20L','Cajas 20L'],['B20L','B20L']];
  const COLOR={PET1:'#2A78D6',PET2:'#6250D6',B7L:'#1FA3A3',C20L:'#EB6834',B20L:'#0E8A5F'};
  const COLORES_EXTRA=['#8A5CF6','#D6457A','#3F8F2E','#B7791F'];
  const PRES={'Pack_Regular_2.5Lx6und':'2.5 L × 6','Pack_Regular_625mlx15und/ln':'625 ml × 15','Pack_Regular_SC_1Lx12und/ln':'1 L Sport Cap × 12',
    'Pack_Regular_380mlx24und/la':'380 ml × 24','7 Litros':'Bidón 7 L','Caja 20 Litros':'Caja 20 L','Bidón 20 Litros':'Bidón 20 L'};
  const DIAS=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
  const TURNOS=['DÍA','NOCHE'];
  /* Vistas del reporte (09/12/2026): título y sufijo del archivo. */
  const VISTAS={semana:{nombre:'Toda la semana',titulo:'',archivo:''},turnos:{nombre:'Día vs Noche',titulo:' · POR TURNO',archivo:'_por_turno'},
    'DÍA':{nombre:'Solo Día',titulo:' · TURNO DÍA',archivo:'_turno_dia'},NOCHE:{nombre:'Solo Noche',titulo:' · TURNO NOCHE',archivo:'_turno_noche'}};

  /* ---------- fechas ---------- */
  const fechaLocal=s=>{const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?new Date(+m[1],+m[2]-1,+m[3]):null;};
  const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const ddmm=s=>{const d=fechaLocal(s);return d?String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0'):'—';};
  /** Domingo a sábado de la semana de una fecha ISO → 7 fechas ISO. */
  function semanaDomingo(fechaIso){
    const d=fechaLocal(fechaIso);if(!d)return [];
    const dom=new Date(d);dom.setDate(d.getDate()-d.getDay());
    return Array.from({length:7},(_,i)=>{const x=new Date(dom);x.setDate(dom.getDate()+i);return iso(x);});
  }
  const moverSemana=(fechaIso,n)=>{const d=fechaLocal(fechaIso);if(!d)return fechaIso;d.setDate(d.getDate()+7*n);return iso(d);};
  const bloqueDe=r=>(r&&r.grupoTurno==='NOCHE')||String(r&&r.turno||'').toUpperCase().includes('NOCHE')?'NOCHE':'DÍA';
  const esFinal=r=>['FINALIZADO','REABIERTO'].includes(String(r&&r.estadoRegistro||''));

  /* ---------- nombres ---------- */
  const presTxt=p=>PRES[String(p||'').trim()]||String(p||'').trim().replace(/_/g,' ')||'Sin presentación';
  const claveMarca=m=>String(m||'').trim().toUpperCase().replace(/_/g,' ').replace(/\s+/g,' ');
  const marcaTxt=k=>k.toLowerCase().replace(/(^|\s)\S/g,x=>x.toUpperCase());
  const minDe=h=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(h||''));return m?(+m[1])*60+(+m[2]):null;};
  const rango=c=>{const a=minDe(c&&c.horaInicio),b=minDe(c&&c.horaFin);return a===null||b===null?null:[a,b<=a?b+1440:b];};
  const cruzan=(x,y)=>{const a=rango(x),b=rango(y);return !!(a&&b&&a[0]<b[1]&&b[0]<a[1]);};
  const minNoProg=c=>(Array.isArray(c&&c.paradasNoProgramadas)?c.paradasNoProgramadas:[]).reduce((t,p)=>t+num(p&&p.tiempoMin),0);
  const cuenta=c=>!!c&&!!String(c.marca||'').trim()&&(num(c.produccion&&c.produccion.efectiva)>0||num(c.horasTurno)>0);
  const pct=(a,b)=>b>0?a/b*100:null;

  /**
   * Modelo de la semana.
   * @param {{fecha:string, records:Array, lineas?:Array<{codigo,nombre}>, vista?:'semana'|'turnos'|'DÍA'|'NOCHE'}} o
   *   vista (09/12/2026): «turnos» = Día vs Noche por línea y presentación; «DÍA» / «NOCHE» = solo los reportes de ese turno.
   */
  function modelo(o){
    const vista=VISTAS[o&&o.vista]?o.vista:'semana',soloTurno=vista==='DÍA'||vista==='NOCHE'?vista:null;
    const dias=semanaDomingo(o&&o.fecha);if(!dias.length)throw new Error('fecha inválida');
    const desde=dias[0],hasta=dias[6];
    const defs=(o.lineas&&o.lineas.length?o.lineas.map(l=>[l.codigo,l.nombre||l.codigo]):LINEAS_DEF);
    const regs=(o.records||[]).filter(r=>r&&!r.eliminado&&!r.eliminadoEn&&r.fecha>=desde&&r.fecha<=hasta&&r.linea);
    const grupos=new Map();
    regs.forEach(r=>{if(soloTurno&&bloqueDe(r)!==soloTurno)return;const k=r.linea+'|'+r.fecha+'|'+bloqueDe(r);if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(r);});
    const L=new Map(),avisos=[],abiertos={};
    const lin=cod=>{if(!L.has(cod)){const d=defs.find(x=>x[0]===cod)||[cod,cod];
      L.set(cod,{codigo:cod,nombre:d[1],color:COLOR[cod]||COLORES_EXTRA[L.size%COLORES_EXTRA.length],ef:0,pr:0,pal:0,nom:0,par:0,dias:dias.map(()=>0),pres:new Map(),
        turnos:Object.fromEntries(TURNOS.map(t=>[t,{ef:0,pr:0,pal:0,nom:0,par:0,dias:dias.map(()=>0),pres:new Map()}]))});}return L.get(cod);};
    const turnoTxt=(f,b)=>ddmm(f)+' '+(b==='NOCHE'?'noche':'día');
    [...grupos.keys()].sort().forEach(k=>{
      const lista=grupos.get(k),[cod,f,b]=k.split('|'),vig=RD().vigentes(lista),ids=new Set(vig.map(r=>r.id));
      const contados=[];vig.forEach(r=>(Array.isArray(r.cuadros)?r.cuadros:[]).filter(cuenta).forEach(c=>contados.push({c,r})));
      if(!contados.length)return;
      const x=lin(cod),di=dias.indexOf(f);
      contados.forEach(({c})=>{
        const p=c.produccion||{},ef=num(p.efectiva),pr=num(p.programada),pal=num(p.paletas),nom=num(c.ratioNominal)*num(c.horasTurno),par=minNoProg(c);
        const kp=String(c.presentacion||'').trim();
        if(!x.pres.has(kp))x.pres.set(kp,{presentacion:kp,etiqueta:presTxt(kp),ef:0,pr:0,pal:0,nom:0,par:0,marcas:new Map()});
        const q=x.pres.get(kp),km=claveMarca(c.marca);
        if(!q.marcas.has(km))q.marcas.set(km,{marca:marcaTxt(km),ef:0,pal:0});
        const mm=q.marcas.get(km);
        const xt=x.turnos[b];if(!xt.pres.has(kp))xt.pres.set(kp,{presentacion:kp,etiqueta:presTxt(kp),ef:0,pr:0,pal:0,nom:0,par:0});
        [x,q,xt,xt.pres.get(kp)].forEach(t=>{t.ef+=ef;t.pr+=pr;t.pal+=pal;t.nom+=nom;t.par+=par;});mm.ef+=ef;mm.pal+=pal;
        if(di>=0){x.dias[di]+=ef;xt.dias[di]+=ef;}
      });
      // turno sin «Finalizar reporte»
      if(!vig.every(r=>esFinal(r)||r.__marcasFinalizadas)){(abiertos[cod]=abiertos[cod]||[]).push(turnoTxt(f,b));}
      // la misma producción a la misma hora en dos reportes, con otra presentación o marca
      for(let i=0;i<contados.length;i++)for(let j=i+1;j<contados.length;j++){
        const a=contados[i],z=contados[j],ea=num(a.c.produccion&&a.c.produccion.efectiva);
        if(a.r.id===z.r.id||ea<=0||ea!==num(z.c.produccion&&z.c.produccion.efectiva)||!cruzan(a.c,z.c))continue;
        avisos.push({tipo:'doble',linea:cod,texto:`${cod} ${turnoTxt(f,b)}: ${fmt(ea)} und de ${a.c.horaInicio} a ${a.c.horaFin} están en dos reportes (${marcaTxt(claveMarca(a.c.marca))} ${presTxt(a.c.presentacion)} y ${marcaTxt(claveMarca(z.c.marca))} ${presTxt(z.c.presentacion)}); puede estar contado dos veces.`});
      }
      // otro reporte del turno (que no cuenta) dice mucho más de esa marca que el que cuenta
      const kc=c=>claveMarca(c.marca)+'|'+String(c.presentacion||'').trim().toUpperCase();
      const suma=new Map();contados.forEach(({c})=>suma.set(kc(c),(suma.get(kc(c))||0)+num(c.produccion&&c.produccion.efectiva)));
      const mayor=new Map();   // por marca y presentación: la mayor producción de los reportes que no cuentan
      lista.filter(r=>!ids.has(r.id)).forEach(r=>(Array.isArray(r.cuadros)?r.cuadros:[]).filter(cuenta).forEach(c=>{
        const k2=kc(c),e=num(c.produccion&&c.produccion.efectiva);if(!mayor.has(k2)||e>mayor.get(k2).e)mayor.set(k2,{e,c});}));
      mayor.forEach(({e,c},k2)=>{const s=suma.get(k2);if(s===undefined||s<=0||e<s*1.5)return;
        avisos.push({tipo:'mayor',linea:cod,texto:`${cod} ${turnoTxt(f,b)}: el reporte que cuenta dice ${marcaTxt(claveMarca(c.marca))} ${fmt(s)} und, pero otro reporte del mismo turno dice ${fmt(e)}; revisar cuál es el correcto.`});});
      // la misma marca en dos reportes finalizados (la app cuenta una)
      (vig.repetidos||[]).filter(x2=>esFinal(x2.descartado.rec)).forEach(x2=>avisos.push({tipo:'repetido',linea:cod,
        texto:`${cod} ${turnoTxt(f,b)}: ${marcaTxt(claveMarca(x2.marca))} ${presTxt(x2.presentacion)} está en dos reportes finalizados; se cuenta una vez.`}));
    });
    const orden=defs.map(d=>d[0]);
    const lineas=[...L.values()].sort((a,b)=>{const ia=orden.indexOf(a.codigo),ib=orden.indexOf(b.codigo);return (ia<0?99:ia)-(ib<0?99:ib);}).map(x=>{
      const pres=[...x.pres.values()].sort((a,b)=>b.ef-a.ef).map(q=>({presentacion:q.presentacion,etiqueta:q.etiqueta,ef:q.ef,pr:q.pr,pal:q.pal,nom:q.nom,par:q.par,
        cumplimiento:pct(q.ef,q.pr),eficiencia:pct(q.ef,q.nom),marcas:[...q.marcas.values()].sort((a,b)=>b.ef-a.ef)}));
      const max=Math.max(...x.dias),mejor=max>0?x.dias.indexOf(max):-1;
      const ind=t=>({ef:t.ef,pr:t.pr,pal:t.pal,nom:t.nom,par:t.par,cumplimiento:pct(t.ef,t.pr),eficiencia:pct(t.ef,t.nom)});
      // Día y Noche de la línea, y de cada presentación (en el orden de las presentaciones de la línea).
      const turnos=TURNOS.map(t=>{const xt=x.turnos[t],mxt=Math.max(...xt.dias),mj=mxt>0?xt.dias.indexOf(mxt):-1;
        return Object.assign({turno:t,dias:xt.dias,mejorDia:mj<0?null:dias[mj]},ind(xt));});
      pres.forEach(q=>{q.turnos=TURNOS.map(t=>Object.assign({turno:t},ind(x.turnos[t].pres.get(q.presentacion)||{ef:0,pr:0,pal:0,nom:0,par:0})));});
      return {codigo:x.codigo,nombre:x.nombre,color:x.color,ef:x.ef,pr:x.pr,pal:x.pal,nom:x.nom,par:x.par,cumplimiento:pct(x.ef,x.pr),eficiencia:pct(x.ef,x.nom),
        dias:x.dias,mejorDia:mejor<0?null:dias[mejor],pres,turnos};
    });
    const lunes=dias[1],sem=RD()&&RD().semanaISO?RD().semanaISO(lunes).semana:null;
    const conDomingo=lineas.some(l=>l.dias[0]>0);
    const ab=orden.filter(k=>abiertos[k]&&abiertos[k].length).concat(Object.keys(abiertos).filter(k=>!orden.includes(k)));
    return {desde,hasta,dias,diasVisibles:conDomingo?dias:dias.slice(1),conDomingo,numeroSemana:sem,vista,
      titulo:'PRODUCCIÓN SEMANAL · LÍNEAS'+VISTAS[vista].titulo,
      subtitulo:`${sem?'Semana '+sem+' · ':''}domingo ${ddmm(desde)} al sábado ${ddmm(hasta)}/${hasta.slice(0,4)}`,
      lineas,total:lineas.reduce((t,l)=>t+l.ef,0),abiertos,avisos,
      avisoAbiertos:ab.length?`Turnos sin «Finalizar reporte» (cuentan, pero pueden cambiar): ${ab.map(k=>k+' ×'+abiertos[k].length).join(', ')}.`:'',
      hayDatos:lineas.length>0};
  }
  const etiquetaDia=f=>{const d=fechaLocal(f);return d?DIAS[d.getDay()]+' '+String(d.getDate()).padStart(2,'0'):f;};
  const nivel=v=>v===null?'gris':v>=85?'verde':v>=60?'ambar':'rojo';

  /** Texto corto para WhatsApp. */
  function resumenTexto(m){
    const pc=v=>v===null?'—':Math.round(v)+' %';
    const filas=m.vista==='turnos'?m.lineas.map(l=>`*${l.codigo}*: ☀ Día ${fmt(l.turnos[0].ef)} und (cumpl. ${pc(l.turnos[0].cumplimiento)}) · ☾ Noche ${fmt(l.turnos[1].ef)} und (cumpl. ${pc(l.turnos[1].cumplimiento)})`)
      :m.lineas.map(l=>`*${l.codigo}*: ${fmt(l.ef)} und · cumpl. ${pc(l.cumplimiento)} · efic. ${pc(l.eficiencia)}`);
    return [`*${m.titulo}*`,m.subtitulo,'',...filas,
      '',m.avisos.length||m.avisoAbiertos?'⚠ Ver avisos al pie de la imagen.':'','GLACIAL · Control de Producción'].filter((x,i,a)=>x!==''||a[i-1]!=='').join('\n');
  }
  const nombreArchivo=(m,ext)=>`Reporte_semanal_lineas_${m.desde}_al_${m.hasta}${(VISTAS[m.vista]||VISTAS.semana).archivo}.${ext||'png'}`;

  /* =================== dibujo (navegador) =================== */
  const W=1080,E=2,PAD=20;
  const C={navy:'#0A2745',sub:'#8FC4EC',texto:'#0E2233',gris:'#587087',suave:'#F4F8FB',linea:'#DFE7EE',pista:'#EEF3F7',fondo:'#FFFFFF',
    verde:['#DFF5E7','#157A3B'],ambar:['#FFF3D6','#9A6700'],rojo:['#FDECEC','#C62828'],gris2:['#EEF3F7','#587087'],nota:'#FFF7E6',notaB:'#E0A400'};
  const FUENTE='Arial, Helvetica, sans-serif';
  function txt(x,t,px,py,o){o=o||{};x.font=`${o.peso||'400'} ${o.tam||14}px ${FUENTE}`;x.fillStyle=o.color||C.texto;x.textAlign=o.align||'left';x.textBaseline='alphabetic';
    let s=String(t);if(o.max){while(s.length>1&&x.measureText(s).width>o.max)s=s.slice(0,-2)+'…';}x.fillText(s,px,py);return x.measureText(s).width;}
  function envolver(x,t,max,o){x.font=`${o.peso||'400'} ${o.tam||14}px ${FUENTE}`;const out=[];let l='';
    String(t).split(' ').forEach(w=>{const p=l?l+' '+w:w;if(x.measureText(p).width>max&&l){out.push(l);l=w;}else l=p;});if(l)out.push(l);return out;}
  function caja(x,px,py,w,h,r,color){x.fillStyle=color;x.beginPath();x.moveTo(px+r,py);x.arcTo(px+w,py,px+w,py+h,r);x.arcTo(px+w,py+h,px,py+h,r);x.arcTo(px,py+h,px,py,r);x.arcTo(px,py,px+w,py,r);x.closePath();x.fill();}
  const textoPct=v=>v===null?'—':Math.round(v)+' %';
  const anchoPastilla=(x,v)=>{x.font=`700 13px ${FUENTE}`;return Math.max(50,x.measureText(textoPct(v)).width+18);};
  function pastilla(x,v,px,py){const [bg,fg]=C[nivel(v)==='gris'?'gris2':nivel(v)];const t=textoPct(v);
    const w=anchoPastilla(x,v);caja(x,px,py-15,w,21,10,bg);txt(x,t,px+w/2,py,{tam:13,peso:'700',color:fg,align:'center'});return w;}
  const alturaCuerpo=l=>Math.max(160,l.pres.reduce((t,p,i)=>t+(i?38:30)+p.marcas.length*40,0)+16);
  function alturaAvisos(x,m){const ls=avisosLineas(x,m);return ls.length?ls.length*19+28:0;}
  function avisosLineas(x,m){const t=m.avisos.map(a=>'• '+a.texto).concat(m.avisoAbiertos?['• '+m.avisoAbiertos]:[]);
    return t.length?[{t:'⚠ Por revisar con el supervisor:',b:true}].concat(t.flatMap(s=>envolver(x,s,W-2*PAD-36,{tam:13.5}).map(z=>({t:z})))):[];}

  /* ---------- vista «Día vs Noche» (09/12/2026): por línea, presentación y turno ---------- */
  const TC={'DÍA':{txt:'#B45309',bar:'#F59E0B',fondo:'#FEF3C7',et:'☀ Día'},NOCHE:{txt:'#4338CA',bar:'#4F46E5',fondo:'#E0E7FF',et:'☾ Noche'}};
  const RT=34,RS=30;   // alto de fila de turno y de fila de sección
  /** Secciones de la tabla de una línea: cada presentación con Día y Noche; con varias presentaciones, además el total de la línea. */
  function seccionesTurno(l){
    const una=l.pres.length===1;
    const sec=l.pres.map(p=>({titulo:p.etiqueta,sub:fmt(p.ef)+' und',filas:(una?l.turnos:p.turnos).map(t=>Object.assign({base:p.ef},t)),total:una?Object.assign({base:l.ef,mejorDia:l.mejorDia},l):null,linea:una}));
    if(!una)sec.push({titulo:'Total de la línea',sub:'',filas:l.turnos.map(t=>Object.assign({base:l.ef},t)),total:Object.assign({base:l.ef},l),linea:true});
    return sec;
  }
  const altoTablaTurno=l=>32+seccionesTurno(l).reduce((t,s)=>t+RS+s.filas.length*RT+(s.total?RT:0),0)+10;
  function dibujarTurnos(m){
    const cv=document.createElement('canvas'),med=cv.getContext('2d');
    const nL=m.lineas.length,dv=m.diasVisibles;
    const altTabla=48+34*(2*nL+1),altAv=alturaAvisos(med,m);
    const H=96+34+(nL?100:0)+m.lineas.reduce((t,l)=>t+56+altoTablaTurno(l)+14,0)+(nL?altTabla:80)+altAv+24;
    cv.width=W*E;cv.height=Math.ceil(H)*E;const x=cv.getContext('2d');x.scale(E,E);
    x.fillStyle=C.fondo;x.fillRect(0,0,W,H);
    const cortes=[];
    x.fillStyle=C.navy;x.fillRect(0,0,W,96);
    txt(x,m.titulo,PAD+8,46,{tam:30,peso:'800',color:'#FFFFFF',max:W-2*PAD});
    txt(x,m.subtitulo+' · reportes que cuentan en el Reporte diario',PAD+8,76,{tam:16,color:C.sub,max:W-2*PAD});
    let y=96;
    // leyenda
    let lx=PAD+8;['DÍA','NOCHE'].forEach(t=>{caja(x,lx,y+12,14,14,3,TC[t].bar);lx+=20+txt(x,t==='DÍA'?'Día':'Noche',lx+20,y+24,{tam:14,color:C.gris})+18;});
    txt(x,'Día + Noche = total de la semana',W-PAD-8,y+24,{tam:13,color:C.gris,align:'right'});
    y+=34;
    if(!nL){txt(x,'Sin producción registrada en esta semana.',PAD,y+50,{tam:18,color:C.gris});cv.cortes=[];cv.altoCss=H;return cv;}
    // resumen por línea: Día y Noche
    const gap=12,cw=(W-2*PAD-gap*(nL-1))/nL;
    m.lineas.forEach((l,i)=>{const px=PAD+i*(cw+gap);x.fillStyle=C.suave;x.fillRect(px,y,cw,88);x.fillStyle=l.color;x.fillRect(px,y,6,88);
      txt(x,l.codigo,px+18,y+20,{tam:13,peso:'800',color:C.texto});
      l.turnos.forEach((t,k)=>{const yy=y+48+k*28;txt(x,(k?'☾ ':'☀ ')+(t.ef>0?fmt(t.ef):'—'),px+18,yy,{tam:17,peso:'800',color:TC[t.turno].txt,max:cw*0.62});
        if(t.ef>0)txt(x,textoPct(t.cumplimiento),px+cw-12,yy,{tam:13,color:C.gris,align:'right'});});});
    y+=100;cortes.push(y);
    // columnas de la tabla
    const X0=PAD+18,XU=PAD+430,XP=PAD+530,XC=PAD+660,XE=PAD+780,XPa=PAD+900,XM=W-PAD-18,BW=150;
    const encab=yy=>{x.fillStyle=C.pista;x.fillRect(PAD+1,yy,W-2*PAD-2,32);
      [['Turno',X0,'left'],['Und',XU,'right'],['Paletas',XP,'right'],['Cumplim.',XC,'right'],['Eficiencia',XE,'right'],['Paradas no prog.',XPa,'right'],['Mejor día',XM,'right']]
        .forEach(([t,px,al])=>txt(x,t,px,yy+21,{tam:12.5,peso:'700',color:C.gris,align:al}));};
    const pastillaDer=(v,der,py)=>pastilla(x,v,der-anchoPastilla(x,v),py);
    const fila=(yy,t,et,color,o)=>{
      const py=yy+22;
      if(o.total){x.fillStyle='#F7F9FB';x.fillRect(PAD+1,yy,W-2*PAD-2,RT);}
      txt(x,et,X0,py,{tam:14.5,peso:'700',color});
      if(o.barra){caja(x,X0+90,py-10,BW,8,4,C.pista);if(t.ef>0)caja(x,X0+90,py-10,Math.max(8,BW*t.ef/Math.max(t.base,1)),8,4,TC[t.turno].bar);
        if(t.ef>0&&t.base>0)txt(x,Math.round(t.ef/t.base*100)+' %',X0+90+BW+8,py,{tam:12,color:C.gris});}
      const sinDatos=!(t.ef>0);
      txt(x,sinDatos?'—':fmt(t.ef),XU,py,{tam:14.5,peso:o.total?'800':'400',align:'right'});
      txt(x,sinDatos?'—':fmt1(t.pal),XP,py,{tam:14.5,peso:o.total?'800':'400',align:'right'});
      if(!sinDatos){pastillaDer(t.cumplimiento,XC,py);pastillaDer(t.eficiencia,XE,py);}
      txt(x,sinDatos?'—':fmt(t.par)+' min',XPa,py,{tam:14.5,peso:o.total?'800':'400',align:'right'});
      if(o.linea)txt(x,t.mejorDia?etiquetaDia(t.mejorDia):'—',XM,py,{tam:14.5,peso:o.total?'800':'400',align:'right'});
      x.fillStyle=C.linea;x.fillRect(PAD+1,yy+RT-1,W-2*PAD-2,1);
    };
    m.lineas.forEach(l=>{
      const hb=altoTablaTurno(l),top=y;
      caja(x,PAD,top,W-2*PAD,56+hb,12,C.linea);caja(x,PAD+1,top+1,W-2*PAD-2,54+hb,11,'#FFFFFF');
      x.save();x.beginPath();x.rect(PAD,top,W-2*PAD,56);x.clip();caja(x,PAD,top,W-2*PAD,70,12,l.color);x.restore();
      txt(x,l.codigo,PAD+18,top+37,{tam:24,peso:'800',color:'#FFFFFF'});
      txt(x,`${fmt(l.ef)} und · ${fmt1(l.pal)} paletas`,W-PAD-18,top+35,{tam:15,color:'#FFFFFF',align:'right'});
      let yy=top+56;encab(yy);yy+=32;
      seccionesTurno(l).forEach(sc=>{
        const w1=txt(x,sc.titulo,X0,yy+21,{tam:15,peso:'800',color:sc.linea&&!sc.sub?l.color:C.texto});
        if(sc.sub)txt(x,'· '+sc.sub,X0+w1+8,yy+21,{tam:13,peso:'700',color:C.gris});
        yy+=RS;
        sc.filas.forEach(t=>{fila(yy,t,TC[t.turno].et,TC[t.turno].txt,{barra:true,linea:sc.linea});yy+=RT;});
        if(sc.total){fila(yy,sc.total,'Total',C.texto,{total:true,linea:true});yy+=RT;}
      });
      y=top+56+hb+14;cortes.push(y);
    });
    // producción por día y turno
    txt(x,'Producción por día y turno (und)',PAD,y+22,{tam:17,peso:'800'});y+=34;
    const c0=80,c1=90,cT=110,cd=(W-2*PAD-c0-c1-cT)/dv.length;
    x.fillStyle=C.pista;x.fillRect(PAD,y,W-2*PAD,32);
    txt(x,'Línea',PAD+12,y+21,{tam:12.5,peso:'700',color:C.gris});txt(x,'Turno',PAD+c0+4,y+21,{tam:12.5,peso:'700',color:C.gris});
    dv.forEach((d,i)=>txt(x,etiquetaDia(d),PAD+c0+c1+cd*(i+1)-10,y+21,{tam:12.5,peso:'700',color:C.gris,align:'right'}));
    txt(x,'Total',W-PAD-10,y+21,{tam:12.5,peso:'700',color:C.gris,align:'right'});y+=32;
    m.lineas.forEach(l=>{
      const mx=Math.max(...l.turnos.flatMap(t=>dv.map(d=>t.dias[m.dias.indexOf(d)])),1);
      l.turnos.forEach((t,k)=>{const vals=dv.map(d=>t.dias[m.dias.indexOf(d)]);
        if(!k)txt(x,l.codigo,PAD+12,y+22,{tam:14.5,peso:'800',color:l.color});
        txt(x,TC[t.turno].et,PAD+c0+4,y+22,{tam:13,peso:'700',color:TC[t.turno].txt});
        vals.forEach((v,i)=>{const px=PAD+c0+c1+cd*i;if(v>0){x.globalAlpha=0.12+0.55*v/mx;x.fillStyle=TC[t.turno].bar;x.fillRect(px,y,cd,34);x.globalAlpha=1;}
          txt(x,v>0?fmt(v):'—',px+cd-10,y+22,{tam:14,peso:v/mx>0.6?'700':'400',align:'right'});});
        txt(x,t.ef>0?fmt(t.ef):'—',W-PAD-10,y+22,{tam:14.5,peso:'800',align:'right'});
        x.fillStyle=k?C.linea:C.pista;x.fillRect(PAD,y+33,W-2*PAD,1);y+=34;});
    });
    y+=14;cortes.push(y);
    const ls=avisosLineas(x,m);
    if(ls.length){x.fillStyle=C.nota;x.fillRect(PAD,y,W-2*PAD,altAv-8);x.fillStyle=C.notaB;x.fillRect(PAD,y,5,altAv-8);
      let yy=y+22;ls.forEach(z=>{txt(x,z.t,PAD+20,yy,{tam:13.5,peso:z.b?'800':'400'});yy+=19;});}
    cv.cortes=cortes;cv.altoCss=H;
    return cv;
  }

  function dibujar(m){
    if(m&&m.vista==='turnos')return dibujarTurnos(m);
    const cv=document.createElement('canvas'),med=cv.getContext('2d');
    const nL=m.lineas.length,dv=m.diasVisibles;
    const altTabla=48+34*(nL+1),altAv=alturaAvisos(med,m);
    const H=96+(nL?96:0)+m.lineas.reduce((t,l)=>t+56+alturaCuerpo(l)+14,0)+(nL?altTabla:80)+altAv+24;
    cv.width=W*E;cv.height=Math.ceil(H)*E;const x=cv.getContext('2d');x.scale(E,E);
    x.fillStyle=C.fondo;x.fillRect(0,0,W,H);
    const cortes=[];
    // encabezado
    x.fillStyle=C.navy;x.fillRect(0,0,W,96);
    txt(x,m.titulo,PAD+8,46,{tam:30,peso:'800',color:'#FFFFFF'});
    txt(x,m.subtitulo+' · reportes que cuentan en el Reporte diario',PAD+8,76,{tam:16,color:C.sub,max:W-2*PAD});
    let y=96;
    if(!nL){txt(x,'Sin producción registrada en esta semana.',PAD,y+50,{tam:18,color:C.gris});cv.cortes=[];return cv;}
    // resumen por línea
    y+=14;const gap=12,cw=(W-2*PAD-gap*(nL-1))/nL;
    m.lineas.forEach((l,i)=>{const px=PAD+i*(cw+gap);x.fillStyle=C.suave;x.fillRect(px,y,cw,70);x.fillStyle=l.color;x.fillRect(px,y,6,70);
      txt(x,l.codigo,px+18,y+20,{tam:12,peso:'700',color:C.gris});txt(x,fmt(l.ef),px+18,y+46,{tam:24,peso:'800',max:cw-24});
      txt(x,'und · efic. '+(l.eficiencia===null?'—':Math.round(l.eficiencia)+' %'),px+18,y+63,{tam:12.5,color:C.gris,max:cw-24});});
    y+=82;cortes.push(y);
    // tarjetas por línea
    m.lineas.forEach(l=>{
      const hb=alturaCuerpo(l),top=y;
      caja(x,PAD,top,W-2*PAD,56+hb,12,C.linea);caja(x,PAD+1,top+1,W-2*PAD-2,54+hb,11,'#FFFFFF');
      x.save();x.beginPath();x.rect(PAD,top,W-2*PAD,56);x.clip();caja(x,PAD,top,W-2*PAD,70,12,l.color);x.restore();
      txt(x,l.codigo,PAD+18,top+37,{tam:24,peso:'800',color:'#FFFFFF'});
      txt(x,`${fmt(l.ef)} und · ${fmt1(l.pal)} paletas`,W-PAD-18,top+35,{tam:15,color:'#FFFFFF',align:'right'});
      const izq=PAD+18,anchoI=Math.round((W-2*PAD)*0.55);let yy=top+56+14;
      l.pres.forEach((p,ip)=>{
        yy+=ip?26:18;const w1=txt(x,p.etiqueta,izq,yy,{tam:16,peso:'700'});txt(x,'· '+fmt(p.ef)+' und',izq+w1+6,yy,{tam:13,peso:'700',color:C.gris});
        if(l.pres.length>1){   // con varias presentaciones, cada una con su cumplimiento y eficiencia (a la derecha)
          let px=izq+anchoI;
          [[p.eficiencia,'efic.'],[p.cumplimiento,'cumpl.']].forEach(([v,et])=>{px-=anchoPastilla(x,v);pastilla(x,v,px,yy);px-=6;px-=txt(x,et,px,yy,{tam:12.5,color:C.gris,align:'right'})+12;});}
        yy+=12;
        const mx=Math.max(...l.pres.flatMap(q=>q.marcas.map(z=>z.ef)),1);
        p.marcas.forEach(z=>{yy+=18;txt(x,z.marca,izq,yy,{tam:14.5,max:anchoI*0.45});txt(x,`${fmt(z.ef)} und · ${fmt1(z.pal)} pal.`,izq+anchoI,yy,{tam:14.5,peso:'700',align:'right'});
          yy+=8;caja(x,izq,yy,anchoI,12,6,C.pista);caja(x,izq,yy,Math.max(12,anchoI*z.ef/mx),12,6,l.color);yy+=14;});
      });
      // indicadores de la línea
      const dx=izq+anchoI+40,col=(W-PAD-18-dx)/2,cy=top+56+Math.max(28,(hb-150)/2+22);
      const celda=(px,py,et,f)=>{txt(x,et,px,py,{tam:14,color:C.gris});f(px,py+24);};
      celda(dx,cy,'Cumplimiento',(px,py)=>{pastilla(x,l.cumplimiento,px,py);txt(x,'de '+fmt(l.pr)+' prog.',px,py+20,{tam:12,color:C.gris});});
      celda(dx+col,cy,'Eficiencia',(px,py)=>{pastilla(x,l.eficiencia,px,py);txt(x,'vs nominal',px,py+20,{tam:12,color:C.gris});});
      celda(dx,cy+74,'Paradas no prog.',(px,py)=>txt(x,fmt(l.par)+' min',px,py,{tam:20,peso:'800'}));
      celda(dx+col,cy+74,'Mejor día',(px,py)=>txt(x,l.mejorDia?etiquetaDia(l.mejorDia):'—',px,py,{tam:20,peso:'800'}));
      y=top+56+hb+14;cortes.push(y);
    });
    // producción por día
    txt(x,'Producción por día (und)',PAD,y+22,{tam:17,peso:'800'});y+=34;
    const c0=110,cT=110,cd=(W-2*PAD-c0-cT)/dv.length;
    x.fillStyle=C.pista;x.fillRect(PAD,y,W-2*PAD,32);
    txt(x,'Línea',PAD+12,y+21,{tam:12.5,peso:'700',color:C.gris});
    dv.forEach((d,i)=>txt(x,etiquetaDia(d),PAD+c0+cd*(i+1)-10,y+21,{tam:12.5,peso:'700',color:C.gris,align:'right'}));
    txt(x,'Total',W-PAD-10,y+21,{tam:12.5,peso:'700',color:C.gris,align:'right'});y+=32;
    m.lineas.forEach(l=>{const vals=dv.map(d=>l.dias[m.dias.indexOf(d)]),mx=Math.max(...vals,1);
      txt(x,l.codigo,PAD+12,y+22,{tam:14.5,peso:'800',color:l.color});
      vals.forEach((v,i)=>{const px=PAD+c0+cd*i;if(v>0){x.globalAlpha=0.12+0.5*v/mx;x.fillStyle=l.color;x.fillRect(px,y,cd,34);x.globalAlpha=1;}
        txt(x,v>0?fmt(v):'—',px+cd-10,y+22,{tam:14,peso:v/mx>0.6?'700':'400',color:v/mx>0.6?'#FFFFFF':C.texto,align:'right'});});
      txt(x,fmt(l.ef),W-PAD-10,y+22,{tam:14.5,peso:'800',align:'right'});
      x.fillStyle=C.linea;x.fillRect(PAD,y+33,W-2*PAD,1);y+=34;});
    y+=14;cortes.push(y);
    // avisos
    const ls=avisosLineas(x,m);
    if(ls.length){x.fillStyle=C.nota;x.fillRect(PAD,y,W-2*PAD,altAv-8);x.fillStyle=C.notaB;x.fillRect(PAD,y,5,altAv-8);
      let yy=y+22;ls.forEach(z=>{txt(x,z.t,PAD+20,yy,{tam:13.5,peso:z.b?'800':'400'});yy+=19;});}
    cv.cortes=cortes;cv.altoCss=H;
    return cv;
  }
  const aBlob=cv=>new Promise((res,rej)=>cv.toBlob(b=>b?res(b):rej(new Error('no se pudo crear la imagen')),'image/png'));
  /** Partes de ~1,600 px de alto, cortadas entre tarjetas (para WhatsApp en el celular). */
  function partes(m){
    const cv=dibujar(m),H=cv.altoCss||cv.height/E,cs=(cv.cortes||[]).filter(c=>c<H-40),MAX=1600;
    if(H<=MAX+200)return [cv];
    const tramos=[];let ini=0,ult=0;
    cs.concat([H]).forEach(c=>{if(c-ini>MAX&&ult>ini){tramos.push([ini,ult]);ini=ult;}ult=c;});
    tramos.push([ini,H]);
    return tramos.map(([a,b],i)=>{const c=document.createElement('canvas'),BAND=i?40:0;c.width=W*E;c.height=Math.ceil(b-a+BAND)*E;const x=c.getContext('2d');x.scale(E,E);
      x.fillStyle='#FFFFFF';x.fillRect(0,0,W,b-a+BAND);
      if(BAND){x.fillStyle=C.navy;x.fillRect(0,0,W,BAND);txt(x,`${m.titulo} · ${m.subtitulo}`,PAD,26,{tam:14,peso:'700',color:'#FFFFFF',max:W*0.7});txt(x,`Imagen ${i+1} de ${tramos.length}`,W-PAD,26,{tam:13,color:C.sub,align:'right'});}
      x.drawImage(cv,0,a*E,cv.width,(b-a)*E,0,BAND,W,b-a);return c;});
  }
  async function blobImagen(m){return aBlob(dibujar(m));}
  /* Enviar por WhatsApp: en el celular, menú de compartir con la imagen (en partes si es larga); en el computador se descarga
     y se abre WhatsApp con el resumen para adjuntarla. Igual que el Reporte diario. */
  async function compartir(m){
    const texto=resumenTexto(m),nombre=nombreArchivo(m,'png');
    const movil=/Android|iPhone|iPad|iPod/i.test(String(navigator.userAgent||''));
    if(movil&&typeof File==='function'&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
      const ps=partes(m),bl=await Promise.all(ps.map(aBlob));
      const arch=bl.map((b,i)=>new File([b],ps.length>1?nombre.replace(/\.png$/,`_${i+1}de${ps.length}.png`):nombre,{type:'image/png'}));
      if(navigator.canShare({files:arch})){try{await navigator.share({files:arch,text:texto,title:'Reporte semanal de líneas'});return 'compartido';}catch(e){if(e&&e.name==='AbortError')return 'cancelado';}}
    }
    const blob=await blobImagen(m);
    raiz.descargarArchivo(blob,nombre);
    const w=raiz.open('https://wa.me/?text='+encodeURIComponent(texto),'_blank','noopener');
    return w===null?`Se descargó ${nombre}. Abre WhatsApp y adjúntala en el chat.`:`Se descargó ${nombre} y se abrió WhatsApp con el resumen: adjunta la imagen en el chat.`;
  }

  const API={VISTAS,semanaDomingo,moverSemana,modelo,resumenTexto,nombreArchivo,etiquetaDia,presTxt,dibujar,partes,blobImagen,compartir};
  raiz.glacialReporteSemanal=API;
  if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
