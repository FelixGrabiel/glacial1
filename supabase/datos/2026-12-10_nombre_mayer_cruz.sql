-- GLACIAL · Corregir el nombre «MAYER GONZALES» → «CRUZ RAMÍREZ MAYER JESÚS» · pedido del dueño el 10/12/2026
--
-- Por qué: el apellido estaba mal en Trabajadores. Es la misma persona que figura como «CRUZ RAMIREZ MAYER JESUS» en un tareo
--   anterior (mismo DNI; se comprobó sin mostrarlo).
-- Decisión del dueño (10/12/2026): el nombre correcto es «CRUZ RAMÍREZ MAYER JESÚS» y debe aparecer así en todos lados.
-- Qué cambia (solo estos valores de texto exactos; nada más) → "CRUZ RAMÍREZ MAYER JESÚS":
--   "MAYER GONZALES" · "CRUZ RAMIREZ MAYER JESUS" (sin tildes) · "Mayer Cruz " (escrito a mano en el reporte PET2 del 01/12 DÍA,
--   el mismo día y turno en que el tareo lo tiene como MAYER GONZALES).
--   · Trabajadores (sync/workers): la ficha w_1795840000626_5awbts (desde ahora aparece así en Tareo, rotaciones, etc.).
--   · Tareos ya guardados (11: TAR-PRO-2026-10-23-D y 11-30-D a 12-09-D): el nombre guardado de esa persona.
--   · Registros de producción (5: PET1 30/11, 02/12, 03/12, 08/12 y PET2 01/12): el nombre en la lista de personal.
--   NO cambian: las auditorías (historial de lo hecho en su momento) ni «JAVIER MAYER CRUZ» (PET1 22/10, pantallista: otro nombre de pila).
--   Cada documento sube de versión, así que los equipos abiertos reciben el cambio en vivo.
-- RESPALDO: copia completa de cada documento tocado, antes del cambio, en glacial_fs.respaldo_docs.
-- Seguridad: se detiene si el número de lugares a cambiar no es exactamente el de la revisión (1 ficha, 11 tareos, 5 registros).
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen, y no queda nada guardado.
-- Estado: APLICADO en PROD el 10/12/2026 (ensayo previo OK). Trabajadores v72→73 (1 ficha) · 11 tareos (TAR-PRO-2026-10-23-D y 11-30-D a 12-09-D, versión +1 cada uno) · Registros v14564→14565 (5). Verificado: no queda ningún nombre viejo.

do $mayer$
declare
  ensayo constant boolean := true;
  v_nuevo constant text := '"CRUZ RAMÍREZ MAYER JESÚS"';
  v_patron constant text := '("MAYER GONZALES"|"CRUZ RAMIREZ MAYER JESUS"|"Mayer Cruz ")';
  v_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  rdoc record; rec record; v_prox bigint; v_n integer; v_w integer; v_t integer := 0; v_r integer; resumen text := '';
begin
  /* ---------- Trabajadores ---------- */
  select * into rdoc from public.fs_docs where coleccion = 'sync' and id = 'workers' for update;
  select count(*) into v_w from public.fs_items
   where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null and datos::text ~ v_patron;
  if v_w <> 1 then raise exception 'esperaba 1 ficha de trabajador con %, hay %; no se hace nada', v_patron, v_w; end if;
  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'workers', rdoc.version, rdoc.datos, rdoc.conteos,
          coalesce((select jsonb_object_agg(x.campo, x.items) from (
            select it.campo, jsonb_agg(jsonb_build_object('id', it.id, 'pos', it.pos, 'datos', it.datos) order by it.pos, it.id) items
              from public.fs_items it where it.coleccion = 'sync' and it.doc = 'workers' and it.eliminado_en is null group by it.campo) x), '{}'::jsonb));
  v_prox := rdoc.version + 1;
  update public.fs_items set datos = regexp_replace(datos::text, v_patron, v_nuevo, 'g')::jsonb, actualizado_en = now(), v = v_prox
   where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null and datos::text ~ v_patron;
  update public.fs_docs set version = v_prox, tocados = 1, actualizado_en = now(), actualizado_por = null,
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'workers';
  resumen := 'Trabajadores v' || rdoc.version || '→' || v_prox || ' (1 ficha) · ';

  /* ---------- Tareos ---------- */
  for rec in select d.id, d.version, d.datos, d.conteos from public.fs_docs d
              where d.coleccion = 'tareos' and d.eliminado_en is null and d.datos::text ~ v_patron order by d.id for update loop
    insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
    values ('tareos', rec.id, rec.version, rec.datos, rec.conteos,
            coalesce((select jsonb_object_agg(x.campo, x.items) from (
              select i.campo, jsonb_agg(jsonb_build_object('id', i.id, 'pos', i.pos, 'datos', i.datos) order by i.pos, i.id) items
                from public.fs_items i where i.coleccion = 'tareos' and i.doc = rec.id and i.eliminado_en is null group by i.campo) x), '{}'::jsonb));
    update public.fs_docs set datos = regexp_replace(datos::text, v_patron, v_nuevo, 'g')::jsonb || jsonb_build_object('actualizadoEn', v_ms),
           version = version + 1, actualizado_en = now()
     where coleccion = 'tareos' and id = rec.id;
    v_t := v_t + 1;
    resumen := resumen || rec.id || ' v' || rec.version || '→' || (rec.version + 1) || ' · ';
  end loop;
  if v_t <> 11 then raise exception 'esperaba 11 tareos con %, hay %; no se hace nada', v_patron, v_t; end if;
  if exists (select 1 from public.fs_items where coleccion = 'tareos' and eliminado_en is null and datos::text ~ v_patron) then
    raise exception 'hay % en partes de tareos (fs_items) que este script no cubre; no se hace nada', v_patron;
  end if;

  /* ---------- Registros de producción ---------- */
  select * into rdoc from public.fs_docs where coleccion = 'sync' and id = 'records' for update;
  select count(*) into v_r from public.fs_items
   where coleccion = 'sync' and doc = 'records' and eliminado_en is null and datos::text ~ v_patron;
  if v_r <> 5 then raise exception 'esperaba 5 registros con %, hay %; no se hace nada', v_patron, v_r; end if;
  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'records', rdoc.version, rdoc.datos, rdoc.conteos,
          coalesce((select jsonb_object_agg(x.campo, x.items) from (
            select it.campo, jsonb_agg(jsonb_build_object('id', it.id, 'pos', it.pos, 'datos', it.datos) order by it.pos, it.id) items
              from public.fs_items it where it.coleccion = 'sync' and it.doc = 'records' and it.eliminado_en is null
               and it.datos::text ~ v_patron group by it.campo) x), '{}'::jsonb));
  v_prox := rdoc.version + 1;
  update public.fs_items set datos = regexp_replace(datos::text, v_patron, v_nuevo, 'g')::jsonb, actualizado_en = now(), v = v_prox
   where coleccion = 'sync' and doc = 'records' and eliminado_en is null and datos::text ~ v_patron;
  get diagnostics v_n = row_count;
  if v_n <> 5 then raise exception 'se cambiaron % registros en vez de 5; no se guarda nada', v_n; end if;
  update public.fs_docs set version = v_prox, tocados = v_n, actualizado_en = now(), actualizado_por = null,
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'records';
  resumen := resumen || 'Registros v' || rdoc.version || '→' || v_prox || ' (5)';

  /* ---------- comprobación ---------- */
  if exists (select 1 from public.fs_items where eliminado_en is null and coleccion in ('sync','tareos') and datos::text ~ v_patron)
     or exists (select 1 from public.fs_docs where eliminado_en is null and coleccion = 'tareos' and datos::text ~ v_patron) then
    raise exception 'quedó algún % sin cambiar; no se guarda nada', v_patron;
  end if;

  if ensayo then raise exception 'ENSAYO OK (nada guardado) · %', resumen; end if;
  raise notice 'APLICADO · %', resumen;
end $mayer$;
