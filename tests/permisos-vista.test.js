/* Permisos de «ver» pantallas (js/nucleo/02d-permisos-vista.js, 09/12/2026): Administrador todo; los demás por permiso dado,
   quitado («-permiso») o la regla que tenía la pantalla antes (nadie pierde acceso). node tests/permisos-vista.test.js */
'use strict';
const P=require('../js/nucleo/02d-permisos-vista.js');
const H=require('../js/nucleo/02b-permisos-hielo.js');
const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)process.exitCode=1;};
const U=(rol,permisos)=>({rol,permisos:permisos||[]});

ok(P.CLAVES.length===8,'8 permisos nuevos: '+P.CLAVES.join(', '));
ok(P.CLAVES.every(k=>P.permitido(U('Administrador'),k)&&P.permitido(U('Operador','todos'),k)),'Administrador y «todos los permisos» ven todo');
ok(P.CLAVES.every(k=>P.permitido(U('Administrador',['-'+k]),k)),'al Administrador no se le puede quitar');

// Reporte semanal: por defecto quien tiene «resumen»
ok(P.permitido(U('Operador',['resumen']),'ver_reporte_semanal')&&!P.permitido(U('Operador',['historial']),'ver_reporte_semanal'),'Reporte semanal: por defecto, quien tiene Resumen / Reportes');
ok(!P.permitido(U('Operador',['resumen','-ver_reporte_semanal']),'ver_reporte_semanal'),'el Administrador se lo quita aunque tenga Resumen');
ok(P.permitido(U('Ventas',['produccionActual','ver_reporte_semanal']),'ver_reporte_semanal'),'el Administrador se lo da a quien no tiene Resumen');

// Entrega de turno: todos con sesión, salvo la cuenta compartida de Mantenimiento
ok(P.permitido(U('RRHH'),'ver_entrega_turno')&&!P.permitido(U('mantenimiento_compartido'),'ver_entrega_turno'),'Entrega de turno: todos menos la cuenta compartida de Mantenimiento');
ok(!P.permitido(U('RRHH',['-ver_entrega_turno']),'ver_entrega_turno'),'Entrega de turno se puede quitar');

// Bitácora → Resúmenes, Análisis, Plan de mantenimiento
['ver_resumenes_turno','ver_analisis_paradas','ver_plan_mtto'].forEach(k=>{
  ok(P.permitido(U('Supervisor'),k)&&P.permitido(U('Gerente'),k)&&P.permitido(U('Operador',['ver_bitacora_mantenimiento']),k)&&!P.permitido(U('Ventas'),k),k+': por defecto quien ve la Bitácora (Supervisor, Gerencia, ver_bitacora); Ventas no');
});

// Convocatoria
ok(P.permitido(U('Supervisor'),'ver_convocatoria')&&P.permitido(U('RRHH',['moduloRRHH']),'ver_convocatoria')&&!P.permitido(U('Ventas'),'ver_convocatoria'),'Convocatoria: Supervisor y RRHH sí; Ventas no');

// Intervenciones
ok(P.permitido(U('Mantenimiento',['moduloMantenimiento']),'ver_intervenciones')&&P.permitido(U('Jefatura'),'ver_intervenciones')&&P.permitido(U('mantenimiento_compartido'),'ver_intervenciones')&&!P.permitido(U('Ventas'),'ver_intervenciones'),'Intervenciones: Mantenimiento, Jefatura y la cuenta compartida; Ventas no');

// Catálogo de planificación
ok(P.permitido(U('Operador',['paletas']),'ver_catalogo_planificacion')&&P.permitido(U('Jefatura'),'ver_catalogo_planificacion')&&!P.permitido(U('Ventas',['produccionActual']),'ver_catalogo_planificacion'),'Velocidades/Productos/Horario: paletas o Jefatura sí; Ventas no');

// aplicar: marcado ya por defecto → no se guarda; desmarcado con defecto → «-»; marcado sin defecto → se guarda
const g1=P.aplicar('Supervisor',['resumen','nuevo','ver_resumenes_turno']);
ok(!g1.includes('ver_resumenes_turno')&&g1.includes('-ver_reporte_semanal')&&g1.includes('-ver_analisis_paradas'),'Supervisor: lo marcado que trae por defecto no se guarda; lo desmarcado, como «-permiso»: '+g1.join(','));
const g2=P.aplicar('Ventas',['produccionActual','ver_reporte_semanal']);
ok(g2.includes('ver_reporte_semanal')&&!g2.some(k=>k[0]==='-'&&k!=='-ver_entrega_turno'&&k!=='-ver_intervenciones'),'Ventas: el permiso dado se guarda: '+g2.join(','));
const u3={rol:'Ventas',permisos:g2};
ok(P.efectivas(u3).includes('ver_reporte_semanal')&&!P.efectivas(u3).includes('ver_entrega_turno'),'ida y vuelta: lo guardado se lee igual que lo marcado');
ok(P.aplicar('Operador',['nuevo','-ver_reporte_semanal','ver_reporte_semanal']).filter(k=>k.endsWith('ver_reporte_semanal')).join()==='ver_reporte_semanal','una marca vieja «-permiso» se reemplaza por lo marcado ahora');

// Hielo + Ver juntos (lo que usan las pantallas de usuarios)
const F=P.finos;
ok(F.CLAVES.length===H.CLAVES.length+8&&H.CLAVES.every(k=>F.CLAVES.includes(k)),'glacialPermisosFinos = Hielo + Ver pantallas');
const g4=F.aplicar('Supervisor',['nuevo','resumen','hieloVer']);
ok(g4.includes('-hielo')&&g4.includes('-ver_resumenes_turno')&&g4.includes('hieloVer'),'guardar junto: Hielo y Ver se convierten a la vez: '+g4.join(','));
const e4=F.efectivas({rol:'Supervisor',permisos:g4});
ok(e4.includes('hieloVer')&&!e4.includes('hielo')&&!e4.includes('ver_resumenes_turno')&&!e4.includes('ver_entrega_turno'),'al volver a abrir la ficha, lo quitado sigue quitado: '+e4.join(','));

console.log(process.exitCode?'\nHay fallas':'\nTodo correcto');
