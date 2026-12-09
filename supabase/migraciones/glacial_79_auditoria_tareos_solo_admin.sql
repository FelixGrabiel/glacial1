-- GLACIAL · glacial_79 · La Auditoría de tareos (colección auditoriaTareos) solo la lee el Administrador      *** PRUEBAS: aplicada (09/12/2026, 5 casos ok) · PRODUCCIÓN: aplicada (09/12/2026, con OK del dueño; verificada) ***
--
-- Pedido del dueño (09/12/2026): «la auditoría en RRHH … no lo pueden ver ellos, solo el admin».
-- Antes: glacial_fs.puede_leer dejaba leer auditoriaTareos a cualquier cuenta con sesión (aut and not mant), así que ocultar el botón no bastaba.
-- Ahora: solo la lee quien tiene la marca 'admin' de glacial_fs.ctx() (rol = 'Administrador'). incidenciasNoProduccion sigue igual (aut and not mant).
-- La ESCRITURA no cambia: todos siguen registrando sus eventos (40-tareo-auditoria.js), solo crear.
-- Quién más lee auditoriaTareos: el Panel de Administración (Auditoría consolidada, 111), que ya es solo del Administrador.
-- Cambio por ancla de texto: si el ancla no aparece exactamente una vez, se detiene sin cambiar nada. Se puede ejecutar más de una vez.
-- Orden: PRUEBAS primero; PRODUCCIÓN solo con la aprobación del dueño.

do $m$
declare
  def text; cuenta integer;
  anc constant text := $q$ elsif c in ('auditoriaTareos','incidenciasNoProduccion') then return aut and not mant;$q$;
  nue constant text := $q$ elsif c = 'auditoriaTareos' then return coalesce((k->>'admin')::boolean, false);  -- glacial_79: solo el Administrador
 elsif c = 'incidenciasNoProduccion' then return aut and not mant;$q$;
begin
  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'glacial_fs' and p.proname = 'puede_leer';
  if def is null then raise exception 'glacial_fs.puede_leer no existe'; end if;
  if position('glacial_79' in def) = 0 then
    cuenta := (length(def) - length(replace(def, anc, ''))) / length(anc);
    if cuenta <> 1 then raise exception 'puede_leer: ancla encontrada % veces; no se cambia nada', cuenta; end if;
    execute replace(def, anc, nue);
  end if;
end $m$;
