-- GLACIAL · glacial_76 · CONVERSIONES DE ETIQUETAS (apParametros/conversionesEtiquetas · js/asistente/95b-conversiones-etiquetas.js) *** APLICADA en PRUEBAS y PRODUCCIÓN (04/12/2026) ***
--
-- Por qué: cuántas etiquetas trae cada rollo (ROLL FEED / ANTIGUA (TERMO)) por presentación, con versiones y fecha de vigencia.
-- La tabla oficial vive en el código (versión 0); el documento solo guarda las versiones nuevas.
-- Qué permite: crear y editar el documento apParametros/conversionesEtiquetas SOLO a quien tiene «administrar factores» (ap_fac),
--   con autor y hora del servidor, versión +1, historial +1 y la lista «conversiones» que SOLO SE AGREGA (una entrada por guardado):
--   ninguna versión anterior se puede modificar ni borrar. Nunca se borra el documento.
-- La lectura ya existía (apParametros: usuarios autenticados, salvo mantenimiento compartido).
-- No cambia datos. Se puede ejecutar más de una vez. Si el punto de inserción no se encuentra exactamente una vez, se detiene sin cambiar nada.
-- Orden: PRUEBAS primero; PRODUCCIÓN con la aprobación del dueño.

do $m$
declare
  def text; cuenta integer;
  anc constant text := $a$return d = 'merma' and (fac or val) and autor and ver and hist$a$;
  bloque constant text := $b$-- glacial_76: conversiones de etiquetas (versiones que solo se agregan)
       if d = 'conversionesEtiquetas' then
         return fac and autor and ver and hist and n->>'id' = 'conversionesEtiquetas'
           and glacial_fs.lista_solo_agrega(c, d, 'conversiones', v, n, meta)
           and coalesce(glacial_fs.largo(n, meta->'conteos', 'conversiones') between 1 and 2000, false);
       end if;
       $b$;
begin
  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'glacial_fs' and p.proname = 'autorizar';
  if def is null then raise exception 'glacial_fs.autorizar no existe'; end if;
  if position('glacial_76' in def) > 0 then return; end if;                                   -- ya aplicada
  cuenta := (length(def) - length(replace(def, anc, ''))) / length(anc);
  if cuenta <> 1 then raise exception 'autorizar: punto de inserción encontrado % veces', cuenta; end if;
  def := replace(def, anc, bloque || anc);
  execute def;
end $m$;
