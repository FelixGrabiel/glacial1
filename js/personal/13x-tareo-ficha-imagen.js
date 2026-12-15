/* =========================================================
   FICHA DE TAREO COMO IMAGEN (WhatsApp) · 11/12/2026
   Solo Mantenimiento (supervisores y técnicos) y Maquinistas.
   tareoAbrirFicha (13-tareo.js) llama a preparar() con los datos
   ya calculados y pinta botonesHtml(). La imagen NO lleva DNI.
   15/12/2026: filtro de fechas del cuadro «Detalle por día» (atajos y
   Desde/Hasta, hasta 62 días, puede cruzar meses). La imagen que se
   descarga o comparte lleva solo esas fechas y su total.
   ========================================================= */
(function () {
    'use strict';

    let ficha = null;
    let base = null;                 /* lo que llegó a preparar(): datos, registros, mes de referencia */
    let rango = { desde: '', hasta: '' };
    const MAX_DIAS = 62;

    const txt = v => (v === null || v === undefined || v === '') ? '—' : String(v);
    const fecha = f => (typeof formatearFecha === 'function' ? formatearFecha(f) : String(f || ''));
    const minutos = m => (typeof formatearMinutos === 'function' ? formatearMinutos(m) : `${m} min`);
    const horas = h => (typeof formatearHoras === 'function' ? formatearHoras(h) : (Number(h) || 0).toFixed(2));
    const saldo = s => (typeof tareoTextoSaldo === 'function' ? tareoTextoSaldo(s) : '—');
    const estado = e => (typeof tareoEtiquetaEstado === 'function' ? tareoEtiquetaEstado(e) : txt(e).toUpperCase());

    function diaSemana(f) {
        const d = new Date(String(f) + 'T12:00:00');
        return isNaN(d) ? '' : ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d.getDay()];
    }

    /* 13/12/2026: hora de refrigerio de cada día: «salida–retorno»; si solo hay duración, «1 h». */
    function textoRefrigerio(p) {
        const sal = p.salidaRefrigerio || '', ret = p.retornoRefrigerio || '';
        if (sal || ret) return `${sal || '…'}–${ret || '…'}`;
        return Number(p.refrigerio || 0) > 0 ? `${p.refrigerio} h` : '—';
    }

    function etiquetaArea(area, datos) {
        if (area === 'Maquinistas') return 'Mtto · Maquinistas';
        return /SUPERV/i.test(String((datos && datos.cargo) || '')) ? 'Mtto · Supervisores' : 'Mtto · Técnicos';
    }

    function colorEstado(e) {
        const s = String(e || '').toUpperCase();
        if (/ASIST|FERIADO TRAB|COMISI/.test(s)) return ['#dcfce7', '#166534'];
        if (/INJUST/.test(s)) return ['#fee2e2', '#991b1b'];
        if (/FALTA/.test(s)) return ['#fef3c7', '#92400e'];
        if (/DESCANSO|VACACI/.test(s)) return ['#e0f2fe', '#075985'];
        return ['#f1f5f9', '#334155'];
    }

    /* Convierte lo que muestra la ficha a textos planos (sin DNI). */
    function preparar(p) {
        const { datos, area, seleccionado, resumen, registros, año, mes } = p;
        const r = resumen || {};
        const meses = (typeof TAREO_MESES !== 'undefined' && TAREO_MESES) || [];
        const per = seleccionado ? seleccionado.persona : null;
        const tar = seleccionado ? seleccionado.tareo : null;
        ficha = {
            nombre: txt(datos.nombre),
            cargo: [datos.cargo, datos.linea].filter(Boolean).join(' · ') || '—',
            badge: etiquetaArea(area, datos),
            turno: per ? {
                titulo: `Registro del ${fecha(tar.fecha)} · ${txt(tar.turno)}`,
                estado: estado(per.asistencia),
                ingreso: txt(per.horaIngreso),
                programada: txt(per.horaProgramadaIngreso || tar.horaProgramadaIngreso),
                tardanza: Number(per.tardanzaMinutos || 0) > 0 ? minutos(per.tardanzaMinutos) : (per.horaIngreso ? 'A tiempo' : '—'),
                tarde: Number(per.tardanzaMinutos || 0) > 0,
                salida: txt(per.horaSalida),
                horas: `${horas(typeof tareoHorasValidas === 'function' ? tareoHorasValidas(per) : 0)} / ${saldo(typeof tareoSaldoHoras === 'function' ? tareoSaldoHoras(per) : null)}`,
                registrado: per.registradoEn
                    ? `Registrado${per.registradoPor ? ' por ' + per.registradoPor : ''} · ${new Date(per.registradoEn).toLocaleString('es-PE')}`
                    : ''
            } : null,
            mesTitulo: `Resumen de ${meses[mes - 1] || mes} ${año}`,
            resumen: [
                ['Asistió', r.asistencias], ['Feriado trab.', r.feriados], ['Días trab.', r.diasTrabajados],
                ['Faltas x just.', r.faltasPorJustificar], ['Faltas just.', r.faltasJustificadas], ['Faltas injust.', r.faltasInjustificadas],
                ['Descansos', r.descansos], ['Desc. médico', r.descansosMedicos], ['Vacaciones', r.vacaciones],
                ['Tardanzas', r.tardanzas ? `${r.tardanzas} (${minutos(r.minutosTardanza)})` : '0', !!r.tardanzas],
                ['Horas trab.', `${horas(r.horas)} h`], ['Extras (saldo)', saldo(r.saldo)]
            ].map(([k, v, rojo]) => ({ k, v: txt(v === undefined ? 0 : v), rojo: !!rojo })),
            dias: [], totalHoras: '0', totalExtras: '—', totalTard: '—', totalEtiqueta: '', detalleTitulo: '', archivo: ''
        };
        base = { datos, registros: registros || [], año, mes, tar };
        rango = rangoMes(año, mes);
        aplicarRango();
        return ficha;
    }

    /* ---------- rango de fechas ---------- */
    const pad2 = n => String(n).padStart(2, '0');
    const iso = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const dia = f => new Date(String(f) + 'T12:00:00');
    const corta = f => `${String(f).slice(8, 10)}/${String(f).slice(5, 7)}`;
    const larga = f => `${corta(f)}/${String(f).slice(0, 4)}`;

    function rangoMes(año, mes) {
        return { desde: `${año}-${pad2(mes)}-01`, hasta: iso(new Date(año, mes, 0, 12)) };
    }

    function diasDelRango(r) {
        return Math.round((dia(r.hasta) - dia(r.desde)) / 86400000) + 1;
    }

    function errorRango(r) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(r.desde || '') || !/^\d{4}-\d{2}-\d{2}$/.test(r.hasta || '')) return 'Elige las dos fechas.';
        if (r.desde > r.hasta) return '«Desde» no puede ser después de «Hasta».';
        if (diasDelRango(r) > MAX_DIAS) return `Elige como máximo ${MAX_DIAS} días.`;
        return '';
    }

    function esMesCompleto(r) {
        const m = rangoMes(Number(r.desde.slice(0, 4)), Number(r.desde.slice(5, 7)));
        return m.desde === r.desde && m.hasta === r.hasta;
    }

    function textoRango(r) {
        if (r.desde === r.hasta) return larga(r.desde);
        return r.desde.slice(0, 4) === r.hasta.slice(0, 4) ? `${corta(r.desde)} al ${larga(r.hasta)}` : `${larga(r.desde)} al ${larga(r.hasta)}`;
    }

    /* Atajos: los meses y quincenas toman el mes de la ficha; «últimos 7 días» termina hoy. */
    function rangoAtajo(tipo) {
        const { año, mes } = base;
        const m = rangoMes(año, mes);
        if (tipo === 'mes') return m;
        if (tipo === 'anterior') return mes === 1 ? rangoMes(año - 1, 12) : rangoMes(año, mes - 1);
        if (tipo === 'q1') return { desde: m.desde, hasta: `${año}-${pad2(mes)}-15` };
        if (tipo === 'q2') return { desde: `${año}-${pad2(mes)}-16`, hasta: m.hasta };
        if (tipo === 'semana') {
            const hoy = typeof obtenerFechaHoy === 'function' ? obtenerFechaHoy() : iso(new Date());
            const d = dia(hoy); d.setDate(d.getDate() - 6);
            return { desde: iso(d), hasta: hoy };
        }
        return null;
    }

    function atajoActivo() {
        if (!base) return '';
        return ['mes', 'anterior', 'q1', 'q2', 'semana'].find(t => {
            const r = rangoAtajo(t);
            return r && r.desde === rango.desde && r.hasta === rango.hasta;
        }) || '';
    }

    /* Calcula el cuadro día por día y su total con las mismas reglas que el resumen del mes (tareoResumenDeRegistros). */
    function aplicarRango() {
        if (!ficha || !base) return;
        const r = rango;
        const filas = base.registros
            .filter(({ tareo }) => { const f = String(tareo.fecha || ''); return f >= r.desde && f <= r.hasta; })
            .sort((a, b) => String(a.tareo.fecha).localeCompare(String(b.tareo.fecha)) || String(a.tareo.turno).localeCompare(String(b.tareo.turno)));
        const canon = e => (typeof tareoEstadoCanonico === 'function' ? tareoEstadoCanonico(e) : e);
        const presente = e => (typeof tareoEsPresente === 'function' ? tareoEsPresente(e) : /ASIST/i.test(String(e)));
        let h = 0, s = 0, mt = 0, trab = 0;
        filas.forEach(({ persona }) => {
            const e = canon(persona.asistencia);
            if (!e) return;
            if (presente(e)) trab++;
            h += typeof tareoHorasValidas === 'function' ? tareoHorasValidas(persona) : 0;
            const sl = typeof tareoSaldoHoras === 'function' ? tareoSaldoHoras(persona) : null;
            if (sl !== null && sl !== undefined) s += sl;
            if (Number(persona.tardanzaMinutos || 0) > 0) mt += Number(persona.tardanzaMinutos);
        });
        const mesCompleto = esMesCompleto(r);
        const meses = (typeof TAREO_MESES !== 'undefined' && TAREO_MESES) || [];
        const mesR = Number(r.desde.slice(5, 7)), añoR = r.desde.slice(0, 4);
        ficha.dias = filas.map(({ tareo, persona }) => ({
            fecha: diaSemana(tareo.fecha) + ' ' + corta(tareo.fecha),
            turno: txt(tareo.turno), estado: estado(persona.asistencia),
            ingreso: txt(persona.horaIngreso), refrigerio: textoRefrigerio(persona), salida: txt(persona.horaSalida),
            tard: Number(persona.tardanzaMinutos || 0) > 0 ? minutos(persona.tardanzaMinutos) : '—',
            horas: horas(typeof tareoHorasValidas === 'function' ? tareoHorasValidas(persona) : 0),
            extras: saldo(typeof tareoSaldoHoras === 'function' ? tareoSaldoHoras(persona) : null)
        }));
        ficha.desde = r.desde; ficha.hasta = r.hasta; ficha.diasTrabajados = trab;
        ficha.totalHoras = horas(h);
        ficha.totalExtras = saldo(s);
        ficha.totalTard = mt ? minutos(mt) : '—';
        const n = ficha.dias.length, regs = `${n} registro${n === 1 ? '' : 's'}`;
        ficha.detalleTitulo = mesCompleto ? `Detalle por día · ${meses[mesR - 1] || mesR} ${añoR}` : `Detalle por día · ${textoRango(r)}`;
        ficha.totalEtiqueta = mesCompleto
            ? `TOTAL DEL MES · ${regs}`
            : `TOTAL ${corta(r.desde)}–${corta(r.hasta)} · ${regs} · ${trab} día${trab === 1 ? '' : 's'} trab.`;
        ficha.vacio = mesCompleto ? 'No tiene registros de tareo en este mes.' : 'No tiene registros de tareo en esas fechas.';
        const nombre = String(base.datos.nombre || 'trabajador').trim().replace(/[^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ]+/g, '-').toLowerCase();
        ficha.archivo = mesCompleto
            ? `ficha-tareo-${nombre}-${base.tar && base.tar.fecha.startsWith(r.desde.slice(0, 7)) ? base.tar.fecha : r.desde.slice(0, 7)}.png`
            : `ficha-tareo-${nombre}-${r.desde}_al_${r.hasta}.png`;
    }

    function pintarFiltro() {
        const caja = document.querySelector('[data-ficha-img-filtro]');
        if (!caja) return;
        const err = errorRango(rango);
        const act = err ? '' : atajoActivo();
        caja.querySelectorAll('[data-atajo]').forEach(b => {
            const on = b.getAttribute('data-atajo') === act;
            b.classList.toggle('activo', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        const d = caja.querySelector('[data-ficha-img-desde]'), h = caja.querySelector('[data-ficha-img-hasta]');
        if (d && d.value !== rango.desde) d.value = rango.desde;
        if (h && h.value !== rango.hasta) h.value = rango.hasta;
        const info = caja.querySelector('[data-ficha-img-info]');
        if (info) {
            info.textContent = err || `Detalle del ${textoRango(rango)} · ${ficha.dias.length} registro${ficha.dias.length === 1 ? '' : 's'}`;
            info.classList.toggle('error', !!err);
        }
        caja.querySelectorAll('[data-ficha-img]').forEach(b => { b.disabled = !!err; });
    }

    function atajo(tipo) {
        const r = base && rangoAtajo(tipo);
        if (!r) return;
        rango = r;
        aplicarRango();
        pintarFiltro();
    }

    function cambiarFechas() {
        const caja = document.querySelector('[data-ficha-img-filtro]');
        if (!caja) return;
        rango = { desde: caja.querySelector('[data-ficha-img-desde]').value, hasta: caja.querySelector('[data-ficha-img-hasta]').value };
        if (!errorRango(rango)) aplicarRango();
        pintarFiltro();
    }

    function filtrar(desde, hasta) {
        rango = { desde, hasta };
        const err = errorRango(rango);
        if (!err) aplicarRango();
        pintarFiltro();
        return err;
    }

    function botonesHtml() {
        const chip = (t, k) => `<button type="button" class="tar2-ficha-img-chip" data-atajo="${t}" aria-pressed="false" onclick="glacialTareoFichaImagen.atajo('${t}')">${k}</button>`;
        const html = `
            <div class="tar2-ficha-img-filtro" data-ficha-img-filtro>
                <div class="tar2-ficha-img-tit">📅 Fechas del cuadro</div>
                <div class="tar2-ficha-img-chips">
                    ${chip('mes', 'Este mes')}${chip('anterior', 'Mes anterior')}${chip('q1', '1.ª quincena')}${chip('q2', '2.ª quincena')}${chip('semana', 'Últimos 7 días')}
                </div>
                <div class="tar2-ficha-img-rango">
                    <label>Desde<input type="date" data-ficha-img-desde value="${rango.desde}" onchange="glacialTareoFichaImagen.cambiarFechas()"></label>
                    <label>Hasta<input type="date" data-ficha-img-hasta value="${rango.hasta}" onchange="glacialTareoFichaImagen.cambiarFechas()"></label>
                </div>
                <div class="tar2-ficha-img-info" data-ficha-img-info></div>
                <div class="tar2-ficha-img-acc">
                    <button type="button" class="btn btn-primary" data-ficha-img="compartir" onclick="glacialTareoFichaImagen.compartir()">📲 Compartir imagen por WhatsApp</button>
                    <button type="button" class="btn btn-secondary" data-ficha-img="descargar" onclick="glacialTareoFichaImagen.descargar()">🖼 Descargar imagen</button>
                </div>
            </div>`;
        setTimeout(pintarFiltro, 0);
        return html;
    }

    /* ---------- dibujo ---------- */
    function cortar(ctx, t, ancho) {
        t = String(t);
        if (ctx.measureText(t).width <= ancho) return t;
        while (t.length > 1 && ctx.measureText(t + '…').width > ancho) t = t.slice(0, -1);
        return t + '…';
    }

    function rect(ctx, x, y, w, h, r, fill, stroke) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
    }

    const FUENTE = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

    function dibujar(f) {
        const W = 820, P = 28, A = W - P * 2;
        const H = 150 + 30 + 34 + Math.max(1, f.dias.length) * 30 + 34 + 70;
        const escala = 2;
        const c = document.createElement('canvas');
        c.width = W * escala; c.height = H * escala;
        const ctx = c.getContext('2d');
        ctx.scale(escala, escala);
        ctx.textBaseline = 'alphabetic';

        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);

        /* cabecera */
        const g = ctx.createLinearGradient(0, 0, W, 0);
        g.addColorStop(0, '#0c4a6e'); g.addColorStop(1, '#0369a1');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, 128);
        ctx.fillStyle = '#bae6fd'; ctx.font = `700 13px ${FUENTE}`;
        ctx.fillText('GLACIAL · FICHA DE TAREO', P, 32);
        ctx.fillStyle = '#ffffff'; ctx.font = `800 26px ${FUENTE}`;
        ctx.fillText(cortar(ctx, f.nombre, A - 10), P, 70);
        ctx.fillStyle = '#e0f2fe'; ctx.font = `500 15px ${FUENTE}`;
        ctx.fillText(cortar(ctx, f.cargo, A - 200), P, 100);
        ctx.font = `700 13px ${FUENTE}`;
        const bw = ctx.measureText(f.badge).width + 24;
        rect(ctx, W - P - bw, 84, bw, 26, 13, '#facc15');
        ctx.fillStyle = '#422006';
        ctx.fillText(f.badge, W - P - bw + 12, 102);

        let y = 150;
        const subt = t => {
            ctx.fillStyle = '#0c4a6e'; ctx.font = `800 16px ${FUENTE}`;
            ctx.fillText(t, P, y + 16);
            y += 30;
        };

        /* 12/12/2026: a pedido de los supervisores la imagen lleva solo el cuadro día por día (sin casillas de registro ni resumen), para que entre completo. */
        subt(f.detalleTitulo);
        const cols = [['Fecha', 0], ['Turno', 0.12], ['Estado', 0.215], ['Ingreso', 0.425], ['Refrigerio', 0.515], ['Salida', 0.675], ['Tard.', 0.765], ['Horas', 0.855], ['Extras', 0.93]];
        const colX = j => P + 10 + cols[j][1] * (A - 20);
        const colW = j => (j < cols.length - 1 ? cols[j + 1][1] : 1) * (A - 20) - cols[j][1] * (A - 20) - 6;
        rect(ctx, P, y, A, 30, 8, '#f1f5f9');
        ctx.fillStyle = '#475569'; ctx.font = `700 11px ${FUENTE}`;
        cols.forEach(([k], j) => ctx.fillText(k.toUpperCase(), colX(j), y + 20));
        y += 34;
        if (!f.dias.length) {
            ctx.fillStyle = '#64748b'; ctx.font = `500 14px ${FUENTE}`;
            ctx.fillText(f.vacio || 'No tiene registros de tareo en este mes.', P + 10, y + 20);
            y += 30;
        }
        f.dias.forEach((r, i) => {
            if (i % 2) rect(ctx, P, y - 2, A, 28, 6, '#f8fafc');
            const vals = [r.fecha, r.turno, r.estado, r.ingreso, r.refrigerio, r.salida, r.tard, r.horas, r.extras];
            vals.forEach((v, j) => {
                const x = colX(j), w = colW(j);
                if (j === 2) {
                    ctx.font = `700 10.5px ${FUENTE}`;
                    const tx = cortar(ctx, v, w - 12);
                    const [bg, fg] = colorEstado(v);
                    rect(ctx, x - 4, y + 2, ctx.measureText(tx).width + 12, 20, 10, bg);
                    ctx.fillStyle = fg; ctx.fillText(tx, x + 2, y + 16);
                } else {
                    ctx.font = `500 12.5px ${FUENTE}`;
                    ctx.fillStyle = (j === 6 && v !== '—') || (j === 8 && /^-/.test(v)) ? '#b91c1c' : (j === 8 && /^\+/.test(v)) ? '#166534' : '#0f172a';
                    ctx.fillText(cortar(ctx, v, w), x, y + 17);
                }
            });
            y += 30;
        });
        /* fila de total (del mes o de las fechas elegidas) */
        rect(ctx, P, y, A, 30, 8, '#e0f2fe');
        ctx.fillStyle = '#0c4a6e'; ctx.font = `800 12.5px ${FUENTE}`;
        ctx.fillText(cortar(ctx, f.totalEtiqueta, colX(6) - P - 20), P + 10, y + 20);
        ctx.fillStyle = f.totalTard !== '—' ? '#b91c1c' : '#0c4a6e';
        ctx.fillText(f.totalTard, colX(6), y + 20);
        ctx.fillStyle = '#0c4a6e';
        ctx.fillText(f.totalHoras, colX(7), y + 20);
        ctx.fillText(f.totalExtras, colX(8), y + 20);
        y += 34;

        /* pie */
        y += 16;
        ctx.strokeStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(P, y); ctx.lineTo(W - P, y); ctx.stroke();
        const ahora = new Date();
        const pad = n => String(n).padStart(2, '0');
        ctx.fillStyle = '#94a3b8'; ctx.font = `500 12px ${FUENTE}`;
        ctx.fillText(`Generado ${pad(ahora.getDate())}/${pad(ahora.getMonth() + 1)}/${ahora.getFullYear()} ${pad(ahora.getHours())}:${pad(ahora.getMinutes())}`, P, y + 24);
        ctx.textAlign = 'right';
        ctx.fillText('Glacial · Tareo', W - P, y + 24);
        ctx.textAlign = 'left';
        /* recorta el blanco sobrante del final */
        const alto = Math.ceil(y + 44);
        if (alto >= H) return c;
        const r = document.createElement('canvas');
        r.width = W * escala; r.height = alto * escala;
        r.getContext('2d').drawImage(c, 0, 0);
        return r;
    }

    function canvas() {
        if (!ficha) return null;
        if (errorRango(rango)) { aviso(errorRango(rango)); return null; }
        return dibujar(ficha);
    }

    function blob() {
        const c = canvas();
        if (!c) return Promise.resolve(null);
        return new Promise(res => c.toBlob(b => res(b), 'image/png'));
    }

    function aviso(t) {
        if (typeof mostrarToastReporte === 'function') mostrarToastReporte(t);
    }

    function bajar(b) {
        const url = URL.createObjectURL(b);
        const a = document.createElement('a');
        a.href = url; a.download = ficha.archivo;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
    }

    async function descargar() {
        const b = await blob();
        if (!b) return;
        bajar(b);
        aviso('Imagen descargada');
    }

    async function compartir() {
        const b = await blob();
        if (!b) return;
        let f = null;
        try { f = new File([b], ficha.archivo, { type: 'image/png' }); } catch (e) { f = null; }
        if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
            try {
                await navigator.share({ files: [f], title: `Ficha de tareo · ${ficha.nombre}` });
                return;
            } catch (e) {
                if (e && e.name === 'AbortError') return;
            }
        }
        bajar(b);
        aviso('Tu equipo no permite compartir directo: se descargó la imagen para enviarla por WhatsApp');
    }

    window.glacialTareoFichaImagen = { preparar, botonesHtml, canvas, compartir, descargar, atajo, cambiarFechas, filtrar, rango: () => Object.assign({}, rango), datos: () => ficha };
})();
