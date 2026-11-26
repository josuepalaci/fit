/* Contenido real del plan: cada lista × nivel × lugar × semana, con el catálogo real. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { indexar } from "../js/catalogo.js";
import { LISTAS_PLAN } from "../js/semilla.js";
import { rutinaBase } from "../js/agenda.js";
import { parsearDosis } from "../js/dosis.js";
import { segundosDe } from "../js/temporizador.js";
import { NIVEL_INFO } from "../js/planContenido.js";
import { iniciarSesion, filasDeSesion, filasCalentamiento, dosisDeFila, segundosDeFila, nombreDeFila, consejoDeFila } from "../js/vistas/hoy/logica.js";

const catalogo = JSON.parse(readFileSync(new URL("../data/ejercicios.json", import.meta.url), "utf8")).ejercicios;
const indice = indexar(catalogo);
const lista = (id) => LISTAS_PLAN.find((l) => l.id === id);
const NIVELES = ["principiante", "intermedio", "experto"];
const LUGARES = ["casa", "gimnasio"];
const SEMANAS = [0, 1, 2, 3, 4];
const SLOTS = [0, 1, 2, 3]; // Fuerza A, Caminata, Movilidad, Fuerza B
const NO_EN_CALENTAMIENTO = ["barra", "máquina", "polea"];
const equipo = (id) => indice.get(id).equipo || [];
const minutosMax = (d) => {
  const m = /(\d+)(?:\s*[–-]\s*(\d+))?\s*min\b/.exec(d);
  return m ? +(m[2] || m[1]) : 0;
};

/* Todo lo que se mostraría: [{ donde, lugar, nivel, semana, lista, id, usar, dosis, segs }] */
function volcar() {
  const filas = [];
  const cal = lista("plan-calentamiento");
  for (const lugar of LUGARES) for (const nivel of NIVELES) for (const semana of SEMANAS) {
    for (const slot of SLOTS) {
      const r = rutinaBase(semana, slot);
      const l = lista(r.listaId);
      const fuerza = r.tipo.startsWith("fuerza");
      const s = iniciarSesion(l, { lugar, nivel, indice, hoy: "2026-11-23", rutina: r, calentamiento: fuerza ? cal : null });
      for (const f of filasDeSesion(s, l, indice))
        filas.push({ donde: l.id, lugar, nivel, semana, id: f.id, usar: f.usar, dosis: dosisDeFila(f, s, l, indice), segs: segundosDeFila(f, s, l, indice) });
      if (fuerza) for (const f of filasCalentamiento(s, cal, indice))
        filas.push({ donde: "plan-calentamiento", lugar, nivel, semana, id: f.id, usar: f.usar, dosis: dosisDeFila(f, s, cal, indice), segs: segundosDeFila(f, s, cal, indice) });
    }
    const m = lista("plan-minima");
    const sm = iniciarSesion(m, { lugar, nivel, indice, hoy: "2026-11-23", rutina: rutinaBase(semana, 0), minima: true });
    for (const f of filasDeSesion(sm, m, indice))
      filas.push({ donde: "plan-minima", lugar, nivel, semana, id: f.id, usar: f.usar, dosis: dosisDeFila(f, sm, m, indice), segs: segundosDeFila(f, sm, m, indice) });
  }
  return filas;
}
const FILAS = volcar();
const tx = (f) => `${f.donde} ${f.lugar}/${f.nivel}/s${f.semana + 1}: ${f.usar} (${f.dosis})`;

test("contenido: el calentamiento y la mínima no usan barra, máquinas, poleas ni cinta", () => {
  const malos = FILAS.filter((f) => (f.donde === "plan-calentamiento" || f.donde === "plan-minima") &&
    equipo(f.usar).some((q) => NO_EN_CALENTAMIENTO.includes(q)));
  assert.deepEqual(malos.map(tx), []);
});

test("contenido: el calentamiento es igual en casa y en el gimnasio, y nunca con carga", () => {
  const cal = FILAS.filter((f) => f.donde === "plan-calentamiento");
  for (const f of cal) {
    const otro = cal.find((g) => g.nivel === f.nivel && g.semana === f.semana && g.id === f.id && g.lugar !== f.lugar);
    assert.equal(otro.usar, f.usar, tx(f));
    assert.equal(otro.dosis, f.dosis, tx(f));
  }
  const exp = cal.filter((f) => f.nivel === "experto").map((f) => f.usar);
  assert.ok(!exp.includes("sentadilla-mochila"), "experto sin carga");
  assert.ok(cal.some((f) => f.nivel === "principiante" && f.usar === "sentadilla-silla"), "principiante con la más fácil");
});

test("contenido: el calentamiento es de una serie o un tiempo corto, y su cronómetro usa esa dosis", () => {
  const malos = FILAS.filter((f) => f.donde === "plan-calentamiento").filter((f) => {
    const { series } = parsearDosis(f.dosis);
    if (series !== null) return series !== 1;
    return !(segundosDe(f.dosis) > 0 && segundosDe(f.dosis) <= 120);
  });
  assert.deepEqual(malos.map(tx), []);
  for (const f of FILAS.filter((f) => f.donde === "plan-calentamiento" && indice.get(f.usar).medida === "tiempo"))
    assert.equal(f.segs, segundosDe(f.dosis), tx(f));
  const de = (id) => FILAS.find((f) => f.donde === "plan-calentamiento" && f.id === id && f.nivel === "intermedio").dosis;
  assert.deepEqual(["marcha-en-sitio", "circulos-hombros", "circulos-cadera", "sentadilla-peso-corporal"].map(de), ["1–2 min", "30 s", "30 s", "1×6–8"]);
  const silla = FILAS.find((f) => f.donde === "plan-calentamiento" && f.usar === "sentadilla-silla");
  assert.equal(parsearDosis(silla.dosis).series, 1);
});

test("contenido: la versión mínima muestra sus dosis en casa y en el gimnasio", () => {
  const m = lista("plan-minima");
  const malos = FILAS.filter((f) => f.donde === "plan-minima" && (f.usar !== f.id || f.dosis !== m.dosis[f.id]));
  assert.deepEqual(malos.map(tx), []);
  assert.equal(FILAS.filter((f) => f.donde === "plan-minima").length, LUGARES.length * NIVELES.length * SEMANAS.length * 3);
});

test("contenido: ninguna dosis de más de 5 min en calentamiento, mínima ni Fuerza", () => {
  const malos = FILAS.filter((f) => ["plan-calentamiento", "plan-minima", "plan-fuerza-a", "plan-fuerza-b"].includes(f.donde) && minutosMax(f.dosis) > 5);
  assert.deepEqual(malos.map(tx), []);
  const marchaB = FILAS.find((f) => f.donde === "plan-fuerza-b" && f.id === "marcha-en-sitio");
  assert.equal(marchaB.dosis, "30–45 s");
  const marchaMov = FILAS.filter((f) => f.donde === "plan-movilidad" && f.id === "marcha-en-sitio");
  assert.ok(marchaMov.every((f) => f.usar === "marcha-en-sitio" && f.dosis === "2–3 min"), "movilidad");
});

test("contenido: la marcha en el sitio nunca se cambia por la cinta", () => {
  assert.deepEqual(FILAS.filter((f) => f.id === "marcha-en-sitio" && f.usar !== "marcha-en-sitio").map(tx), []);
});

test("contenido: principiante no usa barra en ninguna lista del plan", () => {
  const malos = FILAS.filter((f) => f.nivel === "principiante" && equipo(f.usar).includes("barra"));
  assert.deepEqual(malos.map(tx), []);
  const pmB = FILAS.find((f) => f.donde === "plan-fuerza-b" && f.id === "peso-muerto-mochila" && f.lugar === "gimnasio" && f.nivel === "principiante");
  assert.equal(indice.get(pmB.usar).patron, "bisagra");
  assert.equal(indice.get(pmB.usar).musculos.principal, "gluteo");
});

test("contenido: la caminata muestra el nombre y el consejo del nivel", () => {
  const l = lista("plan-caminata");
  for (const lugar of LUGARES) for (const nivel of NIVELES) {
    const s = iniciarSesion(l, { lugar, nivel, indice, hoy: "2026-11-23", rutina: rutinaBase(0, 1) });
    const [cam, calma] = filasDeSesion(s, l, indice);
    assert.equal(nombreDeFila(cam, s, l, indice), NIVEL_INFO[nivel].nombreCaminata);
    assert.equal(consejoDeFila(cam, s, l, indice), NIVEL_INFO[nivel].consejoCaminata);
    assert.equal(nombreDeFila(calma, s, l, indice), indice.get("vuelta-calma").nombre);
    assert.equal(consejoDeFila(calma, s, l, indice), "");
  }
  // fuera de la rutina del plan, el nombre del catálogo
  const libre = iniciarSesion(l, { lugar: "casa", nivel: "experto", indice, hoy: "2026-11-23" });
  const f = filasDeSesion(libre, l, indice)[0];
  assert.equal(nombreDeFila(f, libre, l, indice), indice.get("caminata").nombre);
  assert.equal(consejoDeFila(f, libre, l, indice), "");
});
