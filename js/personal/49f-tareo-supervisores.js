/* =============================================================
   GLACIAL · PERSONAL · SUPERVISORES EN EL TAREO (01/12/2026)
   -------------------------------------------------------------
   docs/personal-tareo/tareo-supervisores.md
   Problema: el Tareo de Producción se llena con la convocatoria semanal (49c) o con la rotación del Excel; los supervisores no están en
   ninguna de las dos (no pertenecen a un equipo), así que no aparecían en el Tareo.
   Arreglo: el Tareo suma a los supervisores que la ROTACIÓN DE SUPERVISORES publicada (31-rotacion-supervisores.js) pone ese día:
     · DÍA o INTERMEDIO → Tareo de Día (con horario «Intermedio» si es intermedio); NOCHE → Tareo de Noche.
     · Descanso, vacaciones, licencia u «otro» ese día: no entra. Los reemplazos (excepciones de la rotación) se respetan.
     · Cada supervisor (usuario) se une con su ficha de trabajador por nombre (todas las palabras del nombre del usuario están en el
       de la ficha; si hay varias fichas, la de cargo «Supervisor»). Sin ficha única, no se agrega (se avisa en la consola).
     · Línea / equipo «Supervisión», con su hora de ingreso y salida de la rotación.
   Como el Tareo abierto se sincroniza con la rotación (tareoSincronizarConRotacion), también entran en el Tareo de hoy ya creado,
   sin perder lo marcado. Cargar DESPUÉS de 13-tareo.js, 31-rotacion-supervisores.js y 49c-convocatoria-tareo.js.
   ============================================================= */
(function(W){
  'use strict';
  const HORARIO = { 'DÍA': ['07:00', '15:00'], 'INTERMEDIO': ['14:00', '22:00'], 'NOCHE': ['22:00', '07:00'] };
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const palabras = s => norm(s).split(' ').filter(Boolean);
  const esSupervisor = t => /SUPERVISOR/.test(norm(t && t.cargo));
  const activo = t => !t || t.activo !== false && !/^(CESADO|INACTIVO|BAJA)/.test(norm(t.estado));
  const turnoTareo = t => /NOCHE/.test(norm(t)) ? 'NOCHE' : 'DIA';

  /** Ficha de trabajador del usuario supervisor: todas las palabras del nombre del usuario están en la ficha. Única o la de cargo supervisor. */
  function fichaDe(usuario, trabajadores){
    const p = palabras(usuario && (usuario.nombre || usuario.username));
    if(!p.length) return null;
    const c = (trabajadores || []).filter(t => activo(t) && (w => p.every(x => w.includes(x)))(palabras(t.nombre)));
    if(c.length === 1) return c[0];
    const s = c.filter(esSupervisor);
    return s.length === 1 ? s[0] : null;
  }

  /**
   * Supervisores del turno del Tareo según la rotación publicada.
   * asignacion(username) → { turno, inicio, fin } | null (lo da la rotación). Lógica pura (pruebas en node).
   */
  function supervisoresDelTurno(fecha, turno, usuarios, trabajadores, asignacion){
    const quiero = turnoTareo(turno), out = [], vistos = new Set();
    (usuarios || []).filter(u => u && u.rol === 'Supervisor' && u.activo !== false).forEach(u => {
      const a = asignacion(u.username);
      const t = a && norm(a.turno).replace('DIA', 'DÍA');
      if(!t || !HORARIO[t]) return;                                   // descanso, vacaciones, licencia, otro
      if((t === 'NOCHE' ? 'NOCHE' : 'DIA') !== quiero) return;
      const f = fichaDe(u, trabajadores);
      if(!f){ try{ console.warn('[Tareo] supervisor sin ficha de trabajador única:', u.username); }catch(_){ } return; }
      if(vistos.has(f.id)) return; vistos.add(f.id);
      out.push({ id: f.id, trabajadorId: f.id, nombre: f.nombre, dni: f.dni || '', cargo: f.cargo || 'SUPERVISOR', linea: 'Supervisión', equipo: 'Supervisión', equipoId: '',
        horaProgramadaIngreso: a.inicio || HORARIO[t][0], horaProgramadaSalida: a.fin || HORARIO[t][1],
        horario: t === 'INTERMEDIO' ? 'Intermedio' : (t === 'NOCHE' ? 'Noche' : 'Día'), turno: quiero === 'NOCHE' ? 'Noche' : 'Día',
        ordenEquipo: -1, orden: out.length + 1, origen: 'ROTACION_SUPERVISORES', supervisorUsuario: u.username });
    });
    return out;
  }

  /** Une los supervisores al personal del turno sin repetir a quien ya está (por id, DNI o nombre). */
  function sumar(personal, sups){
    const lista = Array.isArray(personal) ? personal.slice() : [];
    const ids = new Set(lista.map(p => String(p.trabajadorId || p.id || ''))), dnis = new Set(lista.map(p => String(p.dni || '').replace(/\D/g, '')).filter(Boolean));
    const nombres = new Set(lista.map(p => palabras(p.nombre).sort().join(' ')));
    const nuevos = (sups || []).filter(s => !ids.has(String(s.trabajadorId)) && !(s.dni && dnis.has(String(s.dni).replace(/\D/g, ''))) && !nombres.has(palabras(s.nombre).sort().join(' ')));
    return nuevos.concat(lista);                                       // los supervisores arriba
  }

  const NUCLEO = { fichaDe, supervisoresDelTurno, sumar };
  if(typeof module !== 'undefined' && module.exports){ module.exports = NUCLEO; return; }
  W.glacialTareoSupervisores = NUCLEO;
  if(typeof document === 'undefined' || typeof obtenerPersonalPorRotacion !== 'function') return;

  function delTurno(fecha, turno){
    try{
      if(typeof rotSupBuscarSemanaPorFecha !== 'function' || typeof rotSupAsignacionFecha !== 'function') return [];
      const rot = rotSupBuscarSemanaPorFecha(fecha, true);
      if(!rot) return [];
      const usuarios = typeof loadUsers === 'function' ? (loadUsers() || []) : [];
      const trab = typeof loadWorkers === 'function' ? (loadWorkers() || []) : [];
      return supervisoresDelTurno(fecha, turno, usuarios, trab, u => rotSupAsignacionFecha(rot, u, fecha));
    }catch(e){ try{ console.warn('[Tareo] supervisores:', e); }catch(_){ } return []; }
  }

  const original = obtenerPersonalPorRotacion;
  obtenerPersonalPorRotacion = function(fecha, turno){                  // eslint-disable-line no-global-assign
    const r = original.apply(this, arguments);
    if(!r || !r.tieneRotacion) return r;                                 // sin rotación ni convocatoria: el Tareo avisa como siempre
    const sups = delTurno(fecha, turno);
    if(!sups.length) return r;
    const personal = sumar(r.personal, sups);
    return Object.assign({}, r, { personal, rotacion: r.rotacion ? Object.assign({}, r.rotacion, { personal }) : r.rotacion });
  };
  if(typeof tareoNuevaPersona === 'function'){
    const nueva = tareoNuevaPersona;
    tareoNuevaPersona = function(trabajador){                           // eslint-disable-line no-global-assign
      const p = nueva.apply(this, arguments);
      if(trabajador && trabajador.origen === 'ROTACION_SUPERVISORES'){
        p.equipo = 'Supervisión'; p.horaProgramadaSalida = trabajador.horaProgramadaSalida || '';
        p.supervisorUsuario = trabajador.supervisorUsuario || '';
      }
      return p;
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
