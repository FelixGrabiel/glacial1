/* Hielo: «Bolsa usada» OBLIGATORIA para San Fernando (16/12/2026). Sin bolsa no se finaliza; la elegida se guarda siempre (aunque sea
   la de San Fernando) y, si es la misma marca, el avance y el reporte diario no la separan. Las demás marcas no cambian. Datos ficticios. */
'use strict';
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const H=require('../js/hielo/97-hielo.js'),RD=require('../js/hielo/99-hielo-reporte-diario.js');
const P=(marca,bolsas,extra)=>Object.assign({marca,presentacion:'3 kg',bolsas,estacion:'Tolva manual',horas:5,vence:'2027-01-01',lote:'L-PRUEBA'},extra||{});
const R=prod=>({fecha:'2026-12-16',turno:'DÍA',horaInicio:'07:00',horaFin:'18:00',personas:1,personal:['Ana Prueba'],paradas:[],mermas:[],produccion:prod});
ok(H.exigeBolsa('San Fernando')&&H.exigeBolsa('  SAN  FERNANDO ')&&!H.exigeBolsa('Glacial')&&!H.exigeBolsa('Tottus CD'),'exigeBolsa: solo San Fernando (sin importar mayúsculas ni espacios)');
const sinBolsa=e=>e.some(x=>/elige la bolsa usada para San Fernando/.test(x));
ok(sinBolsa(H.validarFinalizar(R([P('San Fernando',600)]))),'San Fernando sin bolsa: no se finaliza («elige la bolsa usada para San Fernando»)');
ok(!sinBolsa(H.validarFinalizar(R([P('San Fernando',600,{bolsa:'Glacial'})]))),'San Fernando con bolsa Glacial: ya no falta');
ok(!sinBolsa(H.validarFinalizar(R([P('San Fernando',600,{bolsa:'San Fernando'})]))),'San Fernando con su propia bolsa elegida: ya no falta');
ok(!sinBolsa(H.validarFinalizar(R([P('San Fernando',0)]))),'fila de San Fernando sin producción: no exige bolsa');
ok(!H.validarFinalizar(R([P('Glacial',600)])).some(x=>/bolsa usada/.test(x)),'otras marcas: la bolsa sigue siendo opcional');
const g=H.planGuardar({previo:null,r:R([P('San Fernando',600,{bolsa:'San Fernando'}),P('San Fernando',100,{bolsa:'Glacial'}),P('Glacial',50,{bolsa:'Glacial'})]),accion:'GUARDAR',usuario:'ana',uid:'u1',en:1});
ok(g.produccion[0].bolsa==='San Fernando'&&g.produccion[1].bolsa==='Glacial'&&!('bolsa' in g.produccion[2]),'se guarda la bolsa de San Fernando aunque sea la suya; Glacial en bolsa Glacial sigue sin guardarse');
const m=H.modeloAvanceCierre({tipo:'AVANCE',fecha:'2026-12-16',reportes:[g],producto:'CUBOS'});
const filas=m.estaciones.flatMap(e=>e.filas).filter(f=>f.marca==='San Fernando');
ok(filas.length===2&&filas.some(f=>f.bolsa===''&&f.bolsas===600)&&filas.some(f=>f.bolsa==='Glacial'&&f.bolsas===100),'avance: San Fernando en su bolsa va como siempre; en bolsa Glacial queda aparte');
ok(m.envasado.length===1&&m.envasado[0].bolsa==='Glacial','avance: solo la bolsa distinta sale como «envasado en otra bolsa»');
const md=RD.modelo({fecha:'2026-12-16',reportes:[g],cfg:{},catalogo:[]});
const et=md.porEstacion.flatMap(e=>e.filas).map(f=>f.etiqueta).filter(x=>/SAN FERNANDO/i.test(x));
ok(et.length===2&&et.some(x=>!/bolsa/.test(x))&&et.some(x=>/bolsa Glacial/.test(x)),'reporte diario: «SAN FERNANDO (3KG)» y «… · bolsa Glacial» (no «bolsa San Fernando»)');
console.log(fallas?fallas+' fallas':'todo correcto');process.exitCode=fallas?1:0;
