-- GLACIAL · glacial_82b · Índice por «fecha» que SÍ usa fs_consulta      *** PRODUCCIÓN: aplicado 29/12/2026 con OK del dueño (ensayo antes: 2,466 ms → 7 ms; después: 1.2 ms) ***
--
-- Por qué (29/12/2026): de 11:20 a 12:37 la base cortó decenas de consultas a los 8 s (statement_timeout de «authenticated») y los
--   guardados de Hielo no entraban. La app filtra por fecha en 29 consultas, y fs_consulta (glacial_82) arma el filtro como
--   glacial_fs.val(datos #> '{fecha}'::text[]); el índice que había (fs_docs_fecha_idx) es sobre datos->>'fecha' y no sirve para esa
--   expresión, así que cada consulta por fecha recorría TODA la colección (avancesTurnoItems: 1,297 documentos, 13 MB de JSON, 2.5 s
--   para devolver 51). Con varios equipos abiertos a la vez la base se saturaba.
-- Qué hace: un índice con la misma expresión que genera fs_consulta (igual que fs_docs_fecha_tareo_idx para fechaTareo).
-- No toca datos. Se puede ejecutar más de una vez. CONCURRENTLY: no bloquea los guardados mientras se crea (va fuera de una transacción).

create index concurrently if not exists fs_docs_fecha_val_idx
  on public.fs_docs (coleccion, glacial_fs.val(datos #> '{fecha}'::text[]))
  where eliminado_en is null;

analyze public.fs_docs;
