/* =============================================================
   HISTORIAL DE REGISTROS
   Parte del sistema GLACIAL — dividido a partir de app.js
   ============================================================= */

/* =========================================================
   HISTORIAL — REDISEÑO VISUAL
   1 fila = 1 registro real. No altera Firebase ni cálculos.
   ========================================================= */

function histEsc(v){
  return String(v ?? '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#039;');
}

function histCuadrosActivos(r){
  normalizarCuadros(r);
  const cuadros=Array.isArray(r.cuadros)?r.cuadros:[];
  // En el desglose del historial solo mostramos cuadros realmente utilizados.
  // normalizarCuadros() puede completar marca/presentación en cuadros vacíos,
  // por eso esos campos por sí solos NO significan que hubo producción.
  const activos=cuadros.filter(q=>{
    if(!q)return false;

    const programada=num(q.produccion?.programada);
    const efectiva=num(q.produccion?.efectiva);
    const tieneHoras=Boolean(String(q.horaInicio||'').trim() || String(q.horaFin||'').trim());
    const tieneParadas=(Array.isArray(q.paradasProgramadas)&&q.paradasProgramadas.length>0) ||
      (Array.isArray(q.paradasNoProgramadas)&&q.paradasNoProgramadas.length>0);
    const finalizado=String(q.estadoCuadro||'').toUpperCase()==='FINALIZADO';

    return programada>0 || efectiva>0 || tieneHoras || tieneParadas || finalizado;
  });
  if(activos.length)return activos;
  return [{
    marca:r.marca||'',
    presentacion:r.presentacion||'',
    lote:r.lote||'',
    produccion:r.produccion||{}
  }];
}

function histPresentacionNombre(r,q){
  const valor=q?.presentacion || r?.presentacion || '';
  if(typeof nombrePresentacionUI==='function'){
    try{return nombrePresentacionUI(r.linea,q?.marca||r.marca,valor)||valor||'—';}catch(e){}
  }
  return String(valor||'—').replaceAll('_',' ');
}

function histPresentaciones(r){
  return [...new Set(
    histCuadrosActivos(r)
      .map(q=>histPresentacionNombre(r,q))
      .filter(v=>v&&v!=='—')
  )];
}

/* Compatibilidad con llamadas anteriores del historial. */
function histAplicarFiltros(){
  const fecha=document.getElementById('hist-f-fecha');
  if(fecha)fecha.dispatchEvent(new Event('change',{bubbles:true}));
}

function histLimpiarFiltros(){
  document.getElementById('hist-f-limpiar')?.click();
}

function histEstadoTexto(r){
  return String(r.estadoRegistro||'FINALIZADO').replaceAll('_',' ');
}

function histDetallePresentaciones(r){
  const cuadros=histCuadrosActivos(r);
  if(!cuadros.length){
    return `<div class="hist-v2-detail-empty">Sin desglose de producción registrado.</div>`;
  }

  return `
    <div class="hist-v2-detail-grid">
      ${cuadros.map((q,i)=>`
        <div class="hist-v2-detail-card">
          <div class="hist-v2-detail-top">
            <span class="hist-v2-detail-number">${String(q.numero||i+1).padStart(2,'0')}</span>
            <div>
              <strong>${histEsc(q.marca||r.marca||'Sin marca')}</strong>
              <small>${histEsc(q.presentacion||r.presentacion||'Sin formato')}</small>
            </div>
          </div>
          <div class="hist-v2-detail-data">
            <span><small>Lote</small><b>${histEsc(q.lote||r.lote||'—')}</b></span>
            <span><small>Programada</small><b>${Math.round(num(q.produccion?.programada)).toLocaleString('es-PE')} UND</b></span>
            <span><small>Producida</small><b>${Math.round(num(q.produccion?.efectiva)).toLocaleString('es-PE')} UND</b></span>
          </div>
        </div>`).join('')}
    </div>`;
}

function histToggleDetalle(id,btn){
  const fila=document.getElementById(`hist-detalle-${id}`);
  if(!fila)return;
  const abrir=fila.hidden;
  fila.hidden=!abrir;
  if(btn){
    btn.classList.toggle('is-open',abrir);
    btn.setAttribute('aria-expanded',abrir?'true':'false');
  }
}

function histAbrirCalendario(){
  const input=document.getElementById('hist-f-fecha');
  if(!input)return;
  if(typeof input.showPicker==='function'){
    input.showPicker();
  }else{
    input.focus();
    input.click();
  }
}

function renderHistorialTab(){
  const c=document.getElementById('tab-content');

  const base=loadRecords()
    .filter(r=>r.linea===state.currentLine)
    .sort((a,b)=>(b.timestamp||'').localeCompare(a.timestamp||''));

  if(base.length===0){
    c.innerHTML=`
      <div class="panel">
        <div class="empty-state">
          <h4>Sin registros todavía</h4>
          <p>Los reportes que guardes en "Nuevo registro" para esta línea aparecerán aquí.</p>
        </div>
      </div>`;
    return;
  }

  const turnos=[...new Set(base.map(r=>r.turno).filter(Boolean))];
  const estados=[...new Set(base.map(histEstadoTexto).filter(Boolean))];
  const marcas=[...new Set(base.flatMap(r=>histMarcasRegistro(r)))].sort((a,b)=>a.localeCompare(b,'es'));

  c.innerHTML=`
    <section class="historial-produccion-page">
      <div class="hist-v2-head">
        <div>
          <span class="hist-v2-eyebrow">CONTROL DE PRODUCCIÓN</span>
          <h2>Historial de producción por línea</h2>
          <p>${histEsc(state.currentLine||'')} · Consulta de reportes registrados</p>
        </div>

        <div class="hist-v2-head-tools">
          <span class="hist-v2-count"><strong id="hist-v2-visible-count">${base.length}</strong><span>registros</span></span>
          ${window.glacialCorregirFechasNoche&&window.glacialCorregirFechasNoche.visible()?`<button type="button" class="btn btn-ghost" onclick="glacialCorregirFechasNoche.abrir()" title="Solo Administrador">🌙 Corregir fechas de la noche</button>`:''}
          ${window.glacialMigrarFotos&&window.glacialMigrarFotos.visible()?`<button type="button" class="btn btn-ghost" onclick="glacialMigrarFotos.abrir()" title="Solo Administrador">☁ Migrar fotos antiguas (${window.glacialMigrarFotos.total(window.glacialMigrarFotos.pendientes())})</button>`:''}

          <div class="hist-v2-quick-filters" aria-label="Filtros del historial">
            <div class="hist-v2-calendar-wrap">
              <input type="date" id="hist-f-fecha" class="hist-v2-date-input" aria-label="Filtrar por fecha">
              <button type="button" class="hist-v2-calendar-btn" id="hist-f-calendar" title="Escoger día" aria-label="Escoger día">📅</button>
            </div>

            <label class="hist-v2-rango"><span>Desde</span><input type="date" id="hist-f-desde" aria-label="Desde"></label>
            <label class="hist-v2-rango"><span>Hasta</span><input type="date" id="hist-f-hasta" aria-label="Hasta"></label>

            <select id="hist-f-turno" class="hist-v2-mini-select" aria-label="Filtrar por turno" title="Turno">
              <option value="">Turno: todos</option>
              ${turnos.map(v=>`<option value="${histEsc(v)}">${histEsc(v)}</option>`).join('')}
            </select>

            <select id="hist-f-estado" class="hist-v2-mini-select" aria-label="Filtrar por estado" title="Estado">
              <option value="">Estado: todos</option>
              ${estados.map(v=>`<option value="${histEsc(v)}">${histEsc(v)}</option>`).join('')}
            </select>

            <select id="hist-f-marca" class="hist-v2-mini-select" aria-label="Filtrar por marca" title="Marca">
              <option value="">Marca: todas</option>
              ${marcas.map(v=>`<option value="${histEsc(v)}">${histEsc(v)}</option>`).join('')}
            </select>

            <button type="button" class="hist-v2-clear-filter" id="hist-f-limpiar" title="Limpiar filtros" aria-label="Limpiar filtros">×</button>
            <button type="button" class="btn btn-primary btn-sm hist-v2-exportar" id="hist-f-exportar" title="Exporta exactamente lo filtrado">⬇ Exportar Excel</button>
          </div>
        </div>
      </div>

      <div class="hist-v2-active-date" id="hist-v2-active-date" hidden></div>
      <div class="hist-v2-resumen" id="hist-v2-resumen" role="status"></div>

      <div class="hist-v2-table-card">
        <div class="hist-v2-table-scroll">
          <table class="hist-v2-table">
            <thead>
              <tr>
                <th class="hist-v2-expand-col"></th>
                <th>Fecha</th>
                <th>Turno</th>
                <th>Estado</th>
                <th>Producción</th>
                <th>OEE</th>
                <th>Evidencias</th>
                <th>Registrado por</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="hist-v2-body">
              ${base.map(r=>{
                normalizarCuadros(r);
                const d=calcDerived(r);
                const evidencias=Array.isArray(r.evidenciasPT)?r.evidenciasPT:[];
                const estado=histEstadoTexto(r);

                return `
                  <tr class="hist-v2-row"
                      data-id="${histEsc(r.id)}"
                      data-fecha="${histEsc(r.fecha)}"
                      data-turno="${histEsc(r.turno)}"
                      data-estado="${histEsc(estado)}"
                      data-marcas="${histEsc(histMarcasRegistro(r).join('|'))}"
                      data-producido="${Math.round(num(d.efectiva ?? r.produccion?.efectiva))}">
                    <td>
                      <button type="button" class="hist-v2-expand" aria-expanded="false" title="Ver marcas y formatos producidos" onclick="event.stopPropagation();histToggleDetalle('${r.id}',this)">›</button>
                    </td>
                    <td><strong class="hist-v2-date">${histEsc(r.fecha)}</strong></td>
                    <td><span class="hist-v2-shift">${histEsc(r.turno||'—')}</span></td>
                    <td><span class="reporte-estado-badge ${(r.estadoRegistro||'FINALIZADO').toLowerCase()}">${histEsc(estado)}</span></td>
                    <td><strong class="hist-v2-production">${Math.round(num(d.efectiva ?? r.produccion?.efectiva)).toLocaleString('es-PE')}</strong><small class="hist-v2-unit"> UND</small>${window.glacialPaletasAReporte?'<br>'+window.glacialPaletasAReporte.htmlHistorial(r):''}</td>
                    <td><span class="badge ${badgeClass(d.oee)}">${pct(d.oee)}</span></td>
                    <td>
                      ${evidencias.length
                        ? `<button type="button" class="hist-v2-evidence has-files" onclick="event.stopPropagation();verEvidenciasPTHistorial('${r.id}')">📷 ${evidencias.length} archivo${evidencias.length===1?'':'s'}</button>`
                        : `<span class="hist-v2-evidence no-files">● Sin archivos</span>`}
                    </td>
                    <td><span class="hist-v2-user">${histEsc(r.registradoPor||'—')}</span></td>
                    <td>
                      <div class="hist-actions hist-v2-actions">
                        <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();verReporteHistorial('${r.id}')">👁 Ver reporte</button>
                        <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();vergraficosHistorial('${r.id}')">📊 Gráficos</button>
                        ${r.estadoRegistro==='REABIERTO'
                          ? `<button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();cargarReporteParaCorreccion('${r.id}')">✏️ Continuar</button>`
                          : (r.estadoRegistro||'FINALIZADO')!=='FINALIZADO' && typeof usuarioPuedeEditarReporteAbierto==='function' && usuarioPuedeEditarReporteAbierto(r)
                            ? `<button class="btn btn-ghost btn-sm" title="Editar este reporte sin finalizarlo" onclick="event.stopPropagation();cargarReporteParaCorreccion('${r.id}')">✏️ Editar</button>`
                            : ''}
                        ${r.estadoRegistro==='FINALIZADO' && typeof usuarioPuedeReabrirReporte==='function' && usuarioPuedeReabrirReporte()
                          ? `<button class="btn btn-ghost btn-sm" title="Reabrir reporte" onclick="event.stopPropagation();reabrirReporteProduccion('${r.id}')">🔓</button>`
                          : ''}
                        <button class="row-del" title="Eliminar" onclick="event.stopPropagation();deleteRecord('${r.id}')">✕</button>
                      </div>
                    </td>
                  </tr>
                  <tr id="hist-detalle-${r.id}" class="hist-v2-detail-row" hidden>
                    <td colspan="9">
                      <div class="hist-v2-detail-wrap">
                        <div class="hist-v2-detail-heading">
                          <strong>Marcas / formatos producidos</strong>
                          <span>Desglose real del registro seleccionado.</span>
                        </div>
                        ${histDetallePresentaciones(r)}
                      </div>
                    </td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>

          <div class="hist-v2-no-results" id="hist-v2-no-results" hidden>
            No hay registros que coincidan con los filtros seleccionados.
          </div>
        </div>
      </div>
    </section>`;

  const aplicar=()=>{
    const fecha=document.getElementById('hist-f-fecha')?.value||'';
    const turno=document.getElementById('hist-f-turno')?.value||'';
    const estado=document.getElementById('hist-f-estado')?.value||'';
    const desde=document.getElementById('hist-f-desde')?.value||'';
    const hasta=document.getElementById('hist-f-hasta')?.value||'';
    const marca=document.getElementById('hist-f-marca')?.value||'';
    let visibles=0,producido=0;

    document.querySelectorAll('.hist-v2-row').forEach(row=>{
      const ok=histFilaPasaFiltros(row.dataset,{fecha,turno,estado,desde,hasta,marca});
      if(ok)producido+=num(row.dataset.producido);

      row.hidden=!ok;

      const detalle=row.nextElementSibling;
      if(detalle?.classList.contains('hist-v2-detail-row')&&!ok){
        detalle.hidden=true;
        row.querySelector('.hist-v2-expand')?.classList.remove('is-open');
        row.querySelector('.hist-v2-expand')?.setAttribute('aria-expanded','false');
      }

      if(ok)visibles++;
    });

    const vacio=document.getElementById('hist-v2-no-results');
    if(vacio)vacio.hidden=visibles!==0;

    const contador=document.getElementById('hist-v2-visible-count');
    if(contador)contador.textContent=visibles;
    const resumen=document.getElementById('hist-v2-resumen');
    if(resumen)resumen.textContent=`${visibles} reporte${visibles===1?'':'s'} · ${Math.round(producido).toLocaleString('es-PE')} UND producidas${desde||hasta||marca||fecha||turno||estado?' (filtrado)':''} · se exporta exactamente lo que se ve`;

    const fechaActiva=document.getElementById('hist-v2-active-date');
    if(fechaActiva){
      if(fecha){
        const [y,m,d]=fecha.split('-');
        fechaActiva.innerHTML=`<span>📅 ${d}/${m}/${y}</span><button type="button" id="hist-f-quitar-fecha" aria-label="Quitar filtro de fecha">×</button>`;
        fechaActiva.hidden=false;
        document.getElementById('hist-f-quitar-fecha')?.addEventListener('click',()=>{
          const input=document.getElementById('hist-f-fecha');
          if(input)input.value='';
          aplicar();
        });
      }else{
        fechaActiva.hidden=true;
        fechaActiva.innerHTML='';
      }
    }
  };

  document.getElementById('hist-f-calendar')?.addEventListener('click',histAbrirCalendario);
  document.getElementById('hist-f-fecha')?.addEventListener('change',aplicar);
  document.getElementById('hist-f-turno')?.addEventListener('change',aplicar);
  document.getElementById('hist-f-estado')?.addEventListener('change',aplicar);
  ['hist-f-desde','hist-f-hasta','hist-f-marca'].forEach(id=>document.getElementById(id)?.addEventListener('change',aplicar));
  document.getElementById('hist-f-limpiar')?.addEventListener('click',()=>{
    ['hist-f-fecha','hist-f-turno','hist-f-estado','hist-f-desde','hist-f-hasta','hist-f-marca'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
    aplicar();
  });
  document.getElementById('hist-f-exportar')?.addEventListener('click',()=>{
    const ids=[...document.querySelectorAll('.hist-v2-row')].filter(r=>!r.hidden).map(r=>r.dataset.id);
    const porId=new Map(base.map(r=>[r.id,r]));
    histExportarExcel(ids.map(id=>porId.get(id)).filter(Boolean),{marca:document.getElementById('hist-f-marca')?.value||''});
  });
  aplicar();
}

/* =========================================================
   FILTROS Y EXPORTACIÓN (auditoría, punto 4 · parte 4)
   ========================================================= */
/* Marcas producidas en el reporte (solo las de cuadros en uso). */
function histMarcasRegistro(r){
  return [...new Set(histCuadrosActivos(r).map(q=>String(q.marca||'').trim()).filter(Boolean))];
}
/* ¿La fila pasa los filtros? f = {fecha (un día), turno, estado, desde, hasta (AAAA-MM-DD), marca}. Puro. */
function histFilaPasaFiltros(ds,f){
  const fecha=String(ds.fecha||'').slice(0,10);
  const marcas=String(ds.marcas||'').split('|').filter(Boolean);
  return (!f.fecha||fecha===f.fecha) &&
    (!f.desde||fecha>=f.desde) && (!f.hasta||fecha<=f.hasta) &&
    (!f.turno||ds.turno===f.turno) && (!f.estado||ds.estado===f.estado) &&
    (!f.marca||marcas.includes(f.marca));
}
/* Filas del Excel: una por producción (cuadro) de cada reporte. Con filtro de marca, solo esa marca. Puro. */
const HIST_COLUMNAS_EXCEL=['Fecha','Turno','Línea','Estado','Producción n.º','Marca','Presentación','Lote','Hora inicio','Hora fin','Programada (UND)','Efectiva (UND)','Paradas prog. (min)','Paradas no prog. (min)','Registrado por','Finalizado por'];
function histFilasExcel(registros,{marca}={}){
  const filas=[];
  (registros||[]).forEach(r=>{
    histCuadrosActivos(r).forEach((q,i)=>{
      if(marca&&String(q.marca||'').trim()!==marca)return;
      const min=l=>(Array.isArray(l)?l:[]).filter(p=>p&&!p.eliminada).reduce((a,p)=>a+num(p.tiempoMin),0);
      filas.push([r.fecha||'',r.turno||'',r.linea||'',histEstadoTexto(r),num(q.numero)||i+1,q.marca||r.marca||'',histPresentacionNombre(r,q),q.lote||r.lote||'',
        q.horaInicio||'',q.horaFin||'',Math.round(num(q.produccion?.programada)),Math.round(num(q.produccion?.efectiva)),
        Math.round(min(q.paradasProgramadas)),Math.round(min(q.paradasNoProgramadas)),r.registradoPor||'',r.finalizadoPor||'']);
    });
  });
  return filas;
}
async function histExportarExcel(registros,{marca}={}){
  const filas=histFilasExcel(registros,{marca});
  if(!filas.length){alert('No hay reportes para exportar con estos filtros.');return;}
  try{
    const ExcelJS=typeof cargarScriptExterno==='function'?await cargarScriptExterno('https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js','ExcelJS'):window.ExcelJS;
    if(!ExcelJS)throw new Error('No se pudo cargar la librería de Excel.');
    const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Historial',{views:[{state:'frozen',ySplit:3}]});
    ws.addRow([`GLACIAL · Historial de producción · ${state.currentLine||''}`]).font={bold:true,size:14};
    ws.addRow([`${registros.length} reportes · ${filas.length} producciones${marca?' · marca '+marca:''} · generado ${new Date().toLocaleString('es-PE')}`]);
    const cab=ws.addRow(HIST_COLUMNAS_EXCEL);cab.font={bold:true,color:{argb:'FFFFFFFF'}};
    cab.eachCell(c=>{c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF0B2A4A'}};c.alignment={vertical:'middle',wrapText:true};});
    filas.forEach(f=>ws.addRow(f));
    const tot=ws.addRow(['Total','','','','','','','','','',filas.reduce((a,f)=>a+f[10],0),filas.reduce((a,f)=>a+f[11],0),filas.reduce((a,f)=>a+f[12],0),filas.reduce((a,f)=>a+f[13],0)]);
    tot.font={bold:true};
    [12,11,8,14,10,18,26,10,10,10,14,14,14,14,20,20].forEach((w,i)=>{ws.getColumn(i+1).width=w;});
    ws.autoFilter={from:{row:3,column:1},to:{row:3,column:HIST_COLUMNAS_EXCEL.length}};
    const buf=await wb.xlsx.writeBuffer();
    const blob=new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download=`Historial-${state.currentLine||'linea'}${marca?'-'+marca.replace(/[^A-Za-z0-9]+/g,'_'):''}.xlsx`;
    document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
  }catch(e){alert('No se pudo generar el Excel: '+((e&&e.message)||e));}
}


/* =========================================================
   VER EVIDENCIAS PT
   ========================================================= */

function verEvidenciasPTHistorial(id){

  const record =
    loadRecords().find(
      r => r.id === id
    );


  if(!record){

    alert(
      'No se encontró el registro.'
    );

    return;

  }


  const evidencias =
    Array.isArray(
      record.evidenciasPT
    )
      ? record.evidenciasPT
      : [];


  if(!evidencias.length){

    alert(
      'Este registro no tiene fotografías de las Hojas de Producto Terminado.'
    );

    return;

  }


  const existente =
    document.getElementById(
      'modal-evidencias-pt'
    );


  if(existente){

    existente.remove();

  }


  const modal =
    document.createElement(
      'div'
    );


  modal.id =
    'modal-evidencias-pt';


  modal.innerHTML = `

    <div
      onclick="cerrarModalEvidenciasPT(event)"
      style="
        position:fixed;
        inset:0;
        z-index:99999;
        background:rgba(0,0,0,.72);
        display:flex;
        align-items:center;
        justify-content:center;
        padding:20px;
        box-sizing:border-box;
      "
    >

      <div
        onclick="event.stopPropagation();"
        style="
          width:min(1000px,96vw);
          max-height:90vh;
          overflow:auto;
          background:#fff;
          border-radius:10px;
          box-shadow:0 20px 60px rgba(0,0,0,.35);
        "
      >

        <div
          style="
            display:flex;
            align-items:center;
            justify-content:space-between;
            gap:15px;
            padding:16px 18px;
            border-bottom:1px solid #D7DBD4;
          "
        >

          <div>

            <div
              style="
                font-size:17px;
                font-weight:700;
                color:#033350;
              "
            >
              📷 Hojas de Producto Terminado
            </div>

            <div
              style="
                margin-top:3px;
                font-size:12px;
                color:#6B7780;
              "
            >
              ${record.fecha || '—'}
              ·
              ${record.linea || '—'}
              ·
              ${record.turno || '—'}
            </div>

          </div>


          <button
            type="button"
            onclick="cerrarModalEvidenciasPT()"
            style="
              width:34px;
              height:34px;
              border:0;
              border-radius:50%;
              background:#F1F3F4;
              color:#333;
              cursor:pointer;
              font-size:18px;
              font-weight:700;
            "
            title="Cerrar"
          >
            ✕
          </button>

        </div>


        <div
          style="
            padding:18px;
          "
        >

          <div
            style="
              margin-bottom:14px;
              font-size:13px;
              color:#59656D;
            "
          >
            ${evidencias.length}
            archivo${evidencias.length === 1 ? '' : 's'}
            adjunto${evidencias.length === 1 ? '' : 's'}
          </div>


          <div
            style="
              display:grid;
              grid-template-columns:
                repeat(
                  auto-fill,
                  minmax(220px,1fr)
                );
              gap:14px;
            "
          >

            ${

              evidencias.map(

                (foto,index) => {

                  const url =
                    foto.url || '';


                  const nombre =
                    foto.nombre ||
                    `Fotografía ${index + 1}`;


                  return `

                    <div
                      style="
                        border:1px solid #D7DBD4;
                        border-radius:8px;
                        overflow:hidden;
                        background:#F7F9FA;
                      "
                    >

                      <a
                        ${histFotoEnlace(url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onclick="event.stopPropagation();"
                        style="
                          display:block;
                          text-decoration:none;
                        "
                      >

                        <img
                          ${histFotoImg(url)}
                          alt="${escapeHtmlPTHistorial(nombre)}"
                          style="
                            display:block;
                            width:100%;
                            height:180px;
                            object-fit:cover;
                            background:#eee;
                          "
                        >

                      </a>


                      <div
                        style="
                          padding:9px;
                        "
                      >

                        <div
                          style="
                            font-size:12px;
                            font-weight:600;
                            color:#34424B;
                            white-space:nowrap;
                            overflow:hidden;
                            text-overflow:ellipsis;
                          "
                          title="${escapeHtmlPTHistorial(nombre)}"
                        >
                          ${escapeHtmlPTHistorial(nombre)}
                        </div>


                        <a
                          ${histFotoEnlace(url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onclick="event.stopPropagation();"
                          style="
                            display:inline-block;
                            margin-top:7px;
                            color:#0877A6;
                            font-size:12px;
                            font-weight:600;
                            text-decoration:none;
                          "
                        >
                          🔍 Ver imagen
                        </a>

                      </div>

                    </div>

                  `;

                }

              ).join('')

            }

          </div>

        </div>

      </div>

    </div>

  `;


  document.body.appendChild(
    modal
  );

}


/* Fotos guardadas en Supabase Storage (privadas): se muestran con un enlace firmado (06b-fotos-supabase.js). Las de Cloudinary (https) igual que siempre. */
function histFotoEnlace(url){
  return window.glacialFotos ? window.glacialFotos.atributosEnlace(url) : `href="${escapeHtmlPTHistorial(url)}"`;
}
function histFotoImg(url){
  return window.glacialFotos ? window.glacialFotos.atributosImg(url) : `src="${escapeHtmlPTHistorial(url)}"`;
}

function escapeHtmlPTHistorial(value){

  return String(value ?? '')
    .replace(
      /&/g,
      '&amp;'
    )
    .replace(
      /</g,
      '&lt;'
    )
    .replace(
      />/g,
      '&gt;'
    )
    .replace(
      /"/g,
      '&quot;'
    )
    .replace(
      /'/g,
      '&#039;'
    );

}


function cerrarModalEvidenciasPT(event){

  if(
    event &&
    event.target !== event.currentTarget
  ){

    return;

  }


  const modal =
    document.getElementById(
      'modal-evidencias-pt'
    );


  if(modal){

    modal.remove();

  }

}


/* =========================================================
   ELIMINAR REGISTRO
   ========================================================= */

/* Eliminar un reporte (auditoría 2026-11-05, punto 2): pide el motivo, deja una CONSTANCIA con quién, cuándo, por qué y una copia del
   reporte (colección auditoriaRegistros: se puede recuperar), espera a que el servidor confirme y borra el borrador de ese turno.
   Antes un clic en ✕ lo borraba sin preguntar, sin esperar el resultado y sin dejar rastro. */
async function deleteRecord(id){

  if(!tienePermiso('eliminarRegistros')){
    alert('No tienes permiso para eliminar registros.');
    return;
  }
  if(typeof puedeEscribirRegistro==='function' && !puedeEscribirRegistro()){
    alert('Estás en modo VISUALIZAR (solo consulta): no se puede eliminar.');
    return;
  }

  const r=loadRecords().find(x=>x && x.id===id);
  if(!r) return;

  const estado=r.estadoRegistro==='FINALIZADO'?'FINALIZADO':(r.estadoRegistro==='REABIERTO'?'REABIERTO':'EN REGISTRO');
  const fecha=String(r.fecha||'').split('-').reverse().join('/');
  const motivo=prompt(
    `¿Eliminar el reporte de ${r.linea} del ${fecha} (${r.turno||''}, ${estado})?\n\n`+
    'Escribe el motivo (mínimo 5 caracteres). Queda una constancia con una copia del reporte y se puede recuperar.'
  );
  if(motivo===null) return;
  if(String(motivo).trim().length<5){
    alert('Indica el motivo (mínimo 5 caracteres). No se eliminó nada.');
    return;
  }

  // 1) Constancia primero: si no se puede dejar, no se elimina.
  try{
    const u=typeof firebase!=='undefined'&&firebase.auth?firebase.auth().currentUser:null;
    await db.collection('auditoriaRegistros').doc('elim_'+id+'_'+Date.now()).set({
      accion:'ELIMINAR',registroId:id,linea:r.linea||'',fecha:r.fecha||'',turno:r.turno||'',estadoRegistro:r.estadoRegistro||'',
      motivo:String(motivo).trim().slice(0,300),
      uid:u?u.uid:'',usuario:state.user?.nombre||state.user?.username||'',
      timestamp:firebase.firestore.FieldValue.serverTimestamp(),
      copia:JSON.parse(JSON.stringify(r))
    });
  }catch(e){
    console.error('No se pudo dejar la constancia de eliminación:',e);
    alert('No se pudo dejar la constancia de la eliminación, así que el reporte NO se eliminó.\n\n'+((e&&e.message)||e));
    return;
  }

  // 2) Eliminar y esperar el resultado.
  const ok=await saveRecords(loadRecords().filter(x=>x.id!==id));
  if(ok===false){
    alert('El servidor no eliminó el reporte (sigue en el Historial). Inténtalo de nuevo en un momento.');
    renderHistorialTab();
    return;
  }

  // 3) Su borrador ya no sirve (si quedara, al abrir la línea lo traería de vuelta).
  if(typeof eliminarBorradorNuevoRegistro==='function'){
    try{ eliminarBorradorNuevoRegistro(r.linea,{fecha:r.fecha,turno:r.turno}); }catch(_){ /* sin borradores */ }
  }

  renderHistorialTab();

}


/* =========================================================
   VER REGISTRO
   ========================================================= */

function vergraficosHistorial(id){
  state.viewingRecordId=id;
  state.currentTab='graficos';
  renderMain();
}

function viewRecord(id){
  verReporteHistorial(id);
}


function personalHistorialCompleto(r){
  const fuentes=[
    r?.personal,
    r?.personalLinea,
    r?.personalTurno,
    r?.personalRegistrado,
    r?.equipo
  ];

  const lista=[];
  const vistos=new Set();

  fuentes.forEach(fuente=>{
    if(!Array.isArray(fuente))return;

    fuente.forEach(p=>{
      if(!p || typeof p!=='object')return;

      const nombre=String(
        p.nombre ??
        p.trabajador ??
        p.nombreCompleto ??
        p.apellidosNombres ??
        ''
      ).trim();

      if(!nombre)return;

      const posicion=String(
        p.posicion ??
        p.puestoLinea ??
        p.ubicacion ??
        p.estacion ??
        p.puesto ??
        ''
      ).trim();

      const cargo=String(
        p.cargo ??
        p.puesto ??
        p.rol ??
        p.funcion ??
        ''
      ).trim();

      const clave=String(
        p.dni ??
        p.id ??
        `${nombre}|${posicion}|${cargo}`
      ).trim().toLowerCase();

      if(vistos.has(clave))return;
      vistos.add(clave);

      lista.push({posicion,nombre,cargo});
    });
  });

  return lista;
}

function observacionesHistorialCompletas(r){
  const valores=[
    r?.observaciones,
    r?.observacion,
    r?.observacionesGenerales,
    r?.observacionGeneral,
    r?.comentarios,
    r?.comentario
  ];

  if(Array.isArray(r?.cuadros)){
    r.cuadros.forEach((q,i)=>{
      [
        q?.observaciones,
        q?.observacion,
        q?.comentarios,
        q?.comentario
      ].forEach(v=>{
        if(String(v??'').trim()){
          valores.push(`Producción ${i+1}: ${String(v).trim()}`);
        }
      });
    });
  }

  return [...new Set(
    valores
      .flatMap(v=>Array.isArray(v)?v:[v])
      .map(v=>{
        if(v && typeof v==='object'){
          return String(
            v.texto ??
            v.descripcion ??
            v.observacion ??
            v.detalle ??
            ''
          ).trim();
        }
        return String(v??'').trim();
      })
      .filter(Boolean)
  )];
}

function instalarEstilosParadasHistorial(){
  if(document.getElementById('hist-report-stops-style'))return;
  const st=document.createElement('style');
  st.id='hist-report-stops-style';
  st.textContent=`
    .hist-report-stops-list{display:grid}
    .hist-report-stop-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:11px 16px;border-top:1px solid #e6edf1;background:#fff}
    .hist-report-stop-row:first-child{border-top:0}
    .hist-report-stop-row strong{display:block;color:#033350;font-size:12px}
    .hist-report-stop-row small{display:block;margin-top:2px;color:#6b7d89;font-size:11px}
    .hist-report-stop-row>b{white-space:nowrap;color:#033350;font-size:13px}
  `;
  document.head.appendChild(st);
}

function verReporteHistorial(id){
  instalarEstilosParadasHistorial();
  const r=loadRecords().find(x=>x.id===id);
  if(!r) return;
  normalizarCuadros(r);

  const esc=v=>String(v??'—')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');

  const cuadros=(r.cuadros||[]).filter(q=>
    q.marca || q.presentacion || q.horaInicio || q.horaFin ||
    num(q.produccion?.efectiva)>0 || num(q.produccion?.programada)>0
  );

  const totalProgramado=cuadros.reduce((s,q)=>s+num(q.produccion?.programada),0);
  const totalEfectivo=cuadros.reduce((s,q)=>s+num(q.produccion?.efectiva),0);
  const totalParadas=cuadros.reduce((s,q)=>
    s+(q.paradasProgramadas||[]).reduce((a,p)=>a+num(p.tiempoMin),0)
     +(q.paradasNoProgramadas||[]).reduce((a,p)=>a+num(p.tiempoMin),0),0);
  const paradasProgramadas=cuadros.flatMap((q,i)=>
    (q.paradasProgramadas||[]).map(p=>({
      cuadro:q.numero||i+1,
      marca:q.marca||'Sin marca',
      descripcion:p.descripcion||p.motivo||p.detalle||p.nombre||'Parada programada',
      minutos:num(p.tiempoMin),
      maquina:p.maquina||p.equipo||p.area||'',
      hora:p.hora||p.horaInicio||p.inicio||'',
      observacion:p.observacion||p.observaciones||p.comentario||''
    }))
  );
  const paradasNoProgramadas=cuadros.flatMap((q,i)=>
    (q.paradasNoProgramadas||[]).map(p=>({
      cuadro:q.numero||i+1,
      marca:q.marca||'Sin marca',
      descripcion:p.descripcion||p.motivo||p.detalle||p.nombre||'Parada no programada',
      minutos:num(p.tiempoMin),
      maquina:p.maquina||p.equipo||p.area||'',
      hora:p.hora||p.horaInicio||p.inicio||'',
      observacion:p.observacion||p.observaciones||p.comentario||''
    }))
  );
  const totalParadasProgramadas=paradasProgramadas.reduce((s,p)=>s+p.minutos,0);
  const totalParadasNoProgramadas=paradasNoProgramadas.reduce((s,p)=>s+p.minutos,0);
  const cumplimiento=(GlacialIndicadores.cumplimiento(totalEfectivo,totalProgramado) ?? 0)*100;
  const diferenciaProduccion=totalEfectivo-totalProgramado;
  const faltanteProduccion=Math.max(0,totalProgramado-totalEfectivo);
  const excedenteProduccion=Math.max(0,totalEfectivo-totalProgramado);
  const pctParadasProgramadas=totalParadas>0 ? (totalParadasProgramadas/totalParadas)*100 : 0;
  const pctParadasNoProgramadas=totalParadas>0 ? (totalParadasNoProgramadas/totalParadas)*100 : 0;
  const cuadrosFinalizados=cuadros.filter(q=>q.estadoCuadro==='FINALIZADO').length;
  const todosFinalizados=cuadros.length>0 && cuadrosFinalizados===cuadros.length;
  const estadoReporte=String(r.estadoRegistro||'FINALIZADO').replaceAll('_',' ');
  const estadoInconsistente=estadoReporte==='FINALIZADO' && !todosFinalizados;

  const tarjetas=cuadros.map((q,i)=>{
    const prog=(q.paradasProgramadas||[]).reduce((s,p)=>s+num(p.tiempoMin),0);
    const nprog=(q.paradasNoProgramadas||[]).reduce((s,p)=>s+num(p.tiempoMin),0);
    const efectiva=num(q.produccion?.efectiva);
    const programada=num(q.produccion?.programada);
    const pct=programada>0 ? Math.min(100,(efectiva/programada)*100) : 0;
    const finalizado=q.estadoCuadro==='FINALIZADO';
    return `
      <details class="hist-report-card hist-report-production-card" data-hist-section="produccion" open>
        <summary class="hist-report-card-head">
          <div class="hist-report-card-title">
            <span class="hist-report-number">${String(q.numero||i+1).padStart(2,'0')}</span>
            <span>
              <strong>${esc(q.marca||'Sin marca')}</strong>
              <small>${esc(q.presentacion||'Sin presentación')}</small>
            </span>
          </div>
          <div class="hist-report-card-state">
            <span class="reporte-estado-badge ${(q.estadoCuadro||'EN_REGISTRO').toLowerCase()}">${finalizado?'FINALIZADO':'EN REGISTRO'}</span>
            <span class="hist-report-chevron">⌄</span>
          </div>
        </summary>
        <div class="hist-report-progress"><span style="width:${pct.toFixed(1)}%"></span></div>
        <div class="hist-report-grid">
          <div><small>Lote</small><b>${esc(q.lote)}</b></div>
          <div><small>Hora inicio</small><b>${esc(q.horaInicio)}</b></div>
          <div><small>Hora fin</small><b>${esc(q.horaFin)}</b></div>
          <div><small>Avance</small><b>${pct.toFixed(1)}%</b></div>
          <div><small>Programada</small><b>${Math.round(programada).toLocaleString('es-PE')} UND</b></div>
          <div><small>Producción efectiva</small><b>${Math.round(efectiva).toLocaleString('es-PE')} UND</b></div>
          <div><small>Paradas programadas</small><b>${prog} min</b></div>
          <div><small>Paradas no programadas</small><b>${nprog} min</b></div>
        </div>
      </details>`;
  }).join('');

  const renderParadas=(lista,tipo)=>{
    if(!lista.length){
      return `<div class="hist-report-empty" style="padding:14px 16px;">Sin paradas ${tipo} registradas.</div>`;
    }
    return `<div class="hist-report-stops-list">${lista.map(p=>`
      <div class="hist-report-stop-row">
        <div>
          <strong>${esc(p.descripcion)}</strong>
          <small>Producción ${esc(p.cuadro)} · ${esc(p.marca)}${p.maquina?` · ${esc(p.maquina)}`:''}${p.hora?` · ${esc(p.hora)}`:''}</small>
          ${p.observacion?`<em>${esc(p.observacion)}</em>`:''}
        </div>
        <b>${Math.round(p.minutos)} min</b>
      </div>`).join('')}</div>`;
  };

  const fotos=(r.evidenciasPT||[]).filter(e=>e?.url).map((e,i)=>
    `<a class="hist-report-photo" ${histFotoEnlace(e.url)} target="_blank" rel="noopener"><img ${histFotoImg(e.url)} alt="Evidencia PT ${i+1}"><span>PT ${String(i+1).padStart(2,'0')} · Ver evidencia</span></a>`
  ).join('');

  const personalCompleto=personalHistorialCompleto(r);
  const observacionesCompletas=observacionesHistorialCompletas(r);

  const personalHtml=personalCompleto.length
    ? `<div class="hist-report-personal-list">
        ${personalCompleto.map((p,i)=>`
          <div class="hist-report-person-row">
            <span class="hist-report-person-num">${String(i+1).padStart(2,'0')}</span>
            <div><strong>${esc(p.nombre)}</strong><small>${esc(p.cargo||'Sin cargo registrado')}</small></div>
            <b>${esc(p.posicion||'—')}</b>
          </div>`).join('')}
      </div>`
    : `<div class="hist-report-empty">Sin personal registrado para este turno.</div>`;

  const observacionesHtml=observacionesCompletas.length
    ? `<div class="hist-report-observations-list">
        ${observacionesCompletas.map((o,i)=>`
          <div class="hist-report-observation-row">
            <span>${String(i+1).padStart(2,'0')}</span>
            <p>${esc(o)}</p>
          </div>`).join('')}
      </div>`
    : `<div class="hist-report-empty">Sin observaciones registradas.</div>`;

  const modal=document.createElement('div');
  modal.className='hist-report-modal';
  modal.id='hist-report-modal';
  modal.innerHTML=`
    <div class="hist-report-dialog">
      <header class="hist-report-top">
        <div class="hist-report-heading">
          <span class="hist-report-line">${esc(r.linea)}</span>
          <div>
            <h2>Reporte de producción</h2>
            <p>${esc(r.fecha)} · ${r.grupoTurno==='DIA_INTERMEDIO'?GlacialIndicadores.nombreBloque('DÍA','pantalla'):esc(r.turno)}</p>
          </div>
        </div>
        <div class="hist-report-top-actions">
          <span class="hist-report-main-status ${estadoInconsistente?'warn':''}">${estadoInconsistente?'REPORTE CERRADO':esc(estadoReporte)}</span>
          <button class="hist-report-close" onclick="cerrarReporteHistorial()" aria-label="Cerrar reporte">✕</button>
        </div>
      </header>

      <div class="hist-report-trace">
        <span><small>Iniciado por</small><b>${esc(r.registradoPor)}</b></span>
        ${r.continuadoPor?`<span><small>Continuado por</small><b>${esc(r.continuadoPor)}</b></span>`:''}
        ${r.finalizadoPor?`<span><small>Finalizado por</small><b>${esc(r.finalizadoPor)}</b></span>`:''}
        ${estadoInconsistente?`<span class="hist-report-warning"><small>Validación</small><b>${cuadrosFinalizados}/${cuadros.length} cuadros finalizados</b></span>`:''}
      </div>

      <nav class="hist-report-nav" aria-label="Secciones del reporte">
        <button type="button" data-hist-target="hist-resumen">Resumen</button>
        <button type="button" data-hist-target="hist-produccion" data-hist-open="produccion">Producción</button>
        <button type="button" data-hist-target="hist-paradas" data-hist-open="paradas">Paradas</button>
        <button type="button" data-hist-target="hist-personal" data-hist-open="personal">Personal</button>
        <button type="button" data-hist-target="hist-observaciones" data-hist-open="observaciones">Observaciones</button>
        <button type="button" data-hist-target="hist-documentos" data-hist-open="documentos">Documentos</button>
      </nav>

      <div class="hist-report-body" data-hist-report-scroll style="min-height:0;overflow-y:auto!important;overflow-x:hidden!important;">
        <div id="hist-resumen" class="hist-report-anchor"></div>
        <section class="hist-report-kpis">
          <div><small>Producción total</small><strong>${Math.round(totalEfectivo).toLocaleString('es-PE')}</strong><span>UND</span></div>
          <div><small>Programado</small><strong>${Math.round(totalProgramado).toLocaleString('es-PE')}</strong><span>UND</span></div>
          <div class="hist-kpi-cumplimiento">
            <small>Cumplimiento</small><strong>${cumplimiento.toFixed(1)}%</strong>
            <div class="hist-kpi-progress"><i style="width:${Math.min(100,Math.max(0,cumplimiento)).toFixed(1)}%"></i></div>
            <span>${diferenciaProduccion<0?`Faltan ${Math.round(faltanteProduccion).toLocaleString('es-PE')} UND`:`Excedente ${Math.round(excedenteProduccion).toLocaleString('es-PE')} UND`}</span>
          </div>
          <div><small>Paradas</small><strong>${Math.round(totalParadas)}</strong><span>min totales</span></div>
          <div><small>Programadas</small><strong>${Math.round(totalParadasProgramadas)}</strong><span>min</span></div>
          <div><small>No programadas</small><strong>${Math.round(totalParadasNoProgramadas)}</strong><span>min</span></div>
        </section>

        <div id="hist-produccion" class="hist-report-section-title hist-report-anchor"><span>Producción por cuadro</span><small>${cuadrosFinalizados}/${cuadros.length} finalizados</small></div>
        <div class="hist-report-production-list">
          ${tarjetas || '<div class="empty-state">Sin cuadros utilizados.</div>'}
        </div>

        <section id="hist-paradas" class="hist-report-stop-summary hist-report-anchor">
          <div>
            <small>Paradas totales</small>
            <strong>${Math.round(totalParadas)} min</strong>
          </div>
          <div>
            <small>Programadas</small>
            <strong>${Math.round(totalParadasProgramadas)} min</strong>
            <span>${pctParadasProgramadas.toFixed(1)}% del total</span>
          </div>
          <div>
            <small>No programadas</small>
            <strong>${Math.round(totalParadasNoProgramadas)} min</strong>
            <span>${pctParadasNoProgramadas.toFixed(1)}% del total</span>
          </div>
        </section>

        <details class="hist-report-card hist-report-secondary" data-hist-section="paradas" open>
          <summary class="hist-report-card-head">
            <div class="hist-report-card-title"><span class="hist-report-section-icon">🟡</span><strong>Paradas programadas</strong></div>
            <div class="hist-report-card-state"><span class="hist-report-count">${Math.round(totalParadasProgramadas)} min</span><span class="hist-report-chevron">⌄</span></div>
          </summary>
          ${renderParadas(paradasProgramadas,'programadas')}
        </details>

        <details class="hist-report-card hist-report-secondary" data-hist-section="paradas" open>
          <summary class="hist-report-card-head">
            <div class="hist-report-card-title"><span class="hist-report-section-icon">🔴</span><strong>Paradas no programadas</strong></div>
            <div class="hist-report-card-state"><span class="hist-report-count">${Math.round(totalParadasNoProgramadas)} min</span><span class="hist-report-chevron">⌄</span></div>
          </summary>
          ${renderParadas(paradasNoProgramadas,'no programadas')}
        </details>

        <div id="hist-personal" class="hist-report-section-title hist-report-anchor">
          <span>Personal del turno</span><small>${personalCompleto.length} registrados</small>
        </div>
        <details class="hist-report-card hist-report-secondary" data-hist-section="personal" open>
          <summary class="hist-report-card-head">
            <div class="hist-report-card-title"><span class="hist-report-section-icon">👥</span><strong>Personal del turno</strong></div>
            <div class="hist-report-card-state"><span class="hist-report-count">${personalCompleto.length}</span><span class="hist-report-chevron">⌄</span></div>
          </summary>
          ${personalHtml}
        </details>

        <div id="hist-observaciones" class="hist-report-section-title hist-report-anchor">
          <span>Observaciones</span><small>${observacionesCompletas.length} registros</small>
        </div>
        <details class="hist-report-card hist-report-secondary" data-hist-section="observaciones" open>
          <summary class="hist-report-card-head">
            <div class="hist-report-card-title"><span class="hist-report-section-icon">📝</span><strong>Observaciones del reporte</strong></div>
            <div class="hist-report-card-state"><span class="hist-report-count">${observacionesCompletas.length}</span><span class="hist-report-chevron">⌄</span></div>
          </summary>
          ${observacionesHtml}
        </details>

        <div id="hist-documentos" class="hist-report-section-title hist-report-anchor">
          <span>Documentos</span><small>${(r.evidenciasPT||[]).filter(e=>e?.url).length} archivos</small>
        </div>
        <details class="hist-report-card hist-report-secondary" data-hist-section="documentos" ${(r.evidenciasPT||[]).some(e=>e?.url)?'open':''}>
          <summary class="hist-report-card-head">
            <div class="hist-report-card-title"><span class="hist-report-section-icon">▣</span><strong>Hojas de Producto Terminado</strong></div>
            <div class="hist-report-card-state"><span class="hist-report-count">${(r.evidenciasPT||[]).filter(e=>e?.url).length} archivos</span><span class="hist-report-chevron">⌄</span></div>
          </summary>
          <div class="hist-report-photos">${fotos||'<span class="hist-report-empty">Sin fotografías disponibles.</span>'}</div>
        </details>
        <div class="hist-report-scroll-end">Fin del reporte</div>
      </div>

      <div class="hist-report-scroll-hint" data-hist-scroll-hint>↓ Desplázate para ver más</div>

      <footer class="hist-report-footer">
        <span class="hist-report-footer-note">GLACIAL · Control de producción</span>
        <div>
          <button class="btn btn-ghost" onclick="cerrarReporteHistorial();vergraficosHistorial('${r.id}')">📊 Ver gráficos</button>
          ${r.estadoRegistro==='REABIERTO'
            ? `<button class="btn btn-primary" onclick="cerrarReporteHistorial();cargarReporteParaCorreccion('${r.id}')">✏️ Continuar reporte</button>`
            : ''}
          <button class="btn btn-primary" onclick="cerrarReporteHistorial()">Cerrar</button>
        </div>
      </footer>
    </div>`;
  modal.addEventListener('click',e=>{if(e.target===modal) cerrarReporteHistorial();});
  document.body.appendChild(modal);

  document.body.dataset.histReportOverflow=document.body.style.overflow||'';
  document.body.style.overflow='hidden';

  const bodyScroll=modal.querySelector('[data-hist-report-scroll]');
  const hint=modal.querySelector('[data-hist-scroll-hint]');

  const actualizarHint=()=>{
    if(!bodyScroll || !hint)return;
    const faltan=Math.ceil(bodyScroll.scrollHeight-bodyScroll.scrollTop-bodyScroll.clientHeight);
    hint.classList.toggle('is-hidden',faltan<=8);
  };

  const irASeccion=(btn)=>{
    if(!bodyScroll)return;

    const grupo=btn.dataset.histOpen;
    if(grupo){
      modal.querySelectorAll(`[data-hist-section="${grupo}"]`).forEach(det=>{
        if(det.tagName==='DETAILS')det.open=true;
      });
    }

    const destino=modal.querySelector('#'+btn.dataset.histTarget);
    if(!destino)return;

    modal.querySelectorAll('.hist-report-nav button').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');

    const bodyRect=bodyScroll.getBoundingClientRect();
    const targetRect=destino.getBoundingClientRect();
    const top=bodyScroll.scrollTop+(targetRect.top-bodyRect.top)-10;

    bodyScroll.scrollTo({
      top:Math.max(0,top),
      behavior:'smooth'
    });

    setTimeout(actualizarHint,350);
  };

  modal.querySelectorAll('[data-hist-target]').forEach(btn=>{
    btn.addEventListener('click',()=>irASeccion(btn));
  });

  modal.querySelector('[data-hist-target="hist-resumen"]')?.classList.add('active');

  bodyScroll?.addEventListener('scroll',actualizarHint,{passive:true});
  requestAnimationFrame(actualizarHint);

  const onEsc=e=>{
    if(e.key==='Escape'){
      document.removeEventListener('keydown',onEsc);
      cerrarReporteHistorial();
    }
  };
  modal._histEscHandler=onEsc;
  document.addEventListener('keydown',onEsc);
}

function cerrarReporteHistorial(){
  const modal=document.getElementById('hist-report-modal');
  if(modal?._histEscHandler){
    document.removeEventListener('keydown',modal._histEscHandler);
  }
  modal?.remove();
  if(document.body.dataset.histReportOverflow!==undefined){
    document.body.style.overflow=document.body.dataset.histReportOverflow;
    delete document.body.dataset.histReportOverflow;
  }
}