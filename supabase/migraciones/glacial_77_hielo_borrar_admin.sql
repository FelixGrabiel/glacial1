-- GLACIAL · glacial_77 · HIELO: el Administrador puede borrar un reporte (con copia y motivo)      *** PRUEBAS: aplicada (09/12/2026) · PRODUCCIÓN: aplicada (09/12/2026, con OK del dueño; la rama hieloEliminados faltó y se completó el mismo día, ver paso 2) ***
--
-- Por qué (pedido del dueño, 09/12/2026): en el Historial de Hielo quedan reportes abiertos por error (por ejemplo, un turno INTERMEDIO en 0).
-- Hasta ahora el servidor no dejaba borrar ningún reporte de Hielo, ni al Administrador.
-- Qué hace (mismo método que glacial_50 y glacial_66: cambia glacial_fs.autorizar() por «anclas» de texto; si un ancla no aparece exactamente una vez, se detiene
-- y no cambia nada):
--  1) hieloReportes · delete: solo el Administrador (marca «admin» de ctx()), con sesión, sin modo solo lectura ni cuenta de mantenimiento, y sobre un reporte que existe.
--     Para todos los demás, borrar sigue prohibido. Crear y cambiar reportes no cambia.
--  2) Colección nueva hieloEliminados (la copia del reporte borrado): solo «create» y solo el Administrador; exige el id igual al documento y que empiece por «<id del reporte>__» (cada borrado, una copia propia), eliminadoUid = quien
--     borra, eliminadoEn = hora del servidor, motivo de al menos 5 letras y la copia del reporte («reporte», un objeto). Nadie la cambia ni la borra.
--     La página borra el reporte y crea la copia en la MISMA transacción: o pasan las dos cosas o ninguna.
--  3) La regla general «ninguna otra colección permite borrar» deja pasar solo hieloReportes (donde el punto 1 exige al Administrador).
-- No toca ninguna tabla ni colección de Agua. Se puede ejecutar más de una vez. Orden: PRUEBAS primero; PRODUCCIÓN solo con la aprobación del dueño.

do $m$
declare
  def text; nuevo text; cuenta integer;
  anc0 constant text := $q$ if accion = 'delete' then return false; end if;                       -- ninguna otra colección permite borrar$q$;
  nue0 constant text := $q$ if accion = 'delete' and c is distinct from 'hieloReportes' then return false; end if;  -- ninguna otra colección permite borrar (glacial_77: salvo hieloReportes, solo Administrador)$q$;
  anc1 constant text := $q$     if accion = 'delete' or solo2 or mant or not aut then return false; end if;$q$;
  nue1 constant text := $q$     if accion = 'delete' then  -- glacial_77: solo el Administrador borra un reporte de Hielo (la página guarda antes una copia en hieloEliminados)
       return c = 'hieloReportes' and adm and aut and not solo2 and not mant and v is not null and v->>'id' = d;
     end if;
     if solo2 or mant or not aut then return false; end if;$q$;
  anc2 constant text := $q$ elsif c in ('hieloReportes','hieloProgramacion','hieloParametros') then$q$;
  nue2 constant text := $q$ elsif c = 'hieloEliminados' then                                       -- glacial_77: copia de un reporte de Hielo borrado (solo se crea)
   return accion = 'create' and coalesce((k->>'admin')::boolean, false) and aut and not mant and not solo
     and n->>'id' = d and n->>'eliminadoUid' = u and n->'eliminadoEn' = ahora
     and coalesce(length(btrim(n->>'motivo')), 0) >= 5 and jsonb_typeof(n->'reporte') = 'object' and starts_with(d, coalesce(n->'reporte'->>'id', '') || '__');
$q$ || anc2;
begin
  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'glacial_fs' and p.proname = 'autorizar';
  if def is null then raise exception 'glacial_fs.autorizar no existe'; end if;
  nuevo := def;
  -- cada parte se aplica solo si falta (la migración se puede ejecutar más de una vez)
  if position(nue0 in nuevo) = 0 then
    cuenta := (length(nuevo) - length(replace(nuevo, anc0, ''))) / length(anc0);
    if cuenta <> 1 then raise exception 'autorizar: ancla «ninguna otra colección permite borrar» encontrada % veces', cuenta; end if;
    nuevo := replace(nuevo, anc0, nue0);
  end if;
  if position('glacial_77: solo el Administrador borra' in nuevo) = 0 then
    cuenta := (length(nuevo) - length(replace(nuevo, anc1, ''))) / length(anc1);
    if cuenta <> 1 then raise exception 'autorizar: ancla de borrado de Hielo encontrada % veces', cuenta; end if;
    nuevo := replace(nuevo, anc1, nue1);
  end if;
  -- Se busca la rama completa (no la palabra sola): el paso 1) ya escribe «hieloEliminados» en un comentario. Con la búsqueda anterior,
  -- en PRODUCCIÓN este paso se saltó al aplicarla (09/12/2026) y crear la copia era rechazado; se corrigió el mismo día.
  if position($q$elsif c = 'hieloEliminados' then$q$ in nuevo) = 0 then
    cuenta := (length(nuevo) - length(replace(nuevo, anc2, ''))) / length(anc2);
    if cuenta <> 1 then raise exception 'autorizar: ancla de colecciones de Hielo encontrada % veces', cuenta; end if;
    nuevo := replace(nuevo, anc2, nue2);
  end if;
  -- 1.ª versión aplicada en PRUEBAS (09/12/2026) exigía el id de la copia igual al del reporte: un turno borrado dos veces chocaba. Ahora: «<id del reporte>__<marca de tiempo>».
  if position($q$and n->'reporte'->>'id' = d;$q$ in nuevo) > 0 then
    nuevo := replace(nuevo, $q$and n->'reporte'->>'id' = d;$q$, $q$and starts_with(d, coalesce(n->'reporte'->>'id', '') || '__');$q$);
  end if;
  if nuevo = def then raise notice 'glacial_77 ya aplicada: no se cambia nada'; return; end if;
  execute nuevo;
end $m$;
