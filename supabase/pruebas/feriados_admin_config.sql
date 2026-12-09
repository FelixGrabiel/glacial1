-- Prueba de glacial_78 (no escribe nada: solo llama a la función de validación). Esperado: ok = true en todas las filas.
with c as (select '{"id":"feriados","uid":"u1","version":1,"motivo":"Día no laborable decretado","dias":[{"fecha":"2026-12-24","nombre":"No laborable","tipo":"no laborable"}],"quitados":[]}'::jsonb n)
select caso, r = esperado ok from (values
 ('feriados: primera versión válida', glacial_fs.adm_config_valida((select n from c),'feriados','u1',null), true),
 ('feriados: versión que no sigue', glacial_fs.adm_config_valida((select n from c),'feriados','u1','{"version":3}'), false),
 ('feriados: motivo corto', glacial_fs.adm_config_valida((select n from c)||'{"motivo":"corto"}','feriados','u1',null), false),
 ('feriados: otro uid', glacial_fs.adm_config_valida((select n from c),'feriados','u2',null), false),
 ('feriados: dias no es lista', glacial_fs.adm_config_valida((select n from c)||'{"dias":"x"}','feriados','u1',null), false),
 ('feriados: sin quitados', glacial_fs.adm_config_valida((select n from c)-'quitados','feriados','u1',null), false),
 ('anuncio sigue igual (sin dias)', glacial_fs.adm_config_valida('{"id":"anuncio","uid":"u1","version":1,"motivo":"Anuncio de prueba"}','anuncio','u1',null), true),
 ('id desconocido sigue rechazado', glacial_fs.adm_config_valida('{"id":"otro","uid":"u1","version":1,"motivo":"Anuncio de prueba"}','otro','u1',null), false)
) x(caso, r, esperado);
