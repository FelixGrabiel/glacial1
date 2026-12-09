-- GLACIAL · Feriados: «Asistió» → «Feriado trabajado» en tareos ya guardados de días feriado · pedida por el dueño el 09/12/2026
--
-- Por qué: desde el PR #253 el Tareo guarda solo «Feriado trabajado» al marcar Asistió en un feriado (docs/personal-tareo/feriados.md).
--   Los días anteriores se registraron como «Asistió» y sus horas se contaban como horas extras.
-- Qué cambia (solo personas con asistencia = 'Asistió'; los demás estados no se tocan):
--   08/12/2026 (Inmaculada Concepción): TAR-PRO-2026-12-08-D (39), TAR-PRO-2026-12-08-N (20), TAR-MAQ-2026-12-08-D (8)
--   01/11/2026 (Todos los Santos):      TAR-MAN-2026-11-01-D (1),  TAR-MAN-2026-11-01-N (1)          → 69 personas
--   A cada una: asistencia = 'Feriado trabajado', horasExtras = 0 (como recalcularPersonaTareo), camposTs.asistencia/horasExtras y
--   actualizadoEn = hora de la corrección (así la mezcla por campo de 45-tareo-edicion-continua no la revierte). El documento sube de versión
--   (los equipos abiertos reciben el cambio en vivo). Ingreso, salida, refrigerio y horas trabajadas NO cambian.
--   09/12/2026: no había tareos al corregir; los nuevos ya se guardan como «Feriado trabajado».
-- RESPALDO: copia completa de cada documento (antes del cambio) en glacial_fs.respaldo_docs (misma tabla de glacial_63).
--   Volver atrás: tomar datos de respaldo_docs (tomado_en de esta corrección) y reponerlos en fs_docs con versión + 1.
-- Seguridad: se detiene si el total de «Asistió» en esos documentos no es exactamente 69.
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen y no queda nada guardado.
-- Estado: ENSAYO OK y APLICADO en PRODUCCIÓN el 09/12/2026 con OK del dueño (69 personas; versiones TAR-MAN-11-01-D 33→34, -N 15→16,
--   TAR-MAQ-12-08-D 18→19, TAR-PRO-12-08-D 188→189, -N 43→44; 5 respaldos en glacial_fs.respaldo_docs). No volver a ejecutar.

do $fer$
declare
  ensayo constant boolean := true;
  docs constant text[] := array['TAR-PRO-2026-12-08-D','TAR-PRO-2026-12-08-N','TAR-MAQ-2026-12-08-D','TAR-MAN-2026-11-01-D','TAR-MAN-2026-11-01-N'];
  v_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  v_total integer; v_resp integer := 0; v_cambiados integer := 0; v_quedan integer; rec record; resumen text := '';
begin
  perform 1 from public.fs_docs where coleccion = 'tareos' and id = any(docs) and eliminado_en is null for update;

  select count(*) into v_total
    from public.fs_docs d, jsonb_array_elements(d.datos->'personal') p
   where d.coleccion = 'tareos' and d.id = any(docs) and d.eliminado_en is null and p->>'asistencia' = 'Asistió';
  if v_total <> 69 then raise exception 'esperaba 69 personas en «Asistió», hay %: revisar antes de corregir; no se hace nada', v_total; end if;

  for rec in select f.id, f.datos, f.conteos, f.version from public.fs_docs f
              where f.coleccion = 'tareos' and f.id = any(docs) and f.eliminado_en is null order by f.id loop
    insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
    values ('tareos', rec.id, rec.version, rec.datos, rec.conteos,
            coalesce((select jsonb_object_agg(x.campo, x.items) from (
              select i.campo, jsonb_agg(jsonb_build_object('id', i.id, 'pos', i.pos, 'datos', i.datos) order by i.pos, i.id) items
                from public.fs_items i where i.coleccion = 'tareos' and i.doc = rec.id and i.eliminado_en is null group by i.campo) x), '{}'::jsonb));
    v_resp := v_resp + 1;

    update public.fs_docs f set
      datos = jsonb_set(f.datos, '{personal}', (
        select jsonb_agg(case when p->>'asistencia' = 'Asistió' then
                 p || jsonb_build_object('asistencia', 'Feriado trabajado', 'horasExtras', 0, 'actualizadoEn', v_ms,
                                         'camposTs', coalesce(p->'camposTs', jsonb_build_object('__base', coalesce((p->>'actualizadoEn')::numeric, 0)))
                                                     || jsonb_build_object('asistencia', v_ms, 'horasExtras', v_ms))
               else p end order by o)
          from jsonb_array_elements(f.datos->'personal') with ordinality as t(p, o)))
        || jsonb_build_object('actualizadoEn', v_ms),
      version = f.version + 1, actualizado_en = now()
    where f.coleccion = 'tareos' and f.id = rec.id;

    resumen := resumen || rec.id || ' v' || rec.version || '→' || (rec.version + 1) || ' (' ||
      (select count(*) from jsonb_array_elements(rec.datos->'personal') p where p->>'asistencia' = 'Asistió') || ') · ';
  end loop;

  select count(*) into v_cambiados
    from public.fs_docs d, jsonb_array_elements(d.datos->'personal') p
   where d.coleccion = 'tareos' and d.id = any(docs) and p->>'asistencia' = 'Feriado trabajado' and (p->>'actualizadoEn')::numeric = v_ms;
  select count(*) into v_quedan
    from public.fs_docs d, jsonb_array_elements(d.datos->'personal') p
   where d.coleccion = 'tareos' and d.id = any(docs) and p->>'asistencia' = 'Asistió';
  if v_cambiados <> 69 or v_quedan <> 0 then raise exception 'resultado inesperado: % cambiados, % siguen en Asistió; no se guarda nada', v_cambiados, v_quedan; end if;

  if ensayo then raise exception 'ENSAYO OK (nada guardado): % respaldos, % personas → Feriado trabajado · %', v_resp, v_cambiados, resumen; end if;
  raise notice 'APLICADO: % respaldos, % personas → Feriado trabajado · %', v_resp, v_cambiados, resumen;
end $fer$;
