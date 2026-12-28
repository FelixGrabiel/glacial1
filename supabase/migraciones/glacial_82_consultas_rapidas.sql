-- GLACIAL · glacial_82 · Consultas de colección rápidas (el sistema se puso lento el 28/12/2026)      *** PRUEBAS: aplicada (28/12/2026) · PRODUCCIÓN: aplicada (28/12/2026, pedido del dueño: «el sistema está lento, soluciona») ***
--
-- Por qué: desde la madrugada del 28/12 todas las pantallas respondían lento (mediana de 0,4 s a varios segundos, picos de 30-60 s y errores 500/504).
-- La base (instancia pequeña, 2 núcleos compartidos) quedó saturada por public.fs_consulta sobre auditoriaTareos (22 800 documentos y creciendo ~700/día):
--   · Panel de Administración › Auditoría: auditoriaTareos ordenada por «timestamp» desc, límite 200 → 18-34 s por lectura (no termina antes del
--     límite de tiempo y se repite con cada evento nuevo del Tareo). El orden recorría y ordenaba TODA la colección porque la ruta del campo iba como
--     parámetro ($3->0->>'campo'), así que ningún índice podía usarse, y la política de lectura (glacial_fs.puede_leer, plpgsql) se evaluaba en cada fila.
--   · Tareo › Auditoría (rango de fechaTareo): igual, más glacial_fs.listas_de por cada documento devuelto, que recalculaba glacial_fs.ctx() (≈3 ms) en
--     cada fila aunque el documento no tuviera listas partidas.
-- Qué hace (no cambia resultados, permisos ni formato):
--   1. fs_consulta escribe la ruta de cada campo como texto fijo (p. ej. f.datos #> '{timestamp}'::text[]) en vez de leerla del parámetro. Los valores
--      siguen yendo como parámetros. Así una consulta puede usar un índice por expresión sobre ese campo.
--   2. glacial_fs.listas_de mira primero si el documento tiene filas en fs_items; solo entonces comprueba el permiso (antes lo hacía siempre).
--   3. Índices por expresión (glacial_82b, se crean CONCURRENTLY fuera de una transacción) para los dos campos que se consultan en auditoriaTareos.
-- Vuelta atrás: volver a ejecutar las definiciones de glacial_67 (listas_de) y la fs_consulta anterior (está en el historial de git de este archivo:
-- la única diferencia es format(... %L ...) en lugar de $2->%s->>'campo' / $3->%s->>'campo') y borrar los índices fs_docs_ts_idx y fs_docs_fecha_tareo_idx.

create or replace function public.fs_consulta(p_c text, p_filtros jsonb default '[]'::jsonb, p_orden jsonb default '[]'::jsonb, p_limite integer default null::integer)
returns jsonb
language plpgsql
stable
set search_path to ''
as $function$
declare v_sql text; v_cond text := ''; v_ord text := ''; i integer; f jsonb; v_op text; v_res jsonb; v_ruta text;
        v_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if p_c is null or length(p_c) = 0 then raise exception 'fs: colección inválida'; end if;
  if jsonb_typeof(p_filtros) = 'array' then
    for i in 0 .. jsonb_array_length(p_filtros) - 1 loop
      f := p_filtros->i;
      v_op := case f->>'op' when '==' then '=' when '<' then '<' when '<=' then '<=' when '>' then '>' when '>=' then '>=' end;
      if v_op is null or coalesce(f->>'campo','') = '' then raise exception 'fs: filtro no admitido'; end if;
      v_ruta := format('%L::text[]', string_to_array(f->>'campo', '.')::text);    -- glacial_82: ruta fija (permite índices)
      v_cond := v_cond || format(' and glacial_fs.val(f.datos #> %s) %s glacial_fs.val($2->%s->''valor'')', v_ruta, v_op, i);
    end loop;
  end if;
  if jsonb_typeof(p_orden) = 'array' then
    for i in 0 .. jsonb_array_length(p_orden) - 1 loop
      f := p_orden->i;
      if coalesce(f->>'campo','') = '' then raise exception 'fs: orden no admitido'; end if;
      v_ruta := format('%L::text[]', string_to_array(f->>'campo', '.')::text);    -- glacial_82
      v_cond := v_cond || format(' and (f.datos #> %s) is not null', v_ruta);
      v_ord := v_ord || case when v_ord = '' then '' else ', ' end
            || format('glacial_fs.val(f.datos #> %s) %s', v_ruta, case when lower(coalesce(f->>'dir','asc')) = 'desc' then 'desc' else 'asc' end);
    end loop;
  end if;
  v_ord := v_ord || case when v_ord = '' then '' else ', ' end || 'f.id asc';
  v_sql := 'select coalesce(jsonb_agg(jsonb_build_object(''id'', s.id, ''datos'', s.datos || glacial_fs.listas_de($1, s.id, s.datos), ''version'', s.version) order by s.n), ''[]''::jsonb) from ('
        || 'select f.id, f.datos, f.version, row_number() over (order by ' || v_ord || ') n from public.fs_docs f '
        || 'where f.coleccion = $1 and f.eliminado_en is null' || v_cond
        || ' order by ' || v_ord || case when p_limite is not null and p_limite > 0 then format(' limit %s', p_limite) else '' end || ') s';
  execute v_sql into v_res using p_c, p_filtros, p_orden;
  return jsonb_build_object('docs', v_res, 'ahora', v_ms);
end $function$;

create or replace function glacial_fs.listas_de(p_c text, p_d text, p_datos jsonb)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $f$
  select case
    -- glacial_82: casi ningún documento tiene listas partidas; sin filas no hace falta calcular el permiso (glacial_fs.ctx() cuesta ~3 ms por llamada)
    when not exists (select 1 from public.fs_items i where i.coleccion = p_c and i.doc = p_d and i.eliminado_en is null) then '{}'::jsonb
    when glacial_fs.puede_leer(glacial_fs.ctx(), p_c, p_d, p_datos) then
      coalesce((select jsonb_object_agg(x.campo, x.lista)
                  from (select i.campo, jsonb_agg(i.datos order by i.pos, i.id) as lista
                          from public.fs_items i
                         where i.coleccion = p_c and i.doc = p_d and i.eliminado_en is null
                         group by i.campo) x), '{}'::jsonb)
    else '{}'::jsonb end
$f$;

revoke all on function glacial_fs.listas_de(text, text, jsonb) from public;
grant execute on function glacial_fs.listas_de(text, text, jsonb) to authenticated;

-- glacial_82b · ejecutar APARTE, fuera de una transacción (CONCURRENTLY no bloquea los guardados mientras se construye):
-- create index concurrently if not exists fs_docs_ts_idx on public.fs_docs (coleccion, glacial_fs.val(datos #> '{timestamp}'::text[]) desc, id) where eliminado_en is null;
-- create index concurrently if not exists fs_docs_fecha_tareo_idx on public.fs_docs (coleccion, glacial_fs.val(datos #> '{fechaTareo}'::text[])) where eliminado_en is null;
