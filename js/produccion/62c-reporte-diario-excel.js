/* =============================================================
   GLACIAL · REPORTE DIARIO DE PRODUCCIÓN EN EXCEL (23/11/2026)
   -------------------------------------------------------------
   El mismo modelo del Reporte diario (62b-reporte-diario.js › modelo) armado como libro de Excel:
     1. «Reporte diario»: encabezado, 6 cifras, datos del turno, PRODUCCIÓN con una columna por formato y FÓRMULAS vivas
        (horas de producción, horas efectivas, ratio real, ratio sin paradas, diferencia, no cumplida, totales), indicadores
        con semáforo y barras, tiempos, mermas, insumos, paradas, personal, tablas de la semana con % del requerido,
        observaciones y firmas. Listo para imprimir en A4 (una página de ancho).
     2. «Gráficos»: la imagen del Reporte diario (la misma que se envía por WhatsApp).
     3. «Datos»: una fila por formato con todos los campos, en tabla con filtros (para tablas dinámicas).
   01/12/2026 · con 2+ marcas: INDICADORES Y TIEMPOS / MERMAS / INSUMOS / PARADAS POR MARCA (≤ 3 lado a lado, 4+ apilado) con TOTAL en
   fórmulas SUM, y hoja «Datos por marca» (una fila por marca · tipo · concepto). Con una marca, como antes.
   construir(ExcelJS, m, {imagenPng}) → workbook; blob(m) (navegador) → Blob .xlsx.
   No calcula nada nuevo: los valores son los del modelo; las fórmulas repiten las mismas reglas para que el Excel se pueda corregir.
   ============================================================= */
(function instalarReporteDiarioExcel(raiz){
  'use strict';
  const C={navy:'0B2E4A',azul:'0877A6',celeste:'E6F2FA',celeste2:'D6ECFA',borde:'CFDDE7',texto:'1D2B36',gris:'5E6D78',blanco:'FFFFFF',
    verde:'2E8B57',verdeClaro:'E2F3DF',ambar:'D08A12',ambarClaro:'FFF4D6',rojo:'C0392B',rojoClaro:'FDECEA',rosa:'EAC3EC',lima:'C9F2A6',turquesa:'9FF0F2',fila:'F7FAFC'};
  const NIVEL={verde:[C.verdeClaro,C.verde,'✔ En meta'],ambar:[C.ambarClaro,C.ambar,'● Cerca'],rojo:[C.rojoClaro,C.rojo,'✖ Bajo meta'],gris:['EEF2F5',C.gris,'— Sin dato']};
  const COLS=['B','C','D','E','F','G','H','I','J','K','L','M'];
  // 08/12/2026: tiempos en h:mm. En Excel van como fracción de día (horas ÷ 24) con formato [h]:mm; hm() es el mismo texto.
  const HM='[h]:mm',HM_NEG='[h]:mm;[Red]-[h]:mm';
  const hm=h=>{const n=Number(h);if(!Number.isFinite(n))return '—';const mt=Math.round(Math.abs(n)*60);return (n<0&&mt?'-':'')+Math.floor(mt/60)+':'+String(mt%60).padStart(2,'0');};
  const fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:'FF'+c}});
  const borde={top:{style:'thin',color:{argb:'FF'+C.borde}},left:{style:'thin',color:{argb:'FF'+C.borde}},bottom:{style:'thin',color:{argb:'FF'+C.borde}},right:{style:'thin',color:{argb:'FF'+C.borde}}};
  const aTiempo=h=>{const m=/^(\d{1,2}):(\d{2})$/.exec(String(h||''));return m?(Number(m[1])*60+Number(m[2]))/1440:null;};
  const isoAFecha=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));return m?new Date(Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3]))):null;};

  function construir(ExcelJS,m,opc){
    opc=opc||{};
    const wb=new ExcelJS.Workbook();
    wb.creator='GLACIAL · Control de Producción';wb.created=new Date();
    wb.calcProperties=Object.assign({},wb.calcProperties,{fullCalcOnLoad:true});   // Excel recalcula las fórmulas al abrir
    const U=m.unidad,UR=m.unidadRatio,t=m.total;
    const ws=wb.addWorksheet('Reporte diario',{properties:{tabColor:{argb:'FF'+C.azul},defaultRowHeight:18},
      views:[{showGridLines:false,state:'frozen',ySplit:4}],
      pageSetup:{paperSize:9,orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:0,margins:{left:0.3,right:0.3,top:0.4,bottom:0.4,header:0.2,footer:0.2}}});
    ws.headerFooter.oddFooter='&L&8GLACIAL · Reporte diario '+m.nombre+' · '+m.fechaTexto+' · turno '+m.bloque+'&R&8Página &P de &N';
    ws.getColumn('A').width=2;COLS.forEach(c=>{ws.getColumn(c).width=11.5;});ws.getColumn('N').width=2;
    let r=1;
    const celda=(ref,v,o)=>{const x=ws.getCell(ref);if(v!==undefined)x.value=v;o=o||{};
      x.font={name:'Arial',size:o.tam||10,bold:!!o.neg,italic:!!o.it,color:{argb:'FF'+(o.color||C.texto)}};
      x.alignment={vertical:'middle',horizontal:o.al||'left',wrapText:!!o.wrap,indent:o.indent||0};
      if(o.fondo)x.fill=fill(o.fondo);if(o.borde!==false&&o.bordeado)x.border=borde;if(o.fmt)x.numFmt=o.fmt;return x;};
    const unir=(a,b,v,o)=>{ws.mergeCells(a+':'+b);const x=celda(a,v,o);if(o&&o.bordeado){/* borde a todo el rango */const [c1,r1]=[a.replace(/\d+/,''),Number(a.replace(/\D+/,''))],[c2,r2]=[b.replace(/\d+/,''),Number(b.replace(/\D+/,''))];
      for(let rr=r1;rr<=r2;rr++)for(let ci=COLS.indexOf(c1);ci<=COLS.indexOf(c2);ci++)ws.getCell(COLS[ci]+rr).border=borde;}return x;};
    const seccion=(texto,color)=>{r++;unir('B'+r,'M'+r,texto,{neg:true,tam:11,color:color?C.navy:C.blanco,fondo:color||C.azul,indent:1});ws.getRow(r).height=22;r++;};

    /* ---------- secciones por marca ---------- */
    const letra=n=>{let t='';while(n>0){const k=(n-1)%26;t=String.fromCharCode(65+k)+t;n=Math.floor((n-1)/26);}return t;};
    const rc=(f,c)=>letra(c)+f;
    const celdaRC=(f,c,v,o)=>celda(rc(f,c),v,Object.assign({bordeado:true},o||{}));
    const unirRC=(f,c1,c2,v,o)=>{if(c2>c1)ws.mergeCells(rc(f,c1)+':'+rc(f,c2));const x=celda(rc(f,c1),v,o);if(o&&o.bordeado!==false)for(let c=c1;c<=c2;c++)ws.getCell(rc(f,c)).border=borde;return x;};
    const NIV_FMT={verde:'0.0%" ✔"',rojo:'0.0%" ✖"',ambar:'0.0%" ●"',gris:'0.0%'};
    function porMarca(){
      // columnas extra (N) para 3 marcas + total en mermas
      ws.getColumn('N').width=11.5;ws.getColumn('O').width=2;
      const nombre=x=>(x.marca+' '+(x.presentacion||'')).trim();
      const ents=m.marcas.map(x=>({key:x.clave,tipo:'marca',nombre:nombre(x),titulo:nombre(x)+' · '+Number(x.efectiva||0).toLocaleString('en-US')+' '+U,tinte:x.tinte||C.celeste,color:x.color||C.azul,d:x}));
      if(m.sinMarca)ents.push({key:'sin',tipo:'sin',nombre:'SIN MARCA',titulo:'SIN MARCA',tinte:'EEF2F5',color:C.gris,d:Object.assign({efectiva:0},m.sinMarca)});
      const TOT={key:'tot',tipo:'total',nombre:'TOTAL TURNO',titulo:'TOTAL TURNO · '+Number(t.efectiva||0).toLocaleString('en-US')+' '+U,tinte:C.navy,color:C.blanco,d:null};
      const marcasE=ents.filter(e=>e.tipo==='marca');
      const refs={};const R=(e,k,v)=>{(refs[e.key]=refs[e.key]||{})[k]=v;};
      const sumRefs=(lista,k)=>{const x=lista.map(e=>refs[e.key]&&refs[e.key][k]).filter(Boolean);return x.length?'SUM('+x.join(',')+')':'0';};
      const cab=(f,c1,c2,e,txt)=>unirRC(f,c1,c2,txt||e.nombre,{neg:true,tam:9,al:'center',fondo:e.tipo==='total'?C.navy:e.tinte,color:e.tipo==='total'?C.blanco:(e.tipo==='sin'?C.gris:C.navy),bordeado:true});
      const valor=(f,c1,c2,e,v,o)=>unirRC(f,c1,c2,v,Object.assign({al:'center',bordeado:true,fondo:e.tipo==='total'?'F1F4F7':C.blanco,neg:e.tipo==='total'},o||{}));
      /* Indicadores y tiempos: etiqueta B–D, meta E, cada grupo 2 columnas desde F */
      function indTiempos(grupo,conTotal){
        const lista=grupo.concat(conTotal?[TOT]:[]);
        const col=k=>[6+k*2,7+k*2];
        unirRC(r,2,4,'Indicador',{neg:true,tam:9,fondo:C.celeste,bordeado:true});celdaRC(r,5,'Meta',{neg:true,tam:9,fondo:C.celeste,al:'center'});
        lista.forEach((e,k)=>cab(r,col(k)[0],col(k)[1],e));r++;
        const nombresInd={disponibilidad:'Disponibilidad',rendimiento:'Rendimiento',calidad:'Calidad',oee:'OEE',cumplimiento:'Cumplimiento',eficiencia:'Eficiencia'};
        (m.indicadores||[]).forEach(kt=>{
          unirRC(r,2,4,nombresInd[kt.clave]||kt.etiqueta,{bordeado:true,fondo:C.blanco});celdaRC(r,5,kt.meta?kt.meta/100:'—',{al:'center',fmt:'0%',color:C.gris,fondo:C.blanco});
          lista.forEach((e,k)=>{const x=e.tipo==='total'?kt:((e.d.indicadores||[]).find(z=>z.clave===kt.clave)||{valor:null,nivel:'gris'});const n=NIVEL[x.nivel]||NIVEL.gris;
            valor(r,col(k)[0],col(k)[1],e,x.valor===null||x.valor===undefined?'—':x.valor/100,{fmt:e.tipo==='total'?NIV_FMT[x.nivel]||'0.0%':'0.0%',color:n[1],neg:true,fondo:e.tipo==='total'?n[0]:C.blanco});});
          r++;});
        r++;
        unirRC(r,2,5,'Tiempo (h:mm)',{neg:true,tam:9,fondo:C.celeste,bordeado:true});lista.forEach((e,k)=>cab(r,col(k)[0],col(k)[1],e));r++;
        const filas=[['h','Horas de producción',e=>e.d.horas/24,C.texto,HM],['pp','Paradas programadas',e=>e.d.pProg/24,C.ambar,HM],['pnp','Paradas no programadas',e=>e.d.pNoProg/24,C.rojo,HM],
          ['hef','Horas efectivas',null,C.verde,HM_NEG],['pct','% tiempo productivo',null,C.navy,'0.0%'],['ef',`Producción efectiva (${U})`,e=>e.d.efectiva,C.texto,'#,##0']];
        filas.forEach(([k2,et,fn,colr,fm])=>{
          unirRC(r,2,5,et,k2==='ef'?{bordeado:true,fondo:C.verdeClaro,neg:true}:{bordeado:true,fondo:C.blanco});
          lista.forEach((e,k)=>{const a=rc(r,col(k)[0]);let v;
            const me=refs[e.key]||{};
            if(k2==='hef')v={formula:`${me.h}-${me.pp}-${me.pnp}`,result:(e.tipo==='total'?m.turno.horasEfectivas:e.d.horasEfectivas)/24};
            else if(k2==='pct'){const hh=e.tipo==='total'?m.turno.horasProduccion:e.d.horas,he=e.tipo==='total'?m.turno.horasEfectivas:e.d.horasEfectivas;v={formula:`IFERROR(${me.hef}/${me.h},0)`,result:hh>0?he/hh:0};}
            else if(e.tipo==='total')v={formula:sumRefs(marcasE,k2),result:k2==='ef'?t.efectiva:(k2==='h'?m.turno.horasProduccion:k2==='pp'?m.turno.pProg:m.turno.pNoProg)/24};
            else v=fn(e);
            valor(r,col(k)[0],col(k)[1],e,v,k2==='ef'?{fmt:fm,color:C.verde,neg:true,fondo:C.verdeClaro}:{fmt:fm,color:colr});R(e,k2,a);});   // producción efectiva resaltada (pedido 03/12)
          r++;});
        return r;
      }
      /* Mermas: componente B, cada grupo 3 columnas (kg · und · %) desde C */
      function mermas(grupo,conTotal){
        const lista=grupo.concat(conTotal?[TOT]:[]);
        const col=k=>3+k*3;
        unirRC(r,2,2,'Componente',{neg:true,tam:9,fondo:C.celeste,bordeado:true});
        lista.forEach((e,k)=>cab(r,col(k),col(k)+2,e,e.tipo==='sin'?'SIN MARCA':e.titulo));r++;
        celdaRC(r,2,'',{fondo:C.celeste});
        lista.forEach((e,k)=>['kg','und','%'].forEach((h,j)=>celdaRC(r,col(k)+j,h,{neg:true,tam:8,al:'center',fondo:e.tipo==='total'?C.navy:e.tinte,color:e.tipo==='total'?C.blanco:C.navy})));r++;
        const items=(m.mermasDetalle||[]).map(x=>x.item);
        const f0=r;
        items.forEach((it,idx)=>{
          const poli=/polietileno/i.test(it);
          celdaRC(r,2,it,{fondo:C.blanco,wrap:true,tam:9});
          lista.forEach((e,k)=>{const c=col(k);
            if(e.tipo==='total'){
              const ks=ents.map(x=>refs[x.key]&&refs[x.key]['mk'+idx]).filter(Boolean),us=ents.map(x=>refs[x.key]&&refs[x.key]['mu'+idx]).filter(Boolean);
              const tm=(m.mermasDetalle||[])[idx]||{};
              valor(r,c,c,e,{formula:'SUM('+ks.join(',')+')',result:num(tm.peso)},{fmt:'0.00'});
              valor(r,c+1,c+1,e,{formula:'SUM('+us.join(',')+')',result:num(tm.unidades)},{fmt:poli?'0.00 "rollos"':'#,##0'});
              valor(r,c+2,c+2,e,poli?'—':{formula:`IFERROR(${rc(r,c+1)}/${refs.tot&&refs.tot.ef||t.efectiva},0)`,result:num(tm.pct)/100},{fmt:'0.00%'});
            }else{
              const f=(e.d.mermas||[]).find(x=>x.item===it)||{peso:0,unidades:0};
              valor(r,c,c,e,num(f.peso),{fmt:'0.00'});valor(r,c+1,c+1,e,num(f.unidades),{fmt:poli?'0.00 "rollos"':'#,##0'});
              valor(r,c+2,c+2,e,poli||e.tipo==='sin'?'—':{formula:`IFERROR(${rc(r,c+1)}/${refs[e.key]&&refs[e.key].ef||num(e.d.efectiva)},0)`,result:num(f.pct)/100},{fmt:'0.00%'});
              R(e,'mk'+idx,rc(r,c));R(e,'mu'+idx,rc(r,c+1));
            }});
          r++;});
        lista.forEach((e,k)=>{if(items.length)ws.addConditionalFormatting({ref:`${rc(f0,col(k)+2)}:${rc(r-1,col(k)+2)}`,rules:[{type:'dataBar',cfvo:[{type:'num',value:0},{type:'max'}],color:{argb:'FF2BA8D8'},gradient:false}]});});
        return r;
      }
      /* Insumos: insumo B–D, cada grupo 2 columnas desde E */
      function insumos(grupo,conTotal){
        const lista=grupo.concat(conTotal?[TOT]:[]);const col=k=>[5+k*2,6+k*2];
        unirRC(r,2,4,'Insumo',{neg:true,tam:9,fondo:C.celeste,bordeado:true});lista.forEach((e,k)=>cab(r,col(k)[0],col(k)[1],e));r++;
        (m.insumos||[]).forEach(([et,v],idx)=>{
          unirRC(r,2,4,et,{bordeado:true,fondo:C.blanco});
          lista.forEach((e,k)=>{const a=rc(r,col(k)[0]);
            if(e.tipo==='total')valor(r,col(k)[0],col(k)[1],e,{formula:'SUM('+ents.map(x=>refs[x.key]&&refs[x.key]['i'+idx]).filter(Boolean).join(',')+')',result:num(v)},{fmt:'#,##0.00'});
            else{valor(r,col(k)[0],col(k)[1],e,num(e.d.insumos&&e.d.insumos[idx]&&e.d.insumos[idx][1]),{fmt:'#,##0.00'});R(e,'i'+idx,a);}});
          r++;});
        return r;
      }
      if(m.disposicion!=='apilado'){
        seccion('INDICADORES Y TIEMPOS POR MARCA');indTiempos(marcasE,true);
        seccion('MERMAS POR MARCA');mermas(ents,true);
        seccion('INSUMOS POR MARCA');insumos(ents,true);
      }else{
        ents.forEach(e=>{
          seccion((e.tipo==='sin'?'SIN MARCA':'MARCA · '+e.titulo));
          if(e.tipo==='marca'){indTiempos([e],false);r++;}
          mermas([e],false);r++;insumos([e],false);
        });
        seccion(TOT.titulo);
        // el TOTAL apilado reutiliza las referencias de cada marca
        indTiempos([],true);r++;mermas([],true);r++;insumos([],true);
      }
      /* Paradas por marca: una fila de subtítulo por marca con su horario y subtotal; TOTAL con P / NP */
      seccion('PARADAS POR MARCA');
      [['B','B','Hora'],['C','H','Descripción'],['I','I','Tipo'],['J','K','Causa'],['L','L','Min'],['M','M','h:mm']].forEach(([a,b,et])=>a===b?celda(a+r,et,{neg:true,fondo:C.celeste,bordeado:true,al:'center',tam:9}):unir(a+r,b+r,et,{neg:true,fondo:C.celeste,bordeado:true,tam:9}));r++;
      const p0=r,subt=[];
      ents.forEach(e=>{
        const lista=e.d.paradas||[];
        const hor=e.tipo==='marca'&&(e.d.inicio||e.d.fin)?' · '+(e.d.inicio||'—')+'–'+(e.d.fin||'—'):'';
        const fs=r;
        unir('B'+r,'K'+r,e.nombre+hor,{neg:true,fondo:e.tinte,color:e.tipo==='sin'?C.gris:C.navy,bordeado:true});
        const filaSub=r;r++;
        lista.forEach(p=>{celda('B'+r,p.hora||'—',{al:'center',bordeado:true,fondo:C.blanco,tam:9});unir('C'+r,'H'+r,p.descripcion,{bordeado:true,fondo:C.blanco,tam:9});
          celda('I'+r,p.tipo,{al:'center',neg:true,bordeado:true,fondo:C.blanco,color:p.tipo==='P'?C.ambar:C.rojo});unir('J'+r,'K'+r,p.causa||'—',{bordeado:true,fondo:C.blanco,tam:9});
          celda('L'+r,p.minutos,{al:'center',bordeado:true,fondo:C.blanco,fmt:'#,##0'});celda('M'+r,{formula:`L${r}/1440`,result:p.minutos/1440},{al:'center',bordeado:true,fondo:'F1F4F7',fmt:HM});r++;});
        if(!lista.length){unir('B'+r,'M'+r,'Sin paradas',{it:true,color:C.gris,bordeado:true,fondo:C.blanco,tam:9});r++;}
        const tot=lista.reduce((a,p)=>a+p.minutos,0);
        celda('L'+filaSub,{formula:lista.length?`SUM(L${filaSub+1}:L${r-1})`:'0',result:tot},{neg:true,al:'center',bordeado:true,fondo:e.tinte,fmt:'#,##0'});
        celda('M'+filaSub,{formula:`L${filaSub}/1440`,result:tot/1440},{neg:true,al:'center',bordeado:true,fondo:e.tinte,fmt:HM});
        subt.push('L'+filaSub);void fs;
      });
      const todas=ents.reduce((a,e)=>a.concat(e.d.paradas||[]),[]),pm=todas.filter(p=>p.tipo==='P').reduce((a,p)=>a+p.minutos,0),npm=todas.filter(p=>p.tipo==='NP').reduce((a,p)=>a+p.minutos,0);
      unir('B'+r,'H'+r,'TOTAL TURNO',{neg:true,color:C.blanco,fondo:C.navy});
      unir('I'+r,'K'+r,{formula:`"P "&SUMIF(I${p0}:I${r-1},"P",L${p0}:L${r-1})&" · NP "&SUMIF(I${p0}:I${r-1},"NP",L${p0}:L${r-1})`,result:`P ${pm} · NP ${npm}`},{neg:true,color:C.blanco,fondo:C.navy,al:'center'});
      celda('L'+r,{formula:'SUM('+subt.join(',')+')',result:pm+npm},{neg:true,color:C.blanco,fondo:C.navy,al:'center',fmt:'#,##0'});
      celda('M'+r,{formula:`L${r}/1440`,result:(pm+npm)/1440},{neg:true,color:C.blanco,fondo:C.navy,al:'center',fmt:HM});r++;
      if((m.avisosMarca||[]).length){m.avisosMarca.forEach(a=>{unir('B'+r,'M'+r,'⚠ '+a,{it:true,tam:9,color:C.ambar,wrap:true});r++;});}
      unir('B'+r,'M'+r,'Cada marca con su color en todas las secciones · el TOTAL es la suma de las marcas (fórmula) · hoja «Datos por marca» para tablas dinámicas.',{it:true,tam:8,color:C.gris});r++;
      return r;
    }
    const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};

    /* 1) encabezado */
    ws.getRow(1).height=6;r=2;
    unir('B2','E3','GLACIAL',{neg:true,tam:22,color:C.blanco,fondo:C.navy,indent:1});
    unir('F2','J2','REPORTE DIARIO DE PRODUCCIÓN',{neg:true,tam:14,color:C.blanco,fondo:C.navy});
    unir('F3','J3',m.titulo||m.nombre,{neg:true,tam:(m.titulo||'').length>26?14:20,color:C.blanco,fondo:C.navy});
    unir('K2','M2',m.fechaTexto+' · '+m.diaSemana,{neg:true,tam:11,color:C.blanco,fondo:C.navy,al:'right'});
    unir('K3','M3','TURNO '+m.bloque+' · '+m.estado,{neg:true,tam:11,color:'BFE3F5',fondo:C.navy,al:'right'});
    ws.getRow(2).height=26;ws.getRow(3).height=32;
    unir('B4','M4',`Semana ${m.numeroSemana||'—'} · Juliano ${m.juliano||'—'} · Registrado por ${m.turno.registradoPor} · Generado ${new Date().toLocaleString('es-PE')}`,{it:true,tam:9,color:C.gris,fondo:C.celeste,indent:1});
    r=5;

    /* 2) cifras (6 tarjetas de 2 columnas) */
    r++;
    const cifras=[['PRODUCCIÓN EFECTIVA',t.efectiva,U,C.rojo],['PRODUCCIÓN SEMANA',m.semana.totalSemana,U,C.navy],['RATIO REAL (CON PARADAS)',t.ratioReal,UR,C.navy],
      ['RATIO SIN PARADAS',t.ratioSin,UR,C.navy],['PÉRDIDA POR PARADAS',t.diferencia,UR+' menos (ratio)',C.rojo],['CUMPLIMIENTO',t.programada>0?t.efectiva/t.programada:null,'del programado',C.verde]];
    cifras.forEach(([et,v,u,col],i)=>{const a=COLS[i*2],b=COLS[i*2+1];
      unir(a+r,b+r,et,{neg:true,tam:8,color:C.gris,fondo:C.blanco,al:'center',bordeado:true});
      unir(a+(r+1),b+(r+1),v===null||v===undefined?'—':v,{neg:true,tam:16,color:col,fondo:C.blanco,al:'center',fmt:i===5?'0.0%':'#,##0',bordeado:true});
      unir(a+(r+2),b+(r+2),u,{tam:8,color:C.gris,fondo:C.blanco,al:'center',bordeado:true});});
    ws.getRow(r+1).height=28;r+=3;

    /* 3) datos del turno */
    seccion('DATOS DEL TURNO');
    const tl={neg:true,fondo:C.celeste,bordeado:true,tam:9},tv={al:'center',bordeado:true,fondo:C.blanco};
    [[['Fecha',isoAFecha(m.fecha),'dd/mm/yyyy'],['Ingreso del personal',aTiempo(m.turno.ingreso),'hh:mm'],['Salida del personal',aTiempo(m.turno.salida),'hh:mm']],
     [['Turno',m.bloque],['Número de personas',m.turno.personas===null?'—':m.turno.personas],['Horas de producción',m.turno.horasProduccion/24,HM]],
     [['Semana / juliano',(m.numeroSemana||'—')+' / '+(m.juliano||'—')],['Paradas prog. / no prog. (h:mm)',hm(m.turno.pProg)+' / '+hm(m.turno.pNoProg)],['Horas efectivas',m.turno.horasEfectivas/24,HM_NEG]],
     [['Stretch film: rollos de 2 kg',num(m.turno.rollos2kg),'0.##'],['Stretch film: rollos de 17 kg',num(m.turno.rollos17kg),'0.##'],['Paletas del turno',num(m.turno.paletas),'#,##0.##']]]
    .forEach(fila=>{fila.forEach(([et,v,f],k)=>{const c0=COLS[k*4];unir(c0+r,COLS[k*4+1]+r,et,tl);unir(COLS[k*4+2]+r,COLS[k*4+3]+r,v,Object.assign({fmt:f},tv,k===2&&et==='Horas efectivas'?{neg:true,color:C.rojo}:{}));});r++;});

    /* 4) producción: una columna (2 celdas) por formato, con fórmulas */
    seccion('PRODUCCIÓN POR FORMATO (las celdas grises se calculan con fórmula)');
    const cols=m.columnas.length?m.columnas.slice(0,4):[{}];
    const anchoF=Math.floor(8/cols.length)||2;
    const rango=i=>[COLS[4+i*anchoF],COLS[4+i*anchoF+anchoF-1]];
    const filaRef={};
    const filaProd=(clave,et,fn,o)=>{o=o||{};filaRef[clave]=r;
      unir('B'+r,'E'+r,et,{neg:true,tam:9,fondo:o.fondoEt||C.celeste,bordeado:true});
      cols.forEach((c,i)=>{const [a,b]=rango(i);const v=c&&Object.keys(c).length?fn(c,i):'—';
        unir(a+r,b+r,v,{al:'center',bordeado:true,neg:!!o.neg,color:o.color||C.texto,fondo:o.formula?'F1F4F7':(o.fondo||C.blanco),fmt:o.fmt});});
      r++;};
    const ref=(clave,i)=>rango(i)[0]+filaRef[clave];
    filaProd('marca','Marca',c=>c.marca,{neg:true,fondo:C.celeste2});
    filaProd('pres','Presentación',c=>c.presentacion);
    filaProd('nominal',`Ratio nominal (${UR})`,c=>c.ratioNominal,{fmt:'#,##0',color:C.verde,neg:true});
    filaProd('lote','Lote',c=>c.lote);
    filaProd('venc','Fecha de vencimiento',c=>c.vencimiento);
    filaProd('ini','Hora de inicio',c=>aTiempo(c.inicio),{fmt:'hh:mm'});
    filaProd('fin','Hora de fin',c=>aTiempo(c.fin),{fmt:'hh:mm'});
    // 08/12/2026: los tiempos van en h:mm (fracción de día con formato [h]:mm); las fórmulas de ratio multiplican por 24.
    filaProd('horas','Horas de producción (h:mm)',(c,i)=>({formula:`IF(OR(${ref('ini',i)}="",${ref('fin',i)}=""),0,MOD(${ref('fin',i)}-${ref('ini',i)},1))`,result:c.horas/24}),{fmt:HM,formula:true});
    filaProd('pprog','Paradas programadas (h:mm)',c=>c.pProg/24,{fmt:HM,color:C.ambar});
    filaProd('pnp','Paradas no programadas (h:mm)',c=>c.pNoProg/24,{fmt:HM,color:C.rojo});
    filaProd('hef','Horas efectivas (h:mm)',(c,i)=>({formula:`${ref('horas',i)}-${ref('pprog',i)}-${ref('pnp',i)}`,result:(c.horas-c.pProg-c.pNoProg)/24}),{fmt:HM_NEG,formula:true,neg:true});
    filaProd('prog',`Producción programada (${U})`,c=>c.programada,{fmt:'#,##0'});
    filaProd('ef',`Producción efectiva (${U})`,c=>c.efectiva,{fmt:'#,##0',neg:true,fondo:C.verdeClaro});
    // 08/12/2026: horas de producción nominal = efectiva ÷ ratio nominal (lo que habría tardado a velocidad nominal)
    filaProd('hnom','Horas de producción nominal (h:mm)',(c,i)=>({formula:`IF(N(${ref('nominal',i)})>0,${ref('ef',i)}/${ref('nominal',i)}/24,"—")`,result:c.horasNominales===null||c.horasNominales===undefined?'—':c.horasNominales/24}),{fmt:HM,formula:true});
    if(m.secundaria)filaProd('sec',m.secundaria,c=>c.secundaria,{fmt:'#,##0'});
    filaProd('cal',m.calidadTitulo,c=>c.calidad,{fmt:'#,##0'});
    if(m.hayCo2)filaProd('co2','CO2 usado (kg)',c=>c.co2===null||c.co2===undefined?'—':c.co2,{fmt:'#,##0.0'});
    filaProd('rreal',`Ratio real — con paradas (${UR})`,(c,i)=>({formula:`IFERROR(${ref('ef',i)}/(${ref('horas',i)}*24),0)`,result:c.ratioReal||0}),{fmt:'#,##0',formula:true,neg:true});
    filaProd('rsin',`Ratio sin paradas (${UR})`,(c,i)=>({formula:`IFERROR(${ref('ef',i)}/(${ref('hef',i)}*24),0)`,result:c.ratioSin||0}),{fmt:'#,##0',formula:true,neg:true});
    filaProd('dif',`Pérdida de ratio por paradas (${UR})`,(c,i)=>({formula:`MAX(0,${ref('rsin',i)}-${ref('rreal',i)})`,result:c.diferencia||0}),{fmt:'#,##0',formula:true,color:C.rojo,neg:true});
    // 03/12/2026: la «diferencia» es de RATIO (B/H), no de unidades. Lo que se dejó de producir por las paradas = ratio sin paradas × horas paradas.
    filaProd('nhp',`No producido por paradas (${U}, aprox.)`,(c,i)=>({formula:`ROUND(${ref('rsin',i)}*(${ref('pprog',i)}+${ref('pnp',i)})*24,0)`,result:c.noHechaParadas||0}),{fmt:'#,##0',formula:true,color:C.rojo});
    filaProd('nc',`Producción no cumplida (${U})`,(c,i)=>({formula:`MAX(0,${ref('prog',i)}-${ref('ef',i)})`,result:c.noCumplida}),{fmt:'#,##0',formula:true,color:C.gris});
    filaProd('pal','N° de paletas',c=>c.paletas,{fmt:'#,##0.##'});
    // horas efectivas negativas en rojo
    ws.addConditionalFormatting({ref:`F${filaRef.hef}:M${filaRef.hef}`,rules:[{type:'cellIs',operator:'lessThan',formulae:[0],style:{fill:fill(C.rojoClaro),font:{color:{argb:'FF'+C.rojo},bold:true}}}]});
    // total del turno
    const sumaF=clave=>cols.map((_,i)=>ref(clave,i)).join(',');
    unir('B'+r,'E'+r,'TOTAL DEL TURNO',{neg:true,color:C.blanco,fondo:C.navy,bordeado:true});
    [['Programada',`SUM(${sumaF('prog')})`,t.programada,'#,##0'],['Efectiva',`SUM(${sumaF('ef')})`,t.efectiva,'#,##0'],['Ratio real',`IFERROR(SUM(${sumaF('ef')})/(SUM(${sumaF('horas')})*24),0)`,t.ratioReal||0,'#,##0'],['Sin paradas',`IFERROR(SUM(${sumaF('ef')})/(SUM(${sumaF('hef')})*24),0)`,t.ratioSin||0,'#,##0']]
      .forEach(([et,f,v,fm],k)=>{const a=COLS[4+k*2],b=COLS[5+k*2];celda(a+r,et,{neg:true,tam:8,color:'BFE3F5',fondo:C.navy,al:'right'});celda(b+r,{formula:f,result:v},{neg:true,color:C.blanco,fondo:C.navy,al:'center',fmt:fm});});
    ws.getRow(r).height=22;r++;
    unir('B'+r,'M'+r,`«Pérdida de ratio por paradas» = ratio sin paradas − ratio real (${UR} que se dejan de hacer por hora por las paradas; no son ${U} faltantes). «No producido por paradas» = ratio sin paradas × horas paradas.`,{it:true,tam:8,color:C.gris,wrap:true});ws.getRow(r).height=24;r++;

    /* 5–7) POR MARCA (01/12/2026): con 2 o más marcas (o algo «Sin marca»), indicadores, tiempos, mermas, insumos y paradas van
       separados por marca; el TOTAL del turno es la SUMA de las marcas (fórmulas vivas). Con una sola marca, como antes. */
    /* 04/12/2026: una marca en dos reportes finalizados del turno → aviso visible (en el bloque por marca y con una sola marca). */
    if(!(Array.isArray(m.marcas)&&(m.marcas.length>=2||(m.marcas.length&&m.sinMarca)))&&(m.avisosRepetidos||[]).length){
      m.avisosRepetidos.forEach(a=>{unir('B'+r,'M'+r,'⚠ '+a,{it:true,tam:9,color:C.rojo,wrap:true,neg:true});ws.getRow(r).height=30;r++;});}
    if(Array.isArray(m.marcas)&&(m.marcas.length>=2||(m.marcas.length&&m.sinMarca))){porMarca();}
    else{
    /* 5) indicadores (izquierda) y tiempos (derecha) */
      seccion('INDICADORES Y TIEMPOS');
      const r0=r;
      unir('B'+r,'C'+r,'Indicador',{neg:true,fondo:C.celeste,bordeado:true,tam:9});celda('D'+r,'Valor',{neg:true,fondo:C.celeste,bordeado:true,al:'center',tam:9});celda('E'+r,'Meta',{neg:true,fondo:C.celeste,bordeado:true,al:'center',tam:9});unir('F'+r,'G'+r,'Estado',{neg:true,fondo:C.celeste,bordeado:true,al:'center',tam:9});r++;
      const nombresInd={disponibilidad:'Disponibilidad',rendimiento:'Rendimiento',calidad:'Calidad',oee:'OEE',cumplimiento:'Cumplimiento',eficiencia:'Eficiencia'};
      m.indicadores.forEach(k=>{const n=NIVEL[k.nivel]||NIVEL.gris;
        unir('B'+r,'C'+r,nombresInd[k.clave]||k.etiqueta,{bordeado:true,fondo:C.blanco});
        celda('D'+r,k.valor===null?'—':k.valor/100,{neg:true,al:'center',fmt:'0.0%',bordeado:true,color:n[1],fondo:C.blanco});
        celda('E'+r,k.meta?k.meta/100:'—',{al:'center',fmt:'0%',bordeado:true,color:C.gris,fondo:C.blanco});
        unir('F'+r,'G'+r,n[2],{neg:true,al:'center',color:n[1],fondo:n[0],bordeado:true});r++;});
      ws.addConditionalFormatting({ref:`D${r0+1}:D${r-1}`,rules:[{type:'dataBar',cfvo:[{type:'num',value:0},{type:'num',value:1.2}],color:{argb:'FF7FB8D8'},gradient:false}]});
      let rr=r0;
      unir('I'+rr,'K'+rr,'Tiempo',{neg:true,fondo:C.celeste,bordeado:true,tam:9});unir('L'+rr,'M'+rr,'h:mm',{neg:true,fondo:C.celeste,bordeado:true,al:'center',tam:9});rr++;
      [['Horas de producción',m.turno.horasProduccion/24,C.texto],['Paradas programadas',m.turno.pProg/24,C.ambar],['Paradas no programadas',m.turno.pNoProg/24,C.rojo],['Horas efectivas',m.turno.horasEfectivas/24,C.verde],['% del tiempo productivo',m.turno.horasProduccion>0?m.turno.horasEfectivas/m.turno.horasProduccion:null,C.navy]]
        .forEach(([et,v,col],k)=>{unir('I'+rr,'K'+rr,et,{bordeado:true,fondo:C.blanco});unir('L'+rr,'M'+rr,v===null?'—':v,{neg:true,al:'center',color:col,bordeado:true,fondo:C.blanco,fmt:k===4?'0.0%':HM_NEG});rr++;});
      r=Math.max(r,rr);
  
      /* 6) mermas (izquierda) e insumos (derecha) */
      seccion('MERMAS E INSUMOS');
      const r1=r;
      [['B','C','Componente'],['D','D','kg'],['E','E','Unidades'],['F','G','% de la efectiva']].forEach(([a,b,et])=>a===b?celda(a+r,et,{neg:true,fondo:C.celeste,bordeado:true,al:'center',tam:9}):unir(a+r,b+r,et,{neg:true,fondo:C.celeste,bordeado:true,al:a==='B'?'left':'center',tam:9}));r++;
      const mm=m.mermasDetalle||m.mermas.map(k=>({item:k.item,peso:null,unidades:null,pct:k.pct}));
      const rm0=r;
      mm.forEach(k=>{unir('B'+r,'C'+r,k.item,{bordeado:true,fondo:C.blanco});celda('D'+r,k.peso===null?'—':k.peso,{al:'center',fmt:'0.00',bordeado:true,fondo:C.blanco});celda('E'+r,k.unidades===null?'—':k.unidades,{al:'center',fmt:'#,##0',bordeado:true,fondo:C.blanco});
        unir('F'+r,'G'+r,k.pct/100,{al:'center',fmt:'0.00%',bordeado:true,fondo:C.blanco,neg:true});r++;});
      if(mm.length)ws.addConditionalFormatting({ref:`F${rm0}:F${r-1}`,rules:[{type:'dataBar',cfvo:[{type:'num',value:0},{type:'max'}],color:{argb:'FF2BA8D8'},gradient:false}]});
      rr=r1;
      unir('I'+rr,'K'+rr,'Insumo',{neg:true,fondo:C.celeste,bordeado:true,tam:9});unir('L'+rr,'M'+rr,'Consumo',{neg:true,fondo:C.celeste,bordeado:true,al:'center',tam:9});rr++;
      m.insumos.forEach(([et,v])=>{unir('I'+rr,'K'+rr,et,{bordeado:true,fondo:C.blanco});unir('L'+rr,'M'+rr,v,{neg:true,al:'center',fmt:'#,##0.00',bordeado:true,fondo:C.blanco});rr++;});
      r=Math.max(r,rr);
  
      /* 7) paradas */
      seccion('PARADAS DEL TURNO');
      [['B','C','Marca'],['D','E','Tipo'],['F','J','Descripción'],['K','K','Causa'],['L','L','Min'],['M','M','h:mm']].forEach(([a,b,et])=>a===b?celda(a+r,et,{neg:true,fondo:C.celeste,bordeado:true,al:'center',tam:9}):unir(a+r,b+r,et,{neg:true,fondo:C.celeste,bordeado:true,tam:9}));r++;
      const rp0=r;
      (m.paradasDetalle||[]).forEach(p=>{unir('B'+r,'C'+r,p.marca,{bordeado:true,fondo:C.blanco,tam:9});unir('D'+r,'E'+r,p.tipo,{bordeado:true,neg:true,tam:9,color:p.tipo==='PROGRAMADA'?C.ambar:C.rojo,fondo:C.blanco});
        unir('F'+r,'J'+r,p.descripcion,{bordeado:true,fondo:C.blanco,tam:9});celda('K'+r,p.causa||'—',{bordeado:true,fondo:C.blanco,tam:9});
        celda('L'+r,p.minutos,{al:'center',bordeado:true,fondo:C.blanco,fmt:'#,##0'});celda('M'+r,{formula:`L${r}/1440`,result:p.minutos/1440},{al:'center',bordeado:true,fondo:'F1F4F7',fmt:HM});r++;});
      if(!(m.paradasDetalle||[]).length){unir('B'+r,'M'+r,'Sin paradas registradas',{it:true,color:C.gris,bordeado:true,fondo:C.blanco});r++;}
      unir('B'+r,'K'+r,'TOTAL',{neg:true,color:C.blanco,fondo:C.navy,al:'right'});
      celda('L'+r,{formula:`SUM(L${rp0}:L${Math.max(rp0,r-1)})`,result:(m.paradasDetalle||[]).reduce((a,p)=>a+p.minutos,0)},{neg:true,color:C.blanco,fondo:C.navy,al:'center',fmt:'#,##0'});
      celda('M'+r,{formula:`L${r}/1440`,result:(m.paradasDetalle||[]).reduce((a,p)=>a+p.minutos,0)/1440},{neg:true,color:C.blanco,fondo:C.navy,al:'center',fmt:HM});r++;
    }
    /* 7b) paradas de Avance/Cierre que no están en el reporte (03/12/2026): con su comentario; no cambian los indicadores */
    if((m.paradasFuera||[]).length){
      seccion('PARADAS DE AVANCE / CIERRE QUE NO ESTÁN EN EL REPORTE DEL SUPERVISOR');
      unir('B'+r,'M'+r,'Se anotaron en Avance / Cierre pero no quedaron en ningún producto del reporte. No cambian los indicadores de arriba: asígnalas en el registro (Agregar paradas) si corresponden.',{it:true,tam:9,color:C.rojo,fondo:C.blanco,wrap:true});ws.getRow(r).height=28;r++;
      [['B','C','Hora'],['D','E','Tipo'],['F','J','Descripción (comentario)'],['K','K','Causa'],['L','L','Min'],['M','M','h:mm']].forEach(([a,b,et])=>a===b?celda(a+r,et,{neg:true,fondo:C.celeste,bordeado:true,al:'center',tam:9}):unir(a+r,b+r,et,{neg:true,fondo:C.celeste,bordeado:true,tam:9}));r++;
      const f0=r;
      m.paradasFuera.forEach(p=>{unir('B'+r,'C'+r,p.hora||'—',{bordeado:true,fondo:C.blanco,tam:9,al:'center'});unir('D'+r,'E'+r,p.tipo,{bordeado:true,neg:true,tam:9,color:p.tipo==='PROGRAMADA'?C.ambar:C.rojo,fondo:C.blanco});
        unir('F'+r,'J'+r,p.descripcion+(p.equipo?' · '+p.equipo:''),{bordeado:true,fondo:C.blanco,tam:9,wrap:true});celda('K'+r,p.causa||'—',{bordeado:true,fondo:C.blanco,tam:9});
        celda('L'+r,p.minutos,{al:'center',bordeado:true,fondo:C.blanco,fmt:'#,##0'});celda('M'+r,{formula:`L${r}/1440`,result:p.minutos/1440},{al:'center',bordeado:true,fondo:'F1F4F7',fmt:HM});r++;});
      const tf=m.paradasFuera.reduce((a,p)=>a+p.minutos,0);
      unir('B'+r,'K'+r,'TOTAL FUERA DEL REPORTE',{neg:true,color:C.blanco,fondo:C.rojo,al:'right'});
      celda('L'+r,{formula:`SUM(L${f0}:L${r-1})`,result:tf},{neg:true,color:C.blanco,fondo:C.rojo,al:'center',fmt:'#,##0'});
      celda('M'+r,{formula:`L${r}/1440`,result:tf/1440},{neg:true,color:C.blanco,fondo:C.rojo,al:'center',fmt:HM});r++;
    }
    /* 8) personal */
    seccion(`PERSONAL DEL TURNO (${(m.personalLista||[]).length} personas · requerido ${m.requerido||'—'})`);
    const pl=m.personalLista||[];
    const mitad=Math.ceil(pl.length/2);
    [['B','C','Posición'],['D','F','Nombre'],['G','G','Cargo'],['H','I','Posición'],['J','L','Nombre'],['M','M','Cargo']].forEach(([a,b,et])=>a===b?celda(a+r,et,{neg:true,fondo:C.celeste,bordeado:true,tam:9}):unir(a+r,b+r,et,{neg:true,fondo:C.celeste,bordeado:true,tam:9}));r++;
    for(let k=0;k<Math.max(1,mitad);k++){
      [[pl[k],['B','C'],['D','F'],'G'],[pl[k+mitad],['H','I'],['J','L'],'M']].forEach(([p,a,b,c])=>{unir(a[0]+r,a[1]+r,p?p.posicion:'',{bordeado:true,fondo:C.blanco,tam:9});unir(b[0]+r,b[1]+r,p?p.nombre:(pl.length?'':'Sin personal registrado'),{bordeado:true,fondo:C.blanco,tam:9,neg:!!p});celda(c+r,p?p.cargo:'',{bordeado:true,fondo:C.blanco,tam:8,color:C.gris});});
      r++;}

    /* 9) semana */
    const S=m.semana;
    const tablaSem=(titulo,color,filas,pct)=>{
      seccion(titulo,color);
      celda('B'+r,'Turno',{neg:true,fondo:'F4F7FA',bordeado:true,tam:9});
      S.dias.forEach((d,i)=>celda(COLS[1+i]+r,d[0]+' '+d[1],{neg:true,fondo:'F4F7FA',bordeado:true,al:'center',tam:9}));
      unir('J'+r,'K'+r,pct?'Promedio':'Semana',{neg:true,fondo:'F4F7FA',bordeado:true,al:'center',tam:9});r++;
      const rIni=r;
      filas.forEach(([et,vals,total])=>{const neg=et==='Total diario';celda('B'+r,et,{neg:true,bordeado:true,fondo:neg?'FAFBFC':C.blanco,tam:9});
        vals.forEach((v,i)=>{const ce=COLS[1+i]+r;
          if(total==='suma'&&neg)celda(ce,{formula:`IF(SUM(${COLS[1+i]}${rIni}:${COLS[1+i]}${r-1})=0,"",SUM(${COLS[1+i]}${rIni}:${COLS[1+i]}${r-1}))`,result:v||''},{al:'center',bordeado:true,neg:true,fondo:'FAFBFC',fmt:'#,##0'});
          else celda(ce,v===null||v===undefined?'':v,{al:'center',bordeado:true,fondo:C.blanco,fmt:pct?'0':'#,##0'});});
        unir('J'+r,'K'+r,pct?{formula:`IFERROR(AVERAGE(C${r}:I${r}),"")`,result:''}:{formula:`SUM(C${r}:I${r})`,result:vals.reduce((a,v)=>a+(v||0),0)},{al:'center',bordeado:true,neg:true,fondo:C.celeste,fmt:pct?'0.0':'#,##0'});
        r++;
        if(pct){celda('B'+r,'% requerido',{it:true,bordeado:true,fondo:C.blanco,tam:8,color:C.gris});
          vals.forEach((v,i)=>celda(COLS[1+i]+r,v?{formula:`${COLS[1+i]}${r-1}/$L$${r-1}`,result:v/(m.requerido||1)}:'',{al:'center',bordeado:true,fondo:C.blanco,fmt:'0.0%',tam:9,color:C.gris}));
          unir('J'+r,'K'+r,'',{bordeado:true,fondo:C.blanco});r++;}
      });
      return r;};
    tablaSem(`PRODUCCIÓN ${U.toUpperCase()} — SEMANA ${m.numeroSemana||''}`,C.rosa,[['Día',S.prod['DÍA'],'suma'],['Noche',S.prod.NOCHE,'suma'],['Total diario',S.totDia,'suma']]);
    if(m.secundaria)tablaSem(`${m.secundaria.toUpperCase()} — SEMANA ${m.numeroSemana||''}`,C.lima,[['Día',S.sec['DÍA'],'suma'],['Noche',S.sec.NOCHE,'suma'],['Total diario',S.totSec,'suma']]);
    // personal: el requerido va en L (referencia de los %)
    const rPers=r+2;
    tablaSem(`PERSONAL — SEMANA ${m.numeroSemana||''}`,C.turquesa,[['Día',S.pers['DÍA']],['Noche',S.pers.NOCHE]],true);
    celda('L'+(rPers),'Requerido',{neg:true,fondo:'F4F7FA',bordeado:true,al:'center',tam:9});
    for(let k=rPers+1;k<r;k+=2){celda('L'+k,m.requerido||0,{neg:true,al:'center',bordeado:true,fondo:C.ambarClaro,color:C.ambar});}

    /* 10) observaciones y firmas */
    seccion('OBSERVACIONES',C.celeste);
    (m.observaciones.length?m.observaciones:['','']).forEach(o=>{unir('B'+r,'M'+r,o,{wrap:true,tam:10});ws.getCell('B'+r).border={bottom:{style:'thin',color:{argb:'FF'+C.borde}}};r++;});
    r+=2;
    [[m.firmas.lider,'Líder de línea','B','E'],[m.firmas.supervisor,'Supervisor de producción','J','M']].forEach(([n,c,a,b])=>{
      unir(a+r,b+r,n,{neg:true,al:'center'});ws.getCell(a+r).border={top:{style:'thin',color:{argb:'FF'+C.texto}}};
      unir(a+(r+1),b+(r+1),c,{al:'center',tam:9,color:C.gris});});
    r+=2;
    ws.pageSetup.printArea='A1:N'+r;

    /* Hoja 2: imagen del reporte */
    if(opc.imagenPng){
      const wg=wb.addWorksheet('Gráficos',{properties:{tabColor:{argb:'FF'+C.verde}},views:[{showGridLines:false}],pageSetup:{paperSize:9,orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:1}});
      wg.getCell('B1').value='Reporte diario '+m.nombre+' · '+m.fechaTexto+' · turno '+m.bloque+' (la misma imagen que se envía por WhatsApp)';
      wg.getCell('B1').font={name:'Arial',bold:true,size:12,color:{argb:'FF'+C.navy}};
      const id=wb.addImage({base64:opc.imagenPng,extension:'png'});
      const ancho=opc.imagenAncho||1080,alto=opc.imagenAlto||2200,escala=720/ancho;
      wg.addImage(id,{tl:{col:1,row:2},ext:{width:ancho*escala,height:alto*escala}});
    }

    /* Hoja 3: datos en tabla (una fila por formato) */
    const wd=wb.addWorksheet('Datos',{properties:{tabColor:{argb:'FF'+C.gris}},views:[{state:'frozen',ySplit:1}],pageSetup:{paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0}});
    const enc=['Fecha','Turno','Línea','Marca','Presentación','Lote','Vencimiento','Inicio','Fin','Horas producción','Paradas prog. (h)','Paradas no prog. (h)','Horas efectivas',
      'Programada','Efectiva',m.secundaria||'Sopladas','Muestras de calidad','Ratio nominal','Ratio real','Ratio sin paradas','Pérdida de ratio por paradas','No producido por paradas','No cumplida','Paletas','Stretch rollos 2 kg (turno)','Stretch rollos 17 kg (turno)','Horas de producción nominal','CO2 (kg)','Observaciones del supervisor'];
    const filasD=(m.columnas||[]).map(c=>[isoAFecha(m.fecha),m.bloque,m.linea,c.marca,c.presentacion,c.lote,c.vencimiento,c.inicio,c.fin,c.horas/24,c.pProg/24,c.pNoProg/24,c.horasEfectivas/24,
      c.programada,c.efectiva,c.secundaria===null?'':c.secundaria,c.calidad,c.ratioNominal,c.ratioReal,c.ratioSin,c.diferencia,c.noHechaParadas===undefined?'':c.noHechaParadas,c.noCumplida,c.paletas,num(m.turno.rollos2kg),num(m.turno.rollos17kg),c.horasNominales===null||c.horasNominales===undefined?'':c.horasNominales/24,c.co2===null||c.co2===undefined?'':c.co2,(m.observaciones||[]).join(' · ')]);
    wd.addTable({name:'DatosReporte',ref:'A1',headerRow:true,style:{theme:'TableStyleMedium2',showRowStripes:true},columns:enc.map(n=>({name:n,filterButton:true})),rows:filasD.length?filasD:[enc.map(()=>'')]});
    enc.forEach((n,i)=>{wd.getColumn(i+1).width=Math.max(11,n.length+2);
      const h=wd.getCell(1,i+1);h.font={name:'Arial',bold:true,size:10,color:{argb:'FFFFFFFF'}};h.fill=fill(C.navy);h.alignment={vertical:'middle',horizontal:'center',wrapText:true};h.border=borde;
      for(let k=0;k<filasD.length;k++){const c=wd.getCell(k+2,i+1);c.border=borde;c.font={name:'Arial',size:10};if(k%2)c.fill=fill(C.fila);c.alignment={horizontal:i<9&&i!==0?'left':'center'};}});
    wd.getRow(1).height=32;
    wd.getColumn(enc.length).width=50;for(let k=0;k<filasD.length;k++)wd.getCell(k+2,enc.length).alignment={horizontal:'left',wrapText:true,vertical:'top'};
    wd.getColumn(1).numFmt='dd/mm/yyyy';[10,11,12,13,27].forEach(i=>wd.getColumn(i).numFmt=HM);wd.getColumn(28).numFmt='#,##0.0';[14,15,16,19,20,21,22,23].forEach(i=>wd.getColumn(i).numFmt='#,##0');

    /* Hoja 4 (01/12/2026): una fila por fecha · turno · línea · marca · tipo · concepto · valor (para tablas dinámicas). */
    if(Array.isArray(m.marcas)&&m.marcas.length){
      const wm=wb.addWorksheet('Datos por marca',{properties:{tabColor:{argb:'FF'+C.ambar}},views:[{state:'frozen',ySplit:1}]});
      const f0=isoAFecha(m.fecha),filas=[];
      const add=(marca,tipo,concepto,valor,unidad)=>filas.push([f0,m.bloque,m.linea,marca,tipo,concepto,valor===null||valor===undefined?'':valor,unidad||'']);
      const nI={disponibilidad:'Disponibilidad',rendimiento:'Rendimiento',calidad:'Calidad',oee:'OEE',cumplimiento:'Cumplimiento',eficiencia:'Eficiencia'};
      m.marcas.forEach(x=>{const n=(x.marca+' '+(x.presentacion||'')).trim();
        (x.indicadores||[]).forEach(k=>add(n,'Indicador',nI[k.clave]||k.clave,k.valor===null?null:Math.round(k.valor*10)/10,'%'));
        [['Horas de producción',x.horas],['Paradas programadas (h)',x.pProg],['Paradas no programadas (h)',x.pNoProg],['Horas efectivas',x.horasEfectivas],['Producción efectiva',x.efectiva],['Producción programada',x.programada]]
          .forEach(([c,v])=>add(n,'Tiempo / producción',c,Math.round(num(v)*100)/100,/Producción/.test(c)?m.unidad:'h'));
        (x.mermas||[]).forEach(f=>{add(n,'Merma',f.item+' (kg)',f.peso,'kg');add(n,'Merma',f.item+' (und)',f.unidades,/polietileno/i.test(f.item)?'rollos':'und');add(n,'Merma',f.item+' (%)',Math.round(num(f.pct)*100)/100,'%');});
        (x.insumos||[]).forEach(([c,v])=>add(n,'Insumo',c,v,''));
        (x.paradas||[]).forEach(p=>add(n,'Parada',(p.hora?p.hora+' · ':'')+p.descripcion+' ('+p.tipo+')',p.minutos,'min'));});
      if(m.sinMarca){(m.sinMarca.mermas||[]).forEach(f=>{if(f.unidades||f.peso){add('SIN MARCA','Merma',f.item+' (kg)',f.peso,'kg');add('SIN MARCA','Merma',f.item+' (und)',f.unidades,'und');}});
        (m.sinMarca.insumos||[]).forEach(([c,v])=>{if(v)add('SIN MARCA','Insumo',c,v,'');});(m.sinMarca.paradas||[]).forEach(p=>add('SIN MARCA','Parada',p.descripcion+' ('+p.tipo+')',p.minutos,'min'));}
      (m.paradasFuera||[]).forEach(p=>add('FUERA DEL REPORTE','Parada (Avance/Cierre)',(p.hora?p.hora+' · ':'')+p.descripcion+' ('+p.tipo+')',p.minutos,'min'));
      const encM=['Fecha','Turno','Línea','Marca','Tipo','Concepto','Valor','Unidad'];
      wm.addTable({name:'DatosPorMarca',ref:'A1',headerRow:true,style:{theme:'TableStyleMedium2',showRowStripes:true},columns:encM.map(n=>({name:n,filterButton:true})),rows:filas.length?filas:[encM.map(()=>'')]});
      [12,8,8,22,18,42,12,9].forEach((w,i)=>{wm.getColumn(i+1).width=w;const h=wm.getCell(1,i+1);h.font={name:'Arial',bold:true,size:10,color:{argb:'FFFFFFFF'}};h.fill=fill(C.navy);h.alignment={vertical:'middle',horizontal:'center'};});
      wm.getColumn(1).numFmt='dd/mm/yyyy';wm.getColumn(7).numFmt='#,##0.00';
    }
    return wb;
  }

  /** Navegador: el libro del modelo (carga ExcelJS si hace falta y pone la imagen del reporte en «Gráficos»). */
  async function libro(m){
    const X=raiz.ExcelJS;
    if(!X&&typeof raiz.cargarScriptExterno==='function')await raiz.cargarScriptExterno('https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js','ExcelJS');
    if(!raiz.ExcelJS)throw new Error('No se pudo cargar la librería de Excel.');
    let imagenPng=null,imagenAncho=1080,imagenAlto=2200;
    try{const cv=raiz.glacialReporteDiario.dibujar(m);imagenPng=cv.toDataURL('image/png').split(',')[1];imagenAncho=cv.width/2;imagenAlto=cv.height/2;}catch(_){imagenPng=null;}
    return construir(raiz.ExcelJS,m,{imagenPng,imagenAncho,imagenAlto});
  }
  /** Navegador: Blob del .xlsx del modelo. */
  async function blob(m,nombre){
    const wb=await libro(m);
    // correcciones guardadas de este reporte (glacial_71; nombre = el del archivo)
    if(nombre&&raiz.glacialVistaExcel&&raiz.glacialVistaExcel.conCorrecciones)await raiz.glacialVistaExcel.conCorrecciones(wb,nombre);
    const buf=await wb.xlsx.writeBuffer();
    return new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }

  const API={construir,libro,blob};
  if(typeof module!=='undefined'&&module.exports)module.exports=API;
  raiz.glacialReporteDiarioExcel=API;
})(typeof window!=='undefined'?window:globalThis);
