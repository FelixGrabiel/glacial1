-- GLACIAL · glacial_75 · Limpieza única antes del arranque del lunes 30/11/2026 (pedido del dueño, 29/11/2026)
--
-- Qué hace, UNA sola vez, el domingo 29/11/2026 a las 11:59 p. m. (hora de Lima = 04:59 UTC del 30/11):
--   1) Nuevo registro: elimina los reportes que quedaron abiertos («En registro» o «Reabierto»). Los FINALIZADOS no se tocan.
--   2) Nuevo registro: elimina todos los borradores sin guardar (sync/borradoresNuevoRegistro).
-- Cómo elimina: igual que la página (eliminado_en = ahora, versión nueva del documento), así cada equipo abierto los quita solo.
-- Respaldo: antes de eliminar, copia cada fila completa en public.respaldo_limpieza_20261129 (se puede recuperar).
-- «Por recibir» de Almacén NO se toca aquí: sale de las paletas de Producción; la bandeja empieza el 30/11 desde la página (INICIO_PT).
-- La tarea programada (pg_cron «glacial-limpieza-inicio-lunes») se borra sola después de ejecutarse y no hace nada fuera de su hora.
-- Se puede ejecutar más de una vez (la creación); PRUEBAS primero.

create table if not exists public.respaldo_limpieza_20261129 (
  coleccion text, doc text, campo text, id text, pos double precision, datos jsonb, v bigint,
  respaldado_en timestamptz not null default now(),
  primary key (coleccion, doc, campo, id)
);
alter table public.respaldo_limpieza_20261129 enable row level security;   -- sin políticas: solo el administrador de la base la lee
revoke all on public.respaldo_limpieza_20261129 from anon, authenticated;

create or replace function glacial_fs.limpieza_inicio_lunes(p_forzar boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v_rec bigint; v_bor bigint; n_rec integer := 0; n_bor integer := 0;
begin
  -- Solo en su hora (23:50 a 00:30 del domingo 29/11 en Lima), salvo prueba explícita.
  if not p_forzar and not (now() between timestamptz '2026-11-30 04:50+00' and timestamptz '2026-11-30 05:30+00') then
    return jsonb_build_object('ok', false, 'motivo', 'fuera de su hora');
  end if;

  -- 1) reportes abiertos de Nuevo registro
  select version + 1 into v_rec from public.fs_docs where coleccion = 'sync' and id = 'records' for update;
  if v_rec is not null then
    insert into public.respaldo_limpieza_20261129 (coleccion, doc, campo, id, pos, datos, v)
    select i.coleccion, i.doc, i.campo, i.id, i.pos, i.datos, i.v from public.fs_items i
     where i.coleccion = 'sync' and i.doc = 'records' and i.campo = 'items' and i.eliminado_en is null
       and coalesce(i.datos->>'estadoRegistro', 'EN_REGISTRO') in ('EN_REGISTRO', 'REABIERTO')
    on conflict do nothing;
    update public.fs_items i set eliminado_en = now(), actualizado_en = now(), v = v_rec
     where i.coleccion = 'sync' and i.doc = 'records' and i.campo = 'items' and i.eliminado_en is null
       and coalesce(i.datos->>'estadoRegistro', 'EN_REGISTRO') in ('EN_REGISTRO', 'REABIERTO');
    get diagnostics n_rec = row_count;
    update public.fs_docs f set version = v_rec, actualizado_en = now(),
           conteos = coalesce(f.conteos, '{}'::jsonb) || jsonb_build_object('items',
             (select count(*) from public.fs_items i where i.coleccion = 'sync' and i.doc = 'records' and i.campo = 'items' and i.eliminado_en is null))
     where f.coleccion = 'sync' and f.id = 'records';
  end if;

  -- 2) borradores sin guardar
  select version + 1 into v_bor from public.fs_docs where coleccion = 'sync' and id = 'borradoresNuevoRegistro' for update;
  if v_bor is not null then
    insert into public.respaldo_limpieza_20261129 (coleccion, doc, campo, id, pos, datos, v)
    select i.coleccion, i.doc, i.campo, i.id, i.pos, i.datos, i.v from public.fs_items i
     where i.coleccion = 'sync' and i.doc = 'borradoresNuevoRegistro' and i.eliminado_en is null
    on conflict do nothing;
    update public.fs_items i set eliminado_en = now(), actualizado_en = now(), v = v_bor
     where i.coleccion = 'sync' and i.doc = 'borradoresNuevoRegistro' and i.eliminado_en is null;
    get diagnostics n_bor = row_count;
    update public.fs_docs f set version = v_bor, actualizado_en = now(),
           conteos = (select coalesce(jsonb_object_agg(x.campo, x.n), '{}'::jsonb) from (
             select c.campo, (select count(*) from public.fs_items i where i.coleccion = 'sync' and i.doc = 'borradoresNuevoRegistro' and i.campo = c.campo and i.eliminado_en is null) n
               from (select distinct jsonb_object_keys(coalesce(f.conteos, '{}'::jsonb)) campo) c) x)
     where f.coleccion = 'sync' and f.id = 'borradoresNuevoRegistro';
  end if;

  -- la tarea programada se borra sola
  if not p_forzar then
    begin perform cron.unschedule('glacial-limpieza-inicio-lunes'); exception when others then null; end;
  end if;
  return jsonb_build_object('ok', true, 'reportes_eliminados', n_rec, 'borradores_eliminados', n_bor);
end $f$;
revoke all on function glacial_fs.limpieza_inicio_lunes(boolean) from public, anon, authenticated;

-- Domingo 29/11/2026 23:59 (Lima) = lunes 30/11 04:59 UTC.
select cron.schedule('glacial-limpieza-inicio-lunes', '59 4 30 11 *', $$select glacial_fs.limpieza_inicio_lunes()$$);
