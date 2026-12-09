/* Hielo · conteo de máquinas (98c): lectura del texto de WhatsApp, caídas desde el inicio del turno y aviso de cumplimiento.
   Uso: node tests/hielo-conteo.test.js */
'use strict';
const C = require('../js/hielo/98c-hielo-conteo.js');
let fallas = 0;
const ok = (c, t) => { console.log((c ? '✔ ' : '✘ FALLA ') + t); if (!c) fallas++; };
const kgDe = p => ({ '3 kg': 3.25, '1.5 kg': 1.75 })[p] || 0;

// El texto tal como llega por WhatsApp.
const txt = '*CONTEO MAQUINAS DE HIELO* \n\nM4: 41\nM5: 52\nM7: 42\nM6: 27\nM2: 28\nM1: 13\nM3 L1: 20\nm3l2 : 18';
const p = C.interpretarTexto(txt);
ok(JSON.stringify(p.valores) === JSON.stringify({ M4: 41, M5: 52, M7: 42, M6: 27, M2: 28, M1: 13, 'M3 L1': 20, 'M3 L2': 18 }) && !p.errores.length, 'texto de WhatsApp: 8 máquinas, M3 con sus dos lados · ' + JSON.stringify(p.valores));
ok(C.maquinaDe('M3 lado 2') === 'M3 L2' && C.maquinaDe('M3-L1') === 'M3 L1' && C.maquinaDe('M9') === '' && C.maquinaDe('M3') === '', 'nombres de máquina: lado, guion, desconocidas');
ok(C.interpretarTexto('M9: 4\nhola').errores.length === 2, 'texto: avisa lo que no entiende');

ok(C.minutosTurno('19:00', '07:00') === 720 && C.minutosTurno('07:00', '19:00') === 720 && C.minutosTurno('21:00', '07:00') === 600, 'minutos del turno (cruza la medianoche)');

const maq = { M1: { bolsas: 13, min: 25 }, M2: { bolsas: 28, min: 25 }, M4: { bolsas: 41, min: 30 }, M5: { bolsas: 52, min: 30 }, M6: { bolsas: 27, min: 25 }, M7: { bolsas: 42, min: 30 } };
const conteo = { inicio: '19:00', fin: '07:00', maquinas: maq };
// 720 min: cada 25 → 28 caídas; cada 30 → 24 caídas.
const prog = [{ fecha: '2026-12-09', turno: 'NOCHE', items: [{ marca: 'Glacial', presentacion: '3 kg', bolsas: 4000 }, { marca: 'Glacial', presentacion: '1.5 kg', bolsas: 1000 }] }];
const r = C.calcular(conteo, prog, { kgDe });
const m1 = r.filas.find(f => f.maquina === 'M1'), m5 = r.filas.find(f => f.maquina === 'M5');
ok(m1.caidas === 28 && m1.bolsasTurno === 364 && m1.kg === 1183 && m5.caidas === 24 && m5.bolsasTurno === 1248, 'por máquina: caídas desde el inicio del turno · M1 ' + m1.caidas + ' caídas, M5 ' + m5.caidas);
// bolsas = 28*(13+28+27) + 24*(41+52+42) = 1904 + 3240 = 5144 → × 3.25 = 16 718 kg
ok(r.activas === 6 && r.bolsasPorCaida === 203 && r.bolsasTurno === 5144 && r.kg === 16718, 'total: 203 bolsas por caída, 5144 bolsas, 16 718 kg · ' + r.kg);
// programado = 4000×3.25 + 1000×1.75 = 13 000 + 1 750 = 14 750 kg
ok(r.kgProgramado === 14750 && r.bolsasProgramadas === 5000 && r.alcanza === true && r.faltaKg === 0, 'programado 14 750 kg → alcanza');
ok(C.aviso(r, conteo).nivel === 'ok' && /Alcanza/.test(C.aviso(r, conteo).titulo), 'aviso verde «Alcanza para la programación»');

const prog2 = [{ items: [{ presentacion: '3 kg', bolsas: 6000 }] }];   // 19 500 kg
const r2 = C.calcular(conteo, prog2, { kgDe });
const a2 = C.aviso(r2, conteo);
// falta 19 500 − 16 718 = 2 782 kg; ritmo = 3.25 × 7.22 bolsas/min ≈ 23.47 kg/min → 119 min
ok(r2.alcanza === false && r2.faltaKg === 2782 && r2.faltaMin === 119, 'no alcanza: faltan 2 782 kg (≈ 1 h 59 min de máquinas) · ' + r2.faltaKg + ' kg, ' + r2.faltaMin + ' min');
ok(a2.nivel === 'bad' && /faltan 2[\s., ]?782 kg/.test(a2.titulo) && /86 %/.test(a2.detalle), 'aviso rojo con lo que falta y el % · ' + a2.titulo);

const r3 = C.calcular({ inicio: '19:00', fin: '07:00', maquinas: { M1: { bolsas: 13 } } }, prog, { kgDe });
ok(r3.activas === 0 && r3.sinMinutos.join() === 'M1' && C.aviso(r3, {}).nivel === 'info', 'sin minutos por caída: no cuenta y avisa');
ok(C.aviso(C.calcular(conteo, [], { kgDe }), conteo).titulo === 'Sin programación en este turno', 'sin programación: solo informa los kg');
ok(C.idConteo('2026-12-09', 'INTERMEDIO') === '2026-12-09_DÍA' && C.idConteo('2026-12-09', 'noche') === '2026-12-09_NOCHE', 'id por bloque del Inicio (Día incluye Intermedio)');

console.log(fallas ? fallas + ' fallas' : 'todo correcto'); process.exit(fallas ? 1 : 0);
