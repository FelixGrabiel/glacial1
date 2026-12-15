-- GLACIAL · Restaurar el reporte B20L 14/12/2026 NOCHE 21:00–07:00 (EN_REGISTRO) · pedido del dueño el 15/12/2026
--
-- Qué pasó: a las 02:47 del 15/12 el Administrador eliminó (motivo «corregir») los dos reportes de B20L del 14/12 noche:
--   r_1797314035845_i6vg2 (19:00–21:00, FINALIZADO) y r_1797315010252_m3yta (21:00–07:00, EN_REGISTRO, lo estaba llenando Leandro).
--   Desde las 03:11 el celular que tenía abierto el de 21:00–07:00 intentó guardarlo 6 veces; el servidor lo rechazó porque eso es
--   «recuperar un reporte eliminado» (glacial_42, solo Administrador o permiso eliminarRegistros).
-- Pedido del dueño: «Restaura el reporte de B20L».
-- Qué hace: vuelve a dejar vivo r_1797315010252_m3yta tal como estaba al eliminarse (no toca su contenido) y sube la versión de sync/records
--   para que los equipos lo reciban. NO restaura el de 19:00–21:00 (finalizado): queda eliminado como lo dejó el Administrador.
-- RESPALDO: el documento y la fila, antes del cambio, en glacial_fs.respaldo_docs.
-- Seguridad: se detiene si la fila no está eliminada, no es B20L 14/12 NOCHE EN_REGISTRO, o si ya hay otro reporte vivo de B20L 14/12 NOCHE.
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen, y no queda nada guardado.
-- Estado: APLICADO en PROD el 15/12/2026 (ensayo previo OK). Reportes v17603→17604 (239 vivos); el reporte quedó EN_REGISTRO 21:00–07:00.

do $res$
declare
  ensayo constant boolean := true;
  v_id constant text := 'r_1797315010252_m3yta';
  v_ms constant bigint := floor(extract(epoch from clock_timestamp()) * 1000);
  ddoc record; it record; v_prox bigint; v_n int;
begin
  select * into ddoc from public.fs_docs where coleccion = 'sync' and id = 'records' for update;
  v_prox := ddoc.version + 1;
  select * into it from public.fs_items where coleccion = 'sync' and doc = 'records' and campo = 'items' and id = v_id for update;
  if it is null or it.eliminado_en is null or it.datos->>'linea' <> 'B20L' or it.datos->>'fecha' <> '2026-12-14'
     or it.datos->>'turno' <> 'NOCHE' or it.datos->>'estadoRegistro' <> 'EN_REGISTRO' then
    raise exception 'el reporte % no está como se esperaba; no se hace nada', v_id;
  end if;
  if exists (select 1 from public.fs_items where coleccion = 'sync' and doc = 'records' and eliminado_en is null and id <> v_id
              and datos->>'linea' = 'B20L' and datos->>'fecha' = '2026-12-14' and datos->>'turno' = 'NOCHE') then
    raise exception 'ya hay otro reporte vivo de B20L 14/12 NOCHE; no se restaura';
  end if;

  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'records', ddoc.version, ddoc.datos, ddoc.conteos,
          jsonb_build_object('items', jsonb_build_array(jsonb_build_object('id', it.id, 'pos', it.pos, 'v', it.v, 'eliminado_en', it.eliminado_en, 'datos', it.datos))));

  update public.fs_items set eliminado_en = null, actualizado_en = now(), v = v_prox
   where coleccion = 'sync' and doc = 'records' and campo = 'items' and id = v_id;
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'se cambiarían % filas; no se guarda nada', v_n; end if;

  update public.fs_docs set version = v_prox, tocados = 1, actualizado_en = now(), actualizado_por = null,
         conteos = jsonb_set(conteos, '{items}', to_jsonb((conteos->>'items')::int + 1)),
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'records';
  if (select (conteos->>'items')::int from public.fs_docs where coleccion = 'sync' and id = 'records')
     <> (select count(*) from public.fs_items where coleccion = 'sync' and doc = 'records' and campo = 'items' and eliminado_en is null) then
    raise exception 'el conteo de reportes no cuadra; no se guarda nada';
  end if;

  if ensayo then raise exception 'ENSAYO OK (nada guardado) · Reportes v% → % · % restaurado', ddoc.version, v_prox, v_id; end if;
  raise notice 'APLICADO · Reportes v% → % · % restaurado', ddoc.version, v_prox, v_id;
end $res$;
