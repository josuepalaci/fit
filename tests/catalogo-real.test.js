import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validarCatalogo, indexar, MUSCULOS, PATRONES } from "../js/catalogo.js";
import { ajustarNivel, NUMERO_DE_NIVEL } from "../js/niveles.js";
import { segundosDe } from "../js/temporizador.js";

const leer = () => JSON.parse(readFileSync(new URL("../data/ejercicios.json", import.meta.url), "utf8"));
const de = (lugar) => leer().ejercicios.filter((e) => e.lugar === lugar);

test("catálogo real: versión y validación sin errores", () => {
  const c = leer();
  assert.equal(c.version, 1);
  assert.deepEqual(validarCatalogo(c.ejercicios), []);
});
test("catálogo real: tamaño total y por lugar", () => {
  assert.ok(leer().ejercicios.length >= 140, "total");
  assert.ok(de("casa").length >= 55, "casa");
  assert.ok(de("gimnasio").length >= 55, "gimnasio");
});
test("catálogo real: al menos 6 ejercicios por músculo principal", () => {
  const es = leer().ejercicios;
  for (const m of MUSCULOS.filter((m) => m !== "cuerpo-completo")) {
    const n = es.filter((e) => e.musculos.principal === m).length;
    assert.ok(n >= 6, `${m}: ${n}`);
  }
});
test("catálogo real: cada patrón de fuerza existe en casa y en gimnasio", () => {
  const libres = ["cardio", "movilidad", "core-estatico", "core-dinamico", "cuerpo-completo"];
  for (const p of PATRONES.filter((p) => !libres.includes(p))) {
    assert.ok(de("casa").some((e) => e.patron === p), `${p} sin casa`);
    assert.ok(de("gimnasio").some((e) => e.patron === p), `${p} sin gimnasio`);
  }
});
test("catálogo real: ningún id usa el prefijo de ejercicios propios", () => {
  assert.deepEqual(leer().ejercicios.filter((e) => e.id.startsWith("u-")).map((e) => e.id), []);
});
test("catálogo real: las dosis por tiempo se pueden cronometrar", () => {
  const malos = leer().ejercicios.filter((e) => e.medida === "tiempo" && !(segundosDe(e.dosis) > 0));
  assert.deepEqual(malos.map((e) => `${e.id}: ${e.dosis}`), []);
});
test("catálogo real: casa y ambos solo piden equipo que suele haber en casa", () => {
  const permitido = {
    casa: ["silla", "toalla", "mochila", "colchoneta", "botellas", "bolsas con peso", "escalón", "mesa", "banda elástica", "mancuernas"],
    ambos: ["silla", "toalla", "colchoneta"],
  };
  const malos = leer().ejercicios.flatMap((e) =>
    e.equipo.filter((q) => permitido[e.lugar] && !permitido[e.lugar].includes(q)).map((q) => `${e.id} (${e.lugar}): ${q}`));
  assert.deepEqual(malos, []);
});

const FAMILIAS_DEL_PLAN = {
  sentadilla: { "sentadilla-silla": 1, "sentadilla-peso-corporal": 2, "sentadilla-mochila": 3 },
  empuje: { "flexiones-pared": 1, "flexiones-inclinadas": 2, flexiones: 3 },
  puente: { "puente-gluteos": 1, "puente-gluteos-pausa": 2, "puente-una-pierna": 3 },
  zancada: { "zancada-atras-apoyo": 1, "sentadilla-dividida": 2, "sentadilla-bulgara-silla": 3 },
  talones: { "elevacion-talones": 1, "elevacion-talones-escalon": 3 },
  bisagra: { "bisagra-cadera": 1, "peso-muerto-mochila": 2, "peso-muerto-mochila-pausa": 3 },
  "bisagra-gimnasio": { "pull-through-polea": 1, "peso-muerto-barra": 2 },
  "bird-dog": { "bird-dog-apoyo": 1, "bird-dog": 2, "bird-dog-codo-rodilla": 3 },
  plancha: { "plancha-rodillas": 1, plancha: 2 },
};
test("catálogo real: familias del plan con sus niveles", () => {
  const indice = indexar(leer().ejercicios);
  for (const [familia, miembros] of Object.entries(FAMILIAS_DEL_PLAN))
    for (const [id, nivel] of Object.entries(miembros)) {
      const e = indice.get(id);
      assert.ok(e, `${id} no existe`);
      assert.equal(e.familia, familia, `${id}: familia`);
      assert.equal(e.nivel, nivel, `${id}: nivel`);
    }
});
test("catálogo real: ejercicios nuevos del plan", () => {
  const indice = indexar(leer().ejercicios);
  for (const id of ["puente-gluteos-pausa", "peso-muerto-mochila-pausa", "bird-dog-apoyo", "bird-dog-codo-rodilla", "vuelta-calma"])
    assert.ok(indice.get(id)?.instrucciones, id);
  const calma = indice.get("vuelta-calma");
  assert.equal(calma.tipo, "cardio");
  assert.equal(calma.lugar, "ambos");
  assert.equal(calma.dosis, "2–3 min");
  assert.equal(calma.familia, undefined);
});
test("catálogo real: al menos 24 familias, cada una con 2 o más miembros", () => {
  const conteo = new Map();
  for (const e of leer().ejercicios) if (e.familia) conteo.set(e.familia, (conteo.get(e.familia) || 0) + 1);
  assert.ok(conteo.size >= 24, `familias: ${conteo.size}`);
  assert.deepEqual([...conteo].filter(([, n]) => n < 2).map(([f]) => f), []);
});
test("catálogo real: ajustar el nivel conserva lugar, patrón y músculo principal", () => {
  const es = leer().ejercicios;
  const indice = indexar(es);
  for (const e of es.filter((e) => e.familia))
    for (const nivel of Object.keys(NUMERO_DE_NIVEL)) {
      const o = indice.get(ajustarNivel(e.id, nivel, indice));
      assert.equal(o.familia, e.familia, `${e.id} → ${o.id}`);
      assert.equal(o.lugar, e.lugar, `${e.id} → ${o.id}: lugar`);
      assert.equal(o.patron, e.patron, `${e.id} → ${o.id}: patrón`);
      assert.equal(o.musculos.principal, e.musculos.principal, `${e.id} → ${o.id}: músculo`);
    }
});
test("catálogo real: flexiones contra la pared en intermedio pasan a inclinadas", () => {
  const indice = indexar(leer().ejercicios);
  assert.equal(ajustarNivel("flexiones-pared", "intermedio", indice), "flexiones-inclinadas");
});
test("catálogo real: la marcha en el sitio sirve en casa y en el gimnasio", () => {
  const indice = indexar(leer().ejercicios);
  assert.equal(indice.get("marcha-en-sitio").lugar, "ambos");
  assert.deepEqual(indice.get("marcha-en-sitio").equipo, []);
});
