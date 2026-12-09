/* =============================================================
   GLACIAL · AUDITORÍA DE TAREOS — VISTA MEJORADA (09/12/2026)
   =============================================================
   Pedido del dueño: «la auditoría en RRHH mejorar; no lo pueden ver ellos, solo el admin».
   Solo el Administrador (tareoAuditoriaPuedeVer de 20-tareo-control.js; el servidor lo exige con glacial_79).
   Reemplaza renderAuditoriaTareos (20) por una vista que:
     · lee auditoriaTareos por FECHA DEL TAREO (rango «Desde / Hasta», en el servidor), no solo los últimos 500 eventos;
     · filtra por área y turno, quién cambió, trabajador (nombre o DNI) y tipo de cambio;
     · muestra totales (cambios, correcciones, eliminaciones, tareos tocados);
     · agrupa por tareo (área · fecha · turno, con su responsable);
     · cada fila en palabras: «Cambió hora de ingreso: 01:27 → 19:00», con el motivo;
     · colores por tipo: Registro (verde), Corrección (naranja), Eliminación (rojo), Alta (azul), Otro (gris);
     · «⬇ Excel» descarga lo filtrado.
   Los eventos sin fecha de tareo (p. ej. configurar el bloqueo) están en Panel de Administración › Auditoría.
   Cargar DESPUÉS de 20-tareo-control.js y 40-tareo-auditoria.js.
   ============================================================= */
(function(global){
  'use strict';
  const LIMITE = 5000, PASO = 300;
  const CAMPOS = {horaIngreso:'hora de ingreso', horaSalida:'hora de salida', salidaRefrigerio:'salida a refrigerio', retornoRefrigerio:'retorno de refrigerio',
    asistencia:'asistencia', observacion:'observación', linea:'línea', cargo:'cargo', dni:'DNI', nombre:'nombre', area:'área', plazo:'plazo de bloqueo',
    horasExtras:'horas extras', estado:'estado', personal:'personal', personalPorDia:'personal por día', tareo:'tareo'};
  const TIPOS = {registro:['Registro','reg'], correccion:['Corrección','cor'], eliminacion:['Eliminación','del'], alta:['Alta','add'], otro:['Otro','otr']};

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const ms = e => { const t = e && e.timestamp; const v = t && typeof t.toMillis === 'function' ? t.toMillis() : (t && t.seconds ? t.seconds * 1000 : Number(t)); return Number.isFinite(v) ? v : 0; };
  const campoTxt = c => CAMPOS[c] || String(c || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

  /* Valor corto y legible (texto, número u objeto pequeño). */
  function valor(v){
    if(v === null || v === undefined || v === '') return '—';
    if(typeof v !== 'object') return String(v);
    if(Array.isArray(v)) return v.map(valor).join(', ');
    const partes = Object.keys(v).filter(k => v[k] !== null && v[k] !== undefined && v[k] !== '').map(k => campoTxt(k) + ': ' + (typeof v[k] === 'object' ? JSON.stringify(v[k]) : v[k]));
    return partes.join(' · ').slice(0, 300) || '—';
  }

  function tipo(e){
    const a = String(e && e.accion || '');
    if(/^(QUITAR_|ELIMINAR_|ANULAR_)/.test(a)) return 'eliminacion';
    if(/^(AGREGAR_|CREAR_)/.test(a)) return 'alta';
    if(e && e.esCorreccion === true || /^(EDITAR_|MODIFICAR_)/.test(a)) return 'correccion';
    if(/^REGISTRAR_/.test(a)) return 'registro';
    return 'otro';
  }

  /* Qué pasó, en palabras. Devuelve {html, texto} (texto plano para el Excel). */
  function describir(e){
    const a = String(e && e.accion || ''), c = campoTxt(e && e.campo), ant = valor(e && e.estadoAnterior), nue = valor(e && e.estadoNuevo);
    const porDia = /_POR_DIA$/.test(a) ? ' (personal por día)' : '';
    const n = o => o && typeof o === 'object' && o.personal !== undefined ? o.personal : null;
    let html, texto;
    const cambio = verbo => { html = verbo + ' ' + esc(c) + porDia + ': <span class="tav-de">' + esc(ant) + '</span> → <span class="tav-a">' + esc(nue) + '</span>'; texto = verbo + ' ' + c + porDia + ': ' + ant + ' → ' + nue; };
    if(/^REGISTRAR_/.test(a)){ html = 'Registró ' + esc(c) + porDia + ': <span class="tav-a">' + esc(nue) + '</span>'; texto = 'Registró ' + c + porDia + ': ' + nue; }
    else if(/^(EDITAR_|MODIFICAR_)/.test(a)) cambio('Cambió');
    else if(a === 'AGREGAR_PERSONAL'){ html = texto = 'Agregó a la lista del tareo'; }
    else if(a === 'AGREGAR_POR_DIA'){ html = 'Agregó como <b>personal por día</b>'; texto = 'Agregó como personal por día'; }
    else if(a === 'QUITAR_PERSONAL'){ const t = e.estadoAnterior && typeof e.estadoAnterior === 'object' && e.estadoAnterior.asistencia; html = texto = 'Quitó del tareo' + (t ? ' (tenía: ' + t + ')' : ''); html = esc(html); }
    else if(a === 'QUITAR_POR_DIA'){ html = texto = 'Quitó del personal por día'; }
    else if(a === 'CREAR_TAREO'){ const k = n(e.estadoNuevo); html = texto = 'Abrió el tareo' + (k !== null ? ' (' + k + ' personas)' : ''); }
    else if(a === 'ELIMINAR_TAREO'){ const k = n(e.estadoAnterior); html = texto = 'Eliminó el tareo' + (k !== null ? ' (tenía ' + k + ' personas)' : ''); }
    else if(a === 'CAMBIO_NO_CLASIFICADO'){ html = texto = 'Cambio guardado sin detalle (lo detectó la red de seguridad)'; }
    else {
      const nombre = a.toLowerCase().replace(/_/g, ' ').replace(/^./, x => x.toUpperCase());
      const det = ant !== '—' || nue !== '—' ? ': ' + (ant !== '—' ? ant + ' → ' : '') + nue : '';
      texto = nombre + (e.campo && e.campo !== 'tareo' ? ' · ' + c : '') + det;
      html = esc(texto);
    }
    return {html, texto};
  }

  /* Filtro puro (también lo usan las pruebas). f = {area:'Producción|Noche', usuario, q, tipo}. */
  function filtrar(eventos, f){
    const q = norm(f && f.q);
    return (eventos || []).filter(e => {
      if(f && f.area && (String(e.area || '') + '|' + String(e.turno || '')) !== f.area) return false;
      if(f && f.usuario && String(e.usuario || '') !== f.usuario) return false;
      if(f && f.tipo && tipo(e) !== f.tipo) return false;
      if(q && !norm([e.trabajador, e.dni].join(' ')).includes(q)) return false;
      return true;
    }).sort((x, y) => ms(y) - ms(x));
  }

  function totales(lista){
    const t = {cambios: lista.length, correcciones: 0, eliminaciones: 0, tareos: new Set()};
    lista.forEach(e => { const k = tipo(e); if(k === 'correccion') t.correcciones++; if(k === 'eliminacion') t.eliminaciones++; t.tareos.add(e.tareoId || (e.area + '|' + e.fechaTareo + '|' + e.turno)); });
    t.tareos = t.tareos.size;
    return t;
  }

  /* Grupos por tareo, en el orden del evento más reciente de cada uno. */
  function agrupar(lista){
    const m = new Map();
    lista.forEach(e => { const k = e.tareoId || (e.area + '|' + e.fechaTareo + '|' + e.turno); if(!m.has(k)) m.set(k, {clave: k, area: e.area, fecha: e.fechaTareo, turno: e.turno, tareoId: e.tareoId, eventos: []}); m.get(k).eventos.push(e); });
    return [...m.values()];
  }

  /* ---------- estado y datos ---------- */
  const hoyISO = () => { try{ if(global.GlacialFecha && typeof global.GlacialFecha.fechaOperativa === 'function') return global.GlacialFecha.fechaOperativa(); }catch(_){}
    const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const sumarDias = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); const x = new Date(y, m - 1, d + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const S = {desde: null, hasta: null, area: '', usuario: '', q: '', tipo: '', eventos: [], cargando: false, error: '', desub: null, clave: '', limite: PASO};

  function escuchar(){
    if(!S.desde){ S.hasta = hoyISO(); S.desde = sumarDias(S.hasta, -1); }
    const clave = S.desde + '|' + S.hasta;
    if(S.desub && S.clave === clave) return;
    parar();
    if(typeof db === 'undefined') return;
    S.clave = clave; S.cargando = true; S.error = ''; S.eventos = [];
    try{
      S.desub = db.collection('auditoriaTareos').where('fechaTareo', '>=', S.desde).where('fechaTareo', '<=', S.hasta).limit(LIMITE).onSnapshot(snap => {
        S.eventos = snap.docs.map(d => Object.assign({}, d.data({serverTimestamps: 'estimate'}), {id: d.id}));
        S.cargando = false; S.error = ''; pintarCuerpo();
      }, err => { S.cargando = false; S.error = (err && err.message) || String(err); pintarCuerpo(); });
    }catch(err){ S.cargando = false; S.error = (err && err.message) || String(err); }
  }
  function parar(){ if(typeof S.desub === 'function'){ try{ S.desub(); }catch(_){} } S.desub = null; S.clave = ''; }
  if(global.glacialCierresSesion) global.glacialCierresSesion.push(() => { parar(); S.eventos = []; S.desde = S.hasta = null; });

  const puedeVer = () => typeof global.tareoAuditoriaPuedeVer === 'function' && global.tareoAuditoriaPuedeVer();

  /* ---------- pantalla ---------- */
  function estilos(){
    if(typeof document === 'undefined' || document.getElementById('tav-css')) return;
    const st = document.createElement('style'); st.id = 'tav-css';
    st.textContent = '.tav-badge{display:inline-block;background:#fdecea;color:#9b1c1c;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700;margin-left:8px;vertical-align:middle}' +
      '.tav-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;align-items:end}.tav-f label{display:block;font-size:12px;font-weight:600;color:var(--muted,#5b6b7d);margin-bottom:4px}' +
      '.tav-f input,.tav-f select{width:100%;padding:8px;border:1px solid var(--line-strong,#cfd9e3);border-radius:8px;background:var(--panel,#fff);font-size:14px}' +
      '.tav-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:12px 0}.tav-k{background:var(--panel,#fff);border:1px solid var(--line,#e3eaf1);border-radius:12px;padding:10px 14px}' +
      '.tav-k small{font-size:11px;font-weight:700;letter-spacing:.04em;color:var(--muted,#5b6b7d)}.tav-k b{display:block;font-size:22px;margin-top:2px}' +
      '.tav-g{border:1px solid var(--line,#dbe5ee);border-radius:12px;margin-bottom:12px;overflow:hidden}.tav-gh{background:#f3f8fc;padding:9px 14px;display:flex;flex-wrap:wrap;gap:6px;justify-content:space-between;font-weight:700}' +
      '.tav-gh span{color:#5b6b7d;font-weight:500;font-size:13px}.tav-r{display:grid;grid-template-columns:92px minmax(110px,150px) minmax(130px,200px) 1fr 104px;gap:10px;padding:8px 14px;border-top:1px solid #eef2f6;font-size:14px;align-items:center}' +
      '.tav-t{color:#5b6b7d;font-variant-numeric:tabular-nums;font-size:13px}.tav-mot{display:block;color:#5b6b7d;font-size:12px;margin-top:2px}.tav-de{color:#9b1c1c;text-decoration:line-through}.tav-a{color:#1a7f4b;font-weight:700}' +
      '.tav-chip{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:700;text-align:center}.tav-chip.reg{background:#e6f4ea;color:#1a7f4b}.tav-chip.cor{background:#fff1e0;color:#9a4b00}' +
      '.tav-chip.del{background:#fdecea;color:#9b1c1c}.tav-chip.add{background:#e6f2fb;color:#0b6aa2}.tav-chip.otr{background:#eef1f4;color:#4b5b6b}' +
      '@media(max-width:760px){.tav-r{grid-template-columns:1fr 1fr}.tav-r>:nth-child(4){grid-column:1/-1}}';
    (document.head || document.documentElement).appendChild(st);
  }

  function opcionesUnicas(lista, clave, etiqueta){
    const m = new Map(); lista.forEach(e => { const k = clave(e); if(k && !m.has(k)) m.set(k, etiqueta(e)); });
    return [...m.entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'es'));
  }

  function responsable(g){
    try{ const t = g.tareoId && typeof obtenerTareos === 'function' ? obtenerTareos().find(x => x && x.id === g.tareoId) : null;
      return t && typeof tareoResponsable === 'function' ? tareoResponsable(t) : ''; }catch(_){ return ''; }
  }
  const fechaCorta = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(iso || '—'); };
  const horaDe = e => { const v = ms(e); if(!v) return '—'; const d = new Date(v); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  function fila(e){
    const d = describir(e), k = tipo(e), mot = e.motivoCorreccion || e.motivo;
    return '<div class="tav-r"><span class="tav-t">' + horaDe(e) + '</span><span>' + esc(e.usuarioNombre || e.usuario || '—') + '<br><small class="tav-t">' + esc(e.rol || '') + '</small></span>' +
      '<b>' + esc(e.trabajador || '—') + '</b><span>' + d.html + (mot ? '<span class="tav-mot">Motivo: ' + esc(mot) + '</span>' : '') + '</span>' +
      '<span class="tav-chip ' + TIPOS[k][1] + '">' + TIPOS[k][0] + '</span></div>';
  }

  function pintarCuerpo(){
    const caja = typeof document !== 'undefined' && document.getElementById('tav-cuerpo');
    if(!caja) return;
    const selA = document.getElementById('tav-area'), selU = document.getElementById('tav-usuario');
    if(selA){ const v = S.area; selA.innerHTML = '<option value="">Todas</option>' + opcionesUnicas(S.eventos, e => (e.area || '') + '|' + (e.turno || ''), e => (e.area || '—') + ' · ' + (e.turno || '—')).map(([k, t]) => '<option value="' + esc(k) + '"' + (k === v ? ' selected' : '') + '>' + esc(t) + '</option>').join(''); }
    if(selU){ const v = S.usuario; selU.innerHTML = '<option value="">Todos</option>' + opcionesUnicas(S.eventos, e => e.usuario || '', e => (e.usuarioNombre || e.usuario) + (e.rol ? ' · ' + e.rol : '')).map(([k, t]) => '<option value="' + esc(k) + '"' + (k === v ? ' selected' : '') + '>' + esc(t) + '</option>').join(''); }
    if(S.error){ caja.innerHTML = '<p class="tareo-control-error">No se pudo cargar la auditoría: ' + esc(S.error) + '</p>'; return; }
    if(S.cargando){ caja.innerHTML = '<p class="small-muted">Cargando cambios…</p>'; return; }
    const lista = filtrar(S.eventos, S), t = totales(lista);
    const grupos = agrupar(lista.slice(0, S.limite));
    caja.innerHTML =
      '<div class="tav-kpis"><div class="tav-k"><small>CAMBIOS</small><b>' + t.cambios + '</b></div><div class="tav-k"><small>CORRECCIONES</small><b style="color:#9a4b00">' + t.correcciones + '</b></div>' +
      '<div class="tav-k"><small>ELIMINACIONES</small><b style="color:#9b1c1c">' + t.eliminaciones + '</b></div><div class="tav-k"><small>TAREOS TOCADOS</small><b>' + t.tareos + '</b></div></div>' +
      (S.eventos.length >= LIMITE ? '<p class="small-muted">Se muestran los primeros ' + LIMITE + ' cambios del rango: acorta las fechas para ver todo.</p>' : '') +
      (grupos.length ? grupos.map(g => { const r = responsable(g);
        return '<div class="tav-g"><div class="tav-gh">' + esc(g.area || '—') + ' · ' + fechaCorta(g.fecha) + ' · ' + esc(g.turno || '—') + '<span>' + g.eventos.length + ' cambio' + (g.eventos.length === 1 ? '' : 's') + (r && r !== '—' ? ' · responsable: ' + esc(r) : '') + '</span></div>' + g.eventos.map(fila).join('') + '</div>'; }).join('')
        : '<p class="small-muted">Sin cambios con estos filtros.</p>') +
      (lista.length > S.limite ? '<p style="text-align:center"><button type="button" class="btn btn-ghost btn-sm" onclick="tareoAuditoriaVista.mas()">Ver ' + Math.min(PASO, lista.length - S.limite) + ' más (de ' + (lista.length - S.limite) + ')</button></p>' : '');
  }

  function render(){
    if(!puedeVer()) return;
    const main = typeof document !== 'undefined' && document.getElementById('main');
    if(!main) return;
    estilos(); escuchar();
    // Si la vista ya está abierta (p. ej. llega un cambio de tareos), solo se repinta el cuerpo: no se pierde lo escrito en los filtros.
    if(document.getElementById('tav-cuerpo')){ pintarCuerpo(); return; }
    main.innerHTML =
      '<div class="main-head" id="tareo-auditoria-view"><div><h2>Auditoría de tareos <span class="tav-badge">🔒 Solo Administrador</span></h2>' +
      '<div class="sub">Quién cambió qué en el Tareo · fecha y hora del servidor · en tiempo real</div></div></div>' +
      (typeof tareoRenderTabs === 'function' ? tareoRenderTabs('auditoria') : '') +
      '<div class="panel"><div class="panel-body"><div class="tav-f">' +
        '<div><label for="tav-desde">Fecha del tareo · desde</label><input id="tav-desde" type="date" value="' + esc(S.desde) + '" onchange="tareoAuditoriaVista.fechas()"></div>' +
        '<div><label for="tav-hasta">Hasta</label><input id="tav-hasta" type="date" value="' + esc(S.hasta) + '" onchange="tareoAuditoriaVista.fechas()"></div>' +
        '<div><label for="tav-area">Área y turno</label><select id="tav-area" onchange="tareoAuditoriaVista.filtro(\'area\',this.value)"></select></div>' +
        '<div><label for="tav-usuario">Quién cambió</label><select id="tav-usuario" onchange="tareoAuditoriaVista.filtro(\'usuario\',this.value)"></select></div>' +
        '<div><label for="tav-q">Trabajador</label><input id="tav-q" type="search" placeholder="Nombre o DNI…" value="' + esc(S.q) + '" oninput="tareoAuditoriaVista.buscar(this.value)"></div>' +
        '<div><label for="tav-tipo">Tipo de cambio</label><select id="tav-tipo" onchange="tareoAuditoriaVista.filtro(\'tipo\',this.value)"><option value="">Todos</option>' +
          Object.keys(TIPOS).map(k => '<option value="' + k + '"' + (S.tipo === k ? ' selected' : '') + '>' + TIPOS[k][0] + (k === 'correccion' ? 'es' : k === 'otro' ? 's' : k === 'eliminacion' ? 'es' : 's') + '</option>').join('') + '</select></div>' +
        '<div><button type="button" class="btn btn-primary" onclick="tareoAuditoriaVista.excel()">⬇ Excel</button></div>' +
      '</div><div id="tav-cuerpo"></div>' +
      '<p class="small-muted" style="margin-top:10px">Los cambios que no son de un tareo (por ejemplo, configurar el bloqueo) están en Panel de Administración › Auditoría.</p></div></div>';
    pintarCuerpo();
  }

  let tBuscar = null;
  const API = {
    describir, tipo, filtrar, totales, agrupar, valor, estado: S,
    render,
    fechas(){ const d = document.getElementById('tav-desde').value, h = document.getElementById('tav-hasta').value;
      if(!d || !h) return; S.desde = d <= h ? d : h; S.hasta = d <= h ? h : d; S.limite = PASO; escuchar(); pintarCuerpo(); },
    filtro(k, v){ S[k] = v || ''; S.limite = PASO; pintarCuerpo(); },
    buscar(v){ clearTimeout(tBuscar); tBuscar = setTimeout(() => { S.q = v || ''; S.limite = PASO; pintarCuerpo(); }, 200); },
    mas(){ S.limite += PASO; pintarCuerpo(); },
    async excel(){
      if(!puedeVer()) return;
      const lista = filtrar(S.eventos, S);
      if(!lista.length){ alert('No hay cambios para exportar con estos filtros.'); return; }
      try{
        let EX = global.ExcelJS;
        if(!EX && typeof cargarScriptExterno === 'function') EX = await cargarScriptExterno('https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js', 'ExcelJS');
        EX = EX || global.ExcelJS;
        if(!EX) throw new Error('No se pudo cargar la librería de Excel.');
        const wb = new EX.Workbook(), ws = wb.addWorksheet('Auditoría');
        ws.columns = [['Fecha y hora', 18], ['Usuario', 18], ['Rol', 16], ['Área', 14], ['Fecha del tareo', 13], ['Turno', 9], ['Trabajador', 28], ['DNI', 11], ['Tipo', 12], ['Qué pasó', 60], ['Anterior', 22], ['Nuevo', 22], ['Motivo', 36]].map(([header, width]) => ({header, width}));
        lista.forEach(e => { const v = ms(e); ws.addRow([v ? new Date(v) : '', e.usuarioNombre || e.usuario || '', e.rol || '', e.area || '', fechaCorta(e.fechaTareo), e.turno || '', e.trabajador || '', e.dni || '',
          TIPOS[tipo(e)][0], describir(e).texto, valor(e.estadoAnterior), valor(e.estadoNuevo), e.motivoCorreccion || e.motivo || '']); });
        ws.getColumn(1).numFmt = 'dd/mm/yyyy hh:mm';
        ws.getRow(1).font = {bold: true, color: {argb: 'FFFFFFFF'}};
        ws.getRow(1).fill = {type: 'pattern', pattern: 'solid', fgColor: {argb: 'FF0B6AA2'}};
        ws.views = [{state: 'frozen', ySplit: 1}];
        ws.autoFilter = {from: 'A1', to: 'M1'};
        const buf = await wb.xlsx.writeBuffer();
        const blob = new Blob([buf], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
        const nombre = 'Auditoria_tareos_' + S.desde + '_a_' + S.hasta + '.xlsx';
        if(typeof descargarArchivo === 'function') descargarArchivo(blob, nombre);
        else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
      }catch(err){ alert('No se pudo generar el Excel: ' + ((err && err.message) || err)); }
    }
  };
  global.tareoAuditoriaVista = API;
  global.renderAuditoriaTareos = render;
  if(typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
