-- GLACIAL · Maquinistas: alta de JORGE LUIS SAVEDRA y bajas de REQUENA y OVALLES MEDINA · pedida por el dueño el 09/12/2026
--
-- Sigue a 2026-12-09_maquinistas_cargo_linea.sql (lista «PET 1 y 2»):
--   · Alta: JORGE LUIS SAVEDRA (estaba en la lista de PET y no existía en Trabajadores). Sin DNI (el dueño no lo tiene; se completa luego en
--     Gestionar trabajadores, como otros 49 trabajadores sin DNI). Cargo MAQUINISTA, área Producción, sin línea (PET: la línea va en la rotación).
--     Nombre como en la lista; si el apellido es otro (p. ej. SAAVEDRA), se corrige en Gestionar trabajadores.
--   · Bajas (estado Inactivo): REQUENA EQUIZABAL FREDDY NICANOR y OVALLES MEDINA ALKIN JOSE («no trabajan», dueño 09/12/2026).
-- RESPALDO: copia completa de la lista de trabajadores en glacial_fs.respaldo_docs antes del cambio.
-- Seguridad: se detiene si ya existe alguien con ese nombre o si alguna baja ya no está Activo con su cargo de la revisión.
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen y no queda nada guardado.
-- Estado: ENSAYO OK y APLICADO en PRODUCCIÓN el 09/12/2026 con OK del dueño (sync/workers versión 56 → 57; 134 → 135 trabajadores;
--   respaldo en glacial_fs.respaldo_docs). Resultado: 29 maquinistas activos. No volver a ejecutar.

do $maq$
declare
  ensayo constant boolean := true;
  nombre_nuevo constant text := 'JORGE LUIS SAVEDRA';
  bajas constant text[][] := array[
    ['w_1789350802560_2dqywn','MAQUINISTA ENVASADOR JR'],
    ['w_1789350802560_empxxz','MAQUINISTA DE PRODUCTORA DE HIELO']];
  v_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  v_id text; v_prox bigint; v_pos integer; v_n integer; v_ok integer := 0; i integer; d jsonb; rdoc record; vivos integer;
begin
  select * into rdoc from public.fs_docs where coleccion = 'sync' and id = 'workers' for update;
  v_prox := rdoc.version + 1;
  v_id := 'w_' || v_ms || '_' || substr(md5(random()::text), 1, 6);

  if exists (select 1 from public.fs_items where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null
              and lower(datos->>'nombre') ~ 'sa+ve?dra' and lower(datos->>'nombre') like '%jorge%') then
    raise exception 'ya existe un trabajador JORGE ... SAVEDRA/SAAVEDRA; no se hace nada';
  end if;
  for i in 1 .. array_length(bajas, 1) loop
    select datos into d from public.fs_items where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null and id = bajas[i][1];
    if d is null or d->>'cargo' is distinct from bajas[i][2] or d->>'estado' is distinct from 'Activo' then
      raise exception 'la baja % cambió desde la revisión; no se hace nada', bajas[i][1];
    end if;
  end loop;

  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'workers', rdoc.version, rdoc.datos, rdoc.conteos,
          coalesce((select jsonb_object_agg(x.campo, x.items) from (
            select it.campo, jsonb_agg(jsonb_build_object('id', it.id, 'pos', it.pos, 'datos', it.datos) order by it.pos, it.id) items
              from public.fs_items it where it.coleccion = 'sync' and it.doc = 'workers' and it.eliminado_en is null group by it.campo) x), '{}'::jsonb));

  select coalesce(max(pos), 0) + 1 into v_pos from public.fs_items where coleccion = 'sync' and doc = 'workers' and campo = 'items';
  insert into public.fs_items (coleccion, doc, campo, id, pos, datos, v)
  values ('sync', 'workers', 'items', v_id, v_pos,
          jsonb_build_object('id', v_id, 'nombre', nombre_nuevo, 'tipoDocumento', 'DNI', 'dni', '', 'area', 'Producción', 'cargo', 'MAQUINISTA',
                             'linea', '', 'puestoMaquina', '', 'estado', 'Activo', 'fechaIngreso', '', 'creadoEn', v_ms, 'origen', 'lista de planta 09/12/2026'),
          v_prox);

  for i in 1 .. array_length(bajas, 1) loop
    update public.fs_items set datos = datos || jsonb_build_object('estado', 'Inactivo'), actualizado_en = now(), v = v_prox
     where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null and id = bajas[i][1];
    get diagnostics v_n = row_count; v_ok := v_ok + v_n;
  end loop;
  if v_ok <> 2 then raise exception 'se dieron de baja % en vez de 2; no se guarda nada', v_ok; end if;

  select count(*) into vivos from public.fs_items where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null;
  update public.fs_docs set version = v_prox, tocados = 3, actualizado_en = now(), actualizado_por = null,
         conteos = jsonb_build_object('items', vivos),
         datos = datos || jsonb_build_object('updatedAt', v_ms)
   where coleccion = 'sync' and id = 'workers';

  if ensayo then raise exception 'ENSAYO OK (nada guardado) · versión % → % · alta % (pos %) · 2 bajas · trabajadores % → %', rdoc.version, v_prox, v_id, v_pos, rdoc.conteos->>'items', vivos; end if;
  raise notice 'APLICADO · versión % → % · alta % (pos %) · 2 bajas · trabajadores % → %', rdoc.version, v_prox, v_id, v_pos, rdoc.conteos->>'items', vivos;
end $maq$;
