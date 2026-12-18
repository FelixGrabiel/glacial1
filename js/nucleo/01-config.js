/* =============================================================
   CONFIGURACIÓN Y LISTAS MAESTRAS (Firebase, líneas, marcas, ratios)
   Parte del sistema GLACIAL — dividido a partir de app.js
   ============================================================= */

/* VERSION: usuarios-puestos-permisos-v2-20260912 */
/* =========================================================
   CONFIGURACIÓN DE FIREBASE (BASE DE DATOS EN LA NUBE)
   =========================================================

   Esto es lo que permite que los datos (usuarios, reportes
   y trabajadores) se vean EN TIEMPO REAL en cualquier
   computadora, y no solo en la que los registró.

   PASOS PARA ACTIVARLO (una sola vez):

   1. Ve a https://console.firebase.google.com y crea un
      proyecto gratuito (plan "Spark").
   2. Dentro del proyecto: Compilación > Firestore Database >
      Crear base de datos (modo producción, la región más
      cercana, ej. "southamerica-east1").
   3. En Firestore > Reglas, pega:

        rules_version = '2';
        service cloud.firestore {
          match /databases/{database}/documents {
            match /sync/{doc} {
              allow read, write: if doc in ['users', 'records', 'workers', 'rotaciones', 'rotacionesMantenimiento', 'rotacionMaquinistas', 'tecnicosMant', 'borradoresNuevoRegistro', 'tareos', 'paletas', 'programaciones', 'avancesTurno'];
            }
            match /auditoriaTareos/{evento} {
              allow read, create: if true;
              allow update, delete: if false;
            }
            match /{document=**} {
              allow read, write: if false;
            }
          }
        }

      Para activar la auditoría, publicar también la regla
      /auditoriaTareos/{evento} mostrada arriba. Esta regla solo
      bloquea edición/borrado de eventos; sin Firebase Authentication
      no puede verificar quién escribió un evento ni restringir su
      lectura a RRHH. La identidad/rol del navegador no es seguridad.

      ⚠⚠ ACCIÓN REQUERIDA AHORA (20260922, actualizado): la
      regla que hay publicada hoy en la consola de Firebase
      todavía dice "if doc in ['users', 'records', 'workers']"
      — SIN 'rotaciones', 'tareos', 'paletas' NI
      'programaciones' (este último es nuevo: lo usa el módulo
      "Paletas" para guardar la CANTIDAD PROGRAMADA de cada
      combinación línea+fecha+turno+marca+presentación, contra
      la cual se compara lo registrado en 'paletas' —
      16-paletas.js). Eso es exactamente lo que causaba que el
      Excel de rotación semanal y los tareos creados en Tareo
      "se borraran" al abrir el sistema desde otra computadora
      o celular: Firestore rechazaba en silencio cualquier
      intento de guardar esos dos documentos (el navegador que
      los creó los mostraba igual, porque los guarda primero en
      memoria, pero nunca llegaban de verdad a la nube, así que
      ningún otro equipo — ni ese mismo tras recargar la página —
      podía verlos). Si no se agrega 'paletas' y 'programaciones'
      a esta regla, pasará exactamente lo mismo: se verán en la
      computadora que los creó, pero desaparecerán al recargar o
      al abrir el sistema desde otro equipo.

      Copiar y pegar la regla de arriba en el código NO alcanza:
      hay que ir a Firebase Console > Firestore Database > Reglas,
      reemplazar la regla publicada por la de arriba (agregando
      'rotaciones', 'tareos', 'paletas' y
      'programaciones') y hacer clic en "Publicar". Es un cambio
      de una sola vez.

      ⚠ SEGURIDAD (parche intermedio, 20260912): esta regla
      solo limita las reglas a los documentos que usa la
      app (users/records/workers/rotaciones/tareos) — sigue
      sin exigir haber iniciado sesión, porque el sistema
      todavía no usa Firebase Authentication. Mientras tanto,
      las contraseñas YA se guardan con hash + salt (nunca en
      texto plano), y se recomienda activar Firebase App Check
      (App Check > reCAPTCHA v3) y luego "Enforce" para
      Firestore, para que solo esta página pueda leer/escribir
      estos documentos. La solución definitiva a futuro es
      migrar el login a Firebase Authentication.

   4. Ve a Configuración del proyecto (ícono de engranaje) >
      "Tus apps" > icono web (</>) > registra la app.
   5. Copia el objeto "firebaseConfig" que te muestra y
      pégalo reemplazando el de abajo.
*/

/* =========================================================
   ENTORNOS: PRODUCCION y PRUEBAS (se elige solo, y falla hacia el lado seguro)
   - PRODUCCION únicamente si el dominio de la página está en
     DOMINIOS_PRODUCCION (lista explícita).
   - CUALQUIER otra dirección usa PRUEBAS: localhost, 127.0.0.1, file://,
     IPs de red local (192.168.x.x, 10.x.x.x, 172.16-31.x.x), otros dominios.
   - En PRUEBAS: Google Sheets queda desactivado (SHEETS_URL y SHEETS_CLAVE
     vacías) y se ve una franja roja "BASE DE PRUEBAS" en toda la app.
   Los datos de cada entorno viven en proyectos de Firebase distintos y nunca
   se mezclan. Si un dominio nuevo no está en la lista, la app abre en
   PRUEBAS (se nota por la franja roja) en vez de tocar los datos de planta.
   ========================================================= */

/* Solo el NOMBRE del dominio (sin https:// ni ruta). Hoy la app está publicada en
   GitHub Pages: https://felixgrabiel.github.io/glacial1/
   → AGREGAR AQUÍ el dominio propio cuando exista (por ejemplo 'glacial.miempresa.com'). */
const DOMINIOS_PRODUCCION = [
  'felixgrabiel.github.io'
];

/* SUPABASE (desde octubre 2026 los datos ya no están en Firebase).
   La página sigue hablando con «firebase / db / auth»: js/nucleo/00b-puente-supabase.js traduce esas llamadas a Supabase.
   - supabaseUrl / supabaseKey: dirección del proyecto y su clave PÚBLICA (publishable). Esa clave puede ir en la página:
     por sí sola no da acceso a nada; cada lectura y escritura la autoriza la base de datos según quién inició sesión.
   - projectId: solo es la etiqueta que se muestra en la consola y en la franja de PRUEBAS.
   Cada entorno tiene SU PROPIO proyecto de Supabase (creados el 11-10-2026) y sus datos nunca se mezclan:
     · PRODUCCION → proyecto ehtbwmvwoxcdefvlxttu      · PRUEBAS → proyecto mvxjopvnnagqytegtexi («GLACIAL pruebas»)
   Los dos tienen la misma estructura y las mismas reglas; las cuentas de usuario son distintas en cada uno. */
const CONFIG_PRUEBAS = {
  projectId: "supabase-pruebas-mvxjopvnnagqytegtexi",
  supabaseUrl: "https://mvxjopvnnagqytegtexi.supabase.co",
  supabaseKey: "sb_publishable_tV4MvKJ32QXgLVUz0ZE0zg_7lvODg1h"
};

const ENTORNO_PRUEBAS = !DOMINIOS_PRODUCCION
  .includes(String(window.location.hostname || '').trim().toLowerCase());

const ENTORNO = ENTORNO_PRUEBAS ? 'PRUEBAS' : 'PRODUCCION';

const CONFIG_PRODUCCION = {
  projectId: "supabase-ehtbwmvwoxcdefvlxttu",
  supabaseUrl: "https://ehtbwmvwoxcdefvlxttu.supabase.co",
  supabaseKey: "sb_publishable_pahErZVQnH-wDlDAOZ0UeA_OP72zRea"
};

const FIREBASE_CONFIG = ENTORNO_PRUEBAS ? CONFIG_PRUEBAS : CONFIG_PRODUCCION;

firebase.initializeApp(FIREBASE_CONFIG);

/* Qué proyecto se está usando (visible en la consola del navegador). */
console.info(
  '%cGLACIAL · entorno: ' + ENTORNO + ' · base de datos: ' + FIREBASE_CONFIG.projectId +
  ' · página: ' + window.location.origin,
  'font-weight:bold;padding:2px 8px;border-radius:4px;color:#fff;background:' +
  (ENTORNO_PRUEBAS ? '#c62828' : '#1b6e3a')
);

/* Franja roja fija en toda la app cuando se usa la base de PRUEBAS. */
if (ENTORNO_PRUEBAS) {
  const pintarFranjaPruebas = () => {
    if (document.getElementById('franja-entorno')) return;
    const franja = document.createElement('div');
    franja.id = 'franja-entorno';
    franja.textContent = 'BASE DE PRUEBAS · ' + FIREBASE_CONFIG.projectId + ' · no son datos de planta';
    franja.style.cssText =
      'position:fixed;top:0;left:0;right:0;height:22px;line-height:22px;z-index:2147483000;' +
      'background:#c62828;color:#fff;text-align:center;font:700 12px/22px system-ui,Arial,sans-serif;' +
      'letter-spacing:.06em;pointer-events:none;';
    document.body.appendChild(franja);
    document.body.style.paddingTop = '22px';
    document.body.classList.add('entorno-pruebas');
    document.title = '[PRUEBAS] ' + document.title;
  };
  if (document.body) pintarFranjaPruebas();
  else document.addEventListener('DOMContentLoaded', pintarFranjaPruebas);
}

const db = firebase.firestore();
const storage = firebase.storage();

/* =========================================================
   FIREBASE AUTHENTICATION (SEGURIDAD) — ver js/36-seguridad-auth.js
   =========================================================
   - Cada usuario tiene una cuenta real de Firebase Authentication.
     El "usuario" de siempre se convierte en un correo interno:
     usuario@AUTH_DOMINIO (no necesita ser un correo real).
   - La sesión dura mientras la pestaña esté abierta (como antes).
   - LOGIN_LEGACY_PERMITIDO: mientras haya usuarios que todavía no se
     migraron, pueden entrar con su contraseña anterior. Cuando todos
     estén migrados, cámbialo a false.
   - Las dos banderas (LOGIN_LEGACY_PERMITIDO y REGLAS_ESTRICTAS) se definen
     POR ENTORNO en ETAPAS_POR_ENTORNO: se puede activar la etapa 2 en PRUEBAS
     sin activarla en PRODUCCION. Cada proyecto de Firebase necesita sus propias
     reglas publicadas (ver firestore.rules.etapa1.txt / etapa2.txt).
   Requiere habilitar "Correo electrónico/contraseña" en la consola de
   Firebase (Authentication > Método de acceso).
   ========================================================= */

const AUTH_DOMINIO = 'glacial.app';

/* ETAPA DE SEGURIDAD DE CADA ENTORNO
   - LOGIN_LEGACY_PERMITIDO: true = quien aún no migró puede entrar con su contraseña antigua.
   - REGLAS_ESTRICTAS: true = ETAPA 2 (la lectura de datos exige sesión; reglas de
     firestore.rules.etapa2.txt). Pasarlo a true SOLO después de publicar esas reglas EN ESE
     PROYECTO de Firebase y de migrar a todos los usuarios de ese proyecto.
   Para ensayar la etapa 2: cambiar únicamente la fila PRUEBAS (REGLAS_ESTRICTAS:true,
   LOGIN_LEGACY_PERMITIDO:false). La fila PRODUCCION no se toca hasta el paso a producción. */
const ETAPAS_POR_ENTORNO = {
  PRODUCCION: { LOGIN_LEGACY_PERMITIDO: false, REGLAS_ESTRICTAS: true },
  PRUEBAS:    { LOGIN_LEGACY_PERMITIDO: false, REGLAS_ESTRICTAS: true }
};

/* TAREO EN UN DOCUMENTO POR TAREO (colección tareos/{id}, ver js/personal/13n-tareo-nube.js y docs/personal-tareo/tareo-guardado-concurrente.md).
   false = como siempre: todos los tareos en sync/tareos. true = cada tareo en su propio documento (se migra solo al guardarlo; sync/tareos
   queda de solo lectura y no se borra). Activarlo SOLO después de publicar en ESE proyecto las reglas con «match /tareos/{id}»
   (firestore.rules.etapa2.txt): sin ellas el Tareo no podría guardar. Probar primero en PRUEBAS. */
const TAREO_POR_DOCUMENTO_POR_ENTORNO = { PRODUCCION: true, PRUEBAS: true };   // desde 2026-10-23 en ambos: un documento por tareo evita los conflictos de sync/tareos (reglas tareos/{id} aplicadas en los dos proyectos)
window.TAREO_POR_DOCUMENTO = !!TAREO_POR_DOCUMENTO_POR_ENTORNO[ENTORNO];

const LOGIN_LEGACY_PERMITIDO = ETAPAS_POR_ENTORNO[ENTORNO].LOGIN_LEGACY_PERMITIDO;

const REGLAS_ESTRICTAS = ETAPAS_POR_ENTORNO[ENTORNO].REGLAS_ESTRICTAS;

console.info(
  'GLACIAL · seguridad (' + ENTORNO + '): reglas estrictas = ' + REGLAS_ESTRICTAS +
  ' · login con contraseña antigua = ' + LOGIN_LEGACY_PERMITIDO
);

const auth = (typeof firebase.auth === 'function') ? firebase.auth() : null;

/* Persistencia de la sesión de Firebase: SESSION = sobrevive a la recarga de ESTA pestaña y se pierde al cerrarla (política
   vigente; no se cambia a LOCAL). Se espera la promesa antes de iniciar sesión (36-seguridad-auth.js) y un fallo NO se silencia:
   queda en consola y en window.__authPersistenciaError (el login avisa que la sesión no se recordará al recargar). */
window.__authPersistenciaError = null;
window.__authPersistenciaLista = auth
  ? auth.setPersistence(firebase.auth.Auth.Persistence.SESSION).catch(err => {
      window.__authPersistenciaError = err || new Error('persistencia no disponible');
      console.error('GLACIAL · no se pudo fijar la persistencia de sesión (SESSION):', err && (err.code || err.message) || err);
    })
  : Promise.resolve();

const LINES = [
  { key:'PET1', name:'PET 1', ratioDefault:1920 },
  { key:'PET2', name:'PET 2', ratioDefault:1920 },
  { key:'B7L',  name:'B7L',   ratioDefault:600 },
  { key:'C20L', name:'C20L',  ratioDefault:250 },
  { key:'B20L', name:'B20L', ratioDefault:55 },
];


/* =========================================================
   LISTAS MAESTRAS GLACIAL
   ========================================================= */

const MARCAS_POR_LINEA = {

  PET1: [
    'Bells',
    'Scala',
    'Glacial',
    'Aro',
    'Cuisine',
    'Fontlife',
    'Merkat'
  ],

  PET2: [
    'Bells_Gas',
    'Bells_Manzana',
    'Bells_Maracuya',
    'Bells_Piña_Kion',
    'Scala_Gas',
    'Bells',
    'Scala',
    'scala_Manzana',
    'Scala_Maracuya',
    'Scala_Piña_Kion',
    'Cuisine',
    'Cuisine_Gas',
    'Glacial',
    'Aro',
    'San Jorgue',
    'Yaqua Farmacias',
    'Cuisine',
    'Merkat',
    'Fontlife',
    // botella producida sin etiqueta (sin marca) · 18/12/2026
    'SIN ETIQUETA'
  ],

  B7L: [
    'BELLS',
    'SCALA',
    'GLACIAL',
    'ARO',
    'FONTLIFE',
    'MERKAT',
    'CUISINE'
  ],

  C20L: [
    'Bells',
    'Scala',
    'Glacial',
    'Aro',
    'Merkat',
    'San Jorge',
    'Cuisine',
    'San Fernando'
  ],

  B20L: [
    'Glacial'
  ]

};


/*
   RATIO NOMINAL (BPH) POR PRESENTACIÓN

   Trasladado directamente de las fórmulas de Excel
   (SI.CONJUNTO / SI.ND) de PET1 y PET2.

   Las claves de este objeto son, a la vez, la lista de
   presentaciones que aparecen en el selector — así el
   dropdown y la tabla de ratios nunca quedan desincronizados.

   Si una presentación no está en esta tabla, el ratio es 0
   (igual que el SI.ND(...;0) de la fórmula original).
*/

const RATIOS_PRESENTACION_PET1 = {

  // ! IMPORTANTE: las presentaciones de agua se muestran como REGULAR.
  'Pack_Regular_2.5Lx6und': 1920,
  'Pack c/Sticker_Regular_2.5Lx6und': 1920,
  'Pack_Regular_SC_1Lx12und/lN': 2400

};

const RATIOS_PRESENTACION_PET2 = {

  // ! IMPORTANTE: PET2 ya no expone presentaciones con la palabra ALCALINA.
  // * Los formatos equivalentes quedan centralizados bajo la denominación REGULAR.
  'Pack_Regular_380mlx24und/la': 3300,
  'Pack_Regular_380mlx24und/ln': 6000,
  'Pack_Regular_625mlx6und/la': 3300,
  'Pack_Regular_625mlx6und/ln': 4500,
  'Pack_Regular_625mlx15und/la': 3300,
  'Pack_Regular_625mlx15und/ln': 5000,
  'Pack_Regular_1.5Lx6und': 2400,
  'Pack_Regular_SC_1Lx6und/la': 2200,
  'Pack_Regular_SC_1Lx6und/ln': 4000,
  'Pack_Regular_SC_1Lx12und/la': 2400,
  'Pack_Regular_SC_1Lx12und/ln': 4500,
  'Pack_Regular_TP_1Lx6und/la': 2200,
  'Pack_Regular_TP_1Lx6und/ln': 4500,
  'Pack_Regular_2.5Lx6und': 1920,
  'Pack c/Sticker_Regular_2.5Lx6und': 1920

};

// * Compatibilidad con registros históricos guardados con la denominación anterior.
// ? Esto evita modificar o borrar registros ya existentes en Firestore.
function normalizarPresentacionRegular(presentacion){

  return String(presentacion || '')
    .replace(/Alcalina\(Y\)/gi, 'Regular')
    .replace(/Alcalina/gi, 'Regular');

}


/*
   RATIO FIJO (no depende de la presentación)

   B7L    = 600
   C20L   = 250
   B20L   = 55 (pendiente de confirmar; se mantiene el
            valor que ya existía en el sistema)
*/

const RATIO_FIJO_B7L = 600;
const RATIO_FIJO_C20L = 250;
const RATIO_FIJO_B20L = 55;

/*
   CASO ESPECIAL B7L:
   Fontlife en presentación de 10 Litros
   tiene un ratio nominal distinto al resto de B7L.
*/
const RATIO_FONTLIFE_10L = 85;


/* =========================================================
   PRESENTACIONES POR LÍNEA

   Para PET1 y PET2, las opciones del selector son
   exactamente las claves de la tabla de ratios de arriba,
   así el ratio siempre coincide con la presentación elegida.
   ========================================================= */

const PRESENTACIONES_POR_LINEA = {

  PET1: Object.keys(RATIOS_PRESENTACION_PET1),

  PET2: Object.keys(RATIOS_PRESENTACION_PET2),

  B7L: [
    '7 Litros',
    '10 Litros'
  ],

  C20L: [
    'Caja 20 Litros'
  ],

  B20L: [
    'Bidón 20 Litros'
  ]

};


/* =========================================================
   OBTENER RATIO NOMINAL SEGÚN LÍNEA Y PRESENTACIÓN
   ========================================================= */

function obtenerRatioNominal(linea, presentacion, marca){

  if(linea === 'PET1'){

    return RATIOS_PRESENTACION_PET1[normalizarPresentacionRegular(presentacion)] ?? 0;

  }

  if(linea === 'PET2'){

    return RATIOS_PRESENTACION_PET2[normalizarPresentacionRegular(presentacion)] ?? 0;

  }

  if(linea === 'B7L'){

    const m = normalizarTexto(marca);

    const p = normalizarTexto(presentacion);


    /*
       Caso especial: Fontlife en presentación
       de 10 Litros tiene ratio 85 (no el fijo
       de B7L).
    */

    if(
      m === 'fontlife' &&
      p.includes('10')
    ){

      return RATIO_FONTLIFE_10L;

    }


    return RATIO_FIJO_B7L;

  }

  if(linea === 'C20L'){

    return RATIO_FIJO_C20L;

  }

  if(linea === 'B20L'){

    return RATIO_FIJO_B20L;

  }

  return 0;

}


/* =========================================================
   LISTAS DE HIELO
   ========================================================= */

/* Catálogo de productos de hielo: [marca, presentación]. Fuente: tabla «Presentación» de la planta. */
const PRODUCTOS_HIELO = [
  ['Certificado', '3 kg'],
  ['Rappi', '3 kg'],
  ['Glacial', '3 kg'],
  ["Bell's", '3 kg'],
  ['Listo', '3 kg'],
  ['Tottus CD', '3 kg'],
  ['Cusine & Co', '3 kg'],
  ['Molitalia', '3 kg'],
  ['San Fernando', '3 kg'],
  ['Hoteles', '3 kg'],
  ['Precio Uno', '1.5 kg'],
  ['Glacial', '1.5 kg'],
  ['Scala', '1.5 kg'],
  ['Listo', '1.5 kg'],
  ['Austral', '1.5 kg'],
  ['San Fernando', '1.5 kg']
];

const MARCAS_HIELO = [...new Set(PRODUCTOS_HIELO.map(p => p[0]))];

const PRESENTACIONES_HIELO = [
  '1.5 kg',
  '3 kg'
];


/* =========================================================
   PERSONAL
   =========================================================

   Cada línea tiene su propio set de posiciones/estaciones de
   trabajo, en el orden en que deben aparecer en la tabla de
   "Personal del turno". Cuando una posición se repite (p.ej.
   "Paletizado" dos o tres veces) es porque hay más de una
   persona asignada a esa misma estación en esa línea.

   Usa posicionesPersonalLinea(lineKey) para obtenerlas — cae
   en PERSONAL_POSICIONES (genérico) si la línea no está en
   este mapa (por ejemplo, una línea nueva que todavía no se
   ha configurado aquí).
   ========================================================= */

const PERSONAL_POSICIONES_POR_LINEA = {

  PET1: [
    'Sopladora',
    'Envasadora',
    'Etiquetadora',
    'Empaquetadora',
    'Apoyo Sopladora',
    'Revisión de tapas',
    'Pantallista',
    'Paletizado',
    'Paletizado'
  ],

  PET2: [
    'Sopladora',
    'Envasadora',
    'Etiquetadora',
    'Empaquetadora',
    'Apoyo Sopladora',
    'Revisión de tapas',
    'Pantallista',
    'Paletizado',
    'Paletizado'
  ],

  B7L: [
    'Sopladora 1',
    'Sopladora 2',
    'Rinser',
    'Envasadora',
    'Tapado',
    'Pase de Bidones',
    'Etiquetado 1',
    'Etiquetado 2',
    'Empaquetadora',
    'Paletizado',
    'Paletizado',
    'Paletizado'
  ],

  C20L: [
    'Armado de Cajas',
    'Pegado de Cajas Armadas',
    'Envasadora 1',
    'Envasadora 2',
    'Recepción de bolsas',
    'Pegado de Cajas con Bolsas',
    'Empaquetadora',
    'Paletizado',
    'Paletizado'
  ],

  B20L: [
    'Lavado Primario',
    'Lavado Secundario',
    'Envasadora',
    'Paletizado',
    'Paletizado'
  ]

};

/*
   Lista genérica de respaldo (fallback), por si en el futuro
   se agrega una línea que todavía no tiene sus posiciones
   definidas arriba.
*/
const PERSONAL_POSICIONES = [
  'Sopladora',
  'Envasadora',
  'Etiquetadora',
  'Empaquetadora',
  'Apoyo Sopladora',
  'Revisión de tapas',
  'Pantallista',
  'Paletizado'
];

function posicionesPersonalLinea(lineKey){

  return (
    PERSONAL_POSICIONES_POR_LINEA[lineKey] ||
    PERSONAL_POSICIONES
  );

}


/* =========================================================
   CARGOS DE TRABAJADORES (BASE DE DATOS DE PERSONAL)
   ========================================================= */

const CARGOS_TRABAJADOR = [
  'Operario',
  'Operario Polivalente',
  'Supervisor',
  'Técnico de Mantenimiento',
  'Técnico de Calidad',
  'Almacenero',
  'Montacarguista',
  'Practicante',
  'Otro'
];


/* =========================================================
   MERMAS
   ========================================================= */

const MERMA_ITEMS = [
  'Botellas',
  'Preformas',
  'Tapa Plana',
  'Tapa Sport Cap',
  'Etiqueta',
  'Polietileno'
];


/*
   COMPONENTES DE MERMA POR LÍNEA

   B7L tiene sus propios componentes (distintos a los de
   PET1/PET2): Bidones, Preformas, Tapa, Asa, Etiqueta y
   Polietileno 54cm. Las líneas que no aparecen aquí siguen
   usando la lista genérica (MERMA_ITEMS) de arriba.
*/

const MERMA_ITEMS_POR_LINEA = {

  B7L: [
    'Bidones',
    'Preformas',
    'Tapa',
    'Asa',
    'Etiqueta',
    'Polietileno 48cm'
  ],

  /*
     C20L (Caja 20 Litros): solo estos 4 componentes de
     merma, según lo indicado — antes usaba por error la
     lista genérica de PET (Botellas, Preformas, Tapa Plana,
     Tapa Sport Cap, Etiqueta, Polietileno), que no aplica a
     esta línea.
  */
  C20L: [
    'Cajas',
    'Bolsas Trilaminadas',
    'Tapa',
    'Polietileno 54 cm'
  ]

};


function obtenerItemsMerma(linea){

  return MERMA_ITEMS_POR_LINEA[linea] || MERMA_ITEMS;

}


/*
   DIVISORES DE CONVERSIÓN DE MERMA (peso en kg -> unidades)
   =========================================================

   ÚNICO lugar donde se define, por línea y componente, el
   número usado para convertir el peso ingresado (en kg) a
   unidades de merma. Si cambia el peso unitario de algún
   componente (por ejemplo, si la Tapa de B7L ya no pesa
   4.72 g), este es el único valor que hay que actualizar
   — 06-registro.js ya no repite estos números en ningún
   otro lado, los toma de aquí.

   Formas de definir cada componente:

   - Un número → fórmula estándar:
       unidades = round((peso × 1000) / número)

   - La palabra 'gramajePreforma' → el divisor no es fijo,
     es el gramaje de la preforma que se ingresa a mano en
     el cuadro de producción (Botellas/Preformas de PET).

   - Un objeto { divisor, sinMultiplicarPor1000, decimales }
     → para componentes cuyo peso ya viene expresado en la
     unidad que se necesita (ej. Polietileno, que se pesa en
     rollos de ~28 kg y no hay que multiplicar por 1000).
*/

const MERMA_DIVISORES_POR_LINEA = {

  PET1: {

    'Botellas':
      'gramajePreforma',

    'Preformas':
      'gramajePreforma',

    'Tapa Plana':
      1.34,

    'Tapa Sport Cap':
    
      1.34,

    'Etiqueta':
      { divisor: 0.00064, sinMultiplicarPor1000: true },

    'Polietileno':
      { divisor: 28, sinMultiplicarPor1000: true, decimales: 2 }

  },

  B7L: {

    'Bidones':
      90,

    'Preformas':
      90,

    'Tapa':
      4.72,

    'Asa':
      6.6,

    'Etiqueta':
      2.9,

    'Polietileno 48cm':
      { divisor: 28, sinMultiplicarPor1000: true, decimales: 2 }

  }

};

/* =========================================================
   MERMAS DE CAJAS 20L (C20L) — PESO CALCULADO EN KG
   =========================================================
   ÚNICA fuente de los factores físicos de C20L (no son costos).
   - entrada 'unidades': se captura la merma en UND (mermas[].unidades)
     y el peso calculado (mermas[].peso, kg) = UND × factor.
   - entrada 'peso': se captura el peso en kg en mermas[].pesoIngresadoKg
     (dato original, NUNCA se sobrescribe) y el peso calculado
     (mermas[].peso, kg) = pesoIngresadoKg × factor. No tiene UND.
   mermas[].peso es siempre el peso CALCULADO que consumen las vistas.
*/  
const MERMA_CONVERSION_FISICA_POR_LINEA = {
  C20L: {
    'Cajas':               { entrada: 'unidades', factor: 0.56   },
    'Bolsas Trilaminadas': { entrada: 'unidades', factor: 0.906  },
    'Tapa':                { entrada: 'unidades', factor: 0.1114 },
    'Polietileno 54 cm':   { entrada: 'peso',     factor: 0.36   }
  }
};
/* Conversión vigente guardada en Asistente › Conversiones (95-conversiones.js) para la FECHA DEL REPORTE.
   undefined = no hay documento, no se pudo leer o no hay entrada: se usan las tablas de arriba, como siempre. */
function mermaConfigVigente(linea, item, fecha){
  const C = typeof window !== 'undefined' ? window.glacialConversiones : null;
  if(!C || typeof C.config !== 'function') return undefined;
  try{ return C.config(linea, item, fecha); }catch(_){ return undefined; }
}
function mermaConversionFisica(linea, item, fecha){
  const c = mermaConfigVigente(linea, item, fecha);
  if(c && typeof c === 'object' && c.entrada) return c;
  return (MERMA_CONVERSION_FISICA_POR_LINEA[linea] || {})[item] || null;
}
/* Divisor de merma (kg → UND) vigente para la fecha del reporte; mismo formato que MERMA_DIVISORES_POR_LINEA. */
function mermaDivisor(linea, item, fecha){
  const c = mermaConfigVigente(linea, item, fecha);
  if(c !== undefined && c !== null && !(typeof c === 'object' && c.entrada)) return c;
  return (MERMA_DIVISORES_POR_LINEA[linea] || {})[item];
}

/* Etiqueta de PET1/PET2 (11/12/2026): la merma en kg se convierte con la tabla de etiquetas por kg de Asistente › Conversiones
   de etiquetas (95b-conversiones-etiquetas.js), según la PRESENTACIÓN del cuadro: 2.5 L usa etiqueta bobina (ANTIGUA), las demás
   ROLL FEED (como la receta: ETIQUETA_BOBINA_2_5L / ETIQUETA_RF_*). UND = kg × etiquetas por kg. Si no se reconoce la presentación
   o la tabla no está cargada → null y se usa el divisor de la línea, como antes. */
function mermaEtiquetaPorKg(linea, item, presentacion, fecha){
  if(item !== 'Etiqueta' || (linea !== 'PET1' && linea !== 'PET2')) return null;
  const N = typeof window !== 'undefined' ? window.GlacialEtiquetasNucleo : null;
  if(!N || typeof N.mlDe !== 'function') return null;
  const ml = N.mlDe(String(presentacion || '').replace(/x(\d)/gi, ' x$1'));
  if(!ml) return null;
  const tipo = N.existe('ROLL_FEED', ml) ? 'ROLL_FEED' : (N.existe('ANTIGUA', ml) ? 'ANTIGUA' : null);
  if(!tipo) return null;
  let porKg = null;
  try{
    const E = window.glacialEtiquetas;
    porKg = E && typeof E.porRollo === 'function' ? E.porRollo(tipo, ml, fecha) : N.porRollo(N.base(), tipo, ml, fecha);
  }catch(_){ porKg = N.porRollo(N.base(), tipo, ml, fecha); }
  return Number(porKg) > 0 ? { porKg: Number(porKg), tipo, ml } : null;
}

/* PET2 usa exactamente las mismas fórmulas que PET1. */
MERMA_DIVISORES_POR_LINEA.PET2 =
  MERMA_DIVISORES_POR_LINEA.PET1;


/* =========================================================
   PARADAS PROGRAMADAS (LISTA MAESTRA)
   ========================================================= */

const PARADAS_PROGRAMADAS = [
  'Charla de Ingreso Sup. Prod.',
  'Charla de Ingreso Sup. Calid.',
  'Refrigerio',
  'Limpieza de planta',
  'Inicio de turno (Encendido de Máquinas)',
  'Culminación de formato',
  'Llenado de Tanques',
  'Cambio de formato',
  'Cambio de cliente',
  'Reposición de insumos (Bobinas)',
  'Cierre de turno',
  'Encendido de máquinas'
];


/* =========================================================
   INTEGRACIÓN CON GOOGLE SHEETS (Apps Script) — LLENAR AQUÍ
   =========================================================
   SHEETS_URL   : URL de la aplicación web de Apps Script (termina en /exec).
   SHEETS_CLAVE : clave que el script verifica antes de escribir.
   Vacías = el envío a Google Sheets queda desactivado (el resto del
   sistema funciona igual). Ver js/34-integraciones.js.
   ========================================================= */

// APAGADA en TODOS los entornos (PRODUCCIÓN y PRUEBAS): con URL o clave vacías la app no envía nada
// a Google Sheets. El código de la integración (34-integraciones.js) se conserva. Para reactivarla,
// escribir aquí la URL del Apps Script y una clave NUEVA (no subir la clave real a un repositorio público).
const SHEETS_URL = '';

const SHEETS_CLAVE = '';


/* Tarjeta «Paradas de hoy» (Inicio): una parada ABIERTA que supera estos minutos pone la tarjeta en rojo
   (con alguna abierta por debajo es ámbar; sin abiertas, verde). Una pausa programada solo se alarma si
   además pasa de su duración estándar. Configurable: editar aquí. */
const PARADA_ALERTA_MIN = 30;

/* =========================================================
   CATÁLOGO DE MOTIVOS DE PARADA CON DURACIÓN ESTÁNDAR
   (CONFIGURABLE — editar aquí)
   =========================================================

   Lo usan los botones PAUSA PROGRAMADA / DETENER LÍNEA de Producción
   Actual y el cálculo central de tiempos (23b-tiempos-linea.js).

   estandarMin > 0 : el EXCESO sobre esa duración se cuenta como parada
                     NO programada (ej.: refrigerio de 75 min = 60
                     programada + 15 no programada).
   estandarMin = 0 : sin duración estándar; todo cuenta como programada.
   ========================================================= */

const CATALOGO_MOTIVOS_PARADA = {

  programadas: [
    { nombre:'Recepción de personal', estandarMin:10 },
    { nombre:'Habilitación',          estandarMin:5  },
    { nombre:'Orden y limpieza',      estandarMin:10 },
    { nombre:'Refrigerio',            estandarMin:60 }
  ],

  noProgramadas: [
    'Falta de paletas',
    'Falla de máquina',
    'Falta de insumos',
    'Falta de personal',
    'Calidad / producto no conforme',
    'Otro'
  ]

};

/* Lista completa de programadas: las del catálogo + las ya existentes (sin estándar). */
function listaMotivosProgramados(){

  const nombres = new Set(CATALOGO_MOTIVOS_PARADA.programadas.map(m => m.nombre));

  return [
    ...CATALOGO_MOTIVOS_PARADA.programadas,
    ...PARADAS_PROGRAMADAS
      .filter(nombre => !nombres.has(nombre))
      .map(nombre => ({ nombre, estandarMin:0 }))
  ];
}

function normalizarMotivoParada(texto){
  return String(texto || '').toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
}

/* Duración estándar (min) de un motivo programado; 0 si no tiene. */
function estandarMotivoParada(nombre){

  const clave = normalizarMotivoParada(nombre);

  const m = listaMotivosProgramados()
    .find(item => normalizarMotivoParada(item.nombre) === clave);

  return m ? Number(m.estandarMin) || 0 : 0;
}


/* =========================================================
   CAUSA DE LA PARADA NO PROGRAMADA (LISTA MAESTRA)
   =========================================================

   Solo aplica a "Paradas no programadas" (las programadas ya
   son siempre administrativas: charlas, refrigerio, limpieza,
   cambios de formato, etc., así que no necesitan causa).

   Se agrega esta clasificación porque graficos/Excel la usan
   para desglosar minutos de parada por motivo. El reporte
   "Impacto Económico" YA NO depende de este campo: agrupa las
   paradas no programadas por el motivo de la bitácora o, si no
   hay, por el texto de la descripción, sin importar la "Causa"
   que tengan asignada aquí.

   Los registros guardados ANTES de este cambio no tienen
   "causa" en sus paradas no programadas, pero eso ya no importa
   para Impacto Económico: esas paradas antiguas SÍ se cuentan;
   su motivo se deduce del texto de la descripción y, si no
   se puede, queda como "Sin motivo".
   ========================================================= */

const CAUSAS_PARADA_NO_PROGRAMADA = [
  'Falla de máquina',
  'Falta de insumos',
  'Falta de personal',
  'Calidad / producto no conforme',
  'Otro'
];


/* =========================================================
   VALORES UNITARIOS: ya NO se escriben en el código.
   =========================================================
   Los valores económicos (valor por línea + marca + presentación, costo de insumos y meta) viven en Firestore
   (valoresUnitarios), protegidos por Firestore Security Rules: solo Gerencia, identificada por su rol
   (por rol: Gerente General o Gerente), los puede leer y cambiar. Ver js/produccion/55-valores-economicos.js.
   ========================================================= */


/* =========================================================
   HORAS EXTRAS (registro con justificación y autorización)
   =========================================================
   Listas fáciles de editar. Las usa js/personal/47-horas-extras-registro.js (pestaña «Horas extras» del Tareo).
   · HORAS_EXTRAS_MOTIVOS: lista fija por área (el motivo es obligatorio).
   · HORAS_EXTRAS_AUTORIZADORES: roles (de Gestión de usuarios) que pueden aparecer en «Autorizado por» según el área.
   · HORAS_EXTRAS_MIN_JUSTIFICACION: mínimo de caracteres del detalle (también lo exige la regla del servidor).
   ========================================================= */
const HORAS_EXTRAS_MOTIVOS = {
  produccion: [
    'Cumplimiento del programa de producción',
    'Cobertura de falta / descanso',
    'Parada o avería',
    'Limpieza / sanitización',
    'Otro'
  ],
  mantenimiento: [
    'Correctivo / avería',
    'Preventivo programado',
    'Cambio de formato',
    'Cobertura de falta',
    'Otro'
  ]
};

const HORAS_EXTRAS_AUTORIZADORES = {
  produccion: ['Jefe de Producción', 'Jefe de Operaciones', 'Supervisor', 'Gerente General'],
  mantenimiento: ['Jefe de Operaciones', 'Mantenimiento', 'Gerente General']
};

const HORAS_EXTRAS_MIN_JUSTIFICACION = 15;
