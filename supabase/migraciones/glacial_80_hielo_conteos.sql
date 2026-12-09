-- GLACIAL · glacial_80 · CONTEO DE MÁQUINAS DE HIELO (js/hielo/98c-hielo-conteo.js · docs/hielo/conteo-maquinas.md)   *** PRUEBAS: aplicada 09/12/2026 · PRODUCCIÓN: aplicada 09/12/2026 con OK del dueño y verificada ***
--
-- Colección nueva:
--   · hieloConteos/{AAAA-MM-DD_TURNO}  (TURNO = DÍA o NOCHE, el bloque del Inicio). Bolsas por caída y minutos por caída de cada máquina
--       (M1, M2, M3 L1, M3 L2, M4…M7), contadas con las máquinas vacías, y el horario del turno.
--       Crear y editar: quien registra Hielo (marca «hielo» de ctx()), con id = documento y el autor = quien guarda.
--       Nada se borra. Nadie en modo Visualizar (solo) ni la cuenta compartida de mantenimiento escribe.
-- Lectura: cualquier usuario con sesión, salvo la cuenta compartida de mantenimiento (como el resto de Hielo).
-- No cambia datos. Se puede ejecutar más de una vez. Si un punto de inserción no se encuentra exactamente una vez, se detiene sin cambiar nada.
-- Orden: PRUEBAS primero; PRODUCCIÓN con la aprobación del dueño.

do $m$
declare
  def text; cuenta integer;
  anc_fin constant text := E'\n end if;\n return false;';
  rama_aut constant text := $r$
 elsif c = 'hieloConteos' then      -- glacial_80: conteo de máquinas de hielo
   if accion = 'delete' or coalesce((k->>'solo')::boolean, false) or mant or not aut then return false; end if;
   if n->>'id' is distinct from d or n->>'actualizadoUid' is distinct from u then return false; end if;
   return coalesce((k->>'hielo')::boolean, false);
$r$;
  rama_leer constant text := E'\n elsif c = ''hieloConteos'' then return aut and not mant;  -- glacial_80';
begin
  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'glacial_fs' and p.proname = 'autorizar';
  if def is null then raise exception 'glacial_fs.autorizar no existe'; end if;
  if position('glacial_80' in def) = 0 then
    cuenta := (length(def) - length(replace(def, anc_fin, ''))) / length(anc_fin);
    if cuenta <> 1 then raise exception 'autorizar: punto de inserción encontrado % veces', cuenta; end if;
    execute replace(def, anc_fin, rama_aut || anc_fin);
  end if;

  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'glacial_fs' and p.proname = 'puede_leer';
  if def is null then raise exception 'glacial_fs.puede_leer no existe'; end if;
  if position('glacial_80' in def) = 0 then
    cuenta := (length(def) - length(replace(def, anc_fin, ''))) / length(anc_fin);
    if cuenta <> 1 then raise exception 'puede_leer: punto de inserción encontrado % veces', cuenta; end if;
    execute replace(def, anc_fin, rama_leer || anc_fin);
  end if;
end $m$;
