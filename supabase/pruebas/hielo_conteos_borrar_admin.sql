-- Prueba de glacial_81 (PRUEBAS): quién puede borrar un conteo de máquinas de Hielo y crear su copia en hieloConteosEliminados.
-- Solo llama a glacial_fs.autorizar() (función IMMUTABLE): no escribe nada. Cada fila debe salir con ok = true.
with
 adm  as (select '{"aut":true,"admin":true,"hielo":true,"uid":"u-adm"}'::jsonb k),
 sup  as (select '{"aut":true,"admin":false,"hielo":true,"uid":"u-sup"}'::jsonb k),
 adms as (select '{"aut":true,"admin":true,"hielo":true,"solo":true,"uid":"u-adm"}'::jsonb k),
 admm as (select '{"aut":true,"admin":true,"hielo":true,"mant":true,"uid":"u-adm"}'::jsonb k),
 con  as (select '{"id":"2026-12-10_NOCHE","fecha":"2026-12-10","turno":"NOCHE","rev":2,"actualizadoUid":"u-sup"}'::jsonb r),
 ah   as (select '"2026-12-11T10:00:00Z"'::jsonb t),
 copia as (select jsonb_build_object('id','2026-12-10_NOCHE__1796968262842','conteo',(select r from con),'motivo','Conteo de prueba duplicado','eliminadoUid','u-adm','eliminadoEn',(select t from ah)) n)
select caso, resultado = esperado as ok, resultado, esperado from (values
 ('Administrador borra un conteo',                     glacial_fs.autorizar((select k from adm),'delete','hieloConteos','2026-12-10_NOCHE',(select r from con),null,'{}'::jsonb,(select t from ah)), true),
 ('Supervisor de Hielo no borra',                      glacial_fs.autorizar((select k from sup),'delete','hieloConteos','2026-12-10_NOCHE',(select r from con),null,'{}'::jsonb,(select t from ah)), false),
 ('Administrador en modo solo lectura no borra',       glacial_fs.autorizar((select k from adms),'delete','hieloConteos','2026-12-10_NOCHE',(select r from con),null,'{}'::jsonb,(select t from ah)), false),
 ('Cuenta de mantenimiento no borra',                  glacial_fs.autorizar((select k from admm),'delete','hieloConteos','2026-12-10_NOCHE',(select r from con),null,'{}'::jsonb,(select t from ah)), false),
 ('No se borra un conteo que no existe',               glacial_fs.autorizar((select k from adm),'delete','hieloConteos','2026-12-10_NOCHE',null,null,'{}'::jsonb,(select t from ah)), false),
 ('Administrador crea la copia del borrado',           glacial_fs.autorizar((select k from adm),'create','hieloConteosEliminados','2026-12-10_NOCHE__1796968262842',null,(select n from copia),'{}'::jsonb,(select t from ah)), true),
 ('Copia sin motivo: rechazada',                       glacial_fs.autorizar((select k from adm),'create','hieloConteosEliminados','2026-12-10_NOCHE__1796968262842',null,(select n from copia)||'{"motivo":"ok"}','{}'::jsonb,(select t from ah)), false),
 ('Copia con otra hora: rechazada',                    glacial_fs.autorizar((select k from adm),'create','hieloConteosEliminados','2026-12-10_NOCHE__1796968262842',null,(select n from copia)||'{"eliminadoEn":"2020-01-01"}','{}'::jsonb,(select t from ah)), false),
 ('Copia con un id que no es del conteo: rechazada',   glacial_fs.autorizar((select k from adm),'create','hieloConteosEliminados','OTRO__1',null,(select n from copia)||'{"id":"OTRO__1"}','{}'::jsonb,(select t from ah)), false),
 ('Supervisor no crea copias',                         glacial_fs.autorizar((select k from sup),'create','hieloConteosEliminados','2026-12-10_NOCHE__1796968262842',null,(select n from copia)||'{"eliminadoUid":"u-sup"}','{}'::jsonb,(select t from ah)), false),
 ('La copia no se cambia',                             glacial_fs.autorizar((select k from adm),'update','hieloConteosEliminados','2026-12-10_NOCHE__1796968262842',(select n from copia),(select n from copia),'{}'::jsonb,(select t from ah)), false),
 ('La copia no se borra',                              glacial_fs.autorizar((select k from adm),'delete','hieloConteosEliminados','2026-12-10_NOCHE__1796968262842',(select n from copia),null,'{}'::jsonb,(select t from ah)), false),
 ('Reportes de Hielo: el Administrador sigue borrando', glacial_fs.autorizar((select k from adm),'delete','hieloReportes','r1','{"id":"r1"}'::jsonb,null,'{}'::jsonb,(select t from ah)), true),
 ('Programación de Hielo: nadie la borra',             glacial_fs.autorizar((select k from adm),'delete','hieloProgramacion','x','{"id":"x"}'::jsonb,null,'{}'::jsonb,(select t from ah)), false),
 ('Otras colecciones siguen sin poder borrarse',       glacial_fs.autorizar((select k from adm),'delete','auditoriaRegistros','x','{"id":"x"}'::jsonb,null,'{}'::jsonb,(select t from ah)), false),
 ('Supervisor sigue guardando conteos',                glacial_fs.autorizar((select k from sup),'update','hieloConteos','2026-12-10_NOCHE',(select r from con),(select r from con)||'{"rev":3,"actualizadoUid":"u-sup"}','{}'::jsonb,(select t from ah)), true)
) x(caso,resultado,esperado);
