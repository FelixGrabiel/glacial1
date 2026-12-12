/* =========================================================
   FICHA DE TAREO COMO IMAGEN (WhatsApp) · 11/12/2026
   Solo Mantenimiento (supervisores y técnicos) y Maquinistas.
   tareoAbrirFicha (13-tareo.js) llama a preparar() con los datos
   ya calculados y pinta botonesHtml(). La imagen NO lleva DNI.
   ========================================================= */
(function () {
    'use strict';

    let ficha = null;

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
            /* 12/12/2026: detalle día por día del mes (antes solo los últimos 7), del día 1 en adelante. */
            dias: (registros || [])
                .filter(({ tareo }) => String(tareo.fecha || '').startsWith(`${año}-${String(mes).padStart(2, '0')}`))
                .sort((a, b) => String(a.tareo.fecha).localeCompare(String(b.tareo.fecha)) || String(a.tareo.turno).localeCompare(String(b.tareo.turno)))
                .map(({ tareo, persona }) => ({
                    fecha: diaSemana(tareo.fecha) + ' ' + String(tareo.fecha).slice(8, 10) + '/' + String(tareo.fecha).slice(5, 7),
                    turno: txt(tareo.turno), estado: estado(persona.asistencia),
                    ingreso: txt(persona.horaIngreso), salida: txt(persona.horaSalida),
                    tard: Number(persona.tardanzaMinutos || 0) > 0 ? minutos(persona.tardanzaMinutos) : '—',
                    horas: horas(typeof tareoHorasValidas === 'function' ? tareoHorasValidas(persona) : 0),
                    extras: saldo(typeof tareoSaldoHoras === 'function' ? tareoSaldoHoras(persona) : null)
                })),
            totalHoras: horas(r.horas), totalExtras: saldo(r.saldo),
            detalleTitulo: `Detalle por día · ${meses[mes - 1] || mes} ${año}`,
            archivo: `ficha-tareo-${String(datos.nombre || 'trabajador').trim().replace(/[^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ]+/g, '-').toLowerCase()}-${tar ? tar.fecha : `${año}-${String(mes).padStart(2, '0')}`}.png`
        };
        return ficha;
    }

    function botonesHtml() {
        return `
            <div class="tar2-ficha-img-acc" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
                <button type="button" class="btn btn-primary" data-ficha-img="compartir" onclick="glacialTareoFichaImagen.compartir()">📲 Compartir imagen por WhatsApp</button>
                <button type="button" class="btn btn-secondary" data-ficha-img="descargar" onclick="glacialTareoFichaImagen.descargar()">🖼 Descargar imagen</button>
            </div>`;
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

    function cajas(ctx, items, x, y, ancho, cols) {
        const gap = 10, alto = 62;
        const w = (ancho - gap * (cols - 1)) / cols;
        items.forEach((it, i) => {
            const cx = x + (i % cols) * (w + gap), cy = y + Math.floor(i / cols) * (alto + gap);
            const fondo = it.verde ? '#f0fdf4' : it.rojo ? '#fef2f2' : '#f8fafc';
            const borde = it.verde ? '#bbf7d0' : it.rojo ? '#fecaca' : '#e2e8f0';
            rect(ctx, cx, cy, w, alto, 10, fondo, borde);
            ctx.fillStyle = '#64748b'; ctx.font = `600 13px ${FUENTE}`;
            ctx.fillText(cortar(ctx, it.k.toUpperCase(), w - 20), cx + 12, cy + 22);
            ctx.fillStyle = it.verde ? '#166534' : it.rojo ? '#b91c1c' : '#0f172a';
            ctx.font = `700 19px ${FUENTE}`;
            ctx.fillText(cortar(ctx, it.v, w - 20), cx + 12, cy + 48);
        });
        return y + Math.ceil(items.length / cols) * (alto + gap) - gap;
    }

    function dibujar(f) {
        const W = 720, P = 28, A = W - P * 2;
        const filasTurno = f.turno ? 2 : 0;
        const H = 150 + (f.turno ? 40 + filasTurno * 72 + (f.turno.registrado ? 24 : 0) + 20 : 0)
            + 40 + 4 * 72 + 20 + 40 + 34 + Math.max(1, f.dias.length) * 30 + 34 + 70;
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

        if (f.turno) {
            subt(f.turno.titulo);
            const t = f.turno;
            y = cajas(ctx, [
                { k: 'Estado', v: t.estado, verde: /ASIST|FERIADO|COMISI/.test(t.estado), rojo: /FALTA/.test(t.estado) },
                { k: 'Ingreso', v: t.ingreso }, { k: 'Programada', v: t.programada },
                { k: 'Tardanza', v: t.tardanza, rojo: t.tarde }, { k: 'Salida', v: t.salida },
                { k: 'Horas / extras', v: t.horas }
            ], P, y, A, 3);
            if (t.registrado) {
                ctx.fillStyle = '#64748b'; ctx.font = `500 12px ${FUENTE}`;
                ctx.fillText(cortar(ctx, t.registrado, A), P, y + 20);
                y += 24;
            }
            y += 30;
        }

        subt(f.mesTitulo);
        y = cajas(ctx, f.resumen, P, y, A, 3) + 30;

        subt(f.detalleTitulo);
        const cols = [['Fecha', 0], ['Turno', 0.14], ['Estado', 0.25], ['Ingreso', 0.51], ['Salida', 0.61], ['Tard.', 0.71], ['Horas', 0.81], ['Extras', 0.905]];
        const colX = j => P + 10 + cols[j][1] * (A - 20);
        const colW = j => (j < cols.length - 1 ? cols[j + 1][1] : 1) * (A - 20) - cols[j][1] * (A - 20) - 6;
        rect(ctx, P, y, A, 30, 8, '#f1f5f9');
        ctx.fillStyle = '#475569'; ctx.font = `700 11px ${FUENTE}`;
        cols.forEach(([k], j) => ctx.fillText(k.toUpperCase(), colX(j), y + 20));
        y += 34;
        if (!f.dias.length) {
            ctx.fillStyle = '#64748b'; ctx.font = `500 14px ${FUENTE}`;
            ctx.fillText('No tiene registros de tareo en este mes.', P + 10, y + 20);
            y += 30;
        }
        f.dias.forEach((r, i) => {
            if (i % 2) rect(ctx, P, y - 2, A, 28, 6, '#f8fafc');
            const vals = [r.fecha, r.turno, r.estado, r.ingreso, r.salida, r.tard, r.horas, r.extras];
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
                    ctx.fillStyle = (j === 5 && v !== '—') || (j === 7 && /^-/.test(v)) ? '#b91c1c' : (j === 7 && /^\+/.test(v)) ? '#166534' : '#0f172a';
                    ctx.fillText(cortar(ctx, v, w), x, y + 17);
                }
            });
            y += 30;
        });
        /* fila de total del mes */
        rect(ctx, P, y, A, 30, 8, '#e0f2fe');
        ctx.fillStyle = '#0c4a6e'; ctx.font = `800 12.5px ${FUENTE}`;
        ctx.fillText(`TOTAL DEL MES · ${f.dias.length} registro${f.dias.length === 1 ? '' : 's'}`, P + 10, y + 20);
        ctx.fillText(f.totalHoras, colX(6), y + 20);
        ctx.fillText(f.totalExtras, colX(7), y + 20);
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
        return ficha ? dibujar(ficha) : null;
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

    window.glacialTareoFichaImagen = { preparar, botonesHtml, canvas, compartir, descargar, datos: () => ficha };
})();
