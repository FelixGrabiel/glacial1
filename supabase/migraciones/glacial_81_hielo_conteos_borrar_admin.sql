-- GLACIAL · glacial_81 · HIELO: el Administrador puede borrar un CONTEO DE MÁQUINAS (con copia y motivo)      *** PRUEBAS: aplicada 11/12/2026 (prueba supabase/pruebas/hielo_conteos_borrar_admin.sql: 16/16) · PRODUCCIÓN: aplicada 11/12/2026 con OK del dueño (ensayo de anclas 1/1/1 antes; misma prueba 16/16 después) ***
--
-- Por qué (pedido del dueño, 11/12/2026): «Dame un historial de conteo y que solo el admin puede borrar». Hasta ahora (glacial_80) nadie podía
--   borrar un conteo de hieloConteos, ni el Administrador.
-- Qué hace (mismo método que glacial_77: cambia glacial_fs.autorizar() por «anclas» de texto; si un ancla no aparece exactamente una vez, se
--   detiene y no cambia nada):
--  1) La regla general «ninguna otra colección permite borrar» deja pasar también hieloConteos (además de hieloReportes).
--  2) hieloConteos · delete: solo el Administrador (marca «admin» de ctx()), con sesión, sin modo solo lectura ni cuenta de mantenimiento, y
--     sobre un conteo que existe. Crear y cambiar conteos no cambia.
--  3) Colección nueva hieloConteosEliminados (la copia del conteo borrado): solo «create» y solo el Administrador; id igual al documento y que
--     empiece por «<id del conteo>__»; eliminadoUid = quien borra; eliminadoEn = hora del servidor; motivo de al menos 5 letras; la copia
--     («conteo», un objeto). Nadie la cambia ni la borra. La página borra el conteo y crea la copia en la MISMA transacción.
-- No toca tablas ni datos. Se puede ejecutar más de una vez. Orden: PRUEBAS primero; PRODUCCIÓN con la aprobación del dueño.

do $m$
declare
  def text; nuevo text; cuenta integer;
  anc0 constant text := $q$ if accion = 'delete' and c is distinct from 'hieloReportes' then return false; end if;$q$;
  nue0 constant text := $q$ if accion = 'delete' and c not in ('hieloReportes', 'hieloConteos') then return false; end if;  -- glacial_81: también hieloConteos (solo Administrador)$q$;
  anc1 constant text := $q$   if accion = 'delete' or coalesce((k->>'solo')::boolean, false) or mant or not aut then return false; end if;$q$;
  nue1 constant text := $q$   if accion = 'delete' then  -- glacial_81: solo el Administrador borra un conteo (la página guarda antes una copia en hieloConteosEliminados)
     return coalesce((k->>'admin')::boolean, false) and aut and not mant and not solo and v is not null and v->>'id' = d;
   end if;
   if coalesce((k->>'solo')::boolean, false) or mant or not aut then return false; end if;$q$;
  anc2 constant text := $q$ elsif c = 'hieloConteos' then      -- glacial_80: conteo de máquinas de hielo$q$;
  nue2 constant text := $q$ elsif c = 'hieloConteosEliminados' then                                -- glacial_81: copia de un conteo de máquinas borrado (solo se crea)
   return accion = 'create' and coalesce((k->>'admin')::boolean, false) and aut and not mant and not solo
     and n->>'id' = d and n->>'eliminadoUid' = u and n->'eliminadoEn' = ahora
     and coalesce(length(btrim(n->>'motivo')), 0) >= 5 and jsonb_typeof(n->'conteo') = 'object' and starts_with(d, coalesce(n->'conteo'->>'id', '') || '__');
$q$ || anc2;
begin
  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'glacial_fs' and p.proname = 'autorizar';
  if def is null then raise exception 'glacial_fs.autorizar no existe'; end if;
  if position('glacial_80' in def) = 0 or position('glacial_77' in def) = 0 then raise exception 'faltan glacial_77 o glacial_80: no se cambia nada'; end if;
  nuevo := def;
  if position('glacial_81: también hieloConteos' in nuevo) = 0 then
    cuenta := (length(nuevo) - length(replace(nuevo, anc0, ''))) / length(anc0);
    if cuenta <> 1 then raise exception 'autorizar: ancla «ninguna otra colección permite borrar» encontrada % veces', cuenta; end if;
    nuevo := replace(nuevo, anc0, nue0);
  end if;
  if position('glacial_81: solo el Administrador borra un conteo' in nuevo) = 0 then
    cuenta := (length(nuevo) - length(replace(nuevo, anc1, ''))) / length(anc1);
    if cuenta <> 1 then raise exception 'autorizar: ancla de borrado de conteos encontrada % veces', cuenta; end if;
    nuevo := replace(nuevo, anc1, nue1);
  end if;
  if position($q$elsif c = 'hieloConteosEliminados' then$q$ in nuevo) = 0 then
    cuenta := (length(nuevo) - length(replace(nuevo, anc2, ''))) / length(anc2);
    if cuenta <> 1 then raise exception 'autorizar: ancla de la rama hieloConteos encontrada % veces', cuenta; end if;
    nuevo := replace(nuevo, anc2, nue2);
  end if;
  if nuevo = def then raise notice 'glacial_81 ya aplicada: no se cambia nada'; return; end if;
  execute nuevo;
end $m$;
