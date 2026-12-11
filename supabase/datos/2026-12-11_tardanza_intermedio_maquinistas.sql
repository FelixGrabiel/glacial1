-- GLACIAL · Tardanza de maquinistas en INTERMEDIO · pedido del dueño el 11/12/2026
--
-- Por qué: el tareo de maquinistas medía la tardanza de todos contra las 07:00. Quien estaba en INTERMEDIO (entra a las 14:00)
--   salía con 420 min. El dueño pidió quitarla: el Intermedio entra a las 14:00, y si entra antes (10:00, 10:30…) es porque se le
--   pidió apoyo, así que también es puntual. El código ya lo hace en los tareos nuevos (PR #271); esto corrige los ya guardados.
-- Qué cambia: en los tareos TAR-MAQ-*-D, a cada persona que la Rotación maquinista (sync/rotacionMaquinistas) pone en INTERMEDIO
--   ese día: horaProgramadaIngreso = '14:00', horarioRotacion = 'Intermedio' y tardanzaMinutos = minutos después de las 14:00
--   (0 si entró a las 14:00 o antes). NO cambia asistencia, horas marcadas, horas trabajadas ni horas extras.
-- RESPALDO: copia completa de cada tareo tocado, antes del cambio, en glacial_fs.respaldo_docs. Cada tareo sube de versión.
-- Seguridad: se detiene si el número de personas/tareos no es el de la revisión (19 personas en 10 tareos).
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen, y no queda nada guardado.
-- Estado: APLICADO en PROD el 11/12/2026 (ensayo previo OK). 10 tareos TAR-MAQ-2026-11-30-D a 12-10-D (versión +1 cada uno), 19 personas;
--   la tardanza cambió en 14: total 5070 → 30 min (solo queda 30 min el 07/12, ingreso 14:30). Verificado: todo lo demás idéntico al respaldo.

create or replace function pg_temp.min_hora(h text) returns integer language sql immutable as $f$
  select case when h ~ '^\d{1,2}:\d{2}' then split_part(h, ':', 1)::int * 60 + left(split_part(h, ':', 2), 2)::int end
$f$;

do $tab$
declare
  ensayo constant boolean := true;
  v_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  rec record; v_pers jsonb; p jsonb; v_nuevo jsonb; v_ing integer; v_tard integer;
  v_t integer := 0; v_p integer := 0; v_cambia_tard integer := 0; v_tard_antes integer := 0; v_tard_despues integer := 0; resumen text := '';
begin
  create temp table _inter on commit drop as
    select (i.datos->>'fechaInicio')::date + d as fecha, coalesce(pr->>'trabajadorId', '') tid, upper(trim(pr->>'nombre')) nom
      from public.fs_items i, jsonb_array_elements(i.datos->'personal') pr, generate_series(0, 6) d
     where i.coleccion = 'sync' and i.doc = 'rotacionMaquinistas' and i.eliminado_en is null and i.id like 'ROT-MAQ-%'
       and pr->'dias'->>d = 'INTERMEDIO';

  for rec in select d.id, d.version, d.datos, d.conteos from public.fs_docs d
              where d.coleccion = 'tareos' and d.eliminado_en is null and d.id like 'TAR-MAQ-%-D'
                and exists (select 1 from jsonb_array_elements(d.datos->'personal') x, _inter n
                             where n.fecha = (d.datos->>'fecha')::date
                               and ((n.tid <> '' and n.tid = x->>'trabajadorId') or n.nom = upper(trim(x->>'nombre'))))
              order by d.id for update loop
    v_pers := '[]'::jsonb;
    for p in select value from jsonb_array_elements(rec.datos->'personal') loop
      if exists (select 1 from _inter n where n.fecha = (rec.datos->>'fecha')::date
                  and ((n.tid <> '' and n.tid = p->>'trabajadorId') or n.nom = upper(trim(p->>'nombre')))) then
        v_ing := pg_temp.min_hora(p->>'horaIngreso');
        v_tard := case when v_ing is null then 0 else greatest(0, v_ing - 840) end;
        if coalesce((p->>'tardanzaMinutos')::numeric, 0) <> v_tard then v_cambia_tard := v_cambia_tard + 1; end if;
        v_tard_antes := v_tard_antes + coalesce((p->>'tardanzaMinutos')::numeric, 0)::int;
        v_tard_despues := v_tard_despues + v_tard;
        v_nuevo := p || jsonb_build_object('horaProgramadaIngreso', '14:00', 'horarioRotacion', 'Intermedio',
                                           'tardanzaMinutos', v_tard, 'actualizadoEn', v_ms);
        v_p := v_p + 1;
        resumen := resumen || rec.id || ' ' || coalesce(p->>'nombre', '?') || ' ' || coalesce(nullif(p->>'horaIngreso', ''), '—') || ' '
                   || coalesce(p->>'tardanzaMinutos', '0') || '→' || v_tard || ' · ';
      else
        v_nuevo := p;
      end if;
      v_pers := v_pers || jsonb_build_array(v_nuevo);
    end loop;

    insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
    values ('tareos', rec.id, rec.version, rec.datos, rec.conteos,
            coalesce((select jsonb_object_agg(x.campo, x.items) from (
              select i.campo, jsonb_agg(jsonb_build_object('id', i.id, 'pos', i.pos, 'datos', i.datos) order by i.pos, i.id) items
                from public.fs_items i where i.coleccion = 'tareos' and i.doc = rec.id and i.eliminado_en is null group by i.campo) x), '{}'::jsonb));
    update public.fs_docs set datos = datos || jsonb_build_object('personal', v_pers, 'actualizadoEn', v_ms),
           version = version + 1, actualizado_en = now()
     where coleccion = 'tareos' and id = rec.id;
    v_t := v_t + 1;
  end loop;

  if v_t <> 10 or v_p <> 19 then
    raise exception 'esperaba 19 personas en 10 tareos, hay % en %; no se hace nada', v_p, v_t;
  end if;

  resumen := v_t || ' tareos · ' || v_p || ' personas · tardanza cambia en ' || v_cambia_tard || ' · total ' || v_tard_antes || '→'
             || v_tard_despues || ' min · ' || resumen;
  if ensayo then raise exception 'ENSAYO OK (nada guardado) · %', resumen; end if;
  raise notice 'APLICADO · %', resumen;
end $tab$;
