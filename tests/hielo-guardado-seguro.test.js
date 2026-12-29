/* Hielo · guardado seguro (29/12/2026): cuándo se recupera la copia que quedó en el equipo sin llegar al servidor. */
const N=require('../js/hielo/97-hielo.js');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const A=N.respaldoAplicable, b={ed:{rev:5},base:5,en:2000,uid:'u1'};
ok(A(b,{rev:5,estado:'EN_REGISTRO'},'u1')==='recuperar','misma versión del servidor: se recupera');
ok(A(b,null,'u1')==='recuperar','sin la lista del servidor todavía: se recupera (el guardado decide)');
ok(A(b,{rev:5,estado:'FINALIZADO'},'u1')==='descartar','reporte ya finalizado: se descarta');
ok(A(b,{rev:7,estado:'EN_REGISTRO',actualizadoUid:'u2',actualizadoEn:3000},'u1')==='otro','otra persona guardó después: no se pisa');
ok(A(b,{rev:7,estado:'EN_REGISTRO',actualizadoUid:'u1',actualizadoEn:1000},'u1')==='recuperar','yo guardé antes de la copia: se recupera lo más nuevo');
ok(A(b,{rev:7,estado:'EN_REGISTRO',actualizadoUid:'u1',actualizadoEn:3000},'u1')==='descartar','yo guardé después de la copia: la copia es vieja');
ok(A(null,{rev:1},'u1')==='descartar','sin copia: nada que recuperar');
console.log(fallas?fallas+' fallas':'todo correcto');process.exit(fallas?1:0);
