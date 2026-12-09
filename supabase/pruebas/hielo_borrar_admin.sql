-- Prueba de glacial_77 (PRUEBAS): quién puede borrar un reporte de Hielo y crear su copia en hieloEliminados.
-- Solo llama a glacial_fs.autorizar() (función IMMUTABLE): no escribe nada. Cada fila debe salir con ok = true.
with
 adm  as (select '{"aut":true,"admin":true,"hielo":true,"uid":"u-adm"}'::jsonb k),
 sup  as (select '{"aut":true,"admin":false,"hielo":true,"hielo_cerrar":true,"hielo_reabrir":true,"uid":"u-sup"}'::jsonb k),
 adms as (select '{"aut":true,"admin":true,"hielo":true,"solo":true,"uid":"u-adm"}'::jsonb k),
 rep  as (select '{"id":"2026-12-08_INTERMEDIO","fecha":"2026-12-08","turno":"INTERMEDIO","estado":"EN_REGISTRO","rev":1,"actualizadoUid":"u-sup"}'::jsonb r),
 ah   as (select '"2026-12-09T10:00:00Z"'::jsonb t),
 copia as (select jsonb_build_object('id','2026-12-08_INTERMEDIO__1765274400000','reporte',(select r from rep),'motivo','Reporte vacío abierto por error','eliminadoUid','u-adm','eliminadoEn',(select t from ah)) n)
select caso, resultado = esperado as ok, resultado, esperado from (values
 ('Administrador borra un reporte',                          glacial_fs.autorizar((select k from adm),'delete','hieloReportes','2026-12-08_INTERMEDIO',(select r from rep),null,'{}'::jsonb,(select t from ah)), true),
 ('Supervisor de Hielo (aunque pueda reabrir) no borra',     glacial_fs.autorizar((select k from sup),'delete','hieloReportes','2026-12-08_INTERMEDIO',(select r from rep),null,'{}'::jsonb,(select t from ah)), false),
 ('Administrador en modo solo lectura no borra',             glacial_fs.autorizar((select k from adms),'delete','hieloReportes','2026-12-08_INTERMEDIO',(select r from rep),null,'{}'::jsonb,(select t from ah)), false),
 ('No se borra un documento que no existe',                  glacial_fs.autorizar((select k from adm),'delete','hieloReportes','2026-12-08_INTERMEDIO',null,null,'{}'::jsonb,(select t from ah)), false),
 ('Nadie borra la programación de Hielo',                    glacial_fs.autorizar((select k from adm),'delete','hieloProgramacion','2026-12-08_DÍA','{"id":"2026-12-08_DÍA"}'::jsonb,null,'{}'::jsonb,(select t from ah)), false),
 ('Administrador crea la copia del borrado',                 glacial_fs.autorizar((select k from adm),'create','hieloEliminados','2026-12-08_INTERMEDIO__1765274400000',null,(select n from copia),'{}'::jsonb,(select t from ah)), true),
 ('Copia sin motivo: rechazada',                             glacial_fs.autorizar((select k from adm),'create','hieloEliminados','2026-12-08_INTERMEDIO__1765274400000',null,(select n from copia)||'{"motivo":"ok"}','{}'::jsonb,(select t from ah)), false),
 ('Copia con otra hora (no la del servidor): rechazada',     glacial_fs.autorizar((select k from adm),'create','hieloEliminados','2026-12-08_INTERMEDIO__1765274400000',null,(select n from copia)||'{"eliminadoEn":"2020-01-01"}','{}'::jsonb,(select t from ah)), false),
 ('Copia con un id que no es del reporte: rechazada',          glacial_fs.autorizar((select k from adm),'create','hieloEliminados','OTRO__1',null,(select n from copia)||'{"id":"OTRO__1"}','{}'::jsonb,(select t from ah)), false),
 ('Supervisor no crea copias',                               glacial_fs.autorizar((select k from sup),'create','hieloEliminados','2026-12-08_INTERMEDIO__1765274400000',null,(select n from copia)||'{"eliminadoUid":"u-sup"}','{}'::jsonb,(select t from ah)), false),
 ('La copia no se cambia',                                   glacial_fs.autorizar((select k from adm),'update','hieloEliminados','2026-12-08_INTERMEDIO__1765274400000',(select n from copia),(select n from copia),'{}'::jsonb,(select t from ah)), false),
 ('La copia no se borra',                                    glacial_fs.autorizar((select k from adm),'delete','hieloEliminados','2026-12-08_INTERMEDIO__1765274400000',(select n from copia),null,'{}'::jsonb,(select t from ah)), false),
 ('Otras colecciones siguen sin poder borrarse',             glacial_fs.autorizar((select k from adm),'delete','auditoriaRegistros','x','{"id":"x"}'::jsonb,null,'{}'::jsonb,(select t from ah)), false),
 ('Colección desconocida: no se borra',                       glacial_fs.autorizar((select k from adm),'delete','cualquiera','x','{"id":"x"}'::jsonb,null,'{}'::jsonb,(select t from ah)), false),
 ('Supervisor sigue registrando como antes',                 glacial_fs.autorizar((select k from sup),'update','hieloReportes','2026-12-08_INTERMEDIO',(select r from rep),(select r from rep)||'{"rev":2}','{}'::jsonb,(select t from ah)), true)
) x(caso,resultado,esperado);
