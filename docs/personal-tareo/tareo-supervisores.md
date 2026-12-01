# Supervisores en el Tareo de Producción (01/12/2026)

**Problema:** los supervisores no aparecían en el Tareo. El Tareo de Producción se llena con la convocatoria semanal (49c) o con la rotación del Excel, y los supervisores no están en ninguna de las dos: no pertenecen a un equipo.

**Arreglo** (`js/personal/49f-tareo-supervisores.js`): el Tareo suma a los supervisores según la **Rotación de supervisores publicada** de ese día.
- **DÍA** o **INTERMEDIO** entran al Tareo de Día (con horario «Intermedio»); **NOCHE** entra al Tareo de Noche.
- Si ese día tiene descanso, vacaciones, licencia u «otro», no entra. Los reemplazos de la rotación se respetan.
- Cada supervisor (usuario) se une con su ficha de trabajador por nombre: todas las palabras del nombre del usuario deben estar en la ficha. Si hay varias, se toma la de cargo supervisor. Sin ficha única no se agrega y queda un aviso en la consola.
- Aparecen arriba, con línea «Supervisión» y su hora de ingreso y salida de la rotación. Las tardanzas se calculan con su hora.
- El Tareo ya creado (por ejemplo, el de hoy) los suma al abrirlo, porque se sincroniza con la rotación. Lo ya marcado no se pierde.
- Sin rotación de supervisores publicada para la semana, no se agrega a nadie.
- Solo cambia la página: no hay nada que aplicar en la base de datos.

**Pruebas:** `tests/tareo-supervisores.test.js` (lógica) y `tests/tareo-supervisores.e2e.js` (navegador, 1300 y 390 px).
