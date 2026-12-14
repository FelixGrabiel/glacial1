-- PET2 · 14/12/2026 · DÍA: restaura «Falla de máquina — Purgado de Env» (5 min) en el formato 625 ml (Scala Gas).
-- La asistente la cargó sin marca, salió en 1 L y la borró a las 13:32; no la volvió a cargar.
-- Pedido del dueño (14/12/2026): «Sí, agrega el purgado al 625».
-- Sigue a 2026-12-14_paradas_625_pet2.sql (las otras 4 paradas del 625 ya tienen la marca).
--
-- Qué hace (documento sync/avancesTurno, lista paradasOperativas):
--   · Restaura avp_1797272487111_vqpu17 (posición libre) con marca Scala_Gas y presentación 625 ml.
--   · Sube el conteo de paradasOperativas en 1 y la versión del documento en 1.
--   · No toca otras paradas ni sync/records.
-- RESPALDO: la fila y el documento tal como están, en glacial_fs.respaldo_docs.
-- Ensayo: ensayo := true (lanza «ENSAYO OK» y no guarda nada).
-- Estado: APLICADO en PROD el 14/12/2026 (ensayo OK; Avance v1020 → 1021; conteo 2211 → 2212, cuadra con las filas vivas).
do $corr$
declare
  ensayo constant boolean := true;
  v_ms constant bigint := (extract(epoch from now()) * 1000)::bigint;
  marca constant text := 'Scala_Gas';
  pres constant text := 'Pack_Regular_625mlx15und/ln';
  usuario constant text := 'Administrador (corrección de datos)';
  casos jsonb := jsonb_build_array(
    jsonb_build_object('id','avp_1797272487111_vqpu17','borrada',true,'desc','Falla de máquina — Purgado de Env','min',5));
  c jsonb; it record; ddoc record; v_prox bigint; v_n int; restauradas int := 0;
  respaldo jsonb := '[]'::jsonb; v_res text := '';
begin
  select * into ddoc from public.fs_docs where coleccion = 'sync' and id = 'avancesTurno' for update;
  v_prox := ddoc.version + 1;

  for c in select * from jsonb_array_elements(casos) loop
    select * into it from public.fs_items
     where coleccion = 'sync' and doc = 'avancesTurno' and campo = 'paradasOperativas' and id = c->>'id' for update;
    if it is null then raise exception '% no existe; no se hace nada', c->>'id'; end if;
    if it.datos->>'linea' <> 'PET2' or it.datos->>'fecha' <> '2026-12-14' or it.datos->>'descripcion' <> c->>'desc'
       or (it.datos->>'minutos')::numeric <> (c->>'min')::numeric or coalesce(it.datos->>'marca','') <> ''
       or (it.eliminado_en is not null) <> (c->>'borrada')::boolean then
      raise exception '% no está como se esperaba (%, % min, marca «%», borrada %); no se hace nada',
        c->>'id', it.datos->>'descripcion', it.datos->>'minutos', it.datos->>'marca', it.eliminado_en;
    end if;
    -- Ninguna otra parada viva ocupa la misma posición.
    if (c->>'borrada')::boolean and exists (select 1 from public.fs_items where coleccion='sync' and doc='avancesTurno' and campo='paradasOperativas'
         and eliminado_en is null and pos = it.pos and id <> it.id) then
      raise exception 'la posición % de % ya está ocupada; no se hace nada', it.pos, c->>'id';
    end if;
    respaldo := respaldo || jsonb_build_array(jsonb_build_object('id', it.id, 'pos', it.pos, 'v', it.v, 'eliminado_en', it.eliminado_en, 'datos', it.datos));

    update public.fs_items
       set datos = it.datos || jsonb_build_object('marca', marca, 'presentacion', pres, 'actualizadoEn', v_ms, 'actualizadoPor', usuario,
                     'correccion', 'Formato 625 ml asignado por corrección de datos (14/12/2026)'),
           eliminado_en = null, actualizado_en = now(), v = v_prox
     where coleccion = 'sync' and doc = 'avancesTurno' and campo = 'paradasOperativas' and id = c->>'id';
    get diagnostics v_n = row_count;
    if v_n <> 1 then raise exception 'se cambiaron % filas en vez de 1; no se guarda nada', v_n; end if;
    if (c->>'borrada')::boolean then restauradas := restauradas + 1; end if;
    v_res := v_res || format(' · %s %s min%s', c->>'desc', c->>'min', case when (c->>'borrada')::boolean then ' (restaurada)' else ' (marca)' end);
  end loop;

  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'avancesTurno', ddoc.version, ddoc.datos, ddoc.conteos, jsonb_build_object('paradas_corregidas', respaldo));

  update public.fs_docs
     set version = v_prox, tocados = 1, actualizado_en = now(), actualizado_por = null,
         conteos = jsonb_set(conteos, '{paradasOperativas}', to_jsonb((conteos->>'paradasOperativas')::int + restauradas)),
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'avancesTurno';

  -- El conteo debe cuadrar con las filas vivas (los equipos lo comprueban al ponerse al día).
  if (select (conteos->>'paradasOperativas')::int from public.fs_docs where coleccion='sync' and id='avancesTurno')
     <> (select count(*) from public.fs_items where coleccion='sync' and doc='avancesTurno' and campo='paradasOperativas' and eliminado_en is null) then
    raise exception 'el conteo de paradas no cuadra; no se guarda nada';
  end if;

  if ensayo then raise exception 'ENSAYO OK (nada guardado) · Avance v% → % %', ddoc.version, v_prox, v_res; end if;
  raise notice 'APLICADO · Avance v% → % %', ddoc.version, v_prox, v_res;
end $corr$;
