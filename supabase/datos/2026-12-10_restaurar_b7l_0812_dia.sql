-- GLACIAL · Restaurar el reporte B7L SCALA 7 L del 08/12/2026 turno DÍA · pedido del dueño el 10/12/2026
--
-- Por qué: el 09/12/2026 07:38 (Lima) la cuenta «Administrador del Sistema» lo eliminó desde el Historial con motivo «duplicado».
--   No era duplicado: es la producción del turno DÍA (07:15–19:00, 9 072 bidones efectivos, 72 paletas, registrada por Leandro López);
--   la del turno NOCHE (19:00–07:00, 8 006) es otro reporte (r_1796788906310_gqa2h) y sigue intacto.
--   La constancia de la eliminación (auditoriaRegistros/elim_r_1796780020186_14iuw_1796819905049) guarda la copia.
-- Qué cambia: solo el registro r_1796780020186_14iuw de sync/records vuelve a estar vigente (eliminado_en = null), con su contenido
--   tal cual (estado EN_REGISTRO, como estaba). Registros sube de versión y su conteo de reportes vigentes suma 1 para que los equipos abiertos lo reciban en vivo.
--   NO se restaura el otro eliminado del 09/12 (B7L 07/12 DÍA r_1796659395118_ptesr: estaba vacío, producción 0).
-- RESPALDO: el documento sync/records (versión, datos, conteos) y el registro tal como está, en glacial_fs.respaldo_docs.
-- Seguridad: se detiene si el registro no está eliminado, si no es B7L/2026-12-08/DÍA/9072, o si ya hay otro reporte B7L DÍA del 08/12 vigente.
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen, y no queda nada guardado.
-- Estado: APLICADO en PROD el 10/12/2026 (ensayo previo OK). Registros v15166→15167, conteo 202→203; el reporte quedó vigente y EN_REGISTRO.

do $rest$
declare
  ensayo constant boolean := true;
  v_id constant text := 'r_1796780020186_14iuw';
  v_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  rdoc record; it record; v_prox bigint; v_n integer;
begin
  select * into rdoc from public.fs_docs where coleccion = 'sync' and id = 'records' for update;
  select * into it from public.fs_items where coleccion = 'sync' and doc = 'records' and campo = 'items' and id = v_id for update;
  if it is null then raise exception 'no existe %; no se hace nada', v_id; end if;
  if it.eliminado_en is null then raise exception '% ya está vigente; no se hace nada', v_id; end if;
  if it.datos->>'linea' <> 'B7L' or it.datos->>'fecha' <> '2026-12-08' or it.datos->>'turno' <> 'DÍA'
     or (it.datos->'produccion'->>'efectiva') <> '9072' then
    raise exception '% no es el reporte esperado (B7L 08/12 DÍA 9072); no se hace nada', v_id;
  end if;
  if exists (select 1 from public.fs_items where coleccion = 'sync' and doc = 'records' and eliminado_en is null
              and datos->>'linea' = 'B7L' and datos->>'fecha' = '2026-12-08' and datos->>'turno' = 'DÍA') then
    raise exception 'ya hay un reporte B7L 08/12 DÍA vigente; no se hace nada';
  end if;

  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'records', rdoc.version, rdoc.datos, rdoc.conteos,
          jsonb_build_object('items_eliminado', jsonb_build_array(jsonb_build_object('id', it.id, 'pos', it.pos, 'datos', it.datos,
            'eliminado_en', it.eliminado_en, 'v', it.v))));

  v_prox := rdoc.version + 1;
  update public.fs_items set eliminado_en = null, actualizado_en = now(), v = v_prox
   where coleccion = 'sync' and doc = 'records' and campo = 'items' and id = v_id;
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'se cambiaron % filas en vez de 1; no se guarda nada', v_n; end if;
  update public.fs_docs set version = v_prox, tocados = 1, actualizado_en = now(), actualizado_por = null,
         datos = datos || jsonb_build_object('updatedAt', v_ms),
         conteos = jsonb_set(coalesce(conteos, '{}'::jsonb), '{items}', to_jsonb((select count(*) from public.fs_items
                     where coleccion = 'sync' and doc = 'records' and campo = 'items' and eliminado_en is null)))
   where coleccion = 'sync' and id = 'records';

  if ensayo then raise exception 'ENSAYO OK (nada guardado) · Registros v% → % · % restaurado (pos %)', rdoc.version, v_prox, v_id, it.pos; end if;
  raise notice 'APLICADO · Registros v% → % · % restaurado', rdoc.version, v_prox, v_id;
end $rest$;
