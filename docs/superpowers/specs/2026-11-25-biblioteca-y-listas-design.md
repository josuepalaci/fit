# Biblioteca de ejercicios y listas propias · Diseño

Fecha: 2026-11-25 · Estado: pendiente de aprobación

## Intención y por qué

La app actual (`index.html`, plan fijo de 4 semanas en casa) funciona bien, pero el plan está escrito dentro del código y solo sirve para una rutina. El usuario quiere una herramienta personal y fácil de usar donde tenga **una pila de ejercicios (casa y gimnasio)**, pueda **armar sus propias listas con categoría**, y la app **recomiende cuál lista toca hoy y ordene los ejercicios dentro de ella**. Inspiración: openGym (biblioteca con filtros, rutinas propias, ejercicios propios, exportar/importar), tomando solo las ideas que caben en una app estática.

## Objetivos

- Biblioteca de ~150 ejercicios en español (casa y gimnasio) con búsqueda y filtros (músculo, lugar, equipo).
- El usuario puede **crear, editar y borrar sus propios ejercicios** (se mezclan con la biblioteca).
- Listas propias: nombre, categoría, lugar (casa/gimnasio/ambos), ejercicios elegidos de la biblioteca.
- Pantalla "Hoy": la app **recomienda una lista** (el usuario puede elegir otra) y **ordena los ejercicios** de la lista elegida.
- **Casa y gimnasio intercambiables:** cada ejercicio tiene equivalentes en el otro lugar. Si hoy estás en casa y eliges una lista de gimnasio (o al revés), la app sustituye cada ejercicio por su equivalente (mismo patrón de movimiento y músculo) para que siempre trabajes todo el cuerpo, vayas donde vayas.
- **Plan 4 semanas y listas, juntos o separados:** un ajuste que decide el usuario. Separados (por defecto): el plan no influye en "Hoy". Juntos: los días hechos del plan cuentan en el historial (Fuerza A/B como "Cuerpo completo"; caminata y movilidad como "Cardio y movilidad").
- Menú inferior responsivo que respeta las zonas seguras de teléfonos y navegadores.
- Sesión guiada de la lista: marcar ejercicios hechos, cronómetro para ejercicios de tiempo (reutilizar el actual), registrar al terminar.
- Exportar/importar un archivo JSON con listas, ejercicios propios e historial (no hay servidor ni sincronización).
- Sigue siendo 100 % estática: GitHub Pages o Vercel, sin cuentas, funciona sin internet.

## No objetivos

- Servidor, cuentas, sincronización entre dispositivos.
- Registro de pesos/series/repeticiones por serie, 1RM, gráficos de progreso (posible fase posterior).
- Imágenes o animaciones de ejercicios (las de openGym tienen licencia restringida y no se pueden usar). Se usan las ilustraciones SVG ya existentes como íconos de apoyo.
- Importar datasets externos (posible fase posterior).
- Reescribir el plan de 4 semanas ni cambiar su comportamiento.

## Anti-objetivos (sería un fracaso aunque “funcione”)

- Que se pierda el avance ya guardado en `localStorage` (clave `rutina4sem.v1`).
- Que se necesite compilar, instalar dependencias o pagar hosting.
- Que sea más complicado de usar que hoy: abrir la app y empezar debe seguir siendo rápido.

## Restricciones

- Estático, sin paso de compilación, sin dependencias (igual que hoy).
- Código y datos en español; mismo estilo visual (fuentes locales, modo claro/oscuro, accesible, móvil primero).
- Debe seguir funcionando sin internet: el service worker debe guardar todos los archivos nuevos y la versión (`VERSION` en `sw.js`) debe subir en cada publicación.

## Enfoques considerados

1. **Un solo `index.html` creciendo.** Más simple, pero con cientos de ejercicios el archivo se vuelve inmanejable. Descartado.
2. **Archivos separados, sin compilar.** `index.html` ligero + módulos JS + catálogo en JSON; sigue siendo estático. **Elegido por el usuario.**
3. **React + Vite.** Más cómodo para apps grandes pero añade compilación y `node_modules`; excesivo para un proyecto personal. Descartado.

Catálogo: se eligió **catálogo propio en español (~150 ejercicios)** en lugar de importar un dataset público en inglés (de ~800 ejercicios), porque evita traducir y se adapta a las etiquetas que necesita el ordenador. Importar un dataset queda para después.

## Diseño

### Estructura de archivos (propuesta)

```
index.html              Estructura y estilos; carga los módulos
js/                     Módulos ES: estado/almacenamiento, catálogo, listas,
                        recomendador y ordenador, pantallas, cronómetro, plan 4 semanas
data/ejercicios.json    Catálogo base (solo lectura)
sw.js                   Guarda todos los archivos; sube VERSION
```
Los módulos se cargan con `<script type="module">` (sin compilar). La división exacta de módulos la decide quien construya.

### Datos

Ejercicio: `id`, `nombre`, `musculos` (principal y secundarios), `tipo` (`compuesto` | `aislamiento` | `core` | `cardio` | `movilidad`), `lugar` (`casa` | `gimnasio` | `ambos`), `equipo` (lista; vacía = sin equipo), `patron` (patrón de movimiento: sentadilla, bisagra de cadera, zancada, empuje horizontal, empuje vertical, tirón horizontal, tirón vertical, core, cardio, movilidad…), `equivalentes` (ids de ejercicios del otro lugar que hacen el mismo trabajo; todo ejercicio de gimnasio debe tener al menos uno de casa y viceversa, y una prueba lo verifica), `medida` (`reps` | `tiempo`) con valor sugerido (p. ej. `3×10` o `30 s`), `instrucciones` (texto corto), `arte` (clave de ilustración SVG existente, opcional). Los ejercicios propios tienen el mismo formato y `propio: true`; viven en `localStorage`, no en el JSON base. Los ids propios no pueden chocar con los del catálogo.

Lista: `id`, `nombre`, `categoria` (texto libre con sugerencias: Pierna, Pecho, Espalda, Hombro y brazos, Cuerpo completo, Core, Cardio y movilidad), `lugar`, `ejercicios` (ids), `creada`.

Historial: por lista, fecha de la última vez que se completó (y un registro simple de sesiones: fecha + lista), usado por el recomendador.

Estado: se extiende el objeto actual guardado en `rutina4sem.v1` con campos nuevos (`listas`, `propios`, `historial`) sin tocar los existentes. Al cargar, los campos que falten se crean vacíos (migración suave). Si un ejercicio de una lista fue borrado, se omite sin romper la lista.

### Recomendador (pantalla Hoy)

Recomienda la **lista cuya categoría lleva más tiempo sin hacerse**; una categoría nunca hecha va primero; el empate se resuelve por orden de creación. El historial cuenta igual si la sesión fue en casa o en el gimnasio, así el cuerpo se trabaja completo. El usuario indica dónde está hoy ("Estoy en: Casa | Gimnasio") y **ninguna lista se oculta**: si la lista no es del lugar elegido, se **adapta** sustituyendo cada ejercicio por su equivalente (mismo patrón y músculo, preferiblemente del mismo tipo). El usuario puede cambiar manualmente una sustitución; si no hay equivalente, el ejercicio se conserva y se marca. El usuario siempre puede elegir otra lista. Muestra el motivo ("hace 5 días que no haces Pierna").

### Ordenador de ejercicios

Orden dentro de una lista, de forma determinista:
1. Movilidad/calentamiento al inicio (si la lista los incluye).
2. Compuestos, de mayor a menor grupo muscular (pierna → espalda → pecho → hombro → brazo).
3. Aislamiento.
4. Core.
5. Cardio al final.
Dentro de cada bloque se evita repetir el mismo músculo principal seguido cuando sea posible. El usuario puede **reordenar a mano** y se respeta su orden (con opción "ordenar automáticamente").

### Pantallas / navegación

Barra inferior con cuatro secciones: **Hoy** (recomendada + otras listas + empezar), **Listas** (crear/editar, categoría, lugar), **Biblioteca** (buscar, filtros, ver detalle, crear ejercicio propio, agregar a lista), **Plan 4 semanas** (la pantalla actual intacta, con nivel, cronómetro, notas, ajustes). Ajustes incluye exportar/importar JSON y borrar datos.

Boceto de Hoy:
```
Hoy ▸ Recomendada: "Pierna" (hace 5 días)   [Empezar]
      Otras: Pecho · Espalda · Casa 20 min
      [Estoy en: Casa | Gimnasio | Todo]
```

### Exportar / importar

Un archivo JSON con listas, ejercicios propios e historial. Al importar se pregunta si **reemplazar** o **combinar**; se valida el formato y nunca se tocan los datos si el archivo es inválido.

### Calidad y publicación

Compatible con GitHub Pages y Vercel tal como está (carpeta raíz estática). Actualizar README (estructura, cómo añadir ejercicios al catálogo, publicar).

## Decisiones del usuario

- Modelo de uso: el usuario elige la lista, la app recomienda una y ordena los ejercicios de la lista elegida.
- Enfoque 2 (archivos separados sin compilar) con catálogo propio en español.
- Debe permitir ejercicios personalizados.
- Plan 4 semanas y listas: el usuario decide si van independientes o juntas.
- Casa y gimnasio equivalentes: al cambiar de lugar la app sustituye por el ejercicio equivalente para trabajar siempre todo el cuerpo.
- "Hoy" es la pantalla inicial, con menú inferior responsivo y zonas seguras; se usará `impeccable` para diseñarlo.

## Calls de Claude (a revisar)

- Catálogo de ~150 ejercicios (cifra aproximada), con categorías y reglas de orden propuestas arriba.
- Recomendación por "categoría más descuidada", con filtro por lugar.
- Cuatro secciones de navegación; el plan de 4 semanas queda como una sección más, sin cambios.
- Ilustraciones SVG existentes como íconos; sin fotos.
- Los ejercicios propios y listas se guardan en `localStorage`; la exportación JSON es el respaldo.

## Calls adicionales tras la revisión (a revisar)

- **Sesión completada:** cuenta cuando el usuario pulsa "Terminar" con al menos un ejercicio marcado; no hace falta marcar todos. El avance de una sesión a medias se guarda en `localStorage` para retomarla si se cierra la app.
- **Recomendador:** se recomienda la categoría con la última sesión más antigua, sin importar dónde se hizo; dentro de ella, la lista menos reciente. El lugar de hoy solo adapta los ejercicios (ver arriba). Cada sesión guarda fecha, lista, lugar y ejercicios realmente hechos.
- **Plan y listas:** ajuste "Plan y listas: separados / juntos", por defecto separados (decisión del usuario: que él elija). Cambiarlo no borra nada.
- **Pantalla inicial:** "Hoy" (aprobado por el usuario). Menú inferior con las cuatro secciones; diseño responsivo con `viewport-fit=cover`, `env(safe-area-inset-*)` en el menú y los bordes, unidades `dvh`, y revisión en teléfono, tablet y escritorio, en vertical y horizontal. Las pantallas nuevas se diseñan con la habilidad `impeccable` durante la construcción.
- **Vocabulario cerrado** de músculos, usado por filtros y ordenador, de mayor a menor: pierna (cuádriceps, glúteo, isquiosurales, pantorrilla), espalda, pecho, hombro, bíceps, tríceps, core, cuerpo completo. `tipo` y `lugar` también son listas cerradas. Equipo: lista cerrada ampliable en el catálogo.
- **Catálogo:** lo redacta quien construya, con ids estables en forma de texto (p. ej. `sentadilla-goblet`) que no cambian entre versiones. Se reutilizan las ilustraciones SVG existentes y, si un ejercicio no tiene una, se usa un ícono genérico.
- **Almacenamiento:** se permite refactorizar `load`/`save` a un módulo de estado compartido, siempre conservando todos los campos actuales (el plan debe comportarse igual y los datos ya guardados deben seguir intactos; verificar con datos guardados reales). Si el almacenamiento falla se reutiliza el aviso `storeOK`.
- **Importar "combinar":** si un id choca con contenido distinto, el importado recibe un id nuevo; los nombres duplicados se conservan; el historial se une sin duplicar (misma fecha y lista). La importación **nunca** toca el avance del plan de 4 semanas (días, notas, nivel). "Borrar datos" separa dos opciones: borrar avance del plan y borrar listas/biblioteca propia, cada una con confirmación.
- **Ejercicios:** los de la biblioteca no se editan, pero se pueden duplicar como propios. Al borrar un ejercicio propio se avisa "está en N listas" y se quita de ellas.
- **Sesión guiada:** solo un "hecho" por ejercicio (sin seguimiento por serie). Se extrae y reutiliza el cronómetro actual con su ajuste de sonido y vibración.
- **Navegación:** secciones con rutas por hash (el botón atrás funciona), una vista a la vez.
- **Pruebas:** la lógica pura (recomendador, ordenador, validación de importación) se escribe como módulos ES que se pueden ejecutar con Node para probarla; no hace falta abrir la app por `file://` (basta un servidor estático local, como hoy). El catálogo se queda como JSON.
- **Service worker:** se mantiene la lista manual de archivos y la subida manual de `VERSION`; se añade un chequeo simple que compare la lista con los archivos reales para no olvidar ninguno.

## Se deja a quien construya

División de módulos, estilos de las pantallas nuevas (manteniendo el diseño actual), redacción de los ~150 ejercicios, mecánica exacta de reordenar a mano y detalles de accesibilidad.
