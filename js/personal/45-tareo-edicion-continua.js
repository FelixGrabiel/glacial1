/* =============================================================
   GLACIAL · TAREO — EDICIÓN CONTINUA (varias filas seguidas sin reinicios ni horas cruzadas)
   -------------------------------------------------------------
   Corrige, sobre la arquitectura vigente (un documento sync/tareos con un arreglo items, transacciones y cola local):

   1. IDENTIDAD ESTABLE: toda acción identifica  tareo + persona + campo  con la clave de tareoClavePersona() (id → DNI → nombre,
      normalizados). Si dos filas comparten clave (IDs repetidos, homónimos sin documento) se les asigna un `filaId` persistente
      (una sola vez, determinista) y la clave de fila pasa a ser «clave|#filaId». Nunca se modifica «la primera coincidencia»: una
      clave ambigua NO se aplica y se avisa. El índice solo numera.
   2. OPERACIONES CONCRETAS: cada edición es {tareoId, persona, campos cambiados, valor capturado, ts}. Se guarda aplicándola a la
      versión actual leída DENTRO de la transacción (no una copia vieja de la persona). Campo a campo gana el cambio más reciente
      (persona.camposTs), así dos sesiones que editan campos distintos de la misma persona conservan ambos.
   3. ACTUALIZACIONES RECIBIDAS: el listener de sync/tareos entrega los datos remotos a reconciliar(): sobre lo recibido se vuelven a
      aplicar las operaciones aún no confirmadas, de modo que ninguna edición pendiente se pierde ni se revierte en pantalla.
   4. SIN RECONSTRUIR LA TABLA: se actualiza solo la fila afectada y los indicadores; el orden de la vista se congela mientras se
      trabaja (se reordena con una acción explícita). Una fila con un campo activo no se reemplaza.
   5. ESTADO DE GUARDADO: Guardando / Guardado (solo tras confirmar la transacción) / No se pudo guardar · Reintentar. Los
      pendientes se conservan, los errores no bloquean y avisa al salir con cambios sin confirmar.
   ============================================================= */
(function instalarEdicionContinuaTareo(){
  'use strict';

  /* Campos que edita el supervisor (los calculados —horas, extras, tardanza— se recalculan sobre el trabajador correcto). */
  const CAMPOS = ['asistencia','registradoEn','registradoPor','horaIngreso','horaIngresoAuto','salidaRefrigerio','retornoRefrigerio','horaSalida','refrigerio','horasConfirmadas','horasConfirmadasFirma','observacion'];

  const copia = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const num = v => Number(v) || 0;
  const esc = v => (typeof escaparHTML === 'function' ? escaparHTML(v) : String(v == null ? '' : v));

  /* ---------- relojes e identificadores ---------- */
  let ultimoTs = 0;
  function nuevoTs(){
    const t = typeof tareoAhoraMs === 'function' ? tareoAhoraMs() : Date.now();
    ultimoTs = Math.max(t, ultimoTs + 1);
    return ultimoTs;
  }
  function hash(texto){
    let h = 5381;
    for(let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  let contadorFila = 0;
  function nuevoFilaId(){
    contadorFila++;
    return 'F' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + contadorFila.toString(36);
  }

  /* ---------- identidad ---------- */
  const claveBase = p => String(tareoClavePersona(p));
  function clavesUnicas(lista){
    const cuenta = new Map();
    lista.forEach(p => { const k = claveBase(p); cuenta.set(k, (cuenta.get(k) || 0) + 1); });
    const vistos = new Map();
    return lista.map(p => {
      const k = claveBase(p);
      if(cuenta.get(k) === 1) return k;
      if(p.filaId) return k + '|#' + p.filaId;
      const n = (vistos.get(k) || 0) + 1; vistos.set(k, n);
      return k + '|~' + n;                          // sin filaId: por orden (el aviso de ambigüedad lo ve el usuario)
    });
  }
  /* Clave que se pone en la fila (onclick) y en data-tareo-fila: la clave de la persona o, si se repite, con su filaId. */
  function claveFila(persona, lista){
    const k = claveBase(persona);
    if(persona.filaId && Array.isArray(lista) && lista.filter(x => claveBase(x) === k).length > 1) return k + '|#' + persona.filaId;
    return k;
  }
  /* Filas que comparten identificación y aún no tienen filaId: el identificador se asigna UNA sola vez, en la nube (dentro de una
     transacción), para que todos los dispositivos usen el mismo. Localmente solo se detecta y se solicita; mientras tanto la fila de
     una clave repetida no se edita (se avisa). */
  const idsSolicitados = new Map();
  function gruposRepetidos(lista){
    const g = new Map();
    lista.forEach((p, i) => { const k = claveBase(p); if(!g.has(k)) g.set(k, []); g.get(k).push({p, i}); });
    return [...g.entries()].filter(([, m]) => m.length > 1);
  }
  function faltanIds(tareo){
    const lista = tareo && Array.isArray(tareo.personal) ? tareo.personal : null;
    return !!lista && lista.length > 1 && gruposRepetidos(lista).some(([, m]) => m.some(x => !x.p.filaId));
  }
  /* Asignación determinista (solo se ejecuta sobre el documento de la nube): devuelve true si cambió algo. */
  function asignarIds(tareo){
    let cambio = false;
    gruposRepetidos(tareo.personal || []).forEach(([k, m]) => {
      const estaticos = x => [x.p.nombre, x.p.cargo, x.p.linea, x.p.dni, x.p.trabajadorId, x.p.area].map(v => String(v || '')).join('|');
      const usados = new Set(m.filter(x => x.p.filaId).map(x => x.p.filaId));
      m.filter(x => !x.p.filaId).sort((a, b) => estaticos(a).localeCompare(estaticos(b)) || a.i - b.i).forEach((x, n) => {
        let id = 'F-' + hash(String(tareo.id || '') + '|' + k + '|' + n);
        while(usados.has(id)) id += 'x';
        usados.add(id); x.p.filaId = id; cambio = true;
      });
    });
    return cambio;
  }
  function persistirIds(tareoId){
    try{
      const local = copiaLocal(tareoId);
      if(!local || typeof tareoAutorizadoEscribir !== 'function' || !tareoAutorizadoEscribir(local)) return;
      if(typeof db === 'undefined' || typeof db.runTransaction !== 'function') return;
      const operacion = window._tareoColaGuardado.catch(() => undefined).then(() => window.TareoNube.modificar([tareoId], ctx => {
        const t = ctx.obtener(tareoId);
        if(!t || !asignarIds(t)) return false;
        ctx.guardar(t);
        return true;
      }, {etiqueta: 'identificadores de fila'}));
      window._tareoColaGuardado = operacion;
      operacion.catch(e => console.warn('Tareo: no se pudieron guardar los identificadores de fila:', e && e.message || e));
    }catch(e){ console.warn('Tareo: identificadores de fila:', e && e.message || e); }
  }
  function asegurarFilaIds(tareo){
    try{
      if(!tareo || !faltanIds(tareo)) return;
      const ahora = Date.now();
      if(ahora - (idsSolicitados.get(tareo.id) || 0) < 15000) return;
      idsSolicitados.set(tareo.id, ahora);
      setTimeout(() => persistirIds(tareo.id), 0);
    }catch(_){ /* no crítico */ }
  }
  /* Busca a la persona de una operación o de una clave de fila. */
  function resolver(tareo, clave, filaId){
    const lista = tareo && Array.isArray(tareo.personal) ? tareo.personal : [];
    clave = String(clave == null ? '' : clave);
    const i = clave.indexOf('|#');
    if(i > 0){
      const fid = clave.slice(i + 2), p = lista.find(x => x.filaId === fid);
      return p ? {persona: p, clave: clave.slice(0, i), filaId: fid} : {};
    }
    const j = clave.indexOf('|~');
    if(j > 0){
      const base = clave.slice(0, j), n = Number(clave.slice(j + 2));
      const c = lista.filter(x => claveBase(x) === base);
      return c[n - 1] ? {persona: c[n - 1], clave: base} : {};
    }
    if(filaId){
      const p = lista.find(x => x.filaId === filaId && claveBase(x) === clave);
      if(p) return {persona: p, clave, filaId};
    }
    const c = lista.filter(x => claveBase(x) === clave);
    if(c.length === 1) return {persona: c[0], clave, filaId: c[0].filaId || ''};
    if(c.length > 1) return {ambigua: true};
    return {};
  }

  /* ---------- hora por campo ---------- */
  function tsDe(p, c){
    const t = p && p.camposTs;
    if(t && t[c] != null) return num(t[c]);
    if(t && t.__base != null) return num(t.__base);
    return num(p && p.actualizadoEn);
  }
  function asegurarTs(p){
    if(!p.camposTs) p.camposTs = {__base: num(p.actualizadoEn)};
    return p.camposTs;
  }
  function recalcular(p, tareoConfig){
    if(typeof recalcularPersonaTareo === 'function' && tareoConfig) recalcularPersonaTareo(p, tareoConfig);
  }

  /* Mezcla dos copias de la MISMA persona campo a campo (gana el cambio más reciente de cada campo). */
  function mezclarPersona(a, b){
    const baseEsA = num(a.actualizadoEn) >= num(b.actualizadoEn);
    const base = copia(baseEsA ? a : b), otro = baseEsA ? b : a;
    const ts = Object.assign({}, asegurarTs(base));
    CAMPOS.forEach(c => {
      const tb = tsDe(base, c), to = tsDe(otro, c);
      if(to > tb){
        if(c in otro) base[c] = copia(otro[c]); else delete base[c];
        ts[c] = to;
      }else if(ts[c] == null && (c in base) && tb > 0){
        ts[c] = tb;
      }
    });
    ts.__base = Math.max(num(ts.__base), num(otro.camposTs && otro.camposTs.__base));
    base.camposTs = ts;
    base.actualizadoEn = Math.max(num(a.actualizadoEn), num(b.actualizadoEn));
    if(!base.filaId && otro.filaId) base.filaId = otro.filaId;
    return base;
  }
  /* union=false: la lista y el orden son los de «principal» (Producción); union=true: unión de ambas (Mantenimiento). */
  function mezclarListas(principal, otra, union, config){
    const kp = clavesUnicas(principal), ko = clavesUnicas(otra);
    const mapaOtra = new Map(); otra.forEach((p, i) => mapaOtra.set(ko[i], p));
    const salida = [], vistos = new Set();
    principal.forEach((p, i) => {
      const o = mapaOtra.get(kp[i]);
      const m = o ? mezclarPersona(p, o) : copia(p);
      recalcular(m, config);
      salida.push(m); vistos.add(kp[i]);
    });
    if(union){
      otra.forEach((p, i) => { if(!vistos.has(ko[i])){ const m = copia(p); recalcular(m, config); salida.push(m); } });
    }
    return salida;
  }

  /* ---------- operaciones ---------- */
  function captura(persona){
    const o = {};
    CAMPOS.forEach(c => { o[c] = copia(persona[c]); });
    return o;
  }
  function diferencias(antes, persona){
    const campos = {};
    CAMPOS.forEach(c => {
      if(JSON.stringify(antes[c]) !== JSON.stringify(persona[c])) campos[c] = persona[c] === undefined ? '' : copia(persona[c]);
    });
    return campos;
  }
  function aplicarMarcas(persona, campos, ts){
    const t = asegurarTs(persona);
    Object.keys(campos).forEach(c => { t[c] = ts; });
    persona.actualizadoEn = Math.max(num(persona.actualizadoEn), ts);
  }
  /* Hora de cada campo ANTES de editar: si al guardar otro usuario cambió ese mismo campo después, es un conflicto (no se pisa). */
  function capturaTs(persona){
    const o = {};
    CAMPOS.forEach(c => { o[c] = tsDe(persona, c); });
    return o;
  }
  const igual = (a, b) => JSON.stringify(a === undefined ? '' : a) === JSON.stringify(b === undefined ? '' : b);
  function aplicarOp(tareo, op){
    const r = resolver(tareo, op.clave, op.filaId);
    if(!r.persona) return {ok: false, motivo: r.ambigua ? 'ambigua' : 'no_encontrada'};
    const p = r.persona, t = asegurarTs(p);
    let aplicados = 0;
    const conflictos = [];
    Object.keys(op.campos).forEach(c => {
      const actualTs = tsDe(p, c);
      const baseTs = op.base && op.base.ts ? num(op.base.ts[c]) : null;
      // Nadie cambió el campo desde que este usuario lo vio: su edición vale aunque el reloj de su equipo vaya atrasado.
      const loVio = baseTs !== null && actualTs <= baseTs;
      // Mismo campo cambiado por otro equipo después de lo que este usuario vio, con otro valor: no se sobrescribe sin aviso.
      // «Reintentar» sobre un conflicto (op.forzar) confirma que se quiere dejar el valor propio.
      if(!op.forzar && baseTs !== null && !loVio &&
         !igual(p[c], op.base.valores ? op.base.valores[c] : undefined) && !igual(p[c], op.campos[c])){
        conflictos.push({campo: c, suyo: copia(p[c]), mio: copia(op.campos[c])});
        return;
      }
      if(op.forzar || loVio || op.ts >= actualTs){
        p[c] = copia(op.campos[c]);
        t[c] = Math.max(op.ts, actualTs + (op.ts >= actualTs ? 0 : 1));    // la hora del campo nunca retrocede
        aplicados++;
      }else if(!igual(p[c], op.campos[c])){
        // Sin base (operación antigua) y con un valor más nuevo de otro equipo: tampoco se descarta en silencio.
        conflictos.push({campo: c, suyo: copia(p[c]), mio: copia(op.campos[c])});
      }
    });
    if(aplicados) p.actualizadoEn = Math.max(num(p.actualizadoEn), op.ts);
    recalcular(p, tareo);
    return {ok: true, aplicados, conflictos};
  }

  const ops = [];                     // cola de operaciones de este navegador
  const oyentes = new Set();
  let secuencia = 0;
  const TTL_GUARDADO_MS = 6000;
  function notificar(){
    if(window.TareoNube) window.TareoNube.guardarPendientes(ops);     // los no confirmados sobreviven a una recarga (24 h, por usuario)
    oyentes.forEach(f => { try{ f(); }catch(_){ /* vista no disponible */ } });
  }
  function alCambiar(f){ oyentes.add(f); return () => oyentes.delete(f); }

  function registrarOp(tareo, persona, campos, ts, clave, base){
    const op = {
      id: 'op' + (++secuencia) + '-' + ts, tareoId: tareo.id, clave: claveBase(persona), claveFila: clave || claveBase(persona),
      filaId: persona.filaId || '', nombre: persona.nombre || '', campos: copia(campos), ts, estado: 'pendiente', error: '', tGuardado: 0,
      base: base ? copia(base) : null
    };
    ops.push(op);
    notificar();
    return op;
  }
  const sinConfirmar = tareoId => ops.filter(o => o.estado !== 'guardado' && (!tareoId || o.tareoId === tareoId));
  /* Cambios que TODAVÍA se pueden guardar quedándose en la pantalla (enviándose o a la espera de reintentar). Los conflictos y los
     errores de permisos/tamaño no se resuelven esperando: se muestran en la fila con Reintentar/Descartar y no bloquean la salida. */
  const porGuardar = tareoId => ops.filter(o => (!tareoId || o.tareoId === tareoId) && (o.estado === 'pendiente' || o.estado === 'guardando' ||
    (o.estado === 'error' && o.tipoError !== 'permisos' && o.tipoError !== 'tamano')));
  /* Texto del aviso al salir; '' si no hay nada que esperar. */
  function avisoSalida(){
    const l = porGuardar();
    if(!l.length) return '';
    const nombres = [...new Set(l.map(o => o.nombre).filter(Boolean))];
    const quien = nombres.length ? ' (' + nombres.slice(0, 3).join(', ') + (nombres.length > 3 ? ' y ' + (nombres.length - 3) + ' más' : '') + ')' : '';
    const sinRed = l.some(o => o.tipoError === 'sin_conexion');
    return 'Hay ' + l.length + ' cambio(s) del tareo' + quien + ' que todavía se están guardando en la nube' + (sinRed ? ' (sin conexión)' : '') + '.\n\n' +
      'Espera unos segundos a que aparezca «Guardado en la nube ✓». Si sales ahora podrías perderlos. ¿Salir de todas formas?';
  }
  /* Quita a mano un cambio que no se puede guardar (conflicto o error). */
  function descartarFila(tareoId, claveFila){
    for(let i = ops.length - 1; i >= 0; i--){
      const o = ops[i];
      if(o.tareoId === tareoId && o.claveFila === claveFila && (o.estado === 'conflicto' || o.estado === 'error')) ops.splice(i, 1);
    }
    notificar();
  }
  function descartarNoGuardables(tareoId){
    for(let i = ops.length - 1; i >= 0; i--){
      const o = ops[i];
      if((!tareoId || o.tareoId === tareoId) && (o.estado === 'conflicto' || (o.estado === 'error' && (o.tipoError === 'permisos' || o.tipoError === 'tamano')))) ops.splice(i, 1);
    }
    notificar();
  }
  const hayOpsSinEnviar = tareoId => ops.some(o => o.estado === 'pendiente' && (!tareoId || o.tareoId === tareoId));
  const hayPendientes = () => sinConfirmar().length > 0 || (typeof window._tareoEscriturasPendientes === 'number' && window._tareoEscriturasPendientes > 0);

  const legacy = new Map();           // copias completas en vuelo (guardados que no son una edición de persona)
  function legacyIniciar(c){ legacy.set(c.id, c); return c; }
  function legacyTerminar(c){ if(legacy.get(c.id) === c) legacy.delete(c.id); }

  function copiaLocal(id){
    try{ const t = obtenerTareos().find(x => x.id === id); return t ? copia(t) : null; }
    catch(_){ return null; }
  }

  function enviar(){
    const lote = ops.filter(o => o.estado === 'pendiente' || o.estado === 'error');
    if(!lote.length) return;
    if(typeof db === 'undefined' || typeof db.runTransaction !== 'function'){
      lote.forEach(o => { o.estado = 'error'; o.error = 'Sin conexión con la base de datos.'; });
      notificar(); return;
    }
    lote.forEach(o => { o.estado = 'guardando'; o.error = ''; });
    window._tareoEscriturasPendientes = (window._tareoEscriturasPendientes || 0) + 1;
    notificar();
    const ids = [...new Set(lote.map(o => o.tareoId))];
    // Solo los tareos de estas operaciones (13n-tareo-nube.js): con TAREO_POR_DOCUMENTO cada uno es su propio documento.
    const ejecutar = () => window.TareoNube.modificar(ids, ctx => {
      // Dentro de la transacción solo hay cálculo puro (puede reejecutarse): sin alertas, auditoría ni cambios visuales.
      const resultados = [];
      const tocados = new Map();
      lote.slice().sort((a, b) => a.ts - b.ts).forEach(op => {
        let t = tocados.get(op.tareoId) || ctx.obtener(op.tareoId);
        if(!t){
          t = copiaLocal(op.tareoId);
          if(!t){ resultados.push({op, ok: false, motivo: 'tareo_no_encontrado'}); return; }
        }
        const r = aplicarOp(t, op);
        resultados.push(Object.assign({op}, r));
        if(r.ok && r.aplicados) t.actualizadoEn = Math.max(num(t.actualizadoEn), op.ts);
        tocados.set(op.tareoId, t);
      });
      tocados.forEach(t => ctx.guardar(t));
      return resultados;
    }, {etiqueta: 'asistencia'});
    const operacion = window._tareoColaGuardado.catch(() => undefined).then(ejecutar);
    window._tareoColaGuardado = operacion;
    operacion.then(resultados => {
      const ahora = Date.now();
      (resultados || []).forEach(r => {
        if(r.ok && r.conflictos && r.conflictos.length){
          r.op.estado = 'conflicto'; r.op.tipoError = 'conflicto';
          r.op.error = 'Otro usuario cambió ' + r.conflictos.map(x => x.campo + ' a «' + (x.suyo === undefined || x.suyo === '' ? 'vacío' : x.suyo) + '»').join(', ') +
            ' mientras editabas; se conservó su valor. Revisa y pulsa Reintentar si quieres dejar el tuyo.';
          r.op.forzar = false;
        }else if(r.ok){ r.op.estado = 'guardado'; r.op.tGuardado = ahora; r.op.error = ''; r.op.tipoError = ''; }
        else if(r.motivo === 'tareo_no_encontrado' || (r.motivo === 'no_encontrada' && r.op.restaurada)){
          // El tareo ya no existe, o la persona ya no está en él desde una sesión anterior (otro usuario la quitó, o se depuró un duplicado):
          // no hay dónde guardar el cambio y reintentar nunca lo resolverá. Antes quedaba para siempre como «sin confirmar» (24 h en este
          // equipo, renovándose) y el aviso de salida aparecía en cada navegación. Se descarta y queda constancia en la consola.
          r.op.estado = 'descartado';
          console.warn('Tareo: se descartó un cambio de ' + (r.op.nombre || r.op.clave) + ' en ' + r.op.tareoId + ' porque ' +
            (r.motivo === 'tareo_no_encontrado' ? 'el tareo ya no existe.' : 'la persona ya no está en ese tareo.'));
        }else{
          r.op.estado = 'conflicto'; r.op.tipoError = 'identidad';
          r.op.error = r.motivo === 'ambigua' ? 'La fila es ambigua (varias personas con la misma identificación).'
            : r.motivo === 'tareo_no_encontrado' ? 'El tareo ya no existe.' : 'No se encontró a la persona en el tareo guardado.';
        }
      });
    }).catch(err => {
      const c = window.TareoNube.clasificarError(err);
      lote.forEach(o => { if(o.estado === 'guardando'){ o.estado = 'error'; o.tipoError = c.tipo; o.error = c.mensaje; } });
      console.error('TAREO: error guardando operaciones (' + c.tipo + '): ' + c.tecnico);
      // Conflicto, conexión o fallo temporal: quedan pendientes (y guardados en este equipo) y se reintentan solos al volver la conexión
      // o a los 30 s, sin duplicar (cada operación fija su campo con su hora). Permisos: no se reintenta.
      if(c.reintentable) programarReintento();
    }).finally(() => {
      window._tareoEscriturasPendientes = Math.max(0, (window._tareoEscriturasPendientes || 0) - 1);
      for(let i = ops.length - 1; i >= 0; i--) if(ops[i].estado === 'descartado') ops.splice(i, 1);
      notificar();
      limpiarConfirmadas();
      if(hayOpsSinEnviar()) enviar();
      if(typeof tareoRefrescarFormularioRemoto === 'function' && !(window._tareoEscriturasPendientes > 0)) tareoRefrescarFormularioRemoto();
    });
  }
  let reintentoProgramado = 0, rondasAuto = 0;
  function programarReintento(){
    if(reintentoProgramado || rondasAuto >= 5) return;
    rondasAuto++;
    const lanzar = () => {
      if(!reintentoProgramado) return;
      clearTimeout(reintentoProgramado); reintentoProgramado = 0;
      if(typeof window.removeEventListener === 'function') window.removeEventListener('online', lanzar);
      ops.forEach(o => { if(o.estado === 'error' && o.tipoError !== 'permisos' && o.tipoError !== 'tamano') o.estado = 'pendiente'; });
      enviar();
    };
    reintentoProgramado = setTimeout(lanzar, 30000);
    if(typeof window.addEventListener === 'function') window.addEventListener('online', lanzar);
  }
  function reintentar(){
    rondasAuto = 0;
    // Un conflicto de campo se reintenta FORZANDO el valor propio: es la decisión explícita del usuario tras ver el aviso.
    ops.forEach(o => {
      if(o.estado === 'error') o.estado = 'pendiente';
      else if(o.estado === 'conflicto' && o.tipoError === 'conflicto'){ o.estado = 'pendiente'; o.forzar = true; }
    });
    notificar();
    enviar();
  }
  let limpieza = 0;
  function limpiarConfirmadas(){
    clearTimeout(limpieza);
    limpieza = setTimeout(() => {
      const ahora = Date.now();
      for(let i = ops.length - 1; i >= 0; i--) if(ops[i].estado === 'guardado' && ahora - ops[i].tGuardado > TTL_GUARDADO_MS) ops.splice(i, 1);
      notificar();
      if(ops.some(o => o.estado === 'guardado')) limpiarConfirmadas();
    }, TTL_GUARDADO_MS + 100);
  }

  /* Lo recibido de Firestore + las operaciones todavía no confirmadas (nada pendiente se pierde ni se revierte). */
  let restaurados = false;
  function restaurarPendientes(){
    if(restaurados || !window.TareoNube) return;
    const guardadas = window.TareoNube.leerPendientes();
    if(typeof state === 'undefined' || !state.user) return;
    restaurados = true;
    if(!guardadas.length) return;
    guardadas.forEach(g => {
      if(!g || ops.some(o => o.id === g.id)) return;            // la misma operación no se agrega dos veces
      ops.push(Object.assign({}, g, {estado: 'pendiente', error: '', tGuardado: 0, restaurada: true}));
      secuencia = Math.max(secuencia, guardadas.length);
    });
    console.info('Tareo: se recuperaron ' + guardadas.length + ' cambio(s) pendientes de sincronización de este equipo.');
    setTimeout(enviar, 0);
  }
  function reconciliar(items){
    try{
      restaurarPendientes();
      if(!Array.isArray(items)) return items;
      const ahora = Date.now();
      const pend = ops.filter(o => o.estado !== 'guardado' || ahora - o.tGuardado < TTL_GUARDADO_MS);
      if(!pend.length && !legacy.size) return items;
      legacy.forEach(c => {
        const i = items.findIndex(t => t.id === c.id);
        if(i >= 0 && typeof tareoFusionar === 'function') items[i] = tareoFusionar(items[i], copia(c));
        else if(i < 0) items.push(copia(c));
      });
      pend.slice().sort((a, b) => a.ts - b.ts).forEach(op => {
        const t = items.find(x => x.id === op.tareoId);
        if(t) aplicarOp(t, op);
      });
      return items;
    }catch(e){
      console.warn('Tareo: no se pudo reconciliar la actualización recibida:', e && e.message || e);
      return items;
    }
  }

  /* ---------- vista: orden estable, filas e indicadores ---------- */
  const vista = {tareoId: '', orden: [], claves: new Set(), claveMain: []};
  function ordenarVista(tareo, personal){
    const nueva = vista.tareoId !== tareo.id;
    const ks = clavesUnicas(personal);
    if(nueva || !vista.orden.length){
      vista.tareoId = tareo.id; vista.orden = ks.slice();
      return personal;
    }
    const pos = new Map(vista.orden.map((k, i) => [k, i]));
    const pares = personal.map((p, i) => ({p, k: ks[i], o: pos.has(ks[i]) ? pos.get(ks[i]) : 1e9 + i}));
    pares.sort((a, b) => a.o - b.o);
    vista.orden = pares.map(x => x.k);
    return pares.map(x => x.p);
  }
  function resetVista(){ vista.tareoId = ''; vista.orden = []; }
  /* Quita repetidos por DNI o ID (como siempre) pero NO combina personas que solo coinciden en el nombre: dos homónimos sin documento
     son dos filas (si hay duda se conservan las marcaciones de ambos). */
  function deduplicarPersonal(lista){
    const vistos = new Set();
    return (Array.isArray(lista) ? lista : []).filter(p => {
      const claves = typeof tareoIdentidades === 'function' ? tareoIdentidades(p) : [];
      if(!claves.length) return false;
      if(claves.every(k => k.indexOf('NOM:') === 0)) return true;
      if(claves.some(k => vistos.has(k))) return false;
      claves.forEach(k => vistos.add(k));
      return true;
    });
  }
  function reordenarVista(){
    vista.orden = [];
    const t = typeof tareoObtenerActual === 'function' ? tareoObtenerActual() : null;
    if(t && typeof renderTareoFormulario === 'function' && !campoActivo()) renderTareoFormulario(t);
  }
  function registrarRender(tareo){
    vista.tareoId = tareo.id;
    vista.claves = new Set(clavesUnicas(tareo.personal || []));
  }

  function filasDom(){
    return Array.from(document.querySelectorAll('#tareo-form-view ~ .panel tr[data-tareo-fila], #main tr[data-tareo-fila]'));
  }
  function campoActivo(dentro){
    const a = document.activeElement, main = document.getElementById('main');
    if(!a || !main || !main.contains(a) || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
    return dentro ? dentro.contains(a) : true;
  }
  function firma(p){
    return [p.asistencia, p.horaIngreso, p.horaIngresoAuto, p.salidaRefrigerio, p.retornoRefrigerio, p.horaSalida, p.horasTrabajadas,
      p.horasExtras, p.tardanzaMinutos, p.refrigerio, p.salidaEditada, p.salidaOriginal, p.trabajoEnDescanso, p.linea, p.cargo, p.horasConfirmadas, p.motivoRevision, p.observacion].map(v => String(v == null ? '' : v)).join('¦');
  }
  function reemplazarFila(tr, persona, tareo){
    const indice = Number(tr.getAttribute('data-tareo-persona')) || 0;
    const filtro = typeof tareoNormalizarTexto === 'function' ? tareoNormalizarTexto(typeof tareoFiltroTexto === 'string' ? tareoFiltroTexto : '') : '';
    const html = renderFilaPersonalTareo(persona, indice, tareo.id, filtro, tareo.personal);
    const t = document.createElement('tbody');
    t.innerHTML = html.trim();
    const nueva = t.firstElementChild;
    if(!nueva) return;
    // Si el foco estaba en esta fila (p. ej. Enter en una hora) se devuelve al mismo control.
    let idx = -1;
    const a = document.activeElement;
    if(a && tr.contains(a)) idx = Array.from(tr.querySelectorAll('input,select,button')).indexOf(a);
    tr.replaceWith(nueva);
    if(idx >= 0){ const c = nueva.querySelectorAll('input,select,button')[idx]; if(c) c.focus({preventScroll: true}); }
  }
  function actualizarIndicadores(tareo){
    const grid = document.querySelector('#tareo-form-view ~ .tareo-kpi-grid, .tareo-kpi-grid');
    if(!grid || typeof tareoContadores !== 'function') return;
    const set = new Set(vista.claveMain);
    const lista = tareo.personal || [], ks = clavesUnicas(lista);
    const personal = lista.filter((p, i) => set.has(ks[i]));
    const c = tareoContadores(personal.length ? personal : lista, tareo.jornadaNormal);
    const k = grid.querySelectorAll('.tareo-kpi');
    if(k.length < 4) return;
    k[0].querySelector('strong').textContent = c.registrados + '/' + c.total;
    k[0].querySelector('small').textContent = c.pendientes + ' pendientes';
    k[1].querySelector('strong').textContent = c.asistieron;
    k[2].querySelector('strong').textContent = c.tardanzas;
    k[2].querySelector('strong').className = c.tardanzas ? 'tareo-warn' : '';
    k[3].querySelector('strong').textContent = c.ausencias;
  }
  /* Pone al día lo que se ve SIN reconstruir la pantalla. Devuelve false si hay un cambio de estructura (personas nuevas/quitadas). */
  function sincronizarVista(tareo, opc){
    try{
      if(!tareo || !document.getElementById('tareo-form-view') || tareo.id !== vista.tareoId) return true;
      const actuales = new Set(clavesUnicas(tareo.personal || []));
      if(actuales.size !== vista.claves.size || [...actuales].some(k => !vista.claves.has(k))) return false;
      const lista = tareo.personal || [], ks = clavesUnicas(lista);
      const porClave = new Map(lista.map((p, i) => [ks[i], p]));
      filasDom().forEach(tr => {
        const p = porClave.get(tr.getAttribute('data-tareo-fila'));
        if(!p) return;
        const f = firma(p);
        const forzar = opc && opc.persona === p;
        if(tr.getAttribute('data-tareo-firma') === f && !forzar) return;
        if(!forzar && campoActivo(tr)) return;             // se pondrá al día al salir del campo
        reemplazarFila(tr, p, tareo);
      });
      actualizarIndicadores(tareo);
      pintarEstados();
      return true;
    }catch(e){
      console.warn('Tareo: no se pudo actualizar la fila:', e && e.message || e);
      return false;
    }
  }

  function estadoDe(clave, tareoId){
    const mias = ops.filter(o => o.tareoId === tareoId && o.claveFila === clave);
    if(mias.some(o => o.estado === 'conflicto')) return 'conflicto';
    if(mias.some(o => o.estado === 'error' && o.tipoError === 'permisos')) return 'permisos';
    if(mias.some(o => o.estado === 'error')) return 'error';
    if(mias.some(o => o.estado === 'pendiente' || o.estado === 'guardando')) return 'guardando';
    if(mias.some(o => o.estado === 'guardado' && Date.now() - o.tGuardado < 2500)) return 'guardado';
    return '';
  }
  function pintarEstados(){
    const filas = document.querySelectorAll('tr[data-tareo-fila]');
    filas.forEach(tr => {
      const sp = tr.querySelector('[data-tar2-est]');
      if(!sp) return;
      const e = estadoDe(tr.getAttribute('data-tareo-fila'), vista.tareoId);
      if(sp.getAttribute('data-e') === e) return;
      sp.setAttribute('data-e', e);
      sp.className = 'tar2-est' + (e ? ' tar2-est-' + e : '');
      sp.textContent = e === 'guardando' ? 'Guardando…' : e === 'guardado' ? 'Guardado en la nube ✓' : e === 'error' ? 'Pendiente de sincronización'
        : e === 'conflicto' ? 'Conflicto: revisar' : e === 'permisos' ? 'Error de permisos' : '';
      const detalle = ops.filter(o => o.tareoId === vista.tareoId && o.claveFila === tr.getAttribute('data-tareo-fila') && o.error).map(o => o.error)[0];
      if(detalle) sp.title = detalle; else sp.removeAttribute('title');
      if(e === 'error' || e === 'conflicto'){
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'tar2-est-btn'; b.textContent = 'Reintentar';
        b.onclick = reintentar; sp.appendChild(b);
        const fila = tr.getAttribute('data-tareo-fila'), tid = vista.tareoId;
        const d = document.createElement('button');
        d.type = 'button'; d.className = 'tar2-est-btn'; d.textContent = 'Descartar';
        d.title = 'Quitar este cambio sin guardarlo (se mantiene lo que está en la nube)';
        d.onclick = () => { if(confirm('¿Descartar el cambio pendiente de esta fila? Se mantendrá lo que está guardado en la nube.')) descartarFila(tid, fila); };
        sp.appendChild(d);
      }
    });
    const g = document.getElementById('tareo-estado-guardado');
    if(g){
      const mios = sinConfirmar(vista.tareoId);
      const err = mios.filter(o => o.estado === 'error' || o.estado === 'conflicto');
      const pend = mios.filter(o => o.estado === 'pendiente' || o.estado === 'guardando');
      const reciente = ops.some(o => o.tareoId === vista.tareoId && o.estado === 'guardado');
      let txt = '', cls = '';
      const conf = err.filter(o => o.estado === 'conflicto'), perm = err.filter(o => o.tipoError === 'permisos');
      if(perm.length){ txt = 'Error de permisos: ' + window.TareoNube.MENSAJES.permisos; cls = 'error'; }
      else if(conf.length){ txt = conf.length + ' conflicto(s) que requieren revisión'; cls = 'error'; }
      else if(err.length){ txt = err.length + ' cambio(s) pendientes de sincronización' + (err.some(o => o.tipoError === 'sin_conexion') ? ' (sin conexión)' : ''); cls = 'error'; }
      else if(pend.length){ txt = 'Guardando…'; cls = 'guardando'; }
      else if(reciente){ txt = 'Tareo guardado en la nube ✓'; cls = 'guardado'; }
      if(g.getAttribute('data-e') !== cls + '|' + txt){
        g.setAttribute('data-e', cls + '|' + txt);
        g.className = 'tareo-guardado' + (cls ? ' tareo-guardado-' + cls : '');
        g.textContent = txt;
        if(cls === 'error'){
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'tar2-est-btn'; b.textContent = 'Reintentar'; b.onclick = reintentar;
          g.appendChild(b);
          if(conf.length || perm.length){
            const tid = vista.tareoId, d = document.createElement('button');
            d.type = 'button'; d.className = 'tar2-est-btn'; d.textContent = 'Descartar';
            d.onclick = () => { if(confirm('¿Descartar los cambios que no se pudieron guardar? Se mantendrá lo que está guardado en la nube.')) descartarNoGuardables(tid); };
            g.appendChild(d);
          }
        }
      }
    }
  }
  alCambiar(pintarEstados);
  // Al salir de un campo, las filas que se quedaron pendientes de actualizar (por estar en uso) se ponen al día.
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      try{
        if(!campoActivo() && typeof tareoRefrescarFormularioRemoto === 'function') tareoRefrescarFormularioRemoto();
      }catch(_){ /* vista no disponible */ }
    }, 60);
  });

  /* Avisa al cerrar la pestaña con cambios sin confirmar. */
  window.addEventListener('beforeunload', evento => {
    if(porGuardar().length){ evento.preventDefault(); evento.returnValue = ''; return ''; }
  });

  function estilos(){
    if(typeof document === 'undefined' || document.getElementById('tareo-edicion-css')) return;
    const s = document.createElement('style'); s.id = 'tareo-edicion-css';
    s.textContent =
      '.tar2-est{display:block;font-size:11px;min-height:14px;color:#5a6b78}.tar2-est-guardando{color:#8a6d1d}.tar2-est-guardado{color:#1e7f4e}.tar2-est-error{color:#9a5b00;font-weight:700}.tar2-est-conflicto{color:#b42318;font-weight:700}.tar2-est-permisos{color:#b42318;font-weight:700}' +
      '.tar2-est-btn{margin-left:6px;border:1px solid #b42318;background:#fff;color:#b42318;border-radius:6px;padding:1px 8px;font-size:11px;cursor:pointer}' +
      '.tareo-guardado{display:inline-flex;align-items:center;gap:6px;margin-left:10px;font-size:12px;color:#5a6b78}' +
      '.tareo-guardado-guardando{color:#8a6d1d}.tareo-guardado-guardado{color:#1e7f4e}.tareo-guardado-error{color:#b42318;font-weight:700}';
    document.head.appendChild(s);
  }
  if(typeof document !== 'undefined') estilos();

  /* =========================================================
     QUITAR PERSONAL DEL TAREO (personas que ya no trabajan)
     ---------------------------------------------------------
     La persona sale del tareo y queda una EXCLUSIÓN dentro del propio tareo (tareo.personalExcluido) para que la sincronización con la
     rotación Excel / Mantenimiento / maquinistas no la vuelva a traer. Si se indica que «ya no trabaja», la exclusión es permanente:
     rige también para los tareos de esa área que se creen o sincronicen desde esa fecha. Restaurar es una exclusión inactiva más
     reciente (gana siempre la entrada más nueva por persona). Quién, cuándo y qué marcaciones tenía quedan en la auditoría
     (QUITAR_PERSONAL) y en la propia entrada. No borra a la persona de Trabajadores ni de la rotación.
     ========================================================= */
  const idsDe = p => (typeof tareoIdentidades === 'function' ? tareoIdentidades(p) : []);
  const entradasDe = t => (t && Array.isArray(t.personalExcluido) ? t.personalExcluido : []);
  /* Una regla «incluir desde» de un solo turno (e.turno) no cuenta para tareos del otro turno. Si el turno del tareo no se conoce, cuenta. */
  const turnoNorm = t => (typeof normalizarTurno === 'function' ? normalizarTurno(t) : String(t || ''));
  const turnoDeReglaAplica = (e, tareo) => !(e && e.incluir && e.turno && tareo && tareo.turno && turnoNorm(e.turno) !== turnoNorm(tareo.turno));
  /* Devuelve una función persona → ¿excluida? para un tareo (existente o un {area, fecha, turno} de un tareo por crear). */
  function filtroExclusion(tareo){
    const candidatas = [];
    try{
      const area = typeof tareoAreaDe === 'function' ? tareoAreaDe(tareo) : (tareo && tareo.area);
      entradasDe(tareo).forEach(e => candidatas.push(e));
      if(!(tareo && tareo._soloPropias)) obtenerTareos().forEach(t => {
        if(!t || t.id === (tareo && tareo.id) || tareoAreaDe(t) !== area) return;
        entradasDe(t).forEach(e => { if(e && e.permanente && String(tareo.fecha || '') >= String(e.desde || '') && turnoDeReglaAplica(e, tareo)) candidatas.push(e); });
      });
    }catch(_){ /* sin exclusiones */ }
    if(!candidatas.length) return () => false;
    return persona => {
      const ids = idsDe(persona);
      if(!ids.length) return false;
      let mejor = null;
      candidatas.forEach(e => { if((e.ids || []).some(i => ids.includes(i)) && (!mejor || num(e.en) > num(mejor.en))) mejor = e; });
      return !!(mejor && mejor.activa);
    };
  }
  function mezclarExcluidos(a, b){
    const todas = [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])];
    const salida = [];
    todas.forEach(e => {
      if(!e) return;
      const i = salida.findIndex(x => (x.ids || []).some(id => (e.ids || []).includes(id)));
      if(i < 0) salida.push(e); else if(num(e.en) > num(salida[i].en)) salida[i] = e;
    });
    return salida;
  }
  /* Quita de una lista las personas con exclusión activa en las entradas dadas (la entrada más nueva por persona decide). */
  function filtrarExcluidos(lista, entradas){
    if(!entradas || !entradas.length) return lista;
    const excl = filtroExclusion({id: '', area: undefined, fecha: '', personalExcluido: entradas, _soloPropias: true});
    return lista.filter(p => !excl(p));
  }
  function descartarOps(tareoId, clave){
    for(let i = ops.length - 1; i >= 0; i--){
      if(ops[i].tareoId === tareoId && ops[i].clave === clave && ops[i].estado !== 'guardando') ops.splice(i, 1);
    }
    notificar();
  }
  const tieneMarcas = p => !!(p && (p.asistencia || p.horaIngreso || p.salidaRefrigerio || p.retornoRefrigerio || p.horaSalida));

  /* Tareos de la MISMA área a los que alcanza «quitar»: este tareo siempre; «desde» = fecha >= desde; «todos» = cualquier fecha. Solo cuenta los que
     realmente tienen a la persona y se pueden modificar (permiso y tareo no cerrado); los demás se informan aparte. */
  function alcanceQuitar(tareo, p, alcance, desde){
    if(alcance === 'este') return {tareos: [tareo], conMarcas: tieneMarcas(p) ? 1 : 0, bloqueados: 0};
    const ids = idsDe(p), area = typeof tareoAreaDe === 'function' ? tareoAreaDe(tareo) : tareo.area;
    const piso = alcance === 'todos' ? '' : String(desde || tareo.fecha || '');
    const lista = [tareo]; let conMarcas = tieneMarcas(p) ? 1 : 0, bloqueados = 0;
    obtenerTareos().forEach(t => {
      if(!t || t.id === tareo.id || tareoAreaDe(t) !== area) return;
      if(piso && String(t.fecha || '') < piso) return;
      const q = (t.personal || []).find(x => idsDe(x).some(i => ids.includes(i)));
      if(!q) return;
      if(typeof tareoAutorizadoEscribir === 'function' && !tareoAutorizadoEscribir(t)){ bloqueados++; return; }
      lista.push(t); if(tieneMarcas(q)) conMarcas++;
    });
    return {tareos: lista, conMarcas, bloqueados};
  }
  const FECHA_VALIDA = f => /^\d{4}-\d{2}-\d{2}$/.test(String(f || '')) && !Number.isNaN(new Date(f + 'T00:00:00').getTime());
  const hayModal = () => typeof document !== 'undefined' && !!document.getElementById('modal-root');

  /* quitarPersonal(clave)            → con pantalla abre la ventana de alcance; sin pantalla (pruebas) usa las dos confirmaciones de siempre.
     quitarPersonal(clave, {alcance}) → ejecuta ya: alcance 'este' | 'desde' (+ desde 'YYYY-MM-DD') | 'todos'. Devuelve {quitados, conMarcas, bloqueados}. */
  function quitarPersonal(clave, opc){
    const tareo = typeof tareoObtenerActual === 'function' ? tareoObtenerActual() : null;
    if(!tareo) return;
    if(typeof tareoPuedeEditar !== 'function' || !tareoPuedeEditar(tareo) || (typeof esUsuarioSoloConsulta === 'function' && esUsuarioSoloConsulta(state.user))){
      alert('No tienes permiso para modificar el Tareo de ' + tareoAreaDe(tareo) + '.');
      return;
    }
    const r = resolver(tareo, clave);
    if(r.ambigua || String(clave).indexOf('|~') > 0){
      alert('No se puede saber con certeza a qué persona corresponde esta fila (varias comparten la misma identificación). No se quitó a nadie.');
      return;
    }
    const p = r.persona;
    if(!p) return;
    if(!opc && hayModal()){ abrirModalQuitar(clave); return; }
    let alcance, desde;
    if(opc){
      alcance = ['este', 'desde', 'todos'].includes(opc.alcance) ? opc.alcance : 'este';
      desde = alcance === 'desde' ? String(opc.desde || '') : (alcance === 'todos' ? '0000-01-01' : tareo.fecha);
      if(alcance === 'desde' && !FECHA_VALIDA(desde)){ alert('Elige una fecha válida.'); return; }
    }else{
      const aviso = tieneMarcas(p)
        ? '\n\nOJO: tiene asistencia u horas registradas en este tareo; se quitarán junto con ella.' : '';
      if(!confirm('¿Quitar a ' + (p.nombre || 'esta persona') + ' de este tareo?' + aviso + '\n\nNo se elimina de Trabajadores ni de la rotación.')) return;
      const permanenteConfirmado = confirm(
        '¿' + (p.nombre || 'Esta persona') + ' ya no trabaja aquí?\n\n' +
        'Aceptar: no volverá a aparecer en los tareos de esta área desde el ' + tareo.fecha + ' en adelante.\n' +
        'Cancelar: se quita solo de este tareo.');
      alcance = permanenteConfirmado ? 'desde' : 'este'; desde = tareo.fecha;
    }
    const permanente = alcance !== 'este';
    const u = (typeof state !== 'undefined' && state.user) || {};
    const alc = alcanceQuitar(tareo, p, alcance, desde);
    const entrada = {
      clave: claveBase(p), ids: idsDe(p), nombre: p.nombre || '', dni: p.dni || '', cargo: p.cargo || '', linea: p.linea || '',
      trabajadorId: p.trabajadorId || '', tipoDocumento: p.tipoDocumento || 'DNI', por: u.nombre || u.username || '',
      en: nuevoTs(), activa: true, permanente, desde: alcance === 'este' ? tareo.fecha : desde, alcance, teniaMarcas: tieneMarcas(p)
    };
    tareo.personalExcluido = [...entradasDe(tareo).filter(e => !(e.ids || []).some(i => entrada.ids.includes(i))), entrada];
    tareo.personal = (tareo.personal || []).filter(x => x !== p);
    descartarOps(tareo.id, claveBase(p));
    guardarTareoEnMemoria(tareo);
    // «desde» y «todos»: también sale de los tareos ya creados de esta área (los que se puedan modificar).
    alc.tareos.forEach(t => {
      if(t.id === tareo.id) return;
      const antes = (t.personal || []).length;
      t.personal = (t.personal || []).filter(x => !idsDe(x).some(i => entrada.ids.includes(i)));
      if(t.personal.length === antes) return;
      descartarOps(t.id, claveBase(p));
      guardarTareoEnMemoria(t);
    });
    renderTareoFormulario(tareo);
    return {quitados: alc.tareos.length, conMarcas: alc.conMarcas, bloqueados: alc.bloqueados};
  }

  /* ---------- ventana «Quitar personal» ---------- */
  let qm = null;   // {clave, alcance, desde}
  const fechaLinda = f => typeof formatearFecha === 'function' ? formatearFecha(f) : String(f || '');
  function abrirModalQuitar(clave){
    const tareo = tareoObtenerActual(); if(!tareo) return;
    qm = {clave, alcance: 'este', desde: tareo.fecha};
    dibujarModalQuitar();
  }
  function dibujarModalQuitar(){
    const root = document.getElementById('modal-root'), tareo = tareoObtenerActual();
    if(!root || !tareo || !qm) return;
    const p = resolver(tareo, qm.clave).persona; if(!p) return;
    const area = typeof tareoAreaDe === 'function' ? tareoAreaDe(tareo) : '';
    const op = (v, titulo, ayuda, extra) => '<label class="tar2-qm-op"><input type="radio" name="tar2-qm-alcance" value="' + v + '"' + (qm.alcance === v ? ' checked' : '') +
      ' onchange="TareoEd.qmAlcance(this.value)"><span><strong>' + titulo + '</strong>' + (extra || '') + '<small class="small-muted">' + ayuda + '</small></span></label>';
    root.innerHTML =
      '<div class="modal-backdrop" onclick="if(event.target===this)TareoEd.qmCerrar()"><div class="modal" style="max-width:560px;width:96%;">' +
      '<div class="modal-head"><h3>Quitar a ' + esc(p.nombre || 'esta persona') + '</h3><button class="modal-close" onclick="TareoEd.qmCerrar()">✕</button></div>' +
      '<div class="modal-body">' +
        '<p class="small-muted" style="margin:0 0 10px;">' + esc(p.cargo || 'Sin cargo') + ' · ' + esc(p.tipoDocumento || 'DNI') + ' ' + esc(p.dni || '—') + ' · Tareo de ' + esc(area) + ' del ' + esc(fechaLinda(tareo.fecha)) + '</p>' +
        (tieneMarcas(p) ? '<div class="tar2-qm-aviso">Tiene asistencia u horas registradas en este tareo; se quitarán junto con ella.</div>' : '') +
        '<div class="tar2-qm-ops">' +
          op('este', 'Solo este tareo', 'Mañana vuelve a aparecer si sigue en la rotación.') +
          op('desde', 'Desde una fecha en adelante', 'Ya no trabaja aquí: sale de los tareos de ' + esc(area) + ' desde esa fecha, los que ya existen y los que se creen.',
            ' <input type="date" id="tar2-qm-fecha" value="' + esc(qm.desde) + '"' + (qm.alcance === 'desde' ? '' : ' disabled') + ' oninput="TareoEd.qmFecha(this.value)">') +
          op('todos', 'De todos los tareos', 'Borra a la persona de todos los tareos de ' + esc(area) + ', pasados y futuros. Úsalo solo si se registró por error.') +
        '</div>' +
        '<div id="tar2-qm-resumen" class="tar2-qm-resumen" role="status"></div>' +
        '<label id="tar2-qm-confirma-fila" class="tar2-qm-confirma" hidden><input type="checkbox" id="tar2-qm-confirma"> Entiendo que se borrarán las marcaciones de esos tareos.</label>' +
        '<p class="small-muted" style="margin:10px 0 0;">No se elimina de Trabajadores ni de la rotación. Queda registrado en la auditoría.</p>' +
        '<div class="actions-row"><button class="btn btn-ghost" onclick="TareoEd.qmCerrar()">Cancelar</button><button class="btn btn-danger" onclick="TareoEd.qmConfirmar()">Quitar</button></div>' +
      '</div></div></div>';
    actualizarResumenQuitar();
  }
  function actualizarResumenQuitar(){
    const tareo = tareoObtenerActual(), cont = document.getElementById('tar2-qm-resumen'); if(!tareo || !cont || !qm) return;
    const p = resolver(tareo, qm.clave).persona; if(!p) return;
    const desde = qm.alcance === 'todos' ? '0000-01-01' : qm.desde;
    const f = document.getElementById('tar2-qm-fecha'); if(f) f.disabled = qm.alcance !== 'desde';
    if(qm.alcance === 'desde' && !FECHA_VALIDA(qm.desde)){ cont.textContent = 'Elige una fecha válida.'; return; }
    const a = alcanceQuitar(tareo, p, qm.alcance, desde), n = a.tareos.length;
    let t = qm.alcance === 'este' ? 'Se quitará de este tareo.' : 'Se quitará de ' + n + ' tareo' + (n === 1 ? '' : 's') + ' ya creado' + (n === 1 ? '' : 's') + '.';
    if(qm.alcance !== 'este') t += (a.conMarcas ? ' ' + a.conMarcas + ' tienen asistencia u horas que se perderán.' : ' Ninguno tiene asistencia ni horas registradas.');
    if(a.bloqueados) t += ' ' + a.bloqueados + ' cerrado' + (a.bloqueados === 1 ? '' : 's') + ' o sin permiso no se tocan.';
    cont.textContent = t;
    const fila = document.getElementById('tar2-qm-confirma-fila');
    if(fila) fila.hidden = !(qm.alcance !== 'este' && a.conMarcas > 0);
  }
  function qmAlcance(v){ if(!qm) return; qm.alcance = ['este', 'desde', 'todos'].includes(v) ? v : 'este'; actualizarResumenQuitar(); }
  function qmFecha(v){ if(!qm) return; qm.desde = v; actualizarResumenQuitar(); }
  function qmCerrar(){ qm = null; if(typeof closeModal === 'function') closeModal(); }
  function qmConfirmar(){
    if(!qm) return;
    const tareo = tareoObtenerActual(); if(!tareo) return;
    const p = resolver(tareo, qm.clave).persona; if(!p) return;
    if(qm.alcance === 'desde' && !FECHA_VALIDA(qm.desde)){ alert('Elige una fecha válida.'); return; }
    const a = alcanceQuitar(tareo, p, qm.alcance, qm.alcance === 'todos' ? '0000-01-01' : qm.desde);
    if(qm.alcance !== 'este' && a.conMarcas > 0 && !(document.getElementById('tar2-qm-confirma') || {}).checked){
      alert('Marca la casilla para confirmar que se borrarán las marcaciones.'); return;
    }
    const clave = qm.clave, alcance = qm.alcance, desde = qm.desde;
    qm = null; if(typeof closeModal === 'function') closeModal();
    const res = window.TareoEd.ejecutarQuitar(clave, {alcance, desde});
    if(res && alcance !== 'este') alert('Se quitó a ' + (p.nombre || 'la persona') + ' de ' + res.quitados + ' tareo' + (res.quitados === 1 ? '' : 's') + '.' +
      (res.bloqueados ? '\n' + res.bloqueados + ' tareo' + (res.bloqueados === 1 ? '' : 's') + ' cerrado' + (res.bloqueados === 1 ? '' : 's') + ' o sin permiso no se modificaron.' : ''));
  }
  function restaurarPersona(clave){
    const tareo = typeof tareoObtenerActual === 'function' ? tareoObtenerActual() : null;
    if(!tareo || !tareoPuedeEditar(tareo)) return;
    const e = entradasDe(tareo).find(x => x.activa && x.clave === clave);
    if(!e) return;
    e.activa = false; e.en = nuevoTs();
    if(!(tareo.personal || []).some(x => idsDe(x).some(i => (e.ids || []).includes(i)))){
      const persona = tareoNuevaPersona({trabajadorId: e.trabajadorId, nombre: e.nombre, dni: e.dni, cargo: e.cargo, linea: e.linea, tipoDocumento: e.tipoDocumento}, tareoAreaDe(tareo));
      persona.actualizadoEn = nuevoTs();
      tareo.personal = [...(tareo.personal || []), persona];
    }
    guardarTareoEnMemoria(tareo);
    renderTareoFormulario(tareo);
  }
  /* Si alguien agrega manualmente a una persona excluida, la exclusión se levanta (la acción más nueva gana). */
  function levantarExclusion(tareo, base){
    const ids = idsDe(base);
    entradasDe(tareo).forEach(e => { if(e.activa && (e.ids || []).some(i => ids.includes(i))){ e.activa = false; e.en = nuevoTs(); } });
    if(filtroExclusion(tareo)(base)){
      tareo.personalExcluido = [...entradasDe(tareo), {clave: claveBase(base), ids, nombre: base.nombre || '', en: nuevoTs(), activa: false, permanente: false, desde: tareo.fecha}];
    }
  }
  /* =========================================================
     INCLUIR DESDE UNA FECHA (28/12/2026)
     ---------------------------------------------------------
     «Agregar personal · Desde una fecha en adelante» llegaba solo a los tareos YA creados; los que se creaban después salían de la
     rotación y la persona no aparecía. Ahora además queda una REGLA en el tareo donde se agregó: una entrada más de
     personalExcluido con incluir:true y activa:false (así no excluye, viaja y se mezcla igual que las bajas, y «la más nueva por
     persona gana»: una baja posterior la anula y ella anula una baja anterior). Lleva los datos de la persona, desde y turno
     ('' = ambos turnos). Cada tareo de esa área con fecha >= desde (y del turno, si se eligió uno) la recibe al crearse o al abrirse.
     ========================================================= */
  function registrarInclusion(tareo, base, opc){
    if(!tareo || !base) return null;
    const o = opc || {};
    const ids = idsDe(base);
    if(!ids.length) return null;
    const entrada = {
      clave: claveBase(base), ids, incluir: true, activa: false, permanente: true,
      desde: String(o.desde || tareo.fecha || ''), turno: o.turno ? turnoNorm(o.turno) : '',
      trabajadorId: base.trabajadorId || base.id || '', nombre: base.nombre || '', dni: base.dni || '', tipoDocumento: base.tipoDocumento || '',
      cargo: base.cargo || '', linea: base.linea || '', nuevoIngreso: !!o.nuevoIngreso, por: o.por || '', en: nuevoTs()
    };
    // Una sola entrada por persona en este tareo (la clave identifica la fila guardada): la nueva reemplaza a las anteriores.
    tareo.personalExcluido = [...entradasDe(tareo).filter(e => !(e && (e.ids || []).some(i => ids.includes(i)))), entrada];
    return entrada;
  }
  /* Reglas «incluir» que alcanzan a un tareo (existente o {area, fecha, turno} por crear) y que no anuló una baja/quitar más nueva. */
  function inclusionesPara(tareo){
    if(!tareo) return [];
    const area = typeof tareoAreaDe === 'function' ? tareoAreaDe(tareo) : tareo.area;
    const fecha = String(tareo.fecha || '');
    const reglas = [];
    try{
      obtenerTareos().forEach(t => {
        if(!t || tareoAreaDe(t) !== area) return;
        entradasDe(t).forEach(e => {
          if(!e || !e.incluir || !e.permanente || e.activa) return;
          if(!fecha || fecha < String(e.desde || '9999') || !turnoDeReglaAplica(e, tareo)) return;
          const i = reglas.findIndex(x => (x.ids || []).some(id => (e.ids || []).includes(id)));
          if(i < 0) reglas.push(e); else if(num(e.en) > num(reglas[i].en)) reglas[i] = e;
        });
      });
    }catch(_){ return []; }
    if(!reglas.length) return [];
    const excluida = filtroExclusion(tareo);
    return reglas.filter(e => !excluida({trabajadorId: e.trabajadorId, nombre: e.nombre, dni: e.dni, tipoDocumento: e.tipoDocumento}));
  }
  /* Persona de tareo armada desde una regla «incluir» (queda como agregada a mano, así la sincronización con la rotación la conserva). */
  function personaDeInclusion(e, area){
    const p = tareoNuevaPersona({trabajadorId: e.trabajadorId, nombre: e.nombre, dni: e.dni, tipoDocumento: e.tipoDocumento, cargo: e.cargo, linea: e.linea}, area);
    p.agregadoManual = true; p.nuevoIngreso = !!e.nuevoIngreso; p.agregadoPor = e.por || ''; p.agregadoEn = num(e.en) || Date.now();
    p.incluidoDesde = e.desde || '';
    p.actualizadoEn = nuevoTs();
    return p;
  }
  /* Agrega a un tareo las personas de las reglas «incluir» que todavía no están. Devuelve cuántas agregó (no guarda). */
  function aplicarInclusiones(tareo){
    if(!tareo) return 0;
    const area = typeof tareoAreaDe === 'function' ? tareoAreaDe(tareo) : tareo.area;
    const lista = Array.isArray(tareo.personal) ? tareo.personal : [];
    const nuevas = [];
    inclusionesPara(tareo).forEach(e => {
      const base = {trabajadorId: e.trabajadorId, nombre: e.nombre, dni: e.dni, tipoDocumento: e.tipoDocumento};
      const esta = x => (typeof tareoMismaPersonaFlexible === 'function' && tareoMismaPersonaFlexible(x, base)) || idsDe(x).some(i => (e.ids || []).includes(i));
      if(lista.some(esta) || nuevas.some(esta)) return;
      nuevas.push(personaDeInclusion(e, area));
    });
    if(nuevas.length) tareo.personal = typeof ordenarPersonalTareo === 'function' ? ordenarPersonalTareo([...lista, ...nuevas]) : [...lista, ...nuevas];
    return nuevas.length;
  }

  function htmlQuitados(tareo){
    const lista = entradasDe(tareo).filter(e => e && e.activa);
    if(!lista.length) return '';
    return '<div class="panel" id="tareo-quitados"><div class="panel-head"><div><h3>Personal quitado de este tareo (' + lista.length + ')</h3>' +
      '<div class="small-muted">No aparecen en la tabla ni vuelven con la sincronización. Puedes restaurarlos.</div></div></div><div class="panel-body"><ul class="tar2-quitados">' +
      lista.map(e => '<li><span><strong>' + esc(e.nombre) + '</strong> · ' + esc(e.cargo || '') + (e.permanente ? ' · <em>ya no trabaja' + (e.desde === '0000-01-01' ? ' · quitada de todos los tareos' : (e.desde ? ' · desde ' + esc(typeof formatearFecha === 'function' ? formatearFecha(e.desde) : e.desde) : '')) + '</em>' : '') +
        ' <small class="small-muted">quitado por ' + esc(e.por || '—') + '</small></span>' +
        '<button type="button" class="btn btn-ghost btn-sm" onclick="TareoEd.restaurarPersona(' + (typeof tareoArg === 'function' ? tareoArg(e.clave) : JSON.stringify(e.clave)) + ')">Restaurar</button></li>').join('') +
      '</ul></div></div>';
  }
  function estilosQuitar(){
    if(typeof document === 'undefined' || document.getElementById('tareo-quitar-css')) return;
    const s = document.createElement('style'); s.id = 'tareo-quitar-css';
    s.textContent = '.tareo-obs-persona{display:flex;align-items:center;gap:6px;margin-top:4px;font-size:12px;color:#51606d}.tareo-obs-persona input{flex:1;min-width:0;font:inherit;font-size:12px;padding:3px 6px;border:1px solid #cfdde8;border-radius:6px;background:#fbfdff}' +
      '.tareo-obs-persona-txt{display:block;color:#7a5a00;font-style:italic}' +
      '.tareo-gen-obs{min-width:140px;max-width:260px;white-space:normal;color:#7a5a00;font-style:italic}' +
      '.tar2-quitar{border:0;background:none;color:#9a4339;cursor:pointer;font-size:12px;padding:2px 4px;margin-left:6px}.tar2-quitar:hover{color:#b42318;text-decoration:underline}' +
      '.tar2-qm-ops{display:grid;gap:8px}.tar2-qm-op{display:flex;gap:10px;align-items:flex-start;border:1px solid #d9e7f1;border-radius:10px;padding:10px 12px;cursor:pointer}.tar2-qm-op span{display:grid;gap:2px}.tar2-qm-op small{display:block}.tar2-qm-op input[type=date]{margin-left:8px;font:inherit;padding:2px 6px}' +
      '.tar2-qm-aviso{background:#fff4e5;border:1px solid #f5c98b;color:#8a5200;border-radius:8px;padding:8px 10px;font-size:13px;margin-bottom:10px}.tar2-qm-resumen{margin-top:12px;padding:8px 10px;background:#eef6fb;border-radius:8px;font-size:13px}.tar2-qm-confirma{display:block;margin-top:10px;font-size:13px}' +
      '.tar2-quitados{list-style:none;margin:0;padding:0}.tar2-quitados li{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0;border-bottom:1px dashed #e5edf3}';
    document.head.appendChild(s);
  }
  estilosQuitar();

  window.TareoEd = {
    filtroExclusion, mezclarExcluidos, filtrarExcluidos, quitarPersonal, ejecutarQuitar: (clave, opc) => quitarPersonal(clave, opc || {alcance: 'este'}), alcanceQuitar, qmAlcance, qmFecha, qmCerrar, qmConfirmar, restaurarPersona, levantarExclusion, htmlQuitados, descartarOps,
    registrarInclusion, inclusionesPara, aplicarInclusiones, personaDeInclusion,
    CAMPOS, nuevoTs, nuevoFilaId, clavesUnicas, claveFila, asegurarFilaIds, asignarIds, faltanIds, resolver, tsDe, mezclarPersona, mezclarListas, capturaTs,
    resetVista, deduplicarPersonal, captura, diferencias, aplicarMarcas, aplicarOp, registrarOp, enviar, reintentar, reconciliar, hayOpsSinEnviar, hayPendientes,
    sinConfirmar, porGuardar, avisoSalida, descartarFila, descartarNoGuardables, legacyIniciar, legacyTerminar, ordenarVista, reordenarVista, registrarRender, sincronizarVista, pintarEstados,
    campoActivo, alCambiar, firma, estado: () => ops.map(o => Object.assign({}, o)),
    setClaveMain(ks){ vista.claveMain = ks.slice(); }
  };
})();
