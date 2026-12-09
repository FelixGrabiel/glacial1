-- GLACIAL · Feriados: recalcular las horas extras de los «Feriado trabajado» ya guardados · pedido del dueño el 09/12/2026
--
-- Por qué: el dueño pidió que en los feriados las horas extras se muestren igual que un día normal. Hasta ahora el Tareo ponía
--   horasExtras = 0 en «Feriado trabajado», y la corrección 2026-12-09_feriado_trabajado_0812_0111.sql también las dejó en 0.
--   El código nuevo calcula las horas extras igual que un día normal (recalcularPersonaTareo). Este script hace lo mismo con lo ya guardado.
-- Qué cambia: solo personas con asistencia = 'Feriado trabajado' cuyo horasExtras guardado difiere de
--   greatest(0, horasTrabajadas − jornadaNormal), la misma fórmula de calcularHorasExtras en 13-tareo.js.
--   A cada una: horasExtras recalculado, camposTs.horasExtras y actualizadoEn = hora de la corrección (así la mezcla por campo de
--   45-tareo-edicion-continua no lo revierte). El documento sube de versión, así que los equipos abiertos reciben el cambio en vivo.
--   NO cambian: asistencia, ingreso, salida, refrigerio ni horas trabajadas.
-- RESPALDO: copia completa de cada documento tocado, antes del cambio, en glacial_fs.respaldo_docs.
-- Seguridad: se detiene si el número de personas a cambiar no es exactamente v_esperadas.
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen, y no queda nada guardado.
-- Estado: ensayo OK (42 personas). APLICADO en PRODUCCIÓN el 09/12/2026 a las 06:14 UTC, con OK del dueño y después de publicar el
--   PR #257 (el Tareo Producción Noche del 08/12 se estaba llenando). Resultado: 45 personas, 119.5 h extras.
--   Versiones: TAR-MAN-11-01-D 34→35, -N 16→17; TAR-PRO-12-08-D 189→190, -N 102→103. Hay 4 respaldos en glacial_fs.respaldo_docs.
--   Verificado: 0 pendientes. No volver a ejecutar.

do $fhe$
declare
  ensayo constant boolean := true;
  v_esperadas constant integer := 45;     -- lectura del 09/12/2026 06:13 UTC: 01/11 D 1 · N 1 · 08/12 PRO-D 31 · PRO-N 12 · MAQ 0
  v_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  v_total integer; v_horas numeric; rec record; resumen text := '';
begin
  create temp table _fhe on commit drop as
    select d.id, d.version, d.datos, d.conteos, coalesce(nullif(d.datos->>'jornadaNormal', '')::numeric, 8) as jornada
      from public.fs_docs d
     where d.coleccion = 'tareos' and d.eliminado_en is null
       and exists (select 1 from jsonb_array_elements(d.datos->'personal') p
                    where p->>'asistencia' = 'Feriado trabajado'
                      and coalesce(nullif(p->>'horasExtras', '')::numeric, 0)
                          <> greatest(0, coalesce(nullif(p->>'horasTrabajadas', '')::numeric, 0) - coalesce(nullif(d.datos->>'jornadaNormal', '')::numeric, 8)));

  perform 1 from public.fs_docs f join _fhe t on t.id = f.id where f.coleccion = 'tareos' for update of f;

  select count(*), coalesce(sum(greatest(0, coalesce(nullif(p->>'horasTrabajadas', '')::numeric, 0) - t.jornada)), 0)
    into v_total, v_horas
    from _fhe t, jsonb_array_elements(t.datos->'personal') p
   where p->>'asistencia' = 'Feriado trabajado'
     and coalesce(nullif(p->>'horasExtras', '')::numeric, 0) <> greatest(0, coalesce(nullif(p->>'horasTrabajadas', '')::numeric, 0) - t.jornada);
  if v_total <> v_esperadas then
    raise exception 'esperaba % personas a recalcular, hay % (% h): revisar antes de corregir; no se hace nada', v_esperadas, v_total, v_horas;
  end if;

  for rec in select * from _fhe order by id loop
    insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
    values ('tareos', rec.id, rec.version, rec.datos, rec.conteos,
            coalesce((select jsonb_object_agg(x.campo, x.items) from (
              select i.campo, jsonb_agg(jsonb_build_object('id', i.id, 'pos', i.pos, 'datos', i.datos) order by i.pos, i.id) items
                from public.fs_items i where i.coleccion = 'tareos' and i.doc = rec.id and i.eliminado_en is null group by i.campo) x), '{}'::jsonb));

    update public.fs_docs f set
      datos = jsonb_set(f.datos, '{personal}', (
        select jsonb_agg(case
                 when p->>'asistencia' = 'Feriado trabajado'
                  and coalesce(nullif(p->>'horasExtras', '')::numeric, 0) <> greatest(0, coalesce(nullif(p->>'horasTrabajadas', '')::numeric, 0) - rec.jornada)
                 then p || jsonb_build_object('horasExtras', greatest(0, coalesce(nullif(p->>'horasTrabajadas', '')::numeric, 0) - rec.jornada), 'actualizadoEn', v_ms,
                                              'camposTs', coalesce(p->'camposTs', jsonb_build_object('__base', coalesce((p->>'actualizadoEn')::numeric, 0)))
                                                          || jsonb_build_object('horasExtras', v_ms))
                 else p end order by o)
          from jsonb_array_elements(f.datos->'personal') with ordinality as t(p, o)))
        || jsonb_build_object('actualizadoEn', v_ms),
      version = f.version + 1, actualizado_en = now()
    where f.coleccion = 'tareos' and f.id = rec.id;

    resumen := resumen || rec.id || ' v' || rec.version || '→' || (rec.version + 1) || ' (' ||
      (select count(*) from jsonb_array_elements(rec.datos->'personal') p
        where p->>'asistencia' = 'Feriado trabajado'
          and coalesce(nullif(p->>'horasExtras', '')::numeric, 0) <> greatest(0, coalesce(nullif(p->>'horasTrabajadas', '')::numeric, 0) - rec.jornada)) || ') · ';
  end loop;

  resumen := v_total || ' personas, ' || v_horas || ' h extras · ' || resumen;
  if ensayo then raise exception 'ENSAYO (no se guardó nada): %', resumen; end if;
  raise notice 'APLICADO: %', resumen;
end $fhe$;
