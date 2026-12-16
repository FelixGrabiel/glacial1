/* Reportes sin finalizar de un turno (16/12/2026): aviso de la Asistente, Excel PRELIMINAR y bloqueo del cierre de turno.
   node tests/sin-finalizar-turno.test.js — sin navegador. Nombres ficticios. */
'use strict';
const I=require('../js/nucleo/45-indicadores.js');
let fallas=0,total=0;
const ok=(c,t)=>{total++;console.log((c?'✔ ':'✘ FALLA ')+t);if(!c){fallas++;process.exitCode=1;}};
const cq=(marca,efectiva,estado)=>({marca,estadoCuadro:estado||'EN_REGISTRO',produccion:{efectiva,sopladas:0}});
const R=(id,linea,turno,estado,cuadros,extra)=>Object.assign({id,linea,fecha:'2026-12-15',turno,estadoRegistro:estado,registradoPor:'Ana Prueba',cuadros},extra||{});
const regs=[
  R('a','B7L','NOCHE','EN_REGISTRO',[cq('Marca X',1200)]),
  R('b','PET1','NOCHE','EN_REGISTRO',[cq('Marca Y',9906,'FINALIZADO')]),
  R('c','PET1','NOCHE','FINALIZADO',[cq('Marca Y',9906,'FINALIZADO')]),   // hermano finalizado → b no cuenta
  R('d','PET2','DÍA','REABIERTO',[cq('Marca Z',500)],{registradoPor:'Beto Ficticio'}),
  R('e','B20L','INTERMEDIO','EN_REGISTRO',[cq('',0)]),                      // sin producción → no cuenta
  R('f','C20L','NOCHE','EN_REGISTRO',[cq('Marca W',30)],{eliminadoEn:123}), // eliminado → no cuenta
  Object.assign(R('g','B7L','NOCHE','EN_REGISTRO',[cq('Marca X',10)]),{fecha:'2026-12-14'}) // otra fecha
];
{
  const n=I.reportesSinFinalizarTurno(regs,'2026-12-15','NOCHE');
  ok(n.length===1&&n[0].id==='a'&&n[0].linea==='B7L'&&n[0].produccion===1200&&n[0].supervisor==='Ana Prueba','NOCHE: solo B7L (PET1 tiene hermano FINALIZADO; C20L eliminado; otra fecha fuera)');
  const d=I.reportesSinFinalizarTurno(regs,'2026-12-15','DIA');
  ok(d.length===1&&d[0].id==='d'&&d[0].estadoRegistro==='REABIERTO','DIA: el REABIERTO de PET2 cuenta; el borrador sin producción de B20L no');
  ok(I.reportesSinFinalizarTurno(regs,'2026-12-15').length===2,'sin bloque: los dos turnos');
  ok(I.reportesSinFinalizarTurno(regs,'2026-12-15','NOCHE',{lineas:['PET1','PET2']}).length===0,'lineas limita la búsqueda');
  ok(I.reportesSinFinalizarTurno(null,'2026-12-15','NOCHE').length===0,'sin registros: lista vacía');
  const g=[R('x','B7L','DÍA','EN_REGISTRO',[cq('M',5)],{grupoTurno:'NOCHE'})];
  ok(I.reportesSinFinalizarTurno(g,'2026-12-15','NOCHE').length===1,'grupoTurno NOCHE manda sobre el turno');
  const t=I.mensajeSinFinalizarTurno(n,'2026-12-15','NOCHE');
  ok(/SIN FINALIZAR · 15\/12 · turno Noche/.test(t)&&/B7L/.test(t)&&/Ana Prueba/.test(t)&&/1[.,\s]?200 und/.test(t)&&/PRELIMINAR/.test(t),'mensaje WhatsApp con línea, supervisor, producción y PRELIMINAR');
  ok(I.mensajeSinFinalizarTurno([],'2026-12-15','NOCHE')==='','mensaje vacío si no falta nada');
}

/* ---- cierre de turno (16f): no se envía sin el reporte FINALIZADO ---- */
{
  const CM=require('../js/produccion/16f-cierre-marcas.js');
  const ctx={linea:'PET1',fecha:'2026-12-15',turno:'NOCHE'};
  const r=(id,turno,estado,extra)=>Object.assign({id,linea:'PET1',fecha:'2026-12-15',turno,estadoRegistro:estado},extra||{});
  ok(CM.reporteDelTurno([],ctx).finalizado===false&&CM.reporteDelTurno([],ctx).id==='','sin reporte: no finalizado y sin id');
  const b=CM.reporteDelTurno([r('a','NOCHE','EN_REGISTRO')],ctx);
  ok(!b.finalizado&&b.id==='a'&&b.estado==='EN_REGISTRO','borrador EN REGISTRO: bloquea y da su id para «Abrir el reporte»');
  ok(CM.reporteDelTurno([r('a','NOCHE','EN_REGISTRO'),r('b','NOCHE','FINALIZADO')],ctx).finalizado,'con un FINALIZADO del turno: listo');
  ok(!CM.reporteDelTurno([r('b','DÍA','FINALIZADO')],ctx).finalizado,'el FINALIZADO de otro turno no cuenta');
  ok(!CM.reporteDelTurno([r('b','NOCHE','FINALIZADO',{eliminadoEn:1})],ctx).finalizado,'un reporte eliminado no cuenta');
  ok(CM.reporteDelTurno([r('b','INTERMEDIO','FINALIZADO')],{linea:'PET1',fecha:'2026-12-15',turno:'DÍA'}).finalizado,'Paletas DÍA acepta el reporte INTERMEDIO del mismo bloque');
  ok(!CM.reporteDelTurno([r('x','DÍA','EN_REGISTRO'),r('b','INTERMEDIO','FINALIZADO')],{linea:'PET1',fecha:'2026-12-15',turno:'DÍA'}).finalizado,'si hay reporte del turno exacto, manda ese');
  const tr=[{marca:'Marca A',estado:'activo'}];
  const v1=CM.validarEnvio({tramos:tr,puede:true,reporte:{finalizado:false,id:'a'}});
  ok(!v1.ok&&v1.motivos.some(m=>/Falta finalizar el reporte/.test(m)),'validarEnvio: bloquea con «Falta finalizar el reporte de producción»');
  const v2=CM.validarEnvio({tramos:tr,puede:true,reporte:{finalizado:false,id:''}});
  ok(!v2.ok&&v2.motivos.some(m=>/Falta el reporte de producción/.test(m)),'validarEnvio: sin reporte, pide registrarlo');
  ok(CM.cabecera({tramos:tr,reporte:{finalizado:false,id:'a'}}).nivel==='aviso'&&/Finaliza el reporte/.test(CM.cabecera({tramos:tr,reporte:{finalizado:false,id:'a'}}).mensaje)&&CM.cabecera({tramos:tr,reporte:{finalizado:true}}).nivel==='ok','franja: «Finaliza el reporte de producción antes de enviar» en vez de «Todo listo»');
  ok(CM.validarEnvio({tramos:tr,puede:true,reporte:{finalizado:true,id:'b'}}).ok&&CM.validarEnvio({tramos:tr,puede:true}).ok,'validarEnvio: con el reporte finalizado (o sin dato) no cambia nada');
}
console.log(`\n${total-fallas}/${total} pruebas OK`);
