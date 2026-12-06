-- GLACIAL · Limpieza de reportes repetidos y vacíos de Agua (revisión 06/12/2026, semana 49) · pedida por el dueño el 06/12/2026
--
-- Anula (borrado suave, eliminado_en) 13 reportes «en registro» que la app YA no cuenta (lógica vigentes del Reporte diario, 62b):
--   · 10 VACÍOS: abiertos con 0 de producción en un turno que ya tiene su reporte con datos
--       B20L 05/12 DÍA r_1796524128481_rdg1y · B7L 03/12 DÍA r_1796345249914_r7rz6 · C20L 30/11 NOCHE r_1796111851015_0qtsg
--       C20L 01/12 DÍA r_1796175397612_ikg59 · C20L 02/12 NOCHE r_1796299736822_7730m · C20L 04/12 DÍA r_1796438145015_vs2dp
--       C20L 05/12 DÍA r_1796523552288_t9wyn · PET1 03/12 DÍA r_1796343058539_ew5dp · PET1 04/12 NOCHE r_1796476654636_u22bb
--       PET2 30/11 NOCHE r_1796120328319_7h52j
--   · 3 COPIAS IDÉNTICAS de un reporte finalizado del mismo turno (misma marca, presentación y producción)
--       B7L 02/12 NOCHE r_1796271482285_mvzn5 (copia de r_1796300072913_1msdu) · PET2 30/11 DÍA r_1796091505780_08o91 y
--       r_1796077454208_eddsa (copias de r_1796091906148_hwted y r_1796046742098_z9smv)
-- NO toca: versiones con números distintos (B7L 03/12 DÍA ×3, C20L 05/12 DÍA Aro 161), los dos finalizados de PET2 07/11 DÍA,
--   ni nada del turno en curso (05/12 NOCHE). Eso lo decide el dueño aparte.
-- RESPALDO (dos copias): el reporte sigue en la tabla con eliminado_en (se recupera poniendo eliminado_en = null) y además cada anulación
--   deja su constancia con la copia completa en fs_docs coleccion='auditoriaRegistros' (id elim_<registro>_<ms>).
-- Seguridad: se detiene si alguno ya no existe, ya no está EN_REGISTRO o fue editado después de la revisión (actualizadoEn distinto),
--   o si algún turno se quedaría sin reporte.
-- Cambio esperado en la producción contada por la app: 0 (comprobado con la lógica de la app sobre los 184 reportes vigentes).
-- Estado: ENSAYO OK y APLICADO en PRODUCCIÓN el 06/12/2026 con OK del dueño (184 → 171 reportes vigentes, 13 constancias en auditoriaRegistros, versión 12725). No volver a ejecutar. Modo ensayo: con ensayo = true termina con un error que lleva el resumen y no queda nada guardado.

do $dep$
declare
  ensayo constant boolean := true;
  motivo constant text := 'Limpieza 06/12/2026: reporte en registro vacío o copia idéntica de un reporte finalizado del mismo turno (la app ya no lo contaba)';
  quien constant text := 'Limpieza administrativa (revisión 06/12/2026)';
  eliminar constant text[] := array['r_1796524128481_rdg1y','r_1796345249914_r7rz6','r_1796111851015_0qtsg','r_1796175397612_ikg59',
    'r_1796299736822_7730m','r_1796438145015_vs2dp','r_1796523552288_t9wyn','r_1796343058539_ew5dp','r_1796476654636_u22bb',
    'r_1796120328319_7h52j','r_1796271482285_mvzn5','r_1796091505780_08o91','r_1796077454208_eddsa'];
  -- actualizadoEn de cada uno al momento de la revisión (mismo orden): si cambió, alguien lo tocó y no se hace nada
  act_rev constant text[] := array['1796524128491','1796345254495','1796111851025','1796175412673',
    '1796300069126','1796438145039','1796524243207','1796343058556','1796476654648',
    '1796120328328','1796299187622','1796091876037','1796090181931'];
  v_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  v_prox bigint; v_n integer; rec record; huerfanos text; vivos_antes integer; vivos_despues integer;
begin
  select version + 1 into v_prox from public.fs_docs where coleccion = 'sync' and id = 'records' for update;
  select count(*) into vivos_antes from public.fs_items where coleccion = 'sync' and doc = 'records' and campo = 'items' and eliminado_en is null;

  select count(*) into v_n
    from public.fs_items i join unnest(eliminar, act_rev) as e(id, act) on e.id = i.id
   where i.coleccion = 'sync' and i.doc = 'records' and i.campo = 'items' and i.eliminado_en is null
     and coalesce(i.datos->>'estadoRegistro', '') = 'EN_REGISTRO' and i.datos->>'actualizadoEn' = e.act;
  if v_n <> 13 then raise exception 'esperaba 13 reportes en registro sin cambios desde la revisión, hay %: alguien los cambió; no se hace nada', v_n; end if;

  -- Cada turno tocado debe conservar al menos un reporte vigente
  select string_agg(distinct concat(d->>'linea', ' ', d->>'fecha', ' ', d->>'turno'), ', ') into huerfanos
    from (select datos d from public.fs_items where coleccion = 'sync' and doc = 'records' and campo = 'items' and id = any(eliminar)) x
   where not exists (select 1 from public.fs_items o
                      where o.coleccion = 'sync' and o.doc = 'records' and o.campo = 'items' and o.eliminado_en is null
                        and not (o.id = any(eliminar)) and o.datos->>'linea' = x.d->>'linea' and o.datos->>'fecha' = x.d->>'fecha'
                        and (o.datos->>'turno' ilike '%noche%') = (x.d->>'turno' ilike '%noche%'));
  if huerfanos is not null then raise exception 'estos turnos se quedarían sin reporte: %', huerfanos; end if;

  for rec in select id, datos from public.fs_items
              where coleccion = 'sync' and doc = 'records' and campo = 'items' and eliminado_en is null and id = any(eliminar) loop
    insert into public.fs_docs(coleccion, id, datos, version, partes, conteos)
    values ('auditoriaRegistros', 'elim_' || rec.id || '_' || v_ms,
            jsonb_build_object('accion', 'ELIMINAR', 'registroId', rec.id, 'linea', rec.datos->>'linea', 'fecha', rec.datos->>'fecha',
                               'turno', rec.datos->>'turno', 'estadoRegistro', rec.datos->>'estadoRegistro', 'motivo', motivo,
                               'uid', null, 'usuario', quien, 'timestamp', jsonb_build_object('__ts', v_ms), 'copia', rec.datos),
            1, '{}'::text[], '{}'::jsonb);
  end loop;

  update public.fs_items set eliminado_en = now(), actualizado_en = now(), v = v_prox
   where coleccion = 'sync' and doc = 'records' and campo = 'items' and eliminado_en is null and id = any(eliminar);
  get diagnostics v_n = row_count;
  if v_n <> 13 then raise exception 'se anularon % en vez de 13', v_n; end if;

  select count(*) into vivos_despues from public.fs_items where coleccion = 'sync' and doc = 'records' and campo = 'items' and eliminado_en is null;
  update public.fs_docs f
     set version = v_prox, tocados = v_n, actualizado_en = now(), actualizado_por = null,
         conteos = jsonb_build_object('items', vivos_despues)
   where coleccion = 'sync' and id = 'records';

  select count(*) into v_n from public.fs_docs where coleccion = 'auditoriaRegistros' and id like 'elim_%_' || v_ms;
  if v_n <> 13 then raise exception 'se guardaron % constancias en vez de 13', v_n; end if;

  if ensayo then
    raise exception 'ENSAYO OK (nada guardado) · versión % · anulados 13 · constancias 13 · reportes vigentes % → %', v_prox, vivos_antes, vivos_despues;
  end if;
  raise notice 'APLICADO · versión % · anulados 13 · constancias 13 · reportes vigentes % → %', v_prox, vivos_antes, vivos_despues;
end $dep$;
