/* =============================================================
   FORMULARIO DE NUEVO REGISTRO (KPI, inputs, tablas, guardar)
   Parte del sistema GLACIAL — dividido a partir de app.js
   ============================================================= */


/* =========================================================
   STATUS
   ========================================================= */

function statusClass(v){

  return v >= 0.85

    ? 'is-good'

    : v >= 0.6

      ? 'is-warn'

      : 'is-bad';

}


function badgeClass(v){

  return v >= 0.85

    ? 'good'

    : v >= 0.6

      ? 'warn'

      : 'bad';

}


/* =========================================================
   CÁLCULOS OEE
   ========================================================= */

function calcDerivedLegacy(r){

  const horasTurno = num(r.horasTurno);
  const pProg = num((r.paradasProgramadas || []).reduce((a,p) => a + num(p.tiempoMin), 0)) / 60;
  const pNoProg = num((r.paradasNoProgramadas || []).reduce((a,p) => a + num(p.tiempoMin), 0)) / 60;
  const horasEfectivas = GlacialIndicadores.horasEfectivas({ transcurridoMin: horasTurno * 60, paradasProgramadasMin: pProg * 60, paradasNoProgramadasMin: pNoProg * 60 });
  const ratio = num(r.ratioNominal);
  const produccionNominal = ratio * horasEfectivas;
  const efectiva = num(r.produccion?.efectiva);
  const programada = num(r.produccion?.programada);
  const sopladas = ((!(r.linea)||!GlacialIndicadores.LINEAS_CON_SOPLADAS||GlacialIndicadores.LINEAS_CON_SOPLADAS.includes(r.linea))?num(r.produccion?.sopladas):0);


  /* Definición oficial: planificado = duración − paradas programadas; disponibilidad = (planificado − no programadas) ÷ planificado. */
  const planificadoH = Math.max(horasTurno - pProg, 0);
  const disponibilidad = GlacialIndicadores.disponibilidad(planificadoH * 60, pNoProg * 60) ?? 0;
  /* Rendimiento = ratio ÷ velocidad estándar (sin tope); OEE = disponibilidad × rendimiento, solo con velocidad. */
  const conVelocidad = produccionNominal > 0;
  /* Rendimiento con las botellas producidas (sopladas, si hay); Calidad = conformes ÷ sopladas; OEE = Disp × Rend × Calidad (= Disp × conformes ÷ nominal). */
  const producidas = GlacialIndicadores.unidadesProducidas(efectiva, sopladas);
  const calidad = GlacialIndicadores.calidad(efectiva, sopladas);
  const rendimientoReal = GlacialIndicadores.rendimiento(GlacialIndicadores.ratio(producidas, horasEfectivas), ratio);
  const rendimiento = rendimientoReal ?? 0;

  const oee = GlacialIndicadores.oee(disponibilidad, rendimientoReal, calidad) ?? 0;
  const planMinVel = conVelocidad ? planificadoH * 60 : 0;
  const npMinVel = conVelocidad ? pNoProg * 60 : 0;
  const efectivaVel = conVelocidad ? efectiva : 0;
  const cumplimiento = GlacialIndicadores.cumplimiento(efectiva, programada) ?? 0;
  const eficiencia = produccionNominal > 0 ? efectiva / produccionNominal : 0;
  const noCumplida = Math.max(produccionNominal - efectiva, 0);
  const ratioEfectivo = GlacialIndicadores.ratio(efectiva, horasEfectivas) ?? 0;

  return {
    horasEfectivas,
    produccionNominal,
    disponibilidad,
    rendimiento,
    oee,
    cumplimiento,
    eficiencia,
    noCumplida,
    ratioEfectivo,
    pProg,
    pNoProg,
    calidad,
    conVelocidad, planMinVel, npMinVel, efectivaVel,
    producidasVel: conVelocidad ? producidas : 0,
    buenasCal: sopladas > 0 ? Math.min(efectiva, sopladas) : 0,
    totalCal: sopladas > 0 ? sopladas : 0
  };
}


/* linea: las «sopladas» solo cuentan en las líneas que las registran (GlacialIndicadores.LINEAS_CON_SOPLADAS). En B20L ese campo
   guarda «Bidones disponibles» y antes entraba a calidad, rendimiento y OEE como si fueran botellas sopladas.
   (Se escribe en cada cálculo, sin función aparte, porque las pruebas extraen estas funciones sueltas.) */
function calcDerivedCuadro(cuadro,linea){

  const horasTurno = num(cuadro?.horasTurno);
  const pProg = num((cuadro?.paradasProgramadas || []).reduce((a,p) => a + num(p.tiempoMin), 0)) / 60;
  const pNoProg = num((cuadro?.paradasNoProgramadas || []).reduce((a,p) => a + num(p.tiempoMin), 0)) / 60;
  const horasEfectivas = GlacialIndicadores.horasEfectivas({ transcurridoMin: horasTurno * 60, paradasProgramadasMin: pProg * 60, paradasNoProgramadasMin: pNoProg * 60 });
  const ratio = num(cuadro?.ratioNominal);
  const produccionNominal = ratio * horasEfectivas;
  const efectiva = num(cuadro?.produccion?.efectiva);
  const programada = num(cuadro?.produccion?.programada);
  const sopladas = ((!(linea || cuadro?.linea)||!GlacialIndicadores.LINEAS_CON_SOPLADAS||GlacialIndicadores.LINEAS_CON_SOPLADAS.includes(linea || cuadro?.linea))?num(cuadro?.produccion?.sopladas):0);


  /* Definición oficial: planificado = duración − paradas programadas; disponibilidad = (planificado − no programadas) ÷ planificado. */
  const planificadoH = Math.max(horasTurno - pProg, 0);
  const disponibilidad = GlacialIndicadores.disponibilidad(planificadoH * 60, pNoProg * 60) ?? 0;
  /* Rendimiento = ratio ÷ velocidad estándar (sin tope); OEE = disponibilidad × rendimiento, solo con velocidad. */
  const conVelocidad = produccionNominal > 0;
  /* Rendimiento con las botellas producidas (sopladas, si hay); Calidad = conformes ÷ sopladas; OEE = Disp × Rend × Calidad (= Disp × conformes ÷ nominal). */
  const producidas = GlacialIndicadores.unidadesProducidas(efectiva, sopladas);
  const calidad = GlacialIndicadores.calidad(efectiva, sopladas);
  const rendimientoReal = GlacialIndicadores.rendimiento(GlacialIndicadores.ratio(producidas, horasEfectivas), ratio);
  const rendimiento = rendimientoReal ?? 0;

  const oee = GlacialIndicadores.oee(disponibilidad, rendimientoReal, calidad) ?? 0;
  const planMinVel = conVelocidad ? planificadoH * 60 : 0;
  const npMinVel = conVelocidad ? pNoProg * 60 : 0;
  const efectivaVel = conVelocidad ? efectiva : 0;
  const cumplimiento = GlacialIndicadores.cumplimiento(efectiva, programada) ?? 0;
  const eficiencia = produccionNominal > 0 ? efectiva / produccionNominal : 0;
  const noCumplida = Math.max(produccionNominal - efectiva, 0);
  const ratioEfectivo = GlacialIndicadores.ratio(efectiva, horasEfectivas) ?? 0;

  return {
    horasEfectivas,
    produccionNominal,
    disponibilidad,
    rendimiento,
    oee,
    cumplimiento,
    eficiencia,
    noCumplida,
    ratioEfectivo,
    pProg,
    pNoProg,
    calidad,
    conVelocidad, planMinVel, npMinVel, efectivaVel,
    producidasVel: conVelocidad ? producidas : 0,
    buenasCal: sopladas > 0 ? Math.min(efectiva, sopladas) : 0,
    totalCal: sopladas > 0 ? sopladas : 0
  };
}


function calcDerivedMulti(r){

  const cuadros = Array.isArray(r?.cuadros) ? r.cuadros : [];
  const ds = cuadros.map(c => calcDerivedCuadro(c, r?.linea));

  const horasTurno = ds.reduce((a,d) => a + num(d.horasEfectivas + d.pProg + d.pNoProg), 0);
  const horasEfectivas = ds.reduce((a,d) => a + num(d.horasEfectivas), 0);
  const produccionNominal = ds.reduce((a,d) => a + num(d.produccionNominal), 0);
  const efectiva = cuadros.reduce((a,c) => a + num(c?.produccion?.efectiva), 0);
  const programada = cuadros.reduce((a,c) => a + num(c?.produccion?.programada), 0);
  const sopladas = cuadros.reduce((a,c) => a + ((!(r?.linea)||!GlacialIndicadores.LINEAS_CON_SOPLADAS||GlacialIndicadores.LINEAS_CON_SOPLADAS.includes(r?.linea))?num(c?.produccion?.sopladas):0), 0);


  const pProg = ds.reduce((a,d) => a + num(d.pProg), 0);
  const pNoProg = ds.reduce((a,d) => a + num(d.pNoProg), 0);

  /* Definición oficial: planificado = duración − paradas programadas; disponibilidad = (planificado − no programadas) ÷ planificado. */
  const planificadoH = Math.max(horasTurno - pProg, 0);
  const disponibilidad = GlacialIndicadores.disponibilidad(planificadoH * 60, pNoProg * 60) ?? 0;
  const planMinVel = ds.reduce((a,d) => a + num(d.planMinVel), 0);
  const npMinVel = ds.reduce((a,d) => a + num(d.npMinVel), 0);
  const efectivaVel = ds.reduce((a,d) => a + num(d.efectivaVel), 0);
  const producidasVel = ds.reduce((a,d) => a + num(d.producidasVel), 0);
  const buenasCal = ds.reduce((a,d) => a + num(d.buenasCal), 0);
  const totalCal = ds.reduce((a,d) => a + num(d.totalCal), 0);
  const calidad = GlacialIndicadores.calidad(buenasCal, totalCal);
  const rendimientoReal = produccionNominal > 0 ? GlacialIndicadores.rendimiento(producidasVel, produccionNominal) : null;
  const rendimiento = rendimientoReal ?? 0;
  /* OEE = Disp × (conformes ÷ nominal) = Disp × Rendimiento × Calidad cuando todo lo del registro tiene sopladas. */
  const rendConformes = produccionNominal > 0 ? GlacialIndicadores.rendimiento(efectivaVel, produccionNominal) : null;
  const oee = GlacialIndicadores.oee(GlacialIndicadores.disponibilidad(planMinVel, npMinVel), rendConformes) ?? 0;
  /* Cumplimiento = lo producido DE LO PROGRAMADO ÷ programado: lo producido fuera de programación (cuadros con programada 0) no suma al
     numerador (igual que Producción actual, GlacialIndicadores.produccionPlanYFuera). Antes un cuadro fuera del plan daba 160 %. */
  const efectivaPlan = cuadros.reduce((a,c) => a + (num(c?.produccion?.programada) > 0 ? num(c?.produccion?.efectiva) : 0), 0);
  const cumplimiento = GlacialIndicadores.cumplimiento(efectivaPlan, programada) ?? 0;
  const eficiencia = produccionNominal > 0 ? efectiva / produccionNominal : 0;
  const noCumplida = Math.max(produccionNominal - efectiva, 0);
  const ratioEfectivo = GlacialIndicadores.ratio(efectiva, horasEfectivas) ?? 0;

  return {
    horasTurno,
    horasEfectivas,
    produccionNominal,
    disponibilidad,
    rendimiento,
    oee,
    cumplimiento,
    eficiencia,
    noCumplida,
    ratioEfectivo,
    pProg,
    pNoProg,
    efectiva,
    programada,
    sopladas,
    calidad,
    planMinVel, npMinVel, efectivaVel, producidasVel, buenasCal, totalCal,
    cuadros: ds
  };
}


/* Rendimiento y OEE de varios registros (o líneas): suma de tiempos y producción de lo que tiene velocidad estándar. */
function glacialAgregarDerivados(lista){
  const s = c => lista.reduce((a,d) => a + num(d[c]), 0);
  const nominal = s('produccionNominal');
  const rend = nominal > 0 ? GlacialIndicadores.rendimiento(s('producidasVel'), nominal) : null;
  const rendConformes = nominal > 0 ? GlacialIndicadores.rendimiento(s('efectivaVel'), nominal) : null;
  const disp = GlacialIndicadores.disponibilidad(s('planMinVel'), s('npMinVel'));
  return {
    rendimiento: rend ?? 0,
    calidad: GlacialIndicadores.calidad(s('buenasCal'), s('totalCal')),
    oee: GlacialIndicadores.oee(disp, rendConformes) ?? 0,
    aRevisar: GlacialIndicadores.rendimientoARevisar(rend)
  };
}

function calcDerived(r){
  return Array.isArray(r?.cuadros)
    ? calcDerivedMulti(r)
    : calcDerivedLegacy(r);
}


/* =========================================================
   EVIDENCIAS HOJAS DE PRODUCTO TERMINADO
   Las fotos van a Supabase Storage (bucket privado «glacial-fotos»,
   enlace firmado): js/produccion/06b-fotos-supabase.js.
   ========================================================= */


/*
   Evita que el usuario pueda hacer doble clic en
   "Guardar registro" mientras las fotos están subiendo.
*/
let guardandoRegistro = false;


/*
   Genera un ID único para cada evidencia.
*/
function generarIdEvidenciaPT(){

  return 'pt_' +
    Date.now() +
    '_' +
    Math.random()
      .toString(36)
      .slice(2,8);

}


/*
   Escapa texto para evitar que nombres de archivos
   rompan el HTML de las vistas previas.
*/
function escapeHtmlPT(value){

  return String(value ?? '')
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
    .replace(/'/g,'&#039;');

}


/*
   Libera las URLs temporales creadas para las vistas previas.
*/
function liberarPreviewsEvidenciasPT(evidencias){

  (evidencias || []).forEach(e => {

    if(e?.previewUrl){

      try{

        URL.revokeObjectURL(
          e.previewUrl
        );

      }catch(error){}

    }

  });

}


/*
   Comprime una imagen antes de subirla.

   Máximo:
   1600 px en su lado mayor.

   Calidad:
   JPEG 75%.
*/
function comprimirImagenPT(
  file,
  maxDimension = 1600,
  quality = 0.75
){

  return new Promise((resolve,reject)=>{

    if(
      !file ||
      !file.type ||
      !file.type.startsWith('image/')
    ){

      reject(
        new Error(
          'El archivo seleccionado no es una imagen válida.'
        )
      );

      return;

    }


    const reader =
      new FileReader();


    reader.onload = e => {

      const img =
        new Image();


      img.onload = () => {

        const mayor =
          Math.max(
            img.width,
            img.height
          );


        const escala =
          mayor > maxDimension
            ? maxDimension / mayor
            : 1;


        const canvas =
          document.createElement(
            'canvas'
          );


        canvas.width =
          Math.max(
            1,
            Math.round(
              img.width * escala
            )
          );


        canvas.height =
          Math.max(
            1,
            Math.round(
              img.height * escala
            )
          );


        const ctx =
          canvas.getContext('2d');


        ctx.drawImage(
          img,
          0,
          0,
          canvas.width,
          canvas.height
        );


        canvas.toBlob(
          blob => {

            if(!blob){

              reject(
                new Error(
                  'No se pudo comprimir la imagen.'
                )
              );

              return;

            }


            resolve({

              blob,

              previewUrl:
                URL.createObjectURL(
                  blob
                ),

              width:
                canvas.width,

              height:
                canvas.height

            });

          },
          'image/jpeg',
          quality
        );

      };


      img.onerror = () => {

        reject(
          new Error(
            'No se pudo leer la imagen.'
          )
        );

      };


      img.src =
        e.target.result;

    };


    reader.onerror = () => {

      reject(
        new Error(
          'No se pudo leer el archivo.'
        )
      );

    };


    reader.readAsDataURL(file);

  });

}


/*
   Maneja la selección de fotografías.
*/
async function handleEvidenciasPT(event){

  if(!draft){
    return;
  }


  const files =
    Array.from(
      event.target.files || []
    );


  if(!files.length){
    return;
  }


  if(!Array.isArray(draft.evidenciasPT)){

    draft.evidenciasPT = [];

  }


  let agregadas = 0;


  for(const file of files){

    try{

      /*
         Límite preventivo antes de comprimir.
      */
      if(
        file.size >
        15 * 1024 * 1024
      ){

        throw new Error(
          'La imagen supera los 15 MB.'
        );

      }


      /*
         Solo imágenes.
      */
      if(
        !file.type ||
        !file.type.startsWith('image/')
      ){

        throw new Error(
          'El archivo seleccionado no es una imagen.'
        );

      }


      const imagen =
        await comprimirImagenPT(
          file
        );


      draft.evidenciasPT.push({

        id:
          generarIdEvidenciaPT(),

        nombre:
          file.name,

        tipo:
          'image/jpeg',

        blob:
          imagen.blob,

        previewUrl:
          imagen.previewUrl,

        width:
          imagen.width,

        height:
          imagen.height

      });


      agregadas++;

    }catch(error){

      console.error(
        'Error procesando evidencia PT:',
        error
      );

    }

  }


  /*
     Permite volver a seleccionar el mismo archivo
     si el usuario lo elimina y quiere volver a agregarlo.
  */
  event.target.value = '';


  renderFormTab();


  if(
    agregadas <
    files.length
  ){

    alert(
      'Algunas imágenes no pudieron ser procesadas.'
    );

  }

}


/*
   Elimina una fotografía del formulario
   antes de subirla.
*/
function removeEvidenciaPT(index){

  if(
    !draft ||
    !Array.isArray(draft.evidenciasPT) ||
    !draft.evidenciasPT[index]
  ){

    return;

  }


  const evidencia =
    draft.evidenciasPT[index];


  if(evidencia.previewUrl){

    try{

      URL.revokeObjectURL(
        evidencia.previewUrl
      );

    }catch(error){}

  }


  draft.evidenciasPT.splice(
    index,
    1
  );


  renderFormTab();

}


/*
   Renderiza el panel de evidencias.
*/
function renderEvidenciasPT(){

  const fotos =
    Array.isArray(draft?.evidenciasPT)
      ? draft.evidenciasPT
      : [];


  const tieneFotos =
    fotos.length > 0;


  return `

    <div
      class="panel"
      style="
        margin-top:14px;
        border-left:4px solid ${
          tieneFotos
            ? '#20a86b'
            : '#d64545'
        };
      "
    >

      <div class="panel-head">

        <div>

          <h3 style="margin:0;">
            📷 Hojas de Producto Terminado
          </h3>

          <div
            style="
              font-size:12px;
              color:#6b7780;
              margin-top:3px;
            "
          >
            Evidencia fotográfica obligatoria
            para guardar el reporte.
          </div>

        </div>


        <strong
          style="
            font-size:12px;
            color:${
              tieneFotos
                ? '#168052'
                : '#c0392b'
            };
          "
        >

          ${
            tieneFotos

              ? `✓ ${fotos.length}
                 foto${fotos.length === 1 ? '' : 's'}
                 adjunta${fotos.length === 1 ? '' : 's'}`

              : '⚠ 0 fotos'

          }

        </strong>

      </div>


      <div class="panel-body">

        <!-- 01/12/2026: «Tomar foto» abre la cámara del celular o tablet (capture); «Elegir de la galería» como antes. -->
        <input
          id="evidencias-pt-camara"
          type="file"
          accept="image/*"
          capture="environment"
          style="display:none;"
          onchange="handleEvidenciasPT(event);this.value=''"
        >

        <input
          id="evidencias-pt-input"
          type="file"
          accept="image/*"
          multiple
          style="display:none;"
          onchange="handleEvidenciasPT(event);this.value=''"
        >


        <div style="display:flex;flex-wrap:wrap;gap:8px;">

          <button
            type="button"
            class="btn btn-primary"
            onclick="document.getElementById('evidencias-pt-camara').click()"
          >
            📷 Tomar foto
          </button>

          <button
            type="button"
            class="btn btn-ghost"
            onclick="document.getElementById('evidencias-pt-input').click()"
          >
            🖼️ Elegir de la galería
          </button>

        </div>


        <div
          style="
            margin-top:8px;
            font-size:12px;
            color:#6b7780;
          "
        >
          «Tomar foto» abre la cámara del celular o tablet; puedes tomar otra
          para agregar más. «Elegir de la galería» permite varias a la vez.
          Las imágenes se comprimen automáticamente antes de subirlas.
        </div>


        ${
          fotos.length

            ? `

              <div
                style="
                  display:grid;
                  grid-template-columns:
                    repeat(
                      auto-fill,
                      minmax(140px,1fr)
                    );
                  gap:10px;
                  margin-top:14px;
                "
              >

                ${

                  fotos.map(
                    (foto,i) => `

                      <div
                        style="
                          position:relative;
                          border:1px solid #D7DBD4;
                          border-radius:8px;
                          overflow:hidden;
                          background:#F7F9FA;
                        "
                      >

                        <img
                          ${
                            foto.previewUrl
                              ? `src="${escapeHtmlPT(foto.previewUrl)}"`
                              : window.glacialFotos
                                ? window.glacialFotos.atributosImg(foto.url || '')
                                : `src="${escapeHtmlPT(foto.url || '')}"`
                          }
                          alt="
                            Hoja de Producto
                            Terminado ${i+1}
                          "
                          style="
                            display:block;
                            width:100%;
                            height:120px;
                            object-fit:cover;
                            background:#eee;
                          "
                        >


                        <button
                          type="button"
                          onclick="
                            removeEvidenciaPT(${i})
                          "
                          title="Eliminar fotografía"
                          style="
                            position:absolute;
                            top:6px;
                            right:6px;
                            width:28px;
                            height:28px;
                            border:0;
                            border-radius:50%;
                            background:
                              rgba(0,0,0,.65);
                            color:#fff;
                            cursor:pointer;
                            font-weight:700;
                          "
                        >
                          ✕
                        </button>


                        <div
                          style="
                            padding:7px;
                            font-size:11px;
                            white-space:nowrap;
                            overflow:hidden;
                            text-overflow:ellipsis;
                          "
                          title="${
                            escapeHtmlPT(
                              foto.nombre || ''
                            )
                          }"
                        >
                          ${
                            escapeHtmlPT(
                              foto.nombre ||
                              `Foto ${i+1}`
                            )
                          }
                        </div>

                      </div>

                    `
                  ).join('')

                }

              </div>

            `

            : `

              <div
                style="
                  margin-top:12px;
                  padding:12px;
                  border-radius:8px;
                  background:#FFF4F4;
                  color:#A33A3A;
                  font-size:13px;
                "
              >
                Debes adjuntar al menos una
                fotografía de las Hojas de Producto
                Terminado para poder guardar el registro.
              </div>

            `

        }

      </div>

    </div>

  `;

}


/*
   Sube las fotografías a Supabase Storage (privado).

*/
async function subirEvidenciasPT(recordId){

  const fotos =
    Array.isArray(draft?.evidenciasPT)
      ? draft.evidenciasPT
      : [];


  const subidas = [];


  for(
    let i = 0;
    i < fotos.length;
    i++
  ){

    const foto =
      fotos[i];


    /*
       Si por alguna razón la foto ya tiene URL
       y no tiene Blob, conservamos la referencia.
    */
    if(
      foto.url &&
      !foto.blob
    ){

      subidas.push({

        id:
          foto.id,

        nombre:
          foto.nombre,

        tipo:
          foto.tipo ||
          'image/jpeg',

        url:
          foto.url,

        publicId:
          foto.publicId ||
          '',

        fecha:
          foto.fecha ||
          new Date().toISOString()

      });


      continue;

    }


    if(!foto.blob){

      throw new Error(
        `La fotografía ${i+1} no está disponible para subir.`
      );

    }


    /*
       Supabase Storage (bucket privado, enlace firmado). Si no está disponible
       se detiene el guardado con un mensaje claro: no queda ninguna foto a medias.
    */
    if(
      !window.glacialFotos ||
      !window.glacialFotos.disponible()
    ){

      throw new Error(
        'No se pudo subir la fotografía '+(i+1)+': el almacenamiento de fotos (Supabase) no está disponible. Revisa tu conexión e inténtalo de nuevo.'
      );

    }


    let sb;

    try{

      sb =
        await window.glacialFotos.subir(
          foto.blob,
          {
            carpeta:
              `hojas_producto_terminado/${recordId}`,
            id:
              foto.id,
            tipo:
              'image/jpeg'
          }
        );

    }catch(errorSupabase){

      throw new Error(
        `No se pudo subir la fotografía ${i+1}: `+
        (errorSupabase?.message || errorSupabase)
      );

    }


    subidas.push({

      id:
        foto.id,

      nombre:
        foto.nombre ||
        `Foto ${i+1}`,

      tipo:
        'image/jpeg',

      url:
        sb.url,

      publicId:
        sb.path,

      proveedor:
        'supabase',

      fecha:
        new Date().toISOString()

    });

  }


  return subidas;

}


/* =========================================================
   REGISTRO VACÍO
   ========================================================= */

function generarIdParadaProduccion(){
  return 'pr_'+Date.now()+'_'+Math.random().toString(36).slice(2,8);
}

/* Horas por defecto del cuadro 1 según el turno: las del bloque configurado (Día+Intermedio o Noche, Mantenimiento › Horarios).
   Antes eran siempre 07:00–19:00, también en NOCHE: un reporte de noche sin editar se finalizaba con 12 h equivocadas. */
function horasDefectoCuadro(turno){
  try{
    let cfg=null;
    try{ cfg = typeof window.glacialConfigIndicadores === 'function' ? (window.glacialConfigIndicadores() || {}).bloques : null; }catch(_){ cfg = null; }
    const b = GlacialIndicadores.normalizarBloques(cfg)[GlacialIndicadores.claveBloque(turno || 'DÍA')];
    if(b && /^\d{2}:\d{2}$/.test(b.inicio) && /^\d{2}:\d{2}$/.test(b.fin)) return { inicio: b.inicio, fin: b.fin };
  }catch(_){ /* sin configuración: valores de siempre */ }
  return String(turno || '').toUpperCase().includes('NOCHE') ? { inicio: '19:00', fin: '07:00' } : { inicio: '07:00', fin: '19:00' };
}

function blankCuadro(lineKey, numero, turno){

  const marcas =
    MARCAS_POR_LINEA[lineKey] || [];

  const presentaciones =
    PRESENTACIONES_POR_LINEA[lineKey] || [];

  const activo =
    numero === 1;

  const marca =
    activo && marcas.length
      ? marcas[0]
      : '';

  const presentacion =
    activo && presentaciones.length
      ? presentaciones[0]
      : '';

  const horasDef =
    activo
      ? horasDefectoCuadro(turno)
      : null;

  const horaInicio =
    activo
      ? horasDef.inicio
      : '';

  const horaFin =
    activo
      ? horasDef.fin
      : '';


  return {

    numero,

    marca,

    /* La 1.ª marca del catálogo puesta solo para no dejar el cuadro 1 vacío: el autollenado la cambia por el producto
       de la programación del turno (35-autollenado-registro.js). Se quita en cuanto alguien elige marca o presentación. */
    marcaPorDefecto: activo && !!marca,

    presentacion,

    gramajePreforma: 0,

    ratioNominal:
      activo
        ? obtenerRatioNominal(
            lineKey,
            presentacion,
            marca
          )
        : 0,

    lote: '',

    fechaVencimiento: '',

    horaInicio,

    horaFin,

    horasTurno:
      horaInicio && horaFin
        ? calcularHorasTurno(
            horaInicio,
            horaFin
          )
        : 0,

    produccion: {
      programada:0,
      efectiva:0,
      sopladas:0,
      calidad:0,
      paletas:0
    },

    paradasProgramadas: [
      {
        id:generarIdParadaProduccion(),
        descripcion:'',
        tiempoMin:0
      }
    ],

    /*
       "causa" solo se usa/muestra para las NO programadas
       (ver CAUSAS_PARADA_NO_PROGRAMADA en 01-config.js) —
       es lo que permite que "Impacto Económico" sepa cuáles
       paradas fueron por falla de máquina.
    */
    paradasNoProgramadas: [
      {
        id:generarIdParadaProduccion(),
        descripcion:'',
        tiempoMin:0,
        causa:'',
        ...paradaCatCampos('paradasNoProgramadas')
      }
    ],

    insumos: {
      cajasPreformas:0,
      planchasCarton:0,
      polietilenoKg:0,
      stretchFilmKg:0,
      cartonReciclado:0,
      cartonRealUtilizado:0
    },

    mermas:
      obtenerItemsMerma(lineKey).map(
        m => ({
          item:m,
          peso:0,
          unidades:0
        })
      ),

    observaciones: ''

  };

}


/* Filas de parada importadas en su momento desde los botones DETENER LÍNEA / PAUSA PROGRAMADA del semáforo (auto + origen PAUSA|DETENER).
   Esos botones son ESTADO de la línea, no paradas oficiales: se ignoran en todos los cálculos (también en registros ya guardados). */
function esParadaDeEstadoSemaforo(p){return !!(p && p.auto && (p.origen==='PAUSA' || p.origen==='DETENER'));}

function normalizarCuadros(record){

  if(!record) return [];


  if(
    !Array.isArray(record.cuadros) ||
    record.cuadros.length !== 4
  ){

    const cuadros =
      [1,2,3,4].map(
        n =>
          blankCuadro(
            record.linea,
            n,
            record.turno
          )
      );


    const legacy =
      cuadros[0];


    legacy.marca =
      record.marca ||
      legacy.marca;

    if(record.marca) legacy.marcaPorDefecto = false;


    legacy.presentacion =
      record.presentacion ||
      legacy.presentacion;


    legacy.gramajePreforma =
      record.gramajePreforma ??
      0;


    legacy.ratioNominal =
      record.ratioNominal ??
      obtenerRatioNominal(
        record.linea,
        legacy.presentacion,
        legacy.marca
      );


    legacy.lote =
      record.lote ||
      '';


    legacy.fechaVencimiento =
      record.fechaVencimiento ||
      '';


    legacy.horaInicio =
      record.horaInicio ||
      '07:00';


    legacy.horaFin =
      record.horaFin ||
      '19:00';


    legacy.horasTurno =
      num(record.horasTurno) ||
      calcularHorasTurno(
        legacy.horaInicio,
        legacy.horaFin
      );


    legacy.produccion =
      JSON.parse(
        JSON.stringify(
          record.produccion ||
          legacy.produccion
        )
      );


    legacy.paradasProgramadas =
      JSON.parse(
        JSON.stringify(
          record.paradasProgramadas ||
          legacy.paradasProgramadas
        )
      );


    legacy.paradasNoProgramadas =
      JSON.parse(
        JSON.stringify(
          record.paradasNoProgramadas ||
          legacy.paradasNoProgramadas
        )
      );


    legacy.insumos =
      JSON.parse(
        JSON.stringify(
          record.insumos ||
          legacy.insumos
        )
      );


    legacy.mermas =
      JSON.parse(
        JSON.stringify(
          record.mermas ||
          legacy.mermas
        )
      );


    legacy.observaciones =
      record.observaciones ||
      '';


    record.cuadros =
      cuadros;

  }


  record.cuadros =
    record.cuadros
      .slice(0,4)
      .map((c,i) => {

        const base =
          blankCuadro(
            record.linea,
            i+1,
            record.turno
          );


        return {

          ...base,

          ...(c || {}),

          numero:
            i+1,

          produccion:{
            ...base.produccion,
            ...(c?.produccion || {})
          },

          insumos:{
            ...base.insumos,
            ...(c?.insumos || {})
          },

          paradasProgramadas:
            Array.isArray(
              c?.paradasProgramadas
            ) &&
            c.paradasProgramadas.filter(p=>!esParadaDeEstadoSemaforo(p)).length
              ? c.paradasProgramadas.filter(p=>!esParadaDeEstadoSemaforo(p)).map((p,pi)=>({...p,id:p?.id||`pr_${record.id||'legacy'}_${i}_P_${pi}`}))
              : base.paradasProgramadas,

          paradasNoProgramadas:
            Array.isArray(
              c?.paradasNoProgramadas
            ) &&
            c.paradasNoProgramadas.filter(p=>!esParadaDeEstadoSemaforo(p)).length
              ? c.paradasNoProgramadas.filter(p=>!esParadaDeEstadoSemaforo(p)).map((p,pi)=>({...p,id:p?.id||`pr_${record.id||'legacy'}_${i}_NP_${pi}`}))
              : base.paradasNoProgramadas,

          mermas:
            Array.isArray(
              c?.mermas
            ) &&
            c.mermas.length
              ? c.mermas
              : base.mermas

        };

      });


  return record.cuadros;

}


function syncLegacyFromCuadro1(){

  if(!draft) return;


  const c =
    normalizarCuadros(
      draft
    )[0];


  draft.marca =
    c.marca;

  draft.presentacion =
    c.presentacion;

  draft.gramajePreforma =
    c.gramajePreforma;

  draft.ratioNominal =
    c.ratioNominal;

  draft.lote =
    c.lote;

  draft.fechaVencimiento =
    c.fechaVencimiento;

  draft.horaInicio =
    c.horaInicio;

  draft.horaFin =
    c.horaFin;

  draft.horasTurno =
    c.horasTurno;

  draft.produccion =
    c.produccion;

  draft.paradasProgramadas =
    c.paradasProgramadas;

  draft.paradasNoProgramadas =
    c.paradasNoProgramadas;

  draft.insumos =
    c.insumos;

  draft.mermas =
    c.mermas;

  /* Las «Observaciones generales» son del reporte, no del cuadro 1: antes se copiaban
     aquí desde el cuadro 1 (siempre vacío) y se borraba lo escrito al guardar. Solo se toma
     la del cuadro si el reporte no tiene ninguna (reportes antiguos). */
  if(
    !String(draft.observaciones||'').trim() &&
    String(c.observaciones||'').trim()
  ){
    draft.observaciones =
      c.observaciones;
  }

}


function generarLoteCuadro(cuadro){

  if(
    !draft ||
    !cuadro
  ){

    return '';

  }


  const codigoMarca =
    obtenerCodigoMarca(
      draft.linea,
      cuadro.marca,
      cuadro.presentacion
    );


  const esAlfanumerico =
    codigoMarca !== '' &&
    !/^\d+$/.test(
      String(codigoMarca)
    );


  if(esAlfanumerico){

    return String(
      codigoMarca
    );

  }


  const diaJuliano =
    obtenerDiaDelAño(
      draft.fecha
    );


  const semana =
    obtenerSemana(
      draft.fecha
    );


  const codigoTurno =
    obtenerCodigoTurno(
      draft.turno
    );


  if(
    diaJuliano === '' ||
    semana === '' ||
    codigoTurno === ''
  ){

    return '';

  }


  return (
    String(diaJuliano) +
    '-' +
    String(codigoTurno) +
    String(codigoMarca) +
    String(semana)
  );

}


function actualizarLotesCuadros(){

  if(!draft) return;


  normalizarCuadros(
    draft
  ).forEach(
    c => {
      c.lote =
        generarLoteCuadro(c);
    }
  );


  syncLegacyFromCuadro1();

}


function calcularPaletasCuadro(cuadro){

  if(
    !draft ||
    !cuadro
  ){

    return 0;

  }


  /* Llenado desde Paletas (35-autollenado-registro.js): las paletas registradas allí. */
  if(
    cuadro.autoPaletas &&
    Number.isFinite(cuadro.autoPaletas.paletas)
  ){

    return cuadro.autoPaletas.paletas;

  }


  const upp =
    obtenerUnidadesPorPalet(
      draft.linea,
      cuadro.marca,
      cuadro.presentacion
    );


  if(!upp) return 0;


  return Math.round(
    (
      num(
        cuadro.produccion?.efectiva
      ) / upp
    ) * 100
  ) / 100;

}


function calcularCajasPreformasCuadro(cuadro){

  if(
    !draft ||
    !cuadro
  ){

    return 0;

  }


  const catalogo =
    consumoInsumoCatalogo(
      'CAJA_PREFORMA',
      draft.linea,
      cuadro.marca,
      cuadro.presentacion,
      cuadro.produccion
    );


  if(catalogo !== null){

    return catalogo;

  }


  const efectiva =
    num(
      cuadro.produccion?.efectiva
    );


  if(
    draft.linea === 'PET1' ||
    draft.linea === 'PET2'
  ){

    const divisor =
      obtenerDivisorCajasPreformas(
        cuadro.presentacion
      );


    return divisor
      ? Math.round(
          (
            efectiva /
            divisor
          ) * 100
        ) / 100
      : 0;

  }


  if(
    draft.linea === 'B7L'
  ){

    return Math.round(
      (
        efectiva /
        2900
      ) * 100
    ) / 100;

  }


  return 0;

}


function calcularPlanchasCartonCuadro(cuadro){

  if(
    !draft ||
    !cuadro
  ){

    return 0;

  }


  const catalogo =
    consumoInsumoCatalogo(
      'CARTON',
      draft.linea,
      cuadro.marca,
      cuadro.presentacion,
      cuadro.produccion
    );


  if(catalogo !== null){

    return catalogo;

  }


  const paletas =
    num(
      cuadro.produccion?.paletas
    );


  if(
    draft.linea === 'PET1' ||
    draft.linea === 'PET2'
  ){

    const factor =
      obtenerFactorCartonPET(
        cuadro.presentacion
      );


    return factor
      ? Math.round(
          paletas *
          factor *
          100
        ) / 100
      : 0;

  }


  if(
    draft.linea === 'B7L'
  ){

    return Math.round(
      paletas *
      CARTON_FIJO_B7L *
      100
    ) / 100;

  }


  if(
    draft.linea === 'C20L'
  ){

    const factor =
      normalizarTexto(
        cuadro.marca
      ) === 'san fernando'
        ? CARTON_C20L_SAN_FERNANDO
        : CARTON_C20L_DEFAULT;


    return Math.round(
      paletas *
      factor *
      100
    ) / 100;

  }


  if(
    draft.linea === 'B20L'
  ){

    return Math.round(
      paletas *
      CARTON_FIJO_B20L *
      100
    ) / 100;

  }


  return 0;

}


function calcularPolietilenoCuadro(cuadro){

  if(
    !draft ||
    !cuadro
  ){

    return 0;

  }


  const catalogo =
    consumoInsumoCatalogo(
      'POLIETILENO',
      draft.linea,
      cuadro.marca,
      cuadro.presentacion,
      cuadro.produccion
    );


  if(catalogo !== null){

    return catalogo;

  }


  const paletas =
    num(
      cuadro.produccion?.paletas
    );


  if(
    draft.linea === 'PET1' ||
    draft.linea === 'PET2'
  ){

    const factor =
      obtenerFactorPolietileno(
        cuadro.presentacion
      );


    return factor
      ? Math.round(
          paletas *
          factor *
          100
        ) / 100
      : 0;

  }


  if(
    draft.linea === 'B7L'
  ){

    return usaPolietilenoB7L(cuadro.marca, cuadro.presentacion)   // Fontlife 7 L también (04/12/2026)

      ? Math.round(
          paletas *
          POLIETILENO_B7L_FACTOR *
          100
        ) / 100

      : 0;

  }


  if(
    draft.linea === 'C20L'
  ){

    return Math.round(
      paletas *
      POLIETILENO_C20L_FACTOR *
      100
    ) / 100;

  }


  return 0;

}


function calcularStretchFilmCuadro(cuadro){

  if(
    !draft ||
    !cuadro
  ){

    return 0;

  }


  const catalogo =
    consumoInsumoCatalogo(
      'STRETCH',
      draft.linea,
      cuadro.marca,
      cuadro.presentacion,
      cuadro.produccion
    );


  if(catalogo !== null){

    return catalogo;

  }


  const paletas =
    num(
      cuadro.produccion?.paletas
    );


  if(
    draft.linea === 'PET1' ||
    draft.linea === 'PET2'
  ){

    const factor =
      obtenerFactorStretchFilm(
        cuadro.presentacion
      );


    return factor
      ? Math.round(
          paletas *
          factor *
          100
        ) / 100
      : 0;

  }


  if(
    draft.linea === 'B7L'
  ){

    return Math.round(
      paletas *
      STRETCHFILM_B7L_FACTOR *
      100
    ) / 100;

  }


  if(
    draft.linea === 'C20L'
  ){

    return Math.round(
      paletas *
      STRETCHFILM_C20L_FACTOR *
      100
    ) / 100;

  }


  if(
    draft.linea === 'B20L'
  ){

    return Math.round(
      paletas *
      STRETCHFILM_B20L_FACTOR *
      100
    ) / 100;

  }


  return 0;

}


function actualizarCuadro(i){

  if(!draft) return null;


  const c =
    normalizarCuadros(
      draft
    )[i];


  if(!c) return null;


  c.ratioNominal =
    obtenerRatioNominal(
      draft.linea,
      c.presentacion,
      c.marca
    );


  c.horasTurno =
    c.horaInicio &&
    c.horaFin
      ? calcularHorasTurno(
          c.horaInicio,
          c.horaFin
        )
      : 0;


  c.produccion.paletas =
    calcularPaletasCuadro(c);


  c.insumos.cajasPreformas =
    calcularCajasPreformasCuadro(c);


  c.insumos.planchasCarton =
    calcularPlanchasCartonCuadro(c);


  c.insumos.polietilenoKg =
    calcularPolietilenoCuadro(c);


  c.insumos.stretchFilmKg =
    calcularStretchFilmCuadro(c);


  c.lote =
    generarLoteCuadro(c);


  actualizarMermasAutomaticasCuadro(i);


  return c;

}


function actualizarTodosCuadros(){

  if(!draft) return;


  normalizarCuadros(
    draft
  ).forEach(
    (_,i) =>
      actualizarCuadro(i)
  );


  syncLegacyFromCuadro1();

}


function blankRecord(lineKey,{reiniciarTocado=true}={}){
  if(reiniciarTocado) _reporteNuevoTocado=false;

  // FECHA-OPERATIVA: el reporte nuevo nace con la fecha OPERATIVA y el turno en curso (hora de Lima). Antes usaba la fecha de calendario
  // y turno DÍA fijo: a la 01:31 el formulario nacía con 16/10 DÍA cuando el turno en curso era la NOCHE del 15/10 (día juliano y semana +1).
  // El turno DÍA / INTERMEDIO queda igual que siempre: nace como DÍA con la fecha de hoy.
  // CORTE 19:00 (17b-ventana-supervisor.js): si la Noche de ESTA línea ya empezó según su horario de producción (p. ej. 19:00), el reporte
  // nace como NOCHE; el supervisor que entra 15 min antes nace en SU turno (no en el del supervisor que sale). Sin 17b: la regla de siempre.
  const GF = window.GlacialFecha;
  const ahoraMsReg = GF ? GF.ahoraMs() : Date.now();
  let ctxNuevo = null;
  try{ ctxNuevo = window.glacialVentanaSupervisor ? window.glacialVentanaSupervisor.contextoNuevoRegistro(lineKey) : null; }catch(e){ ctxNuevo = null; }
  const turnoInicial = ctxNuevo ? ctxNuevo.turno : (GF && GF.turnoActual(ahoraMsReg) === 'NOCHE' ? 'NOCHE' : 'DÍA');

  const today =
    ctxNuevo
      ? ctxNuevo.fecha
      : GF
      ? GF.fechaOperativa(ahoraMsReg, turnoInicial)
      : (function(){
          const a = new Date();
          return a.getFullYear() + '-' + String(a.getMonth()+1).padStart(2,'0') + '-' + String(a.getDate()).padStart(2,'0');
        })();


  const diaDelAño =
    obtenerDiaDelAño(
      today
    );


  const semana =
    obtenerSemana(
      today
    );


  const record = {

    id:null,

    linea:lineKey,

    fecha:today,

    diaJuliano:
      diaDelAño,

    semana,

    turno:turnoInicial,
    grupoTurno:grupoTurnoReporte(turnoInicial),
    iniciadoPorTurno:turnoInicial,

    cuadros:
      [1,2,3,4].map(
        n =>
          blankCuadro(
            lineKey,
            n,
            turnoInicial
          )
      ),

    personal:
      posicionesPersonalLinea(lineKey).map(
        p => ({
          posicion:p,
          nombre:'',
          cargo:''
        })
      ),

    /*
       NUEVO:
       Evidencias fotográficas obligatorias
       de las Hojas de Producto Terminado.
    */
    evidenciasPT:[],

    observaciones:'',

    registradoPor:
      state.user
        ? state.user.nombre
        : '',

    timestamp:null,

    /* Flujo de trabajo del reporte */
    estadoRegistro:'EN_REGISTRO',
    creadoEn:Date.now(),
    actualizadoEn:Date.now(),
    actualizadoPor:state.user ? state.user.nombre : '',
    finalizadoEn:null,
    finalizadoPor:'',
    reabiertoEn:null,
    reabiertoPor:'',
    auditoria:[]

  };


  draft =
    record;


  actualizarTodosCuadros();


  return draft;

}


/* =========================================================
   RENDER PRINCIPAL
   ========================================================= */
if (typeof globalThis.puedeProgramarPaletas !== 'function') {
  globalThis.puedeProgramarPaletas = function () {
    return !!state.user && (
      tienePermiso('programarPaletas') ||
      ['Administrador', 'Gerente General', 'Jefe de Producción', 'Jefe de Operaciones']
        .includes(state.user.rol)
    );
  };
}

if (typeof globalThis.puedeAccederPaletas !== 'function') {
  globalThis.puedeAccederPaletas = function () {
    return tienePermiso('paletas') || puedeProgramarPaletas();
  };
}

if (typeof globalThis.permisoPestanaLinea !== 'function') {
  globalThis.permisoPestanaLinea = function (permiso) {
    return permiso === 'paletas'
      ? puedeAccederPaletas()
      : tienePermiso(permiso);
  };
}
function renderMain(){

  // GRAFICOS: al cambiar de pestaña o refrescar se destruyen las instancias de ApexCharts / ECharts / canvas-gauges (no se acumulan)
  if(typeof graficosDestruirTodo === 'function') graficosDestruirTodo();

  const main =
    document.getElementById('main');

  // Una sesión sin acceso a líneas jamás debe caer en la primera línea
  // por el valor inicial currentTab='nuevo'.
  ajustarVistaSegunPermisos();
  if(!state.currentTab){
    main.innerHTML='<div class="empty-state"><h4>Sin secciones habilitadas</h4><p>Solicita permisos al administrador.</p></div>';
    return;
  }


  /* =====================================================
     PANTALLA DE BIENVENIDA
     ===================================================== */

  if(state.showWelcome){

    const nombreUsuario =
      state.user?.nombre ||
      state.user?.username ||
      'USUARIO';


    main.innerHTML = `

      <section class="welcome-panel">

        <div class="welcome-content">

          <div class="welcome-tag">
            SISTEMA INTERNO · GLACIAL
          </div>


          <h1>
            JEFATURA DE PRODUCCIÓN
          </h1>


          <p class="welcome-message">

            ¡Bienvenido,

            <strong>
              ${nombreUsuario}
            </strong>!

          </p>


          <p class="welcome-description">

            Has ingresado correctamente al sistema de
            control operativo y seguimiento de producción.

          </p>


          <button
            type="button"
            class="btn btn-glacial"
            onclick="abrirCentroPerfil()"
            style="margin-top:24px;"
          >
            Ingresar al sistema →
          </button>

        </div>


        <div class="welcome-logo">

          <img
            src="assets/img/logo_glacial.jpeg"
            alt="GLACIAL"
          >

        </div>

      </section>

    `;


    return;

  }


  /* =====================================================
     CENTRO DE INICIO SEGÚN PERFIL
     ===================================================== */
  if(state.currentTab === 'centro-perfil'){
    if(typeof renderCentroPerfil !== 'function'){
      main.innerHTML='<div class="empty-state"><h4>No se pudo cargar el centro de inicio</h4><p>Comprueba que js/32-dashboard-perfiles.js esté cargado.</p></div>';
      return;
    }
    renderCentroPerfil(main);
    return;
  }


  /* =====================================================
     PLANIFICACIÓN (js/produccion/52-planificacion-pantalla.js)
     ===================================================== */
  if(state.currentTab === 'planificacion'){
    if(typeof renderPlanificacion !== 'function'){
      main.innerHTML='<div class="empty-state"><h4>No se pudo cargar Planificación</h4><p>Comprueba que js/produccion/52-planificacion-pantalla.js esté cargado.</p></div>';
      return;
    }
    renderPlanificacion(main);
    return;
  }


  /* =====================================================
     ROTACIÓN DE SUPERVISORES
     ===================================================== */
  if(state.currentTab === 'rotacion-supervisores'){
    if(
      !tienePermiso('gestionar_rotacion_supervisores') ||
      typeof renderRotacionSupervisores!=='function'
    ){
      main.innerHTML='<div class="empty-state"><h4>Acceso no autorizado</h4></div>';
      return;
    }
    renderRotacionSupervisores();
    return;
  }


  /* =====================================================
     AVANCE Y CIERRE DE TURNO
     ===================================================== */
  if(state.currentTab === 'avance-produccion'){
    if(typeof renderAvanceProduccion !== 'function'){
      main.innerHTML='<div class="empty-state"><h4>No se pudo cargar Avance y Cierre</h4><p>Comprueba que js/29-avance-produccion.js esté cargado.</p></div>';
      return;
    }
    renderAvanceProduccion(main);
    return;
  }


  /* =====================================================
     RESUMEN GENERAL
     ===================================================== */

  if(
    state.currentTab === 'resumen'
  ){

    renderResumen(main);

    return;

  }


  /* =====================================================
     IMPACTO ECONÓMICO (SOLO PARADAS DE MÁQUINA)
     ===================================================== */

  if(
    state.currentTab === 'perdidas'
  ){

    renderPerdidasSoles(main);

    return;

  }


  /* =====================================================
     PRODUCCIÓN ACTUAL (TODAS LAS LÍNEAS — VENTAS)
     =====================================================

     Igual que resumen/perdidas: es una vista global, no
     depende de state.currentLine. Vive en 16-paletas.js
     porque reutiliza toda la lógica de programación/
     comparación de ese módulo.
     ===================================================== */

  if(
    state.currentTab === 'produccion-actual'
  ){

    renderProduccionActualTab();

    return;

  }


  /* =====================================================
     MÓDULO DE MANTENIMIENTO
     =====================================================

     Igual que resumen/perdidas/produccion-actual: es una
     vista global que no depende de state.currentLine. Vive
     en 18-mantenimiento.js. Por ahora abre directo el Tareo
     de Mantenimiento (única sección del módulo hasta hoy);
     cuando se agreguen más secciones de Mantenimiento, este
     mismo bloque seguirá sirviendo como su punto de entrada.
     ===================================================== */

  if(
    state.currentTab === 'mantenimiento'
  ){

    renderMantenimientoModulo();

    return;

  }


  /* =====================================================
     MÓDULO DE RRHH
     =====================================================

     Igual que el de Mantenimiento: vista global, vive en
     19-rrhh.js y delega en openTareo() (13-tareo.js), que ya
     arma Tareo, Tareo General, Historial y Resumen mensual de
     ambas áreas según el permiso 'moduloRRHH'.
     ===================================================== */

  if(
    state.currentTab === 'rrhh'
  ){

    renderRRHHModulo();

    return;

  }

  if(state.currentTab === 'tareo'){
    openTareo();
    return;
  }


  /* =====================================================
     BUSCAR LÍNEA ACTUAL
     ===================================================== */

  const line =
    LINES.find(
      l =>
        l.key ===
        state.currentLine
    );


  if(!line){

    return;

  }


  /* =====================================================
     CONTENIDO PRINCIPAL
     ===================================================== */

  main.innerHTML = `

    <div class="main-head">

      <div>

        <h2>
          ${line.name}
        </h2>

        <div class="sub">
          Reporte diario de producción,
          paradas, insumos, mermas y personal
        </div>

      </div>

    </div>


    <div class="tabs">

      <button
        data-requires-permission="nuevo"
        class="
          tab
          ${
            state.currentTab === 'nuevo'
              ? 'active'
              : ''
          }
        "
        onclick="setTab('nuevo')"
      >
        Nuevo registro
      </button>


      <button
        data-requires-permission="historial"
        class="
          tab
          ${
            state.currentTab === 'historial'
              ? 'active'
              : ''
          }
        "
        onclick="setTab('historial')"
      >
        Historial
      </button>


      <button
        data-requires-permission="graficos"
        class="
          tab
          ${
            state.currentTab === 'graficos'
              ? 'active'
              : ''
          }
        "
        onclick="setTab('graficos')"
      >
        Gráficos
      </button>


      <button
        data-requires-permission="paletas"
        class="
          tab
          ${
            state.currentTab === 'paletas'
              ? 'active'
              : ''
          }
        "
        onclick="setTab('paletas')"
      >
        Paletas
      </button>

    </div>


    <div id="tab-content"></div>

  `;

  main.querySelectorAll('[data-requires-permission]').forEach(boton=>{
    if(!permisoPestanaLinea(boton.dataset.requiresPermission))boton.remove();
  });


  /* =====================================================
     RENDERIZAR PESTAÑA
     ===================================================== */

  if(
    state.currentTab === 'nuevo'
  ){

    renderFormTab();

  }

  else if(
    state.currentTab === 'historial'
  ){

    renderHistorialTab();

  }

  else if(
    state.currentTab === 'graficos'
  ){
    renderGraficosTab();
  }

  else if(
    state.currentTab === 'paletas'
  ){
    const contenidoPaletas = document.getElementById('tab-content');
    if(typeof renderPaletasTab !== 'function'){
      console.error('No se cargó js/16-paletas.js. Comprueba la ruta y el nombre del archivo.');
      if(contenidoPaletas){
        contenidoPaletas.textContent =
          'No se pudo abrir Paletas: falta cargar js/16-paletas.js. ' +
          'Comprueba que el archivo tenga extensión .js y esté dentro de la carpeta js.';
      }
    } else {
      try {
        renderPaletasTab();
      } catch(error){
        console.error('Error al mostrar Paletas:',error);
        if(contenidoPaletas){
          contenidoPaletas.textContent =
            'No se pudo abrir Paletas: ' + (error?.message || 'error desconocido') +
            '. Comunica este mensaje al administrador.';
        }
      }
    }

  }

  else{
    // Nunca usar Gráficos como fallback: una pestaña inválida debe
    // volver a la primera vista autorizada sin alterar una selección válida.
    const primera=PESTANAS_LINEA.find(p=>tienePermiso(p));
    if(primera && primera!==state.currentTab){
      state.currentTab=primera;
      renderMain();
    }
  }

}


function setTab(t){

  if(!visibleLines().some(l=>l.key===state.currentLine))return;

  const permiso = {
    nuevo:'nuevo',
    historial:'historial',
    graficos:'graficos',
    paletas:'paletas',
    resumen:'resumen'
  }[t];


  if(
    permiso &&
    !permisoPestanaLinea(permiso)
  ){

    alert(
      'No tienes permiso para acceder a esta sección.'
    );

    return;

  }


  state.currentTab =
    t;


  state.viewingRecordId =
    null;


  renderMain();

}


/* =========================================================
   TAB NUEVO REGISTRO
   ========================================================= */



/* =========================================================
   DÍA + INTERMEDIO · REPORTE COMPARTIDO
   ========================================================= */
/* =========================================================
   UNA MARCA A LA VEZ (auditoría 2026-11-05, punto 4 · parte 1)
   Los 4 cuadros siguen en el reporte y en la pantalla (todo el código que los busca por
   data-cuadro-index sigue igual), pero solo se ve el de la pestaña elegida. Las pestañas
   muestran las producciones en uso; «+ Agregar marca» abre la siguiente (con el siguiente
   producto de la programación que aún no está en el reporte). Lo que se ve es solo de la
   pantalla: no se guarda en el reporte.
   ========================================================= */
let _vistaCuadros = {clave:null, activo:0, abiertos:1};

function cuadroEnUso(q, i){
  if(!q) return false;
  if(i === 0) return true;
  const paradas = [...(q.paradasProgramadas || []), ...(q.paradasNoProgramadas || [])];
  return !!(
    String(q.marca || '').trim() ||
    q.estadoCuadro === 'FINALIZADO' ||
    num(q.produccion?.efectiva) > 0 ||
    num(q.produccion?.programada) > 0 ||
    paradas.some(p => num(p?.tiempoMin) > 0 || String(p?.descripcion || '').trim())
  );
}

function claveVistaCuadros(){
  return draft ? (draft.id || ['nuevo', draft.linea, draft.fecha, draft.turno].join('|')) : '';
}

/* Cuántas producciones se muestran (1 a 4): hasta la última en uso, o más si se agregaron. */
function cuadrosVisiblesRegistro(){
  const cuadros = Array.isArray(draft?.cuadros) ? draft.cuadros : [];
  const clave = claveVistaCuadros();
  if(_vistaCuadros.clave !== clave) _vistaCuadros = {clave, activo:0, abiertos:1};
  let ultimo = 0;
  cuadros.forEach((q, i) => { if(cuadroEnUso(q, i)) ultimo = i; });
  const visibles = Math.min(cuadros.length || 1, Math.max(1, ultimo + 1, _vistaCuadros.abiertos));
  _vistaCuadros.abiertos = visibles;
  if(_vistaCuadros.activo >= visibles) _vistaCuadros.activo = visibles - 1;
  return visibles;
}

function cuadroActivoRegistro(){
  cuadrosVisiblesRegistro();
  return _vistaCuadros.activo;
}

/* Cambia de pestaña sin volver a dibujar el formulario (no se pierde lo que se está escribiendo). */
function seleccionarCuadroRegistro(i){
  const visibles = cuadrosVisiblesRegistro();
  if(!(i >= 0 && i < visibles)) return;
  _vistaCuadros.activo = i;
  document.querySelectorAll('#tab-content .production-card[data-cuadro-index]').forEach(card => {
    card.style.display = Number(card.dataset.cuadroIndex) === i ? '' : 'none';
  });
  document.querySelectorAll('#tab-content [data-tab-cuadro]').forEach(b => {
    const act = Number(b.dataset.tabCuadro) === i;
    b.classList.toggle('is-active', act);
    b.setAttribute('aria-selected', act ? 'true' : 'false');
  });
}

/* Productos de la programación del turno (bloque Día/Intermedio o Noche), en orden: el que está en curso primero,
   después los pendientes y al final los completados; sin cancelados ni repetidos. */
function productosProgramadosRegistro(){
  if(!draft || typeof loadProgramaciones !== 'function') return [];
  const bloque = String(draft.turno || '').toUpperCase().includes('NOCHE') ? ['NOCHE'] : ['DÍA', 'INTERMEDIO'];
  const clave = v => typeof normalizarClavePaletas === 'function' ? normalizarClavePaletas(v) : String(v || '').toLowerCase().trim();
  const rango = p => {
    const e = p?.estadoOperacion?.estado || '';
    return (e === 'EN_CURSO' || e === 'PAUSA') ? 0 : e === 'COMPLETADA' ? 2 : 1;
  };
  const vistos = new Set();
  return (loadProgramaciones() || [])
    .filter(p => p && p.linea === draft.linea && p.fecha === draft.fecha && bloque.includes(p.turno) &&
      p.marca && p.presentacion && num(p.cantidadProgramada) > 0 && p?.estadoOperacion?.estado !== 'CANCELADA')
    .sort((a, b) => rango(a) - rango(b) ||
      (num(a.posicion) || 1e9) - (num(b.posicion) || 1e9) ||
      num(a.creadoEn) - num(b.creadoEn) ||
      String(a.marca).localeCompare(String(b.marca), 'es'))
    .filter(p => {
      const k = clave(p.marca) + '|' + clave(p.presentacion);
      if(vistos.has(k)) return false;
      vistos.add(k);
      return true;
    })
    .map(p => ({marca:p.marca, presentacion:p.presentacion}));
}

/* El primer producto programado que todavía no está en ningún cuadro del reporte. */
function siguienteProductoProgramado(excepto){
  const clave = v => typeof normalizarClavePaletas === 'function' ? normalizarClavePaletas(v) : String(v || '').toLowerCase().trim();
  const usados = new Set((draft?.cuadros || [])
    .filter((q, i) => i !== excepto && q && q.marca && !q.marcaPorDefecto)
    .map(q => clave(q.marca) + '|' + clave(q.presentacion)));
  // 01/12/2026: un producto ya FINALIZADO en otro reporte del mismo turno, sin producción nueva, no se vuelve a proponer (35-autollenado-registro.js).
  const I = typeof window !== 'undefined' ? window.__autollenadoInternos : null;
  const cubierto = p => { try{ return !!(I && I.yaReportado && I.paletasDe && I.yaReportado(p).hay && !(Number(I.paletasDe(p).total) > 0)); }catch(_){ return false; } };
  return productosProgramadosRegistro().find(p => !usados.has(clave(p.marca) + '|' + clave(p.presentacion)) && !cubierto(p)) || null;
}

function ponerProductoEnCuadro(q, prod){
  q.marca = prod.marca;
  q.presentacion = prod.presentacion;
  q.marcaPorDefecto = false;
  q.ratioNominal = obtenerRatioNominal(draft.linea, q.presentacion, q.marca);
  q.lote = generarLoteCuadro(q);
}

/* Cuadro 1 de un reporte nuevo: si todavía tiene la marca puesta por defecto, toma el producto de la programación.
   Devuelve true si cambió algo. Lo llama el autollenado antes de llenar programada/efectiva/paletas. */
function cuadro1DesdeProgramacion(){
  const q = draft?.cuadros?.[0];
  if(!q || !q.marcaPorDefecto || q.estadoCuadro === 'FINALIZADO') return false;
  if(typeof reporteEstaBloqueado === 'function' && reporteEstaBloqueado()) return false;
  const prod = siguienteProductoProgramado(0);
  if(!prod) return false;
  ponerProductoEnCuadro(q, prod);
  actualizarCuadro(0);
  return true;
}

function agregarMarcaRegistro(){
  if(!draft || (typeof reporteEstaBloqueado === 'function' && reporteEstaBloqueado())) return;
  const visibles = cuadrosVisiblesRegistro();
  const cuadros = normalizarCuadros(draft);
  if(visibles >= cuadros.length){
    mostrarToastReporte('Un reporte admite 4 producciones. Si hubo una 5.ª marca, regístrala en otro reporte del mismo turno.');
    return;
  }
  const i = visibles;
  const q = cuadros[i];
  if(q && !String(q.marca || '').trim() && q.estadoCuadro !== 'FINALIZADO'){
    const prod = siguienteProductoProgramado(i);
    if(prod){
      ponerProductoEnCuadro(q, prod);
      if(!q.horaInicio){
        const anterior = cuadros[i - 1];
        if(anterior?.horaFin){ q.horaInicio = anterior.horaFin; }
      }
      actualizarCuadro(i);
      if(typeof programarGuardadoAutomaticoReporte === 'function') programarGuardadoAutomaticoReporte();
    }
  }
  _vistaCuadros.abiertos = i + 1;
  _vistaCuadros.activo = i;
  renderFormTab();
}

/* Quita la última pestaña agregada mientras siga vacía (no borra datos: si tiene algo, no se puede quitar). */
function quitarMarcaRegistro(i){
  const cuadros = normalizarCuadros(draft);
  const visibles = cuadrosVisiblesRegistro();
  if(i !== visibles - 1 || i === 0) return;
  const q = cuadros[i];
  /* 03/12/2026: lo que llenó el sistema solo (marca iniciada en Programación, horas, paradas de Avance/Cierre, Paletas) no impide quitarla:
     antes una marca iniciada por error en este turno no se podía quitar y además volvía sola. Lo escrito a mano sí la protege. */
  const A = window.glacialAutollenadoCompleto;
  const manual = q && (A && typeof A.tieneDatosManuales === 'function'
    ? A.tieneDatosManuales(q)
    : (num(q.produccion?.efectiva) > 0 || [...(q.paradasProgramadas || []), ...(q.paradasNoProgramadas || [])].some(p => num(p?.tiempoMin) > 0)));
  if(!q || q.estadoCuadro === 'FINALIZADO' || manual) {
    mostrarToastReporte('Esta producción tiene datos escritos a mano: bórralos primero para quitarla.');
    return;
  }
  const marcaQ = String(q.marca || '').trim();
  if(marcaQ && !confirm(`¿Quitar ${marcaQ} de este reporte?\n\nNo se volverá a agregar sola. Si fue iniciada por error en este turno, corrígela también en Programación.`)) return;
  if(marcaQ && q.autoMarca){
    draft.marcasQuitadas = Array.isArray(draft.marcasQuitadas) ? draft.marcasQuitadas : [];
    if(!draft.marcasQuitadas.some(x => String(x.marca).trim().toUpperCase() === marcaQ.toUpperCase() && String(x.presentacion || '') === String(q.presentacion || '')))
      draft.marcasQuitadas.push({marca: marcaQ, presentacion: q.presentacion || '', quitadaEn: Date.now(), quitadaPor: state.user?.nombre || ''});
  }
  cuadros[i] = blankCuadro(draft.linea, i + 1, draft.turno);
  _vistaCuadros.abiertos = i;
  _vistaCuadros.activo = i - 1;
  if(typeof programarGuardadoAutomaticoReporte === 'function') programarGuardadoAutomaticoReporte();
  renderFormTab();
}

function pestanasCuadrosHtml(cuadros, visibles, activo, bloqueado, faltanPorCuadro){
  const tabs = cuadros.slice(0, visibles).map((q, i) => {
    const marca = String(q.marca || '').trim();
    const pres = String(q.presentacion || '').trim();
    const presUI = pres && typeof nombrePresentacionUI === 'function' ? nombrePresentacionUI(draft.linea, marca, pres) : pres;
    const fin = q.estadoCuadro === 'FINALIZADO';
    return `<button type="button" role="tab" class="reg-tab-cuadro${i === activo ? ' is-active' : ''}${fin ? ' is-fin' : ''}"
        data-tab-cuadro="${i}" data-no-autosave aria-selected="${i === activo}" aria-controls="reg-cuadro-${i}"
        onclick="seleccionarCuadroRegistro(${i})">
        <span class="reg-tab-num">${i + 1}</span>
        <span class="reg-tab-txt"><strong>${escaparHtml(marca || 'Sin marca')}</strong>${presUI ? `<small>${escaparHtml(presUI)}</small>` : ''}</span>
        ${fin ? '<span class="reg-tab-ok" aria-label="Marca finalizada">✓</span>' : ''}
        ${!fin && faltanPorCuadro && faltanPorCuadro[i] ? `<span class="reg-tab-falta" title="Datos que faltan para finalizar">${faltanPorCuadro[i]}</span>` : ''}
      </button>`;
  }).join('');
  const agregar = !bloqueado && visibles < cuadros.length
    ? `<button type="button" class="reg-tab-cuadro reg-tab-agregar" data-no-autosave onclick="agregarMarcaRegistro()">+ Agregar marca</button>`
    : '';
  return `<div class="reg-tabs-cuadros" role="tablist" aria-label="Producciones del turno">${tabs}${agregar}</div>`;
}

function instalarEstilosPestanasCuadros(){
  if(document.getElementById('reg-tabs-cuadros-css')) return;
  const s = document.createElement('style');
  s.id = 'reg-tabs-cuadros-css';
  s.textContent = `
    .reg-tabs-cuadros{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 8px;margin:4px 0 6px;scrollbar-width:thin}
    .reg-tab-cuadro{flex:0 0 auto;display:flex;align-items:center;gap:8px;min-height:48px;padding:7px 12px;border:1px solid #cfd9e2;
      border-radius:12px;background:#fff;color:#0b2a4a;cursor:pointer;font:inherit;text-align:left;max-width:240px}
    .reg-tab-cuadro .reg-tab-num{flex:0 0 auto;width:24px;height:24px;border-radius:50%;background:#e8f1f7;color:#065F86;
      display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:13px}
    .reg-tab-cuadro .reg-tab-txt{display:flex;flex-direction:column;min-width:0}
    .reg-tab-cuadro strong{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .reg-tab-cuadro small{font-size:11px;color:#5b6b7c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .reg-tab-cuadro .reg-tab-ok{color:#16a34a;font-weight:900}
    .reg-tab-cuadro.is-active{background:#0b2a4a;border-color:#0b2a4a;color:#fff}
    #tab-content .reg-tab-cuadro strong{color:#0b2a4a}#tab-content .reg-tab-cuadro.is-active strong{color:#fff}
    .reg-tab-cuadro.is-active .reg-tab-num{background:#fff;color:#0b2a4a}
    .reg-tab-cuadro.is-active small{color:#cfe3f3}.reg-tab-cuadro.is-active .reg-tab-ok{color:#7ee2a2}
    .reg-tab-cuadro:focus-visible{outline:3px solid #14b8c4;outline-offset:2px}
    .reg-tab-agregar{border-style:dashed;border-color:#0877A6;color:#0877A6;background:transparent;font-weight:800}
    .reg-tab-falta{min-width:22px;height:22px;border-radius:11px;background:#dc2626;color:#fff;font-size:12px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;padding:0 6px}
    .reg-falta{border:1px solid #f3b8b8;background:#fff;color:#b42318;border-radius:999px;padding:6px 11px;margin:3px 2px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;min-height:34px;text-align:left}
    .reg-falta:hover{background:#fff5f5}
    .reg-resaltar{outline:3px solid #dc2626 !important;outline-offset:3px;border-radius:8px;transition:outline-color .3s}
    .kpi.is-vacio{border-top-color:#cbd5e1}.kpi.is-vacio .kpi-value{color:#94a3b8}
    .reg-barra{position:fixed;bottom:0;left:0;right:0;z-index:900;margin:0;padding:10px 14px calc(10px + env(safe-area-inset-bottom));background:#fff;border:1px solid #dbe3ea;
      border-radius:14px 14px 0 0;box-shadow:0 -6px 18px rgba(11,42,74,.10);display:flex;gap:10px;align-items:center;flex-wrap:wrap}
    .reg-barra-est{flex:1 1 160px;font-weight:800;font-size:14px;color:#166534;min-width:0}
    .reg-barra-est small{display:block;font-weight:500;color:#5b6b7c}
    .reg-barra-est.pendiente,.reg-barra-est.guardando{color:#b45309}.reg-barra-est.error{color:#b42318}
    .reg-barra .btn{min-height:46px}
    body.con-barra-registro #av-floating-trigger.av-floating-trigger{bottom:calc(92px + env(safe-area-inset-bottom)) !important}
    body.con-barra-registro #tab-content{padding-bottom:110px}
    @media(max-width:560px){.reg-barra .btn{flex:1 1 0}.reg-barra-est{flex-basis:100%}}
    .reg-plegable>.panel-head{cursor:pointer;gap:10px;flex-wrap:wrap;min-height:48px}
    .reg-plegable-res{font-size:13px;font-weight:600;color:#5b6b7c;margin-left:auto;margin-right:4px}
    .reg-plegable-chev{color:#5b6b7c;font-size:14px;transform:none !important}
    .reg-plegable.reg-cerrado>:not(.panel-head){display:none !important}
    .reg-plegable>.panel-head:focus-visible{outline:3px solid #14b8c4;outline-offset:2px}
    .reg-btn-x{min-width:44px;min-height:44px}
    @media(max-width:640px){
      .production-card .mermas-cuadro-scroll,.production-card .panel-body,.production-card [style*="overflow"]{overflow:visible !important}
      table.reg-tarjetas{min-width:0 !important;width:100% !important;border:0}
      table.reg-tarjetas thead{display:none}
      table.reg-tarjetas,table.reg-tarjetas tbody,table.reg-tarjetas tr,table.reg-tarjetas td{display:block;width:100%}
      table.reg-tarjetas tbody tr{border:1px solid #dbe3ea;border-radius:12px;padding:8px 10px;margin:8px 0;background:#fff}
      table.reg-tarjetas td{border:0 !important;padding:5px 0 !important;text-align:left !important}
      table.reg-tarjetas td[data-t]::before{content:attr(data-t);display:block;font-size:12px;font-weight:700;color:#5b6b7c;margin-bottom:3px}
      table.reg-tarjetas td[data-t=""]::before{display:none}
      table.reg-tarjetas td input,table.reg-tarjetas td select,table.reg-tarjetas td textarea{width:100% !important;min-height:44px;font-size:16px}
      table.reg-tarjetas tfoot{display:block}
    }
    .reg-quitar-marca{border:0;background:transparent;color:#b42318;font:inherit;font-size:13px;font-weight:700;cursor:pointer;
      padding:10px 0;min-height:44px}
  `;
  document.head.appendChild(s);
}

/* =========================================================
   DESPUÉS DE DIBUJAR EL FORMULARIO (punto 4 · parte 2)
   · Campos numéricos editables en 0 se ven VACÍOS (con «0» gris de referencia) y abren el teclado numérico. El dato guardado no cambia
     (un campo vacío vale 0 en todos los cálculos, como antes cuando se borraba).
   · Barra fija abajo: estado del guardado (hace cuánto), «Revisar (N)» y «Finalizar reporte».
   ========================================================= */
function textoGuardadoRegistro(){
  const e=_estadoGuardadoRegistro||{estado:'guardado',en:Date.now()};
  const seg=Math.max(0,Math.round((Date.now()-e.en)/1000));
  const hace=seg<10?'recién':seg<60?'hace '+seg+' s':'hace '+Math.round(seg/60)+' min';
  const t={pendiente:['● Cambios sin guardar','se guardan solos en unos segundos'],guardando:['● Guardando…',''],
    error:['⚠ No se pudo guardar','se reintenta solo; no cierres la página'],guardado:['✓ Guardado',hace+' · se guarda solo'],
    sinCrear:['○ Aún no está en el Historial','se crea cuando escribas o elijas algo']}[e.estado]||['✓ Guardado',hace];
  return {clase:e.estado,titulo:t[0],detalle:t[1]};
}
function pintarEstadoBarraRegistro(){
  const el=document.getElementById('reg-barra-est');if(!el)return;
  const t=textoGuardadoRegistro();
  el.className='reg-barra-est '+t.clase;
  el.innerHTML=escaparHtml(t.titulo)+(t.detalle?'<small>'+escaparHtml(t.detalle)+'</small>':'');
}
function barraRegistroHtml(){
  if(!draft)return '';
  if(window.glacialReporteEliminado&&window.glacialReporteEliminado.activo())return window.glacialReporteEliminado.barraHtml();
  const bloqueado=reporteEstaBloqueado();
  if(bloqueado)return `<div class="reg-barra" id="reg-barra"><div class="reg-barra-est guardado">🔒 Reporte finalizado<small>${escaparHtml(draft.finalizadoPor||'')}</small></div></div>`;
  if(typeof puedeEscribirRegistro==='function'&&!puedeEscribirRegistro())return `<div class="reg-barra" id="reg-barra"><div class="reg-barra-est">Modo VISUALIZAR<small>solo consulta: no se guarda nada</small></div></div>`;
  const faltan=validarReporteParaFinalizar();
  return `<div class="reg-barra" id="reg-barra" role="region" aria-label="Guardado y cierre del reporte">
    <div class="reg-barra-est" id="reg-barra-est"></div>
    ${faltan.length?`<button type="button" class="btn btn-ghost" data-no-autosave data-falta="${escaparHtml(faltan[0])}" onclick="irAFaltanteRegistro(this.dataset.falta)">Revisar (${faltan.length})</button>`:''}
    <button type="button" class="btn btn-primary" data-no-autosave onclick="finalizarReporteProduccion()" ${faltan.length?'title="Faltan datos: pulsa «Revisar»"':''}>✓ Finalizar reporte</button>
  </div>`;
}
function prepararCamposRegistro(){
  const raiz=document.getElementById('tab-content');
  if(!raiz||typeof state==='undefined'||state.currentTab!=='nuevo'||!draft){document.body.classList.remove('con-barra-registro');return;}
  const activo=document.activeElement;
  raiz.querySelectorAll('input[type="number"]').forEach(el=>{
    if(!el.getAttribute('inputmode'))el.setAttribute('inputmode',el.step&&/^\d+$/.test(el.step)?'numeric':'decimal');
    if(el.readOnly||el.disabled||el===activo)return;
    if(el.value==='0'||el.value==='0.00'||el.value==='0.0'){el.value='';if(!el.placeholder)el.placeholder='0';}
  });
  try{plegablesYTarjetasRegistro(raiz);}catch(e){console.warn('GLACIAL · secciones plegables del registro:',e);}
  raiz.querySelector('#reg-barra')?.remove();
  raiz.insertAdjacentHTML('beforeend',barraRegistroHtml());
  pintarEstadoBarraRegistro();
  ubicarBarraRegistro();
  document.body.classList.toggle('con-barra-registro',!!document.getElementById('reg-barra'));
}
/* =========================================================
   CELULAR (punto 4 · parte 3)
   · Secciones de cada producción (paradas, mermas, lotes, insumos) PLEGABLES con un resumen en el encabezado
     («2 · 35 min», «3 ítems · 4.1 kg»). En el celular empiezan cerradas; en PC abiertas. Se recuerda lo que abre o cierra cada persona.
   · Tablas como TARJETAS en el celular (cada dato con su etiqueta), botones ✕ de 44 px y etiqueta accesible en cada campo.
   ========================================================= */
const _plegadoRegistro=new Map();
const SECCIONES_PLEGABLES=[/^paradas programadas/i,/^paradas no programadas/i,/^mermas/i,/^lotes de insumo/i,/^insumos/i,/^personal del turno/i];
function resumenSeccionRegistro(titulo,q){
  const t=String(titulo||'').toLowerCase();
  const fmt=n=>(Math.round(num(n)*10)/10).toLocaleString('es-PE');
  if(!q&&!/personal/.test(t))return '';
  if(/^paradas (no )?programadas/.test(t)){
    const lista=(/no programadas/.test(t)?q.paradasNoProgramadas:q.paradasProgramadas)||[];
    const con=lista.filter(p=>p&&!p.eliminada&&num(p.tiempoMin)>0);
    return con.length?con.length+' · '+fmt(con.reduce((a,p)=>a+num(p.tiempoMin),0))+' min':'sin paradas';
  }
  if(/^mermas/.test(t)){
    const m=(q.mermas||[]).filter(x=>x&&(num(x.peso)>0||num(x.unidades)>0));
    return m.length?m.length+' ítem'+(m.length===1?'':'s')+' · '+fmt(m.reduce((a,x)=>a+num(x.peso),0))+' kg':'sin mermas';
  }
  if(/^lotes de insumo/.test(t)){const n=Array.isArray(q.lotesInsumo)?q.lotesInsumo.length:0;return n?n+' marcado'+(n===1?'':'s'):'ninguno marcado';}
  if(/^insumos/.test(t))return 'calculados';
  if(/personal/.test(t)){const n=(draft&&draft.personal||[]).filter(p=>String(p&&p.nombre||'').trim()).length;return n?n+' persona'+(n===1?'':'s'):'sin registrar';}
  return '';
}
function plegablesYTarjetasRegistro(raiz){
  const movil=typeof window!=='undefined'&&window.innerWidth<=700;
  const clave=(i,t)=>(draft&&(draft.id||'nuevo'))+'|'+i+'|'+t;
  raiz.querySelectorAll('.panel').forEach(panel=>{
    const head=panel.querySelector(':scope > .panel-head');if(!head||panel.classList.contains('reg-plegable'))return;
    const h=head.querySelector('h3,h4');const titulo=String(h&&h.textContent||'').replace(/\s+/g,' ').trim();
    if(!SECCIONES_PLEGABLES.some(r=>r.test(titulo)))return;
    const card=panel.closest('.production-card');
    const i=card?Number(card.dataset.cuadroIndex):-1;
    const q=i>=0&&draft&&draft.cuadros?draft.cuadros[i]:null;
    const k=clave(i,titulo.toLowerCase());
    const abierto=_plegadoRegistro.has(k)?_plegadoRegistro.get(k):!movil;
    panel.classList.add('reg-plegable');panel.classList.toggle('reg-cerrado',!abierto);
    const res=document.createElement('span');res.className='reg-plegable-res';res.textContent=resumenSeccionRegistro(titulo,q);
    const chev=document.createElement('span');chev.className='reg-plegable-chev';chev.setAttribute('aria-hidden','true');chev.textContent=abierto?'▾':'▸';
    (h||head).after(res);head.appendChild(chev);
    head.setAttribute('role','button');head.setAttribute('tabindex','0');head.setAttribute('aria-expanded',abierto?'true':'false');
    const alternar=ev=>{
      if(ev&&ev.target&&ev.target.closest&&ev.target.closest('button,input,select,a,label'))return;      // «+ Agregar» y demás siguen funcionando
      const cerrar=!panel.classList.contains('reg-cerrado');
      panel.classList.toggle('reg-cerrado',cerrar);head.setAttribute('aria-expanded',cerrar?'false':'true');chev.textContent=cerrar?'▸':'▾';_plegadoRegistro.set(k,!cerrar);
    };
    head.addEventListener('click',alternar);
    head.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();alternar();}});
  });
  // Tablas → tarjetas en el celular: cada celda lleva el nombre de su columna.
  raiz.querySelectorAll('.production-card table, .panel table').forEach(tabla=>{
    const ths=[...tabla.querySelectorAll('thead th')].map(th=>String(th.textContent||'').replace(/\s+/g,' ').trim());
    if(!ths.length)return;
    tabla.classList.add('reg-tarjetas');
    tabla.querySelectorAll('tbody tr').forEach(tr=>{
      [...tr.children].forEach((td,j)=>{
        if(ths[j]&&!td.dataset.t)td.dataset.t=ths[j];
        td.querySelectorAll('input,select,textarea').forEach(el=>{if(!el.getAttribute('aria-label')&&!(el.labels&&el.labels.length)&&ths[j])el.setAttribute('aria-label',ths[j]);});
      });
    });
  });
  raiz.querySelectorAll('button').forEach(b=>{if(String(b.textContent||'').trim()==='✕')b.classList.add('reg-btn-x');});
  // Campos con su etiqueta visible al lado (field-sm) pero sin enlace: se les da el nombre accesible.
  raiz.querySelectorAll('.field-sm').forEach(f=>{
    const l=f.querySelector('label'),el=f.querySelector('input,select,textarea');
    if(l&&el&&!el.getAttribute('aria-label')&&!(el.labels&&el.labels.length))el.setAttribute('aria-label',String(l.textContent||'').replace(/\s+/g,' ').trim());
  });
}

/* La barra es fija abajo, con el mismo ancho que el contenido (no tapa el menú lateral en PC). */
function ubicarBarraRegistro(){
  const b=document.getElementById('reg-barra'),c=document.getElementById('tab-content');
  if(!b||!c)return;
  const r=c.getBoundingClientRect();
  if(window.innerWidth<=700){b.style.left='0';b.style.right='0';b.style.width='';return;}
  b.style.left=Math.max(0,Math.round(r.left))+'px';b.style.right='auto';b.style.width=Math.round(r.width)+'px';
}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('resize',()=>{try{ubicarBarraRegistro();}catch(_){/* sin barra */}});
(function(){
  if(typeof setInterval!=='function')return;
  setInterval(()=>{
    try{
      if(!document.getElementById('reg-barra')){document.body.classList.remove('con-barra-registro');return;}
      pintarEstadoBarraRegistro();
    }catch(_){/* siguiente ciclo */}
  },10000);
})();

function grupoTurnoReporte(turno){
  return ['DÍA','INTERMEDIO'].includes(turno) ? 'DIA_INTERMEDIO' : 'NOCHE';
}

function esReporteCompartidoDiaIntermedio(r){
  return !!r && (r.grupoTurno==='DIA_INTERMEDIO' || ['DÍA','INTERMEDIO'].includes(r.turno));
}

function buscarReporteCompartidoActivo(linea,fecha){
  return loadRecords()
    .filter(r=>r.linea===linea && r.fecha===fecha &&
      esReporteCompartidoDiaIntermedio(r) &&
      r.estadoRegistro!=='FINALIZADO')
    .sort((a,b)=>num(b.actualizadoEn||0)-num(a.actualizadoEn||0))[0] || null;
}

function intentarContinuarReporteCompartido(turno){
  if(turno!=='INTERMEDIO' || !draft) return false;
  const existente=buscarReporteCompartidoActivo(draft.linea,draft.fecha);
  if(!existente || existente.id===draft.id) return false;

  draft=JSON.parse(JSON.stringify(existente));
  draft.turno='INTERMEDIO';
  draft.grupoTurno='DIA_INTERMEDIO';
  draft.continuadoPor=state.user?.nombre || '';
  draft.continuadoEn=Date.now();
  draft.auditoria=Array.isArray(draft.auditoria)?draft.auditoria:[];
  draft.auditoria.push({
    accion:'CONTINUADO_INTERMEDIO',
    fecha:Date.now(),
    usuario:state.user?.nombre || '',
    turno:'INTERMEDIO'
  });
  return true;
}

async function entregarAIntermedio(){
  if(!draft || draft.turno!=='DÍA' || reporteEstaBloqueado()) return;
  asegurarIdReporte();
  draft.grupoTurno='DIA_INTERMEDIO';
  draft.entregadoAIntermedioEn=Date.now();
  draft.entregadoAIntermedioPor=state.user?.nombre || '';
  draft.auditoria=Array.isArray(draft.auditoria)?draft.auditoria:[];
  draft.auditoria.push({
    accion:'ENTREGADO_A_INTERMEDIO',
    fecha:draft.entregadoAIntermedioEn,
    usuario:draft.entregadoAIntermedioPor,
    turno:'DÍA'
  });
  await guardarAvanceReporte();
  mostrarToastReporte('Reporte disponible para turno INTERMEDIO');
}

function cuadroEstaFinalizado(i){
  return normalizarCuadros(draft)[i]?.estadoCuadro==='FINALIZADO';
}

/* 04/12/2026 (PET2 03/12): la misma marca y presentación, con horario cruzado, ya está en OTRO reporte finalizado del turno
   (se finalizó un reporte a media jornada y en el segundo se volvió a registrar a mano, sin sus paradas). El reporte diario solo
   puede contar una versión, así que no se deja finalizar la repetida: en el segundo reporte va solo lo producido después. */
function repetidoEnTurnoTexto(q){
  try{
    const R=window.glacialReporteDiario;if(!R||typeof R.repetidoEnOtroReporte!=='function'||!draft)return '';
    const otro=R.repetidoEnOtroReporte(draft,q,typeof loadRecords==='function'?(loadRecords()||[]):[]);if(!otro)return '';
    const t=Number(otro.rec.finalizadoEn||otro.c.finalizadoEn||0),f=t>0?new Date(t):null;
    const h=f?String(f.getHours()).padStart(2,'0')+':'+String(f.getMinutes()).padStart(2,'0'):'';
    const tramo=otro.c.horaInicio&&otro.c.horaFin?otro.c.horaInicio+'–'+otro.c.horaFin:'';
    return `${q.marca} ya está en otro reporte finalizado de este turno (${[h?'finalizado a las '+h:'',tramo].filter(Boolean).join(', ')||'mismo producto'}). No la registres dos veces: aquí va solo lo producido después (otra hora de inicio) o corrige el otro reporte`;
  }catch(_){return '';}
}

async function finalizarCuadroProduccion(i){
  const q=normalizarCuadros(draft)[i];
  if(!q || q.estadoCuadro==='FINALIZADO' || reporteEstaBloqueado()) return;

  const faltan=[];
  if(!q.marca) faltan.push('Marca');
  if(!q.presentacion) faltan.push('Presentación');
  if(!q.horaInicio) faltan.push('Hora inicio');
  if(!q.horaFin) faltan.push('Hora fin');
  if(GlacialIndicadores.faltaSopladas(draft.linea,q)) faltan.push('Botellas sopladas');
  const repetidoQ=repetidoEnTurnoTexto(q);
  if(repetidoQ){ alert('No se puede finalizar Producción '+(num(q.numero)||i+1)+':\n\n'+repetidoQ+'.'); return; }

  if(faltan.length){
    const n=num(q.numero)||i+1;
    mostrarToastReporte('Falta en Producción '+n+': '+faltan.join(', ')+'.');
    irAFaltanteRegistro('Producción '+n+': '+faltan[0].toLowerCase());
    return;
  }

  if(!(await revisarCuadroAntesDeFinalizar(q,i))) return;
  if(q.estadoCuadro==='FINALIZADO' || reporteEstaBloqueado()) return;

  q.estadoCuadro='FINALIZADO';
  q.finalizadoEn=Date.now();
  q.finalizadoPor=state.user?.nombre || '';
  q.auditoriaCuadro=Array.isArray(q.auditoriaCuadro)?q.auditoriaCuadro:[];
  q.auditoriaCuadro.push({
    accion:'FINALIZADO',
    fecha:q.finalizadoEn,
    usuario:q.finalizadoPor,
    turno:draft.turno,
    revisado:true
  });

  let guardado=await guardarAvanceReporte({silencioso:true});
  if(guardado===null){await new Promise(r=>setTimeout(r,900));guardado=await guardarAvanceReporte({silencioso:true});}   // había otro guardado en curso
  if(guardado===false && q.estadoCuadro==='FINALIZADO'){
    // No quedó guardado en el servidor: la producción sigue abierta (si no, parecería finalizada y al recargar volvería a estar abierta).
    q.estadoCuadro='ABIERTO';delete q.finalizadoEn;delete q.finalizadoPor;
    if(Array.isArray(q.auditoriaCuadro)) q.auditoriaCuadro.pop();
    alert('No se pudo guardar la finalización de Producción '+(i+1)+' · '+q.marca+'.\n\nSigue abierta y no se perdió nada. Inténtalo de nuevo en un momento.');
  }
  renderFormTab();
  if(q.estadoCuadro==='FINALIZADO') ofrecerReportesMarcaFinalizada(q,i);
}

/* 05/12/2026: «la corrección no debe depender del Asistente». Antes de «Finalizar marca» el supervisor revisa SUS datos: la ventana
   muestra lo registrado (PT, programada, sopladas, horario, paradas, mermas, personal, lotes) y cada punto se marca a mano.
   «✓ Finalizar marca» se habilita solo con todo marcado. Cancelar (o Esc) vuelve al formulario sin cambiar nada. */
function puntosRevisionCuadro(q){
  const fmt=n=>Math.round(num(n)).toLocaleString('es-PE');
  const p=q.produccion||{};
  const pal=num(p.paletas)>0?' · '+(Math.round(num(p.paletas)*100)/100).toLocaleString('es-PE')+' paletas':'';
  const deP=q.autoPaletas?' (viene de Paletas)':'';
  const res=t=>resumenSeccionRegistro(t,q)||'—';
  const lotes=res('Lotes de insumo');
  const sinLotes=cuadrosSinLotesInsumo([q]).length>0;
  return [
    {k:'pt',t:'Producción efectiva (PT) igual a lo paletizado',v:fmt(p.efectiva)+' und'+pal+deP},
    {k:'prod',t:'Programada, botellas sopladas y calidad',v:'Programada '+fmt(p.programada)+' · sopladas '+fmt(p.sopladas)+' · calidad '+fmt(p.calidad)},
    {k:'hora',t:'Hora de inicio y fin de esta marca',v:(q.horaInicio||'—')+' a '+(q.horaFin||'—')},
    {k:'paradas',t:'Paradas del turno con su motivo',v:'Programadas: '+res('Paradas programadas')+' · no programadas: '+res('Paradas no programadas')},
    {k:'mermas',t:'Mermas por componente (kg)',v:res('Mermas')},
    {k:'personal',t:'Personal del turno completo',v:res('Personal del turno')},
    {k:'lotes',t:'Lotes de insumo usados',v:lotes,alerta:sinLotes?'No tiene lotes de insumo marcados: no se podrá rastrear. Si los usaste, cancela y márcalos.':''}
  ];
}
function revisarCuadroAntesDeFinalizar(q,i){
  return new Promise(resolve=>{
    const previo=document.getElementById('reg-revision');if(previo)previo.remove();
    const n=num(q.numero)||i+1;
    const puntos=puntosRevisionCuadro(q);
    const f=document.createElement('div');f.id='reg-revision';
    f.style.cssText='position:fixed;inset:0;background:rgba(10,30,50,.55);z-index:10080;display:flex;align-items:center;justify-content:center;padding:12px';
    const fila=x=>`<label style="display:flex;gap:10px;align-items:flex-start;padding:9px 10px;border:1px solid #d6e2ec;border-radius:10px;cursor:pointer;background:#fff">
        <input type="checkbox" data-rev="${x.k}" style="width:22px;height:22px;flex:none;margin:1px 0 0">
        <span style="min-width:0"><b style="display:block;color:#033350;font-size:13.5px">${escaparHtml(x.t)}</b>
        <span style="display:block;color:#33475b;font-size:13px;overflow-wrap:anywhere">${escaparHtml(x.v)}</span>
        ${x.alerta?`<span style="display:block;color:#9a5b00;font-size:12.5px;margin-top:2px">⚠ ${escaparHtml(x.alerta)}</span>`:''}</span></label>`;
    f.innerHTML=`<div role="dialog" aria-modal="true" aria-labelledby="reg-revision-t" style="background:#f6f9fb;border-radius:14px;padding:16px;max-width:520px;width:100%;max-height:calc(100vh - 24px);overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.3)">
      <h3 id="reg-revision-t" style="margin:0 0 4px;color:#033350">Revisa antes de finalizar · Producción ${n} · ${escaparHtml(q.marca||'')}</h3>
      <p style="font-size:13px;margin:0 0 10px;color:#33475b">Marca cada punto después de comprobarlo. Si algo está mal, cancela y corrígelo: una vez finalizada, la marca queda bloqueada y solo se reabre con permiso.</p>
      <div style="display:grid;gap:7px">${puntos.map(fila).join('')}</div>
      <p data-rev-falta style="font-size:12.5px;color:#5b6b78;margin:10px 0 0"></p>
      <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:10px">
        <button type="button" class="btn btn-ghost" data-rev-cancelar>Cancelar y corregir</button>
        <button type="button" class="btn btn-primary" data-rev-ok disabled>✓ Finalizar marca</button></div></div>`;
    const cajas=[...f.querySelectorAll('[data-rev]')],okb=f.querySelector('[data-rev-ok]'),falta=f.querySelector('[data-rev-falta]');
    const pintar=()=>{const r=cajas.filter(c=>!c.checked).length;okb.disabled=r>0;okb.style.opacity=r?'.45':'';okb.style.cursor=r?'not-allowed':'';falta.textContent=r?'Falta revisar '+r+' de '+cajas.length+'.':'Todo revisado.';};
    const cerrar=v=>{document.removeEventListener('keydown',tecla);f.remove();resolve(v);};
    const tecla=e=>{if(e.key==='Escape')cerrar(false);};
    cajas.forEach(c=>c.addEventListener('change',pintar));
    f.querySelector('[data-rev-cancelar]').addEventListener('click',()=>cerrar(false));
    okb.addEventListener('click',()=>{if(!okb.disabled)cerrar(true);});
    f.addEventListener('click',e=>{if(e.target===f)cerrar(false);});
    document.addEventListener('keydown',tecla);
    document.body.appendChild(f);pintar();
    try{cajas[0].focus();}catch(_){}
  });
}

/* 03/12/2026: al finalizar una marca ya se puede sacar el Reporte diario del turno (imagen y Excel), sin «Finalizar reporte».
   El reporte junta lo registrado hasta ahora en el turno (62b · modeloDesdeRegistro); la marca finalizada va con su producción de cierre. */
let _registroMarcaFinalizada=null;
function ofrecerReportesMarcaFinalizada(q,i){
  if(!draft || !window.glacialReporteDiario || typeof window.glacialReporteDiario.exportarDesdeRegistro!=='function') return;
  _registroMarcaFinalizada=JSON.parse(JSON.stringify(draft));
  const previo=document.getElementById('reg-marca-fin');if(previo)previo.remove();
  const f=document.createElement('div');f.id='reg-marca-fin';
  f.style.cssText='position:fixed;inset:0;background:rgba(10,30,50,.55);z-index:10080;display:flex;align-items:center;justify-content:center;padding:14px';
  const n=num(q.numero)||i+1;
  const btn=(tipo,txt,cls)=>`<button type="button" class="btn ${cls||'btn-ghost'}" style="justify-content:flex-start" onclick="exportarReporteMarcaFinalizada('${tipo}')">${txt}</button>`;
  f.innerHTML=`<div role="dialog" aria-modal="true" aria-labelledby="reg-marca-fin-t" style="background:#fff;border-radius:14px;padding:18px;max-width:420px;width:100%;box-shadow:0 20px 50px rgba(0,0,0,.3)">
    <h3 id="reg-marca-fin-t" style="margin:0 0 6px;color:#033350">✓ Producción ${n} · ${escaparHtml(q.marca||'')} finalizada</h3>
    <p style="font-size:13px;margin:0 0 12px;color:#33475b">Ya puedes sacar el Reporte diario del turno con lo registrado hasta ahora. No hace falta «Finalizar reporte»; si después finalizas otra marca, el reporte la incluye.</p>
    <div style="display:grid;gap:8px">${btn('xlsx','📊 Descargar Excel','btn-primary')}${btn('png','🖼️ Descargar imagen')}${btn('wa-xlsx','📲 Enviar Excel por WhatsApp')}${btn('wa-img','📲 Enviar imagen por WhatsApp')}</div>
    <div style="display:flex;justify-content:flex-end;margin-top:12px"><button type="button" class="btn btn-ghost" onclick="cerrarReportesMarcaFinalizada()">Cerrar</button></div></div>`;
  f.addEventListener('click',e=>{if(e.target===f)cerrarReportesMarcaFinalizada();});
  document.body.appendChild(f);
}
function cerrarReportesMarcaFinalizada(){
  const f=document.getElementById('reg-marca-fin');if(f)f.remove();
  _registroMarcaFinalizada=null;
}
async function exportarReporteMarcaFinalizada(tipo){
  if(!_registroMarcaFinalizada) return;
  await window.glacialReporteDiario.exportarDesdeRegistro(_registroMarcaFinalizada,tipo);
}

async function reabrirCuadroProduccion(i){
  const q=normalizarCuadros(draft)[i];

  if(!q || q.estadoCuadro!=='FINALIZADO') return;

  if(typeof tienePermiso!=='function' || !tienePermiso('reabrirProduccion')){
    alert('No tienes permiso para reabrir una producción finalizada.');
    return;
  }

  // Si el reporte completo ya fue cerrado, primero debe usarse la opción
  // "Reabrir reporte". Esta acción reabre únicamente la marca/producción.
  if(reporteEstaBloqueado()){
    alert(
      'El reporte completo está finalizado.\n\n' +
      'Primero usa "Reabrir reporte" y luego podrás reabrir esta producción.'
    );
    return;
  }

  const marca=q.marca || ('Producción '+(i+1));

  if(!confirm(
    `¿Reabrir Producción ${i+1} · ${marca}?\n\n` +
    'No se eliminará ningún dato. La producción volverá a ser editable ' +
    'para corregir información y luego podrá finalizarse nuevamente.'
  )) return;

  const ahora=Date.now();
  const usuario=state.user?.nombre || state.user?.username || 'Usuario';

  // Conservar el último cierre como trazabilidad.
  q.ultimaFinalizacion={
    finalizadoEn:Number(q.finalizadoEn||0),
    finalizadoPor:q.finalizadoPor||''
  };

  q.estadoCuadro='ABIERTO';
  q.reabiertoEn=ahora;
  q.reabiertoPor=usuario;

  q.auditoriaCuadro=Array.isArray(q.auditoriaCuadro)?q.auditoriaCuadro:[];
  q.auditoriaCuadro.push({
    accion:'REABIERTO',
    fecha:ahora,
    usuario,
    turno:draft.turno,
    finalizadoEnAnterior:q.ultimaFinalizacion.finalizadoEn,
    finalizadoPorAnterior:q.ultimaFinalizacion.finalizadoPor
  });

  let guardado=await guardarAvanceReporte({silencioso:true});
  if(guardado===null && _autosaveReporteGuardando){ await new Promise(r=>setTimeout(r,1200)); guardado=await guardarAvanceReporte({silencioso:true}); }
  if(guardado!==true){
    // No quedó guardado: la producción sigue finalizada (antes decía «reabierta» aunque el servidor no lo hubiera guardado).
    q.estadoCuadro='FINALIZADO';delete q.reabiertoEn;delete q.reabiertoPor;
    if(Array.isArray(q.auditoriaCuadro)) q.auditoriaCuadro.pop();
    renderFormTab();
    alert('No se pudo reabrir Producción '+(i+1)+': el servidor no lo guardó. Sigue finalizada; inténtalo de nuevo en un momento.');
    return;
  }
  renderFormTab();
  mostrarToastReporte('Producción reabierta para edición');
}

function aplicarBloqueoCuadrosFinalizados(){
  const root=document.getElementById('tab-content');
  if(!root) return;

  normalizarCuadros(draft).forEach((q,i)=>{
    if(q.estadoCuadro!=='FINALIZADO') return;
    const card=root.querySelector(`[data-cuadro-index="${i}"]`);
    if(!card) return;
    card.classList.add('cuadro-finalizado');
    card.querySelectorAll('input,select,textarea,button').forEach(el=>{
      if(el.matches('[data-cuadro-finalizar],[data-cuadro-reabrir]')) return;
      if(el.closest('[data-par-aviso]')) return;     // «Pasar al reporte» (35e) sí se usa con la producción finalizada
      el.disabled=true;
    });
  });
}

/* =========================================================
   FLUJO EN TIEMPO REAL / FINALIZACIÓN DEL REPORTE
   ========================================================= */

let _autosaveReporteTimer = null;
let _autosaveReporteInstalado = false;
let _autosaveReporteGuardando = false;
let _autosaveReportePendiente = false;      // llegó un cambio mientras se guardaba: se guarda otra vez al terminar
let _ultimoRemotoAplicado = 0;

/* =========================================================
   GUARDADO SIN PISAR A OTRO SUPERVISOR (auditoría 2026-11-05, punto 2)
   ---------------------------------------------------------
   Antes cada guardado enviaba el reporte completo y ganaba el último: si dos supervisores editaban el mismo reporte, el que
   guardaba con su copia vieja borraba lo que el otro había escrito.
   Ahora el formulario recuerda cómo estaba el reporte en el servidor la última vez que lo leyó o guardó (la BASE). Al guardar,
   si el servidor ya tiene otra versión, se MEZCLA campo por campo: lo que este equipo cambió respecto a la base se queda;
   lo demás se toma del servidor (lo que cambió el otro). Paradas, mermas y fotos se mezclan por id; las listas sin id (auditoría)
   se unen; los 4 cuadros, por posición. Solo si los dos cambiaron el MISMO dato gana el que está guardando.
   ========================================================= */
let _baseReporte = null;
const _META_REPORTE = ['actualizadoEn','actualizadoPor','versionReporte'];
const _clonReporte = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const _textoSinMeta = v => v === undefined ? 'undefined' : JSON.stringify(v, (k,x) => _META_REPORTE.includes(k) ? undefined : x);
const _mismoContenido = (a,b) => _textoSinMeta(a) === _textoSinMeta(b);

function fijarBaseReporte(r){ _baseReporte = r ? _clonReporte(r) : null; }
function baseReporteDe(id){ return id && _baseReporte && _baseReporte.id === id ? _baseReporte : null; }

/* Mezcla de tres versiones (puro): base = la que se leyó, local = la de este equipo, remota = la del servidor ahora. */
function mezclarVersionesReporte(base, local, remota){
  if(_mismoContenido(local, base)) return _clonReporte(remota);
  if(_mismoContenido(remota, base) || _mismoContenido(local, remota)) return _clonReporte(local);
  const esObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  if(esObj(local) && esObj(remota)){
    const b = esObj(base) ? base : {};
    const out = {};
    new Set([...Object.keys(b), ...Object.keys(local), ...Object.keys(remota)]).forEach(k => {
      const v = mezclarVersionesReporte(b[k], local[k], remota[k]);
      if(v !== undefined) out[k] = v;
    });
    return out;
  }
  if(Array.isArray(local) && Array.isArray(remota)){
    const b = Array.isArray(base) ? base : [];
    const conId = a => a.length > 0 && a.every(x => esObj(x) && x.id !== undefined && x.id !== null && x.id !== '');
    if(conId(local) || conId(remota)){
      const porId = a => new Map(a.filter(x => esObj(x) && x.id !== undefined).map(x => [String(x.id), x]));
      const mb = porId(b), ml = porId(local), mr = porId(remota);
      const out = [];
      const vistos = new Set();
      const poner = id => {
        if(vistos.has(id)) return; vistos.add(id);
        const enL = ml.has(id), enR = mr.has(id), enB = mb.has(id);
        if(enL && enR) out.push(mezclarVersionesReporte(mb.get(id), ml.get(id), mr.get(id)));
        else if(enL && !enB) out.push(_clonReporte(ml.get(id)));        // nuevo de este equipo
        else if(enR && !enB) out.push(_clonReporte(mr.get(id)));        // nuevo del otro
        // en la base y quitado por uno de los dos: queda quitado
      };
      remota.forEach(x => esObj(x) && x.id !== undefined && poner(String(x.id)));
      local.forEach(x => esObj(x) && x.id !== undefined && poner(String(x.id)));
      return out;
    }
    if(local.length === remota.length && (b.length === local.length || !b.length)){
      return local.map((x,i) => mezclarVersionesReporte(b[i], x, remota[i]));       // cuadros (siempre 4), personal: por posición
    }
    // Listas sin id (auditoría): lo de la remota + lo que este equipo agregó.
    const t = x => JSON.stringify(x);
    const enBase = new Set(b.map(t)), enRemota = new Set(remota.map(t));
    return [..._clonReporte(remota), ...local.filter(x => !enBase.has(t(x)) && !enRemota.has(t(x))).map(_clonReporte)];
  }
  return _clonReporte(local);                                                       // los dos cambiaron el mismo dato: gana el que guarda
}

/*
   SINCRONIZACIÓN DEL FORMULARIO ENTRE N SUPERVISORES
   Todos los dispositivos que tengan abierto el mismo reporte (mismo ID)
   reciben el avance confirmado por Firestore mediante onSnapshot().
*/
function sincronizarDraftReporteRemoto(){
  if(!draft || !draft.id || state.currentTab!=='nuevo') return;

  const remoto=loadRecords().find(r=>r && r.id===draft.id);
  if(!remoto) return;                              // eliminado: lo resuelve el próximo guardado (no se vuelve a crear)

  const base=baseReporteDe(draft.id);
  if(base && _mismoContenido(remoto, base)) return;   // nada nuevo del servidor (incluido nuestro propio eco)
  if(!base && _mismoContenido(remoto, draft)){ fijarBaseReporte(remoto); return; }

  // Si el supervisor está escribiendo o hay un guardado pendiente, no se toca el formulario: la mezcla se hace al guardar.
  if(_autosaveReporteGuardando || _autosaveReporteTimer) return;

  const huboCambiosLocales=base && !_mismoContenido(draft, base);
  draft=huboCambiosLocales ? mezclarVersionesReporte(base, draft, remoto) : JSON.parse(JSON.stringify(remoto));
  fijarBaseReporte(remoto);
  _ultimoRemotoAplicado=num(remoto.actualizadoEn||0);

  // Mantener la línea abierta y refrescar todos los campos del reporte.
  state.currentLine=draft.linea || state.currentLine;
  renderFormTab();
  if(huboCambiosLocales) programarGuardadoAutomaticoReporte();

  if(typeof mostrarToastReporte==='function'){
    const quien=remoto.actualizadoPor ? ` por ${remoto.actualizadoPor}` : '';
    mostrarToastReporte(`Actualizado en tiempo real${quien}`);
  }
}

function usuarioPuedeReabrirReporte(){
  return !!state.user && tienePermiso('reabrirReporteProduccion');
}

function reporteEstaBloqueado(r=draft){
  // Reporte eliminado en la nube mientras estaba abierto (06f-reporte-eliminado.js): queda en solo lectura.
  const RE=typeof window!=='undefined'?window.glacialReporteEliminado:null;
  if(r && RE && RE.idEliminado() && RE.idEliminado()===r.id) return true;
  return r?.estadoRegistro === 'FINALIZADO';
}
/* Para el aviso de reporte eliminado: corta el guardado automático pendiente (no se vuelve a mandar). */
function detenerAutosaveReporte(){
  if(_autosaveReporteTimer){ clearTimeout(_autosaveReporteTimer); _autosaveReporteTimer=null; }
  _autosaveReportePendiente=false;
}

function copiaReporteParaFirestore(r){
  const copia = JSON.parse(JSON.stringify(r, (k,v)=>{
    if(k==='blob' || k==='previewUrl') return undefined;
    return v;
  }));
  // Fotos todavía no subidas no deben enviarse a la base de datos.
  copia.evidenciasPT=(copia.evidenciasPT||[]).filter(e=>e && e.url);
  return copia;
}

/* 25/12/2026 · Turno cruzado: el reporte dice NOCHE pero todas sus producciones son de horario de Día (o al revés). Pasó varias veces:
   el reporte de Día se creó después de las 19:00 (nace NOCHE) o se eligió el turno equivocado, y luego «ya está en otro reporte
   finalizado de este turno» bloqueaba al turno correcto. Devuelve {sugerido:'DÍA'|'NOCHE', rango:'07:00–19:00'} o null. Intermedio no se revisa. */
function _minHHMM(t){ const m=/^(\d{1,2}):(\d{2})$/.exec(String(t||'').trim()); return m?Number(m[1])*60+Number(m[2]):null; }
function turnoCruzadoReporte(r){
  if(!r || !Array.isArray(r.cuadros)) return null;
  const turno=String(r.turno||'').toUpperCase();
  const esNoche=turno.includes('NOCHE'), esDia=turno==='DÍA'||turno==='DIA';
  if(!esNoche && !esDia) return null;
  const con=r.cuadros.filter(c=>c && String(c.marca||'').trim() && _minHHMM(c.horaInicio)!==null);
  if(!con.length) return null;
  const DIA_INI=6*60+30, DIA_FIN=19*60, TOPE=19*60+30;
  const deDia=c=>{ const i=_minHHMM(c.horaInicio), f=_minHHMM(c.horaFin);
    return i>=DIA_INI && i<DIA_FIN && (f===null || (f>i && f<=TOPE)); };
  const deNoche=c=>{ const i=_minHHMM(c.horaInicio); return i>=DIA_FIN || i<DIA_INI; };
  const ini=con.map(c=>_minHHMM(c.horaInicio)), fins=con.map(c=>_minHHMM(c.horaFin)).filter(x=>x!==null);
  const hh=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  if(esNoche && con.every(deDia)){
    return {sugerido:'DÍA', rango:hh(Math.min(...ini))+'–'+(fins.length?hh(Math.max(...fins)):'…')};
  }
  if(esDia && con.every(deNoche)){
    return {sugerido:'NOCHE', rango:con.map(c=>c.horaInicio+'–'+(c.horaFin||'…')).join(', ')};
  }
  return null;
}
/* Reporte NOCHE recién creado entre las 19:00 y las 23:59 y sin producción todavía: puede ser el de Día cerrado tarde. */
function nocheTempranaSinProduccion(r){
  if(!r || !String(r.turno||'').toUpperCase().includes('NOCHE')) return false;
  if(reporteExisteEnServidor(r)) return false;
  const conMarca=(r.cuadros||[]).some(c=>c && String(c.marca||'').trim() && num(c.produccion&&c.produccion.efectiva)>0);
  if(conMarca) return false;
  let min=null;
  try{ min=window.GlacialFecha?window.GlacialFecha.ahoraLima().minutos:null; }catch(_){ min=null; }
  if(min===null){ const d=new Date(); min=d.getHours()*60+d.getMinutes(); }
  return min>=19*60;
}
/* Cambia el turno del reporte en pantalla (el botón de los avisos): mismo camino que elegirlo en el selector «Turno». */
function cambiarTurnoReporte(turno){
  if(!draft || reporteEstaBloqueado() || !['DÍA','INTERMEDIO','NOCHE'].includes(turno)) return;
  marcarReporteTocadoPorUsuario();
  updateField('turno',turno);
  mostrarToastReporte('Turno cambiado a '+turno+'.');
}
function bloqueReporte(r){
  const t=String((r&&r.turno)||'').toUpperCase();
  return (r&&r.grupoTurno==='NOCHE')||t.includes('NOCHE')?'NOCHE':'DIA';
}
/* 25/12/2026 · Otro reporte ABIERTO (EN REGISTRO / REABIERTO) de la misma línea, fecha y bloque (Día+Intermedio / Noche) que ya existe
   en el servidor, para no crear un segundo reporte del mismo turno: se ofrece abrir ese. */
function reporteAbiertoMismoTurno(r=draft){
  if(!r || !r.linea || !r.fecha) return null;
  const b=bloqueReporte(r);
  return loadRecords()
    .filter(x=>x && x.id && x.id!==r.id && x.linea===r.linea && x.fecha===r.fecha && bloqueReporte(x)===b &&
      ['EN_REGISTRO','REABIERTO'].includes(x.estadoRegistro||'EN_REGISTRO'))
    .sort((a,c)=>num(c.actualizadoEn||0)-num(a.actualizadoEn||0))[0] || null;
}
function resumenMarcasReporte(r){
  return (r&&r.cuadros||[]).filter(c=>c&&String(c.marca||'').trim())
    .map(c=>String(c.marca).trim()+(num(c.produccion&&c.produccion.efectiva)>0?' '+Math.round(num(c.produccion.efectiva)).toLocaleString('es-PE'):'')).join(' + ');
}
async function abrirReporteExistente(id){
  // Lo que quedaba por guardar del reporte en pantalla (si ya existe) se guarda antes de cambiar.
  if(draft && reporteExisteEnServidor(draft) && (_autosaveReporteTimer||_autosaveReportePendiente)){
    if(_autosaveReporteTimer){ clearTimeout(_autosaveReporteTimer); _autosaveReporteTimer=null; }
    try{ await guardarAvanceReporte({silencioso:true}); }catch(_){ /* se reintenta luego */ }
  }
  const x=loadRecords().find(r=>r && r.id===id);
  if(!x) return;
  draft=JSON.parse(JSON.stringify(x));
  fijarBaseReporte(x);
  if(typeof normalizarCuadros==='function') normalizarCuadros(draft);
  renderFormTab();
  mostrarToastReporte('Se abrió el reporte EN REGISTRO que ya existía.');
}
function avisosTurnoReporteHtml(){
  if(!draft || reporteEstaBloqueado()) return '';
  const out=[];
  const otro=reporteAbiertoMismoTurno(draft);
  if(otro){
    const marcas=resumenMarcasReporte(otro), nuevo=!reporteExisteEnServidor(draft);
    const quien=[otro.registradoPor,marcas].filter(Boolean).map(escaparHtml).join(', ');
    out.push(`<div class="reporte-faltantes reporte-aviso-duplicado" style="background:#fff7e6;border-color:#f5c26b;color:#8a4b00">⚠ ${nuevo?'Ya existe':'Hay otro'} reporte <b>EN REGISTRO</b> de ${escaparHtml(otro.linea)} · ${escaparHtml(otro.fecha)} · ${escaparHtml(otro.turno||'')}${quien?' ('+quien+')':''}. ${nuevo?'Lo que escribas aquí se sumará a ese reporte.':'Revisa que las producciones no queden duplicadas en los dos.'}
      <div style="margin-top:6px"><button type="button" class="btn btn-primary btn-sm" data-no-autosave onclick="abrirReporteExistente('${escaparHtml(otro.id)}')">Abrir ese reporte</button></div></div>`);
  }
  const cruce=turnoCruzadoReporte(draft);
  if(cruce){
    out.push(`<div class="reporte-faltantes reporte-aviso-turno" style="background:#fdecec;border-color:#f2a7a7;color:#8a1f1f">⚠ Este reporte dice turno <b>${escaparHtml(draft.turno)}</b>, pero sus producciones son de ${escaparHtml(cruce.rango)} (horario de ${cruce.sugerido==='DÍA'?'Día':'Noche'}). Si es del turno ${cruce.sugerido}, cámbialo antes de finalizar.
      <div style="margin-top:6px"><button type="button" class="btn btn-primary btn-sm" data-no-autosave onclick="cambiarTurnoReporte('${cruce.sugerido}')">Cambiar a turno ${cruce.sugerido}</button></div></div>`);
  }else if(nocheTempranaSinProduccion(draft)){
    out.push(`<div class="reporte-faltantes reporte-aviso-turno" style="background:#eef6fb;border-color:#cfe3ef;color:#0f3a55">🌙 Estás creando el reporte de <b>NOCHE</b> del ${escaparHtml(draft.fecha)}. ¿Es el reporte del turno Día?
      <button type="button" class="btn btn-ghost btn-sm" data-no-autosave onclick="cambiarTurnoReporte('DÍA')">Cambiar a DÍA</button></div>`);
  }
  return out.join('');
}

function asegurarIdReporte(){
  if(!draft) return;
  if(!draft.id) draft.id='r_'+Date.now()+'_'+Math.random().toString(36).slice(2,7);
  if(!draft.timestamp) draft.timestamp=new Date().toISOString();
  if(!draft.registradoPor) draft.registradoPor=state.user?.nombre || '';
  if(!draft.estadoRegistro) draft.estadoRegistro='EN_REGISTRO';
  draft.grupoTurno=grupoTurnoReporte(draft.turno);
}

/* ¿Este equipo puede escribir el registro? No en modo VISUALIZAR (incluido el turno cerrado, que deja la cuenta en VISUALIZAR),
   ni en el modo visualización de la cuenta, ni Jefatura/Gerencia (solo lectura). Antes el autollenado guardaba igual desde un equipo
   en VISUALIZAR, con su copia vieja, encima del trabajo del supervisor entrante. */
function puedeEscribirRegistro(){
  try{ if(typeof esModoSoloLectura==='function' && esModoSoloLectura()) return false; }catch(_){ /* sin módulo */ }
  try{ if(window.glacialVista && typeof window.glacialVista.activo==='function' && window.glacialVista.activo()) return false; }catch(_){ /* sin módulo */ }
  try{ if(typeof esGerenteSoloLectura==='function' && esGerenteSoloLectura(state.user)) return false; }catch(_){ /* sin módulo */ }
  return true;
}

/* 04/12/2026 · Abrir «Nuevo registro» ya no crea un reporte en el Historial. Antes el autollenado (marca de Programación, programada,
   paletas, paradas de Avance) se guardaba solo al abrir el formulario: cada vez que alguien entraba, aunque no escribiera nada, quedaba
   un reporte EN REGISTRO; y si el del turno ya estaba FINALIZADO, aparecían uno finalizado y otro en registro del mismo turno.
   Ahora un reporte que todavía no existe en el servidor se crea recién cuando la persona escribe, elige o pulsa algo en el formulario
   (o pulsa «Guardar avance» / «Finalizar»). Un reporte que ya existe se sigue guardando solo como siempre. */
var _reporteNuevoTocado=false;   // var: blankRecord puede llamarse antes de esta línea
function marcarReporteTocadoPorUsuario(){ _reporteNuevoTocado=true; }
function reporteExisteEnServidor(r=draft){
  if(!r || !r.id) return false;
  if(baseReporteDe(r.id)) return true;
  return loadRecords().some(x=>x && x.id===r.id);
}
/* Nuevo y sin tocar: el autoguardado no lo crea todavía. */
function reporteNuevoSinTocar(){
  return !!draft && !_reporteNuevoTocado && !reporteExisteEnServidor(draft);
}
/* El reporte FINALIZADO del mismo turno (línea, fecha y grupo de turno), si lo hay: para avisar antes de crear otro. */
function reporteFinalizadoDelTurno(r=draft){
  if(!r || !r.linea || !r.fecha) return null;
  const grupo=grupoTurnoReporte(r.turno);
  return loadRecords()
    .filter(x=>x && x.id!==r.id && x.linea===r.linea && x.fecha===r.fecha && (x.grupoTurno||grupoTurnoReporte(x.turno))===grupo && x.estadoRegistro==='FINALIZADO')
    .sort((a,b)=>num(b.actualizadoEn||0)-num(a.actualizadoEn||0))[0] || null;
}

/* Otro reporte ABIERTO de la misma línea, fecha y grupo de turno creado por otra persona casi al mismo tiempo (los dos abrieron el
   formulario vacío y cada uno generó su id): este equipo se une a ese en vez de crear un duplicado. */
function reporteHermanoAbierto(r){
  if(!r || !r.linea || !r.fecha) return null;
  const grupo=grupoTurnoReporte(r.turno);
  return loadRecords()
    .filter(x=>x && x.id!==r.id && x.linea===r.linea && x.fecha===r.fecha && (x.grupoTurno||grupoTurnoReporte(x.turno))===grupo && x.estadoRegistro!=='FINALIZADO')
    .sort((a,b)=>num(b.actualizadoEn||0)-num(a.actualizadoEn||0))[0] || null;
}

async function guardarAvanceReporte({silencioso=false}={}){
  // Guardar a propósito («Guardar avance», finalizar una producción o el reporte) cuenta como tocarlo.
  marcarReporteTocadoPorUsuario();
  // null = no se intentó (otro guardado en curso, reporte bloqueado o sin permiso de escribir); false = se intentó y no quedó; true = guardado.
  if(!draft || reporteEstaBloqueado()) return null;
  if(!puedeEscribirRegistro()) return null;
  // Ya no existe en la nube (06f-reporte-eliminado.js): no se manda; antes el servidor lo rechazaba en cada intento.
  if(window.glacialReporteEliminado && window.glacialReporteEliminado.interceptarGuardado({silencioso})) return false;
  if(_autosaveReporteGuardando){ _autosaveReportePendiente=true; return null; }

  const idAntes=draft.id;
  asegurarIdReporte();
  const remoto=loadRecords().find(r=>r && r.id===draft.id) || null;
  const base=baseReporteDe(draft.id);

  // a) Lo eliminaron desde el Historial mientras estaba abierto aquí: no se vuelve a crear.
  if(idAntes && base && !remoto){
    actualizarIndicadorGuardado('error');
    if(!silencioso || !draft._avisoEliminado){
      draft._avisoEliminado=true;
      mostrarToastReporte('Este reporte fue eliminado desde el Historial: ya no se guarda. Abre la línea de nuevo para empezar otro.');
    }
    return false;
  }
  // b) Otra persona lo FINALIZÓ: se muestra la versión final (no se reabre por este guardado).
  if(remoto && remoto.estadoRegistro==='FINALIZADO' && draft.estadoRegistro!=='FINALIZADO'){
    draft=JSON.parse(JSON.stringify(remoto));
    fijarBaseReporte(remoto);
    actualizarIndicadorGuardado('guardado');
    renderFormTab();
    mostrarToastReporte(`Este reporte ya fue finalizado${remoto.finalizadoPor?' por '+remoto.finalizadoPor:''}: se muestra la versión final.`);
    return null;
  }
  // c) Otra persona guardó mientras tanto: se mezclan los cambios (no gana el último).
  if(remoto && base && !_mismoContenido(remoto, base)){
    draft=mezclarVersionesReporte(base, draft, remoto);
  }
  // d) Reporte nuevo y otra persona creó a la vez el de este mismo turno: este equipo se une a ese.
  if(!remoto && !base){
    const hermano=reporteHermanoAbierto(draft);
    if(hermano){
      const vacio=JSON.parse(JSON.stringify(blankRecord(draft.linea,{reiniciarTocado:false})));
      vacio.id=hermano.id;
      const propio=JSON.parse(JSON.stringify(draft));propio.id=hermano.id;
      draft=mezclarVersionesReporte(vacio, propio, hermano);
      draft.id=hermano.id;
      fijarBaseReporte(hermano);
    }
  }

  normalizarCuadros(draft);
  actualizarTodosCuadros();
  actualizarMermasAutomaticas();
  draft.diaJuliano=obtenerDiaDelAño(draft.fecha);
  draft.semana=obtenerSemana(draft.fecha);
  actualizarLotesCuadros();
  syncLegacyFromCuadro1();

  const enServidor=loadRecords().find(r=>r && r.id===draft.id) || null;
  draft.versionReporte=Math.max(num(enServidor&&enServidor.versionReporte), num(draft.versionReporte))+1;
  draft.actualizadoEn=Date.now();
  draft.actualizadoPor=state.user?.nombre || '';
  if(draft.estadoRegistro!=='REABIERTO') draft.estadoRegistro='EN_REGISTRO';
  delete draft._avisoEliminado;

  const limpio=copiaReporteParaFirestore(draft);

  _autosaveReporteGuardando=true;
  actualizarIndicadorGuardado('guardando');
  try{
    if(typeof saveRecordCollaborative==='function'){
      await saveRecordCollaborative(limpio);
    }else{
      const records=loadRecords().slice();
      const idx=records.findIndex(r=>r.id===draft.id);
      if(idx>=0) records[idx]=limpio; else records.push(limpio);
      // saveRecords devuelve false si el servidor no lo guardó: no se debe mostrar «Guardado» ni seguir como si hubiera quedado.
      if(await saveRecords(records)===false) throw new Error('El servidor no guardó el avance.');
    }
    fijarBaseReporte(limpio);
    // Solo «Guardado» si no quedó nada pendiente (antes se mostraba aunque se hubieran perdido las últimas teclas).
    actualizarIndicadorGuardado(_autosaveReportePendiente||_autosaveReporteTimer ? 'pendiente' : 'guardado');
    if(!silencioso) mostrarToastReporte('Avance guardado');
    return true;
  }catch(e){
    console.error('Error guardando avance:',e);
    actualizarIndicadorGuardado('error');
    if(!silencioso && !(window.glacialReporteEliminado && window.glacialReporteEliminado.activo())) alert('No se pudo guardar el avance.');
    return false;
  }finally{
    _autosaveReporteGuardando=false;
    if(_autosaveReportePendiente){ _autosaveReportePendiente=false; programarGuardadoAutomaticoReporte(); }
  }
}

function programarGuardadoAutomaticoReporte(){
  if(!draft || reporteEstaBloqueado() || !puedeEscribirRegistro()) return;
  if(reporteNuevoSinTocar()){ actualizarIndicadorGuardado('sinCrear'); return; }

  if(_autosaveReporteTimer){
    clearTimeout(_autosaveReporteTimer);
  }

  actualizarIndicadorGuardado('pendiente');

  _autosaveReporteTimer=setTimeout(async ()=>{
    // IMPORTANTE:
    // setTimeout no limpia por sí solo la variable que guarda su ID.
    // Si queda con un valor, sincronizarDraftReporteRemoto() cree para
    // siempre que todavía hay una edición local pendiente y bloquea
    // todas las actualizaciones que lleguen desde otros dispositivos.
    _autosaveReporteTimer=null;

    if(reporteNuevoSinTocar()){ actualizarIndicadorGuardado('sinCrear'); return; }
    await guardarAvanceReporte({silencioso:true});

    // Si mientras guardábamos llegó una versión más nueva desde Firestore,
    // comprobarla inmediatamente después de terminar el guardado.
    setTimeout(()=>{
      if(typeof sincronizarDraftReporteRemoto==='function'){
        sincronizarDraftReporteRemoto();
      }
    },0);
  },900);
}

function instalarAutosaveReporte(){
  if(_autosaveReporteInstalado) return;
  _autosaveReporteInstalado=true;

  document.addEventListener('input',e=>{
    if(e.target?.closest?.('#tab-content') && state.currentTab==='nuevo'){
      marcarReporteTocadoPorUsuario();
      setTimeout(programarGuardadoAutomaticoReporte,0);
    }
  });
  document.addEventListener('change',e=>{
    if(e.target?.closest?.('#tab-content') && state.currentTab==='nuevo'){
      marcarReporteTocadoPorUsuario();
      setTimeout(programarGuardadoAutomaticoReporte,0);
    }
  });
  document.addEventListener('click',e=>{
    if(e.target?.closest?.('#tab-content') && state.currentTab==='nuevo'){
      const accion=e.target.closest('button');
      // Cambiar de pestaña de producción solo mira: no crea el reporte.
      if(accion && !accion.matches('[role="tab"]')) marcarReporteTocadoPorUsuario();
      if(accion && !accion.matches('[data-no-autosave]')){
        setTimeout(programarGuardadoAutomaticoReporte,120);
      }
    }
  });
}

function actualizarIndicadorGuardado(estado){
  const el=document.getElementById('reporte-sync-status');
  if(!el) return;
  const mapa={
    pendiente:['● Cambios pendientes','pendiente'],
    guardando:['● Guardando...','guardando'],
    guardado:['✓ Guardado en tiempo real','guardado'],
    error:['⚠ Sin sincronizar','error'],
    sinCrear:['○ Aún no se crea: se guarda cuando escribas algo','pendiente']
  };
  const [txt,clase]=mapa[estado]||mapa.guardado;
  el.textContent=txt;
  el.className='reporte-sync-status '+clase;
}
/* La barra fija de abajo (punto 4 · parte 2) sigue al indicador de guardado. Se envuelve aquí para no tocar cada llamada. */
let _estadoGuardadoRegistro={estado:'guardado',en:Date.now()};
(function(){
  const original=actualizarIndicadorGuardado;
  actualizarIndicadorGuardado=function(estado){
    _estadoGuardadoRegistro={estado:estado||'guardado',en:Date.now()};
    try{original(estado);}finally{try{pintarEstadoBarraRegistro();}catch(_){/* sin barra */}}
  };
})();

function mostrarToastReporte(texto){
  let el=document.getElementById('reporte-toast');
  if(!el){
    el=document.createElement('div');
    el.id='reporte-toast';
    el.className='reporte-toast';
    document.body.appendChild(el);
  }
  el.textContent=texto;
  el.classList.add('visible');
  setTimeout(()=>el.classList.remove('visible'),1800);
}

/* Datos imposibles de un cuadro (bloquean «Finalizar»; el avance se sigue guardando). Puro sobre el cuadro y el reporte.
   Antes se finalizaban paradas de 5 000 min, minutos o producción negativos, cuadros de 07:00 a 07:00 (24 h) y cumplimientos de millones de %. */
function datosImposiblesCuadro(q,reporte){
  const r=[];
  if(!q)return r;
  const negativo=v=>v!==''&&v!==null&&v!==undefined&&Number(v)<0;
  const p=q.produccion||{};
  [['programada','la producción programada'],['efectiva','la producción efectiva'],['sopladas','las botellas sopladas'],['calidad','las botellas de calidad'],['paletas','las paletas']]
    .forEach(([k,t])=>{if(negativo(p[k]))r.push(t+' no puede ser negativa');});
  const paradas=[...(q.paradasProgramadas||[]),...(q.paradasNoProgramadas||[])].filter(x=>x&&!x.eliminada);
  if(paradas.some(x=>negativo(x.tiempoMin)))r.push('una parada tiene minutos negativos');
  if((q.mermas||[]).some(m=>m&&(negativo(m.peso)||negativo(m.unidades)||negativo(m.kg)||negativo(m.pesoIngresadoKg))))r.push('una merma tiene valores negativos');
  if(q.horaInicio&&q.horaFin){
    if(q.horaInicio===q.horaFin)r.push('la hora de inicio y la de fin son iguales');
    else{
      const durMin=Math.round(num(calcularHorasTurno(q.horaInicio,q.horaFin))*60);
      let bloqueMin=0;
      try{
        let cfg=null;try{cfg=typeof window.glacialConfigIndicadores==='function'?(window.glacialConfigIndicadores()||{}).bloques:null;}catch(_){cfg=null;}
        const b=GlacialIndicadores.horarioBloque(reporte&&reporte.fecha,reporte&&reporte.turno,cfg);
        if(b){
          let ini=b.inicio;
          /* 05/12/2026: desde las 19:00 todo es NOCHE (corte de las 19:00). B7L y C20L arrancan la noche a las 19:00 aunque el bloque
             general diga 21:00: la noche válida va desde el fin de Día + Intermedio. Antes bloqueaba 19:00–07:00 (12 h > 10 h). */
          if(b.bloque==='noche'){const d=GlacialIndicadores.horarioBloque(reporte.fecha,'DÍA',cfg);if(d&&d.fin<ini)ini=d.fin;}
          bloqueMin=Math.round((b.fin-ini)/60000);
          // Horario propio de la línea (Planificación › Horarios), si es más largo.
          const H=window.glacialPlanificacion&&window.glacialPlanificacion.horarios;
          const rl=H&&typeof H.resolver==='function'&&reporte&&reporte.linea?H.resolver(reporte.linea,reporte.fecha,reporte.turno):null;
          if(rl&&rl.duracionMin>bloqueMin)bloqueMin=Math.round(rl.duracionMin);
        }
      }catch(_){bloqueMin=0;}
      if(bloqueMin>0&&durMin>bloqueMin+60)r.push(`el cuadro dura ${Math.round(durMin/6)/10} h y el turno tiene ${Math.round(bloqueMin/6)/10} h: revisa las horas`);
      const minParadas=paradas.reduce((a,x)=>a+Math.max(0,num(x.tiempoMin)),0);
      if(durMin>0&&minParadas>durMin)r.push(`las paradas suman ${minParadas} min y el cuadro dura ${durMin} min`);
      // Producción imposible: más del DOBLE de lo que la línea puede hacer en ese tiempo a su velocidad estándar (con los datos reales,
      // entre 1,5 y 2 veces aparecen horas mal puestas o velocidades que cambiaron: no se bloquea; desde 2 veces son errores claros).
      const nominal=num(q.ratioNominal),ef=num(p.efectiva);
      if(nominal>0&&durMin>0&&ef>nominal*(durMin/60)*2)r.push(`la producción efectiva (${Math.round(ef).toLocaleString('es-PE')}) es más del doble de lo que la línea puede hacer en ${Math.round(durMin/6)/10} h a su velocidad estándar: revisa la producción o las horas`);
    }
  }
  // Efectiva un poco mayor que sopladas es frecuente (el contador de la sopladora y Paletas no cortan igual): solo se bloquea si la pasa en más de 50 %.
  if(GlacialIndicadores.LINEAS_CON_SOPLADAS&&GlacialIndicadores.LINEAS_CON_SOPLADAS.includes(reporte&&reporte.linea)&&num(p.sopladas)>0&&num(p.efectiva)>num(p.sopladas)*1.5)
    r.push(`la producción efectiva (${Math.round(num(p.efectiva)).toLocaleString('es-PE')}) es mucho mayor que las botellas sopladas (${Math.round(num(p.sopladas)).toLocaleString('es-PE')}): revisa las sopladas`);
  return r;
}

function validarReporteParaFinalizar(){
  const faltan=[];
  normalizarCuadros(draft);
  const usados=(draft.cuadros||[]).filter(q=>
    q.marca || q.presentacion || q.horaInicio || q.horaFin ||
    num(q.produccion?.programada)>0 || num(q.produccion?.efectiva)>0
  );

  if(!usados.length) faltan.push('Al menos un cuadro de producción');
  usados.forEach((q,i)=>{
    // Número real del cuadro (antes se numeraba por posición entre los usados: con el cuadro 1 vacío, el 3 salía como «Producción 1»).
    const n=num(q.numero)||((draft.cuadros||[]).indexOf(q)+1)||i+1;
    if(!q.marca) faltan.push(`Producción ${n}: marca`);
    if(!q.presentacion) faltan.push(`Producción ${n}: presentación`);
    if(!q.horaInicio) faltan.push(`Producción ${n}: hora inicio`);
    if(!q.horaFin) faltan.push(`Producción ${n}: hora fin`);
    if(GlacialIndicadores.faltaSopladas(draft.linea,q)) faltan.push(`Producción ${n}: botellas sopladas`);
    datosImposiblesCuadro(q,draft).forEach(t=>faltan.push(`Producción ${n}: ${t}`));
    if(q.marca){ const rep=repetidoEnTurnoTexto(q); if(rep) faltan.push(`Producción ${n}: ${rep}`); }
    // Paradas por «Falla de máquina»: el equipo es obligatorio (la lista «Falta para finalizar» lo muestra; no se bloquea el guardado en tiempo real).
    // Causa y motivo del catálogo (el detalle es obligatorio en «Otro»).
    if(window.glacialMotivosParada) (q.paradasNoProgramadas || []).forEach(p => {
      if(p && !p.auto && !p.eliminada && num(p.tiempoMin) > 0 && registroCatalogoActivo(p)){
        const err = window.glacialMotivosParada.validar(p.causa, p.motivoCat, p.detalle);
        if(err) faltan.push(`Producción ${n}: parada no programada (${err.replace(/\.$/, '')})`);
      }
    });
    if(window.glacialEquipos) (q.paradasNoProgramadas || []).forEach(p => {
      if(p && !p.auto && !p.eliminada && num(p.tiempoMin) > 0 && window.glacialEquipos.esFalla(p.causa) && window.glacialEquipos.validarTexto(p.equipo))
        faltan.push(`Producción ${n}: equipo de una parada por Falla de máquina`);
    });
  });

  /*
     PERSONAL DEL TURNO VARIABLE:
     Las posiciones son puestos disponibles de la línea, no una dotación
     obligatoria. Por eso las filas sin trabajador pueden quedar vacías.
  */
  const personalRegistrado=(draft.personal||[]).filter(p=>
    String(p?.nombre||'').trim()
  );

  // No agregar "Personal del turno" a faltantes por posiciones vacías.
  // Se conservan y guardan únicamente los trabajadores realmente registrados.
  // Observaciones generales es un campo OPCIONAL.
  // Un reporte puede finalizar correctamente aunque no tenga observaciones.

  // Stretch film (todas las líneas, una vez por reporte) y CO2 / concentrado (PET2 con gas o saborizada): obligatorios (06e, 30/11/2026).
  if(window.glacialRegistroInsumos){
    try{window.glacialRegistroInsumos.faltantes(draft,usados.map((q,i)=>({q,n:num(q.numero)||((draft.cuadros||[]).indexOf(q)+1)||i+1}))).forEach(t=>faltan.push(t));}catch(_){/* informativo */}
  }

  const evidencias=(draft.evidenciasPT||[]);
  if(!evidencias.length) faltan.push('Fotografía de Hoja de Producto Terminado');

  return [...new Set(faltan)];
}

/* =========================================================
   LO QUE FALTA PARA FINALIZAR, EN LA PÁGINA (punto 4 · parte 2)
   Cada faltante es un enlace: abre la pestaña de esa producción, lleva al campo y lo resalta. Sin ventanas emergentes.
   ========================================================= */
function destinoFaltanteRegistro(texto){
  const t=String(texto||'');
  const m=/^Producción (\d+): (.*)$/.exec(t);
  if(!m){
    if(/Fotograf/i.test(t))return {tipo:'fotos'};
    if(/^Stretch film/i.test(t))return {tipo:'stretch'};
    return {tipo:'general'};
  }
  const n=Number(m[1]),r=m[2].toLowerCase();
  const idx=(draft&&Array.isArray(draft.cuadros)?draft.cuadros.findIndex(q=>num(q&&q.numero)===n):-1);
  const i=idx>=0?idx:n-1;
  const campo=/^marca/.test(r)?'marca':/^presentaci/.test(r)?'presentacion':/hora inicio/.test(r)?'horaInicio':/hora fin/.test(r)?'horaFin':
    /sopladas/.test(r)?'produccion.sopladas':/efectiva|producci[oó]n efectiva/.test(r)?'produccion.efectiva':/parada|equipo/.test(r)?'paradas':
    /^co2/.test(r)?'co2Kg':/^concentrado/.test(r)?'concentradoUnd':'';
  return {tipo:'cuadro',i,campo};
}
function irAFaltanteRegistro(texto){
  const marcado=aplicarIrAFaltanteRegistro(texto);
  // Si un guardado o una actualización vuelve a dibujar el formulario justo después, el campo se reemplaza: se vuelve a llevar a él.
  [450,1100].forEach(ms=>setTimeout(()=>{const m=marcado&&marcado.isConnected;if(!m)aplicarIrAFaltanteRegistro(texto,true);},ms));
}
function aplicarIrAFaltanteRegistro(texto,sinDesplazar){
  const d=destinoFaltanteRegistro(texto);
  let el=null;
  if(d.tipo==='cuadro'){
    if(typeof seleccionarCuadroRegistro==='function')seleccionarCuadroRegistro(d.i);
    const card=document.getElementById('reg-cuadro-'+d.i);
    if(card){
      if(d.campo==='paradas'){
        el=[...card.querySelectorAll('h3,h4,strong,.panel-head')].find(x=>/no programadas/i.test(x.textContent||''))||card;
      }else if(d.campo){
        el=card.querySelector(`[onchange*="'${d.campo}'"],[oninput*="'${d.campo}'"]`);
      }
      el=el||card;
    }
  }else if(d.tipo==='stretch'){
    el=document.getElementById('f_stretch_2kg')&&String(document.getElementById('f_stretch_2kg').value).trim()!==''?document.getElementById('f_stretch_17kg'):document.getElementById('f_stretch_2kg');
    el=el||document.getElementById('reg-stretch');
  }else if(d.tipo==='fotos'){
    el=[...document.querySelectorAll('h3,h4')].find(x=>/Producto Terminado/i.test(x.textContent||''));
  }else{
    el=document.querySelector('.reg-tabs-cuadros')||document.querySelector('.reporte-cierre-panel');
  }
  if(!el)return null;
  const plegada=el.closest&&el.closest('.reg-plegable.reg-cerrado');
  if(plegada){plegada.querySelector(':scope > .panel-head')?.click();}
  try{el.scrollIntoView({behavior:sinDesplazar?'auto':'smooth',block:'center'});}catch(_){el.scrollIntoView();}
  const marcar=el.closest&&(el.closest('.field-sm')||el.closest('.panel'))||el;
  marcar.classList.add('reg-resaltar');setTimeout(()=>marcar.classList.remove('reg-resaltar'),2600);
  if(/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName))setTimeout(()=>{try{el.focus({preventScroll:true});}catch(_){el.focus();}},sinDesplazar?0:350);
  return marcar;
}
window.irAFaltanteRegistro=irAFaltanteRegistro;
/* Cuántos faltantes tiene cada producción (para marcar su pestaña). */
function faltantesPorCuadroRegistro(faltan){
  const out={};
  (faltan||[]).forEach(t=>{const d=destinoFaltanteRegistro(t);if(d.tipo==='cuadro')out[d.i]=(out[d.i]||0)+1;});
  return out;
}

/* Trazabilidad (06/11/2026): producciones con producción y SIN lotes de insumo marcados. Solo AVISA (no impide finalizar): sin lotes, esa producción no se
   podrá rastrear en el informe de trazabilidad ni llenará las columnas de lotes del Control de proceso. Solo si el panel de lotes está cargado (92). */
function cuadrosSinLotesInsumo(lista){
  if(typeof window==='undefined'||typeof window.lotesCuadroHtml!=='function')return [];
  return (lista||[]).map((q,i)=>({q,n:num(q&&q.numero)||i+1}))
    .filter(({q})=>q&&String(q.marca||'').trim()&&num(q.produccion?.efectiva)>0&&!(Array.isArray(q.lotesInsumo)&&q.lotesInsumo.length))
    .map(({q,n})=>`Producción ${n} · ${q.marca}`);
}

/* Trazabilidad (13/11/2026, punto 4): cajas/bobinas EN USO en la línea del reporte. Solo avisa: si se acabaron, se registra su peso final
   («Lotes de insumo usados» › «Registrar peso final»; 0 = consumida); si siguen en la máquina, quedan en uso para el turno siguiente. */
function unidadesEnUsoReporte(){
  if(typeof window==='undefined'||typeof window.lotesEnUsoLinea!=='function'||!draft)return [];
  const L=window.GlacialLotesEnCuadro,lista=window.lotesEnUsoLinea(draft.linea)||[];
  return lista.map(x=>L&&L.textoEnUso?L.textoEnUso(Object.assign({},x,{linea:''})):x.unidadId);
}

function renderEstadoCierreReporte(){
  if(typeof window!=='undefined'&&window.glacialReporteEliminado&&window.glacialReporteEliminado.activo())return window.glacialReporteEliminado.cierreHtml();
  const estado=draft?.estadoRegistro || 'EN_REGISTRO';
  const bloqueado=estado==='FINALIZADO';
  const faltan=bloqueado ? [] : validarReporteParaFinalizar();
  const etiqueta=estado==='REABIERTO'?'REABIERTO PARA CORRECCIÓN':
    bloqueado?'FINALIZADO':'EN REGISTRO';
  const clase=estado==='REABIERTO'?'reabierto':bloqueado?'finalizado':'registro';

  return `
    <div class="reporte-cierre-panel ${clase}">
      <div class="reporte-cierre-info">
        <div class="reporte-cierre-titulo">ESTADO DEL REPORTE · ${etiqueta}</div>
        <div id="reporte-sync-status" class="reporte-sync-status ${!bloqueado&&reporteNuevoSinTocar()?'pendiente':'guardado'}">
          ${bloqueado?'🔒 Reporte bloqueado':reporteNuevoSinTocar()?'○ Aún no se crea: se guarda cuando escribas algo':'✓ Guardado en tiempo real'}
        </div>
        ${(()=>{const fin=bloqueado||reporteExisteEnServidor(draft)?null:reporteFinalizadoDelTurno(draft);return fin
          ?`<div class="reporte-faltantes reporte-aviso-finalizado" style="background:#fff7e6;border-color:#f5c26b;color:#8a4b00">⚠ El reporte de ${escaparHtml(draft.linea)} · ${escaparHtml(draft.fecha)} · ${escaparHtml(draft.turno)} ya fue <b>FINALIZADO</b>${fin.finalizadoPor?' por '+escaparHtml(fin.finalizadoPor):''}. Este formulario no se guarda mientras no escribas nada. Úsalo solo si hubo otra marca que no está en ese reporte; para corregir el finalizado, ábrelo desde el Historial.</div>`:'';})()}
        ${avisosTurnoReporteHtml()}
        ${!bloqueado && faltan.length
          ? `<div class="reporte-faltantes" id="reporte-faltantes"><b>Falta para finalizar (${faltan.length}):</b> ${faltan.map(t=>`<button type="button" class="reg-falta" data-no-autosave data-falta="${escaparHtml(t)}" onclick="irAFaltanteRegistro(this.dataset.falta)">${escaparHtml(t)}</button>`).join(' ')}</div>`
          : !bloqueado
            ? `<div class="reporte-listo">✓ Todos los campos obligatorios están completos.</div>`
            : `<div class="reporte-listo">Finalizado por ${escaparHtml(draft.finalizadoPor||'—')}.</div>`}
        ${(()=>{const sin=bloqueado?[]:cuadrosSinLotesInsumo(draft.cuadros);return sin.length
          ?`<div class="reporte-faltantes reporte-aviso-lotes" style="background:#fff7e6;border-color:#f5c26b;color:#8a4b00">⚠ Sin lotes de insumo marcados: ${sin.map(escaparHtml).join(' · ')}. No impide finalizar, pero esa producción no se podrá rastrear. Márcalos en «Lotes de insumo usados» (o escríbelos a mano).</div>`:'';})()}
        ${(()=>{const uso=bloqueado?[]:unidadesEnUsoReporte();return uso.length
          ?`<div class="reporte-faltantes reporte-aviso-uso" style="background:#eef6fb;border-color:#cfe3ef;color:#0f3a55">ℹ En uso en ${escaparHtml(draft.linea)} sin peso final: ${uso.map(escaparHtml).join(' · ')}. Si se acabó en este turno, registra su peso final en «Lotes de insumo usados» (0 si se terminó). Si sigue en la máquina, déjala en uso.</div>`:'';})()}
      </div>
      <div class="reporte-cierre-acciones">
        ${!bloqueado ? `
          <button class="btn btn-ghost" data-no-autosave onclick="guardarAvanceReporte()">💾 Guardar avance</button>
          ${draft.turno==='DÍA' ? `<button class="btn btn-handoff" data-no-autosave onclick="entregarAIntermedio()">⇄ Entregar a Intermedio</button>` : ''}
          <button class="btn btn-primary" data-no-autosave onclick="finalizarReporteProduccion()" ${faltan.length?'disabled':''}>✓ Finalizar reporte</button>
        ` : usuarioPuedeReabrirReporte() ? `
          <button class="btn btn-warning" data-no-autosave onclick="reabrirReporteProduccion('${draft.id}')">🔓 Reabrir reporte</button>
        ` : ''}
      </div>
    </div>`;
}

/* 25/12/2026 · «Finalizar» a prueba de doble toque. Antes, con dos toques seguidos, el segundo validaba el reporte de siempre y, mientras
   su confirmación estaba abierta, el primero terminaba y dejaba en pantalla un reporte NUEVO vacío (blankRecord): al aceptar, el segundo
   guardaba y finalizaba ese reporte vacío (B7L 24/12: un DÍA 07:00–19:00 con 0 und «finalizado» 2 s después del de Noche).
   Ahora: un solo «Finalizar» a la vez, el reporte que se finaliza es el que se confirmó (si cambió en pantalla, se cancela) y se vuelve
   a validar justo antes de guardar. */
var _finalizandoReporte=false;
function botonFinalizarOcupado(ocupado){
  try{
    document.querySelectorAll('button[onclick^="finalizarReporteProduccion"]').forEach(b=>{
      if(ocupado){ b.dataset.textoAntes=b.dataset.textoAntes||b.textContent; b.disabled=true; b.textContent='⏳ Finalizando…'; }
      else if(b.dataset.textoAntes){ b.textContent=b.dataset.textoAntes; delete b.dataset.textoAntes; }
    });
  }catch(_){ /* sin pantalla */ }
}
async function finalizarReporteProduccion(){
  if(_finalizandoReporte) return;                      // ya hay un «Finalizar» en curso (doble toque)
  if(!draft || reporteEstaBloqueado()) return;
  if(!puedeEscribirRegistro()){
    alert('Estás en modo VISUALIZAR (solo consulta): no se puede finalizar el reporte.\n\nCambia a modo TRABAJAR para finalizarlo.');
    return;
  }
  const faltan=validarReporteParaFinalizar();
  if(faltan.length){
    // Sin ventana emergente: se lleva al primer dato que falta y la lista queda a la vista con enlaces a cada uno.
    mostrarToastReporte('Faltan '+faltan.length+' dato'+(faltan.length===1?'':'s')+' para finalizar.');
    renderFormTab();
    irAFaltanteRegistro(faltan[0]);
    return;
  }
  const sinLotes=cuadrosSinLotesInsumo(draft.cuadros);
  const enUso=unidadesEnUsoReporte();
  const avisoLotes=(sinLotes.length?`\n\n⚠ Sin lotes de insumo marcados (no se podrán rastrear):\n• ${sinLotes.join('\n• ')}\n\nSi los usaste, cancela y márcalos en «Lotes de insumo usados».`:'')+
    (enUso.length?`\n\nℹ En uso sin peso final:\n• ${enUso.join('\n• ')}\n\nSi se acabó en este turno, cancela y registra su peso final (0 si se terminó). Si sigue en la máquina, continúa.`:'');
  const cruce=typeof turnoCruzadoReporte==='function'?turnoCruzadoReporte(draft):null;
  const avisoTurno=cruce?`\n\n⚠ Este reporte dice turno ${draft.turno}, pero sus producciones son de ${cruce.rango} (horario de ${cruce.sugerido==='DÍA'?'Día':'Noche'}). Si es del turno ${cruce.sugerido}, cancela y pulsa «Cambiar a turno ${cruce.sugerido}».`:'';
  const objetivo=draft;
  _finalizandoReporte=true;
  botonFinalizarOcupado(true);
  let confirmado=false;
  try{ confirmado=confirm(`¿Finalizar reporte ${draft.linea} — ${draft.turno}?\n\nDespués de finalizar quedará bloqueado y solo un usuario con permiso podrá reabrirlo.${avisoTurno}${avisoLotes}`); }
  catch(_){ confirmado=false; }
  // Mientras la confirmación estaba abierta, el reporte en pantalla cambió (otro «Finalizar», otra línea, otro turno): no se finaliza nada.
  if(!confirmado || draft!==objetivo || reporteEstaBloqueado() || validarReporteParaFinalizar().length){
    _finalizandoReporte=false;
    botonFinalizarOcupado(false);
    if(confirmado && draft===objetivo && !reporteEstaBloqueado()) renderFormTab();
    return;
  }

  guardandoRegistro=true;
  asegurarIdReporte();
  try{
    const pendientes=(draft.evidenciasPT||[]).filter(e=>e && !e.url);
    if(pendientes.length){
      actualizarIndicadorGuardado('guardando');
      draft.evidenciasPT=await subirEvidenciasPT(draft.id);
    }

    // Antes de cerrar se guarda el avance con la mezcla de cambios: si otro supervisor escribió algo en los últimos segundos, no se pierde.
    if(_autosaveReporteTimer){ clearTimeout(_autosaveReporteTimer); _autosaveReporteTimer=null; }
    let previo=await guardarAvanceReporte({silencioso:true});
    if(previo===null && _autosaveReporteGuardando){ await new Promise(r=>setTimeout(r,1200)); previo=await guardarAvanceReporte({silencioso:true}); }
    if(reporteEstaBloqueado()) return;                 // otra persona ya lo finalizó: se muestra su versión
    if(previo===false) throw new Error('No se pudo guardar el avance antes de finalizar. No se perdió nada: inténtalo de nuevo en un momento.');
    // Se vuelve a revisar justo antes de cerrar: un reporte sin datos nunca queda FINALIZADO.
    const faltanAhora=validarReporteParaFinalizar();
    if(faltanAhora.length){ mostrarToastReporte('Faltan '+faltanAhora.length+' dato'+(faltanAhora.length===1?'':'s')+' para finalizar.'); renderFormTab(); return; }

    const antesFinalizar={estadoRegistro:draft.estadoRegistro,finalizadoEn:draft.finalizadoEn,finalizadoPor:draft.finalizadoPor,actualizadoEn:draft.actualizadoEn,
      actualizadoPor:draft.actualizadoPor,auditoria:Array.isArray(draft.auditoria)?draft.auditoria.slice():draft.auditoria};
    const ahora=Date.now();
    draft.estadoRegistro='FINALIZADO';
    draft.finalizadoEn=ahora;
    draft.finalizadoPor=state.user?.nombre || '';
    draft.actualizadoEn=ahora;
    draft.actualizadoPor=state.user?.nombre || '';
    draft.auditoria=Array.isArray(draft.auditoria)?draft.auditoria:[];
    draft.auditoria.push({accion:'FINALIZADO',fecha:ahora,usuario:draft.finalizadoPor});

    const limpio=copiaReporteParaFirestore(draft);
    if(typeof saveRecordCollaborative==='function'){
      await saveRecordCollaborative(limpio);
    }else{
      const records=loadRecords().slice();
      const idx=records.findIndex(r=>r.id===draft.id);
      if(idx>=0) records[idx]=limpio; else records.push(limpio);
      if(await saveRecords(records)===false){
        // El servidor no lo guardó: el reporte vuelve a quedar abierto y con todo lo que había (no se vacía el formulario ni se bloquea).
        Object.assign(draft,antesFinalizar);
        throw new Error('El servidor no guardó el cierre del reporte. No se perdió nada: inténtalo de nuevo en un momento.');
      }
    }

    fijarBaseReporte(limpio);
    // El borrador de este turno ya no sirve: si quedara, al volver a abrir la línea traería la versión de antes de finalizar.
    if(typeof eliminarBorradorNuevoRegistro==='function'){
      try{ eliminarBorradorNuevoRegistro(draft.linea,{fecha:draft.fecha,turno:draft.turno}); }catch(_){ /* sin borradores */ }
    }

    // Cerrar el turno: las pausas REALES que sigan abiertas (p. ej. un refrigerio olvidado) se cierran al fin del turno y quedan registradas
    // (24b-pausas-sin-cerrar.js). Si falla, no bloquea el cierre del reporte.
    if(window.glacialPausas){
      window.glacialPausas.cerrarAlCerrarTurno({linea:draft.linea,fecha:draft.fecha,turno:draft.turno})
        .catch(e=>console.warn('GLACIAL · no se pudieron cerrar las pausas abiertas del turno:',e&&e.message||e));
    }

    liberarPreviewsEvidenciasPT(draft.evidenciasPT||[]);
    state.currentTab='historial';
    draft=blankRecord(state.currentLine);
    renderMain();
  }catch(error){
    console.error('Error finalizando reporte:',error);
    alert('No se pudo finalizar el reporte.\n\n'+(error?.message||error));
    renderFormTab();
  }finally{
    guardandoRegistro=false;
    _finalizandoReporte=false;
    botonFinalizarOcupado(false);
  }
}

async function reabrirReporteProduccion(id){
  if(!usuarioPuedeReabrirReporte()){
    alert('No tienes permiso para reabrir reportes finalizados.');
    return;
  }
  if(!puedeEscribirRegistro()){
    alert('Estás en modo VISUALIZAR (solo consulta): no se puede reabrir el reporte.');
    return;
  }
  const records=loadRecords().slice();
  const idx=records.findIndex(r=>r.id===id);
  if(idx<0) return;
  if(records[idx].estadoRegistro!=='FINALIZADO') return;
  if(!confirm('¿Reabrir este reporte para corrección?')) return;

  // Copia: antes se modificaba el reporte dentro de la lista en memoria y, si el servidor rechazaba, quedaba «reabierto» igual.
  const r=JSON.parse(JSON.stringify(records[idx]));
  const ahora=Date.now();
  r.estadoRegistro='REABIERTO';
  r.reabiertoEn=ahora;
  r.reabiertoPor=state.user?.nombre || '';
  r.actualizadoEn=ahora;
  r.actualizadoPor=r.reabiertoPor;
  r.versionReporte=num(r.versionReporte)+1;
  r.auditoria=Array.isArray(r.auditoria)?r.auditoria:[];
  r.auditoria.push({accion:'REABIERTO',fecha:ahora,usuario:r.reabiertoPor});
  records[idx]=r;
  if(await saveRecords(records)===false){
    alert('No se pudo reabrir el reporte: el servidor no lo guardó. Sigue finalizado; inténtalo de nuevo en un momento.');
    return;
  }

  draft=JSON.parse(JSON.stringify(r));
  fijarBaseReporte(r);
  state.currentLine=r.linea;
  state.currentTab='nuevo';
  renderMain();
}

/* 04/12/2026 · Quien puede corregir reportes (permiso «Reabrir reportes de producción», p. ej. la Asistente de Producción) también puede
   editar uno que sigue EN REGISTRO desde el Historial, sin esperar a que el supervisor lo finalice. Antes solo había «Continuar» para los
   REABIERTOS y 🔓 para los FINALIZADOS: un reporte que el supervisor no cerró no se podía corregir. Quien lo registró también puede. */
function usuarioPuedeEditarReporteAbierto(r){
  if(!state.user || !r || r.estadoRegistro==='FINALIZADO') return false;
  if(usuarioPuedeReabrirReporte()) return true;
  const yo=String(state.user.nombre||'').trim().toLowerCase();
  return !!yo && String(r.registradoPor||'').trim().toLowerCase()===yo;
}

/* 04/12/2026 · Corrección desde la previsualización del Reporte diario (Asistente › Historial › Reportes): quien puede editar un reporte
   que sigue abierto corrige ahí mismo los números de una producción, con motivo, sin abrir el formulario. Lo que se corrige a mano deja de
   ser automático: la PT que venía de Paletas queda escrita a mano (el autollenado ya no la pisa y el formulario ofrece «Usar» lo de Paletas),
   lo mismo la programada y las horas. Queda en la auditoría del reporte con quién, cuándo, antes/después y motivo. */
const CAMPOS_CORRECCION_CUADRO={
  efectiva:{ruta:['produccion','efectiva'],etiqueta:'Producción efectiva (PT)',num:true},
  programada:{ruta:['produccion','programada'],etiqueta:'Producción programada',num:true},
  sopladas:{ruta:['produccion','sopladas'],etiqueta:'Botellas sopladas',num:true},
  calidad:{ruta:['produccion','calidad'],etiqueta:'Botellas calidad',num:true},
  horaInicio:{ruta:['horaInicio'],etiqueta:'Hora de inicio',hora:true},
  horaFin:{ruta:['horaFin'],etiqueta:'Hora de fin',hora:true}
};
async function corregirCuadroReporteAbierto(id,indice,cambios,motivo){
  const lista=loadRecords().slice();
  const idx=lista.findIndex(r=>r && r.id===id);
  if(idx<0) throw new Error('No se encontró el reporte (quizá lo eliminaron).');
  const original=lista[idx];
  if(original.estadoRegistro==='FINALIZADO') throw new Error('El reporte ya está FINALIZADO: para corregirlo hay que reabrirlo (🔓 en el Historial).');
  if(!usuarioPuedeEditarReporteAbierto(original)) throw new Error('No tienes permiso para corregir este reporte.');
  if(!puedeEscribirRegistro()) throw new Error('Estás en modo VISUALIZAR (solo consulta): cambia a modo TRABAJAR para corregir.');
  const mot=String(motivo||'').trim();
  if(mot.length<5) throw new Error('Escribe el motivo de la corrección (mínimo 5 caracteres).');
  const r=JSON.parse(JSON.stringify(original));
  const cs=normalizarCuadros(r);
  const q=cs[indice];
  if(!q || !String(q.marca||'').trim()) throw new Error('No se encontró esa producción en el reporte.');
  if(q.estadoCuadro==='FINALIZADO') throw new Error('Esa producción ya está finalizada en el reporte.');
  q.produccion=q.produccion||{};
  const detalle=[];
  Object.keys(cambios||{}).forEach(k=>{
    const def=CAMPOS_CORRECCION_CUADRO[k]; if(!def) return;
    let v=cambios[k];
    if(def.num){ v=Number(v); if(!Number.isFinite(v) || v<0) throw new Error(def.etiqueta+': escribe un número válido (0 o más).'); v=Math.round(v*100)/100; }
    if(def.hora){ v=String(v||'').trim(); if(v && !/^([01]?\d|2[0-3]):[0-5]\d$/.test(v)) throw new Error(def.etiqueta+': usa el formato HH:MM.'); if(v.length===4) v='0'+v; }
    const obj=def.ruta.length===2?q[def.ruta[0]]:q, clave=def.ruta[def.ruta.length-1];
    const antes=obj[clave];
    if(def.num ? num(antes)===v : String(antes||'')===v) return;
    obj[clave]=v;
    detalle.push({campo:def.etiqueta,antes:antes===undefined?null:antes,despues:v});
    // Lo corregido a mano deja de ser automático (el autollenado ya no lo pisa; el formulario ofrece «Usar» lo del origen).
    if(k==='efectiva' && q.autoPaletas){ q.autoPaletasDisponible=num(q.autoPaletas.total); delete q.autoPaletas; }
    if(k==='programada' && q.autoProgramada){ q.autoProgramadaDisponible=num(q.autoProgramada.total); delete q.autoProgramada; }
    if((k==='horaInicio'||k==='horaFin') && q.autoHoras){ q.autoHoras=Object.assign({},q.autoHoras); delete q.autoHoras[k==='horaInicio'?'inicio':'fin']; }
  });
  if(!detalle.length) return {cambios:0};
  // Los campos de arriba del reporte repiten la producción 1 (syncLegacyFromCuadro1).
  if(indice===0){ r.horaInicio=q.horaInicio; r.horaFin=q.horaFin; r.produccion=Object.assign({},r.produccion||{},q.produccion); }
  const ahora=Date.now(), quien=state.user?.nombre||'';
  r.versionReporte=num(r.versionReporte)+1;
  r.actualizadoEn=ahora; r.actualizadoPor=quien;
  r.auditoria=Array.isArray(r.auditoria)?r.auditoria:[];
  r.auditoria.push({accion:'CORRECCION_ASISTENTE',fecha:ahora,usuario:quien,produccion:indice+1,marca:q.marca||'',motivo:mot,cambios:detalle});
  const limpio=copiaReporteParaFirestore(r);
  if(typeof saveRecordCollaborative==='function'){
    await saveRecordCollaborative(limpio);
  }else{
    lista[idx]=limpio;
    if(await saveRecords(lista)===false) throw new Error('El servidor no guardó la corrección. Inténtalo de nuevo en un momento.');
  }
  // Si este mismo reporte está abierto en el formulario de este equipo, se toma la versión corregida.
  if(draft && draft.id===id){ draft=JSON.parse(JSON.stringify(limpio)); fijarBaseReporte(limpio); }
  return {cambios:detalle.length,detalle};
}
if(typeof window!=='undefined'){ window.corregirCuadroReporteAbierto=corregirCuadroReporteAbierto; window.CAMPOS_CORRECCION_CUADRO=CAMPOS_CORRECCION_CUADRO; }

function cargarReporteParaCorreccion(id){
  const r=loadRecords().find(x=>x.id===id);
  if(!r) return;
  if(r.estadoRegistro==='FINALIZADO' && !usuarioPuedeReabrirReporte()) return;
  if(r.estadoRegistro!=='FINALIZADO' && r.estadoRegistro!=='REABIERTO' && !usuarioPuedeEditarReporteAbierto(r)){
    alert('No tienes permiso para editar este reporte.');
    return;
  }
  if(!puedeEscribirRegistro()){
    alert('Estás en modo VISUALIZAR (solo consulta): cambia a modo TRABAJAR para editar el reporte.');
    return;
  }
  draft=JSON.parse(JSON.stringify(r));
  fijarBaseReporte(r);
  state.currentLine=r.linea;
  state.currentTab='nuevo';
  renderMain();
}

function aplicarBloqueoReporteFinalizado(){
  if(!reporteEstaBloqueado()) return;
  const root=document.getElementById('tab-content');
  if(!root) return;
  root.querySelectorAll('input,select,textarea,button').forEach(el=>{
    if(el.closest('.reporte-cierre-panel')) return;
    el.disabled=true;
  });
}


/* =========================================================
   REGLAS DE PREFORMA POR LÍNEA
   PET1: 42.7 / 43.7
   PET2: todas las PET excepto 42.7 / 43.7 / 45.7
   B7L : solo 90 g
   Otras líneas: no usan preforma
   ========================================================= */

function gramajesPreformaPorLinea(linea){
  const gramajesPet=[
    '42.7','43.7','45.7','33.7','21.7',
    '23.7','17.7','15.7','13.8','12.7'
  ];

  if(linea==='PET1') return ['42.7','43.7','21.7'];

  if(linea==='PET2'){
    return gramajesPet.filter(
      g=>!['42.7','43.7','45.7'].includes(g)
    );
  }

  if(linea==='B7L') return ['90'];

  return [];
}

function normalizarGramajePreformaCuadro(q,linea){
  if(!q) return;

  const permitidos=gramajesPreformaPorLinea(linea);

  if(linea==='PET1'){
    if(!permitidos.includes(String(q.gramajePreforma||''))){
      q.gramajePreforma='42.7';
    }
    return;
  }

  if(linea==='B7L'){
    q.gramajePreforma='90';
    return;
  }

  if(linea==='PET2'){
    if(!permitidos.includes(String(q.gramajePreforma||''))){
      q.gramajePreforma='';
    }
    return;
  }

  q.gramajePreforma='';
}

function renderFormTab(){

  if(
    !draft ||
    draft.linea !==
      state.currentLine
  ){

    draft =
      blankRecord(
        state.currentLine
      );

  }


  /*
     Compatibilidad con registros anteriores:
     si no tenían evidenciasPT, se inicializa.
  */
  if(
    !Array.isArray(
      draft.evidenciasPT
    )
  ){

    draft.evidenciasPT = [];

  }

  // Si otro supervisor ya creó un reporte activo para esta misma línea,
  // fecha y grupo de turno, todos entran al MISMO reporte en vez de crear
  // copias independientes.
  if(!draft.id){
    const grupo=grupoTurnoReporte(draft.turno);
    const compartido=loadRecords()
      .filter(r=>r && r.linea===draft.linea && r.fecha===draft.fecha &&
        (r.grupoTurno || grupoTurnoReporte(r.turno))===grupo &&
        r.estadoRegistro!=='FINALIZADO')
      .sort((a,b)=>num(b.actualizadoEn||0)-num(a.actualizadoEn||0))[0];

    if(compartido){
      draft=JSON.parse(JSON.stringify(compartido));
    }
  }

  if(!draft.estadoRegistro) draft.estadoRegistro='EN_REGISTRO';
  if(!Array.isArray(draft.auditoria)) draft.auditoria=[];
  // Base para mezclar cambios: el reporte tal como está ahora en el servidor (al abrirlo desde el Historial, al continuarlo, etc.).
  if(draft.id && !baseReporteDe(draft.id)){
    const enServidor=loadRecords().find(r=>r && r.id===draft.id);
    if(enServidor) fijarBaseReporte(enServidor);
  }
  instalarAutosaveReporte();


  normalizarCuadros(
    draft
  );

  (draft.cuadros||[]).forEach(q=>normalizarGramajePreformaCuadro(q,state.currentLine));


  actualizarTodosCuadros();


  const c =
    document.getElementById(
      'tab-content'
    );


  const d =
    calcDerivedMulti(
      draft
    );


  const cuadros =
    draft.cuadros;


  const line =
    LINES.find(
      l =>
        l.key ===
        state.currentLine
    ) ||
    {
      name:
        state.currentLine,

      ratioDefault:
        0
    };


  instalarEstilosPestanasCuadros();
  const visiblesVista = cuadrosVisiblesRegistro();
  const activoVista = cuadroActivoRegistro();
  const bloqueadoVista = typeof reporteEstaBloqueado === 'function' && reporteEstaBloqueado();

  const cuadroCard =
    (q,i) => {

      const dq =
        calcDerivedCuadro(q, draft.linea);


      const paradaProg =
        (
          q.paradasProgramadas ||
          []
        )
        .reduce(
          (a,p) =>
            a +
            num(
              p.tiempoMin
            ),
          0
        );


      const paradaNoProg =
        (
          q.paradasNoProgramadas ||
          []
        )
        .reduce(
          (a,p) =>
            a +
            num(
              p.tiempoMin
            ),
          0
        );


      const tieneDatos =
        !!(
          q.marca ||
          q.presentacion ||
          q.horaInicio ||
          num(
            q.produccion?.efectiva
          ) > 0
        );


      const marcas =
        MARCAS_POR_LINEA[
          state.currentLine
        ] || [];


      /*
         NUEVO REGISTRO usa el mismo catálogo VISUAL que PALETAS.
         Se conservan los códigos internos (value) para no romper
         ratios, insumos, historial ni registros existentes.
      */
      const presentacionesCatalogo =
        (PRESENTACIONES_POR_LINEA[state.currentLine] || [])
          .map(p=>({
            value:p,
            label:
              typeof nombrePresentacionUI === 'function'
                ? nombrePresentacionUI(state.currentLine,q.marca,p)
                : p
          }));

      const presentacionesPaletas =
        state.currentLine !== 'B7L' &&
        typeof presentacionesUnicasPaletas === 'function'
          ? presentacionesUnicasPaletas(state.currentLine)
          : [];

      /*
         El catálogo visual de Paletas solo cubre PET1/PET2. Para C20L,
         B20L y B7L se usa el catálogo de la línea; antes quedaba vacío
         ("Sin opciones") en los cuadros 2, 3 y 4.
      */
      const presentaciones =
        state.currentLine === 'B7L'
          ? (PRESENTACIONES_POR_LINEA.B7L || [])
              .map(p=>({
                value:p,
                label:p
              }))
          : (
              presentacionesPaletas.length
                ? presentacionesPaletas
                : presentacionesCatalogo
            );


      const optionList =
        arr => {
          const opciones = Array.isArray(arr) ? arr.slice() : [];

          /*
             Si se abre un registro histórico cuyo código ya no forma
             parte del selector canónico de Paletas, se conserva visible
             para no cambiar el dato guardado accidentalmente.
          */
          if(
            q.presentacion &&
            !opciones.some(o=>(o?.value ?? o) === q.presentacion)
          ){
            opciones.unshift({
              value:q.presentacion,
              label:
                typeof nombrePresentacionUI === 'function'
                  ? nombrePresentacionUI(
                      state.currentLine,
                      q.marca,
                      q.presentacion
                    )
                  : q.presentacion
            });
          }

          return opciones.length
            ? opciones.map(o=>{
                const value=o?.value ?? o;
                const label=o?.label ?? (
                  typeof nombrePresentacionUI === 'function'
                    ? nombrePresentacionUI(state.currentLine,q.marca,value)
                    : value
                );

                return `<option
                  value="${value}"
                  ${value === q.presentacion ? 'selected' : ''}
                >
                  ${label}
                </option>`;
              }).join('')
            : `
                <option value="">
                  Sin opciones
                </option>
              `;
        };


      const marcaList =
        arr =>
          arr.length

            ? arr.map(
                o =>
                  `<option
                    value="${o}"
                    ${
                      o === q.marca
                        ? 'selected'
                        : ''
                    }
                  >
                    ${o}
                  </option>`
              ).join('')

            : `
                <option value="">
                  Sin opciones
                </option>
              `;


      const field =
        (
          label,
          type,
          value,
          handler,
          extra=''
        ) =>
          `
            <div class="field-sm">

              <label>
                ${label}
              </label>

              <input
                type="${type}"
                value="${value ?? ''}"
                ${extra}
                oninput="${handler}"
              >

            </div>
          `;


      const readonly =
        `
          readonly
          style="
            background:#f1f3f5;
            font-weight:700;
            color:#243746;
            cursor:not-allowed;
          "
        `;


      return `

        <div
          class="production-card ${q.estadoCuadro==='FINALIZADO'?'cuadro-finalizado':''}"
          data-cuadro-index="${i}"
          id="reg-cuadro-${i}"
          role="tabpanel"
          style="
            ${i===activoVista?'':'display:none;'}
            border:1px solid #D7DBD4;
            border-radius:10px;
            background:#fff;
            overflow:hidden;
            box-shadow:
              0 2px 8px rgba(0,0,0,.05);
            min-width:0;
          "
        >

          <div
            style="
              background:
                linear-gradient(
                  135deg,
                  #0877A6,
                  #14b8c4
                );
              color:#fff;
              padding:12px 14px;
              display:flex;
              justify-content:space-between;
              align-items:center;
            "
          >

            <strong style="font-size:16px;">
              PRODUCCIÓN ${i+1}${q.marca ? ' · ' + escaparHtml(String(q.marca).toUpperCase()) : ''}
            </strong>


            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
              <span
                style="
                  font-size:12px;
                  opacity:.95;
                "
              >
                ${
                  q.estadoCuadro==='FINALIZADO'
                    ? '🔒 FINALIZADO'
                    : tieneDatos
                      ? 'Producción'
                      : 'Sin producción'
                }
              </span>

              ${
                q.estadoCuadro!=='FINALIZADO'
                  ? `<button
                       type="button"
                       data-cuadro-finalizar
                       data-no-autosave
                       onclick="event.stopPropagation();finalizarCuadroProduccion(${i})"
                       style="
                         border:1px solid rgba(255,255,255,.85);
                         background:#fff;
                         color:#065F86;
                         border-radius:6px;
                         padding:7px 10px;
                         font-size:11px;
                         font-weight:800;
                         cursor:pointer;
                         white-space:nowrap;
                       "
                     >✓ FINALIZAR MARCA</button>`
                  : (
                      typeof tienePermiso==='function' &&
                      tienePermiso('reabrirProduccion')
                        ? `<button
                             type="button"
                             data-cuadro-reabrir
                             data-no-autosave
                             onclick="event.stopPropagation();reabrirCuadroProduccion(${i})"
                             style="
                               border:1px solid rgba(255,255,255,.9);
                               background:#fff;
                               color:#065F86;
                               border-radius:6px;
                               padding:7px 10px;
                               font-size:11px;
                               font-weight:800;
                               cursor:pointer;
                               white-space:nowrap;
                             "
                           >↻ REABRIR PRODUCCIÓN</button>`
                        : ''
                    )
              }
            </div>

          </div>


          <div style="padding:12px;">

            ${q.estadoCuadro==='FINALIZADO'
              ? `<div class="cuadro-cierre-mini"><span>🔒 Marca cerrada por ${escaparHtml(q.finalizadoPor||'—')}</span></div>`
              : ''}

            ${q.estadoCuadro==='FINALIZADO' && window.glacialPaletasAReporte && window.glacialPaletasAReporte.htmlCuadro
              ? window.glacialPaletasAReporte.htmlCuadro(draft,i) : ''}

            ${i>0 && i===visiblesVista-1 && q.estadoCuadro!=='FINALIZADO' && !bloqueadoVista
              ? `<div style="text-align:right;margin:-6px 0 2px;"><button type="button" class="reg-quitar-marca" data-no-autosave
                   onclick="quitarMarcaRegistro(${i})" title="Solo si todavía no tiene producción ni paradas">✕ Quitar esta producción</button></div>`
              : ''}

            <div class="grid grid-2">

              <div class="field-sm">

                <label>
                  Marca
                </label>

                <select
                  onchange="
                    updateCuadroField(
                      ${i},
                      'marca',
                      this.value
                    )
                  "
                >

                  <option value="">
                    Seleccione...
                  </option>

                  ${marcaList(marcas)}

                </select>

              </div>


              <div class="field-sm">

                <label>
                  Presentación
                </label>

                <select
                  onchange="
                    updateCuadroField(
                      ${i},
                      'presentacion',
                      this.value
                    )
                  "
                >

                  <option value="">
                    Seleccione...
                  </option>

                  ${optionList(presentaciones)}

                </select>

              </div>


              <div class="field-sm">

                <label>
                  Lote
                </label>

                <input
                  type="text"
                  value="${q.lote||''}"
                  ${readonly}
                >

              </div>


              ${
                ['PET1','PET2','B7L'].includes(state.currentLine)
                  ? `
              <div class="field-sm">

                <label for="gramaje_preforma_${i}">
                  Gramaje preforma (g)
                </label>

                <select
                  id="gramaje_preforma_${i}"
                  name="gramaje_preforma_${i}"
                  class="gramaje-preforma-select"
                  style="
                    width:100%;
                    min-height:38px;
                    display:block;
                    cursor:pointer;
                  "
                  onchange="
                    updateCuadroField(
                      ${i},
                      'gramajePreforma',
                      this.value
                    )
                  "
                >

                  ${
                    state.currentLine==='PET2'
                      ? `<option value="">Seleccione...</option>`
                      : ''
                  }

                  ${
                    gramajesPreformaPorLinea(state.currentLine)
                      .map(
                        g=>`
                          <option
                            value="${g}"
                            ${
                              String(q.gramajePreforma ?? '')===g
                                ? 'selected'
                                : ''
                            }
                          >
                            ${g} g
                          </option>
                        `
                      )
                      .join('')
                  }

                </select>

              </div>
                  `
                  : ''
              }

              <div class="field-sm">

                <label>
                  Hora inicio
                </label>

                <input
                  type="time"
                  value="${q.horaInicio||''}"
                  onchange="
                    updateCuadroField(
                      ${i},
                      'horaInicio',
                      this.value
                    )
                  "
                >

              </div>


              <div class="field-sm">

                <label>
                  Hora fin
                </label>

                <input
                  type="time"
                  value="${q.horaFin||''}"
                  onchange="
                    updateCuadroField(
                      ${i},
                      'horaFin',
                      this.value
                    )
                  "
                >

              </div>

            </div>


            <div
              style="
                margin:10px 0;
                padding:10px;
                border-radius:8px;
                background:#EEF8FC;
                display:grid;
                grid-template-columns:
                  repeat(3,1fr);
                gap:8px;
                text-align:center;
              "
            >

              <div>

                <small>
                  Ratio nominal
                </small>

                <br>

                <strong>
                  ${
                    num(
                      q.ratioNominal
                    ).toLocaleString(
                      'es-PE'
                    )
                  }
                  BPH
                </strong>

              </div>


              <div>

                <small>
                  Horas turno
                </small>

                <br>

                <strong>
                  ${
                    num(
                      q.horasTurno
                    ).toFixed(2)
                  }
                  h
                </strong>

              </div>


              <div>

                <small>
                  Horas efectivas
                </small>

                <br>

                <strong
                  style="font-size:18px;"
                >
                  ${
                    num(
                      dq.horasEfectivas
                    ).toFixed(2)
                  }
                  h
                </strong>

              </div>

            </div>


            <div
              class="panel"
              style="
                margin:10px 0 0;
                border-left:
                  4px solid #20a86b;
              "
            >

              <div class="panel-head">

                <h4 style="margin:0;">
                  Producción
                </h4>

              </div>


              <div class="panel-body grid grid-2">

                ${
                  field(
                    (
                      draft.linea === 'C20L'
                        ? 'Producción Programada (Caj)'
                        : draft.linea === 'B20L'
                          ? 'Producción Programada (Bid)'
                          : 'Programada (bot)'
                    ) + (
                      /* Autollenado desde la programación (35-autollenado-registro.js) */
                      q.autoProgramada
                        ? ''
                        : (
                            q.autoProgramadaDisponible
                              ? ` <small>Programación: ${Number(q.autoProgramadaDisponible).toLocaleString('es-PE')} <a href="#" class="link-origen" onclick="registroUsarProgramada(${i});return false;">Usar</a></small>`
                              : ''
                          )
                    ),
                    'number',
                    q.produccion.programada,
                    `
                      updateCuadroPath(
                        ${i},
                        'produccion.programada',
                        this.value
                      )
                    `,
                    q.autoProgramada
                      ? `
                        readonly
                        title="Se llena solo desde la programación; corrígela en su origen"
                        style="background:#f1f3f5;font-weight:700;cursor:not-allowed;"
                      `
                      : ''
                  )
                }


                ${
                  field(
                    (
                      draft.linea === 'C20L'
                        ? 'Producción Efectiva (Caj)'
                        : draft.linea === 'B20L'
                          ? 'Producción Efectiva (Bid)'
                          : 'Efectiva (bot)'
                    ) + (
                      /* Autollenado desde Paletas (35-autollenado-registro.js) */
                      q.autoPaletas
                        ? ''
                        : q.autoDuplicadoDe
                          ? ` <small title="Paletas y la programación son totales del producto en el turno: se cargan una sola vez">Mismo producto que la Producción ${q.autoDuplicadoDe}: Paletas se cuenta allí</small>`
                        : (
                            q.autoPaletasDisponible
                              ? ` <small>Paletas: ${Number(q.autoPaletasDisponible).toLocaleString('es-PE')} UND <a href="#" class="link-origen" onclick="registroUsarPaletas(${i});return false;">Usar</a></small>`
                              : ''
                          )
                    ),
                    'number',
                    q.produccion.efectiva,
                    `
                      updateCuadroPathLigero(
                        ${i},
                        'produccion.efectiva',
                        this.value
                      )
                    `,
                    q.autoPaletas
                      ? `
                        readonly
                        title="Se llena solo desde Paletas; corrígelo en su origen"
                        style="background:#f1f3f5;font-weight:700;cursor:not-allowed;"
                      `
                      : `
                      onchange="
                        updateCuadroPath(
                          ${i},
                          'produccion.efectiva',
                          this.value
                        )
                      "
                    `
                  )
                }


                ${
                  draft.linea === 'C20L'
                    ? field(
                        'Cajas Calidad',
                        'number',
                        q.produccion.calidad,
                        `
                          updateCuadroPath(
                            ${i},
                            'produccion.calidad',
                            this.value
                          )
                        `
                      )
                    : field(
                        draft.linea === 'B20L'
                          ? 'Bidones Disponibles'
                          : 'Botellas sopladas',
                        'number',
                        q.produccion.sopladas,
                        `
                          updateCuadroPath(
                            ${i},
                            'produccion.sopladas',
                            this.value
                          )
                        `
                      )
                }


                ${
                  draft.linea === 'B20L'
                    ? field(
                        'Bidones Calidad',
                        'number',
                        q.produccion.calidad,
                        `
                          updateCuadroPath(
                            ${i},
                            'produccion.calidad',
                            this.value
                          )
                        `
                      )
                    : draft.linea !== 'C20L'
                      ? field(
                          'CALIDAD',
                          'number',
                          q.produccion.calidad,
                          `
                            updateCuadroPath(
                              ${i},
                              'produccion.calidad',
                              this.value
                            )
                          `
                        )
                      : ''
                }


                ${
                  ['C20L','B20L'].includes(draft.linea)
                    ? `
                      <div class="field-sm">
                        <label>
                          Ratio Producción Efectiva (${
                            draft.linea === 'C20L' ? 'CPH' : 'BPH'
                          })
                        </label>
                        <input
                          type="text"
                          value="${num(dq.ratioEfectivo).toFixed(0)}"
                          ${readonly}
                        >
                      </div>

                      <div class="field-sm">
                        <label>
                          Producción No Cumplida (${
                            draft.linea === 'C20L' ? 'Caj' : 'Bid'
                          })
                        </label>
                        <input
                          type="text"
                          value="${Math.max(
                            num(q.produccion.programada) -
                            num(q.produccion.efectiva),
                            0
                          ).toFixed(0)}"
                          ${readonly}
                        >
                      </div>
                    `
                    : ''
                }


                ${window.glacialRegistroInsumos?window.glacialRegistroInsumos.htmlCuadro(i,q,draft,q.estadoCuadro==='FINALIZADO'||reporteEstaBloqueado()):''}

                <div class="field-sm">

                  <label>
                    ${
                      ['C20L','B20L'].includes(draft.linea)
                        ? 'Nº de Paletas'
                        : 'Paletas'
                    }
                  </label>

                  <input
                    type="text"
                    id="f_paletas_${i}"
                    value="${
                      q.produccion.paletas ??
                      0
                    }"
                    ${readonly}
                  >

                </div>

              </div>

            </div>


            ${
              /* UNA SOLA PARADA (27/11/2026 · 35p-paradas-unicas.js): el cuadro ya no tiene sus propias tablas de paradas.
                 Muestra las paradas de SU marca (las del formulario único «Agregar paradas», copiadas solas por 35-autollenado, y las que
                 ya estaban escritas aquí) y abre ese formulario con «+ Parada» / «Editar». Las tablas anteriores quedan solo si falta 35p. */
              typeof registroParadasUnicasHtml==='function'
                ? registroParadasUnicasHtml(i,q)
                : `<div class="panel" style="margin:10px 0 0;"><div class="panel-body">${paradasTableCuadro('paradasProgramadas',q.paradasProgramadas,i)}${paradasTableCuadro('paradasNoProgramadas',q.paradasNoProgramadas,i)}</div></div>`
            }


            <div
              class="panel"
              style="margin:10px 0 0;"
            >

              <div class="panel-head">

                <h4 style="margin:0;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap">
                  Mermas
                  ${window.glacialGuia?window.glacialGuia.botonTarea('merma-registro','Guía'):''}
                </h4>

              </div>


              <div class="panel-body">

                ${
                  mermasTableCuadro(
                    q.mermas,
                    q.produccion.efectiva,
                    draft.linea,
                    i
                  )
                }

              </div>

            </div>


            ${
              typeof lotesCuadroHtml === 'function'
                ? lotesCuadroHtml(i)
                : ''
            }


            <div
              class="panel"
              style="margin:10px 0 0;"
            >

              <div class="panel-head">

                <h4 style="margin:0;">
                  Insumos
                </h4>

              </div>


              <div
                class="panel-body"
                style="
                  display:grid;
                  grid-template-columns:
                    repeat(
                      2,
                      minmax(0,1fr)
                    );
                  gap:6px;
                "
              >

                <div class="field-sm">

                  <label>
                    Cajas preformas (auto)
                  </label>

                  <input
                    type="text"
                    value="${
                      q.insumos.cajasPreformas ??
                      0
                    }"
                    ${readonly}
                  >

                </div>


                <div class="field-sm">

                  <label>
                    Planchas cartón (auto)
                  </label>

                  <input
                    type="text"
                    value="${
                      q.insumos.planchasCarton ??
                      0
                    }"
                    ${readonly}
                  >

                </div>


                <div class="field-sm">

                  <label>
                    Polietileno (kg) (auto)
                  </label>

                  <input
                    type="text"
                    value="${
                      q.insumos.polietilenoKg ??
                      0
                    }"
                    ${readonly}
                  >

                </div>


                <div class="field-sm">

                  <label>
                    Stretch film (kg) (auto)
                  </label>

                  <input
                    type="text"
                    value="${
                      q.insumos.stretchFilmKg ??
                      0
                    }"
                    ${readonly}
                  >

                </div>


                ${
                  field(
                    'Cartón reciclado (Und)',
                    'number',
                    q.insumos.cartonReciclado,
                    `
                      updateCuadroPath(
                        ${i},
                        'insumos.cartonReciclado',
                        this.value
                      )
                    `
                  )
                }


                ${
                  field(
                    'Cartón real utilizado (Und)',
                    'number',
                    q.insumos.cartonRealUtilizado,
                    `
                      updateCuadroPath(
                        ${i},
                        'insumos.cartonRealUtilizado',
                        this.value
                      )
                    `
                  )
                }

              </div>

            </div>


            <div
              style="
                margin-top:10px;
                padding:9px;
                border-radius:8px;
                background:#F5F8FA;
                display:grid;
                grid-template-columns:
                  repeat(4,1fr);
                gap:6px;
                text-align:center;
                font-size:12px;
              "
            >

              <div>

                <small>
                  Prod. nominal
                </small>

                <br>

                <strong>
                  ${
                    Math.round(
                      dq.produccionNominal
                    ).toLocaleString(
                      'es-PE'
                    )
                  }
                </strong>

              </div>


              <div>

                <small>
                  Disponibilidad
                </small>

                <br>

                <strong>
                  ${
                    pct(
                      dq.disponibilidad
                    )
                  }
                </strong>

              </div>


              <div>

                <small>
                  OEE
                </small>

                <br>

                <strong>
                  ${
                    pct(
                      dq.oee
                    )
                  }
                </strong>

              </div>


              <div>

                <small>
                  Paradas
                </small>

                <br>

                <strong>
                  ${
                    paradaProg +
                    paradaNoProg
                  }
                  min
                </strong>

              </div>

            </div>

          </div>

        </div>

      `;

    };


  c.innerHTML = `

    <div class="kpi-row">${kpisRegistroHtml(d)}</div>

    ${typeof avAbrirParadas==='function' ? `
    <div class="panel" style="margin-bottom:14px;border-left:4px solid #0877A6;">
      <div class="panel-head" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div><h3 style="margin:0;">Paradas del turno</h3><small>Fuente común con Avance y Cierre. Las paradas generales no se duplican por marca.</small></div>
        <button type="button" class="btn btn-ghost btn-sm" data-no-autosave onclick="avAbrirParadas(draft.linea,draft.fecha,draft.turno)">+ AGREGAR / REVISAR PARADAS</button>
      </div>
    </div>` : ''}

    <div
      class="panel"
      style="margin-bottom:14px;"
    >

      <div class="panel-head">

        <h3>
          Datos generales ·
          ${line.name}
        </h3>

      </div>


      <div class="panel-body grid grid-4">

        ${
          inp(
            'fecha',
            'Fecha',
            'date',
            draft.fecha
          )
        }


        ${
          inp(
            'diaJuliano',
            'Día juliano',
            'number',
            draft.diaJuliano
          )
        }


        ${
          inp(
            'semana',
            'Semana',
            'number',
            draft.semana
          )
        }


        ${
          sel(
            'turno',
            'Turno',
            [
              'DÍA',
              'INTERMEDIO',
              'NOCHE'
            ],
            draft.turno
          )
        }

      </div>

    </div>


    ${pestanasCuadrosHtml(cuadros, visiblesVista, activoVista, bloqueadoVista, bloqueadoVista ? {} : faltantesPorCuadroRegistro(validarReporteParaFinalizar()))}

    <div class="reg-cuadros-una-marca" style="display:block;">

      ${
        cuadros
          .map(
            (q,i) =>
              cuadroCard(q,i)
          )
          .join('')
      }

    </div>


    <div
      class="panel"
      style="margin-top:14px;"
    >

      <div class="panel-head">

        <h3>
          Personal del turno
        </h3>

      </div>


      <div class="panel-body">

        ${personalCompartidoAviso()}${
          personalTable(
            draft.personal,
            draft.linea
          )
        }

      </div>

    </div>


    ${window.glacialRegistroInsumos?window.glacialRegistroInsumos.htmlReporte(draft,reporteEstaBloqueado()):''}

    <div class="panel">

      <div class="panel-head">

        <h3>
          Observaciones generales
        </h3>

      </div>


      <div class="panel-body">

        <textarea
          id="f_observaciones"
          rows="3"
          style="
            width:100%;
            border:
              1px solid
              var(--line-strong);
            border-radius:3px;
            padding:10px;
            font-family:inherit;
            font-size:14px;
          "
          oninput="
            updateField(
              'observaciones',
              this.value
            )
          "
        >${escaparHtml(draft.observaciones||'')}</textarea>

      </div>

    </div>


    <!-- =================================================
         EVIDENCIAS HOJAS DE PRODUCTO TERMINADO
         ================================================= -->

    ${renderEvidenciasPT()}


    ${renderEstadoCierreReporte()}

    <div class="actions-row reporte-acciones-secundarias">
      ${!reporteEstaBloqueado() ? `
        <button
          class="btn btn-ghost"
          data-no-autosave
          onclick="resetDraft()"
        >
          Limpiar formulario
        </button>
      ` : ''}
    </div>

  `;

  aplicarBloqueoCuadrosFinalizados();
  aplicarBloqueoReporteFinalizado();

}


/* =========================================================
   KPI
   ========================================================= */

/* Indicadores del reporte (auditoría, punto 4 · parte 2): mientras no hay producción efectiva muestran «—» en gris (antes, 100 % de
   disponibilidad y 0 % en rojo antes de empezar). El cumplimiento también va en «—» si no hay programado. */
function kpisRegistroHtml(d){
  const sinDatos=!(num(d&&d.efectiva)>0);
  const k=(label,v,esPct)=>{
    const vacio=sinDatos||v===null||v===undefined||!Number.isFinite(Number(v));
    return kpi(label,vacio?'—':(esPct?pct(v):v),vacio?null:(esPct?v:1),vacio);
  };
  return k('Disponibilidad',d.disponibilidad,true)+k('Rendimiento',d.rendimiento,true)+k('OEE',d.oee,true)+
    k('Cumplimiento',num(d.programada)>0||num(d.cumplimiento)>0?d.cumplimiento:null,true)+
    (sinDatos?kpi('Producción efectiva','—',null,true):kpi('Producción efectiva',Math.round(num(d.efectiva)).toLocaleString('es-PE'),1,false));
}

function kpi(
  label,
  value,
  ratio,
  vacio
){

  return `

    <div
      class="
        kpi
        ${vacio?'is-vacio':statusClass(ratio)}
      "
      ${vacio?'title="Sin producción registrada todavía"':''}
    >

      <div class="kpi-label">
        ${label}
      </div>


      <div class="kpi-value">
        ${value}
      </div>

    </div>

  `;

}


/* =========================================================
   INPUT
   ========================================================= */

function inp(
  name,
  label,
  type,
  value
){

  const automatico =
    name === 'diaJuliano' ||
    name === 'semana' ||
    name === 'ratioNominal' ||
    name === 'horasTurno';


  return `

    <div class="field-sm">

      <label>
        ${label}
      </label>


      <input
        id="f_${name}"
        type="${type}"
        ${
          name === 'gramajePreforma'
            ? 'min="0" step="0.1" inputmode="decimal"'
            : ''
        }
        value="${value ?? ''}"
        ${automatico ? 'readonly' : ''}

        ${
          automatico
            ? `
              style="
                background:#f1f3f5;
                cursor:not-allowed;
                font-weight:600;
              "
            `
            : ''
        }

        oninput="
          updateField(
            '${name}',
            this.value
          )
        "

        ${
          name === 'gramajePreforma'
            ? `
              onblur="
                actualizarMermasAutomaticas();
                renderFormTab();
              "
            `
            : ''
        }

      >

    </div>

  `;

}


/* =========================================================
   INPUT POR RUTA
   ========================================================= */

function inpPath(
  path,
  label,
  type,
  value
){

  return `

    <div class="field-sm">

      <label>
        ${label}
      </label>


      <input
        type="${type}"
        value="${value ?? ''}"
        oninput="
          updatePath(
            '${path}',
            this.value
          )
        "
      >

    </div>

  `;

}


/* =========================================================
   SELECT
   ========================================================= */

function sel(
  name,
  label,
  options,
  value
){

  return `

    <div class="field-sm">

      <label>
        ${label}
      </label>


      <select
        onchange="
          updateField(
            '${name}',
            this.value
          )
        "
      >

        ${
          options.length

            ? options.map(

                o => `

                  <option
                    value="${o}"
                    ${
                      o === value
                        ? 'selected'
                        : ''
                    }
                  >
                    ${o}
                  </option>

                `

              ).join('')

            : `

              <option value="">
                Sin opciones
              </option>

            `
        }

      </select>

    </div>

  `;

}


function updateCuadroField(
  i,
  name,
  val
){

  const q =
    normalizarCuadros(
      draft
    )[i];


  if(!q || q.estadoCuadro==='FINALIZADO') return;


  q[name] =
    val;


  if(
    name === 'marca' ||
    name === 'presentacion'
  ){

    q.marcaPorDefecto = false;

    q.ratioNominal =
      obtenerRatioNominal(
        draft.linea,
        q.presentacion,
        q.marca
      );


    q.lote =
      generarLoteCuadro(q);


    actualizarCuadro(i);


    renderFormTab();


    return;

  }


  if(
    name === 'horaInicio' ||
    name === 'horaFin'
  ){

    actualizarCuadro(i);


    renderFormTab();


    return;

  }


  if(
    name === 'gramajePreforma'
  ){

    q.gramajePreforma =
      val;


    draft.gramajePreforma =
      val;


    actualizarMermasAutomaticasCuadro(
      i
    );


    return;

  }


  actualizarCuadro(i);


  refreshKpisOnly();

}


/* =========================================================
   ACTUALIZACIÓN "LIGERA" DE UN CAMPO DE CUADRO
   =========================================================

   Se usa en el oninput (cada tecla) de "Botellas efectivas"
   en vez de updateCuadroPath(), que hace un renderFormTab()
   completo — eso destruye y vuelve a crear el <input>, por
   lo que el campo pierde el foco en cada tecla y hay que
   hacer clic de nuevo para seguir escribiendo (y, si el
   re-render llega a mitad de un tecleo rápido, una tecla
   puede terminar aterrizando en el campo equivocado).

   Aquí, en cambio, solo se actualiza el dato en memoria, se
   recalculan los derivados (paletas, insumos) y se pisa el
   valor del campo "Paletas (automático)" directamente por
   su id — sin tocar el <input> donde la persona está
   escribiendo. El re-render completo (que si necesita la
   tabla de Mermas, que depende de la producción efectiva)
   sigue ocurriendo, pero recién cuando la persona sale del
   campo (onchange), no en cada tecla.
   ========================================================= */

function updateCuadroPathLigero(
  i,
  path,
  val
){

  const q =
    normalizarCuadros(
      draft
    )[i];


  if(!q || q.estadoCuadro==='FINALIZADO') return;


  const [
    a,
    b
  ] =
    path.split('.');


  if(!q[a]){
    q[a] = {};
  }


  q[a][b] =
    val;


  actualizarCuadro(i);


  const campoPaletas =
    document.getElementById(
      'f_paletas_' + i
    );

  if(campoPaletas){

    campoPaletas.value =
      q.produccion.paletas ??
      0;

  }


  refreshKpisOnly();

}


function updateCuadroPath(
  i,
  path,
  val
){

  const q =
    normalizarCuadros(
      draft
    )[i];


  if(!q || q.estadoCuadro==='FINALIZADO') return;


  const [
    a,
    b
  ] =
    path.split('.');


  if(!q[a]){
    q[a] = {};
  }


  q[a][b] =
    val;


  actualizarCuadro(i);


  if(
    path ===
    'produccion.efectiva'
  ){

    const scrollY =
      window.scrollY;


    renderFormTab();


    requestAnimationFrame(
      () =>
        window.scrollTo(
          0,
          scrollY
        )
    );


    return;

  }


  refreshKpisOnly();

}


/* =========================================================
   ACTUALIZAR CAMPO
   ========================================================= */

function updateField(
  name,
  val
){

  const previo =
    draft[name];

  draft[name] =
    val;


  if(
    name === 'fecha'
  ){

    draft.diaJuliano =
      obtenerDiaDelAño(
        val
      );


    draft.semana =
      obtenerSemana(
        val
      );


    actualizarLote();


    actualizarLotesCuadros();


    renderFormTab();


    return;

  }


  if(
    name === 'turno'
  ){

    // 25/12/2026 · Al pasar un reporte a otro turno donde ya hay un reporte de la misma línea y fecha, se avisa antes (21/12: un reporte
    // de Noche pasado a DÍA quedó duplicado con el de Día y bloqueó su cierre).
    const yaHay=bloqueReporte({turno:val})!==bloqueReporte({turno:previo})
      ? loadRecords().find(x=>x && x.id!==draft.id && x.linea===draft.linea && x.fecha===draft.fecha && bloqueReporte(x)===bloqueReporte({turno:val}))
      : null;
    if(yaHay && typeof confirm==='function' && !confirm(`Ya existe un reporte ${yaHay.estadoRegistro==='FINALIZADO'?'FINALIZADO':'EN REGISTRO'} de ${draft.linea} · ${draft.fecha} · ${yaHay.turno}${yaHay.registradoPor?' ('+yaHay.registradoPor+')':''}.\n\nSi cambias este a ${val}, quedarán dos reportes del mismo turno y las producciones se pueden duplicar.\n\n¿Cambiar el turno de todos modos?`)){
      draft.turno=previo;
      renderFormTab();
      return;
    }
    draft.grupoTurno=grupoTurnoReporte(val);

    // Si el cuadro conserva las horas por defecto del turno anterior (nadie las editó), pasan a las del turno nuevo (p. ej. DÍA → NOCHE).
    const antes=horasDefectoCuadro(previo),ahora=horasDefectoCuadro(val);
    if(antes.inicio!==ahora.inicio||antes.fin!==ahora.fin){
      (normalizarCuadros(draft)||[]).forEach(q=>{
        if(q&&q.estadoCuadro!=='FINALIZADO'&&q.horaInicio===antes.inicio&&q.horaFin===antes.fin){q.horaInicio=ahora.inicio;q.horaFin=ahora.fin;}
      });
    }

    if(val==='INTERMEDIO'){
      intentarContinuarReporteCompartido(val);
    }

    actualizarLote();
    actualizarLotesCuadros();
    renderFormTab();
    return;

  }


  if(
    name === 'gramajePreforma'
  ){

    /*
       Se conserva el texto mientras se escribe
       para permitir valores decimales como
       21.7, 12.7, etc.
    */

    draft.gramajePreforma =
      val;


    /*
       No renderizar aquí:
       si se renderiza en cada tecla,
       el navegador elimina el punto
       mientras se escribe.
    */

    actualizarMermasAutomaticas();


    return;

  }


  if(
    name === 'marca'
  ){

    draft.ratioNominal =
      obtenerRatioNominal(
        draft.linea,
        draft.presentacion,
        val
      );


    actualizarLote();


    actualizarPaletas();
    actualizarCajasPreformas();
    actualizarPlanchasCarton();
    actualizarPolietileno();
    actualizarStretchFilm();


    renderFormTab();


    return;

  }


  if(
    name === 'presentacion'
  ){

    draft.ratioNominal =
      obtenerRatioNominal(
        draft.linea,
        val,
        draft.marca
      );


    actualizarLote();


    actualizarPaletas();
    actualizarCajasPreformas();
    actualizarPlanchasCarton();
    actualizarPolietileno();
    actualizarStretchFilm();


    renderFormTab();


    return;

  }


  /* =======================================================
     HORA INICIO / HORA FIN
     ======================================================= */

  if(
    name === 'horaInicio' ||
    name === 'horaFin'
  ){

    draft.horasTurno =
      calcularHorasTurno(
        draft.horaInicio,
        draft.horaFin
      );


    renderFormTab();


    return;

  }


  /*
     "horasTurno" es un campo automático:
     no se permite editarlo a mano.
  */

  if(
    name === 'horasTurno'
  ){

    draft.horasTurno =
      calcularHorasTurno(
        draft.horaInicio,
        draft.horaFin
      );


    return;

  }


  if(
    name === 'diaJuliano'
  ){

    draft.diaJuliano =
      obtenerDiaDelAño(
        draft.fecha
      );


    actualizarLote();


    return;

  }


  if(
    name === 'semana'
  ){

    draft.semana =
      obtenerSemana(
        draft.fecha
      );


    actualizarLote();


    return;

  }


  refreshKpisOnly();

}


/* =========================================================
   ACTUALIZAR CAMPO ANIDADO
   ========================================================= */

function updatePath(
  path,
  val
){

  const [
    a,
    b
  ] =
    path.split('.');


  if(!draft[a]){

    draft[a] = {};

  }


  draft[a][b] =
    val;


  /*
     Si cambia la producción efectiva,
     recalculamos el N° de paletas
     automáticamente y refrescamos
     solo ese campo.
  */

  if(
    path ===
    'produccion.efectiva'
  ){

    actualizarMermasAutomaticas();


    actualizarPaletas();


    actualizarCajasPreformas();


    actualizarPlanchasCarton();


    actualizarPolietileno();


    actualizarStretchFilm();


    const campoPaletas =
      document.getElementById(
        'f_paletas'
      );


    if(campoPaletas){

      campoPaletas.value =
        draft.produccion.paletas ??
        0;

    }


    const campoCajas =
      document.getElementById(
        'f_cajaspreformas'
      );


    if(campoCajas){

      campoCajas.value =
        draft.insumos.cajasPreformas ??
        0;

    }


    const campoCarton =
      document.getElementById(
        'f_planchascarton'
      );


    if(campoCarton){

      campoCarton.value =
        draft.insumos.planchasCarton ??
        0;

    }


    const campoPolietileno =
      document.getElementById(
        'f_polietileno'
      );


    if(campoPolietileno){

      campoPolietileno.value =
        draft.insumos.polietilenoKg ??
        0;

    }


    const campoStretch =
      document.getElementById(
        'f_stretchfilm'
      );


    if(campoStretch){

      campoStretch.value =
        draft.insumos.stretchFilmKg ??
        0;

    }

  }


  refreshKpisOnly();

}


/* =========================================================
   ACTUALIZAR KPI
   ========================================================= */

function refreshKpisOnly(){

  if(!draft) return;


  const d =
    calcDerived(
      draft
    );


  const row =
    document.querySelector(
      '.kpi-row'
    );


  if(row){

    row.innerHTML = kpisRegistroHtml(d);

  }

}


/* =========================================================
   CUADROS DE PRODUCCIÓN — PARADAS
   ========================================================= */

function paradasTableCuadro(
  key,
  rows,
  cuadroIndex
){

  const esProgramada =
    key ===
    'paradasProgramadas';


  const safeRows =
    Array.isArray(rows) &&
    rows.length

      ? rows

      : [
          {
            descripcion:'',
            tiempoMin:0,
            causa:'',
            ...paradaCatCampos(key)
          }
        ];


  return `

    <div
      class="paradas-cuadro-table"
      style="
        width:100%;
        overflow-x:auto;
      "
    >

      <table
        style="
          width:100%;
          min-width:0;
          border-collapse:collapse;
          table-layout:fixed;
        "
      >

        <thead>

          <tr>

            <th
              style="
                width:${esProgramada ? '58%' : '38%'};
                text-align:left;
              "
            >
              Descripción
            </th>


            ${
              esProgramada
                ? ''
                : `
                  <th
                    style="
                      width:27%;
                      text-align:left;
                    "
                  >
                    Causa
                  </th>
                `
            }


            <th
              style="
                width:${esProgramada ? '27%' : '20%'};
                text-align:center;
              "
            >
              Tiempo (min)
            </th>


            <th
              style="
                width:${esProgramada ? '15%' : '15%'};
                text-align:center;
              "
            >
            </th>

          </tr>

        </thead>


        <tbody>

          ${
            safeRows
              .map(
                (r,i) => (
                  typeof registroFilaAuto === 'function' &&
                  registroFilaAuto(r,i,key,cuadroIndex,esProgramada)
                ) || `

                  <tr>

                    <td style="padding:5px;">

                      ${
                        esProgramada

                          ? `

                            <select
                              style="
                                width:100%;
                                box-sizing:border-box;
                              "
                              onchange="
                                updateArrItemCuadro(
                                  ${cuadroIndex},
                                  '${key}',
                                  ${i},
                                  'descripcion',
                                  this.value
                                )
                              "
                            >

                              <option value="">
                                Seleccione...
                              </option>

                              ${
                                PARADAS_PROGRAMADAS
                                  .map(
                                    o =>
                                      `
                                        <option
                                          value="${o}"
                                          ${
                                            o ===
                                            r.descripcion
                                              ? 'selected'
                                              : ''
                                          }
                                        >
                                          ${o}
                                        </option>
                                      `
                                  )
                                  .join('')
                              }

                            </select>

                          `

                          : registroCatalogoActivo(r)

                          ? registroMotivoHtml(cuadroIndex, key, i, r)

                          : `

                            <input
                              type="text"
                              value="${escaparHtml(r.descripcion||'')}"
                              placeholder="
                                Motivo de la parada
                              "
                              style="
                                width:100%;
                                box-sizing:border-box;
                              "
                              oninput="
                                updateArrItemCuadro(
                                  ${cuadroIndex},
                                  '${key}',
                                  ${i},
                                  'descripcion',
                                  this.value
                                )
                              "
                            >

                          `

                      }

                    </td>


                    ${
                      esProgramada
                        ? ''
                        : `
                          <td style="padding:5px;">

                            <select
                              style="
                                width:100%;
                                box-sizing:border-box;
                                ${
                                  r.causa === 'Falla de máquina'
                                    ? 'font-weight:600;'
                                    : ''
                                }
                              "
                              title="
                                Ayuda a Gráficos/Excel a clasificar la
                                parada. El reporte 'Impacto Económico'
                                ya NO depende de esta causa: valoriza
                                TODAS las paradas no programadas,
                                agrupándolas por la máquina que
                                menciona la descripción.
                              "
                              onchange="
                                updateArrItemCuadro(
                                  ${cuadroIndex},
                                  '${key}',
                                  ${i},
                                  'causa',
                                  this.value
                                )
                              "
                            >

                              <option value="">
                                Sin clasificar
                              </option>

                              ${
                                causasParadaOpciones(r)
                                  .map(
                                    o =>
                                      `
                                        <option
                                          value="${o}"
                                          ${
                                            o === r.causa
                                              ? 'selected'
                                              : ''
                                          }
                                        >
                                          ${o}
                                        </option>
                                      `
                                  )
                                  .join('')
                              }

                            </select>

                            ${
                              typeof registroEquipoHtml === 'function'
                                ? registroEquipoHtml(cuadroIndex, key, i, r)
                                : ''
                            }

                          </td>
                        `
                    }


                    <td style="padding:5px;">

                      <input
                        type="number"
                        min="0"
                        step="1"
                        inputmode="numeric"
                        value="${r.tiempoMin ?? 0}"
                        placeholder="0"
                        title="
                          Ingrese los minutos
                          de la parada
                        "
                        style="
                          width:100%;
                          box-sizing:border-box;
                          text-align:center;
                          font-weight:600;
                        "
                        oninput="
                          updateArrItemCuadro(
                            ${cuadroIndex},
                            '${key}',
                            ${i},
                            'tiempoMin',
                            this.value
                          )
                        "
                      >

                    </td>


                    <td
                      style="
                        padding:5px;
                        text-align:center;
                      "
                    >

                      <button
                        type="button"
                        class="row-del"
                        onclick="
                          removeArrItemCuadro(
                            ${cuadroIndex},
                            '${key}',
                            ${i}
                          )
                        "
                      >
                        ✕
                      </button>

                    </td>

                  </tr>

                `
              )
              .join('')
          }

        </tbody>

      </table>

      ${
        typeof registroNotaParadas === 'function'
          ? registroNotaParadas(rows)
          : ''
      }

    </div>

  `;

}


function addParadaCuadro(
  cuadroIndex,
  key
){

  const q =
    normalizarCuadros(
      draft
    )[cuadroIndex];


  if(!q || q.estadoCuadro==='FINALIZADO') return;


  q[key].push({
    id:generarIdParadaProduccion(),
    descripcion:'',
    tiempoMin:0,
    causa:'',
    ...paradaCatCampos(key)
  });


  renderFormTab();

}


/* Motivos de parada en dos niveles (37e). Una fila con catálogo lleva motivoCat/detalle (aunque vacíos); las antiguas no los tienen y conservan el texto libre. */
function paradaCatCampos(key){
  return (key === 'paradasNoProgramadas' && window.glacialMotivosParada) ? { motivoCat:'', detalle:'' } : {};
}
function registroCatalogoActivo(r){
  return !!(window.glacialMotivosParada && r && r.motivoCat !== undefined);
}
function causasParadaOpciones(r){
  const C = window.glacialMotivosParada;
  const lista = C ? C.causas().map(c => c.nombre) : CAUSAS_PARADA_NO_PROGRAMADA.slice();
  const actual = String(r?.causa || '').trim();
  if(actual && !lista.some(n => n.toLowerCase() === actual.toLowerCase())) lista.push(actual);
  return lista;
}
function registroMotivoHtml(cuadroIndex, key, i, r){
  const C = window.glacialMotivosParada;
  const min = C.detalleMin(r.causa);
  return `
    <select
      style="width:100%;box-sizing:border-box;"
      aria-label="Motivo de la parada"
      ${r.causa ? '' : 'disabled title="Elige primero la causa"'}
      onchange="updateArrItemCuadro(${cuadroIndex}, '${key}', ${i}, 'motivoCat', this.value)"
    >${C.opcionesMotivo(r.causa, r.motivoCat)}</select>
    <input type="text" maxlength="120" value="${escaparHtml(r.detalle || '')}"
      placeholder="${min ? 'Detalle (obligatorio, mínimo ' + min + ' caracteres)' : 'Detalle (opcional)'}"
      aria-label="Detalle de la parada"
      style="width:100%;box-sizing:border-box;margin-top:4px;"
      oninput="updateArrItemCuadro(${cuadroIndex}, '${key}', ${i}, 'detalle', this.value)">`;
}

/* Equipo que falló: solo en paradas NO programadas con causa «Falla de máquina». Se guarda como texto en la propia parada (equipo). */
function registroEquipoHtml(cuadroIndex, key, i, r){
  const G = window.glacialEquipos;
  if(!G || key !== 'paradasNoProgramadas' || !G.esFalla(r?.causa)) return '';
  const d = G.descomponer(r.equipo);
  const error = G.validarTexto(r.equipo);
  return `
    <div class="registro-equipo" style="margin-top:6px;">
      <select
        style="width:100%;box-sizing:border-box;${error ? 'border-color:#c62828;' : ''}"
        aria-label="Equipo que falló"
        onchange="updateEquipoParada(${cuadroIndex}, '${key}', ${i}, 'sel', this.value)"
      >${G.opciones(draft?.linea, r.equipo)}</select>
      ${d.sel === '__otro__'
        ? `<input type="text" maxlength="80" value="${escaparHtml(d.detalle)}" placeholder="Detalle del equipo (mínimo 5 caracteres)"
             style="width:100%;box-sizing:border-box;margin-top:4px;"
             oninput="updateEquipoParada(${cuadroIndex}, '${key}', ${i}, 'detalle', this.value)">`
        : ''}
      ${error ? `<small style="color:#c62828;display:block;margin-top:2px;">Equipo obligatorio: ${escaparHtml(error)}</small>` : ''}
    </div>`;
}

function updateEquipoParada(cuadroIndex, key, i, parte, val){
  const G = window.glacialEquipos;
  const q = normalizarCuadros(draft)[cuadroIndex];
  if(!G || !q || q.estadoCuadro==='FINALIZADO' || !q[key]?.[i] || q[key][i].auto) return;
  const fila = q[key][i], d = G.descomponer(fila.equipo);
  if(parte === 'sel') d.sel = val; else d.detalle = val;
  fila.equipo = G.componerParcial(d.sel, d.detalle);
  actualizarCuadro(cuadroIndex);
  // «Otro equipo» muestra u oculta el detalle (y el aviso de obligatorio): se redibuja al elegir; al escribir el detalle no, para no perder el cursor.
  if(parte === 'sel') renderFormTab();
}


function updateArrItemCuadro(
  cuadroIndex,
  key,
  i,
  field,
  val
){

  const q =
    normalizarCuadros(
      draft
    )[cuadroIndex];


  if(
    !q ||
    q.estadoCuadro==='FINALIZADO' ||
    !q[key]?.[i] ||
    q[key][i].auto
  ){

    // Las filas "Automático" se corrigen en su origen, no aquí.
    return;

  }


  q[key][i][field] =
    field === 'tiempoMin'
      ? Number(
          val || 0
        )
      : val;

  // Con catálogo: descripcion = motivo + « — » + detalle; al cambiar la causa se vuelve a elegir el motivo (si hay uno solo, queda elegido).
  if(key === 'paradasNoProgramadas' && registroCatalogoActivo(q[key][i])){
    const fila = q[key][i], C = window.glacialMotivosParada;
    if(field === 'causa'){
      const ms = C.motivosDe(val);
      fila.motivoCat = ms.length === 1 ? ms[0] : (ms.includes(fila.motivoCat) ? fila.motivoCat : '');
    }
    if(field === 'causa' || field === 'motivoCat' || field === 'detalle') fila.descripcion = C.componerDescripcion(fila.motivoCat, fila.detalle);
    if(field === 'motivoCat' || field === 'detalle'){
      actualizarCuadro(cuadroIndex);
      if(field === 'motivoCat') renderFormTab();           // el detalle no redibuja: conserva el cursor
      return;
    }
  }

  // El equipo solo existe para «Falla de máquina»: si la causa cambia, se limpia y la fila se vuelve a dibujar.
  if(field === 'causa' && key === 'paradasNoProgramadas'){
    if(!(window.glacialEquipos && window.glacialEquipos.esFalla(val))) delete q[key][i].equipo;
    actualizarCuadro(cuadroIndex);
    renderFormTab();
    return;
  }


  actualizarCuadro(
    cuadroIndex
  );


  refreshKpisOnly();

}


function removeArrItemCuadro(
  cuadroIndex,
  key,
  i
){

  const q =
    normalizarCuadros(
      draft
    )[cuadroIndex];


  if(!q) return;

  // Las filas "Automático" no se eliminan aquí: se corrigen en su origen.
  if(q[key]?.[i]?.auto) return;


  q[key].splice(
    i,
    1
  );


  if(
    !q[key].length
  ){

    q[key].push({
      id:generarIdParadaProduccion(),
      descripcion:'',
      tiempoMin:0,
      causa:'',
      ...paradaCatCampos(key)
    });

  }


  actualizarCuadro(
    cuadroIndex
  );


  renderFormTab();

}


/* =========================================================
   CUADROS DE PRODUCCIÓN — MERMAS
   ========================================================= */

/*
   =========================================================
   CÁLCULO CENTRAL DE MERMAS (peso en kg -> unidades)
   =========================================================

   Única función que sabe CÓMO convertir el peso ingresado
   (en kg) a unidades de merma, para cualquier línea y
   componente. Los números de conversión (divisores) NO
   están aquí — se eligen en Asistente › Conversiones por la
   fecha del reporte (mermaDivisor / mermaConversionFisica en
   01-config.js); sin cambios guardados se usan los valores de
   MERMA_DIVISORES_POR_LINEA, como siempre.

   obtenerValoresMermaCuadro() y obtenerValoresMerma() son
   apenas dos envoltorios que solo resuelven de dónde sale
   el gramaje de preforma (del cuadro, o del draft) y le
   pasan todo a esta función.
*/

/* C20L: peso CALCULADO en kg por componente (factores en MERMA_CONVERSION_FISICA_POR_LINEA, 01-config.js).
   Función pura: nunca modifica r ni toma r.peso como dato original salvo en registros anteriores sin pesoIngresadoKg.
   - entrada 'unidades': UND capturadas × factor.
   - entrada 'peso': pesoIngresadoKg (dato original) × factor; no genera UND.
   - Polietileno sin pesoIngresadoKg y con valores guardados = registro anterior: se conserva tal cual (origen incierto). */
function calcularMermaFisica(r, cfg){
  const valido = v => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : 0; };
  if(cfg.entrada === 'unidades'){
    const u = Math.round(valido(r.unidades));
    return { peso: u * cfg.factor, unidades: u };
  }
  if(r.pesoIngresadoKg === undefined || r.pesoIngresadoKg === null){
    const peso = valido(r.peso), unidades = valido(r.unidades);
    return { peso, unidades, sinPesoIngresado: peso > 0 || unidades > 0 };
  }
  return { peso: valido(r.pesoIngresadoKg) * cfg.factor, unidades: 0 };
}
/* Fecha del reporte en edición: la conversión vigente se elige por esa fecha (Asistente › Conversiones). */
function fechaMermaRegistro(){
  return (typeof draft !== 'undefined' && draft && draft.fecha) || '';
}
function calcularValoresMerma(
  r,
  linea,
  gramajePreforma,
  fecha,
  presentacion
){
  const fisica = typeof mermaConversionFisica === 'function'
    ? mermaConversionFisica(linea, r.item, fecha)
    : null;
  if(fisica){
    return calcularMermaFisica(r, fisica);
  }

  const pesoIngresado =
    num(r.peso);

  const unidadesIngresadas =
    Math.round(
      num(r.unidades)
    );

  /* Etiqueta PET1/PET2: etiquetas por kg según la presentación (mermaEtiquetaPorKg en 01-config.js). */
  const etq =
    typeof mermaEtiquetaPorKg === 'function'
      ? mermaEtiquetaPorKg(linea, r.item, presentacion, fecha)
      : null;
  if(etq){
    return {
      peso: pesoIngresado,
      unidades: Math.round(pesoIngresado * etq.porKg)
    };
  }

  const config =
    typeof mermaDivisor === 'function'
      ? mermaDivisor(linea, r.item, fecha)
      : (MERMA_DIVISORES_POR_LINEA[linea] || {})[r.item];


  /* =====================================================
     SIN CONFIGURACIÓN PARA ESTE ÍTEM/LÍNEA
     ===================================================== */

    if(config === undefined){
    return {

      peso:
        pesoIngresado,

      unidades:
        unidadesIngresadas

    };

  }


  /* =====================================================
     DIVISOR VARIABLE: GRAMAJE DE LA PREFORMA
     (Botellas/Preformas de PET1/PET2)
     ===================================================== */

  if(config === 'gramajePreforma'){

    const gramaje =
      num(gramajePreforma);

    return {

      peso:
        pesoIngresado,

      unidades:
        gramaje > 0

          ? Math.round(
              (
                pesoIngresado *
                1000
              ) /
              gramaje
            )

          : 0

    };

  }


  /* =====================================================
     DIVISOR FIJO — FÓRMULA ESTÁNDAR
     unidades = round((peso × 1000) / divisor)
     ===================================================== */

  if(typeof config === 'number'){

    return {

      peso:
        pesoIngresado,

      unidades:
        Math.round(
          (
            pesoIngresado *
            1000
          ) /
          config
        )

    };

  }


  /* =====================================================
     DIVISOR FIJO — CASO ESPECIAL
     (peso ya viene en la unidad que se necesita,
     ej. Polietileno; y/o unidades con decimales)
     ===================================================== */

  const base =
    config.sinMultiplicarPor1000

      ? pesoIngresado

      : pesoIngresado * 1000;

  const valor =
    base /
    config.divisor;

  return {

    peso:
      pesoIngresado,

    unidades:
      config.decimales !== undefined

        ? Number(
            valor.toFixed(
              config.decimales
            )
          )

        : Math.round(valor)

  };

}


function obtenerValoresMermaCuadro(
  r,
  linea,
  cuadro
){

  return calcularValoresMerma(
    r,
    linea,
    cuadro?.gramajePreforma,
    typeof fechaMermaRegistro === 'function' ? fechaMermaRegistro() : '',
    cuadro?.presentacion || (typeof draft !== 'undefined' && draft ? draft.presentacion : '')
  );

}


function actualizarMermasAutomaticasCuadro(i){

  if(!draft) return;


  const q =
    normalizarCuadros(
      draft
    )[i];


  if(
    !q ||
    !Array.isArray(q.mermas)
  ){

    return;

  }


  q.mermas.forEach(
    r => {

      const v =
        obtenerValoresMermaCuadro(
          r,
          draft.linea,
          q
        );


      r.peso =
        v.peso;


      r.unidades =
        Number(
          num(
            v.unidades
          ).toFixed(2)
        );

    }
  );

}


/* Peso en kg para mostrar: se redondea solo aquí (hasta 4 decimales), nunca el valor guardado. */
function mermaKgTexto(v){
  const n = Number(v);
  return Number.isFinite(n) ? String(Number(n.toFixed(4))) : '0';
}
/* Tabla de mermas de C20L (cuadro o formulario compatible): dato ingresado editable + peso calculado de solo lectura. */
function mermasTableC20L(rows, produccionEfectiva, linea, llamada, q, conScroll){
  const efectiva = num(produccionEfectiva) || 0;
  let totalKg = 0;
  const filas = (rows || []).map((r,i) => {
    const cfg = mermaConversionFisica(linea, r.item, (typeof fechaMermaRegistro === 'function' ? fechaMermaRegistro() : ''));
    const v = obtenerValoresMermaCuadro(r, linea, q);
    totalKg += v.peso;
    const ro = 'readonly tabindex="-1" style="width:100%;box-sizing:border-box;background:#f1f3f5;font-weight:700;cursor:not-allowed;text-align:center"';
    const ed = 'style="width:100%;box-sizing:border-box;text-align:center"';
    let entrada, pct;
    if(cfg && cfg.entrada === 'peso'){
      const val = r.pesoIngresadoKg === undefined || r.pesoIngresadoKg === null ? '' : r.pesoIngresadoKg;
      entrada = `<input type="number" min="0" step="0.01" value="${val}" placeholder="kg" ${ed} onchange="${llamada(i,'pesoIngresadoKg')}"> <small class="small-muted">kg ingresados</small>${
        v.sinPesoIngresado ? `<div class="small-muted" style="font-size:11px">Registro anterior (${mermaKgTexto(v.peso)} kg guardados): ingresa el peso en kg para aplicar la fórmula ×${cfg.factor}.</div>` : ''}`;
      pct = '—';
    }else{
      entrada = `<input type="number" min="0" step="1" value="${v.unidades}" ${ed} onchange="${llamada(i,'unidades')}"> <small class="small-muted">UND</small>`;
      pct = efectiva > 0 ? ((v.unidades / efectiva) * 100).toFixed(2) + '%' : '—';
    }
    return `<tr><td>${r.item}</td><td>${entrada}</td><td><input type="number" value="${mermaKgTexto(v.peso)}" ${ro}></td><td class="small-muted">${pct}</td></tr>`;
  }).join('');
  const tabla = `<table style="width:100%;min-width:520px;border-collapse:collapse;font-size:12px;margin:0">
    <thead><tr><th style="text-align:left">Componente</th><th style="text-align:center">Dato ingresado</th><th style="text-align:center">Peso calculado (kg)</th><th style="text-align:center">%</th></tr></thead>
    <tbody>${filas}<tr><td><b>Total</b></td><td></td><td style="text-align:center"><b>${mermaKgTexto(totalKg)} kg</b></td><td></td></tr></tbody></table>`;
  return conScroll
    ? `<div class="mermas-cuadro-scroll" style="width:100%;max-width:100%;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;border:1px solid #D7DBD4;border-radius:8px;background:#fff">${tabla}</div>`
    : tabla;
}
function mermasTableCuadro(
  rows,
  produccionEfectiva,
  linea,
  cuadroIndex
){
  const efectiva =
    num(
      produccionEfectiva
    ) || 0;
  const q =
    normalizarCuadros(
      draft
    )[cuadroIndex];
  if(linea === 'C20L'){
    return mermasTableC20L(rows, produccionEfectiva, linea,
      (i, campo) => `updateMermaCuadro(${cuadroIndex},${i},'${campo}',this.value)`, q, true);
  }
  return `

    <div
      class="mermas-cuadro-scroll"
      style="
        width:100%;
        max-width:100%;
        overflow-x:auto;
        overflow-y:hidden;
        -webkit-overflow-scrolling:touch;
        border:
          1px solid #D7DBD4;
        border-radius:8px;
        background:#fff;
      "
    >

      <table
        style="
          width:520px;
          min-width:520px;
          table-layout:fixed;
          border-collapse:collapse;
          font-size:12px;
          margin:0;
        "
      >

        <thead>

          <tr>

            <th
              style="
                width:34%;
                text-align:left;
              "
            >
              Componente
            </th>


            <th
              style="
                width:22%;
                text-align:center;
              "
            >
              Peso (kg)
            </th>


            <th
              style="
                width:24%;
                text-align:center;
              "
            >
              Unidades
            </th>


            <th
              style="
                width:20%;
                text-align:center;
              "
            >
              %
            </th>

          </tr>

        </thead>


        <tbody>

          ${
            (rows || [])
              .map(
                (r,i) => {

                  const v =
                    obtenerValoresMermaCuadro(
                      r,
                      linea,
                      q
                    );


                  const porcentaje =
                    efectiva > 0

                      ? (
                          (
                            v.unidades /
                            efectiva
                          ) * 100
                        ).toFixed(2) +
                        '%'

                      : '—';


                  const pesoEdit =
                    linea === 'C20L';


                  const unidadesEdit =
                    linea === 'C20L' ||
                    linea === 'B20L';


                  return `

                    <tr>

                      <td>
                        ${r.item}
                      </td>


                      <td>

                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value="${v.peso}"

                          ${
                            pesoEdit

                              ? `
                                readonly
                                style="
                                  width:100%;
                                  box-sizing:border-box;
                                  background:#f1f3f5;
                                  font-weight:700;
                                  cursor:not-allowed;
                                  text-align:center;
                                "
                              `

                              : `
                                onchange="
                                  updateMermaCuadro(
                                    ${cuadroIndex},
                                    ${i},
                                    'peso',
                                    this.value
                                  )
                                "
                                style="
                                  width:100%;
                                  box-sizing:border-box;
                                  text-align:center;
                                "
                              `
                          }

                        >

                      </td>


                      <td>

                        <input
                          type="number"
                          min="0"
                          step="${
                            r.item.startsWith('Polietileno')
                              ? '0.01'
                              : '1'
                          }"
                          value="${
                            r.item.startsWith('Polietileno')
                              ? Number(
                                  v.unidades
                                ).toFixed(2)
                              : v.unidades
                          }"

                          ${
                            unidadesEdit

                              ? `
                                onchange="
                                  updateMermaCuadro(
                                    ${cuadroIndex},
                                    ${i},
                                    'unidades',
                                    this.value
                                  )
                                "
                                style="
                                  width:100%;
                                  box-sizing:border-box;
                                  text-align:center;
                                "
                              `

                              : `
                                readonly
                                style="
                                  width:100%;
                                  box-sizing:border-box;
                                  background:#f1f3f5;
                                  font-weight:700;
                                  cursor:not-allowed;
                                  text-align:center;
                                "
                              `
                          }

                        >

                      </td>


                      <td class="small-muted">
                        ${porcentaje}
                      </td>

                    </tr>

                  `;

                }
              )
              .join('')
          }

        </tbody>

      </table>

    </div>

  `;

}


/* C20L: cada componente solo permite su dato de entrada (UND o kg ingresados); el peso calculado nunca se edita. */
function mermaCampoEditableC20L(item, field){
  const cfg = mermaConversionFisica('C20L', item, (typeof fechaMermaRegistro === 'function' ? fechaMermaRegistro() : ''));
  if(!cfg) return field === 'unidades';
  return field === (cfg.entrada === 'peso' ? 'pesoIngresadoKg' : 'unidades');
}
/* Vacío o número finito no negativo. */
function mermaEntradaValida(val){
  if(val === '' || val === null || val === undefined) return true;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0;
}
function updateMermaCuadro(
  cuadroIndex,
  i,
  field,
  val
){

  const q =
    normalizarCuadros(
      draft
    )[cuadroIndex];


  if(
    !q?.mermas?.[i]
  ){

    return;

  }


  if(
    (
      draft.linea === 'PET1' ||
      draft.linea === 'PET2' ||
      draft.linea === 'B7L'
    ) &&
    field !== 'peso'
  ){

    return;

  }


    if(
    draft.linea === 'C20L' &&
    !mermaCampoEditableC20L(q.mermas[i].item, field)
  ){
    return;
  }
  if(!mermaEntradaValida(val)){
    renderFormTab();
    return;
  }
  // Conserva la posición de la pantalla: el re-dibujado ya no la reinicia.
  const scrollY =
    window.scrollY;

  const main =
    document.getElementById('main');

  const scrollMain =
    main ? main.scrollTop : 0;


  q.mermas[i][field] =
    val === ''
      ? ''
      : Number(val);


  actualizarMermasAutomaticasCuadro(
    cuadroIndex
  );


  renderFormTab();


  requestAnimationFrame(
    () => {

      window.scrollTo(
        0,
        scrollY
      );

      const mainActual =
        document.getElementById('main');

      if(mainActual){
        mainActual.scrollTop = scrollMain;
      }

    }
  );

}


/* =========================================================
   TABLA DE PARADAS
   ========================================================= */

function paradasTable(
  key,
  rows
){

  const esProgramada =
    key ===
    'paradasProgramadas';


  return `

    <table>

      <thead>

        <tr>

          <th>
            Descripción
          </th>


          <th
            style="width:140px;"
          >
            Tiempo (min)
          </th>


          <th
            style="width:40px;"
          >
          </th>

        </tr>

      </thead>


      <tbody>

        ${

          rows.map(

            (r,i) => {

              const celdaDescripcion =

                esProgramada

                  ? `

                    <select
                      onchange="
                        updateArrItem(
                          '${key}',
                          ${i},
                          'descripcion',
                          this.value
                        )
                      "
                    >

                      <option
                        value=""
                        ${
                          r.descripcion
                            ? ''
                            : 'selected'
                        }
                      >
                        Seleccione...
                      </option>


                      ${
                        PARADAS_PROGRAMADAS.map(

                          opcion => `

                            <option
                              value="${opcion}"
                              ${
                                opcion ===
                                r.descripcion
                                  ? 'selected'
                                  : ''
                              }
                            >
                              ${opcion}
                            </option>

                          `

                        ).join('')
                      }

                    </select>

                  `

                  : `

                    <input
                      style="width:500%;"
                      value="${escaparHtml(r.descripcion)}"
                      oninput="
                        updateArrItem(
                          '${key}',
                          ${i},
                          'descripcion',
                          this.value
                        )
                      "
                    >

                  `;


              return `

              <tr>

                <td>

                  ${celdaDescripcion}

                </td>


                <td>

                  <input
                    type="number"
                    value="${r.tiempoMin}"
                    oninput="
                      updateArrItem(
                        '${key}',
                        ${i},
                        'tiempoMin',
                        this.value
                      )
                    "
                  >

                </td>


                <td>

                  <button
                    class="row-del"
                    onclick="
                      removeArrItem(
                        '${key}',
                        ${i}
                      )
                    "
                  >
                    ✕
                  </button>

                </td>

              </tr>

              `;

            }

          ).join('')

        }

      </tbody>

    </table>

  `;

}


function addParada(
  key
){

  draft[key].push({

    id:generarIdParadaProduccion(),

    descripcion:'',

    tiempoMin:0

  });


  renderFormTab();

}


function updateArrItem(
  key,
  i,
  field,
  val
){

  draft[key][i][field] =
    val;


  refreshKpisOnly();

}


function removeArrItem(
  key,
  i
){

  draft[key].splice(
    i,
    1
  );


  renderFormTab();

}


/* =========================================================
   TABLA DE MERMAS
   ========================================================= */

function obtenerValoresMerma(
  r,
  linea
){

  return calcularValoresMerma(
    r,
    linea,
    draft?.gramajePreforma,
    typeof fechaMermaRegistro === 'function' ? fechaMermaRegistro() : '',
    draft?.presentacion
  );

}


function actualizarMermasAutomaticas(){

  if(!draft) return;


  if(
    Array.isArray(
      draft.cuadros
    )
  ){

    normalizarCuadros(
      draft
    ).forEach(
      (_,i) =>
        actualizarMermasAutomaticasCuadro(
          i
        )
    );


    syncLegacyFromCuadro1();


    return;

  }


  if(
    !Array.isArray(
      draft.mermas
    )
  ){

    return;

  }


  draft.mermas.forEach(
    r => {

      const valores =
        obtenerValoresMerma(
          r,
          draft.linea
        );


      r.peso =
        valores.peso;


      r.unidades =
        Number(
          num(
            valores.unidades
          ).toFixed(2)
        );

    }
  );

}


function mermasTable(
  rows,
  produccionEfectiva,
  linea
){
  const efectiva =
    num(
      produccionEfectiva
    ) || 0;
  if(linea === 'C20L'){
    return mermasTableC20L(rows, produccionEfectiva, linea,
      (i, campo) => `updateMerma(${i},'${campo}',this.value)`, null, false);
  }
  return `

    <table>

      <thead>

        <tr>

          <th>
            Componente
          </th>


          <th>
            Peso (Kg)
          </th>


          <th>
            Unidades
          </th>


          <th>
            Porcentaje
          </th>

        </tr>

      </thead>


      <tbody>

        ${

          rows.map(

            (r,i) => {

              const valores =
                obtenerValoresMerma(
                  r,
                  linea
                );


              const porcentaje =
                efectiva > 0

                  ? (
                      (
                        valores.unidades /
                        efectiva
                      ) * 100
                    ).toFixed(2) +
                    '%'

                  : '—';


              /*
                 PESO:

                 Se utiliza onchange en lugar
                 de oninput para permitir
                 escribir decimales completos.
              */

              const pesoEditable =
                linea === 'C20L'

                  ? ''

                  : `
                    onchange="
                      updateMerma(
                        ${i},
                        'peso',
                        this.value
                      )
                    "
                  `;


              const pesoReadonly =
                linea === 'C20L'

                  ? `
                    readonly
                    tabindex="-1"
                    style="
                      background:#f1f3f5;
                      font-weight:700;
                      color:#243746;
                      cursor:not-allowed;
                    "
                  `

                  : '';


              const unidadesEditable =
                linea === 'C20L' ||
                linea === 'B20L';


              const unidadesReadonly =
                unidadesEditable

                  ? ''

                  : `
                    readonly
                    tabindex="-1"
                    style="
                      background:#f1f3f5;
                      font-weight:700;
                      color:#243746;
                      cursor:not-allowed;
                    "
                  `;


              const unidadesEvento =
                unidadesEditable

                  ? `
                    onchange="
                      updateMerma(
                        ${i},
                        'unidades',
                        this.value
                      )
                    "
                  `

                  : '';


              return `

                <tr>

                  <td>
                    ${r.item}
                  </td>


                  <td>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value="${valores.peso}"
                      ${pesoReadonly}
                      ${pesoEditable}
                    >

                  </td>


                  <td>

                    <input
                      type="number"
                      min="0"
                      step="1"
                      value="${
                        r.item.startsWith('Polietileno')
                          ? Number(
                              valores.unidades
                            ).toFixed(2)
                          : valores.unidades
                      }"
                      ${unidadesReadonly}
                      ${unidadesEvento}
                    >

                  </td>


                  <td class="small-muted">
                    ${porcentaje}
                  </td>

                </tr>

              `;

            }

          ).join('')

        }

      </tbody>

    </table>

  `;

}


function updateMerma(
  i,
  field,
  val
){

  if(
    !draft.mermas[i]
  ){

    return;

  }


  /*
     PET1, PET2 y B7L:
     solo se puede modificar el peso.

     C20L:
     solo se pueden modificar las unidades.

     B20L:
     ambos campos son editables.
  */

  if(
    (
      draft.linea === 'PET1' ||
      draft.linea === 'PET2' ||
      draft.linea === 'B7L'
    ) &&
    field !== 'peso'
  ){

    return;

  }


    if(
    draft.linea === 'C20L' &&
    !mermaCampoEditableC20L(draft.mermas[i].item, field)
  ){
    return;
  }
  if(!mermaEntradaValida(val)){
    renderFormTab();
    return;
  }
  /*
     Guardar posición actual
     de la pantalla.
  */

  const scrollY =
    window.scrollY;


  /*
     Guardar el valor.
  */

  if(
    field === 'peso'
  ){

    draft.mermas[i][field] =
      val === ''
        ? ''
        : Number(val);

  }else{

    draft.mermas[i][field] =
      val === ''
        ? ''
        : Number(val);

  }


  actualizarMermasAutomaticas();


  renderFormTab();


  requestAnimationFrame(
    () => {

      window.scrollTo(
        0,
        scrollY
      );

    }
  );

}


/* =========================================================
   TABLA DE PERSONAL
   ========================================================= */

/* =========================================================
   PERSONAL COMPARTIDO DEL TURNO (07/12/2026)
   El supervisor hace un reporte por marca (2 a 4 por turno) y escribía el mismo personal en cada uno. Ahora, al abrir otro reporte
   de la MISMA línea, fecha y grupo de turno, el «Personal del turno» se llena solo con el del reporte anterior (una sola vez, al crear).
   Después cada reporte es independiente: corregir aquí no cambia los demás. «Vaciar y escribir a mano» lo deja en blanco y ya no se
   vuelve a llenar solo. El Reporte diario y el General cuentan a cada persona una sola vez por turno.
   ========================================================= */
function personalConNombre(lista){return (lista||[]).filter(p=>String(p&&p.nombre||'').trim());}
function etiquetaReportePersonal(r){
  const marcas=[...new Set((r.cuadros||[]).map(c=>String(c&&c.marca||'').trim()).filter(Boolean))];
  return marcas.length?marcas.join(' + '):'otro reporte';
}
/* El reporte del turno del que se copia: misma línea, fecha y grupo; no anulado; con personal escrito. Primero el finalizado. */
function reportePersonalDelTurno(r=draft){
  if(!r||!r.linea||!r.fecha||typeof loadRecords!=='function')return null;
  const grupo=grupoTurnoReporte(r.turno);
  return (loadRecords()||[])
    .filter(x=>x&&x.id!==r.id&&x.linea===r.linea&&x.fecha===r.fecha&&(x.grupoTurno||grupoTurnoReporte(x.turno))===grupo&&
      !/ANULAD/i.test(String(x.estadoRegistro||''))&&!x.eliminado&&personalConNombre(x.personal).length)
    .sort((a,b)=>(a.estadoRegistro==='FINALIZADO'?0:1)-(b.estadoRegistro==='FINALIZADO'?0:1)||num(b.actualizadoEn||0)-num(a.actualizadoEn||0))[0]||null;
}
function personalVacioDeLinea(linea){return posicionesPersonalLinea(linea).map(p=>({posicion:p,nombre:'',cargo:''}));}
function copiarPersonalDe(origen){
  const filas=JSON.parse(JSON.stringify(origen.personal||[])).map(p=>({posicion:p.posicion||'',nombre:p.nombre||'',cargo:p.cargo||'',...(p.trabajadorId?{trabajadorId:p.trabajadorId}:{})}));
  // Las posiciones de la línea que el otro reporte no tenía quedan vacías al final.
  posicionesPersonalLinea(draft.linea).forEach(pos=>{if(!filas.some(f=>f.posicion===pos))filas.push({posicion:pos,nombre:'',cargo:''});});
  draft.personal=filas;
  draft.personalCopiadoDe={id:origen.id,etiqueta:etiquetaReportePersonal(origen),firma:JSON.stringify(personalConNombre(filas).map(p=>p.nombre))};
}
/* Se llama al dibujar la sección: copia si corresponde y devuelve el aviso. */
function personalCompartidoAviso(){
  if(!draft||reporteEstaBloqueado())return '';
  const firmaActual=JSON.stringify(personalConNombre(draft.personal).map(p=>p.nombre));
  const copia=draft.personalCopiadoDe;
  // Si cambió la fecha o el turno y la copia sigue intacta, se descarta (era de otro turno) y se busca de nuevo.
  if(copia&&copia.firma===firmaActual){
    const sigue=(loadRecords()||[]).find(x=>x&&x.id===copia.id);
    const grupo=grupoTurnoReporte(draft.turno);
    if(!sigue||sigue.linea!==draft.linea||sigue.fecha!==draft.fecha||(sigue.grupoTurno||grupoTurnoReporte(sigue.turno))!==grupo){
      draft.personal=personalVacioDeLinea(draft.linea);draft.personalCopiadoDe=null;
    }
  }
  if(!personalConNombre(draft.personal).length&&!draft.personalManual){
    const origen=reportePersonalDelTurno();
    if(origen)copiarPersonalDe(origen);
  }
  const c=draft.personalCopiadoDe;
  if(!c)return '';
  const n=personalConNombre(draft.personal).length;
  const editado=c.firma!==JSON.stringify(personalConNombre(draft.personal).map(p=>p.nombre));
  return `<div class="personal-compartido" role="status" style="margin:0 0 10px;padding:10px 12px;border:1px solid #b6d8ee;border-left:5px solid #0877A6;border-radius:8px;background:#eef7fd;color:#17384d;font-size:13px">
    <b style="display:block;font-size:14px">👥 Mismo personal del turno — ya está puesto (${n} persona${n===1?'':'s'})</b>
    Se tomó del reporte de <b>${escaparHtml(c.etiqueta)}</b> de esta línea y turno. No hace falta escribirlo otra vez; si alguien cambió, corrígelo aquí (solo cambia en este reporte).${editado?' <i>Ya lo corregiste en este reporte.</i>':''}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
      <button type="button" class="btn btn-ghost" onclick="personalCompartidoVaciar()">Vaciar y escribir a mano</button>
      <button type="button" class="btn btn-ghost" onclick="personalCompartidoRecopiar()">Volver a copiar</button>
    </div></div>`;
}
function personalCompartidoVaciar(){
  if(!draft||reporteEstaBloqueado())return;
  if(personalConNombre(draft.personal).length&&!confirm('¿Vaciar el personal de este reporte para escribirlo a mano?'))return;
  draft.personal=personalVacioDeLinea(draft.linea);draft.personalCopiadoDe=null;draft.personalManual=true;
  if(typeof marcarReporteTocadoPorUsuario==='function')marcarReporteTocadoPorUsuario();
  renderMain();
}
function personalCompartidoRecopiar(){
  if(!draft||reporteEstaBloqueado())return;
  const origen=reportePersonalDelTurno();
  if(!origen){alert('No hay otro reporte de esta línea y turno con personal.');return;}
  if(personalConNombre(draft.personal).length&&!confirm(`Se reemplaza el personal de este reporte por el del reporte de ${etiquetaReportePersonal(origen)}. ¿Continuar?`))return;
  copiarPersonalDe(origen);draft.personalManual=false;
  if(typeof marcarReporteTocadoPorUsuario==='function')marcarReporteTocadoPorUsuario();
  renderMain();
}
window.personalCompartidoVaciar=personalCompartidoVaciar;
window.personalCompartidoRecopiar=personalCompartidoRecopiar;
window.reportePersonalDelTurno=reportePersonalDelTurno;

function personalTable(
  rows,
  linea
){

  const trabajadoresDisponibles =
    findWorkersForLine(
      linea
    );


  return `

    <div class="personal-turno-ayuda" style="
      margin:0 0 10px;
      padding:9px 12px;
      border:1px solid #d8e6ef;
      border-left:4px solid #0877A6;
      border-radius:6px;
      background:#f7fbfd;
      color:#405261;
      font-size:12px;
    ">
      Registra únicamente al personal que trabajó en el turno.
      Las posiciones sin personal pueden quedar vacías.
    </div>

    ${
      typeof personalTareoHtml === 'function'
        ? personalTareoHtml(linea)
        : ''
    }

    <datalist
      id="personal-workers-datalist"
    >

      ${
        trabajadoresDisponibles.map(

          w => `

            <option
              value="${escaparHtml(w.nombre)}"
            >
              ${escaparHtml(w.cargo || '')}
            </option>

          `

        ).join('')
      }

    </datalist>


    <table>

      <thead>

        <tr>

          <th
            style="width:160px;"
          >
            Posición
          </th>


          <th>
            Nombre y apellido
          </th>


          <th
            style="width:160px;"
          >
            Cargo
          </th>

        </tr>

      </thead>


      <tbody>

        ${

          rows.map(

            (r,i) => `

              <tr>

                <td>
                  ${r.posicion}
                </td>


                <td>

                  <input
                    list="personal-workers-datalist"
                    value="${escaparHtml(r.nombre)}"
                    oninput="
                      updatePersonal(
                        ${i},
                        'nombre',
                        this.value
                      )
                    "
                  >

                </td>


                <td>

                  <input
                    id="personal-cargo-${i}"
                    value="${r.cargo}"
                    oninput="
                      updatePersonal(
                        ${i},
                        'cargo',
                        this.value
                      )
                    "
                  >

                </td>

              </tr>

            `

          ).join('')

        }

      </tbody>

    </table>

  `;

}


function updatePersonal(
  i,
  field,
  val
){

  draft.personal[i][field] =
    val;


  /*
     Si se escribe/selecciona un nombre
     que coincide con un trabajador registrado
     en la base de datos, se autocompleta su cargo.
  */

  if(
    field === 'nombre'
  ){

    const worker =
      findWorkerByNombre(
        val
      );


    if(worker){

      draft.personal[i].cargo =
        worker.cargo ||
        '';


      const cargoInput =
        document.getElementById(
          'personal-cargo-' +
          i
        );


      if(cargoInput){

        cargoInput.value =
          worker.cargo ||
          '';

      }

    }

  }

}


/* =========================================================
   LIMPIAR FORMULARIO
   ========================================================= */

function resetDraft(){

  /*
     Liberar las vistas previas
     que todavía estén en memoria.
  */

  const evidencias =
    Array.isArray(
      draft?.evidenciasPT
    )
      ? draft.evidenciasPT
      : [];


  liberarPreviewsEvidenciasPT(
    evidencias
  );


  draft =
    blankRecord(
      state.currentLine
    );


  renderFormTab();

}


/* =========================================================
   GUARDAR REGISTRO
   ========================================================= */

async function saveDraft(){
  return guardarAvanceReporte();
}

/* Cambios de OTROS equipos en el reporte abierto (auditoría 2026-11-05, punto 2): antes el formulario solo los revisaba después de su
   propio guardado, así que quien no escribía (o estaba en VISUALIZAR) veía la copia vieja. Ahora, al llegar la lista de reportes,
   se aplican (mezclados con lo propio). Si la persona tiene el cursor en un campo, se espera a que lo suelte para no quitarle el foco. */
(function escucharCambiosDelReporteAbierto(){
  if(typeof onRecordsUpdated!=='function') return;
  const anterior=onRecordsUpdated;
  let espera=null;
  function intentar(){
    espera=null;
    if(!state || state.currentTab!=='nuevo' || !draft || !draft.id) return;
    const a=typeof document!=='undefined'?document.activeElement:null;
    const escribiendo=a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest && a.closest('#tab-content');
    if(escribiendo){ espera=setTimeout(intentar,2500); return; }
    try{ sincronizarDraftReporteRemoto(); }catch(e){ console.warn('GLACIAL · no se pudo aplicar el cambio remoto del reporte:',e); }
  }
  onRecordsUpdated=function(){
    const r=anterior.apply(this,arguments);
    try{ if(window.glacialReporteEliminado) window.glacialReporteEliminado.alActualizarReportes(); }catch(e){ console.warn('GLACIAL · revisar reporte eliminado:',e); }
    if(state && state.currentTab==='nuevo'){ clearTimeout(espera); espera=setTimeout(intentar,600); }
    return r;
  };
})();

/* Punto 4 · parte 2: después de cada dibujado del formulario, los campos numéricos en 0 se ven vacíos y se pone la barra fija de abajo. */
(function instalarPrepararCamposRegistro(){
  if(typeof renderFormTab!=='function')return;
  const original=renderFormTab;
  renderFormTab=function(){
    const r=original.apply(this,arguments);
    try{prepararCamposRegistro();}catch(e){console.warn('GLACIAL · preparar campos del registro:',e);}
    try{if(window.glacialReporteEliminado)window.glacialReporteEliminado.pintarAviso();}catch(e){console.warn('GLACIAL · aviso de reporte eliminado:',e);}
    return r;
  };
  if(typeof window!=='undefined')window.renderFormTab=renderFormTab;
})();
