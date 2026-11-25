# Biblioteca de ejercicios y listas propias · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Añadir a la app una biblioteca de ~150 ejercicios en español (casa y gimnasio), listas propias con categoría, una pantalla "Hoy" que recomienda lista y ordena ejercicios, y ejercicios propios, sin servidor.

**Architecture:** Se parte el `index.html` de un solo archivo en `index.html` (estructura y estilos) + módulos ES nativos en `js/` + catálogo en `data/ejercicios.json`, sin compilar. La lógica pura (estado, ordenador, adaptador casa↔gimnasio, recomendador, importar/exportar, validación del catálogo) vive en módulos sin DOM que se prueban con `node --test`. Las vistas (Hoy, Listas, Biblioteca, Plan, Ajustes) son módulos de DOM que se montan por ruta con hash.

**Tech Stack:** HTML/CSS/JS nativo (módulos ES, sin dependencias, sin build), `node:test` solo para pruebas locales, service worker existente.

**Spec:** `docs/superpowers/specs/2026-11-25-biblioteca-y-listas-design.md` (leerla antes de empezar; manda sobre este plan).

## Global Constraints

- Estático, sin paso de compilación, sin dependencias; se publica igual en GitHub Pages o Vercel (carpeta raíz).
- Todo texto de la interfaz y del catálogo en español; mismo estilo visual (fuentes locales, modo claro/oscuro, móvil primero, accesible). Reutilizar las variables de `:root` existentes.
- Funciona sin internet: todo archivo nuevo de `js/` y `data/` va en `FILES` de `sw.js` y en `APP_FILES` (botón actualizar); subir `VERSION` en `sw.js` una vez al final (`rutina-v7` → `rutina-v8`).
- Datos en `localStorage` bajo la clave existente `rutina4sem.v1`. Los campos actuales (`start`, `days`, `notes`, `weeks`, `level`, `alert`) se conservan y el plan de 4 semanas se comporta igual que hoy. Campos nuevos: `listas`, `propios`, `historial`, `sesionActiva`, `ajustes`.
- Ids de ejercicio: texto estable tipo slug (`sentadilla-goblet`); los propios llevan prefijo `u-` y nunca chocan con los del catálogo.
- Vocabularios cerrados (spec): músculo principal ∈ {cuadriceps, gluteo, isquiosurales, pantorrilla, espalda, pecho, hombro, biceps, triceps, core, cuerpo-completo}; `tipo` ∈ {compuesto, aislamiento, core, cardio, movilidad}; `lugar` ∈ {casa, gimnasio, ambos}; `medida` ∈ {reps, tiempo}.
- Orden automático: movilidad → compuestos (pierna → espalda → pecho → hombro → brazo) → aislamiento → core → cardio, sin repetir el mismo músculo principal seguido cuando sea posible.
- Importar nunca toca `days`, `notes`, `weeks`, `level` ni `start`. Sesión completada = "Terminar" con ≥1 ejercicio marcado. Plan y listas: ajuste `separados` (defecto) | `juntos`.
- Responsivo: `viewport-fit=cover` (ya existe), `env(safe-area-inset-*)`, unidades `dvh`; revisar en teléfono, tablet y escritorio, vertical y horizontal. Las pantallas nuevas se diseñan invocando la habilidad `impeccable`.
- Fechas como texto `YYYY-MM-DD` en zona local (usar `iso()`/`parseIso()` existentes, movidos a `js/fechas.js`).

## Review Focus

1. `localStorage` con JSON roto o campos con tipo equivocado (`listas` no es arreglo, `historial` es número): la app abre con datos por defecto, sin excepción (Task 3).
2. Lista o sesión que apunta a un ejercicio borrado o inexistente: se omite sin romper el orden ni la sesión (Tasks 6, 13, 14).
3. Archivo importado malformado, de otra versión o con ids que chocan: no cambia ningún dato y muestra el motivo (Task 9).
4. Usuario nuevo sin listas ni historial: "Hoy" muestra estado vacío con botón para crear la primera lista, no una pantalla en blanco (Tasks 8, 14).
5. Ejercicio sin equivalente en el otro lugar, o lista de lugar "ambos": se conserva el ejercicio y se marca, sin error (Task 7).

---

## File Structure

```
index.html                 Estructura, estilos, menú inferior; carga js/app.js
js/app.js                  Arranque: carga catálogo, almacén, router, actualizar, service worker
js/fechas.js               iso, parseIso, mondayOf, diasEntre
js/arte.js                 Ilustraciones SVG (ART), movidas desde index.html
js/estado.js               normalizarEstado, crearAlmacen (localStorage)
js/catalogo.js             Vocabularios, grupoDe, validarCatalogo, indexar
js/ordenador.js            ordenarEjercicios
js/adaptar.js              adaptarALugar, alternativas
js/recomendar.js           recomendar, historialConPlan
js/importar.js             exportar, validarArchivo, reemplazar, combinar
js/temporizador.js         Cronómetro extraído del plan
js/plan.js                 Plan de 4 semanas (código actual, sin cambiar comportamiento)
js/vistas/{hoy,listas,biblioteca,ajustes}.js
data/ejercicios.json       { "version": 1, "ejercicios": [...] }
scripts/check-archivos.mjs Compara js/ y data/ con FILES (sw.js) y APP_FILES
tests/*.test.js            node --test
package.json               { "private": true, "type": "module", "scripts": { "test": "node --test tests/" } }
```

Tipos compartidos (todas las tareas):

```js
// Ejercicio
{ id, nombre, musculos:{principal, secundarios:[]}, tipo, lugar, equipo:[], patron,
  equivalentes:[id], medida, dosis /* "3×10" | "30 s" */, instrucciones, arte?, propio?:true }
// Lista
{ id, nombre, categoria, lugar, ejercicios:[id], ordenAuto:boolean, creada:number /* ms */ }
// Sesion (historial)
{ fecha, listaId /* null si origen plan */, categoria, lugar /* casa|gimnasio */, hechos:[id], origen:"lista"|"plan" }
// SesionActiva
{ listaId, lugar, orden:[id], sustituciones:{[id]:id}, hechos:{[id]:1}, inicio:"YYYY-MM-DD" }
```
`patron` ∈ {sentadilla, bisagra, zancada, puente, gemelo, empuje-horizontal, empuje-vertical, tiron-horizontal, tiron-vertical, elevacion-lateral, curl, extension-triceps, core-estatico, core-dinamico, cardio, movilidad, cuerpo-completo}.

---

### Task 1: Pruebas y revisión de archivos para uso sin internet

**Files:**
- Create: `package.json`, `scripts/check-archivos.mjs`, `tests/check-archivos.test.js`

**Interfaces:**
- Produces: `faltantes(raiz: string): { sw: string[], refrescar: string[] }` exportada desde `scripts/check-archivos.mjs`. Lista cada archivo bajo `js/` y `data/` de `raiz` que no aparezca en el arreglo `FILES` de `sw.js` (como `"./js/x.js"`) ni en `APP_FILES` de `js/app.js` (como `"js/x.js"`). Ejecutado como script imprime las faltas y sale con código 1 si hay alguna.

- [ ] **Step 1: Escribir la prueba** `tests/check-archivos.test.js`: crea un directorio temporal con `sw.js` (`var FILES=["./","./index.html"];`), `js/app.js` (`var APP_FILES=["./","index.html"];`) y `js/x.js`; espera `faltantes(raiz)` igual a `{ sw:["./js/x.js"], refrescar:["js/x.js"] }`; después añade `"./js/x.js"` y `"js/x.js"` a esos arreglos y espera `{ sw:[], refrescar:[] }`.
- [ ] **Step 2:** Ejecutar `node --test tests/` → FALLA (módulo inexistente).
- [ ] **Step 3: Implementar `faltantes` y el modo script** en `scripts/check-archivos.mjs`; extraer los arreglos con una expresión regular sobre el texto de los archivos (no importarlos). Crear `package.json` con el contenido de la sección File Structure.
- [ ] **Step 4:** `node --test tests/` → PASA.
- [ ] **Step 5: Commit** `git add package.json scripts tests && git commit -m "Agregar pruebas y chequeo de archivos para uso sin internet"`

---

### Task 2: Dividir el archivo único en módulos sin cambiar el comportamiento

**Files:**
- Create: `js/arte.js`, `js/fechas.js`, `js/plan.js`, `js/app.js`
- Modify: `index.html` (quitar el `<script>` inline, cargar `<script type="module" src="js/app.js">`), `sw.js` (FILES)

**Interfaces:**
- Produces: `arte.js` exporta `ART` (mismo objeto de hoy) y `svg(inner)`. `fechas.js` exporta `iso(d: Date): string`, `parseIso(s: string): Date|null`, `mondayOf(d: Date): Date`, `diasEntre(a: string, b: string): number` (días de `a` a `b`, ambos `YYYY-MM-DD`). `plan.js` exporta `initPlan(): void` con el código del script actual tal cual (aún con su propio `load`/`save`/cronómetro). `app.js` llama `initPlan()` y contiene el código de "actualizar" y "sin internet" (incluido `APP_FILES`) movido desde el script inline.

- [ ] **Step 1: Prueba de `diasEntre`** en `tests/fechas.test.js`: `diasEntre("2026-11-20","2026-11-25") === 5`, `diasEntre("2026-11-25","2026-11-25") === 0`, y cruzando fin de mes `diasEntre("2026-11-28","2026-12-02") === 4`. Ejecutar → FALLA.
- [ ] **Step 2:** Crear `js/fechas.js` (mover `iso`, `parseIso`, `mondayOf` sin cambios; `diasEntre` por diferencia de fechas locales redondeada) → PASA.
- [ ] **Step 3:** Mover `ART`/`svg` a `js/arte.js`; mover el resto del script a `js/plan.js` dentro de `export function initPlan(){…}` importando `ART`, `iso`, `parseIso`, `mondayOf`; mover "actualizar" y "sin internet" a `js/app.js`. No alterar lógica. Añadir los archivos nuevos a `FILES` en `sw.js` y a `APP_FILES` (`"js/app.js"`, `"js/plan.js"`, `"js/arte.js"`, `"js/fechas.js"`).
- [ ] **Step 4: Verificar sin regresión.** Antes de tocar nada, abrir la app vigente con un servidor local (`python3 -m http.server 8000`), marcar un día y anotar el contenido de `localStorage["rutina4sem.v1"]`. Después del cambio, con los mismos datos: el calendario se pinta, marcar/desmarcar un día, cambiar nivel, abrir un cronómetro y cerrarlo funcionan, y no hay errores en la consola. Ejecutar `node scripts/check-archivos.mjs` → sin faltas y `node --test tests/` → PASA.
- [ ] **Step 5: Commit** `git commit -am "Dividir la app en módulos sin cambiar su comportamiento"` (incluir archivos nuevos con `git add`).

---

### Task 3: Estado compartido y migración suave

**Files:**
- Create: `js/estado.js`, `tests/estado.test.js`
- Modify: `js/plan.js` (usar el almacén en lugar de su `load`/`save`/`KEY`)

**Interfaces:**
- Consumes: `iso`, `parseIso`, `mondayOf` de `js/fechas.js`.
- Produces:
  - `CLAVE = "rutina4sem.v1"`.
  - `normalizarEstado(raw: unknown, inicioPorDefecto: string): Estado` — puro; conserva campos desconocidos; aplica las reglas actuales (`weeks` acotado a 4–52, `level` ∈ {principiante, intermedio, experto} si no → `principiante`, `alert` booleano por defecto `true`, `start` válido o el defecto, `days` y `notes` objetos) y crea `listas:[]`, `propios:[]`, `historial:[]`, `sesionActiva:null`, `ajustes:{planYListas:"separados", lugar:"casa"}`; elimina entradas inválidas de `listas`/`propios`/`historial` (sin `id`/`fecha`), y corrige `ajustes` inválidos al defecto.
  - `crearAlmacen(storage: Storage, inicioPorDefecto: string): { estado: Estado, guardar(): boolean }` — `guardar` devuelve `false` (sin lanzar) si el almacenamiento falla; si `getItem` o el JSON fallan, usa el estado por defecto.

- [ ] **Step 1: Pruebas** en `tests/estado.test.js` (almacenamiento simulado con un objeto `{getItem,setItem}`):
  - `normalizarEstado({start:"2026-11-23",days:{0:{done:true}},notes:{0:"hola"},weeks:8,level:"experto",alert:false}, "2026-11-23")` conserva exactamente esos seis campos y añade `listas:[]`, `propios:[]`, `historial:[]`, `sesionActiva:null`, `ajustes:{planYListas:"separados",lugar:"casa"}`.
  - `normalizarEstado("basura","2026-11-23")` → `weeks 4`, `level "principiante"`, `alert true`, `start "2026-11-23"`.
  - `weeks:99` → 52; `weeks:1` → 4; `{foo:1}` conserva `foo`.
  - `{listas:"x",historial:5,propios:{}}` → los tres son `[]`; `listas:[{nombre:"sin id"}]` → `[]`; `ajustes:{planYListas:"otro"}` → `"separados"`.
  - `crearAlmacen` con `setItem` que lanza: `guardar()` devuelve `false` sin lanzar; con `getItem` que devuelve `"{roto"` abre con defectos; guardar y volver a crear el almacén devuelve los mismos datos.
- [ ] **Step 2:** Ejecutar → FALLA.
- [ ] **Step 3: Implementar** `js/estado.js` según las firmas. Reutilizar las reglas del `load()` actual de `plan.js` sin cambiar su resultado.
- [ ] **Step 4:** Ejecutar → PASA.
- [ ] **Step 5: Conectar `plan.js`:** reemplazar su `load`/`save`/`KEY` por el almacén (`state = almacen.estado`; `save()` llama `almacen.guardar()` y conserva el mensaje `storeMsg` según el booleano). Cargar con los datos reales del Step 4 de la Task 2: el avance sigue igual y el JSON guardado conserva todos sus campos originales.
- [ ] **Step 6: Commit** `git commit -am "Agregar estado compartido con migración suave"`

---

### Task 4: Cronómetro como módulo reutilizable

**Files:**
- Create: `js/temporizador.js`
- Modify: `js/plan.js`, `index.html` (el HTML del cronómetro ya está fuera de `<main>`; no cambia)

**Interfaces:**
- Produces: `segundosDe(dosis: string): number` (misma regla que `secsOf` actual: `"30 s"`→30, `"2–3 min"`→180, sin tiempo→0) y `abrirTemporizador(o: { segundos:number, nombre:string, arte:string, clase:string, abridor:HTMLElement|null, alerta:()=>boolean, alAlternarAlerta:(v:boolean)=>void, alTerminar:()=>void }): void`. `alTerminar` se llama al pulsar "Listo".

- [ ] **Step 1: Prueba** `tests/temporizador.test.js` (importando solo `segundosDe`, el módulo no debe tocar el DOM al importarse): `"30 s"`→30, `"2–3 min"`→180, `"45–90 s"`→90, `"6–10 rep."`→0, `"30 s por lado"`→30. Ejecutar → FALLA.
- [ ] **Step 2:** Mover el código del cronómetro de `plan.js` (sección "cronómetro") a `js/temporizador.js`, resolviendo los elementos del DOM al llamar `abrirTemporizador` (no al importar). El sonido/vibración se rige por `alerta()`. Ejecutar → PASA.
- [ ] **Step 3:** En `plan.js` sustituir el uso por `abrirTemporizador({segundos, nombre, arte, clase, abridor, alerta:()=>state.alert, alAlternarAlerta:v=>{state.alert=v;save();}, alTerminar:()=>{marcar paso; renderizar}})` y `segundosDe` en lugar de `secsOf`. Añadir `js/temporizador.js` a `FILES` y `APP_FILES`.
- [ ] **Step 4: Verificar manualmente:** abrir el cronómetro de un ejercicio de tiempo, comprobar cuenta de 5 s, pausa, reiniciar, alternar sonido, "Listo" marca el ejercicio, Escape cierra; consola sin errores; `node scripts/check-archivos.mjs` sin faltas.
- [ ] **Step 5: Commit** `git commit -am "Extraer el cronómetro a un módulo reutilizable"`

---

### Task 5: Vocabularios y validación del catálogo

**Files:**
- Create: `js/catalogo.js`, `tests/catalogo.test.js`

**Interfaces:**
- Consumes: `ART` de `js/arte.js` (claves válidas de `arte`).
- Produces: constantes `MUSCULOS`, `TIPOS`, `LUGARES`, `PATRONES`, `MEDIDAS` (valores de Global Constraints y de los tipos compartidos); `grupoDe(m: string): "pierna"|"espalda"|"pecho"|"hombro"|"brazo"|"core"|"cuerpo-completo"` (cuadriceps, gluteo, isquiosurales, pantorrilla → pierna; biceps, triceps → brazo); `validarCatalogo(ejercicios: Ejercicio[]): string[]` (cada mensaje empieza con el id del ejercicio); `indexar(...grupos: Ejercicio[][]): Map<string, Ejercicio>`.
- Reglas de `validarCatalogo`: ids únicos y con forma slug (`^[a-z0-9]+(-[a-z0-9]+)*$`); valores dentro de los vocabularios; `arte`, si existe, es clave de `ART`; `dosis` no vacía; cada ejercicio de lugar `casa` o `gimnasio` tiene ≥1 equivalente que existe, es del lugar contrario (o `ambos`) y tiene el mismo `patron`; `ambos` queda exento.

- [ ] **Step 1: Pruebas** con un catálogo mínimo de 3 ejercicios (`sentadilla-goblet` gimnasio con equivalente `sentadilla-silla` casa, ambos con patrón `sentadilla`, y `plancha` ambos): sin errores → `[]`; id repetido → un error que incluye `"duplicado"`; equivalente inexistente; equivalente del mismo lugar; ejercicio de casa sin equivalentes; patrón distinto entre equivalentes; `arte:"inexistente"`; músculo fuera de vocabulario — cada caso devuelve un error que incluye el id afectado. `grupoDe("cuadriceps") === "pierna"` y `grupoDe("biceps") === "brazo"`. Ejecutar → FALLA.
- [ ] **Step 2: Implementar** `js/catalogo.js` → PASA.
- [ ] **Step 3: Commit** `git add js tests && git commit -m "Agregar vocabularios y validación del catálogo"` (y añadir a `FILES`/`APP_FILES`).

---

### Task 6: Ordenador de ejercicios

**Files:**
- Create: `js/ordenador.js`, `tests/ordenador.test.js`

**Interfaces:**
- Consumes: `grupoDe` de `js/catalogo.js`; `Map<string, Ejercicio>` de `indexar`.
- Produces: `ordenarEjercicios(ids: string[], indice: Map<string, Ejercicio>): string[]`. Descarta ids que no estén en `indice`. Orden estable: bloques por `tipo` (movilidad, compuesto, aislamiento, core, cardio); dentro de compuesto y aislamiento, por grupo (cuerpo-completo, pierna, espalda, pecho, hombro, brazo); dentro de un mismo grupo, si dos vecinos comparten músculo principal, se intercambia con el siguiente del mismo grupo y bloque con otro músculo (nunca se cruzan grupos).

- [ ] **Step 1: Pruebas** con catálogo de juguete: entrada `[curl, sentadilla, plancha, press, movilidad, remo, cardio]` (curl aislamiento/biceps, sentadilla compuesto/cuadriceps, plancha core, press compuesto/pecho, movilidad, remo compuesto/espalda, cardio) → `[movilidad, sentadilla, remo, press, curl, plancha, cardio]`; entrada con dos ejercicios de cuádriceps seguidos y uno de glúteo (`[sent1, sent2, puente, press]`) → `[sent1, puente, sent2, press]`; un id inexistente se descarta; lista vacía → `[]`; no muta la entrada. Ejecutar → FALLA.
- [ ] **Step 2: Implementar** → PASA.
- [ ] **Step 3: Commit** `git commit -am "Agregar ordenador de ejercicios"` (con archivos nuevos y `FILES`/`APP_FILES`).

---

### Task 7: Adaptar ejercicios a casa o gimnasio

**Files:**
- Create: `js/adaptar.js`, `tests/adaptar.test.js`

**Interfaces:**
- Consumes: `Map<string, Ejercicio>`.
- Produces:
  - `adaptarALugar(ids: string[], lugar: "casa"|"gimnasio", indice, sustituciones?: Record<string,string>): { id:string, usar:string, cambiado:boolean, sinEquivalente:boolean }[]` — un elemento por id existente en `indice`, en el mismo orden. Si el ejercicio es del lugar o `ambos` → se conserva. Si no, `usar` es la sustitución manual válida (id presente en `indice`) o el primer equivalente cuyo lugar sea el pedido o `ambos` (preferir el del mismo `tipo`); sin ninguno → se conserva y `sinEquivalente:true`.
  - `alternativas(id: string, lugar, indice): string[]` — ejercicios con el mismo `patron` y lugar ∈ {lugar, ambos}, excluyendo `id`, con los `equivalentes` explícitos primero.

- [ ] **Step 1: Pruebas** (catálogo de juguete de la Task 5 más `sentadilla-bulgara-casa` casa con patrón `sentadilla` y un ejercicio de gimnasio sin equivalentes): `adaptarALugar(["sentadilla-goblet","plancha"],"casa",idx)` → `[{id:"sentadilla-goblet",usar:"sentadilla-silla",cambiado:true,sinEquivalente:false},{id:"plancha",usar:"plancha",cambiado:false,sinEquivalente:false}]`; ejercicio de gimnasio sin equivalentes → `{usar:<mismo>, cambiado:false, sinEquivalente:true}`; `sustituciones:{"sentadilla-goblet":"sentadilla-bulgara-casa"}` gana sobre el equivalente; una sustitución con id inexistente se ignora; en `"gimnasio"` un ejercicio de casa se adapta a su equivalente de gimnasio; `alternativas("sentadilla-goblet","casa",idx)` → `["sentadilla-silla","sentadilla-bulgara-casa"]`. Ejecutar → FALLA.
- [ ] **Step 2: Implementar** → PASA.
- [ ] **Step 3: Commit** `git commit -am "Agregar adaptación de ejercicios entre casa y gimnasio"`.

---

### Task 8: Recomendador e historial del plan

**Files:**
- Create: `js/recomendar.js`, `tests/recomendar.test.js`

**Interfaces:**
- Consumes: `diasEntre`, `iso`, `parseIso` de `js/fechas.js`.
- Produces:
  - `recomendar(listas: Lista[], historial: Sesion[], hoy: string): null | { lista: Lista, categoria: string, diasDesde: number|null, motivo: string }`. Ignora listas sin ejercicios; agrupa categorías sin distinguir mayúsculas ni espacios extremos (se muestra la escritura de la primera lista creada); la categoría elegida es la nunca hecha (empate: la de lista más antigua por `creada`) o la de última sesión más antigua; dentro de ella, la lista nunca hecha o con sesión más antigua (`listaId`; empate por `creada`). `motivo`: `"Todavía no has hecho X"`, `"Hoy ya hiciste X"`, `"Hace 1 día que no haces X"`, `"Hace N días que no haces X"`. Sin listas utilizables → `null`.
  - `historialConPlan(historial: Sesion[], days: Record<string,{done?:boolean}>, start: string, tipoDe: (i:number)=>string): Sesion[]` — añade (sin guardar) una sesión `origen:"plan"`, `listaId:null`, `lugar:"casa"` por cada día hecho: tipo `fuerza` → categoría `"Cuerpo completo"`; `camina` o `movil` → `"Cardio y movilidad"`; `descanso` se ignora; fecha = `start` + i días.

- [ ] **Step 1: Pruebas** (`hoy = "2026-11-25"`; listas A=Pierna `creada:1`, B=Pecho `creada:2`, ambas con ejercicios): historial vacío → A con motivo `"Todavía no has hecho Pierna"` (empate por `creada`); Pierna 20-nov y Pecho 24-nov → A, `diasDesde:5`, `"Hace 5 días que no haces Pierna"`; Pierna 24-nov → `"Hace 1 día que no haces Pierna"` si Pierna es la más antigua; Pierna hoy y Pecho hoy → `"Hoy ya hiciste Pierna"`; dos listas Pierna (casa hecha 21-nov, gimnasio hecha 23-nov), solo esa categoría → la de casa; `"pierna "` y `"Pierna"` cuentan como la misma categoría; sin listas → `null`; solo listas vacías → `null`; `historialConPlan("[]", {0:{done:true},1:{done:true},2:{}}, "2026-11-23", i=>["fuerza","camina","movil"][i])` → dos sesiones de plan: `"Cuerpo completo"` el 2026-11-23 y `"Cardio y movilidad"` el 2026-11-24. Ejecutar → FALLA.
- [ ] **Step 2: Implementar** → PASA.
- [ ] **Step 3: Commit** `git commit -am "Agregar recomendador e historial del plan"`.

---

### Task 9: Exportar e importar

**Files:**
- Create: `js/importar.js`, `tests/importar.test.js`

**Interfaces:**
- Produces:
  - `exportar(estado: Estado, hoy: string): { app:"rutina", version:1, exportado:string, listas:Lista[], propios:Ejercicio[], historial:Sesion[] }` (solo esas claves; nada del plan).
  - `validarArchivo(obj: unknown): { ok:true, datos:{listas,propios,historial} } | { ok:false, error:string }` — rechaza no objetos, `app` distinto, `version` distinta de 1 (error incluye `"versión"`) y campos con tipo equivocado.
  - `reemplazar(estado, datos, idsCatalogo: Set<string>): Estado` y `combinar(estado, datos, idsCatalogo): Estado` — devuelven un estado nuevo sin mutar el original y sin tocar `days`, `notes`, `weeks`, `level`, `start`, `alert`, `ajustes`, `sesionActiva`. Un propio importado cuyo id esté en `idsCatalogo` o choque con uno distinto existente recibe un id nuevo (`base`, `base-2`, `base-3`…) y se actualiza en las listas importadas; mismo id y mismo contenido no se duplica; ids de lista que chocan se renombran igual. Los nombres duplicados se conservan. `combinar` une el historial sin repetir (misma `fecha` y `listaId`).

- [ ] **Step 1: Pruebas:** `exportar` devuelve exactamente las claves `app, version, exportado, listas, propios, historial`; `validarArchivo(null)`, `validarArchivo({app:"otra",version:1})`, `validarArchivo({app:"rutina",version:2,…})` (error con `"versión"`) y `listas:"x"` devuelven `ok:false`; un archivo válido → `ok:true`; `combinar` con propio `u-banca` distinto al existente → id nuevo `u-banca-2` y la lista importada lo referencia; mismo contenido → no se duplica; propio importado con id de catálogo → renombrado también en `reemplazar`; historial duplicado no se repite; `estado.days`/`notes`/`level` quedan idénticos (`deepEqual`) y el estado de entrada no cambia. Ejecutar → FALLA.
- [ ] **Step 2: Implementar** → PASA.
- [ ] **Step 3: Commit** `git commit -am "Agregar exportar e importar listas y ejercicios propios"`.

---

### Task 10: Catálogo de ~150 ejercicios

**Files:**
- Create: `data/ejercicios.json`, `tests/catalogo-real.test.js`

**Interfaces:**
- Produces: `{ "version": 1, "ejercicios": Ejercicio[] }`. Reutiliza las 14 claves de `arte` existentes (`silla`, `pared`, `puente`, `talones`, `marcha`, `bisagra`, `birddog`, `camina`, `movil`, `flexion`, `inclinada`, `plancha`, `zancada`, `descanso`) y omite `arte` si ninguna encaja.

- [ ] **Step 1: Prueba** `tests/catalogo-real.test.js` que lee el JSON y exige: `validarCatalogo(...)` devuelve `[]`; ≥140 ejercicios; ≥55 de lugar `casa` y ≥55 de `gimnasio` (el resto `ambos`: core, cardio, movilidad); cada músculo principal (salvo `cuerpo-completo`) con ≥6 ejercicios; cada patrón excepto `cardio`, `movilidad`, `core-estatico`, `core-dinamico` y `cuerpo-completo` tiene ≥1 ejercicio de casa y ≥1 de gimnasio; ningún `id` empieza con `u-`; los ejercicios con `medida:"tiempo"` tienen `segundosDe(dosis) > 0`. Ejecutar → FALLA (archivo inexistente).
- [ ] **Step 2: Redactar el catálogo en lotes**, un commit por lote, en español, con `instrucciones` de 1–2 frases de técnica y seguridad, `dosis` realista y `equivalentes` bidireccionales: (a) pierna y glúteo; (b) empuje (pecho, hombro, tríceps); (c) tirón (espalda, bíceps); (d) core, cardio, movilidad y cuerpo completo. Los equivalentes deben coincidir con el patrón y el músculo (p. ej. press de banca ↔ flexiones; jalón al pecho ↔ remo con toalla/banda en casa).
- [ ] **Step 3:** Ejecutar `node --test tests/` → PASA; `node scripts/check-archivos.mjs` sin faltas (añadir `data/ejercicios.json` a `FILES` y `APP_FILES`).
- [ ] **Step 4: Commit final** `git commit -am "Agregar catálogo de ejercicios"`.

---

### Task 11: Estructura de la app, menú inferior y rutas

**Files:**
- Create: `js/vistas/` (carpeta, vacía hasta Task 12)
- Modify: `index.html` (envolver el plan actual en `<section id="vista-plan" data-vista="plan">`, añadir `<nav class="menu">` y secciones vacías `vista-hoy`, `vista-listas`, `vista-biblioteca`, `vista-ajustes`; estilos), `js/app.js` (router y carga), `manifest.webmanifest` (`"orientation": "any"`)

**Interfaces:**
- Produces: contrato de vistas, usado por las Tasks 12–15: cada módulo de `js/vistas/*.js` exporta `montar(contenedor: HTMLElement, ctx: Contexto): (() => void) | void` (la función devuelta limpia al salir) donde `Contexto = { almacen, indice: Map<string,Ejercicio>, catalogo: Ejercicio[], ir(ruta: string): void, hoy(): string, abrirTemporizador }`. `js/app.js` carga `data/ejercicios.json` (con mensaje y botón "Reintentar" si falla), crea el almacén, y muestra la vista según `location.hash` ∈ `#/hoy` (defecto), `#/listas`, `#/biblioteca`, `#/plan`, `#/ajustes`; navegar vuelve a montar la vista y respeta el botón atrás. `indice` combina catálogo y `propios` y se reconstruye al cambiar los propios.
- Menú inferior: Hoy, Listas, Biblioteca, Plan (cuatro botones con icono y texto, `aria-current="page"` en el activo). Ajustes se abre desde un botón de engranaje en la cabecera, fuera del menú.

- [ ] **Step 1:** Invocar la habilidad `impeccable` para diseñar el menú inferior, la cabecera y el estado visual de las vistas nuevas, reutilizando los colores, fuentes y radios de `:root`. Requisitos no negociables: menú fijo abajo con `padding-bottom: env(safe-area-inset-bottom)`, márgenes laterales con `env(safe-area-inset-left/right)` en horizontal, contenido con `padding-bottom` que incluye la altura del menú y el área segura, alturas con `dvh`, objetivos táctiles ≥44 px, toast y cronómetro por encima del menú.
- [ ] **Step 2:** Implementar el router en `js/app.js` mostrando solo la vista activa (`hidden` en las demás); `initPlan()` se llama una vez al arrancar. Cada vista sin implementar muestra un título y un texto "Próximamente" hasta sustituirse.
- [ ] **Step 3: Verificar** con el servidor local y el navegador integrado en 375×812, 768×1024, escritorio y horizontal (667×375): el menú queda fijo y no tapa contenido, no hay scroll horizontal, el botón atrás cambia de sección, la app abre en `#/hoy`, el plan funciona dentro de `#/plan` igual que antes (datos intactos), el cronómetro sigue visible sobre el menú, y la hoja de estilos contiene `env(safe-area-inset-bottom)`. Consola sin errores.
- [ ] **Step 4: Commit** `git commit -am "Agregar menú inferior, rutas y estructura de vistas"`.

---

### Task 12: Biblioteca y ejercicios propios

**Files:**
- Create: `js/vistas/biblioteca.js`

**Interfaces:**
- Consumes: `montar`/`Contexto` (Task 11); `validarCatalogo`'s vocabularios, `grupoDe` (Task 5); `indexar`.
- Produces: la vista Biblioteca. Funciones puras exportadas y probadas: `filtrar(ejercicios: Ejercicio[], f: { texto:string, grupo:string|null, lugar:"casa"|"gimnasio"|null, equipo:string|null }): Ejercicio[]` (texto sin distinguir mayúsculas ni acentos sobre `nombre`; `lugar` incluye `ambos`) y `nuevoIdPropio(nombre: string, usados: Set<string>): string` (`u-` + slug; `-2`, `-3` si ya existe).

- [ ] **Step 1: Pruebas** `tests/biblioteca.test.js`: `filtrar` por texto `"sentadilla"` coincide con `"Sentadilla goblet"` y con `"sentadilla"` sin acento; por `lugar:"casa"` incluye ejercicios `ambos`; combinación de filtros; `nuevoIdPropio("Press de banca", new Set())` → `"u-press-de-banca"`; con ese id usado → `"u-press-de-banca-2"`; nombre con acentos y símbolos → slug válido (`"Sentadilla búlgara!"` → `"u-sentadilla-bulgara"`). Ejecutar → FALLA; implementar → PASA.
- [ ] **Step 2:** Invocar `impeccable` y construir la vista: búsqueda, filtros (músculo/grupo, casa/gimnasio, equipo), lista de resultados, detalle de ejercicio (instrucciones, músculos, equipo, equivalentes) y botón "Agregar a una lista". Un ejercicio de la biblioteca no se edita; ofrece "Duplicar como propio".
- [ ] **Step 3:** Formulario de ejercicio propio (crear, editar, borrar) con todos los campos del tipo `Ejercicio` mediante selectores de los vocabularios cerrados; `propio:true`, id con `nuevoIdPropio`; `equivalentes` opcional (elegir del otro lugar). Al borrar: avisar "Está en N listas", confirmar, quitarlo de esas listas y de `sesionActiva` si aparece. Guardar con `almacen.guardar()` y reconstruir `indice`.
- [ ] **Step 4: Verificar** en el navegador: buscar, filtrar, crear un propio, verlo en resultados con marca "propio", editarlo, borrarlo con aviso, recargar y comprobar que persiste; consola sin errores; viewports de la Task 11.
- [ ] **Step 5: Commit** `git commit -am "Agregar biblioteca y ejercicios propios"`.

---

### Task 13: Listas

**Files:**
- Create: `js/vistas/listas.js`

**Interfaces:**
- Consumes: `ordenarEjercicios` (Task 6), `montar`/`Contexto`.
- Produces: la vista Listas. Funciones puras exportadas y probadas: `crearLista(datos:{nombre:string,categoria:string,lugar:string}, usados:Set<string>, ahora:number): Lista` (`ordenAuto:true`, `ejercicios:[]`, id `l-` + slug único) y `ejerciciosVisibles(lista: Lista, indice): string[]` (ids existentes, en orden automático si `lista.ordenAuto` o tal cual si no).

- [ ] **Step 1: Pruebas** `tests/listas.test.js`: `crearLista({nombre:"Pierna casa",categoria:"Pierna",lugar:"casa"}, new Set(), 100)` → `{id:"l-pierna-casa", ordenAuto:true, ejercicios:[], creada:100, …}`; id repetido → `l-pierna-casa-2`; `ejerciciosVisibles` con un id borrado lo omite; con `ordenAuto:false` respeta el orden; con `ordenAuto:true` aplica `ordenarEjercicios`. Ejecutar → FALLA; implementar → PASA.
- [ ] **Step 2:** Invocar `impeccable` y construir: lista de listas agrupadas por categoría, crear/editar/borrar (confirmación), categoría con sugerencias (Pierna, Pecho, Espalda, Hombro y brazos, Cuerpo completo, Core, Cardio y movilidad) y texto libre, lugar (casa/gimnasio/ambos), agregar ejercicios desde la biblioteca (selector con búsqueda y los mismos filtros), quitar, reordenar a mano (botones subir/bajar, accesibles por teclado; al reordenar `ordenAuto` pasa a `false`) y botón "Ordenar automáticamente" (`ordenAuto:true`). Estado vacío con botón "Crear mi primera lista".
- [ ] **Step 3: Verificar** en el navegador: crear una lista, agregar 5 ejercicios de distinto tipo, ver el orden automático, reordenar a mano, volver a automático, borrar un ejercicio propio incluido en la lista y comprobar que la lista sigue abriéndose; recargar y comprobar persistencia; consola sin errores.
- [ ] **Step 4: Commit** `git commit -am "Agregar listas propias con categoría y orden"`.

---

### Task 14: Hoy y sesión guiada

**Files:**
- Create: `js/vistas/hoy.js`, `tests/hoy.test.js`
- Modify: `js/plan.js` (exportar `tipoDePlan`)

**Interfaces:**
- Consumes: `recomendar`, `historialConPlan` (Task 8), `adaptarALugar`, `alternativas` (Task 7), `ordenarEjercicios`/`ejerciciosVisibles` (Tasks 6, 13), `abrirTemporizador`, `segundosDe` (Task 4), `montar`/`Contexto`. El tipo de cada día del plan sale de `plan(i).type`, que `plan.js` debe exportar como `tipoDePlan(i: number): string`.
- Produces: la vista Hoy. Funciones puras exportadas y probadas: `iniciarSesion(lista: Lista, lugar, indice, hoy: string): SesionActiva` (orden = `ejerciciosVisibles`, sin sustituciones ni hechos) y `terminarSesion(sesion: SesionActiva, lista: Lista, hoy: string): Sesion | null` (devuelve `null` si no hay ningún ejercicio hecho; si no, `{fecha:hoy, listaId, categoria:lista.categoria, lugar, hechos:[ids realmente usados y marcados], origen:"lista"}`).

- [ ] **Step 1: Pruebas** `tests/hoy.test.js`: `iniciarSesion` conserva el orden de `ejerciciosVisibles` e ignora ids inexistentes; `terminarSesion` sin hechos → `null`; con dos hechos → sesión con esos dos ids, categoría y lugar correctos; los ids de `hechos` son los **usados** (tras sustitución), no los originales. Ejecutar → FALLA; implementar → PASA.
- [ ] **Step 2:** Invocar `impeccable` y construir Hoy: tarjeta con la lista recomendada y el motivo (`recomendar` sobre `historial`, o sobre `historialConPlan(...)` cuando `ajustes.planYListas === "juntos"`), selector "Estoy en: Casa | Gimnasio" (guarda `ajustes.lugar`), otras listas para elegir, y botón "Empezar". Estado vacío sin listas: texto y botón que lleva a `#/listas`. Si hay `sesionActiva`, mostrar "Continuar sesión" en lugar de la recomendación; si su lista fue borrada, descartarla sin error.
- [ ] **Step 3:** Pantalla de sesión: ejercicios en orden, cada uno con su ficha (nombre, dosis, instrucciones, arte), botón de "hecho" y, si `medida` es `tiempo`, botón de cronómetro con `segundosDe(dosis)`; los adaptados muestran "Sustituye a X" y un botón "Cambiar" con `alternativas`; los `sinEquivalente` muestran un aviso. El progreso se guarda en `sesionActiva` tras cada cambio. "Terminar" llama `terminarSesion`, añade la sesión a `historial`, limpia `sesionActiva` y vuelve a Hoy con un mensaje; con 0 hechos pregunta si descartar. Añadir `export function tipoDePlan` en `plan.js`.
- [ ] **Step 4: Verificar** en el navegador: sin listas → estado vacío; con listas, recomienda la nunca hecha; cambiar a "Gimnasio" con una lista de casa muestra sustituciones; cambiar una sustitución; marcar, cerrar la pestaña, reabrir y continuar la sesión; terminar y ver que la recomendación cambia; cronómetro en un ejercicio de tiempo; consola sin errores; viewports de la Task 11.
- [ ] **Step 5: Commit** `git commit -am "Agregar pantalla Hoy y sesión guiada"`.

---

### Task 15: Ajustes, respaldo, README y publicación

**Files:**
- Create: `js/vistas/ajustes.js`
- Modify: `README.md`, `sw.js` (`VERSION`), `index.html` (título y descripción)

**Interfaces:**
- Consumes: `exportar`, `validarArchivo`, `reemplazar`, `combinar` (Task 9), `montar`/`Contexto`.

- [ ] **Step 1:** Vista Ajustes (invocar `impeccable` para el diseño): selector "Plan y listas: separados / juntos" (`ajustes.planYListas`, no borra nada); "Exportar respaldo" (descarga `rutina-respaldo-YYYY-MM-DD.json`); "Importar respaldo" con selector de archivo, `validarArchivo`, elección **Reemplazar** o **Combinar**, confirmación y resumen ("N listas, M ejercicios propios"); un archivo inválido muestra el motivo y no cambia nada; dos botones de borrado con doble toque de confirmación como el actual: "Borrar avance del plan" y "Borrar listas y ejercicios propios".
- [ ] **Step 2: Verificar** en el navegador: exportar, borrar listas, importar con Reemplazar y recuperar todo; importar con Combinar dos veces no duplica; importar un archivo corrupto (texto cualquiera) no cambia datos; cambiar a "juntos", completar un día del plan y ver el cambio en la recomendación de Hoy; borrar el avance del plan no toca las listas y viceversa.
- [ ] **Step 3: Publicación:** subir `VERSION` a `rutina-v8` en `sw.js`; actualizar `<title>` y descripciones del `index.html` y del manifiesto para mencionar listas y biblioteca; actualizar `README.md` (qué hace ahora, estructura de carpetas, cómo agregar ejercicios al catálogo y correr `node --test tests/`, y el paso de publicación con `node scripts/check-archivos.mjs`).
- [ ] **Step 4: Verificación final:** `node --test tests/` y `node scripts/check-archivos.mjs` pasan; con el servidor local, instalar el service worker, activar modo sin conexión y comprobar que las cinco vistas cargan; recorrer el flujo completo (crear propio → crear lista → Hoy → sesión → terminar) en 375×812 y 1280×800; datos antiguos de `rutina4sem.v1` intactos.
- [ ] **Step 5: Commit** `git commit -am "Agregar ajustes, respaldo y documentación"`.
