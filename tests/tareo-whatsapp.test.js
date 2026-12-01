/* Tareo · envío por WhatsApp al finalizar (js/personal/13w-tareo-whatsapp.js): selección de los tareos finalizados. node tests/tareo-whatsapp.test.js */
'use strict';
const path=require('path');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const W=require(path.resolve(__dirname,'..','js/personal/13w-tareo-whatsapp.js'));
const T=(id,area,fin,extra)=>Object.assign({id,area,fecha:'2026-11-30',turno:'Día',personal:[{},{}],finalizadoEn:fin,finalizadoPor:'Sup'},extra||{});
const lista=[T('A','Producción',1000),T('B','Producción',3000),T('C','Mantenimiento',2000),T('D','Producción',0),T('E','Producción',undefined),T('F','Producción',2500,{eliminado:true}),T('G','Producción',2000)];
const r=W.seleccionar(lista,0,'Producción');
ok(r.map(x=>x.id).join()==='A,G,B','solo Producción, finalizados y no eliminados, del más antiguo al más nuevo (A, G, B)');
ok(W.seleccionar(lista,2000,'Producción').map(x=>x.id).join()==='G,B','desdeMs: solo los finalizados desde esa marca');
ok(W.seleccionar(lista,0,'Mantenimiento').map(x=>x.id).join()==='C','por área');
ok(r[0].personas===2&&r[0].finalizadoPor==='Sup'&&r[0].fecha==='2026-11-30','trae fecha, turno, quién y cuántas personas');
ok(W.seleccionar(null,0).length===0&&W.seleccionar([],0).length===0,'sin datos: lista vacía');
console.log(fallas?fallas+' falla(s)':'todo correcto');process.exit(fallas?1:0);
