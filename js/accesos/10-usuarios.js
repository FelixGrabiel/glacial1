/* =============================================================
   GESTIÓN DE USUARIOS
   Parte del sistema GLACIAL — dividido a partir de app.js

   Incluye:
   - Crear usuarios
   - Eliminar usuarios
   - Editar permisos
   - Activar/desactivar permisos
   - Todos los permisos
   - Permisos automáticos según rol
   - Protección del administrador principal
   ============================================================= */


/* =========================================================
   ROLES CON TODOS LOS PERMISOS
   ========================================================= */

function rolTieneTodosLosPermisos(rol){

  return (
    rol === 'Administrador'
  );

}


/* =========================================================
   ABRIR GESTIÓN DE USUARIOS
   ========================================================= */

function openUsersModal(){

  if(!puedeGestionarPersonal()){

    alert('No tienes permiso para gestionar usuarios.');
    return;

  }


  const root=document.getElementById('modal-root');


  root.innerHTML=`

    <div class="modal-backdrop"
         onclick="if(event.target===this)closeModal()">

      <div class="modal">

        <div class="modal-head">

          <h3>Gestionar usuarios</h3>

          <button
            class="modal-close"
            onclick="closeModal()">

            ✕

          </button>

        </div>


        <div class="modal-body">


          <!-- =================================================
               LISTA DE USUARIOS
               ================================================= -->

          <div class="section-title">
            Usuarios registrados
          </div>


          <div
            class="userlist"
            id="userlist">
          </div>


          <!-- =================================================
               MIGRAR CONTRASEÑAS
               ================================================= -->

          <div
            class="actions-row"
            style="margin-top:8px;">

            <button
              class="btn btn-ghost btn-sm"
              onclick="migrarTodasLasPasswords()">

              🔒 Migrar contraseñas antiguas a formato seguro

            </button>

            ${
              typeof esAdministradorSeguridad==='function' &&
              esAdministradorSeguridad()
                ? `
                  <button
                    class="btn btn-primary btn-sm"
                    onclick="migrarUsuariosASeguro()">

                    🛡 Migrar usuarios a cuentas seguras

                  </button>

                  <button
                    class="btn btn-ghost btn-sm"
                    onclick="respaldarDatosClave()"
                    title="Descarga un archivo con usuarios, perfiles, accesos y trabajadores">

                    💾 Respaldar usuarios y trabajadores

                  </button>

                  <button
                    class="btn btn-ghost btn-sm"
                    onclick="comprobarMigracion()"
                    title="Revisa si todos tienen cuenta segura y si ya se puede pasar a la etapa 2">

                    ✅ Comprobar migración

                  </button>

                  <button
                    class="btn btn-ghost btn-sm"
                    onclick="limpiarCredencialesLegadas()"
                    title="Borra password, hash y sal de los usuarios que ya tienen cuenta segura">

                    🧹 Limpiar contraseñas antiguas${
                      typeof contarCredencialesLegadas==='function' &&
                      contarCredencialesLegadas()
                        ? ` (${contarCredencialesLegadas()})`
                        : ''
                    }

                  </button>
                `
                : ''
            }

          </div>


          <!-- =================================================
               NUEVO USUARIO
               ================================================= -->

          <div
            class="section-title"
            style="margin-top:18px;">

            Nuevo usuario

          </div>


          <div class="grid grid-2">


            <div class="field-sm">

              <label>Nombre completo</label>

              <input
                id="nu-nombre"
                
                placeholder="Ej. Jesús García">

            </div>


            <div class="field-sm">

              <label>Usuario</label>

              <input
                id="nu-username"
                placeholder="Ej. jesus.garcia">

            </div>


            <div class="field-sm">

              <label>Contraseña</label>

              <input
                id="nu-password"
                type="text">

            </div>


            <div class="field-sm">

              <label>Puesto</label>

              <input
                id="nu-puesto"
                placeholder="Ej. Jefe de Operaciones">

            </div>


            <div class="field-sm">

              <label>Rol interno</label>

              <select
                id="nu-rol"
                onchange="cambiarRolNuevoUsuario()">

                <option value="Personalizado">
                  Personalizado
                </option>

                <option value="Administrador">
                  Administrador
                </option>

                <option value="Jefe de Producción">
                  Jefe de Producción
                </option>

                <option value="Supervisor">
                  Supervisor
                </option>

                <option value="Asistente de Producción">
                  Asistente de Producción
                </option>

                <option value="Jefe de Operaciones">
                  Jefe de Operaciones
                </option>

                <option value="Gerente General">
                  Gerente General
                </option>

                <option value="Mantenimiento">Mantenimiento</option>
                <option value="mantenimiento_compartido">Mantenimiento · cuenta compartida (identificación por PIN)</option>
                <option value="almacen_compartido">Almacén · cuenta compartida (identificación por PIN)</option>
                ${(window.glacialAdminConfig?window.glacialAdminConfig.rolesPropios():[]).map(r=>`<option value="${escaparHtml(r)}">${escaparHtml(r)}</option>`).join('')}
                <option value="RRHH">RRHH</option>
                <option value="Ventas">Ventas</option>
                <option value="Planificación">Planificación</option>
                <option value="Ventas y Planificación">Ventas y Planificación</option>

              </select>

            </div>


            <div
              class="field-sm"
              id="nu-linea-wrap"
              style="display:none;">

              <label>Línea asignada</label>

              <select id="nu-linea">

                <option value="">
                  Todas las líneas
                </option>

                ${LINES.map(l=>`

                  <option value="${l.key}">
                    ${l.name}
                  </option>

                `).join('')}

              </select>

            </div>

            <div class="field-sm" id="nu-horario-inicio-wrap" style="display:none;">
              <label>Horario supervisor · Inicio</label>
              <input id="nu-horario-inicio" type="time">
            </div>

            <div class="field-sm" id="nu-horario-fin-wrap" style="display:none;">
              <label>Horario supervisor · Fin</label>
              <input id="nu-horario-fin" type="time">
            </div>


          </div>


          <!-- =================================================
               PERMISOS
               ================================================= -->

          <div
            class="section-title"
            style="margin-top:18px;">

            Permisos

          </div>


          <div style="
            border:1px solid var(--line);
            border-radius:10px;
            padding:12px;
            background:#fafcfb;
          ">


            <label style="
              display:flex;
              align-items:center;
              gap:8px;
              font-weight:700;
              margin-bottom:10px;
              cursor:pointer;
            ">

              <input
                type="checkbox"
                id="nu-permisos-todos"
                onchange="cambiarTodosLosPermisos(this.checked)">

              Todos los permisos

            </label>


            <div style="
              display:grid;
              grid-template-columns:
                repeat(2,minmax(0,1fr));
              gap:8px 16px;
            ">


              ${htmlPermisosPorArea({clase:'permiso-check',onchange:'actualizarEstadoTodosLosPermisos()'})}


            </div>

          </div>


          <div
            class="small-muted"
            style="margin-top:8px;">

            El puesto es libre.
            Los permisos controlan lo que el usuario puede
            ver y hacer dentro del sistema.

          </div>


          <div class="actions-row">

            <button
              class="btn btn-primary"
              onclick="addUser()">

              Crear usuario

            </button>

          </div>


        </div>

      </div>

    </div>

  `;


  renderUserList();

  toggleLineaField();

}


/* =========================================================
   CAMBIAR ROL DEL NUEVO USUARIO
   =========================================================

   Administrador
   Jefe de Producción
   Jefe de Operaciones

   => Todos los permisos automáticamente.

   Los demás roles
   => Permisos personalizados.
   ========================================================= */

function cambiarRolNuevoUsuario(){

  const rol=
    document.getElementById('nu-rol')?.value;


  if(!rol) return;


  const master=
    document.getElementById(
      'nu-permisos-todos'
    );


  const checks=
    document.querySelectorAll(
      '.permiso-check'
    );


  const tieneTodos=
    rolTieneTodosLosPermisos(rol);


  /*
     Si el rol tiene todos los permisos
  */

  if(tieneTodos){

    if(master){
      master.checked=true;
    }


    checks.forEach(
      c=>{
        c.checked=true;
        c.disabled=true;
      }
    );


    /*
       Mostrar aviso visual en el formulario
    */

    mostrarAvisoPermisosAutomaticos(
      'Este rol tiene automáticamente todos los permisos.'
    );

  }

  /*
     Si el rol NO tiene todos
  */

  else{

    if(master){
      master.checked=false;
    }


    checks.forEach(
      c=>{
        const sugeridos = PERMISOS_SUGERIDOS_POR_ROL;   // plantillas por rol: definidas en js/nucleo/02-estado.js (las lee también el Panel de Administración)
        c.checked=(sugeridos[rol] || []).includes(c.value);
        c.disabled=false;
      }
    );


    quitarAvisoPermisosAutomaticos();

  }


  toggleLineaField();

}


/* =========================================================
   AVISO DE PERMISOS AUTOMÁTICOS
   ========================================================= */

function mostrarAvisoPermisosAutomaticos(texto){

  let aviso=
    document.getElementById(
      'aviso-permisos-automaticos'
    );


  if(!aviso){

    const master=
      document.getElementById(
        'nu-permisos-todos'
      );


    if(!master) return;


    aviso=
      document.createElement('div');

    aviso.id=
      'aviso-permisos-automaticos';


    aviso.style.cssText=`

      margin-top:8px;
      padding:8px 10px;
      border-radius:8px;
      background:#eaf5fb;
      border:1px solid #b9dceb;
      color:#0877A6;
      font-size:12px;
      font-weight:600;

    `;


    master
      .closest('label')
      ?.parentElement
      ?.appendChild(aviso);

  }


  aviso.textContent=
    'ℹ️ '+texto;

}


/* =========================================================
   QUITAR AVISO
   ========================================================= */

function quitarAvisoPermisosAutomaticos(){

  const aviso=
    document.getElementById(
      'aviso-permisos-automaticos'
    );


  if(aviso){
    aviso.remove();
  }

}


/* =========================================================
   RENDERIZAR LISTA DE USUARIOS
   ========================================================= */

function renderUserList(){

  const container=
    document.getElementById(
      'userlist'
    );


  if(!container) return;


  const users=
    loadUsers();


  if(!users.length){

    container.innerHTML=`

      <div
        class="small-muted"
        style="padding:15px;">

        No hay usuarios registrados.

      </div>

    `;

    return;

  }


  container.innerHTML=
    users.map(u=>{

      const p=
        normalizarPermisosUsuario(u);


      const ptxt=
        p==='todos'
          ? 'Todos los permisos'
          : `${p.length} permiso(s)`;


      const esAdmin=
        u.rol==='Administrador' ||
        u.username==='admin';


      return `

        <div class="userlist-row">


          <div style="flex:1;">

            <div style="
              font-weight:600;
              margin-bottom:3px;
            ">

              ${escaparHtml(
                u.nombre
              )}

            </div>


            <div class="small-muted">

              ${escaparHtml(
                u.username
              )}

              ·

              ${escaparHtml(
                u.puesto ||
                u.rol ||
                'Sin puesto'
              )}

              ${
                u.linea
                  ? ' · '+escaparHtml(u.linea)
                  : ''
              }

              ${
                u.rol==='Supervisor' && u.horarioInicio && u.horarioFin
                  ? ' · '+escaparHtml(u.turnoSupervisor || clasificarTurnoPorHorario(u.horarioInicio,u.horarioFin))+
                    ' '+escaparHtml(u.horarioInicio)+'–'+escaparHtml(u.horarioFin)
                  : ''
              }

              · ${ptxt}

              ${
                u.whatsapp
                  ? ' · 📱 '+escaparHtml(u.whatsapp)+(u.programacionWhatsapp===true?' (envía programación)':'')
                  : ''
              }

            </div>


          </div>


          <div style="
            display:flex;
            gap:6px;
            align-items:center;
            flex-wrap:wrap;
          ">


            <!-- =============================================
                 EDITAR PERMISOS
                 ============================================= -->

            ${
              puedeGestionarPersonal()
                ? `

                  <button
                    class="btn btn-ghost btn-sm"
                    onclick="editarPermisosUsuario('${escaparHtml(u.username)}')">

                    🔐 Editar permisos

                  </button>

                `
                : ''
            }


            <!-- =============================================
                 WHATSAPP (25/11/2026: el bot reconoce quién envía la programación)
                 ============================================= -->

            ${
              typeof puedeEditarWhatsappUsuario==='function' && puedeEditarWhatsappUsuario()
                ? `

                  <button
                    class="btn btn-ghost btn-sm"
                    onclick="editarWhatsappUsuario('${escaparHtml(u.username)}')">

                    📱 WhatsApp

                  </button>

                `
                : ''
            }


            <!-- =============================================
                 RESTABLECER CONTRASEÑA (cuenta segura)
                 ============================================= -->

            ${
              typeof esAdministradorSeguridad==='function' &&
              esAdministradorSeguridad()
                ? `

                  <button
                    class="btn btn-ghost btn-sm"
                    title="${u.authUid ? 'Cuenta segura' : 'Aún sin cuenta segura'}"
                    onclick="restablecerClaveUsuario('${escaparHtml(u.username)}')">

                    🔑 ${u.authUid ? 'Restablecer contraseña' : 'Crear cuenta segura'}

                  </button>

                `
                : ''
            }


            <!-- =============================================
                 ELIMINAR
                 ============================================= -->

            ${
              u.username!=='admin'
                ? `

                  <button
                    class="btn btn-danger btn-sm"
                    onclick="removeUser('${escaparHtml(u.username)}')">

                    Eliminar

                  </button>

                `
                : ''
            }


          </div>


        </div>

      `;

    }).join('');

}


/* =========================================================
   MOSTRAR / OCULTAR LÍNEA
   ========================================================= */

function toggleLineaField(){

  const wrap=
    document.getElementById(
      'nu-linea-wrap'
    );


  const rol=
    document.getElementById(
      'nu-rol'
    );


  if(!wrap || !rol) return;


  const esSupervisor = rol.value==='Supervisor';

  wrap.style.display = esSupervisor ? 'block' : 'none';

  const horarioInicioWrap =
    document.getElementById('nu-horario-inicio-wrap');

  const horarioFinWrap =
    document.getElementById('nu-horario-fin-wrap');

  if(horarioInicioWrap){
    horarioInicioWrap.style.display = esSupervisor ? 'block' : 'none';
  }

  if(horarioFinWrap){
    horarioFinWrap.style.display = esSupervisor ? 'block' : 'none';
  }

}


/* =========================================================
   CAMBIAR TODOS LOS PERMISOS
   ========================================================= */

function cambiarTodosLosPermisos(checked){

  const rol=
    document.getElementById(
      'nu-rol'
    )?.value;


  /*
     Los roles administrativos tienen
     todos los permisos obligatoriamente.
  */

  if(
    rolTieneTodosLosPermisos(rol)
  ){

    checked=true;

  }


  document
    .querySelectorAll(
      '.permiso-check'
    )
    .forEach(
      c=>{

        if(!c.disabled){
          c.checked=checked;
        }

      }
    );


  actualizarEstadoTodosLosPermisos();

}


/* =========================================================
   ACTUALIZAR ESTADO "TODOS"
   ========================================================= */

function actualizarEstadoTodosLosPermisos(){

  const checks=
    Array.from(
      document.querySelectorAll(
        '.permiso-check'
      )
    );


  const master=
    document.getElementById(
      'nu-permisos-todos'
    );


  if(
    master &&
    checks.length
  ){

    master.checked=
      checks.every(
        c=>c.checked
      );

  }


  /*
     Si el rol es administrativo,
     siempre debe quedar marcado.
  */

  const rol=
    document.getElementById(
      'nu-rol'
    )?.value;


  if(
    master &&
    rolTieneTodosLosPermisos(rol)
  ){

    master.checked=true;

  }

}


/* =========================================================
   AGREGAR USUARIO
   ========================================================= */

async function addUser(){

  if(!puedeGestionarPersonal()){

    alert(
      'No tienes permiso para crear usuarios.'
    );

    return;

  }


  const nombre=
    document.getElementById(
      'nu-nombre'
    ).value.trim();


  const username=
    document.getElementById(
      'nu-username'
    ).value.trim();


  const password=
    document.getElementById(
      'nu-password'
    ).value;


  const puesto=
    document.getElementById(
      'nu-puesto'
    ).value.trim();


  const rol=
    document.getElementById(
      'nu-rol'
    ).value;


  const linea=
    rol==='Supervisor'
      ? document.getElementById(
          'nu-linea'
        ).value || null
      : null;

  const horarioInicio=
    rol==='Supervisor'
      ? (document.getElementById('nu-horario-inicio')?.value || '')
      : '';

  const horarioFin=
    rol==='Supervisor'
      ? (document.getElementById('nu-horario-fin')?.value || '')
      : '';

  const turnoSupervisor=
    rol==='Supervisor'
      ? clasificarTurnoPorHorario(horarioInicio,horarioFin)
      : '';


  /*
     Determinar permisos.

     Si el rol es:
     Administrador
     Jefe de Producción
     Jefe de Operaciones

     => TODOS

     De lo contrario:
     => permisos seleccionados
  */

  let seleccionados=
    Array.from(
      document.querySelectorAll(
        '.permiso-check:checked'
      )
    ).map(
      c=>c.value
    );

  if(rol==='Supervisor'){
    seleccionados=[
      ...new Set([
        ...seleccionados.filter(
          permiso=>permiso!=='gestionarPersonal'
        ),
        'avanceProduccion'
      ])
    ];
  }


  let todos=
    rolTieneTodosLosPermisos(rol);


  /*
     Para roles personalizados,
     se respeta la selección manual.
  */

  if(!todos){

    todos=
      document.getElementById(
        'nu-permisos-todos'
      )?.checked
      ||
      seleccionados.length===
      PERMISOS_APP.length;

  }


  if(rol==='Supervisor' && (!horarioInicio || !horarioFin)){
    alert('Para un Supervisor debes configurar hora de inicio y hora de fin.');
    return;
  }

  if(
    !nombre ||
    !username ||
    !password ||
    !puesto
  ){

    alert(
      'Completa nombre, usuario, contraseña y puesto.'
    );

    return;

  }


  if(
    !todos &&
    !seleccionados.length
  ){

    alert(
      'Selecciona al menos un permiso.'
    );

    return;

  }


  const users=
    loadUsers();


  if(
    users.some(
      u=>
        String(
          u.username||''
        ).toLowerCase()
        ===
        username.toLowerCase()
    )
  ){

    alert(
      'Ese usuario ya existe.'
    );

    return;

  }


  /*
     Cuenta segura (Firebase Authentication): la contraseña escrita aquí
     es TEMPORAL; la persona la cambia al entrar. Si no se puede crear
     (por ejemplo, el método aún no está activado en Firebase), se ofrece
     guardar con el sistema anterior.
  */
  let seguro=null;

  if(typeof crearCuentaSegura==='function'){

    try{

      // Si ya existe una cuenta vieja con ese nombre en Authentication (usuarios borrados antes), se usa el siguiente correo libre.
      seguro=
        typeof crearCuentaSeguraLibre==='function'
          ? await crearCuentaSeguraLibre(
              username,
              password
            )
          : await crearCuentaSegura(
              username,
              password,
              0
            );

    }catch(e){

      console.warn('Cuenta segura no creada:',e);

      if(
        !confirm(
          'No se pudo crear la cuenta segura ('+
          (e&&e.code?e.code:(e&&e.message)||e)+
          ').\n\n¿Guardar con el sistema anterior de contraseña?'
        )
      ){

        return;

      }

    }

  }


  const cred=
    seguro
      ? null
      : await crearCredencialPassword(
          password
        );


  users.push({

    nombre,

    username,

    ...(
      seguro
        ? {
            authUid:seguro.uid,
            authEmail:seguro.email,
            authIdx:seguro.idx||0
          }
        : {
            salt:cred.salt,
            passwordHash:cred.passwordHash
          }
    ),

    puesto,

    rol,

    permisos:
      todos ? 'todos' : seleccionados,

    permisosGestionVersion:1,

    linea,
    horarioInicio,
    horarioFin,
    turnoSupervisor

  });


  saveUsers(users);

  renderUserList();


  /*
     Limpiar formulario
  */

  document.getElementById(
    'nu-nombre'
  ).value='';


  document.getElementById(
    'nu-username'
  ).value='';


  document.getElementById(
    'nu-password'
  ).value='';


  document.getElementById(
    'nu-puesto'
  ).value='';


  document.querySelectorAll(
    '.permiso-check'
  ).forEach(
    c=>{
      c.checked=false;
      c.disabled=false;
    }
  );


  const master=
    document.getElementById(
      'nu-permisos-todos'
    );


  if(master){
    master.checked=false;
  }


  const rolSelect=
    document.getElementById(
      'nu-rol'
    );


  if(rolSelect){
    rolSelect.value='Personalizado';
  }


  quitarAvisoPermisosAutomaticos();

  toggleLineaField();

}


/* =========================================================
   EDITAR PERMISOS DE USUARIO
   ========================================================= */

function editarPermisosUsuario(username){

  if(!puedeGestionarPersonal()){

    alert(
      'No tienes permiso para editar permisos de usuarios.'
    );

    return;

  }


  const users=
    loadUsers();


  const usuario=
    users.find(
      u=>
        String(u.username)
          .toLowerCase()
        ===
        String(username)
          .toLowerCase()
    );


  if(!usuario){

    alert(
      'No se encontró el usuario.'
    );

    return;

  }


  /*
     Administrador principal protegido
  */

  const esAdminPrincipal=
    usuario.username==='admin';


  const permisos=
    normalizarPermisosUsuario(
      usuario
    );


  const todos=
    permisos==='todos';


  const HP=window.glacialPermisosFinos||window.glacialPermisosHielo;   // Hielo + «ver» pantallas (02d)
  const seleccionados=
    todos
      ? PERMISOS_APP.map(
          p=>p.key
        )
      : (planificacionPermitida(usuario) && !permisos.includes('planificacion')
          ? [...permisos,'planificacion']   // lo trae por defecto su rol
          : permisos);
  // Hielo (21/11/2026): las casillas muestran lo que la persona PUEDE hacer hoy (lo que trae su rol, lo que se le dio y sin lo que se le quitó).
  if(HP&&!todos){
    const sinHielo=seleccionados.filter(k=>!HP.CLAVES.includes(k));
    seleccionados.length=0;
    seleccionados.push(...sinHielo,...HP.efectivas(usuario));
  }


  const root=
    document.getElementById(
      'modal-root'
    );


  root.innerHTML=`

    <div
      class="modal-backdrop"
      onclick="if(event.target===this)closeModal()">

      <div class="modal">


        <div class="modal-head">

          <h3>
            Editar permisos
          </h3>


          <button
            class="modal-close"
            onclick="closeModal()">

            ✕

          </button>

        </div>


        <div class="modal-body">


          <div style="
            padding:12px;
            border-radius:10px;
            background:#f3f6f9;
            margin-bottom:16px;
          ">


            <div style="
              font-weight:700;
              font-size:15px;
            ">

              ${escaparHtml(
                usuario.nombre ||
                usuario.username
              )}

            </div>


            <div class="small-muted">

              Usuario:
              ${escaparHtml(
                usuario.username
              )}

              ·

              ${escaparHtml(
                usuario.puesto ||
                usuario.rol ||
                'Sin puesto'
              )}

            </div>


          </div>


          ${
            esAdminPrincipal
              ? `

                <div style="
                  padding:12px;
                  border-radius:10px;
                  background:#fff8e1;
                  border:1px solid #f0d98c;
                  margin-bottom:14px;
                ">

                  🔒
                  El administrador principal
                  conserva todos los permisos.

                </div>

              `
              : ''
          }


          <div style="
            border:1px solid var(--line);
            border-radius:10px;
            padding:12px;
            background:#fafcfb;
          ">


            <label style="
              display:flex;
              align-items:center;
              gap:8px;
              font-weight:700;
              margin-bottom:10px;
              cursor:${esAdminPrincipal
                ? 'not-allowed'
                : 'pointer'};
            ">


              <input
                type="checkbox"
                id="edit-permisos-todos"
                ${todos?'checked':''}
                ${esAdminPrincipal?'disabled':''}
                onchange="cambiarTodosPermisosEdicion(this.checked)">


              Todos los permisos


            </label>


            <div style="
              display:grid;
              grid-template-columns:
                repeat(2,minmax(0,1fr));
              gap:8px 16px;
            ">


              ${htmlPermisosPorArea({clase:'permiso-edit-check',onchange:'actualizarEstadoPermisosEdicion()',seleccionados:seleccionados,deshabilitado:esAdminPrincipal})}


            </div>


          </div>


          <div
            class="actions-row"
            style="margin-top:16px;">


            <button
              class="btn btn-ghost"
              onclick="openUsersModal()">

              Cancelar

            </button>


            ${
              !esAdminPrincipal
                ? `

                  <button
                    class="btn btn-primary"
                    onclick="guardarPermisosUsuario('${escaparHtml(usuario.username)}')">

                    💾 Guardar permisos

                  </button>

                `
                : ''
            }


          </div>


        </div>

      </div>

    </div>

  `;

}


/* =========================================================
   CAMBIAR TODOS LOS PERMISOS — EDICIÓN
   ========================================================= */

function cambiarTodosPermisosEdicion(checked){

  document
    .querySelectorAll(
      '.permiso-edit-check'
    )
    .forEach(
      c=>c.checked=checked
    );


  actualizarEstadoPermisosEdicion();

}


/* =========================================================
   ACTUALIZAR ESTADO "TODOS" — EDICIÓN
   ========================================================= */

function actualizarEstadoPermisosEdicion(){

  const checks=
    Array.from(
      document.querySelectorAll(
        '.permiso-edit-check'
      )
    );


  const master=
    document.getElementById(
      'edit-permisos-todos'
    );


  if(
    master &&
    checks.length
  ){

    master.checked=
      checks.every(
        c=>c.checked
      );

  }

}


/* =========================================================
   GUARDAR PERMISOS
   ========================================================= */

function guardarPermisosUsuario(username){

  if(!puedeGestionarPersonal()){

    alert(
      'No tienes permiso para modificar permisos.'
    );

    return;

  }


  /*
     Administrador principal protegido
  */

  if(username==='admin'){

    alert(
      'Los permisos del administrador principal están protegidos.'
    );

    return;

  }


  const users=
    loadUsers();


  const index=
    users.findIndex(
      u=>
        String(
          u.username
        ).toLowerCase()
        ===
        String(
          username
        ).toLowerCase()
    );


  if(index===-1){

    alert(
      'No se encontró el usuario.'
    );

    return;

  }


  const seleccionados=
    Array.from(
      document.querySelectorAll(
        '.permiso-edit-check:checked'
      )
    ).map(
      c=>c.value
    );


  const todos=
    document.getElementById(
      'edit-permisos-todos'
    )?.checked
    ||
    seleccionados.length===
    PERMISOS_APP.length;


  if(
    !todos &&
    !seleccionados.length
  ){

    alert(
      'El usuario debe tener al menos un permiso.'
    );

    return;

  }


  // Guardar exactamente la selección hecha por Administración.
  // Los roles de solo consulta siguen limitados por normalizarPermisosUsuario(),
  // pero ahora pueden conservar permisos seguros como recibirAlertasProduccion.
  // Planificación: si el rol la trae por defecto y se desmarcó, se guarda '-planificacion' (quitada a propósito).
  const sinPlanificacion =
    !todos && !seleccionados.includes('planificacion') &&
    ROLES_PLANIFICACION.includes(String(users[index].rol||'').trim());
  // Hielo: lo marcado se guarda como permiso dado; lo desmarcado que su rol traía por defecto se guarda como «-permiso» (quitado a propósito).
  const conHielo=
    (!todos&&(window.glacialPermisosFinos||window.glacialPermisosHielo))
      ? (window.glacialPermisosFinos||window.glacialPermisosHielo).aplicar(String(users[index].rol||'').trim(),seleccionados)
      : seleccionados;
  users[index].permisos=
    todos ? 'todos' : (sinPlanificacion ? [...conHielo,'-planificacion'] : conHielo);
  users[index].permisosGestionVersion=1;


  saveUsers(users);


  alert(
    `Permisos de "${username}" actualizados correctamente.`
  );


  openUsersModal();

}


/* =========================================================
   MIGRAR CONTRASEÑAS ANTIGUAS
   ========================================================= */

async function migrarTodasLasPasswords(){

  if(!puedeGestionarPersonal()){

    alert(
      'No tienes permiso para hacer esto.'
    );

    return;

  }


  const users=
    loadUsers();


  let migrados=0;


  for(
    const u of users
  ){

    if(
      !u.passwordHash &&
      u.password
    ){

      const cred=
        await crearCredencialPassword(
          u.password
        );


      delete u.password;


      u.salt=
        cred.salt;


      u.passwordHash=
        cred.passwordHash;


      migrados++;

    }

  }


  if(migrados===0){

    alert(
      'Todas las contraseñas ya están en formato seguro (hash + salt).'
    );

    return;

  }


  saveUsers(users);


  alert(
    `Listo: se migraron ${migrados} contraseña(s) a formato seguro.`
  );


  renderUserList();

}


/* =========================================================
   ELIMINAR USUARIO
   ========================================================= */

function removeUser(username){

  if(!puedeGestionarPersonal()){

    alert(
      'No tienes permiso para eliminar usuarios.'
    );

    return;

  }


  /*
     Administrador principal protegido
  */

  if(username==='admin'){

    alert(
      'El usuario administrador principal no puede eliminarse.'
    );

    return;

  }


  if(
    !confirm(
      `¿Eliminar al usuario "${username}"?`
    )
  ){

    return;

  }


  /*
     Eliminación intencional: se quita exactamente a este usuario de la lista ACTUAL de
     Firestore (transacción). La protección de saveUsers() contra listas desactualizadas
     no se toca. Después se actualizan perfiles y accesos y se anota el correo de la cuenta
     de Authentication, que sigue existiendo y se borra a mano (ver comprobarMigracion()).
  */
  Promise.resolve(eliminarUsuarioEnFirestore(username))
    .then(async r=>{

      if(!r||!r.ok){
        alert((r&&r.motivo)||'No se pudo eliminar al usuario.');
        renderUserList();
        return;
      }

      if(r.yaNoExiste){
        alert('El usuario "'+username+'" ya no existía en la lista.');
        renderUserList();
        return;
      }

      if(typeof publicarPerfiles==='function'){
        await publicarPerfiles();
      }

      const eliminado=r.eliminado;
      if(
        eliminado && eliminado.authEmail &&
        typeof registrarCuentaAntigua==='function' &&
        typeof esAdministradorSeguridad==='function' &&
        esAdministradorSeguridad()
      ){
        await registrarCuentaAntigua({
          email:eliminado.authEmail,
          uid:eliminado.authUid || '',
          username,
          motivo:'ELIMINADO'
        });
      }

      renderUserList();

    })
    .catch(e=>{
      console.warn('Eliminar usuario:',e);
      alert('No se pudo eliminar al usuario: '+((e&&e.message)||e));
      renderUserList();
    });

}
