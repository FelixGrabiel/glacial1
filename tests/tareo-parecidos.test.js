/* Tareo · nombres parecidos al agregar «Personal nuevo» (js/personal/42a-tareo-parecidos.js). node tests/tareo-parecidos.test.js */
'use strict';
const path=require('path');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const P=require(path.resolve(__dirname,'..','js/personal/42a-tareo-parecidos.js'));
const W=[
  {id:'1',nombre:'PEÑA RAMOS EDGAR JOSÉ',estado:'Activo'},
  {id:'2',nombre:'EDGAR',estado:'Activo'},
  {id:'3',nombre:'SANCHEZ ORTIZ KAREN',estado:'Activo'},
  {id:'4',nombre:'QUISPE HUAMAN ROSA',estado:'Activo'},
  {id:'5',nombre:'TORRES LEON MIGUEL',estado:'Inactivo'},
  {id:'6',nombre:'GERARD MENDOZA',estado:'Activo'},
  {id:'7',nombre:'DE LA CRUZ ANA',estado:'Activo'},
  {id:'8',nombre:'ROJAS PEÑA LUIS',estado:'Activo'}
];
const ids=(n)=>P.buscar(n,W).map(r=>r.trabajador.id).join();
ok(ids('EDGAR PENA').split(',').slice(0,2).sort().join()==='1,2','«EDGAR PENA» encuentra la ficha completa y la incompleta «EDGAR» (Ñ = N)');
ok(ids('EDGAR PENA')[0]==='1','la que más coincide va primero');
ok(ids('KAREN SANCHES')==='3','una letra distinta (SANCHES ~ SANCHEZ)');
ok(ids('GERAD MENDOZA LOPEZ')==='6','una letra de menos (GERAD ~ GERARD) y nombre incompleto');
ok(ids('MENDOZA RIOS CARLOS')==='','una sola palabra en común no basta');
ok(ids('ROSA QUISPE')==='4','otro orden de apellidos y nombres');
ok(ids('ANA DE LA CRUZ')==='7','se ignoran DE y LA');
ok(ids('TORRES LEON MIGUEL ANGEL')==='5','también encuentra inactivos');
ok(ids('PEREZ GOMEZ JUAN')==='','sin parecidos: lista vacía');
ok(!P.iguales('ana','ama')&&P.iguales('sanches','sanchez')&&!P.iguales('luis','lucas'),'palabras cortas (menos de 4 letras) solo iguales si son idénticas');
ok(P.buscar('EDGAR X',[...W,...W]).filter(r=>r.trabajador.id==='2').length===1,'no repite al mismo trabajador');
ok(P.buscar('',W).length===0&&P.buscar('EDGAR PENA',null).length===0,'sin datos: lista vacía');
ok(P.buscar('QUISPE',Array.from({length:9},(_,i)=>({id:'q'+i,nombre:'QUISPE '+i+'X MAMANI'}))).length===5,'máximo 5 por defecto');
console.log(fallas?fallas+' falla(s)':'todo correcto');process.exit(fallas?1:0);
