-- PET2 · 14/12/2026 · DÍA: paradas del 625 ml (Scala Gas) cargadas en Avance y cierre sin marca.
-- Salían en el formato de 1 L; la asistente las borró a las 13:29 y 13:32. A las 16:04 volvió a cargar «Cambio de formato» (120 min), también sin marca.
-- Pedido del dueño (14/12/2026): «puedes poner las paradas a 625ml».
--
-- Qué hace (documento sync/avancesTurno, lista paradasOperativas):
--   · Primer plan: restaurar las borradas. Se descartó porque la asistente volvió a cargarlas sin marca entre las 16:00 y 16:04,
--     y restaurarlas las duplicaba.
--   · Pone la marca Scala_Gas 625 a las 4 paradas que volvió a cargar:
--       - Cambio de formato 120;
--       - Inicio de turno 5;
--       - Otro — Calibración de Inject 8;
--       - Calibración 24.
--   · No toca las 3 paradas de 1 L (Inicio de turno 20, Calibración 15, Cambio de cliente 14) ni sync/records.
--   · «Falla de máquina — Purgado de Env» (5 min, borrada 13:32) no se volvió a cargar y no se restauró aquí; el dueño pidió agregarla y se hizo en 2026-12-14_purgado_625_pet2.sql.
--   · El reporte de 625 ml (todavía no finalizado) las toma con el autollenado la próxima vez que se abra.
-- RESPALDO: las 4 filas y el documento tal como están, en glacial_fs.respaldo_docs.
-- Ensayo: ensayo := true (lanza «ENSAYO OK» y no guarda nada).
-- Estado: APLICADO en PROD el 14/12/2026 (ensayo OK v1019 → 1020; las 4 paradas quedaron con marca Scala_Gas 625, sin restaurar ninguna). Avance v1019 → 1020.
do $corr$
declare
  ensayo constant boolean := true;
  v_ms constant bigint := (extract(epoch from now()) * 1000)::bigint;
  marca constant text := 'Scala_Gas';
  pres constant text := 'Pack_Regular_625mlx15und/ln';
  usuario constant text := 'Administrador (corrección de datos)';
  casos jsonb := jsonb_build_array(
    jsonb_build_object('id','avp_1797281859085_6905ty','borrada',false,'desc','Cambio de formato','min',120),
    jsonb_build_object('id','avp_1797282085118_xqkowk','borrada',false,'desc','Inicio de turno (Encendido de Máquinas)','min',5),
    jsonb_build_object('id','avp_1797282106344_ovqs2m','borrada',false,'desc','Otro — Calibración de Inject','min',8),
    jsonb_build_object('id','avp_1797282143224_v1u2zd','borrada',false,'desc','Calibración','min',24));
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
     set version = v_prox, tocados = 4, actualizado_en = now(), actualizado_por = null,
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
