import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validarCatalogo, MUSCULOS, PATRONES } from "../js/catalogo.js";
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
