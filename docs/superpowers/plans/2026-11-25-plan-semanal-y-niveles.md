# Plan semanal como listas, nivel global y seguimiento · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convertir el plan de 4 semanas en un grupo de listas editables, con nivel global que cambia ejercicios y series, "Hoy" con plan semanal o ejercicio libre, recuperación de rutinas, repetición de sesiones y una pantalla de seguimiento con racha.

**Architecture:** La lógica nueva va en módulos puros probados con Node (niveles, dosis, contenido y siembra del plan, agenda, seguimiento, respaldo v2). Las listas del plan son `Lista` normales con `grupo:"plan"`; todo lo hecho vive en `historial`. `js/plan.js` (pantalla y contenido antiguos) se reemplaza por `js/planContenido.js` + `js/vistas/seguimiento.js`, y la sesión guiada de Hoy asume lo que hacía la ficha del día.

**Tech Stack:** HTML/CSS/JS nativo (módulos ES), sin dependencias ni build, `node:test`, service worker.

**Spec:** `docs/superpowers/specs/2026-11-25-plan-semanal-y-niveles-design.md` (manda sobre el plan; completa a `2026-11-25-biblioteca-y-listas-design.md`).

## Global Constraints

- Estático, sin compilar ni dependencias; español; funciona sin internet; todo archivo de `js/` y `data/` en `FILES` (sw.js) y `APP_FILES` (js/app.js), verificado con `node scripts/check-archivos.mjs`. `VERSION` sigue en `rutina-v8` (nunca se publicó).
- Pruebas: `npm test`. Commits terminan en `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- No perder datos de `rutina4sem.v1` (`days`, `notes`, `start`, `weeks`, `level`, `alert`, `listas`, `propios`, `historial`, `sesionActiva`), venga de la versión publicada (solo plan) o de la rama actual. `days` y `notes` nunca se destruyen en la migración.
- La app nunca sobrescribe en silencio lo que el usuario puso en una lista: la adaptación por lugar y nivel es solo al mostrar/entrenar.
- Todo en series × repeticiones o series × tiempo; no se usa la palabra "vuelta" en la interfaz.
- Una sola sesión activa. No se marcan días pasados a mano. Recuperar rutinas: solo ayer y anteayer, de la misma semana; domingo siempre descanso.
- Texto del aviso al terminar (literal): "Ya completaste tu sesión de hoy. Si aún tienes energía, puedes continuar o subir la intensidad." Botones: "Repetir", "Probar nivel siguiente" (oculto en experto), "Listo por hoy".
- Texto del usuario o importado nunca como HTML. Móvil primero: sin scroll horizontal a 320 px, objetivos ≥44 px, zonas seguras, claro/oscuro. Pantallas diseñadas con la habilidad `impeccable` reutilizando clases existentes y `js/vistas/ui.js`.
- Mutar `almacen.estado` en el sitio y avisar si `guardar()` falla.

## Review Focus

1. Actualizar desde la versión publicada (solo `days`) abre con las listas del plan creadas y el avance visible; ejecutar la migración dos veces no duplica (Task 4).
2. Hoy antes de la fecha de inicio, pasada la última semana, o tras cambiar el inicio: mensaje claro, nunca pantalla vacía ni error (Task 5).
3. Familia sin miembro del nivel o del lugar, ejercicio propio sin familia, ejercicio fijado: se muestra un ejercicio válido (Task 1).
4. Lista del plan vaciada por el usuario: Hoy avisa y ofrece restaurarla (Task 8).
5. Sesión empezada un día y terminada al siguiente: se registra en la fecha de término y sigue contando para la rutina con la que se empezó (Task 8).

## Tipos compartidos

```js
Ejercicio  += { familia?: string, nivel?: 1|2|3 }
Lista      += { grupo?: "plan", fijados?: [id], dosis?: { [id]: string } }
// ids fijos del plan: plan-fuerza-a, plan-fuerza-b, plan-caminata, plan-movilidad, plan-calentamiento, plan-minima
Rutina      = { tipo:"fuerza-a"|"fuerza-b"|"camina"|"movil", listaId, semana:number /*0..*/, slot:0..5 /* día base lun..sáb */, opcional:boolean }
Sesion      = { id, fecha, listaId|null, categoria, lugar, hechos:[id], total:number, completa:boolean, origen:"lista"|"plan",
                nivel, energia?:1..5, esfuerzo?:1..10, minima?:true, prueba?:true, heredada?:true, rutina?:{semana,slot} }
SesionActiva= { listaId, lugar, nivel, orden:[id], sustituciones:{}, hechos:{}, calentamiento:[id], calentados:{},
                inicio, rutina?:{semana,slot}, minima?:true, prueba?:true, energia?, esfuerzo? }
```
`categoria` de una sesión del plan: fuerza → `"Cuerpo completo"`; camina y movil → `"Cardio y movilidad"`. `nivel` en datos: `"principiante"|"intermedio"|"experto"` (como `estado.level`).

---

### Task 1: Niveles y familias (lógica)

**Files:** Create `js/niveles.js`, `tests/niveles.test.js`; Modify `js/catalogo.js`, `tests/catalogo.test.js`.

**Interfaces:**
- Consumes: `adaptarALugar(ids, lugar, indice, sustituciones)` de `js/adaptar.js`.
- Produces: `NUMERO_DE_NIVEL = {principiante:1, intermedio:2, experto:3}`; `siguienteNivel(n:string): string|null`; `ajustarNivel(id, nivel:string, indice): string` (sin familia → `id`; candidatos = misma `familia` y mismo `lugar`; si el propio ya es del nivel, se queda; si no, el del nivel exacto, o el más cercano, empate el más fácil, luego orden del índice); `adaptarLista(ids, {lugar, nivel, sustituciones, fijados}, indice): {id, usar, porLugar:boolean, porNivel:boolean, sinEquivalente:boolean}[]` — primero lugar, después nivel; una sustitución manual válida gana y no se re-ajusta; `fijados` (por id original) no cambia por nivel pero sí por lugar.
- `validarCatalogo` añade: `familia` exige `nivel` ∈ {1,2,3} y viceversa; todos los miembros de una familia comparten `musculos.principal`, `patron` y `lugar`.

- [ ] **Step 1: Pruebas** con catálogo de juguete (familia `empuje`: pared 1, inclinadas 2, suelo 3, casa; familia `talones`: a 1, c 3): `ajustarNivel("inclinadas","principiante")==="pared"`; `(…,"experto")==="suelo"`; `ajustarNivel("a","intermedio")==="a"`; `ajustarNivel("c","intermedio")==="a"`; id sin familia o inexistente se devuelve igual; `adaptarLista` de un id de gimnasio con lugar casa aplica equivalente y luego nivel con `porLugar` y `porNivel` verdaderos; `fijados` conserva el id en su lugar; sustitución manual gana. Catálogo: familia sin nivel, nivel 4, familia con músculos distintos → error que incluye el id. `siguienteNivel("experto")===null`. Ejecutar → FALLA.
- [ ] **Step 2: Implementar** → PASA. Añadir a `FILES`/`APP_FILES`.
- [ ] **Step 3: Commit** "Agregar niveles y familias de progresión".

---

### Task 2: Clasificar el catálogo y añadir los ejercicios del plan

**Files:** Modify `data/ejercicios.json`, `tests/catalogo-real.test.js`.

**Interfaces:**
- Produces: ids nuevos `puente-gluteos-pausa`, `peso-muerto-mochila-pausa`, `bird-dog-apoyo`, `bird-dog-codo-rodilla`, `vuelta-calma` (cardio, ambos, "2–3 min"); familias (nivel 1/2/3): sentadilla `sentadilla-silla/sentadilla-peso-corporal/sentadilla-mochila`; empuje `flexiones-pared/flexiones-inclinadas/flexiones`; puente `puente-gluteos/puente-gluteos-pausa/puente-una-pierna`; zancada `zancada-atras-apoyo/sentadilla-dividida/sentadilla-bulgara-silla`; talones `elevacion-talones(1)/elevacion-talones-escalon(3)`; bisagra `bisagra-cadera/peso-muerto-mochila/peso-muerto-mochila-pausa`; bird-dog `bird-dog-apoyo/bird-dog/bird-dog-codo-rodilla`; plancha `plancha-rodillas(1)/plancha(2)`.
- Instrucciones y `arte` de los ejercicios nuevos toman el texto y dibujo de `js/plan.js`.

- [ ] **Step 1: Prueba:** cada familia anterior existe con esos niveles; `validarCatalogo` → `[]`; ≥25 familias en total; para toda familia y cada `nivel` mostrado, `ajustarNivel` devuelve un ejercicio del mismo `lugar`, `patron` y músculo principal; los allow-lists de equipo siguen pasando. Ejecutar → FALLA.
- [ ] **Step 2:** Clasificar toda la biblioteca: asignar `familia`/`nivel` solo a ejercicios que sean una progresión real (misma técnica base, dificultad creciente); los que no tengan progresión quedan sin familia. Añadir los ejercicios nuevos con equivalentes válidos. Si el principal de un miembro previsto no coincide, ajustar sus músculos solo si es anatómicamente correcto; si no, reportarlo (BLOCKED) en vez de forzarlo.
- [ ] **Step 3:** `npm test` → PASA. **Commit** "Clasificar ejercicios por familias y niveles".

---

### Task 3: Dosis en series

**Files:** Create `js/dosis.js`, `tests/dosis.test.js`.

**Interfaces:**
- Produces: `parsearDosis(texto): {series:number|null, resto:string}` (`"3×10"`→`{3,"10"}`, `"3×20–40 s"`→`{3,"20–40 s"}`, `"20–30 min"`→`{null,"20–30 min"}`); `conSeries(texto, n): string` (sin series → igual); `dosisPara({ejercicio, lista, idOriginal, usar, nivel, seriesSemana, minutosSemana}): string` con esta prioridad: (1) `lista.dosis[idOriginal]` si `usar===idOriginal`; (2) si `minutosSemana` y `usar==="caminata"` → `minutosSemana`; (3) si `seriesSemana` es número → `conSeries(ejercicio.dosis, seriesSemana)`; (4) lista de plan sin series de semana → dosis del catálogo; (5) lista libre: series −1 principiante (mín. 1), igual intermedio, +1 experto.

- [ ] **Step 1: Pruebas** de cada regla: `"3×10"` libre → principiante `"2×10"`, experto `"4×10"`; `"1×10"` principiante `"1×10"`; `"20–30 min"` no cambia; dosis editada `"5×5"` gana en experto, pero si `usar` difiere se ignora; semana 1 serie → `"1×10"`; caminata con `"8–10 min"`. Ejecutar → FALLA; implementar → PASA; listas sw/app. **Commit** "Agregar dosis en series".

---

### Task 4: Contenido del plan, listas sembradas y migración

**Files:** Create `js/planContenido.js`, `js/semilla.js`, `tests/semilla.test.js`; Modify `js/estado.js`, `tests/estado.test.js`.

**Interfaces:**
- `planContenido.js`: `NIVEL_INFO[nivel] = {nombre, desc, esfuerzo, notaCaminata, nombreCaminata, consejoCaminata, descanso, duracionFuerza, duracionMovilidad}`; `semanaDelPlan(nivel, semana): {nombre, nota, series:number, caminata:string, habito}` (semana ≥4 = "Mantenimiento"); `PREGUNTAS`, `SENALES_PARA_PARAR` (texto actual de index.html). Series: principiante `[1,1,2,2,2]`, intermedio `[2,2,3,3,3]`, experto `[3,3,3,2,3]`. Nombres, minutos y hábitos: los de `js/plan.js`; las notas se reescriben diciendo series en vez de vueltas.
- `semilla.js`: `LISTAS_PLAN` y `listaPlanOriginal(id): Lista` con (todas `grupo:"plan"`, `ordenAuto:false`, `lugar:"casa"`, categorías "Plan semanal"): A "Fuerza A" `[sentadilla-peso-corporal, flexiones-inclinadas, puente-gluteos-pausa, sentadilla-dividida, elevacion-talones]`; B "Fuerza B" `[marcha-en-sitio, peso-muerto-mochila, bird-dog, plancha, remo-mochila]`; "Caminata" `[caminata, vuelta-calma]`; "Movilidad" `[circulos-hombros, circulos-cadera, movilidad-tobillo, marcha-en-sitio]`; "Calentamiento" `[marcha-en-sitio, circulos-hombros, circulos-cadera, sentadilla-peso-corporal]`; "Versión mínima" `[marcha-en-sitio, sentadilla-silla, flexiones-pared]` con los tres en `fijados` y dosis `"1 min"`, `"1×5"`, `"1×5"`. `LISTAS_INICIALES`: "Pierna en casa", "Cuerpo completo en casa", "Core 15 min", "Pecho y tríceps", "Espalda y bíceps", "Pierna en gimnasio" (4–6 ids reales del catálogo, lugar y categoría de las sugeridas; las tres últimas `lugar:"gimnasio"`). `sembrar(estado, ahora): boolean` — añade las listas de plan que falten (siempre) y las iniciales una sola vez (`estado.sembradas=true`; ids `l-ini-…`; no reaparecen). `migrarAvance(estado): boolean` — una vez (`estado.migraciones.avance=true`), por cada `days[i].done` agrega `Sesion` `{id:"plan-dia-"+i, fecha:start+i, origen:"plan", rutina:{semana:floor(i/7), slot:i%7}, heredada:true, completa:true, hechos:[], total:0, lugar:"casa", nivel:level, energia, esfuerzo, minima}`, `listaId` según el tipo del día (descanso → `null`, categoría `""`).
- `normalizarEstado`: toda sesión sin `id` recibe `"s-"+fecha+"-"+n` único y `completa` (`true` si no tiene `total`); `migraciones` objeto; conserva `ajustes` (ya no se usa `planYListas`).
- No conectar todavía en `app.js` (lo hace Task 9).

- [ ] **Step 1: Pruebas:** `sembrar` sobre estado vacío crea 12 listas; segunda llamada no cambia nada; borrar una inicial y volver a sembrar no la recrea; borrar una de plan sí la recrea; cada id de ambas colecciones existe en `data/ejercicios.json`; cada lista cumple las reglas de `validarArchivo`; Fuerza A adaptada con `adaptarLista` a principiante = `[sentadilla-silla, flexiones-pared, puente-gluteos, zancada-atras-apoyo, elevacion-talones]` y a experto = `[sentadilla-mochila, flexiones, puente-una-pierna, sentadilla-bulgara-silla, elevacion-talones-escalon]`; `migrarAvance` con `start:"2026-11-23"`, `days:{0:{done:true,effort:4},6:{done:true},7:{}}` crea 2 sesiones (23 y 29 nov), conserva `days`, y la segunda ejecución no añade; `semanaDelPlan("experto",3).series===2`; ninguna nota contiene "vuelta". Estado sin ids de sesión los recibe. Ejecutar → FALLA; implementar → PASA; listas sw/app. **Commit** "Agregar listas del plan, siembra y migración del avance".

---

### Task 5: Agenda y recuperación

**Files:** Create `js/agenda.js`, `tests/agenda.test.js`.

**Interfaces:**
- Consumes: `diasEntre`, `iso`, `parseIso`.
- Produces: `agendaDelDia(hoy, inicio, weeks, historial): { estado:"antes"|"en-curso"|"terminado", semana:number|null, hoy: Rutina|null /* null = descanso */, hechaHoy:boolean, pendientes: Rutina[] /* más antigua primero */, ofrecerExtender:boolean }`; `semanaEfectiva(semana, inicio, historial, hoy): (Rutina|null)[7]`.
- Base: lun A, mar camina, mié movil, jue B, vie camina, sáb opcional (movil semanas 0–1, camina desde 2), dom descanso. Rutina hecha = existe sesión `origen:"plan"` con su `{semana, slot}`.
- Corrimiento: recorrer las sesiones de la semana por fecha; si una hace en el día `d` una rutina asignada antes de `d` y la rutina de `d` aún no está hecha, la recuperada pasa a `d` y las de `d..sáb` se desplazan un día; una obligatoria que caiga en sábado elimina la opcional; lo que pase del sábado se descarta; nada cruza de semana. Si el domingo se recupera, no se desplaza nada.
- `pendientes`: obligatorias asignadas a hoy−1 u hoy−2 dentro de la misma semana, sin hacer. `ofrecerExtender`: `weeks<52` y hoy en la última semana o posterior.

- [ ] **Step 1: Pruebas** (`inicio "2026-11-23"`, lunes): jueves 26 sin historial → hoy = B, pendientes `[camina(mar), movil(mié)]` si no se hicieron; viernes 27 con lun–mié hechas y B sin hacer → pendientes `[B]`, hoy camina; tras sesión B el viernes → semana efectiva: vie=B, sáb=camina(vie) y desaparece la opcional; con la camina del viernes ya hecha, recuperar B no desplaza; domingo 29 recupera la del viernes sin desplazar; lunes 30 no hay pendientes de la semana anterior; algo de 3 días atrás no aparece; hoy 22 → `"antes"`, hoy 21 dic con 4 semanas → `"terminado"` y `ofrecerExtender`; sábado de semana 0 es movil opcional, de semana 2 camina. Ejecutar → FALLA; implementar → PASA. **Commit** "Agregar agenda semanal con recuperación".

---

### Task 6: Seguimiento, racha y sugerencia de nivel

**Files:** Create `js/seguimiento.js`, `tests/seguimiento.test.js`.

**Interfaces:**
- `estadoDelDia(fecha, historial, activa): "nada"|"parcial"|"completo"|"extra"` — completo si alguna sesión del día es `completa` o `minima`; extra si completo y ≥2 sesiones; parcial si hay sesiones sin ninguna completa, o `activa` con ≥1 hecho y `fecha` = su inicio.
- `racha(historial, hoy): {actual:number, mejor:number, dias:number}` — días con sesión (cualquier origen); un sábado o domingo sin sesión no rompe ni suma; hoy sin sesión no rompe.
- `sugerirNivel(historial, nivel): string` — texto actual de `suggestion()` en `plan.js`, sobre las últimas 6 sesiones con `esfuerzo` (excluye `minima`, `prueba`), mínimo 4; media ≤3 sugiere subir, ≥8 bajar; si no, `""`.

- [ ] **Step 1: Pruebas** de los cuatro estados (incluida mínima = completo, y dos parciales = parcial); racha vie+lun con fin de semana vacío = 2; hueco en miércoles rompe; hoy vacío conserva; fin de semana con sesión suma; sugerencia con 3 sesiones `""`, 4 con esfuerzo 2 sugiere "Intermedio" desde principiante, las de prueba no cuentan. FALLA → implementar → PASA. **Commit** "Agregar seguimiento y racha".

---

### Task 7: Respaldo versión 2 y borrados

**Files:** Modify `js/importar.js`, `tests/importar.test.js`, `js/vistas/ajustes.js` (solo funciones puras), `tests/ajustes.test.js`.

**Interfaces:**
- `exportar(estado, hoy)` → `{app:"rutina", version:2, exportado, listas, propios, historial /* todo */, days, notes, start, weeks, level}`.
- `validarArchivo` acepta versión 1 (reglas actuales, historial solo `origen:"lista"`) y 2 (sesiones con la forma `Sesion`, `origen` lista|plan; `listas` admite `grupo:"plan"`, `fijados` textos, `dosis` objeto de textos; propios admiten `familia` texto y `nivel` 1–3; `days`/`notes` objetos, `start` fecha real, `weeks` 4–52, `level` válido).
- `reemplazar`: v2 toma todo lo del archivo; v1 solo listas/propios/historial y conserva las listas del plan y las sesiones del plan locales. `combinar`: las listas `grupo:"plan"` locales se conservan (nunca se renombran); historial se une por `id` (v1: por `fecha`+`listaId`); `days` y `notes` completan solo claves ausentes; `start`, `weeks`, `level` locales. Idempotente. `aplicarImportacion` copia también esos campos.
- `borrarAvancePlan(estado)`: quita sesiones `origen:"plan"`, `days={}`, `notes={}`, `weeks=4`, y la sesión activa si tiene `rutina`; conserva `migraciones`. `borrarPropiosYListas(estado)`: quita listas sin `grupo`, propios y sesiones `origen:"lista"`, restaura las del plan con `listaPlanOriginal`, y la sesión activa.

- [ ] **Step 1: Pruebas:** ida y vuelta v2 de un estado con plan; v1 aceptado y no toca avance; dos sesiones del mismo día y lista sobreviven a `combinar`; combinar dos veces no duplica; lista del plan editada localmente no se pisa al combinar y sí al reemplazar v2; archivo v2 con `weeks:99` rechazado; ambos borrados. FALLA → implementar → PASA. **Commit** "Actualizar respaldo a la versión 2".

---

### Task 8: Hoy y sesión guiada

**Files:** Modify `js/vistas/hoy.js`, `tests/hoy.test.js`, `js/recomendar.js` (quitar `historialConPlan`), su prueba, `index.html` (estilos).

**Interfaces:**
- Consumes: `agendaDelDia`, `adaptarLista`, `ajustarNivel`, `siguienteNivel`, `dosisPara`, `semanaDelPlan`, `NIVEL_INFO`, `listaPlanOriginal`, `sugerirNivel`, `recomendar`.
- Produces: `iniciarSesion(lista, {lugar, nivel, indice, hoy, rutina?, minima?, prueba?, calentamiento?: Lista}): SesionActiva`; `filasDeSesion(sesion, lista, indice)` (usa `adaptarLista`); `terminarSesion(sesion, lista, hoy, indice): Sesion|null` (`total` = ejercicios de `orden`; `completa` = todos marcados; el calentamiento no cuenta; `fecha` = hoy; `rutina` de la sesión; categoría según tipos compartidos); `recomendacionLibre(estado, indice, hoy)` (solo listas sin `grupo`).

- [ ] **Step 1: Pruebas** puras: sesión del plan con rutina y calentamiento; completa solo con todos; null sin hechos; fecha de término distinta del inicio conserva `rutina`; ids registrados = usados tras nivel; `prueba` usa `siguienteNivel` sin cambiar `estado.level`; recomendación ignora listas de plan; lista de plan vacía no es empezable. FALLA → implementar → PASA.
- [ ] **Step 2: Pantalla** (con `impeccable`): selector de nivel (cambia `estado.level`, muestra `sugerirNivel`) y de lugar; tarjeta "Plan semanal" (semana, nombre, día, rutina, nota, botón "Empezar"; sábado marcado "opcional"; domingo: descanso + repaso, hábito y notas de la semana (`estado.notes[semana]`); antes del inicio, fecha de comienzo; terminado/última semana, "Seguir 4 semanas más"; `pendientes` como "Pendiente de ayer/anteayer: X" con botón "Hacer la de ayer"/"Hacer la de anteayer"; lista vacía → aviso y "Restaurar original"); tarjeta "Ejercicio libre" (listas propias por categoría, recomendada destacada). Rutina ya hecha hoy → "Hecha hoy" y "Volver a hacerla".
- [ ] **Step 3: Sesión:** calentamiento (Fuerza), "Versión mínima de 5 min" como alternativa antes de marcar nada, dosis de `dosisPara`, avisos "Adaptado a tu nivel: sustituye a X" / "Sustituye a X" con "Cambiar", energía antes y esfuerzo opcionales, descanso del nivel, "Señales para parar", cronómetro. Al terminar: guardar y diálogo con el texto y botones literales; "Repetir" inicia la misma lista y rutina; "Probar nivel siguiente" inicia con `prueba:true`.
- [ ] **Step 4: Verificar** en navegador (320×640, 375×812, escritorio, claro/oscuro) cada estado anterior cambiando `start` e `historial` en `localStorage`; consola sin errores. **Commit** "Rehacer Hoy con plan semanal, ejercicio libre y niveles".

---

### Task 9: Pantalla de seguimiento y retirada del plan antiguo

**Files:** Create `js/vistas/seguimiento.js`; Delete `js/plan.js`; Modify `index.html`, `js/app.js`, `sw.js`, `js/rutas.js` si el título lo requiere, pruebas que importen `plan.js`.

**Interfaces:** Consumes `estadoDelDia`, `racha`, `semanaEfectiva`, `migrarAvance`, `sembrar`. Produces vista `#/plan` según contrato `montar(contenedor, ctx)`.

- [ ] **Step 1:** En `app.js`, al arrancar: `migrarAvance` y `sembrar` sobre el estado, guardar si alguno cambió; quitar `initPlan`. Reapuntar "Reintentar"/rutas.
- [ ] **Step 2: Pantalla** (con `impeccable`, reutilizando el estilo del calendario actual `.day`, `.week`): racha actual, mejor racha, días activos, avance del plan (rutinas obligatorias hechas / previstas), calendario por bloques de 4 semanas con los cuatro estados (extra con marca propia, no solo color), leyenda; tocar un día muestra lo hecho (lista, ejercicios, nivel, esfuerzo, "versión mínima"). Sin ningún control que marque días. Actividad anterior al inicio no aparece en el calendario pero sí cuenta en la racha.
- [ ] **Step 3:** Eliminar `js/plan.js`, el marcado antiguo del plan en `index.html` y sus estilos sin uso; confirmar con `grep` que nada lo importa; `check-archivos` y `npm test`.
- [ ] **Step 4: Verificar:** sembrar `localStorage` con datos de la versión publicada (solo `start/days/notes/weeks/level/alert`) y comprobar avance visible, racha, listas creadas y `days` intacto; recargar no duplica. **Commit** "Convertir Plan en seguimiento con racha".

---

### Task 10: Listas y Biblioteca

**Files:** Modify `js/vistas/listas.js`, `js/vistas/biblioteca.js`, sus pruebas.

**Interfaces:** `agruparListas(listas)` devuelve primero `{categoria:"Plan semanal", plan:true, listas}` en el orden de los ids fijos y luego las categorías propias; `alternarFijado(lista, id): boolean`; `ponerDosis(lista, id, texto): void` (vacío la quita); `restaurarLista(estado, id): boolean`; `borrarLista` devuelve `false` para listas de plan. En Biblioteca `armarPropio` acepta `familia` y `nivel` y quitar un propio limpia `fijados` y `dosis`.

- [ ] **Step 1: Pruebas** de cada función anterior. FALLA → implementar → PASA.
- [ ] **Step 2: Listas** (con `impeccable`): grupo "Plan semanal" sin borrar ni cambiar nombre/categoría, con "Restaurar original" (confirmado); por ejercicio "Fijar" (con explicación "El nivel no lo cambiará") y editar dosis; "Mis listas" como hoy.
- [ ] **Step 3: Biblioteca:** ficha con la progresión de la familia por nivel; formulario propio con familia (existentes que coincidan en músculo, patrón y lugar, o ninguna) y nivel.
- [ ] **Step 4: Verificar** en navegador; **Commit** "Agregar grupo del plan, fijar y dosis en listas".

---

### Task 11: Ajustes, documentación y verificación final

**Files:** Modify `js/vistas/ajustes.js`, `README.md`, `manifest.webmanifest`, `index.html` (descripciones).

- [ ] **Step 1:** Ajustes (con `impeccable`): quitar "Plan y listas"; añadir nivel, fecha de inicio (lunes de la semana elegida), alerta de sonido/vibración si ya no está en otro sitio, exportar/importar v2 con resumen, "Borrar avance del plan" y "Borrar listas y ejercicios propios" con los textos de su nuevo alcance.
- [ ] **Step 2:** README: plan semanal, niveles y familias (cómo añadirlas), recuperación, racha, respaldo v2.
- [ ] **Step 3: Verificación final:** `npm test`, `check-archivos`; flujo completo en navegador (migrar datos antiguos → empezar rutina del plan → terminar → aviso → probar nivel → ver "extra" en Plan → libre → exportar/importar) en 375×812 y escritorio; carga sin conexión de las cinco secciones con Playwright. **Commit** "Actualizar ajustes y documentación".
