-- GLACIAL · Técnicos de Mantenimiento nuevos en Trabajadores · pedido del dueño el 15/12/2026 (lista de Cristian, Mantenimiento, 14/12 22:47)
--
-- Pedido: «agrega a esas personas · técnicos de mantenimiento»: FRANCIA QUISPE ELLIOT DAVID, VASQUEZ FUENTES ALEX ABEL,
--   HUAMAN RAMOS MARCO HUMBERTO y Percy Hernan Erasmo de la Cruz.
--
-- Qué hace:
--   · Trabajadores (sync/workers): 3 fichas nuevas, área Mantenimiento, cargo «Técnico de Mantenimiento», activas, sin DNI (no lo enviaron):
--       FRANCIA QUISPE ELLIOT DAVID · VASQUEZ FUENTES ALEX ABEL · HUAMAN RAMOS MARCO HUMBERTO.
--     Con eso entran solos a los tareos de Mantenimiento que se creen desde ahora (no figuran en la rotación: van a Día y Noche).
--   · Percy Hernan Erasmo de la Cruz ya estaba: alguien lo registró desde el tareo a las 22:53 del 14/12 como «HERNAN ERAZMO»
--     (w_1797306671784_2ppb31, Técnico de Mantenimiento). No se duplica: su nombre pasa a «ERASMO DE LA CRUZ PERCY HERNAN» en la ficha,
--     en el tareo TAR-MAN-2026-12-14-N (donde está) y en el excluido de TAR-MAN-2026-12-14-D. Asistencia y horas no cambian.
--   · Los tareos ya creados (14/12 y 15/12) no se tocan más que eso: para que los 3 nuevos salgan hoy, el supervisor los agrega con
--     «Agregar personal» en el turno que les toque.
-- RESPALDO: fichas y documentos tocados, antes del cambio, en glacial_fs.respaldo_docs.
-- Seguridad: se detiene si ya existe alguien con esos nombres, o si «HERNAN ERAZMO» no está exactamente en los 3 lugares revisados.
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen, y no queda nada guardado.
-- Estado: APLICADO en PROD el 15/12/2026 (ensayo previo OK). Trabajadores v80→81 (141 fichas) · TAR-MAN-2026-12-14-N v2→3 · TAR-MAN-2026-12-14-D v5→6.

do $tec$
declare
  ensayo constant boolean := true;
  v_ms constant bigint := floor(extract(epoch from clock_timestamp()) * 1000);
  usuario constant text := 'Administrador (corrección de datos)';
  nuevos constant text[] := array['FRANCIA QUISPE ELLIOT DAVID', 'VASQUEZ FUENTES ALEX ABEL', 'HUAMAN RAMOS MARCO HUMBERTO'];
  sufijos constant text[] := array['tm15fq', 'tm15vf', 'tm15hr'];
  v_viejo constant text := '"HERNAN ERAZMO"';
  v_nuevo constant text := '"ERASMO DE LA CRUZ PERCY HERNAN"';
  wdoc record; tdoc record; v_prox bigint; v_pos int; v_n int; v_id text; resumen text := '';
begin
  /* ---------- Trabajadores ---------- */
  select * into wdoc from public.fs_docs where coleccion = 'sync' and id = 'workers' for update;
  v_prox := wdoc.version + 1;
  if exists (select 1 from public.fs_items where coleccion = 'sync' and doc = 'workers' and eliminado_en is null
              and (upper(datos->>'nombre') = any(nuevos) or upper(datos->>'nombre') ~ '(ELLIOT|ALEX ABEL|MARCO HUMBERTO)')) then
    raise exception 'ya existe una ficha con alguno de esos nombres; no se hace nada';
  end if;
  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'workers', wdoc.version, wdoc.datos, wdoc.conteos,
          jsonb_build_object('items', (select jsonb_agg(jsonb_build_object('id', id, 'pos', pos, 'v', v, 'datos', datos))
            from public.fs_items where coleccion = 'sync' and doc = 'workers' and id = 'w_1797306671784_2ppb31')));

  update public.fs_items set datos = replace(datos::text, v_viejo, v_nuevo)::jsonb
           || jsonb_build_object('actualizadoEn', v_ms, 'actualizadoPor', usuario), actualizado_en = now(), v = v_prox
   where coleccion = 'sync' and doc = 'workers' and id = 'w_1797306671784_2ppb31' and eliminado_en is null and datos->>'nombre' = 'HERNAN ERAZMO';
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'la ficha HERNAN ERAZMO no está como se esperaba; no se hace nada'; end if;

  select coalesce(max(pos), -1) into v_pos from public.fs_items where coleccion = 'sync' and doc = 'workers';
  for i in 1..3 loop
    v_pos := v_pos + 1;
    v_id := 'w_' || (v_ms + i) || '_' || sufijos[i];
    insert into public.fs_items (coleccion, doc, campo, id, pos, datos, eliminado_en, actualizado_en, raiz, v)
    values ('sync', 'workers', 'items', v_id, v_pos,
            jsonb_build_object('id', v_id, 'dni', '', 'area', 'Mantenimiento', 'cargo', 'Técnico de Mantenimiento', 'linea', '',
                               'estado', 'Activo', 'nombre', nuevos[i], 'registradoEn', v_ms + i, 'puestoMaquina', '',
                               'registradoPor', usuario, 'tipoDocumento', 'DNI', 'registradoDesde', 'TRABAJADORES'),
            null, now(), 'sync', v_prox);
  end loop;
  update public.fs_docs set version = v_prox, tocados = 4, actualizado_en = now(), actualizado_por = null,
         conteos = jsonb_set(conteos, '{items}', to_jsonb((conteos->>'items')::int + 3)),
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'workers';
  if (select (conteos->>'items')::int from public.fs_docs where coleccion = 'sync' and id = 'workers')
     <> (select count(*) from public.fs_items where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null) then
    raise exception 'el conteo de trabajadores no cuadra; no se guarda nada';
  end if;
  resumen := 'Trabajadores v' || wdoc.version || '→' || v_prox || ' (3 nuevos + Percy) · ';

  /* ---------- Tareo 14/12 Noche (Percy está en el personal) ---------- */
  select * into tdoc from public.fs_docs where coleccion = 'tareos' and id = 'TAR-MAN-2026-12-14-N' and eliminado_en is null for update;
  if tdoc is null or tdoc.datos::text !~ v_viejo then raise exception 'TAR-MAN-2026-12-14-N no tiene HERNAN ERAZMO; no se hace nada'; end if;
  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('tareos', tdoc.id, tdoc.version, tdoc.datos, tdoc.conteos, '{}'::jsonb);
  update public.fs_docs set datos = replace(datos::text, v_viejo, v_nuevo)::jsonb || jsonb_build_object('actualizadoEn', v_ms),
         version = version + 1, actualizado_en = now()
   where coleccion = 'tareos' and id = tdoc.id;
  resumen := resumen || tdoc.id || ' v' || tdoc.version || '→' || (tdoc.version + 1) || ' · ';

  /* ---------- Tareo 14/12 Día (Percy figura como excluido) ---------- */
  select * into tdoc from public.fs_docs where coleccion = 'tareos' and id = 'TAR-MAN-2026-12-14-D' and eliminado_en is null for update;
  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('tareos', tdoc.id, tdoc.version, tdoc.datos, tdoc.conteos,
          jsonb_build_object('personalExcluido', (select jsonb_agg(jsonb_build_object('id', id, 'pos', pos, 'v', v, 'datos', datos))
            from public.fs_items where coleccion = 'tareos' and doc = tdoc.id and campo = 'personalExcluido' and eliminado_en is null)));
  update public.fs_items set datos = replace(datos::text, v_viejo, v_nuevo)::jsonb, actualizado_en = now(), v = tdoc.version + 1
   where coleccion = 'tareos' and doc = tdoc.id and campo = 'personalExcluido' and eliminado_en is null and datos::text ~ v_viejo;
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'esperaba 1 excluido HERNAN ERAZMO en %, hay %; no se hace nada', tdoc.id, v_n; end if;
  update public.fs_docs set version = version + 1, tocados = 1, actualizado_en = now(),
         datos = datos || jsonb_build_object('actualizadoEn', v_ms)
   where coleccion = 'tareos' and id = tdoc.id;
  resumen := resumen || tdoc.id || ' v' || tdoc.version || '→' || (tdoc.version + 1);

  /* ---------- comprobación ---------- */
  if exists (select 1 from public.fs_items where eliminado_en is null and coleccion in ('sync','tareos') and datos::text ~ v_viejo)
     or exists (select 1 from public.fs_docs where eliminado_en is null and coleccion in ('sync','tareos') and datos::text ~ v_viejo) then
    raise exception 'quedó algún HERNAN ERAZMO sin cambiar; no se guarda nada';
  end if;

  if ensayo then raise exception 'ENSAYO OK (nada guardado) · %', resumen; end if;
  raise notice 'APLICADO · %', resumen;
end $tec$;
