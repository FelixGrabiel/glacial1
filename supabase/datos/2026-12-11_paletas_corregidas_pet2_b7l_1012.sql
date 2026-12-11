-- GLACIAL · Pasar al reporte las paletas corregidas del 10/12/2026 · pedido del dueño el 11/12/2026
--
-- Por qué: la Asistente de Producción corrigió en Paletas dos registros con «ERROR DIGITACION», pero los reportes ya estaban
--   FINALIZADOS y un reporte finalizado no toma solo los cambios de Paletas. Excel, gráficos, Asistente e Historial seguían con lo viejo.
--   · PET2 10/12 DÍA · Scala 1 L pack x12 (r_1796948705294_fpp1g): 37 paletas completas (26,640) + saldo 576 = 27,216 UND
--     (el reporte decía 27,780 UND / 38.58 paletas).
--   · B7L 10/12 NOCHE · SCALA 7 Litros (r_1796960712792_uk0nu, producción 1): 30 paletas (3,780) + saldo 16 = 3,796 UND
--     (el reporte decía 3,922 UND / 31.13 paletas). La producción 2 (CUISINE 1,512) no cambia.
-- Qué cambia (solo la producción 1 de cada reporte, y el resumen de arriba que la repite):
--   produccion.efectiva y produccion.paletas, autoPaletas.total/paletas (los ids de Paletas no cambian) y los insumos que salen de la
--   producción (cajas de preformas, planchas de cartón, polietileno, stretch film), en la misma proporción que la producción
--   (paletas = UND ÷ unidades por paleta, así que las dos proporciones son iguales). Mermas, lote, horas, paradas, sopladas, calidad,
--   programada y el estado FINALIZADO quedan igual. Se anota en auditoria / auditoriaCuadro con el motivo. Registros sube de versión.
-- RESPALDO: el documento sync/records y los dos reportes tal como están, en glacial_fs.respaldo_docs.
-- Seguridad: se detiene si un reporte no tiene los números esperados (ya corregido o cambiado por otra persona).
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen, y no queda nada guardado.
-- Estado: APLICADO en PROD el 11/12/2026 (ensayo previo OK). Registros v15796→15797; los dos reportes siguen FINALIZADOS:
--   PET2 DÍA 27,216 UND / 37.8 paletas; B7L NOCHE producción 1 3,796 UND / 30.13 paletas (CUISINE 1,512 igual).

do $corr$
declare
  ensayo constant boolean := true;
  v_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  rdoc record; it record; v_prox bigint; v_n integer; v_res text := '';
  c jsonb; q jsonb; f numeric; nuevo jsonb; ins jsonb; k text;
  casos jsonb := jsonb_build_array(
    jsonb_build_object('id','r_1796948705294_fpp1g','linea','PET2','turno','DÍA','antes',27780,'antesPal',38.58,'nuevo',27216,'nuevoPal',37.8),
    jsonb_build_object('id','r_1796960712792_uk0nu','linea','B7L','turno','NOCHE','antes',3922,'antesPal',31.13,'nuevo',3796,'nuevoPal',30.13));
  respaldo jsonb := '[]'::jsonb;
begin
  select * into rdoc from public.fs_docs where coleccion = 'sync' and id = 'records' for update;
  v_prox := rdoc.version + 1;

  for c in select * from jsonb_array_elements(casos) loop
    select * into it from public.fs_items where coleccion = 'sync' and doc = 'records' and campo = 'items' and id = c->>'id' for update;
    if it is null or it.eliminado_en is not null then raise exception '% no existe o está eliminado; no se hace nada', c->>'id'; end if;
    q := it.datos->'cuadros'->0;
    if it.datos->>'linea' <> c->>'linea' or it.datos->>'fecha' <> '2026-12-10' or it.datos->>'turno' <> c->>'turno'
       or (q->'produccion'->>'efectiva')::numeric <> (c->>'antes')::numeric
       or (q->'produccion'->>'paletas')::numeric <> (c->>'antesPal')::numeric
       or (q->'autoPaletas'->>'total')::numeric <> (c->>'antes')::numeric then
      raise exception '% no tiene los números esperados (% UND / % paletas); no se hace nada', c->>'id', q->'produccion'->>'efectiva', q->'produccion'->>'paletas';
    end if;
    respaldo := respaldo || jsonb_build_array(jsonb_build_object('id', it.id, 'pos', it.pos, 'datos', it.datos, 'v', it.v));

    f := (c->>'nuevo')::numeric / (c->>'antes')::numeric;
    ins := coalesce(q->'insumos', '{}'::jsonb);
    foreach k in array array['cajasPreformas','planchasCarton','polietilenoKg','stretchFilmKg'] loop
      if ins ? k then ins := jsonb_set(ins, array[k], to_jsonb(round((ins->>k)::numeric * f, 2))); end if;
    end loop;
    q := jsonb_set(q, '{produccion,efectiva}', to_jsonb((c->>'nuevo')::numeric));
    q := jsonb_set(q, '{produccion,paletas}', to_jsonb((c->>'nuevoPal')::numeric));
    q := jsonb_set(q, '{autoPaletas,total}', to_jsonb((c->>'nuevo')::numeric));
    q := jsonb_set(q, '{autoPaletas,paletas}', to_jsonb((c->>'nuevoPal')::numeric));
    q := jsonb_set(q, '{insumos}', ins);
    q := jsonb_set(q, '{auditoriaCuadro}', coalesce(q->'auditoriaCuadro', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
           'accion', 'CORRECCION_PALETAS', 'fecha', v_ms, 'usuario', 'Administrador (corrección de datos)',
           'motivo', 'Paletas corregidas por ERROR DIGITACION después de finalizar',
           'antes', jsonb_build_object('efectiva', (c->>'antes')::numeric, 'paletas', (c->>'antesPal')::numeric),
           'despues', jsonb_build_object('efectiva', (c->>'nuevo')::numeric, 'paletas', (c->>'nuevoPal')::numeric))));

    nuevo := jsonb_set(it.datos, '{cuadros,0}', q);
    -- El resumen de arriba repite la producción 1: se iguala solo si de verdad la repetía.
    if (it.datos->'produccion'->>'efectiva')::numeric = (c->>'antes')::numeric then
      nuevo := jsonb_set(nuevo, '{produccion,efectiva}', to_jsonb((c->>'nuevo')::numeric));
      nuevo := jsonb_set(nuevo, '{produccion,paletas}', to_jsonb((c->>'nuevoPal')::numeric));
      if (it.datos->'insumos') = (it.datos->'cuadros'->0->'insumos') then nuevo := jsonb_set(nuevo, '{insumos}', ins); end if;
    end if;
    nuevo := nuevo || jsonb_build_object('actualizadoEn', v_ms, 'actualizadoPor', 'Administrador (corrección de datos)',
               'versionReporte', coalesce((it.datos->>'versionReporte')::numeric, 0) + 1,
               'auditoria', coalesce(it.datos->'auditoria', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
                 'accion', 'CORRECCION_PALETAS', 'fecha', v_ms, 'usuario', 'Administrador (corrección de datos)',
                 'motivo', 'Producción 1: ' || (c->>'antes') || ' → ' || (c->>'nuevo') || ' UND (Paletas corregidas por ERROR DIGITACION)')));

    update public.fs_items set datos = nuevo, actualizado_en = now(), v = v_prox
     where coleccion = 'sync' and doc = 'records' and campo = 'items' and id = c->>'id';
    get diagnostics v_n = row_count;
    if v_n <> 1 then raise exception 'se cambiaron % filas en vez de 1; no se guarda nada', v_n; end if;
    v_res := v_res || format(' · %s %s: %s→%s UND, %s→%s paletas, insumos %s',
               c->>'linea', c->>'turno', c->>'antes', c->>'nuevo', c->>'antesPal', c->>'nuevoPal', ins::text);
  end loop;

  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'records', rdoc.version, rdoc.datos, rdoc.conteos, jsonb_build_object('items_corregidos', respaldo));

  update public.fs_docs set version = v_prox, tocados = 2, actualizado_en = now(), actualizado_por = null,
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'records';

  if ensayo then raise exception 'ENSAYO OK (nada guardado) · Registros v% → % %', rdoc.version, v_prox, v_res; end if;
  raise notice 'APLICADO · Registros v% → % %', rdoc.version, v_prox, v_res;
end $corr$;
