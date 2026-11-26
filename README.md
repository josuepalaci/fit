# Rutina en casa

App web de ejercicio personal: un plan semanal por niveles, tus propias listas y una biblioteca de ejercicios para casa y gimnasio. Se instala en el teléfono como una app y **funciona sin internet**. No necesita cuentas, servidor propio ni compilación: es HTML, CSS y JavaScript puro, sin dependencias.

**En línea:** https://josuepalaci.github.io/fit/

## Qué hace

La app tiene cuatro secciones en el menú inferior y una de ajustes (el engrane).

- **Hoy:** eliges nivel y dónde estás (casa o gimnasio). Arriba, la rutina del plan semanal que toca; debajo, el ejercicio libre, con tus listas por categoría y la que llevas más tiempo sin hacer como recomendada. La sesión guiada permite marcar ejercicios, usar el cronómetro y retomarla si cierras la app. Solo hay una sesión a la vez.
- **Listas:** dos grupos. *Plan semanal* (las listas que usa el plan) y *Mis listas*, por categoría, con orden automático (movilidad, compuestos, aislamiento, core, cardio) o el que tú pongas. La app trae algunas ya armadas, que puedes editar o borrar (no vuelven a aparecer). En cualquier lista puedes fijar un ejercicio o cambiar su dosis.
- **Biblioteca:** más de 140 ejercicios en español con búsqueda y filtros por músculo, lugar y equipo. Puedes crear, editar, duplicar y borrar ejercicios propios.
- **Plan:** seguimiento de solo lectura: racha, avance del plan y calendario. Al tocar un día se ve qué se hizo. En la última semana, o al terminar, Hoy y Plan ofrecen **Seguir 4 semanas más**.
- **Ajustes:** nivel, fecha de inicio del plan, exportar e importar un respaldo y borrar datos.

También: cronómetro con sonido y vibración opcionales (se activan o desactivan en el propio cronómetro), modo claro y oscuro automático y botón para actualizar la app.

## Plan semanal

| Día | Rutina |
| --- | --- |
| Lunes | Fuerza A |
| Martes y viernes | Caminata |
| Miércoles | Movilidad |
| Jueves | Fuerza B |
| Sábado (opcional) | Movilidad las semanas 1 y 2; Caminata desde la 3 |
| Domingo | Descanso, repaso y notas de la semana |

- Sus listas son Fuerza A, Fuerza B, Caminata, Movilidad, Calentamiento y Versión mínima. Se pueden editar (agregar, quitar, reordenar, fijar un ejercicio, cambiar su dosis) y volver con **Restaurar original**; no se pueden borrar.
- Las dosis se expresan en series × repeticiones o series × tiempo; la caminata y otros ejercicios continuos usan solo un tiempo, sin series. La versión mínima combina 1 min de marcha con 1×5 de sentadilla en silla y 1×5 de flexiones contra la pared. En Fuerza A y B las series las marcan la semana y el nivel; la semana y el nivel marcan también los minutos de caminata. Una dosis que hayas cambiado se respeta, salvo que el ejercicio se sustituya por otro.
- Dura 4 semanas y se puede seguir de 4 en 4 hasta 52. La fecha de inicio (siempre un lunes) se cambia en Ajustes; cambiarla no mueve lo ya hecho.
- Las sesiones de fuerza incluyen un calentamiento de 3–4 min: una serie o un tiempo corto de cada ejercicio (marcha 1–2 min, círculos 30 s, sentadilla 1×6–8). La **versión mínima** de 5 minutos es la alternativa para días con poca energía. Calentamiento y versión mínima son iguales en casa y en el gimnasio (sin máquinas ni cinta); el calentamiento se adapta al nivel solo hasta intermedio, así que nunca lleva carga.

### Recuperar una rutina

Solo cuenta lo que se hace en el día: no se marcan días pasados. Si la rutina de ayer o de anteayer (de la misma semana) quedó sin hacer, Hoy la ofrece, la más antigua primero. Si la recuperas de lunes a sábado, las siguientes de esa semana se corren: el sábado opcional absorbe el desplazamiento y lo que no quepa antes del domingo queda sin hacer. El domingo es descanso, pero todavía se puede recuperar ahí la rutina del viernes. Nada pasa a la semana siguiente. La sesión se registra en la fecha en que se hizo.

### Al terminar y repetir

Al terminar se puede **repetir** la sesión, **probar el nivel siguiente** (solo para esa repetición) o dar el día por listo.

## Niveles y familias

El nivel (Principiante, Intermedio o Experto) es el mismo para toda la app y se cambia en Hoy o en Ajustes. Con al menos cuatro sesiones con esfuerzo registrado, Hoy puede sugerir subir o bajar.

- **Familias de progresión:** ejercicios del mismo músculo principal, patrón y lugar, ordenados por nivel (`familia` y `nivel` 1, 2 o 3). Al ver o entrenar una lista en Hoy (en Listas se muestra tal como la guardaste), primero se adapta al lugar (equivalentes; salvo el calentamiento y la versión mínima) y después se toma el miembro de la familia con tu nivel o el más cercano (en empate, el más fácil). Sin familia, no cambia.
- La lista guarda lo que elegiste: la adaptación nunca la modifica. Un ejercicio **fijado** no cambia por nivel (sí por lugar).
- **Dosis:** la del catálogo es la de intermedio; en tus listas, principiante hace una serie menos (mínimo 1) y experto una más. Los tiempos sin series (caminata, cardio) no cambian así.

## Racha y seguimiento

- Un día queda **parcial** (algunos ejercicios), **completo** (todos los de al menos una sesión; la versión mínima cuenta) o **extra** (completo y además otra sesión). El calentamiento no cuenta.
- La racha son días seguidos con actividad, incluidas las sesiones libres. Un sábado o domingo sin actividad no la rompe, y el día de hoy todavía no.
- El avance del plan cuenta las rutinas de lunes a viernes hechas dentro de su semana.
- El avance guardado por la versión anterior (días marcados y notas) se conserva y aparece en el seguimiento.

## Instalarla en el teléfono

1. Abre https://josuepalaci.github.io/fit/ **con internet, una sola vez**, y espera a que cargue.
2. **iPhone (Safari):** Compartir › Añadir a pantalla de inicio.
   **Android (Chrome):** menú ⋮ › Instalar app.
3. Ábrela desde el icono. Desde ahí funciona sin conexión.

## Tus datos

Todo se guarda en el `localStorage` del navegador (clave `rutina4sem.v1`), solo en ese dispositivo. No se envía a ningún lado. Borrar los datos del sitio en el navegador también los borra.

- **Respaldo (versión 2):** Ajustes › Exportar respaldo descarga `rutina-respaldo-AAAA-MM-DD.json` con tus listas (también las del plan), ejercicios propios, historial, avance y notas del plan, fecha de inicio, semanas y nivel. No incluye el lugar elegido, el ajuste de sonido ni la sesión a medias.
- **Importar:** muestra un resumen del archivo y permite elegir. Un archivo inválido no cambia nada.
  - *Combinar:* une listas, ejercicios e historial sin duplicar y completa días y notas que falten. Tus listas del plan, inicio, semanas y nivel se quedan como están.
  - *Reemplazar:* con un archivo versión 2, todo pasa a ser lo del archivo y se descarta la sesión del plan a medias. Con uno antiguo (versión 1) solo se reemplazan tus listas, ejercicios propios y sesiones libres; el plan no cambia y se conservan los ejercicios propios que usan sus listas.
- **Borrar avance del plan** (Ajustes): quita las sesiones y los días del plan, las notas y las semanas extra. Las sesiones libres y las listas se conservan.
- **Borrar listas y ejercicios propios:** quita tus listas, ejercicios propios y sesiones libres, descarta la sesión en curso (también si es del plan) y restaura las listas del plan.
- La vibración funciona en Android; iPhone no permite vibrar desde páginas web.
- El sonido en iPhone no suena si el interruptor lateral está en silencio.

## Estructura

```
index.html              Estructura y estilos; carga js/app.js
js/app.js               Arranque, rutas, catálogo y botón de actualizar
js/vistas/              Pantallas: hoy (y hoy/), listas, biblioteca, seguimiento (Plan), ajustes y piezas comunes (ui.js)
js/estado.js            Lectura y guardado de los datos
js/semilla.js           Listas del plan, listas incluidas y conversión del avance antiguo
js/agenda.js            Rutina de cada día y recuperación
js/planContenido.js     Textos, series y minutos por semana y nivel
js/niveles.js           Familias de progresión y adaptación por nivel
js/dosis.js             Dosis en series
js/adaptar.js           Equivalentes entre casa y gimnasio
js/seguimiento.js       Estado de cada día, racha y sugerencia de nivel
js/catalogo.js          Vocabularios y validación de ejercicios
js/ordenador.js         Orden de los ejercicios de una lista
js/recomendar.js        Qué lista libre toca
js/importar.js          Exportar, validar e importar respaldos
js/temporizador.js      Cronómetro
js/arte.js, fechas.js, rutas.js   Ilustraciones, fechas y rutas
data/ejercicios.json    Catálogo base de ejercicios
sw.js                   Service worker: guarda los archivos para uso sin internet
manifest.webmanifest    Datos de instalación (nombre, iconos, colores)
fonts/, icons/          Fuentes locales e iconos
scripts/                check-archivos.mjs: revisa que no falte ningún archivo sin conexión
tests/                  Pruebas (Node, sin dependencias)
docs/                   Diseño y planes
```

## Desarrollo

Sirve la carpeta con cualquier servidor estático. **No funciona abriendo `index.html` directamente** (`file://`): los módulos de JavaScript, el catálogo y el service worker necesitan `http`.

```bash
python3 -m http.server 8000
```

Luego abre http://localhost:8000. El service worker sirve la copia guardada: mientras desarrollas, usa una ventana privada, desactívalo en las herramientas del navegador o pulsa el botón de actualizar.

Pruebas (Node 20 o más reciente, sin instalar nada):

```bash
npm test
node scripts/check-archivos.mjs
```

## Cómo agregar ejercicios al catálogo

Añade un objeto a `ejercicios` en `data/ejercicios.json`:

```json
{"id": "sentadilla-sumo-mochila", "nombre": "Sentadilla sumo con mochila", "musculos": {"principal": "gluteo", "secundarios": ["cuadriceps"]}, "tipo": "compuesto", "lugar": "casa", "equipo": ["mochila"], "patron": "sentadilla", "equivalentes": ["sentadilla-goblet"], "medida": "reps", "dosis": "3×12", "instrucciones": "Texto corto de cómo hacerlo."}
```

Reglas (las comprueba `npm test`):

- `id`: minúsculas, números y guiones; único, sin el prefijo `u-` (es de los ejercicios propios). No cambies un id ya publicado: las listas guardadas lo usan.
- `musculos`, `tipo`, `lugar`, `medida` y `patron`: solo valores de las listas de `js/catalogo.js`.
- `equivalentes`: obligatorio si `lugar` es `casa` o `gimnasio`. Deben existir, ser del otro lugar (o `ambos`) y tener el mismo `patron`.
- `dosis`: no vacía. Con `medida: "tiempo"` debe llevar `s` o `min` (por ejemplo `3×30 s`) para poder cronometrarla.
- `equipo`: lista vacía si no necesita nada. Para `casa` solo se permite `silla`, `toalla`, `mochila`, `colchoneta`, `botellas`, `bolsas con peso`, `escalón`, `mesa`, `banda elástica` y `mancuernas`; para `ambos`, solo `silla`, `toalla` y `colchoneta`. Esas listas están en `tests/catalogo-real.test.js`.
- `arte` (opcional): una clave existente de `js/arte.js`; sin ella se muestra un icono genérico.

### Familias y niveles

Para que un ejercicio cambie con el nivel, añade los dos campos:

```json
"familia": "sentadilla", "nivel": 3
```

- Van siempre juntos. `nivel`: 1 principiante, 2 intermedio, 3 experto.
- Todos los miembros de una familia comparten músculo principal, `patron` y `lugar` (para el otro lugar, usa otra familia y enlaza con `equivalentes`).
- Cada familia tiene al menos dos miembros. No hace falta cubrir los tres niveles: se usa el más cercano.
- Las pruebas fijan los miembros de las familias del plan (`tests/catalogo-real.test.js`).
- Los ejercicios propios pueden unirse a una familia compatible desde su formulario en Biblioteca.

Las pruebas también exigen un mínimo de ejercicios por lugar y por músculo. Después de editar el catálogo, sube `VERSION` en `sw.js`.

## Publicar cambios

1. Haz los cambios y **sube el número de `VERSION` en `sw.js`** (por ejemplo `rutina-v8` a `rutina-v9`). Sin esto, los teléfonos que ya instalaron la app seguirán viendo la versión guardada.
2. Si agregaste un archivo en `js/` o `data/`, súmalo a `FILES` en `sw.js` y a `APP_FILES` en `js/app.js`.
3. Comprueba que todo pasa:

   ```bash
   npm test
   node scripts/check-archivos.mjs
   ```

4. Haz commit y push a `main`:

   ```bash
   git add -A
   git commit -m "Descripción del cambio"
   git push origin main
   ```

5. GitHub Pages publica solo (Settings › Pages › Deploy from a branch › `main` › `/ (root)`).
6. En el teléfono, abre la app con internet; se actualiza sola, o usa el botón de actualizar.

## Aviso

Esta app es una guía general de ejercicio y no sustituye la opinión de un profesional de la salud. Detén el ejercicio si aparece dolor u opresión en el pecho, falta de aire intensa, mareo importante, palpitaciones con malestar o dolor agudo, y busca atención médica si los síntomas son intensos o no ceden.
