/* Supervisores en el Tareo (49f-tareo-supervisores.js, 01/12/2026): salen de la rotación de supervisores publicada. Nombres ficticios. */
const R=require('path').resolve(__dirname,'..'),fs=require('fs');
const N=require(R+'/js/personal/49f-tareo-supervisores.js');
let fallas=0;const ok=(c,t)=>{console.log((c?'✔ ':'✘ FALLA ')+t);if(!c)fallas++;};
const trab=[
  {id:'w1',nombre:'PEREZ SOTO ANA MARIA',cargo:'SUPERVISOR DE PRODUCCION',dni:'10000001'},
  {id:'w2',nombre:'QUISPE ROJAS LUIS ALBERTO',cargo:'SUPERVISOR DE PRODUCCION JR',dni:'10000002'},
  {id:'w3',nombre:'QUISPE ROJAS MARCO',cargo:'OPERARIO',dni:'10000003'},
  {id:'w4',nombre:'TORRES VEGA JOSE',cargo:'SUPERVISOR DE PRODUCCION',dni:'10000004'},
  {id:'w5',nombre:'DIAZ LEON PEDRO',cargo:'SUPERVISOR DE PRODUCCION'}];
const usr=[
  {username:'anaperez',nombre:'Ana Pérez',rol:'Supervisor'},
  {username:'luisquispe',nombre:'Luis Quispe Rojas',rol:'Supervisor'},
  {username:'josetorres',nombre:'Jose Torres',rol:'Supervisor'},
  {username:'pedrodiaz',nombre:'Pedro Diaz',rol:'Supervisor'},
  {username:'sinficha',nombre:'Nadie Existe',rol:'Supervisor'},
  {username:'jefe',nombre:'Ana Perez',rol:'Jefe de Producción'}];
const rot={anaperez:{turno:'DÍA',inicio:'07:00',fin:'15:00'},luisquispe:{turno:'NOCHE',inicio:'22:00',fin:'07:00'},josetorres:{turno:'INTERMEDIO',inicio:'14:00',fin:'22:00'},
  pedrodiaz:{turno:'DESCANSO'},sinficha:{turno:'DÍA'}};
const as=u=>rot[u]||null;

ok(N.fichaDe(usr[0],trab).id==='w1','«Ana Pérez» se une con «PEREZ SOTO ANA MARIA» (sin tildes, palabras en otro orden)');
ok(N.fichaDe(usr[1],trab).id==='w2','con dos fichas parecidas se elige la única que coincide en todas las palabras');
ok(N.fichaDe({nombre:'Quispe Rojas'},trab).id==='w2','si coinciden varias, gana la de cargo supervisor');
ok(N.fichaDe(usr[4],trab)===null,'sin ficha no se inventa a nadie');

const dia=N.supervisoresDelTurno('2026-12-01','Día',usr,trab,as);
ok(dia.map(p=>p.id).join()==='w1,w4','Tareo de Día: los de DÍA e INTERMEDIO (no el de noche, ni el que descansa, ni el Jefe)');
ok(dia[1].horario==='Intermedio'&&dia[1].horaProgramadaIngreso==='14:00'&&dia[1].horaProgramadaSalida==='22:00','el intermedio entra con su horario 14:00–22:00');
ok(dia[0].linea==='Supervisión'&&dia[0].origen==='ROTACION_SUPERVISORES'&&dia[0].dni==='10000001','línea «Supervisión», con DNI de su ficha');
const noche=N.supervisoresDelTurno('2026-12-01','Noche',usr,trab,as);
ok(noche.length===1&&noche[0].id==='w2'&&noche[0].turno==='Noche','Tareo de Noche: solo el de NOCHE');

const base=[{trabajadorId:'w9',nombre:'OPERARIO UNO'},{trabajadorId:'x',nombre:'TORRES VEGA JOSE'}];
const s=N.sumar(base,dia);
ok(s.length===3&&s[0].id==='w1'&&s.filter(p=>/TORRES/.test(p.nombre)).length===1,'se suman arriba sin repetir a quien ya está (por nombre)');
ok(N.sumar(null,dia).length===2,'sin personal previo también funciona');

const html=fs.readFileSync(R+'/index.html','utf8');
ok(html.indexOf('49f-tareo-supervisores.js?v=')>html.indexOf('49c-convocatoria-tareo.js?v=')&&html.indexOf('49f-tareo-supervisores.js?v=')>html.indexOf('31-rotacion-supervisores.js?v='),'index.html carga 49f después de la rotación de supervisores y de la convocatoria');
if(fallas){console.log(fallas+' falla(s)');process.exit(1);}console.log('todo correcto');
