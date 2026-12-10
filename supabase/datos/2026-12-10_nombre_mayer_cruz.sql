-- GLACIAL · Corregir el nombre «MAYER GONZALES» → «MAYER CRUZ» · pedido del dueño el 10/12/2026
--
-- Por qué: el apellido estaba mal en Trabajadores. Es la misma persona que figura como «CRUZ RAMIREZ MAYER JESUS» en un tareo
--   anterior (mismo DNI; se comprobó sin mostrarlo).
-- Qué cambia (solo el valor de texto exacto "MAYER GONZALES"; nada más):
--   · Trabajadores (sync/workers): la ficha w_1795840000626_5awbts → «MAYER CRUZ» (desde ahora aparece así en Tareo, rotaciones, etc.).
--   · Tareos ya guardados (10: TAR-PRO-2026-11-30-D a 12-09-D): el nombre guardado de esa persona.
--   · Registros de producción (4: PET1 30/11, 02/12, 03/12 y 08/12): el nombre en la lista de personal del reporte.
--   NO cambian: las auditorías (auditoriaTareos, auditoriaRegistros), que son historial de lo que se hizo en su momento.
--   Cada documento sube de versión, así que los equipos abiertos reciben el cambio en vivo.
-- RESPALDO: copia completa de cada documento tocado, antes del cambio, en glacial_fs.respaldo_docs.
-- Seguridad: se detiene si el número de lugares a cambiar no es exactamente el de la revisión (1 ficha, 10 tareos, 4 registros).
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen, y no queda nada guardado.
-- Estado: ENSAYO OK en PRODUCCIÓN el 10/12/2026 (1 ficha, 10 tareos, 4 registros). Pendiente el OK del dueño para aplicar.

do $mayer$
declare
  ensayo constant boolean := true;
  v_viejo constant text := '"MAYER GONZALES"';
  v_nuevo constant text := '"MAYER CRUZ"';
  v_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  rdoc record; rec record; v_prox bigint; v_n integer; v_w integer; v_t integer := 0; v_r integer; resumen text := '';
begin
  /* ---------- Trabajadores ---------- */
  select * into rdoc from public.fs_docs where coleccion = 'sync' and id = 'workers' for update;
  select count(*) into v_w from public.fs_items
   where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null and datos::text like '%' || v_viejo || '%';
  if v_w <> 1 then raise exception 'esperaba 1 ficha de trabajador con %, hay %; no se hace nada', v_viejo, v_w; end if;
  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'workers', rdoc.version, rdoc.datos, rdoc.conteos,
          coalesce((select jsonb_object_agg(x.campo, x.items) from (
            select it.campo, jsonb_agg(jsonb_build_object('id', it.id, 'pos', it.pos, 'datos', it.datos) order by it.pos, it.id) items
              from public.fs_items it where it.coleccion = 'sync' and it.doc = 'workers' and it.eliminado_en is null group by it.campo) x), '{}'::jsonb));
  v_prox := rdoc.version + 1;
  update public.fs_items set datos = replace(datos::text, v_viejo, v_nuevo)::jsonb, actualizado_en = now(), v = v_prox
   where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null and datos::text like '%' || v_viejo || '%';
  update public.fs_docs set version = v_prox, tocados = 1, actualizado_en = now(), actualizado_por = null,
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'workers';
  resumen := 'Trabajadores v' || rdoc.version || '→' || v_prox || ' (1 ficha) · ';

  /* ---------- Tareos ---------- */
  for rec in select d.id, d.version, d.datos, d.conteos from public.fs_docs d
              where d.coleccion = 'tareos' and d.eliminado_en is null and d.datos::text like '%' || v_viejo || '%' order by d.id for update loop
    insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
    values ('tareos', rec.id, rec.version, rec.datos, rec.conteos,
            coalesce((select jsonb_object_agg(x.campo, x.items) from (
              select i.campo, jsonb_agg(jsonb_build_object('id', i.id, 'pos', i.pos, 'datos', i.datos) order by i.pos, i.id) items
                from public.fs_items i where i.coleccion = 'tareos' and i.doc = rec.id and i.eliminado_en is null group by i.campo) x), '{}'::jsonb));
    update public.fs_docs set datos = replace(datos::text, v_viejo, v_nuevo)::jsonb || jsonb_build_object('actualizadoEn', v_ms),
           version = version + 1, actualizado_en = now()
     where coleccion = 'tareos' and id = rec.id;
    v_t := v_t + 1;
    resumen := resumen || rec.id || ' v' || rec.version || '→' || (rec.version + 1) || ' · ';
  end loop;
  if v_t <> 10 then raise exception 'esperaba 10 tareos con %, hay %; no se hace nada', v_viejo, v_t; end if;
  if exists (select 1 from public.fs_items where coleccion = 'tareos' and eliminado_en is null and datos::text like '%' || v_viejo || '%') then
    raise exception 'hay % en partes de tareos (fs_items) que este script no cubre; no se hace nada', v_viejo;
  end if;

  /* ---------- Registros de producción ---------- */
  select * into rdoc from public.fs_docs where coleccion = 'sync' and id = 'records' for update;
  select count(*) into v_r from public.fs_items
   where coleccion = 'sync' and doc = 'records' and eliminado_en is null and datos::text like '%' || v_viejo || '%';
  if v_r <> 4 then raise exception 'esperaba 4 registros con %, hay %; no se hace nada', v_viejo, v_r; end if;
  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'records', rdoc.version, rdoc.datos, rdoc.conteos,
          coalesce((select jsonb_object_agg(x.campo, x.items) from (
            select it.campo, jsonb_agg(jsonb_build_object('id', it.id, 'pos', it.pos, 'datos', it.datos) order by it.pos, it.id) items
              from public.fs_items it where it.coleccion = 'sync' and it.doc = 'records' and it.eliminado_en is null
               and it.datos::text like '%' || v_viejo || '%' group by it.campo) x), '{}'::jsonb));
  v_prox := rdoc.version + 1;
  update public.fs_items set datos = replace(datos::text, v_viejo, v_nuevo)::jsonb, actualizado_en = now(), v = v_prox
   where coleccion = 'sync' and doc = 'records' and eliminado_en is null and datos::text like '%' || v_viejo || '%';
  get diagnostics v_n = row_count;
  if v_n <> 4 then raise exception 'se cambiaron % registros en vez de 4; no se guarda nada', v_n; end if;
  update public.fs_docs set version = v_prox, tocados = v_n, actualizado_en = now(), actualizado_por = null,
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'records';
  resumen := resumen || 'Registros v' || rdoc.version || '→' || v_prox || ' (4)';

  /* ---------- comprobación ---------- */
  if exists (select 1 from public.fs_items where eliminado_en is null and coleccion in ('sync','tareos') and datos::text like '%' || v_viejo || '%')
     or exists (select 1 from public.fs_docs where eliminado_en is null and coleccion = 'tareos' and datos::text like '%' || v_viejo || '%') then
    raise exception 'quedó algún % sin cambiar; no se guarda nada', v_viejo;
  end if;

  if ensayo then raise exception 'ENSAYO OK (nada guardado) · %', resumen; end if;
  raise notice 'APLICADO · %', resumen;
end $mayer$;
