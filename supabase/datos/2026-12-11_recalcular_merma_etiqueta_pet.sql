-- GLACIAL · Recalcular las UND de merma de Etiqueta de PET1 y PET2 desde el 01/12/2026 · pedido del dueño el 11/12/2026
--
-- Por qué: la merma de etiqueta (kg) se convertía a UND con un divisor fijo por línea (PET2: 0,64 g → ~1 562/kg; PET1, desde el
--   01/12, ~570/kg) sin mirar la presentación. Ejemplo (Nayeli): PET2 Scala 625 ml 08/12 NOCHE, 0,25 kg → 391 UND; debe ser 875.
--   Desde el 11/12/2026 el Registro usa la tabla de etiquetas por kg (Asistente › Conversiones de etiquetas) según la presentación
--   del cuadro: 2.5 L = bobina/ANTIGUA 570; 380 ml = 5 000; 625 ml = 3 500; 1 L = 2 250; 1.5 L = 1 600 (ROLL FEED), como la receta.
-- Qué cambia: solo mermas[].unidades y cuadros[].mermas[].unidades del ítem «Etiqueta» con peso > 0, en los reportes vigentes de
--   PET1/PET2 con fecha >= 2026-12-01. UND = redondeo(kg × etiquetas por kg) con la presentación del cuadro (si está vacía, la del
--   reporte); mermas[] del reporte (copia del primer cuadro) usa la presentación del reporte. El peso (kg) NO cambia.
--   Registros sube de versión para que los equipos abiertos reciban el cambio en vivo.
-- RESPALDO: el documento sync/records y cada registro cambiado tal como estaba, en glacial_fs.respaldo_docs.
-- Seguridad: se detiene si alguna presentación con merma de etiqueta no se reconoce, o si cambiarían más de 200 registros.
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen, y no queda nada guardado.
-- Estado: APLICADO en PROD el 11/12/2026, después de publicar el PR #268 (ensayo previo OK). 26 registros de PET2 (01/12 a 10/12), respaldados;
--   Registros quedó en v15342. Verificado: PET2 Scala 625 ml 08/12 NOCHE = 875 UND y ninguna merma de etiqueta de PET2 quedó con el cálculo anterior.

-- Etiquetas por kg según la presentación (temporal: solo vive en esta sesión; mismo criterio que mermaEtiquetaPorKg en 01-config.js).
create or replace function pg_temp.etq_kg(p text) returns integer language sql immutable as $f$
  select case
    when p ~* '2[.,]5\s*l' then 570
    when p ~* '380\s*ml' then 5000
    when p ~* '625\s*ml' then 3500
    when p ~* '1[.,]5\s*l' then 1600
    when p ~* '(^|[^0-9.,])1\s*l' then 2250
  end
$f$;

do $etq$
declare
  ensayo constant boolean := true;
  v_desde constant text := '2026-12-01';
  v_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  rdoc record; v_prox bigint; v_n integer; v_cambios integer; v_resumen text; v_sin text;
begin
  select * into rdoc from public.fs_docs where coleccion = 'sync' and id = 'records' for update;

  create temp table _etq on commit drop as
  with r as (
    select id, pos, v, datos from public.fs_items
     where coleccion = 'sync' and doc = 'records' and campo = 'items' and eliminado_en is null
       and datos->>'linea' in ('PET1','PET2') and datos->>'fecha' >= v_desde
  ),
  fx as (
    select r.*,
      (select jsonb_agg(case when m->>'item' = 'Etiqueta' and coalesce((m->>'peso')::numeric, 0) > 0 and pg_temp.etq_kg(r.datos->>'presentacion') is not null
              then jsonb_set(m, '{unidades}', to_jsonb(round((m->>'peso')::numeric * pg_temp.etq_kg(r.datos->>'presentacion'))::int)) else m end order by o)
         from jsonb_array_elements(coalesce(r.datos->'mermas', '[]'::jsonb)) with ordinality e(m, o)) as mermas_n,
      (select jsonb_agg(
         case when jsonb_typeof(c->'mermas') = 'array' then jsonb_set(c, '{mermas}', coalesce((
           select jsonb_agg(case when m->>'item' = 'Etiqueta' and coalesce((m->>'peso')::numeric, 0) > 0
                                  and pg_temp.etq_kg(coalesce(nullif(c->>'presentacion', ''), r.datos->>'presentacion')) is not null
             then jsonb_set(m, '{unidades}', to_jsonb(round((m->>'peso')::numeric
                    * pg_temp.etq_kg(coalesce(nullif(c->>'presentacion', ''), r.datos->>'presentacion')))::int)) else m end order by o2)
             from jsonb_array_elements(c->'mermas') with ordinality e2(m, o2)), '[]'::jsonb)) else c end order by o)
         from jsonb_array_elements(coalesce(r.datos->'cuadros', '[]'::jsonb)) with ordinality e(c, o)) as cuadros_n
    from r
  )
  select id, pos, v, datos as antes,
         datos || jsonb_strip_nulls(jsonb_build_object('mermas', case when datos ? 'mermas' then mermas_n end,
                                                       'cuadros', case when datos ? 'cuadros' then cuadros_n end)) as despues
    from fx;
  delete from _etq where antes = despues;

  -- presentaciones con merma de etiqueta que no se reconocen
  select string_agg(distinct p, ' | ') into v_sin from (
    select coalesce(nullif(c->>'presentacion', ''), i.datos->>'presentacion') p
      from public.fs_items i, jsonb_array_elements(coalesce(i.datos->'cuadros', '[]'::jsonb)) c, jsonb_array_elements(coalesce(c->'mermas', '[]'::jsonb)) m
     where i.coleccion = 'sync' and i.doc = 'records' and i.eliminado_en is null and i.datos->>'linea' in ('PET1','PET2') and i.datos->>'fecha' >= v_desde
       and m->>'item' = 'Etiqueta' and coalesce((m->>'peso')::numeric, 0) > 0) x
   where pg_temp.etq_kg(p) is null;
  if v_sin is not null then raise exception 'presentación sin conversión de etiqueta: %; no se hace nada', v_sin; end if;

  select count(*) into v_cambios from _etq;
  if v_cambios = 0 then raise exception 'no hay nada que recalcular; no se hace nada'; end if;
  if v_cambios > 200 then raise exception 'cambiarían % registros (más de 200); no se hace nada', v_cambios; end if;

  select string_agg(format('%s %s %s: %s', e.antes->>'fecha', e.antes->>'linea', coalesce(e.antes->>'turno', ''),
           (select string_agg(format('%s %s kg %s→%s', coalesce(nullif(ca->>'presentacion',''), e.antes->>'presentacion'), ma->>'peso', ma->>'unidades', md->>'unidades'), '; ')
              from jsonb_array_elements(e.antes->'cuadros') with ordinality a(ca, k)
              join jsonb_array_elements(e.despues->'cuadros') with ordinality d(cd, k2) on k = k2,
                   jsonb_array_elements(ca->'mermas') with ordinality am(ma, j)
              join jsonb_array_elements(cd->'mermas') with ordinality dm(md, j2) on j = j2
             where ma->>'item' = 'Etiqueta' and ma->>'unidades' is distinct from md->>'unidades')), ' || ' order by e.antes->>'fecha')
    into v_resumen from _etq e;

  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'records', rdoc.version, rdoc.datos, rdoc.conteos,
          jsonb_build_object('motivo', 'recalcular merma Etiqueta PET1/PET2 desde 2026-12-01',
            'items_antes', (select jsonb_agg(jsonb_build_object('id', id, 'pos', pos, 'datos', antes, 'v', v)) from _etq)));

  v_prox := rdoc.version + 1;
  update public.fs_items i set datos = e.despues, actualizado_en = now(), v = v_prox
    from _etq e where i.coleccion = 'sync' and i.doc = 'records' and i.campo = 'items' and i.id = e.id;
  get diagnostics v_n = row_count;
  if v_n <> v_cambios then raise exception 'se cambiaron % filas en vez de %; no se guarda nada', v_n, v_cambios; end if;
  update public.fs_docs set version = v_prox, tocados = v_cambios, actualizado_en = now(), actualizado_por = null,
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'records';

  if ensayo then raise exception 'ENSAYO OK (nada guardado) · Registros v% → % · % registros · %', rdoc.version, v_prox, v_cambios, v_resumen; end if;
  raise notice 'APLICADO · Registros v% → % · % registros · %', rdoc.version, v_prox, v_cambios, v_resumen;
end $etq$;
