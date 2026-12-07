/* =============================================================
   GLACIAL · CUADRO DE ROTACIÓN TIPO EXCEL (componente compartido)
   -------------------------------------------------------------
   Lo usan las tres rotaciones: Supervisores (31), Mantenimiento (30) y Maquinistas (33). Es solo PRESENTACIÓN y EDICIÓN de la
   celda seleccionada: no guarda nada por sí mismo. Al pulsar «Aplicar» llama a la función global que le da cada módulo
   (cfg.aplicar), que usa el mecanismo de guardado, los permisos y la auditoría EXISTENTES.

   · Tabla HTML con bordes finos en todas las celdas; filas por persona (identidad = id estable, no el número de fila);
     encabezado fijo; columnas «#» y persona fijas al desplazar (scroll propio del contenedor, también en celular).
   · Cada celda muestra turno (negrita) y horario; DESCANSO solo el texto. «(+1 día)» solo si el horario cruza medianoche.
   · Clic o toque selecciona la celda (borde azul) y abre el editor inferior: Turno + Inicio + Fin (+ campos extra del módulo).
     Los valores viven en un borrador local hasta «Aplicar»; «Cancelar» o Esc lo descartan. Turno, inicio y fin se aplican JUNTOS.
   · Teclado: flechas entre celdas, Enter/F2 abre el editor, Esc cancela, Tab recorre sin atrapar el foco.
   · Un solo juego de listeners en el documento (no se duplican con cada render) y la selección, el foco y el scroll se
     conservan cuando el módulo vuelve a dibujar la pantalla (llamar a glacialRotGrid.activar(id) después de asignar el HTML).

   cfg = {
     id, col1:'SUPERVISOR', etiquetaTabla,
     dias:[{fecha, etq:'LUN', corta:'05/10', largo:'lunes 05/10', hoy}],
     filas:[{id, nombre, sub, celdas:[{valor, inicio, fin}], extra:{clave:valor}}],
     catalogo:[{valor, etq, clase, horas:true|false, base:{inicio,fin}, atajos?:[{etq, inicio, fin}]}],   // atajos: botones que llenan inicio y fin
     bloqueado, mensajeBloqueo,
     aplicar:'nombreFuncionGlobal'   // (filaId, diaIdx, {turno, inicio, fin, extra}) → true | {ok:true} | false | {ok:false,error}
     rerender:'nombreFuncionGlobal'  // vuelve a dibujar la pantalla del módulo
     fusion:{etq:'Toda la semana'}   // una sola celda por fila que abarca los siete días (Mantenimiento: turno semanal)
     extras:[{clave, etq, opciones:[...]}], accionesFila:[{etq, fn:'nombreFuncionGlobal'}]  // fn(filaId)
     // Opcionales (hoy solo Supervisores; si no se pasan, el cuadro queda exactamente como antes):
     rapidos:[{etq, valor, inicio, fin}]   // botones «PINTAR» (un clic en la celda la asigna) y botones rápidos del editor
     repetir:true                          // botón «Repetir hasta el domingo» en el editor
     compacto:true                         // celdas angostas: la semana entra sin scroll horizontal en tablet
     colTotal:'HORAS'                      // columna final con fila.total = {principal, sub}
     pie:{titulo, sub, celdas:[{lineas:[{txt, clase:'ok'|'falta'}]}]}   // fila final (p. ej. cobertura por día)
     vistaMovil:true                       // en celular (≤700 px): lista por día en vez de la tabla
     herramientas:'html'                   // botones extra a la derecha de la barra PINTAR (HTML ya escapado por el módulo)
   }
   Cargar ANTES de 30, 31 y 33.
   ============================================================= */
(function instalarRotGrid(){
  'use strict';

  const ESTADO={};   // id → {sel:{f,d}, base, draft, msg, scrollX, scrollY, foco}
  const CFG={};      // id → cfg del último dibujo
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const aMin=t=>{const m=/^(\d{1,2}):(\d{2})$/.exec(String(t||''));return m?Number(m[1])*60+Number(m[2]):null;};
  /* El horario cruza medianoche cuando el fin es igual o anterior al inicio (22:00–07:00). Se decide por las horas, no por el nombre del turno. */
  const cruzaMedianoche=(i,f)=>{const a=aMin(i),b=aMin(f);return a!==null&&b!==null&&b<=a;};
  const textoHorario=(i,f)=>(i&&f)?(i+'–'+f+(cruzaMedianoche(i,f)?' (+1 día)':'')):'';
  const clon=o=>JSON.parse(JSON.stringify(o===undefined?null:o));
  const est=id=>ESTADO[id]||(ESTADO[id]={sel:null,base:null,draft:null,msg:'',msgTipo:'',scrollX:0,scrollY:0,foco:null,pincel:null});

  /* ---------- datos de una celda ---------- */
  const filaDe=(cfg,f)=>(cfg.filas||[]).find(x=>String(x.id)===String(f));
  const itemCat=(cfg,valor)=>(cfg.catalogo||[]).find(c=>c.valor===valor)||null;
  function valorCelda(cfg,f,d){
    const fila=filaDe(cfg,f);if(!fila)return null;
    const c=(fila.celdas||[])[cfg.fusion?0:d]||{};
    return {turno:c.valor||'',inicio:c.inicio||'',fin:c.fin||'',extra:Object.assign({},fila.extra||{})};
  }
  const claseDe=(cfg,valor)=>{const it=itemCat(cfg,valor);return it&&it.clase?it.clase:'otro';};
  const etiquetaDe=(cfg,valor)=>{const it=itemCat(cfg,valor);return String(it&&it.etq?it.etq:(valor||'—'));};
  const conHoras=(cfg,valor)=>{const it=itemCat(cfg,valor);return !!(it&&it.horas);};
  const sucio=(s)=>!!(s&&s.draft&&s.base&&JSON.stringify(s.draft)!==JSON.stringify(s.base));
  const diaDe=(cfg,d)=>(cfg.dias||[])[cfg.fusion?0:d]||{};
  const rotuloDia=(cfg,d)=>cfg.fusion?(cfg.fusion.etq||'Toda la semana'):(diaDe(cfg,d).largo||diaDe(cfg,d).corta||'');

  /* ---------- estilos (una vez) ---------- */
  function estilos(){
    if(document.getElementById('rg-css'))return;
    const s=document.createElement('style');s.id='rg-css';
    s.textContent=`
      .rg{margin-top:14px}
      .rg-leyenda{display:flex;flex-wrap:wrap;gap:10px 16px;justify-content:flex-end;margin:0 0 8px;font-size:12px;color:#4a5d6d}
      .rg-leyenda span{display:inline-flex;align-items:center;gap:6px}.rg-leyenda i{width:16px;height:16px;border-radius:4px;border:1px solid #c5d3df;display:inline-block}
      .rg-scroll{overflow:auto;max-height:68vh;border:1px solid #c5d3df;border-radius:10px;background:#fff;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
      .rg-tabla{border-collapse:separate;border-spacing:0;width:100%;min-width:max-content;font-size:14px;color:#17384d}
      .rg-tabla th,.rg-tabla td{border-right:1px solid #cdd8e1;border-bottom:1px solid #cdd8e1;padding:0;vertical-align:middle;background:#fff}
      .rg-tabla tr>*:last-child{border-right:0}.rg-tabla tbody tr:last-child>*{border-bottom:0}
      .rg-tabla thead th{position:sticky;top:0;z-index:3;background:#033350;color:#fff;font-size:13px;font-weight:800;text-align:center;padding:10px 8px;letter-spacing:.02em;white-space:nowrap;border-color:#065F86}
      .rg-tabla thead th small{display:block;font-weight:600;opacity:.85;font-size:12px}
      .rg-tabla thead th.rg-hoy{background:#065F86}
      .rg-n{position:sticky;left:0;z-index:2;width:46px;min-width:46px;text-align:center;color:#5b6e7d;font-weight:700}
      .rg-p{position:sticky;left:46px;z-index:2;min-width:190px;max-width:240px;padding:8px 12px!important;text-align:left;font-weight:400;box-shadow:2px 0 0 rgba(3,51,80,.08)}
      .rg-tabla thead th.rg-n,.rg-tabla thead th.rg-p{z-index:5;text-align:left}
      .rg-tabla thead th.rg-n{text-align:center}
      .rg-p strong{display:block;font-size:14px;line-height:1.25;overflow-wrap:anywhere}.rg-p span{display:block;font-size:12px;color:#5b6e7d;margin-top:2px}
      .rg-tabla tbody tr{height:68px}
      .rg-c{min-width:128px;text-align:center;cursor:pointer;padding:6px 8px;line-height:1.3;position:relative;outline:none}
      .rg-c b{display:block;font-size:14px;letter-spacing:.01em}.rg-c span{display:block;font-size:13px;color:#425a6c;white-space:nowrap}
      .rg-dia{background:#E3F1FB}.rg-intermedio{background:#FFF2CC}.rg-noche{background:#E9E3F8}.rg-descanso{background:#EEF0F2}.rg-descanso b{font-weight:600;color:#5b6e7d}
      .rg-vacaciones{background:#E1F3E8}.rg-licencia{background:#FCE4E4}.rg-otro{background:#F4EBDD}
      .rg-fusion{min-width:0}
      .rg-c:hover{filter:brightness(.97)}
      .rg-c.rg-sel{box-shadow:inset 0 0 0 3px #0877A6;z-index:1}
      .rg-c:focus-visible{box-shadow:inset 0 0 0 3px #0877A6,0 0 0 2px #fff,0 0 0 4px #065F86}
      .rg-c.rg-cambio::after{content:'';position:absolute;right:5px;top:5px;width:8px;height:8px;border-radius:50%;background:#e08a00}
      .rg-editor{margin-top:12px;background:#fff;border:1px solid #cdd8e1;border-radius:10px;padding:12px 14px}
      .rg-ed-fila{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end}
      .rg-ed-tit{flex:1 1 100%;font-size:15px;color:#17384d}
      .rg-ed-tit b{font-weight:800}
      .rg-ed label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:#4a5d6d;font-weight:700;min-width:120px;flex:1 1 130px}
      .rg-ed select,.rg-ed input{min-height:44px;font-size:15px;padding:6px 10px;border:1px solid #b9c8d4;border-radius:8px;background:#fff;color:#17384d;width:100%;box-sizing:border-box}
      .rg-ed button{min-height:44px;padding:0 20px;border-radius:8px;font-weight:700;font-size:15px;cursor:pointer;border:1px solid #b9c8d4;background:#fff;color:#17384d}
      .rg-ed button.rg-aplicar{background:#0877A6;color:#fff;border-color:#0877A6}
      .rg-ed button[disabled],.rg-ed select[disabled],.rg-ed input[disabled]{opacity:.55;cursor:not-allowed}
      .rg-ed [hidden]{display:none!important}
      .rg-msg{flex:1 1 100%;font-size:13px;min-height:18px}.rg-msg.ok{color:#1F7A44}.rg-msg.error{color:#B3261E;font-weight:700}
      .rg-ayuda{margin-top:8px;font-size:12px;color:#5b6e7d}
      /* Refuerzo: las reglas globales de tablas del sistema (th en mayúsculas, colores, relleno) no deben alterar este cuadro. */
      .rg .rg-tabla thead th{background:#033350!important;color:#fff!important;text-transform:none!important;font-size:13px!important;padding:10px 8px!important;white-space:nowrap;border-color:#065F86!important;text-align:center}
      .rg .rg-tabla thead th.rg-hoy{background:#065F86!important}
      .rg .rg-tabla thead th.rg-n,.rg .rg-tabla thead th.rg-p{text-align:left}
      .rg .rg-tabla thead th.rg-n{text-align:center}
      .rg .rg-tabla tbody th.rg-p{background:#fff!important;color:#17384d!important;text-transform:none!important;font-size:14px!important;font-weight:400!important;white-space:normal;overflow-wrap:anywhere;width:190px;min-width:190px;max-width:190px;letter-spacing:0!important}
      .rg .rg-tabla tbody th.rg-p strong{color:#17384d;text-transform:none;font-weight:800}
      .rg .rg-tabla tbody th.rg-p span{color:#5b6e7d;text-transform:none;font-weight:400}
      .rg .rg-tabla tbody td.rg-n{background:#fff!important;color:#5b6e7d!important;padding:0!important}
      .rg .rg-tabla td.rg-c{padding:8px 10px!important;min-width:150px;font-size:14px!important;color:#17384d!important;text-transform:none!important}
      .rg .rg-tabla td.rg-c b{font-size:14px;font-weight:800;color:#17384d}
      .rg .rg-tabla td.rg-c span{white-space:normal;text-wrap:balance;font-size:13px;color:#425a6c}
      .rg .rg-tabla td.rg-dia{background:#E3F1FB!important}.rg .rg-tabla td.rg-intermedio{background:#FFF2CC!important}.rg .rg-tabla td.rg-noche{background:#E9E3F8!important}
      .rg .rg-tabla td.rg-descanso{background:#EEF0F2!important}.rg .rg-tabla td.rg-vacaciones{background:#E1F3E8!important}.rg .rg-tabla td.rg-licencia{background:#FCE4E4!important}.rg .rg-tabla td.rg-otro{background:#F4EBDD!important}
      .rg .rg-tabla td.rg-descanso b{font-weight:600;color:#5b6e7d}
      .rg .rg-tabla td.rg-fusion{min-width:0}
      /* ---- opcionales: pintar, compacto, horas, pie, vista celular ---- */
      .rg-pinbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}
      .rg-pinbar .rg-pin-l{font-size:12px;font-weight:800;color:#4a5d6d;letter-spacing:.06em}
      .rg-chip{min-height:36px;border:1px solid #b9c8d4;border-radius:999px;padding:0 14px;font-weight:700;font-size:13px;cursor:pointer;color:#17384d}
      .rg-chip.rg-dia{background:#E3F1FB}.rg-chip.rg-intermedio{background:#FFF2CC}.rg-chip.rg-noche{background:#E9E3F8}.rg-chip.rg-descanso{background:#EEF0F2}.rg-chip.rg-vacaciones{background:#E1F3E8}.rg-chip.rg-licencia{background:#FCE4E4}
      .rg-chip[aria-pressed="true"]{box-shadow:0 0 0 3px #0877A6;border-color:#0877A6}
      .rg-chip[disabled]{opacity:.55;cursor:not-allowed}
      .rg-pinbar .rg-herr{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}
      .rg-pin-ayuda{flex:1 1 100%;font-size:12px;color:#065F86;font-weight:700}
      .rg-pincel-on .rg-c{cursor:copy}
      .rg .rg-tabla th.rg-tot,.rg .rg-tabla td.rg-tot{min-width:78px;width:78px;text-align:center;padding:6px 4px!important;font-size:13px!important;color:#17384d!important;background:#F6F9FB!important;text-transform:none!important}
      .rg .rg-tabla thead th.rg-tot{background:#033350!important;color:#fff!important}
      .rg-tot b{display:block;font-size:15px}.rg-tot span{display:block;font-size:12px;color:#5b6e7d}
      .rg .rg-tabla tfoot td,.rg .rg-tabla tfoot th{border-top:2px solid #9fb3c3;background:#F6F9FB!important;vertical-align:top}
      .rg .rg-tabla tfoot th.rg-p{background:#F6F9FB!important;text-transform:none!important;font-size:14px!important;color:#17384d!important}
      .rg .rg-tabla tfoot th.rg-p span{color:#5b6e7d}
      .rg-pie-c{padding:6px 6px!important;font-size:12.5px;line-height:1.35;text-align:left}
      .rg-pie-c div{overflow-wrap:anywhere}.rg-pie-c .ok{color:#1F5F3A}.rg-pie-c .falta{color:#B3261E;font-weight:800}
      .rg-compacto .rg-tabla{min-width:0;table-layout:fixed}
      .rg-compacto .rg-tabla td.rg-n,.rg-compacto .rg-tabla th.rg-n{width:34px;min-width:34px}
      .rg-compacto .rg-p{left:34px}
      .rg.rg-compacto .rg-tabla thead th{padding:8px 2px!important;font-size:12px!important}
      .rg.rg-compacto .rg-tabla tbody th.rg-p,.rg.rg-compacto .rg-tabla thead th.rg-p,.rg.rg-compacto .rg-tabla tfoot th.rg-p{width:160px;min-width:160px;max-width:160px}
      .rg.rg-compacto .rg-tabla td.rg-c{min-width:0;padding:6px 3px!important}
      .rg.rg-compacto .rg-tabla td.rg-c b{font-size:13px}.rg.rg-compacto .rg-tabla td.rg-c span{font-size:12px}
      .rg-compacto .rg-tabla tbody tr{height:58px}
      .rg-movil{display:none}
      .rg-md{background:#fff;border:1px solid #cdd8e1;border-radius:10px;padding:10px 12px;margin-bottom:10px}
      .rg-md h4{margin:0 0 8px;font-size:15px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;color:#17384d}
      .rg-md h4 small{font-size:12px;font-weight:800}.rg-md h4 .ok{color:#1F5F3A}.rg-md h4 .falta{color:#B3261E}
      .rg-mi{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;min-height:48px;border:1px solid #cdd8e1;border-radius:8px;margin-top:6px;padding:6px 10px;text-align:left;cursor:pointer;color:#17384d;font-size:14px;box-sizing:border-box}
      .rg-mi b{font-weight:800}.rg-mi span{font-size:13px;color:#425a6c;text-align:right}
      .rg-mi.rg-sel{box-shadow:inset 0 0 0 3px #0877A6}
      .rg-md .rg-mdesc{font-size:12.5px;color:#5b6e7d;margin-top:8px}
      .rg-rapidos{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px}
      .rg-ed .rg-rapidos button{padding:0 12px;font-size:14px;min-height:40px;flex:0 1 auto}
      .rg-ed .rg-rapidos button.rg-actual{box-shadow:0 0 0 3px #0877A6;border-color:#0877A6}
      /* Se decide por el ANCHO REAL del cuadro (no de la pantalla): con el menú lateral abierto una tablet deja poco espacio. */
      .rg-con-movil{container:rgc / inline-size}
      @container rgc (max-width:900px){
        .rg.rg-compacto .rg-tabla tbody th.rg-p,.rg.rg-compacto .rg-tabla thead th.rg-p,.rg.rg-compacto .rg-tabla tfoot th.rg-p{width:128px;min-width:128px;max-width:128px}
        .rg.rg-compacto .rg-tabla td.rg-c b{font-size:11.5px}.rg.rg-compacto .rg-tabla td.rg-c span{font-size:11px}
        .rg.rg-compacto .rg-tabla th.rg-tot,.rg.rg-compacto .rg-tabla td.rg-tot{width:64px;min-width:64px}
        .rg-pie-c{font-size:11.5px}
      }
      @container rgc (max-width:720px){
        .rg-movil{display:block}
        .rg-scroll,.rg-leyenda{display:none}
        .rg-pinbar .rg-herr{margin-left:0;flex:1 1 100%}
        .rg-ed .rg-rapidos button{flex:1 1 calc(50% - 4px)}
      }
      @media(max-width:700px){
        .rg .rg-tabla tbody th.rg-p{width:150px;min-width:150px;max-width:150px}
        .rg .rg-tabla td.rg-c{min-width:140px}
      }
      @media(max-width:700px){
        .rg-scroll{max-height:62vh}
        .rg-p{min-width:150px;max-width:170px;padding:8px 10px!important}
        .rg-c{min-width:118px}
        .rg-ed-fila>label{flex:1 1 calc(50% - 7px);min-width:0}
        .rg-ed-fila>label.rg-ancho{flex:1 1 100%}
        .rg-ed button{flex:1 1 calc(50% - 5px)}
      }`;
    document.head.appendChild(s);
  }

  /* ---------- HTML ---------- */
  /* Horario corto para el cuadro compacto: «07–19», «22:30–07 (+1)». La etiqueta accesible conserva el texto completo. */
  const horaCorta=t=>String(t||'').replace(/^0?(\d{1,2}):00$/,(m,h)=>String(h).padStart(2,'0'));
  const textoCorto=(i,f)=>(i&&f)?(horaCorta(i)+'–'+horaCorta(f)+(cruzaMedianoche(i,f)?' (+1)':'')):'';
  function htmlCelda(cfg,fila,fi,d){
    const c=(fila.celdas||[])[cfg.fusion?0:d]||{};
    const v=c.valor||'';
    const clase=claseDe(cfg,v),hor=conHoras(cfg,v)?textoHorario(c.inicio,c.fin):'';
    const horVis=cfg.compacto&&hor?textoCorto(c.inicio,c.fin):hor;
    const s=est(cfg.id),sel=s.sel&&String(s.sel.f)===String(fila.id)&&s.sel.d===d;
    const nombreEtq=etiquetaDe(cfg,v);
    const etiqueta=`${fila.nombre}, ${rotuloDia(cfg,d)}: ${nombreEtq}${hor?' '+hor:''}`;
    return `<td role="gridcell" class="rg-c rg-${esc(clase)}${cfg.fusion?' rg-fusion':''}${sel?' rg-sel':''}" ${cfg.fusion?'colspan="7"':''} data-rg-f="${esc(fila.id)}" data-rg-d="${d}" tabindex="${sel?0:-1}" aria-selected="${sel?'true':'false'}" aria-label="${esc(etiqueta)}"><b>${esc(nombreEtq)}</b>${hor?`<span>${esc(horVis)}</span>`:''}</td>`;
  }
  function htmlEditor(id){
    const cfg=CFG[id];if(!cfg)return '';
    const s=est(id);
    if(!s.sel||!s.draft){
      return `<div class="rg-ayuda">Selecciona una celda para editarla · Enter o F2 abre el editor · Esc cancela · Tab recorre los controles</div>`;
    }
    const fila=filaDe(cfg,s.sel.f);if(!fila)return '';
    const dr=s.draft,dirty=sucio(s),dis=cfg.bloqueado?'disabled':'';
    const opciones=(cfg.catalogo||[]).map(c=>`<option value="${esc(c.valor)}" ${dr.turno===c.valor?'selected':''}>${esc(c.etq||c.valor)}</option>`).join('');
    const horas=conHoras(cfg,dr.turno);
    const extras=(cfg.extras||[]).map(x=>`<label class="rg-ancho"><span>${esc(x.etq)}</span><select data-rg-extra="${esc(x.clave)}" ${dis}>${(x.opciones||[]).map(o=>`<option ${String((dr.extra||{})[x.clave])===String(o)?'selected':''}>${esc(o)}</option>`).join('')}</select></label>`).join('');
    const acciones=(cfg.accionesFila||[]).map((a,i)=>`<button type="button" data-rg-accion="${i}" ${dis}>${esc(a.etq)}</button>`).join('');
    const rapidos=(cfg.rapidos||[]).length?`<div class="rg-rapidos" role="group" aria-label="Asignar con un toque">${cfg.rapidos.map((x,i)=>{
      const actual=s.base&&s.base.turno===x.valor&&(!conHoras(cfg,x.valor)||(s.base.inicio===x.inicio&&s.base.fin===x.fin));
      return `<button type="button" class="rg-${esc(claseDe(cfg,x.valor))}${actual?' rg-actual':''}" data-rg-rapido="${i}" ${dis}>${esc(x.etq)}</button>`;}).join('')}</div>`:'';
    const ultimoDia=(cfg.dias||[]).length-1;
    const repetir=cfg.repetir&&!cfg.fusion&&s.sel.d<ultimoDia?`<button type="button" data-rg-repetir ${dis} title="Copia esta asignación en los días siguientes de la misma fila">Repetir hasta el ${esc(String((diaDe(cfg,ultimoDia).largo||'domingo')).split(' ')[0])}</button>`:'';
    return `<div class="rg-ed-fila">
      <div class="rg-ed-tit">Celda seleccionada: <b>${esc(fila.nombre)}</b> · ${esc(rotuloDia(cfg,s.sel.d))}</div>
      ${rapidos}
      <label><span>Turno</span><select data-rg-turno ${dis} aria-label="Turno de ${esc(fila.nombre)}">${opciones}</select></label>
      <label data-rg-horas ${horas?'':'hidden'}><span>Inicio</span><input type="time" data-rg-inicio value="${esc(dr.inicio)}" ${dis}></label>
      <label data-rg-horas ${horas?'':'hidden'}><span>Fin</span><input type="time" data-rg-fin value="${esc(dr.fin)}" ${dis}></label>
      ${horas?((itemCat(cfg,dr.turno)||{}).atajos||[]).map((x,i)=>`<button type="button" data-rg-atajo="${i}" title="Pone ${esc(x.inicio)}–${esc(x.fin)}" ${dis}>${esc(x.etq)}</button>`).join(''):''}
      ${extras}
      <button type="button" class="rg-aplicar" data-rg-aplicar ${dis}>Aplicar</button>
      <button type="button" data-rg-cancelar ${dirty?'':'hidden'}>Cancelar</button>
      ${repetir}
      ${acciones}
      <div class="rg-msg ${esc(s.msgTipo)}" data-rg-msg role="${s.msgTipo==='error'?'alert':'status'}">${esc(cfg.bloqueado?(cfg.mensajeBloqueo||'La semana está cerrada: no se puede editar.'):(s.msg||''))}</div>
    </div>`;
  }
  function html(cfg){
    estilos();
    CFG[cfg.id]=cfg;
    const s=est(cfg.id);
    // La selección solo vale si la fila sigue existiendo (cambió la semana, el listado, etc.).
    if(s.sel&&!filaDe(cfg,s.sel.f)){s.sel=null;s.draft=null;s.base=null;}
    if(s.sel&&s.base){const nueva=valorCelda(cfg,s.sel.f,s.sel.d);if(!sucio(s)){s.base=clon(nueva);s.draft=clon(nueva);}}
    const usados=new Set();(cfg.filas||[]).forEach(f=>(f.celdas||[]).forEach(c=>c&&c.valor&&usados.add(c.valor)));
    const leyenda=(cfg.catalogo||[]).map(c=>`<span><i class="rg-${esc(c.clase||'otro')}"></i>${esc(c.etq||c.valor)}</span>`).join('');
    const cab=cfg.fusion
      ?`<th scope="colgroup" colspan="7">${esc(cfg.fusion.titulo||'TURNO DE LA SEMANA')}<small>${esc((cfg.dias[0]||{}).corta||'')} – ${esc((cfg.dias[6]||{}).corta||'')}</small></th>`
      :(cfg.dias||[]).map(d=>`<th scope="col" class="${d.hoy?'rg-hoy':''}">${esc(d.etq)}<small>${esc(d.corta)}</small></th>`).join('');
    const tot=!!cfg.colTotal;
    const celdaTot=fila=>{const t=fila.total||{};return `<td class="rg-tot"><b>${esc(t.principal||'—')}</b>${t.sub?`<span>${esc(t.sub)}</span>`:''}</td>`;};
    const filas=(cfg.filas||[]).map((fila,fi)=>`<tr data-rg-fila="${esc(fila.id)}">
      <td class="rg-n">${fi+1}</td>
      <th scope="row" class="rg-p"><strong>${esc(fila.nombre)}</strong><span>${esc(fila.sub||'')}</span></th>
      ${cfg.fusion?htmlCelda(cfg,fila,fi,0):(cfg.dias||[]).map((_,d)=>htmlCelda(cfg,fila,fi,d)).join('')}
      ${tot?celdaTot(fila):''}
    </tr>`).join('');
    const lineasPie=c=>((c&&c.lineas)||[]).map(l=>`<div class="${esc(l.clase||'')}">${esc(l.txt)}</div>`).join('');
    const pie=cfg.pie&&!cfg.fusion?`<tfoot><tr class="rg-pie"><td class="rg-n"></td><th scope="row" class="rg-p"><strong>${esc(cfg.pie.titulo||'')}</strong><span>${esc(cfg.pie.sub||'')}</span></th>
      ${(cfg.dias||[]).map((_,d)=>`<td class="rg-pie-c">${lineasPie((cfg.pie.celdas||[])[d])}</td>`).join('')}${tot?'<td class="rg-tot"></td>':''}</tr></tfoot>`:'';
    const pinOn=s.pincel!=null&&(cfg.rapidos||[])[s.pincel]&&!cfg.bloqueado;
    if(s.pincel!=null&&!pinOn)s.pincel=null;
    const pinbar=(cfg.rapidos||[]).length&&!cfg.fusion?`<div class="rg-pinbar" role="toolbar" aria-label="Pintar turnos">
      <span class="rg-pin-l">PINTAR:</span>
      ${cfg.rapidos.map((x,i)=>`<button type="button" class="rg-chip rg-${esc(claseDe(cfg,x.valor))}" data-rg-pincel="${i}" aria-pressed="${s.pincel===i?'true':'false'}" ${cfg.bloqueado?'disabled':''}>${esc(x.etq)}</button>`).join('')}
      ${cfg.herramientas?`<span class="rg-herr">${cfg.herramientas}</span>`:''}
      ${pinOn?`<div class="rg-pin-ayuda" role="status">Pintando «${esc(cfg.rapidos[s.pincel].etq)}»: toca las celdas para asignarlo · vuelve a tocar el botón para dejar de pintar</div>`:''}
    </div>`:'';
    const movil=cfg.vistaMovil&&!cfg.fusion?`<div class="rg-movil">${(cfg.dias||[]).map((dia,d)=>{
      const trabajan=[],descansan=[];
      (cfg.filas||[]).forEach(fila=>{const c=(fila.celdas||[])[d]||{};const it=itemCat(cfg,c.valor);(it&&it.horas?trabajan:descansan).push({fila,c});});
      const pc=cfg.pie&&(cfg.pie.celdas||[])[d],falta=pc&&(pc.lineas||[]).some(l=>l.clase==='falta');
      const item=({fila,c})=>{const sel=s.sel&&String(s.sel.f)===String(fila.id)&&s.sel.d===d;const h=conHoras(cfg,c.valor)?textoHorario(c.inicio,c.fin):'';
        return `<button type="button" class="rg-mi rg-${esc(claseDe(cfg,c.valor))}${sel?' rg-sel':''}" data-rg-f="${esc(fila.id)}" data-rg-d="${d}" data-rg-m="1" aria-label="${esc(fila.nombre+', '+rotuloDia(cfg,d)+': '+etiquetaDe(cfg,c.valor)+(h?' '+h:''))}"><b>${esc(fila.nombre)}</b><span>${esc(etiquetaDe(cfg,c.valor))}${h?'<br>'+esc(h):''}</span></button>`;};
      return `<div class="rg-md${dia.hoy?' rg-md-hoy':''}"><h4>${esc((dia.largo||dia.corta||'').replace(/^./,m=>m.toUpperCase()))}${dia.hoy?' · hoy':''} <small class="${falta?'falta':'ok'}">${falta?esc((pc.lineas||[]).filter(l=>l.clase==='falta').map(l=>l.txt).join(' · ')):'Cubierto'}</small></h4>
        ${trabajan.map(item).join('')||'<div class="rg-mdesc">Nadie trabaja este día.</div>'}
        ${descansan.length?`<details class="rg-mdesc"><summary>No trabajan (${descansan.length}): ${esc(descansan.map(x=>x.fila.nombre.split(' ')[0]).join(', '))}</summary>${descansan.map(item).join('')}</details>`:''}
      </div>`;}).join('')}</div>`:'';
    return `<div class="rg${cfg.compacto?' rg-compacto':''}${movil?' rg-con-movil':''}${pinOn?' rg-pincel-on':''}" data-rg-id="${esc(cfg.id)}">
      ${pinbar}
      <div class="rg-leyenda" aria-label="Leyenda de turnos">${leyenda}</div>
      ${movil}
      <div class="rg-scroll" data-rg-scroll tabindex="-1">
        <table class="rg-tabla" role="grid" aria-label="${esc(cfg.etiquetaTabla||'Rotación semanal')}">
          <thead><tr><th scope="col" class="rg-n">#</th><th scope="col" class="rg-p">${esc(cfg.col1||'PERSONA')}</th>${cab}${tot?`<th scope="col" class="rg-tot">${esc(cfg.colTotal)}</th>`:''}</tr></thead>
          <tbody>${filas}</tbody>
          ${pie}
        </table>
      </div>
      <div class="rg-editor rg-ed" data-rg-editor>${htmlEditor(cfg.id)}</div>
    </div>`;
  }

  /* ---------- DOM ---------- */
  const raiz=id=>document.querySelector(`.rg[data-rg-id="${CSS.escape(id)}"]`);
  const celdaEl=(id,f,d)=>{const r=raiz(id);if(!r)return null;const ts=[...r.querySelectorAll('[data-rg-f]')].filter(e=>e.dataset.rgF===String(f)&&Number(e.dataset.rgD)===d);return ts.find(e=>e.offsetParent!==null)||ts[0]||null;};
  function pintarEditor(id){const r=raiz(id);if(!r)return;const e=r.querySelector('[data-rg-editor]');if(e)e.innerHTML=htmlEditor(id);}
  function pintarSeleccion(id){
    const r=raiz(id);if(!r)return;const s=est(id);
    r.querySelectorAll('[data-rg-f]').forEach(e=>{
      const sel=!!s.sel&&e.dataset.rgF===String(s.sel.f)&&Number(e.dataset.rgD)===s.sel.d;
      e.classList.toggle('rg-sel',sel);e.setAttribute('aria-selected',sel?'true':'false');e.tabIndex=sel?0:-1;
    });
  }

  /* Mantiene visible la celda activa: el navegador no descuenta las columnas ni el encabezado fijos al enfocarla. */
  function asegurarVisible(id,el){
    const r=raiz(id),sc=r&&r.querySelector('[data-rg-scroll]');if(!sc||!el)return;
    const sr=sc.getBoundingClientRect(),er=el.getBoundingClientRect();
    const p=sc.querySelector('thead .rg-p'),th=sc.querySelector('thead');
    const izq=p?p.getBoundingClientRect().right:sr.left,sup=th?th.getBoundingClientRect().bottom:sr.top;
    if(er.left<izq)sc.scrollLeft-=(izq-er.left)+2;else if(er.right>sr.right)sc.scrollLeft+=(er.right-sr.right)+2;
    if(er.top<sup)sc.scrollTop-=(sup-er.top)+2;else if(er.bottom>sr.bottom)sc.scrollTop+=(er.bottom-sr.bottom)+2;
    const s=est(id);s.scrollX=sc.scrollLeft;s.scrollY=sc.scrollTop;
  }

  /* ---------- operaciones ---------- */
  function resolverPendientes(id){
    const s=est(id),cfg=CFG[id];
    if(!sucio(s))return true;
    const fila=cfg&&s.sel?filaDe(cfg,s.sel.f):null;
    const aplicarlos=confirm(`Hay cambios sin aplicar en la celda de ${fila?fila.nombre:'la selección'}.\n\nAceptar: aplicarlos\nCancelar: descartarlos`);
    if(aplicarlos)return aplicar(id,true);
    s.draft=clon(s.base);return true;
  }
  function seleccionar(id,f,d,foco){
    const cfg=CFG[id];if(!cfg)return;
    const s=est(id);d=cfg.fusion?0:d;
    if(s.sel&&String(s.sel.f)===String(f)&&s.sel.d===d){if(foco){const e=celdaEl(id,f,d);if(e){e.focus({preventScroll:true});asegurarVisible(id,e);}}return;}
    if(!resolverPendientes(id))return;   // si no se pudo aplicar, no se cambia de celda
    const v=valorCelda(cfg,f,d);if(!v)return;
    s.sel={f:String(f),d};s.base=clon(v);s.draft=clon(v);s.msg='';s.msgTipo='';
    pintarSeleccion(id);pintarEditor(id);
    if(foco){const e=celdaEl(id,f,d);if(e){e.focus({preventScroll:true});asegurarVisible(id,e);}}
  }
  function mover(id,df,dd){
    const cfg=CFG[id],s=est(id);if(!cfg||!s.sel)return;
    const filas=cfg.filas||[];let i=filas.findIndex(x=>String(x.id)===String(s.sel.f));
    let d=s.sel.d+dd;i+=df;
    if(cfg.fusion)d=0;
    i=Math.max(0,Math.min(filas.length-1,i));d=Math.max(0,Math.min((cfg.fusion?1:(cfg.dias||[]).length)-1,d));
    if(filas[i])seleccionar(id,filas[i].id,d,true);
  }
  function aplicar(id,silencioso){
    const cfg=CFG[id],s=est(id);if(!cfg||!s.sel||!s.draft)return false;
    if(cfg.bloqueado){s.msg=cfg.mensajeBloqueo||'La semana está cerrada.';s.msgTipo='error';pintarEditor(id);return false;}
    const dr=s.draft;
    if(!dr.turno){s.msg='Elige un turno.';s.msgTipo='error';pintarEditor(id);return false;}
    if(conHoras(cfg,dr.turno)){
      if(!dr.inicio||!dr.fin){s.msg='Indica la hora de inicio y de fin.';s.msgTipo='error';pintarEditor(id);return false;}
    }
    const fn=window[cfg.aplicar];
    if(typeof fn!=='function'){s.msg='No se pudo aplicar: falta la función de guardado.';s.msgTipo='error';pintarEditor(id);return false;}
    const antes=raiz(id)&&raiz(id).querySelector('[data-rg-scroll]');
    if(antes){s.scrollX=antes.scrollLeft;s.scrollY=antes.scrollTop;}
    let res;
    try{res=fn(s.sel.f,s.sel.d,{turno:dr.turno,inicio:conHoras(cfg,dr.turno)?dr.inicio:'',fin:conHoras(cfg,dr.turno)?dr.fin:'',extra:clon(dr.extra||{})});}
    catch(e){console.error('Rotación: error al aplicar',e);res={ok:false,error:'No se pudo guardar la asignación.'};}
    const ok=res===true||(res&&res.ok===true);
    if(!ok){
      // Fallo: no se muestra éxito y el borrador sigue disponible para corregir o reintentar.
      s.msg=(res&&res.error)||'No se pudo aplicar la asignación.';s.msgTipo='error';pintarEditor(id);return false;
    }
    s.base=clon(s.draft);   // lo aplicado pasa a ser el valor guardado: ya no hay cambios pendientes
    s.msg=silencioso?'':'Asignación aplicada.';s.msgTipo='ok';
    s.foco='celda';
    const rer=window[cfg.rerender];
    if(typeof rer==='function')rer();   // el módulo vuelve a dibujar y llama a activar(id)
    return true;
  }
  /* Asigna directamente un valor «rápido» (botón del editor o modo PINTAR) a una o varias celdas, con la misma función de guardado. */
  function asignarDirecto(id,celdas,x){
    const cfg=CFG[id],s=est(id);if(!cfg||!x)return false;
    if(cfg.bloqueado){s.msg=cfg.mensajeBloqueo||'La semana está cerrada.';s.msgTipo='error';pintarEditor(id);return false;}
    const fn=window[cfg.aplicar];if(typeof fn!=='function')return false;
    const sc=raiz(id)&&raiz(id).querySelector('[data-rg-scroll]');if(sc){s.scrollX=sc.scrollLeft;s.scrollY=sc.scrollTop;}
    let error='';
    for(const c of celdas){
      const v=valorCelda(cfg,c.f,c.d)||{extra:{}};
      const h=conHoras(cfg,x.valor);
      let res;
      try{res=fn(c.f,c.d,{turno:x.valor,inicio:h?(x.inicio||''):'',fin:h?(x.fin||''):'',extra:clon(x.extra||v.extra||{})});}
      catch(e){console.error('Rotación: error al aplicar',e);res={ok:false,error:'No se pudo guardar la asignación.'};}
      if(!(res===true||(res&&res.ok===true))){error=(res&&res.error)||'No se pudo aplicar la asignación.';break;}
    }
    // La celda seleccionada toma el valor nuevo como base (sin cambios pendientes).
    if(s.sel){const nv=Object.assign({},s.draft||{});if(!error&&celdas.some(c=>String(c.f)===String(s.sel.f)&&c.d===s.sel.d)){nv.turno=x.valor;nv.inicio=conHoras(cfg,x.valor)?x.inicio:'';nv.fin=conHoras(cfg,x.valor)?x.fin:'';s.base=clon(nv);s.draft=clon(nv);}}
    s.msg=error||(celdas.length>1?`Asignado en ${celdas.length} días.`:'Asignación aplicada.');s.msgTipo=error?'error':'ok';
    const rer=window[cfg.rerender];if(typeof rer==='function')rer();else pintarEditor(id);
    return !error;
  }
  function pintarCelda(id,f,d){
    const cfg=CFG[id],s=est(id);if(!cfg||s.pincel==null)return;
    const x=(cfg.rapidos||[])[s.pincel];if(!x)return;
    s.sel={f:String(f),d};const v=valorCelda(cfg,f,d);s.base=clon(v);s.draft=clon(v);
    s.foco=null;
    asignarDirecto(id,[{f:String(f),d}],x);
  }
  function repetir(id){
    const cfg=CFG[id],s=est(id);if(!cfg||!s.sel||!s.draft)return;
    if(sucio(s)&&!aplicar(id,true))return;
    const dr=s.base||s.draft,celdas=[];
    for(let d=s.sel.d+1;d<(cfg.dias||[]).length;d++)celdas.push({f:s.sel.f,d});
    if(!celdas.length)return;
    asignarDirecto(id,celdas,{valor:dr.turno,inicio:dr.inicio,fin:dr.fin,extra:dr.extra});
  }
  function cancelar(id){
    const s=est(id);if(!s.sel)return;
    s.draft=clon(s.base);s.msg='';s.msgTipo='';pintarEditor(id);
    const e=celdaEl(id,s.sel.f,s.sel.d);if(e)e.focus({preventScroll:true});
  }
  function limpiar(id){const s=est(id);s.sel=null;s.base=null;s.draft=null;s.msg='';s.msgTipo='';s.scrollX=0;s.scrollY=0;s.pincel=null;}

  /* Se llama justo después de asignar el HTML: devuelve scroll y foco, y muestra el mensaje del último «Aplicar». */
  function activar(id){
    const r=raiz(id);if(!r)return;
    const s=est(id),sc=r.querySelector('[data-rg-scroll]');
    if(sc){sc.scrollLeft=s.scrollX||0;sc.scrollTop=s.scrollY||0;}
    if(s.sel){pintarSeleccion(id);pintarEditor(id);}
    // Marca de la celda cuyo contenido cambió respecto de lo guardado: la decide el módulo (no se infiere aquí).
        if(s.foco==='celda'&&s.sel){const e=celdaEl(id,s.sel.f,s.sel.d);if(e)e.focus({preventScroll:true});}
    else if(s.ultimoFoco&&Date.now()-s.ultimoFoco.t<2000&&(!document.activeElement||document.activeElement===document.body)){
      // Un refresco remoto (otra persona guardó) reemplazó el HTML mientras se escribía en el editor: se devuelve el foco al mismo control.
      const c=raiz(id)&&raiz(id).querySelector(s.ultimoFoco.sel);if(c)c.focus({preventScroll:true});
    }
    s.foco=null;
  }

  /* ---------- eventos (una sola vez en el documento) ---------- */
  function idDe(el){const r=el&&el.closest&&el.closest('.rg[data-rg-id]');return r?r.dataset.rgId:null;}
  function enlazar(){
    if(window.__rgEnlazado)return;window.__rgEnlazado=true;
    document.addEventListener('click',e=>{
      const t=e.target;if(!t||!t.closest)return;
      const cel=t.closest('[data-rg-f]');
      if(cel){const id=idDe(cel);if(!id)return;
        if(est(id).pincel!=null&&CFG[id]&&!CFG[id].bloqueado){pintarCelda(id,cel.dataset.rgF,Number(cel.dataset.rgD));return;}
        seleccionar(id,cel.dataset.rgF,Number(cel.dataset.rgD),true);
        if(cel.dataset.rgM){const ed=raiz(id)&&raiz(id).querySelector('[data-rg-editor]');if(ed&&ed.scrollIntoView)ed.scrollIntoView({block:'nearest',behavior:'smooth'});}
        return;}
      const id=idDe(t);if(!id)return;
      const pc=t.closest('[data-rg-pincel]');
      if(pc){const s=est(id),i=Number(pc.dataset.rgPincel);
        if(s.pincel!==i&&!resolverPendientes(id))return;
        s.pincel=s.pincel===i?null:i;
        const rer=CFG[id]&&window[CFG[id].rerender];if(typeof rer==='function')rer();return;}
      const rp=t.closest('[data-rg-rapido]');
      if(rp){const s=est(id),cfg=CFG[id],x=cfg&&(cfg.rapidos||[])[Number(rp.dataset.rgRapido)];if(x&&s.sel){s.foco='celda';asignarDirecto(id,[{f:s.sel.f,d:s.sel.d}],x);}return;}
      if(t.closest('[data-rg-repetir]')){repetir(id);return;}
      if(t.closest('[data-rg-aplicar]')){aplicar(id);return;}
      if(t.closest('[data-rg-cancelar]')){cancelar(id);return;}
      // Atajo de horario del turno (p. ej. «12 h»): solo llena inicio y fin; se aplican con «Aplicar», como siempre.
      const at=t.closest('[data-rg-atajo]');
      if(at){const cfg=CFG[id],s=est(id);const x=cfg&&s.draft&&((itemCat(cfg,s.draft.turno)||{}).atajos||[])[Number(at.dataset.rgAtajo)];
        if(x){s.draft.inicio=x.inicio;s.draft.fin=x.fin;s.msg='';s.msgTipo='';pintarEditor(id);}return;}
      const ac=t.closest('[data-rg-accion]');
      if(ac){const cfg=CFG[id],s=est(id),a=cfg&&(cfg.accionesFila||[])[Number(ac.dataset.rgAccion)];if(a&&s.sel&&typeof window[a.fn]==='function'){window[a.fn](s.sel.f);}}
    });
    const cambio=e=>{
      const t=e.target;if(!t||!t.closest)return;const ed=t.closest('[data-rg-editor]');if(!ed)return;
      const id=idDe(ed),cfg=CFG[id],s=est(id);if(!cfg||!s.draft)return;
      if(t.matches('[data-rg-turno]')){
        s.draft.turno=t.value;
        const it=itemCat(cfg,t.value);
        // Al cambiar de turno se cargan los horarios base de ese turno (regla existente del módulo); se pueden ajustar antes de Aplicar.
        if(it&&it.horas){s.draft.inicio=(it.base&&it.base.inicio)||'';s.draft.fin=(it.base&&it.base.fin)||'';}else{s.draft.inicio='';s.draft.fin='';}
        s.msg='';s.msgTipo='';pintarEditor(id);const nt=ed.querySelector('[data-rg-turno]');if(nt)nt.focus();return;
      }
      if(t.matches('[data-rg-inicio]'))s.draft.inicio=t.value;
      else if(t.matches('[data-rg-fin]'))s.draft.fin=t.value;
      else if(t.matches('[data-rg-extra]')){s.draft.extra=s.draft.extra||{};s.draft.extra[t.dataset.rgExtra]=t.value;}
      else return;
      s.msg='';s.msgTipo='';
      const cancelarBtn=ed.querySelector('[data-rg-cancelar]');if(cancelarBtn)cancelarBtn.hidden=!sucio(s);
    };
    document.addEventListener('change',cambio);
    document.addEventListener('input',e=>{if(e.target&&e.target.matches&&e.target.matches('[data-rg-inicio],[data-rg-fin]'))cambio(e);});
    document.addEventListener('keydown',e=>{
      const t=e.target;if(!t||!t.closest)return;const id=idDe(t);if(!id)return;
      const cel=t.closest('[data-rg-f]'),ed=t.closest('[data-rg-editor]');
      if(e.key==='Escape'){const s=est(id);if(sucio(s)){e.preventDefault();cancelar(id);}
        else if(s.pincel!=null){e.preventDefault();s.pincel=null;const rer=CFG[id]&&window[CFG[id].rerender];if(typeof rer==='function')rer();}
        return;}
      if(cel){
        const dir={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];
        if(dir){e.preventDefault();
          const s=est(id);if(!s.sel||s.sel.f!==cel.dataset.rgF||s.sel.d!==Number(cel.dataset.rgD))seleccionar(id,cel.dataset.rgF,Number(cel.dataset.rgD),false);
          mover(id,dir[0],dir[1]);return;}
        if(e.key==='Enter'||e.key==='F2'){e.preventDefault();seleccionar(id,cel.dataset.rgF,Number(cel.dataset.rgD),false);const sel=raiz(id)&&raiz(id).querySelector('[data-rg-turno]');if(sel)sel.focus();return;}
        if(e.key===' '){e.preventDefault();seleccionar(id,cel.dataset.rgF,Number(cel.dataset.rgD),true);}
        return;
      }
      if(ed&&e.key==='Enter'&&t.matches('input[type="time"]')){e.preventDefault();aplicar(id);}
    });
        document.addEventListener('focusin',e=>{
      const t=e.target;if(!t||!t.closest)return;const ed=t.closest('[data-rg-editor]');if(!ed)return;
      const id=idDe(ed),sel=['[data-rg-turno]','[data-rg-inicio]','[data-rg-fin]'].find(q=>t.matches(q))||(t.dataset&&t.dataset.rgExtra?'[data-rg-extra="'+t.dataset.rgExtra+'"]':null);
      if(id&&sel)est(id).ultimoFoco={sel,t:Date.now()};
    });
    document.addEventListener('focusout',e=>{
      const t=e.target,n=e.relatedTarget;if(!t||!t.closest||!n)return;const id=idDe(t);
      if(id&&t.closest('[data-rg-editor]')&&!(n.closest&&n.closest('[data-rg-editor]')))est(id).ultimoFoco=null;
    });
    document.addEventListener('scroll',e=>{
      const t=e.target;if(!t||!t.matches||!t.matches('[data-rg-scroll]'))return;
      const id=idDe(t);if(id){const s=est(id);s.scrollX=t.scrollLeft;s.scrollY=t.scrollTop;}
    },true);
  }
  enlazar();

  window.glacialRotGrid={html,activar,limpiar,resolverPendientes,seleccionar,aplicar,cancelar,textoHorario,cruzaMedianoche,hayPendientes:id=>sucio(est(id)),textoCorto,estado:id=>est(id),cfg:id=>CFG[id]};
})();
