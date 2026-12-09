/* =============================================================
   GLACIAL · LÍNEA DE CADA MAQUINISTA (09/12/2026)
   =============================================================
   Pedido: Cristian (Mantenimiento) no tenía cómo poner la línea de cada maquinista. En «Personal de maquinistas» (Tareo, área
   Maquinistas) quien no tiene línea elige una de la lista; quien ya tiene la conserva y puede «cambiar» con la misma lista.
   Se guarda en la ficha del trabajador (sync/workers, saveWorkers) con quién y cuándo la cambió.
   Lista única de líneas de maquinistas: PET1 · PET2 · B7L · C20L · B20L · HIELO (la usan también la Rotación de maquinistas
   y Gestionar trabajadores). «PET 2» (con espacio, de registros antiguos) se muestra como PET2; el dato no se reescribe solo.
   Editan: quien registra el Tareo de maquinistas o gestiona la Rotación de maquinistas; nunca en modo visualización.
   Cargar DESPUÉS de 13-tareo.js y 28-tareo-maquinistas.js.
   ============================================================= */
(function(){
  'use strict';
  const LINEAS = ['PET1', 'PET2', 'B7L', 'C20L', 'B20L', 'HIELO'];
  const abiertos = new Set();   // fichas con «cambiar» abierto

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const arg = v => esc(JSON.stringify(String(v ?? '')));

  /* «PET 2», «pet2», «Pet-2» → PET2; lo que no se reconoce queda como está (en mayúsculas). */
  function normalizar(linea){
    const t = String(linea || '').trim().toUpperCase();
    if(!t) return '';
    const sin = t.replace(/[\s\-_]+/g, '');
    return LINEAS.includes(sin) ? sin : t;
  }

  function enVista(){
    return !!(window.glacialVista && typeof window.glacialVista.activo === 'function' && window.glacialVista.activo());
  }

  function puedeEditar(){
    if(typeof state === 'undefined' || !state.user || enVista()) return false;
    if(typeof esUsuarioSoloConsulta === 'function' && esUsuarioSoloConsulta(state.user)) return false;
    // La cuenta compartida de Mantenimiento no puede guardar fichas de trabajadores (el servidor lo rechaza: sync/workers).
    if(typeof window.esMantCompartido === 'function' && window.esMantCompartido(state.user)) return false;
    const editables = typeof tareoAreasEditables === 'function' ? (tareoAreasEditables() || []) : [];
    if(editables.includes('Maquinistas')) return true;
    return typeof window.puedeGestionarRotacionMaquinistas === 'function' && window.puedeGestionarRotacionMaquinistas();
  }

  function opciones(actual){
    const n = normalizar(actual);
    return `<option value="">— Elegir línea —</option>` +
      LINEAS.map(l => `<option value="${l}"${l === n ? ' selected' : ''}>${l}</option>`).join('');
  }

  /* Celda «Línea» de un trabajador en «Personal de maquinistas». */
  function celdaHTML(trabajador){
    const id = String(trabajador && trabajador.id || '');
    const linea = normalizar(trabajador && trabajador.linea);
    if(!puedeEditar() || !id){
      return linea ? `<span class="tml-chip">${esc(linea)}</span>` : '<span class="small-muted">Sin línea</span>';
    }
    if(!linea || abiertos.has(id)){
      return `<select class="tml-select" aria-label="Línea de ${esc(trabajador.nombre || '')}" onchange="tareoMaqLineaElegir(${arg(id)},this.value)">${opciones(linea)}</select>` +
        (linea ? ` <button type="button" class="tml-link" onclick="tareoMaqLineaCancelar(${arg(id)})">cancelar</button>` : '');
    }
    return `<span class="tml-chip">${esc(linea)}</span> <button type="button" class="tml-link" onclick="tareoMaqLineaAbrir(${arg(id)})">cambiar</button>`;
  }

  function sinLinea(lista){
    return (lista || []).filter(t => !normalizar(t && t.linea)).length;
  }

  function redibujar(){
    if(typeof renderTareoPrincipal === 'function'){ try{ renderTareoPrincipal(); return; }catch(_){} }
    if(typeof render === 'function') render();
  }

  function elegir(id, valor){
    const linea = normalizar(valor);
    if(!linea || !LINEAS.includes(linea) || !puedeEditar()) return;
    const lista = typeof loadWorkers === 'function' ? (loadWorkers() || []) : [];
    const i = lista.findIndex(w => String(w && w.id) === String(id));
    if(i < 0){ alert('No se encontró al trabajador. Recarga la página e intenta de nuevo.'); return; }
    const quien = (state.user && (state.user.nombre || state.user.username)) || '';
    const nueva = lista.slice();
    nueva[i] = Object.assign({}, lista[i], { linea, lineaActualizadaPor: quien, lineaActualizadaEn: Date.now() });
    saveWorkers(nueva);
    abiertos.delete(String(id));
    redibujar();
  }

  window.glacialLineaMaq = { LINEAS, normalizar, puedeEditar, celdaHTML, sinLinea, elegir };
  window.tareoMaqLineaElegir = elegir;
  window.tareoMaqLineaAbrir = id => { if(!puedeEditar()) return; abiertos.add(String(id)); redibujar(); };
  window.tareoMaqLineaCancelar = id => { abiertos.delete(String(id)); redibujar(); };

  if(typeof document !== 'undefined' && !document.getElementById('tml-css')){
    const st = document.createElement('style'); st.id = 'tml-css';
    st.textContent = '.tml-chip{display:inline-block;padding:2px 10px;border-radius:999px;background:#e6f2fb;color:#0b6aa2;font-weight:700;font-size:12px}' +
      'select.tml-select.tml-select{padding:5px 8px;border:1.5px solid #f0a33a !important;border-radius:8px;background:#fff8ee !important;color:#1f2937;font-size:13px;max-width:100%;width:auto;min-height:0}' +
      '.tml-link{background:none;border:0;padding:0 0 0 6px;color:#0b6aa2;font-size:12px;text-decoration:underline;cursor:pointer}';
    (document.head || document.documentElement).appendChild(st);
  }
})();
if(typeof module !== 'undefined' && module.exports) module.exports = (typeof window !== 'undefined' && window.glacialLineaMaq) || null;
