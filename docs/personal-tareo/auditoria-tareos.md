# Auditoría de tareos: solo el Administrador

**Desde:** 09/12/2026

**Pedido del dueño:** «la auditoría en RRHH … no lo pueden ver ellos, solo el admin».

## Qué cambió

| Dónde | Antes | Ahora |
|---|---|---|
| Inicio RRHH › Accesos rápidos › «Auditoría» | RRHH y Administrador | Solo el Administrador |
| Pestaña «Auditoría» del Tareo | Quien tenía `moduloRRHH` | Solo el Administrador |
| Pantalla `renderAuditoriaTareos()` y la lectura en vivo de `auditoriaTareos` | Quien tenía `moduloRRHH` | Solo el Administrador. Llamarla desde la consola tampoco la abre. |
| Servidor (`glacial_fs.puede_leer`) | Cualquier cuenta con sesión (`aut and not mant`) | Solo la marca `admin` (rol Administrador), con `supabase/migraciones/glacial_79_auditoria_tareos_solo_admin.sql` |

## Lo que no cambia

- Todos siguen registrando sus eventos en `auditoriaTareos` (`40-tareo-auditoria.js`, solo crear).
- El Panel de Administración › Auditoría consolidada la sigue leyendo; ya era solo del Administrador.

## Código y pruebas

- Función: `tareoAuditoriaPuedeVer()` en `js/personal/20-tareo-control.js`.
- Prueba: `tests/auditoria-solo-admin.e2e.js`.

## Estado de glacial_79

- **PRUEBAS:** aplicada el 09/12/2026. Se comprobó que el Administrador lee, RRHH y los demás no, e `incidenciasNoProduccion` sigue igual.
- **PRODUCCIÓN:** pendiente, a la espera del OK del dueño.
