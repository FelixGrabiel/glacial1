-- GLACIAL · glacial_78 · CALENDARIO DE FERIADOS: adminConfig/feriados      *** PRUEBAS: aplicada (09/12/2026, 8 casos ok) · PRODUCCIÓN: aplicada (09/12/2026, con OK del dueño; 5 casos verificados) ***
--
-- Qué hace: el documento adminConfig/feriados se puede crear o cambiar (solo el Administrador, con adm_panel, como el resto de adminConfig: glacial_60).
--   Guarda los días que agrega el Administrador (no laborables por decreto, regionales, de la empresa) y los feriados nacionales que desactiva:
--   {id:'feriados', dias:[{fecha,nombre,tipo}], quitados:['AAAA-MM-DD'], version, motivo, uid, …}. Los feriados nacionales están en el código
--   (js/nucleo/02c-feriados.js): sin este documento el Tareo usa solo esos.
-- Cambio: glacial_fs.adm_config_valida acepta el id 'feriados' y exige que dias y quitados sean listas. Lo demás queda igual (versión + 1, motivo ≥ 10, uid).
-- Antes de reemplazar, comprueba que la función es la de glacial_60 (misma lista de ids); si no, se detiene sin cambiar nada. Se puede ejecutar más de una vez.
-- Orden: PRUEBAS (mvxjopvnnagqytegtexi) primero; PRODUCCIÓN solo con la aprobación del dueño.

do $m$
declare def text;
begin
  select pg_get_functiondef('glacial_fs.adm_config_valida(jsonb,text,text,jsonb)'::regprocedure) into def;
  if position('''feriados''' in def) > 0 then raise notice 'glacial_78 ya aplicada'; return; end if;
  if position($t$d in ('tolerancias', 'roles', 'anuncio', 'mantenimiento', 'alertas', 'sesion', 'respaldos')$t$ in def) = 0 then
    raise exception 'adm_config_valida no es la de glacial_60: revisar antes de aplicar';
  end if;
  execute $f$
create or replace function glacial_fs.adm_config_valida(n jsonb, d text, u text, v jsonb)
returns boolean language sql immutable set search_path = '' as $b$
  select coalesce(
    d in ('tolerancias', 'roles', 'anuncio', 'mantenimiento', 'alertas', 'sesion', 'respaldos', 'feriados')
    and n->>'id' = d and n->>'uid' = u
    and jsonb_typeof(n->'version') = 'number' and (n->>'version')::numeric = coalesce(case when jsonb_typeof(v->'version') = 'number' then (v->>'version')::numeric end, 0) + 1
    and jsonb_typeof(n->'motivo') = 'string' and char_length(btrim(n->>'motivo')) >= 10
    and (d <> 'feriados' or (jsonb_typeof(n->'dias') = 'array' and jsonb_typeof(n->'quitados') = 'array')), false)
$b$;
$f$;
  revoke all on function glacial_fs.adm_config_valida(jsonb, text, text, jsonb) from public, anon, authenticated;
end
$m$;
