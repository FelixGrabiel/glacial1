-- GLACIAL · Maquinistas: volver a activar a REQUENA EQUIZABAL FREDDY NICANOR · pedido por el dueño el 10/12/2026
--
-- Se dio de baja el 09/12/2026 (2026-12-09_maquinistas_alta_bajas.sql) porque «no trabaja». Corrección (Cristian, Mtto, 10/12/2026):
-- sí es maquinista; ahora está con descanso médico. Se vuelve a poner estado Activo y se mantiene su cargo (MAQUINISTA ENVASADOR JR,
-- que el sistema ya reconoce como maquinista). Sin línea: se elige en el Tareo de maquinistas.
-- El descanso médico NO va en la ficha: se marca por día en el tareo (asistencia «Descanso médico»).
-- RESPALDO: copia completa de la lista de trabajadores en glacial_fs.respaldo_docs antes del cambio.
-- Seguridad: se detiene si la ficha ya no está Inactivo con ese cargo.
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen y no queda nada guardado.
-- Estado: ENSAYO OK y APLICADO en PRODUCCIÓN el 10/12/2026 (sync/workers versión 73 → 74; respaldo en glacial_fs.respaldo_docs). No volver a ejecutar.

do $req$
declare
  ensayo constant boolean := true;
  v_id constant text := 'w_1789350802560_2dqywn';
  v_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  rdoc record; d jsonb; v_prox bigint; v_n integer;
begin
  select * into rdoc from public.fs_docs where coleccion = 'sync' and id = 'workers' for update;
  select datos into d from public.fs_items where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null and id = v_id;
  if d is null or d->>'estado' is distinct from 'Inactivo' or d->>'cargo' is distinct from 'MAQUINISTA ENVASADOR JR'
     or d->>'nombre' is distinct from 'REQUENA EQUIZABAL FREDDY NICANOR' then
    raise exception 'la ficha % cambió desde la revisión; no se hace nada', v_id;
  end if;

  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'workers', rdoc.version, rdoc.datos, rdoc.conteos,
          coalesce((select jsonb_object_agg(x.campo, x.items) from (
            select it.campo, jsonb_agg(jsonb_build_object('id', it.id, 'pos', it.pos, 'datos', it.datos) order by it.pos, it.id) items
              from public.fs_items it where it.coleccion = 'sync' and it.doc = 'workers' and it.eliminado_en is null group by it.campo) x), '{}'::jsonb));

  v_prox := rdoc.version + 1;
  update public.fs_items set datos = datos || jsonb_build_object('estado', 'Activo'), actualizado_en = now(), v = v_prox
   where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null and id = v_id;
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'se cambiaron % fichas en vez de 1; no se guarda nada', v_n; end if;

  update public.fs_docs set version = v_prox, tocados = 1, actualizado_en = now(), actualizado_por = null,
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'workers';

  if ensayo then raise exception 'ENSAYO OK (nada guardado) · Trabajadores v% → % · REQUENA Inactivo → Activo', rdoc.version, v_prox; end if;
  raise notice 'APLICADO · Trabajadores v% → % · REQUENA Inactivo → Activo', rdoc.version, v_prox;
end $req$;
