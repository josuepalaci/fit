# Plan semanal como listas, nivel global y seguimiento · Diseño

Fecha: 2026-11-25 · Estado: pendiente de aprobación · Rama: `feat/biblioteca-listas` (antes del merge)
Continúa `2026-11-25-biblioteca-y-listas-design.md`; donde se contradigan, manda este documento.

## Intención

El plan de 4 semanas y las listas son hoy dos mundos separados. El usuario quiere uno solo: el plan es un grupo de listas editables, "Hoy" deja elegir entre el plan del día o ejercicio libre, el nivel es global y cambia los ejercicios, y la pantalla Plan sirve para ver el avance y la racha. Repetir o entrenar de más debe estar permitido y reconocerse.

## Decisiones del usuario

1. El plan semanal es un **grupo de listas dentro de Listas**, con ejercicios definidos que se pueden modificar. Fuera del grupo van las listas personalizadas, con algunas incluidas por defecto.
2. **Hoy** muestra "Plan semanal" y, debajo, "Ejercicio libre". Plan semanal carga los ejercicios que tocan según el día. Libre muestra las listas por categoría y el usuario elige.
3. **Nivel global** que cambia cantidad **y ejercicios** en todas las listas, mediante **familias de progresión** (enfoque 1).
4. **Plan** queda como seguimiento: los días se van marcando según se completan ejercicios, como una racha.
5. Al completar una sesión se avisa ("Ya completaste tu sesión; si aún puedes, continúa o sube el nivel"), **siempre se puede repetir**, y el calendario marca que ese día se hizo más ejercicio de lo normal.

6. **Todo en series**: el plan deja de usar "vueltas" y habla en series × repeticiones, como el resto de la app.
7. **Solo cuenta lo que se hace en el día**; no se marcan días pasados. Una rutina no hecha puede recuperarse ("Hacer la rutina de ayer") hasta 2 días después, y el plan se corre; pasado ese plazo queda como no hecha.
8. Al correrse el plan, **el domingo sigue siendo descanso**: el desplazamiento lo absorbe el sábado opcional y el lunes todo vuelve a la normalidad.

## Enfoques considerados (niveles)

1. **Familias de progresión** (elegido): cada ejercicio tiene nivel y familia ordenada. Predecible; exige clasificar la biblioteca.
2. Solo etiqueta de dificultad: menos trabajo, cambios impredecibles.
3. Tres versiones por lista: control total, crear listas cuesta el triple.

## No objetivos

Servidor o sincronización; registro de pesos por serie; editar qué lista toca cada día de la semana; que un entrenador valide la clasificación.

## Anti-objetivos

- Perder avance guardado (`rutina4sem.v1`: días hechos, notas, energía, esfuerzo, fecha de inicio, listas, propios, historial), tanto desde la versión publicada (solo plan) como desde la versión actual de la rama.
- Que la app sobrescriba en silencio lo que el usuario puso en una lista.
- Que empezar a entrenar requiera más toques que hoy.

## Diseño

### Nivel y familias

- Cada ejercicio del catálogo puede tener `familia` (texto) y `nivel` (1 principiante, 2 intermedio, 3 experto). Una familia comparte músculo principal, patrón y lugar.
- Al mostrar o empezar una lista: primero se adapta al lugar (equivalentes), luego al nivel global: se toma el miembro de la familia con ese nivel; si no hay, el más cercano (empate: el más fácil). Sin familia, no cambia.
- La lista guarda lo que el usuario eligió. La adaptación se ve como "Adaptado a tu nivel: sustituye a X", con "Cambiar" en la sesión.
- **Fijar:** cada ejercicio de una lista puede fijarse para que el nivel no lo cambie (sí se adapta al lugar).
- Ejercicios propios: sin familia salvo que el usuario les asigne familia y nivel.
- Cantidad: todo se expresa en series × repeticiones (o series × tiempo). La dosis del catálogo es la de intermedio; en listas libres principiante tiene una serie menos (mínimo 1) y experto una más. En las listas del plan el número de series lo marca la semana y el nivel (ver abajo). Los ejercicios de tiempo continuo (caminata, cardio) no cambian por series. Descansos por nivel como en el plan actual (45–90 s, 30–60 s, 30–45 s).
- El nivel se cambia desde Hoy (y Ajustes). La sugerencia actual según el esfuerzo registrado se conserva y aplica al nivel global.

### Plan semanal (grupo de listas)

- Listas del grupo: **Fuerza A, Fuerza B, Caminata, Movilidad, Calentamiento, Versión mínima**. Editables (agregar, quitar, reordenar, fijar, cambiar dosis); no se pueden borrar; tienen "Restaurar original". Mantienen su orden (no se autoordenan).
- Calendario base: lunes Fuerza A; martes y viernes Caminata; miércoles Movilidad; jueves Fuerza B; sábado opcional (Movilidad las semanas 1–2, Caminata desde la 3); domingo descanso.
- **Recuperar:** si una rutina de ayer o anteayer no se hizo (no cuentan sábado opcional ni domingo), Hoy ofrece hacerla junto a la de hoy, la más antigua primero. Al recuperarla, las rutinas siguientes de esa semana se corren: el sábado opcional absorbe el desplazamiento, lo que no quepa antes del domingo queda como no hecho y nada pasa a la semana siguiente. Pasados 2 días queda como no hecha. La sesión se registra en la fecha real, así que no rellena la racha hacia atrás. Ejemplo: el viernes se hace la Fuerza B del jueves y la Caminata pasa al sábado.
- La progresión semanal pasa a series: donde antes decía "una vuelta", luego "dos" o "tres" (incluida la descarga de experto), ahora indica ese número de series para la semana y el nivel; una dosis editada por el usuario no se cambia. Se conservan el nombre de la semana, minutos de caminata por nivel, meta de hábito, repaso y notas del domingo, "Seguir 4 semanas más" (hasta 52) y las señales para parar.
- Los ejercicios actuales del plan que no existen en la biblioteca se añaden a ella, con sus instrucciones y dibujos, dentro de familias.
- Como hay una sola definición por lista y los niveles salen de las familias, **el contenido exacto por nivel puede diferir un poco del plan actual** (p. ej. Fuerza B de experto).

### Listas

Dos grupos: "Plan semanal" y "Mis listas" (por categoría). En "Mis listas" se incluyen por defecto, una sola vez y editables o borrables (no reaparecen): Pierna en casa, Cuerpo completo en casa, Core 15 min, Pecho y tríceps (gimnasio), Espalda y bíceps (gimnasio), Pierna (gimnasio).

### Hoy

```
Nivel: Intermedio ▾     Estoy en: Casa | Gimnasio
┌ Plan semanal · Semana 2 · Jueves ─────────┐
│ Fuerza B · 4 ejercicios        [Empezar]  │
└───────────────────────────────────────────┘
┌ Ejercicio libre ──────────────────────────┐
│ Pierna · Pecho · Core …  → elige una lista│
│ Recomendada: Pecho (hace 5 días)          │
└───────────────────────────────────────────┘
```
- La recomendación actual se conserva dentro de Ejercicio libre.
- Domingo: se muestra descanso, el repaso semanal y notas; Ejercicio libre sigue disponible.
- La sesión del plan incluye calentamiento (en Fuerza), versión mínima de 5 min como alternativa, energía antes, esfuerzo, cronómetro y notas de la semana. Sábado se marca "opcional".
- Una sola sesión activa a la vez; se puede continuar o descartar (como hoy).

### Al terminar y repetir

- Al pulsar "Terminar" con ≥1 ejercicio: se guarda y aparece "Ya completaste tu sesión de hoy. Si aún tienes energía, puedes continuar o subir la intensidad." Botones: **Repetir**, **Probar nivel siguiente** (oculto en experto), **Listo por hoy**.
- "Probar nivel siguiente" aplica solo a esa repetición; el nivel global no cambia.
- Si ya se hizo la sesión del día, Hoy lo indica y permite "Volver a hacerla".

### Plan (seguimiento)

- Solo lectura (no se marcan días a mano): calendario de semanas, racha actual, mejor racha, total de días y avance del plan. Tocar un día muestra qué se hizo (listas, ejercicios, esfuerzo).
- Estados de un día: sin actividad; **parcial** (algunos ejercicios, incluida la sesión en curso); **completo** (todos los de al menos una sesión); **extra** (completo y además otra sesión), con una marca distinta.
- Racha: días seguidos con actividad. Las sesiones libres cuentan. Sábado y domingo sin actividad no la rompen; hoy sin actividad aún no la rompe.
- Fecha de inicio y "Borrar avance del plan" pasan a Ajustes.

### Datos

- Cada sesión del historial guarda además `total` (ejercicios previstos), nivel usado, energía y esfuerzo; las del plan indican la lista del grupo.
- El avance antiguo (`days`, `notes`) se conserva y se lee en el seguimiento (un día antiguo marcado como hecho cuenta como completo); no se destruye.
- El ajuste "Plan y listas: separados / juntos" desaparece: todo cuenta junto.
- El respaldo pasa a versión 2 (incluye listas del plan, nivel, avance y notas) y sigue aceptando archivos versión 1.

## Reglas tras la revisión (calls de Claude)

- **Dosis editada:** si el usuario cambia la dosis de un ejercicio en una lista, el nivel ya no la modifica. "Fijar" congela el ejercicio, no la dosis. Si el lugar o el nivel sustituyen el ejercicio, el sustituto usa su propia dosis. Los minutos semanales de caminata aplican salvo que se haya editado la dosis.
- **Día completo:** todos los ejercicios de al menos una sesión, sin contar el calentamiento. La versión mínima completa el día (se indica que fue la mínima). Las sesiones libres cuentan para el día y la racha, pero no como la sesión del plan.
- **Seguir 4 semanas más:** se ofrece en Hoy y Plan al llegar a la última semana o pasada su fecha.
- **Fechas:** cada sesión guarda su fecha real. El avance antiguo se convierte una vez a fechas con la fecha de inicio vigente (los datos originales se conservan); cambiar el inicio después no mueve lo ya hecho. Antes del inicio Hoy muestra cuándo comienza.
- **Borrar avance del plan:** borra las sesiones del plan, `days` y notas, y vuelve a 4 semanas. Las sesiones libres y las listas no se tocan. Con confirmación.
- **Importar versión 2:** "Reemplazar" toma del archivo todo lo que trae. "Combinar" une listas e historial sin duplicar (cada sesión tiene un id propio, así dos sesiones del mismo día se conservan), completa notas y días que falten y mantiene nivel, inicio y semanas locales. La versión 1 no toca el plan.
- **Energía y esfuerzo:** opcionales en todas las sesiones. La sugerencia de nivel usa las últimas 6 con esfuerzo (mínimo 4), sin contar versiones mínimas ni repeticiones de "Probar nivel siguiente".

## Restricciones

Las del diseño anterior: estático, sin compilar ni dependencias, español, sin internet, móvil primero con zonas seguras, `impeccable` para las pantallas, `VERSION` de `sw.js` sube al publicar.

## Calls de Claude (a revisar)

Lo no listado en "Decisiones del usuario" es propuesta de Claude; en particular: sustitución solo para la repetición, sesiones libres cuentan en la racha, fin de semana no la rompe, calendario semanal fijo, listas por defecto, reglas de dosis, quitar "separados/juntos", incluir avance en el respaldo.

## Se deja a quien construya

Clasificación de familias y niveles, ids, estructura de módulos, diseño visual y redacción de los ejercicios nuevos.
