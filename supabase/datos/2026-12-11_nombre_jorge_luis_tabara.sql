-- GLACIAL · Corregir el nombre «JORGE LUIS SAVEDRA» → «JORGE LUIS TABARA» · pedido del dueño el 11/12/2026
--
-- Por qué: el dueño ya corrigió la ficha en Trabajadores (w_1796794314966_7f30bb, ahora «JORGE LUIS TABARA»), pero los tareos y las
--   rotaciones guardados antes conservan el nombre viejo. Pidió cambiarlo en todos los tareos sin afectar su asistencia.
-- Qué cambia (solo el texto exacto "JORGE LUIS SAVEDRA"; nada más, la asistencia y las horas quedan igual):
--   · Tareos (11: TAR-MAQ-2026-11-30-D a TAR-MAQ-2026-12-10-D): el nombre guardado de esa persona (misma trabajadorId).
--   · Rotación de maquinistas (sync/rotacionMaquinistas: ROT-MAQ-2026-11-30 y ROT-MAQ-2026-12-07).
--   NO cambian las auditorías (historial de lo hecho en su momento). Cada documento sube de versión (los equipos abiertos lo reciben en vivo).
-- RESPALDO: copia completa de cada documento tocado, antes del cambio, en glacial_fs.respaldo_docs.
-- Seguridad: se detiene si el número de lugares no es exactamente el de la revisión (11 tareos, 2 rotaciones).
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen, y no queda nada guardado.
-- Estado: APLICADO en PROD el 11/12/2026 (ensayo previo OK). 11 tareos TAR-MAQ-2026-11-30-D a 12-10-D (versión +1 cada uno) · Rotación maquinistas v19→20 (2).
--   Verificado: no queda ningún «JORGE LUIS SAVEDRA» en tareos ni sync; los 11 tareos son idénticos al respaldo salvo el nombre.

do $tab$
declare
  ensayo constant boolean := true;
  v_nuevo constant text := '"JORGE LUIS TABARA"';
  v_patron constant text := '"JORGE LUIS SAVEDRA"';
  v_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  rdoc record; rec record; v_prox bigint; v_n integer; v_t integer := 0; resumen text := '';
begin
  if not exists (select 1 from public.fs_items where coleccion = 'sync' and doc = 'workers' and id = 'w_1796794314966_7f30bb'
                  and eliminado_en is null and datos::text ~ v_nuevo) then
    raise exception 'la ficha de Trabajadores no dice JORGE LUIS TABARA; no se hace nada';
  end if;

  /* ---------- Tareos ---------- */
  for rec in select d.id, d.version, d.datos, d.conteos from public.fs_docs d
              where d.coleccion = 'tareos' and d.eliminado_en is null and d.datos::text ~ v_patron order by d.id for update loop
    insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
    values ('tareos', rec.id, rec.version, rec.datos, rec.conteos,
            coalesce((select jsonb_object_agg(x.campo, x.items) from (
              select i.campo, jsonb_agg(jsonb_build_object('id', i.id, 'pos', i.pos, 'datos', i.datos) order by i.pos, i.id) items
                from public.fs_items i where i.coleccion = 'tareos' and i.doc = rec.id and i.eliminado_en is null group by i.campo) x), '{}'::jsonb));
    update public.fs_docs set datos = replace(datos::text, v_patron, v_nuevo)::jsonb || jsonb_build_object('actualizadoEn', v_ms),
           version = version + 1, actualizado_en = now()
     where coleccion = 'tareos' and id = rec.id;
    v_t := v_t + 1;
    resumen := resumen || rec.id || ' v' || rec.version || '→' || (rec.version + 1) || ' · ';
  end loop;
  if v_t <> 11 then raise exception 'esperaba 11 tareos con %, hay %; no se hace nada', v_patron, v_t; end if;
  if exists (select 1 from public.fs_items where coleccion = 'tareos' and eliminado_en is null and datos::text ~ v_patron) then
    raise exception 'hay % en partes de tareos (fs_items) que este script no cubre; no se hace nada', v_patron;
  end if;

  /* ---------- Rotación de maquinistas ---------- */
  select * into rdoc from public.fs_docs where coleccion = 'sync' and id = 'rotacionMaquinistas' for update;
  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'rotacionMaquinistas', rdoc.version, rdoc.datos, rdoc.conteos,
          coalesce((select jsonb_object_agg(x.campo, x.items) from (
            select it.campo, jsonb_agg(jsonb_build_object('id', it.id, 'pos', it.pos, 'datos', it.datos) order by it.pos, it.id) items
              from public.fs_items it where it.coleccion = 'sync' and it.doc = 'rotacionMaquinistas' and it.eliminado_en is null
               and it.datos::text ~ v_patron group by it.campo) x), '{}'::jsonb));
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
end $tab$;
