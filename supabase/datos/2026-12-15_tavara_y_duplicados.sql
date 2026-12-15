-- GLACIAL · Nombre «JORGE LUIS TABARA» → «JORGE LUIS TAVARA» y dos fichas duplicadas inactivas · pedido del dueño el 15/12/2026
--
-- Pedido: «corrige de una vez eso de jorge luisa TABARA por Jorge Luis TAVARA» y «Sí» a desactivar las fichas cortas duplicadas.
-- Antecedente: el 11/12 se cambió «JORGE LUIS SAVEDRA» → «JORGE LUIS TABARA» (2026-12-11_nombre_jorge_luis_tabara.sql). El apellido correcto
--   es TAVARA, como ya figuraba en los tareos de octubre.
--
-- Qué cambia (solo el texto exacto "JORGE LUIS TABARA"; la asistencia y las horas quedan igual):
--   · Trabajadores (sync/workers): la ficha w_1796794314966_7f30bb pasa a «JORGE LUIS TAVARA».
--   · Tareos (29): TAR-MAN-2026-11-18-D … TAR-MAN-2026-12-10-N (16), TAR-MAQ-2026-11-30-D … TAR-MAQ-2026-12-11-D (12) y TAR-PRO-2026-12-06-D.
--   · Rotación de maquinistas (sync/rotacionMaquinistas: ROT-MAQ-2026-11-30 y ROT-MAQ-2026-12-07).
--   · Duplicados en Trabajadores: estado «Inactivo» en las fichas cortas sin DNI «ESMERALDA VASQUEZ» (w_1796364667440_q6d49q) y
--     «PAOLA HILARIO» (w_1796361957258_5haecm). Las fichas completas con DNI siguen activas. No se borra nada y los tareos pasados no cambian.
--   NO cambian las auditorías (historial de lo hecho en su momento). Cada documento sube de versión (los equipos abiertos lo reciben en vivo).
-- RESPALDO: copia de cada documento o fila tocada, antes del cambio, en glacial_fs.respaldo_docs.
-- Seguridad: se detiene si el número de lugares no es exactamente el de la revisión (1 ficha, 29 tareos, 2 rotaciones, 2 duplicados).
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen, y no queda nada guardado.
-- Estado: APLICADO en PROD el 15/12/2026 (ensayo previo OK). Trabajadores v78→79 · 29 tareos (versión +1) · Rotación maquinistas v20→21.
--   Verificado: no queda ningún «JORGE LUIS TABARA» en tareos ni sync; las dos fichas cortas quedaron Inactivo.

do $tav$
declare
  ensayo constant boolean := true;
  v_nuevo constant text := '"JORGE LUIS TAVARA"';
  v_patron constant text := '"JORGE LUIS TABARA"';
  v_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  v_dups constant text[] := array['w_1796364667440_q6d49q', 'w_1796361957258_5haecm'];
  v_nombres constant text[] := array['ESMERALDA VASQUEZ', 'PAOLA HILARIO'];
  wdoc record; rdoc record; rec record; v_prox bigint; v_n integer; v_t integer := 0; resumen text := '';
begin
  /* ---------- Trabajadores ---------- */
  select * into wdoc from public.fs_docs where coleccion = 'sync' and id = 'workers' for update;
  v_prox := wdoc.version + 1;
  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'workers', wdoc.version, wdoc.datos, wdoc.conteos,
          jsonb_build_object('items', (select jsonb_agg(jsonb_build_object('id', id, 'pos', pos, 'v', v, 'datos', datos) order by id)
            from public.fs_items where coleccion = 'sync' and doc = 'workers' and eliminado_en is null
             and (id = 'w_1796794314966_7f30bb' or id = any(v_dups)))));

  update public.fs_items set datos = replace(datos::text, v_patron, v_nuevo)::jsonb, actualizado_en = now(), v = v_prox
   where coleccion = 'sync' and doc = 'workers' and id = 'w_1796794314966_7f30bb' and eliminado_en is null and datos->>'nombre' = 'JORGE LUIS TABARA';
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'la ficha de Jorge Luis no dice JORGE LUIS TABARA (filas %); no se hace nada', v_n; end if;

  for i in 1..2 loop
    update public.fs_items set datos = datos || jsonb_build_object('estado', 'Inactivo'), actualizado_en = now(), v = v_prox
     where coleccion = 'sync' and doc = 'workers' and id = v_dups[i] and eliminado_en is null
       and datos->>'nombre' = v_nombres[i] and coalesce(datos->>'estado', 'Activo') = 'Activo' and coalesce(datos->>'dni', '') = '';
    get diagnostics v_n = row_count;
    if v_n <> 1 then raise exception 'la ficha % no está como se esperaba (activa, sin DNI); no se hace nada', v_nombres[i]; end if;
  end loop;
  update public.fs_docs set version = v_prox, tocados = 3, actualizado_en = now(), actualizado_por = null,
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'workers';
  resumen := 'Trabajadores v' || wdoc.version || '→' || v_prox || ' (nombre + 2 inactivas) · ';

  /* ---------- Tareos ---------- */
  for rec in select d.id, d.version, d.datos, d.conteos from public.fs_docs d
              where d.coleccion = 'tareos' and d.eliminado_en is null and d.datos::text ~ v_patron order by d.id for update loop
    insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
    values ('tareos', rec.id, rec.version, rec.datos, rec.conteos, '{}'::jsonb);
    update public.fs_docs set datos = replace(datos::text, v_patron, v_nuevo)::jsonb || jsonb_build_object('actualizadoEn', v_ms),
           version = version + 1, actualizado_en = now()
     where coleccion = 'tareos' and id = rec.id;
    v_t := v_t + 1;
  end loop;
  if v_t <> 29 then raise exception 'esperaba 29 tareos con %, hay %; no se hace nada', v_patron, v_t; end if;
  if exists (select 1 from public.fs_items where coleccion = 'tareos' and eliminado_en is null and datos::text ~ v_patron) then
    raise exception 'hay % en partes de tareos (fs_items) que este script no cubre; no se hace nada', v_patron;
  end if;
  resumen := resumen || v_t || ' tareos (versión +1) · ';

  /* ---------- Rotación de maquinistas ---------- */
  select * into rdoc from public.fs_docs where coleccion = 'sync' and id = 'rotacionMaquinistas' for update;
  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'rotacionMaquinistas', rdoc.version, rdoc.datos, rdoc.conteos,
          jsonb_build_object('items', (select jsonb_agg(jsonb_build_object('id', id, 'pos', pos, 'v', v, 'datos', datos) order by id)
            from public.fs_items where coleccion = 'sync' and doc = 'rotacionMaquinistas' and eliminado_en is null and datos::text ~ v_patron)));
  v_prox := rdoc.version + 1;
  update public.fs_items set datos = replace(datos::text, v_patron, v_nuevo)::jsonb, actualizado_en = now(), v = v_prox
   where coleccion = 'sync' and doc = 'rotacionMaquinistas' and eliminado_en is null and datos::text ~ v_patron;
  get diagnostics v_n = row_count;
  if v_n <> 2 then raise exception 'se cambiarían % rotaciones en vez de 2; no se guarda nada', v_n; end if;
  update public.fs_docs set version = v_prox, tocados = v_n, actualizado_en = now(), actualizado_por = null,
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'rotacionMaquinistas';
  resumen := resumen || 'Rotación maquinistas v' || rdoc.version || '→' || v_prox || ' (2)';

  /* ---------- comprobación ---------- */
  if exists (select 1 from public.fs_items where eliminado_en is null and coleccion in ('sync','tareos') and datos::text ~ v_patron)
     or exists (select 1 from public.fs_docs where eliminado_en is null and coleccion in ('tareos','sync') and datos::text ~ v_patron) then
    raise exception 'quedó algún % sin cambiar; no se guarda nada', v_patron;
  end if;

  if ensayo then raise exception 'ENSAYO OK (nada guardado) · %', resumen; end if;
  raise notice 'APLICADO · %', resumen;
end $tav$;
