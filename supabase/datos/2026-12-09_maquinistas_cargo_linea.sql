-- GLACIAL · Maquinistas: cargo, línea y estado según las listas de planta (PET 1 y 2, Volumen 7L, Hielo) · pedida por el dueño el 09/12/2026
--
-- Por qué: Cristian (Mantenimiento) no encontraba a varios maquinistas en «Personal de maquinistas» y no tenían línea. Esa lista sale de
--   Trabajadores (sync/workers): activos cuyo cargo se reconoce como maquinista (tareoEsMaquinistaEquipo, 28-tareo-maquinistas.js).
--   Muchos estaban como «Operario» y casi ninguno tenía línea.
-- Decisiones del dueño (09/12/2026): cargo = exactamente el de la lista; PET sin línea en la ficha (rotan entre PET1 y PET2: la línea de la semana
--   va en Rotación de maquinistas); 7L con línea B7L; los dos líderes de Hielo pasan a «ENV DE HIELO Y MAQUINA»; Eleazar Ovalles (en rojo) → Inactivo.
-- Cambia 25 fichas (solo cargo, linea y/o estado; nada más):
--   PET cargo (10) · Ovalles Inactivo (1) · 7L cargo + B7L (11) · Hielo cargo (3).
--   Sin cambio (ya coinciden): Pacheco, Samame Jeferson, Rodriguez Alemnis, Velasquez Rolando.
--   Nombre parecido, no idéntico (confirmado por la lista): «Yeni Lopez» = JENNY LOPEZ, «Santiago» = PUMAYLLE PARIAPAZA SANTIAGO.
--   No existe en Trabajadores: «JORGUE LUIS SAVEDRA» (PET) → crearlo en Gestionar trabajadores con su DNI.
--   No están en ninguna lista y NO se tocan: REQUENA EQUIZABAL FREDDY (Maquinista Envasador JR), OVALLES MEDINA ALKIN (Maquinista de productora de hielo).
-- Los tareos ya guardados conservan el cargo con el que se registraron (historial); el cambio vale desde ahora.
-- RESPALDO: copia completa de la lista de trabajadores (134) en glacial_fs.respaldo_docs antes del cambio.
-- Seguridad: cada ficha debe tener todavía el cargo/estado de la revisión; si alguna cambió, no se hace nada.
-- Modo ensayo: con ensayo = true termina con un error que lleva el resumen y no queda nada guardado.
-- Estado: ENSAYO OK y APLICADO en PRODUCCIÓN el 09/12/2026 con OK del dueño (sync/workers versión 55 → 56; 25 fichas; respaldo en
--   glacial_fs.respaldo_docs). Resultado: 30 maquinistas activos (antes 14), 14 con línea (los 11 de 7L en B7L). No volver a ejecutar.

do $maq$
declare
  ensayo constant boolean := true;
  -- id | cargo esperado hoy | cargo nuevo | línea nueva ('=' no cambia) | estado nuevo ('=' no cambia)
  cambios constant text[][] := array[
    ['w_1789350802560_3qzl3e','OPERARIO DE PRODUCCION','MAQUINISTA ENVASADOR','=','='],
    ['w_1789350802560_5mey3x','MAQUINISTA ENVASADOR SR','MAQUINISTA ENVASADOR','=','='],
    ['w_1789350802560_qrqvrt','MAQUINISTA SOPLADOR T1','MAQUINISTA ETIQUETADOR','=','='],
    ['w_1789350802559_5lidrb','MAQUINISTA ETIQUETADOR SENIOR','MAQUINISTA ETIQUETADOR','=','='],
    ['w_1789350802559_booja7','MAQUINISTA SOPLADOR T2','MAQUINISTA ETIQUETADOR','=','='],
    ['w_1789350802559_d73rxx','OPERARIO DE PRODUCCION','MAQUINISTA EMPAQUETADOR','=','='],
    ['w_1795842449563_lpof6o','Operario','MAQUINISTA EMPAQUETADOR','=','='],
    ['w_1789350802560_c6t8mx','MAQUINISTA EMPAQUETADOR JR','MAQUINISTA EMPAQUETADOR','=','='],
    ['w_1789350802560_r07ba5','OPERARIO DE PRODUCCION','MAQUINISTA','=','='],
    ['w_1796087152493_zdwvu0','Operario de Producción','MAQUINISTA','=','='],
    ['w_1789350802560_wrx3ev','MAQUINISTA SOPLADOR T3','MAQUINISTA SOPLADOR T3','=','Inactivo'],
    ['w_1789350802559_xrcra5','MAQUINISTA SOPLADOR T2','MAQUINISTA SOPLADOR DE 7L','B7L','='],
    ['w_1789350802559_hm0re3','OPERARIO DE PRODUCCION','MAQUINISTA SOPLADOR DE 7L','B7L','='],
    ['w_1789350802559_wi6930','MAQUINISTA SOPLADOR T1','MAQUINISTA SOPLADOR DE 7L','B7L','='],
    ['w_1796451485731_6bec6c','Operario de Producción','MAQUINISTA SOPLADOR DE 7L','B7L','='],
    ['w_1796451394211_7gq5ak','Operario de Producción','MAQUINISTA SOPLADOR DE 7L','B7L','='],
    ['w_1789350802559_7crutt','OPERARIO DE PRODUCCION','MAQUINISTA SOPLADOR DE 7L','B7L','='],
    ['w_1795842483259_fw8uog','Operario','MAQUINISTA SOPLADOR DE 7L','B7L','='],
    ['w_1795839454882_5cw5tr','Operario','MAQUINISTA SOPLADOR DE 7L','B7L','='],
    ['w_1795839007598_brgf1z','Operario','MAQUINISTA SOPLADOR DE 7L','B7L','='],
    ['w_1795838848410_5w0z0t','Operario','MAQUINISTA SOPLADOR DE 7L','B7L','='],
    ['w_1789350802560_zeiah0','OPERARIO DE PRODUCCION','MAQUINISTA ENVASADOR 7L','B7L','='],
    ['w_1789350802560_q9tzsg','OPERARIO DE PRODUCCION','ENV DE HIELO','=','='],
    ['w_1789350802559_u1155m','LIDER DE PRODUCCION','ENV DE HIELO Y MAQUINA','=','='],
    ['w_1789350802559_60jp87','LIDER DE PRODUCCION','ENV DE HIELO Y MAQUINA','=','=']];
  i integer; v_prox bigint; v_n integer; v_ok integer := 0; resumen text := ''; d jsonb; rdoc record;
begin
  select * into rdoc from public.fs_docs where coleccion = 'sync' and id = 'workers' for update;
  v_prox := rdoc.version + 1;

  for i in 1 .. array_length(cambios, 1) loop
    select datos into d from public.fs_items
     where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null and id = cambios[i][1];
    if d is null then raise exception 'no existe el trabajador %; no se hace nada', cambios[i][1]; end if;
    if d->>'cargo' is distinct from cambios[i][2] or d->>'estado' is distinct from 'Activo' then
      raise exception '% (%) cambió desde la revisión: cargo «%», estado «%»; no se hace nada', d->>'nombre', cambios[i][1], d->>'cargo', d->>'estado';
    end if;
  end loop;

  insert into glacial_fs.respaldo_docs (coleccion, doc, version, datos, conteos, partes)
  values ('sync', 'workers', rdoc.version, rdoc.datos, rdoc.conteos,
          coalesce((select jsonb_object_agg(x.campo, x.items) from (
            select it.campo, jsonb_agg(jsonb_build_object('id', it.id, 'pos', it.pos, 'datos', it.datos) order by it.pos, it.id) items
              from public.fs_items it where it.coleccion = 'sync' and it.doc = 'workers' and it.eliminado_en is null group by it.campo) x), '{}'::jsonb));

  for i in 1 .. array_length(cambios, 1) loop
    update public.fs_items set
      datos = datos || jsonb_build_object('cargo', cambios[i][3])
                    || case when cambios[i][4] = '=' then '{}'::jsonb else jsonb_build_object('linea', cambios[i][4]) end
                    || case when cambios[i][5] = '=' then '{}'::jsonb else jsonb_build_object('estado', cambios[i][5]) end,
      actualizado_en = now(), v = v_prox
     where coleccion = 'sync' and doc = 'workers' and campo = 'items' and eliminado_en is null and id = cambios[i][1];
    get diagnostics v_n = row_count;
    v_ok := v_ok + v_n;
  end loop;
  if v_ok <> 25 then raise exception 'se cambiaron % fichas en vez de 25; no se guarda nada', v_ok; end if;

  update public.fs_docs set version = v_prox, tocados = v_ok, actualizado_en = now(), actualizado_por = null,
         datos = datos || jsonb_build_object('updatedAt', floor(extract(epoch from clock_timestamp()) * 1000))
   where coleccion = 'sync' and id = 'workers';

  select string_agg(x.c || ' ×' || x.n, ' · ') into resumen from (
    select it.datos->>'cargo' c, count(*) n from public.fs_items it
     where it.coleccion = 'sync' and it.doc = 'workers' and it.campo = 'items' and it.eliminado_en is null and it.v = v_prox
     group by 1 order by 1) x;

  if ensayo then raise exception 'ENSAYO OK (nada guardado) · versión % → % · 25 fichas · %', rdoc.version, v_prox, resumen; end if;
  raise notice 'APLICADO · versión % → % · 25 fichas · %', rdoc.version, v_prox, resumen;
end $maq$;
