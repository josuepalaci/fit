import { test } from "node:test";
import assert from "node:assert/strict";
import { indexar } from "../js/catalogo.js";
import { adaptarALugar, alternativas } from "../js/adaptar.js";

const ej = (id, lugar, patron, tipo, equivalentes = []) => ({ id, nombre: id, musculos: { principal: "cuadriceps", secundarios: [] }, tipo, lugar, equipo: [], patron, equivalentes, medida: "reps", dosis: "3x10", instrucciones: "x" });
const indice = indexar([
  ej("sentadilla-goblet", "gimnasio", "sentadilla", "compuesto", ["sentadilla-silla"]),
  ej("sentadilla-silla", "casa", "sentadilla", "compuesto", ["sentadilla-goblet"]),
  ej("sentadilla-bulgara-casa", "casa", "sentadilla", "compuesto"),
  ej("plancha", "ambos", "core-estatico", "core"),
  ej("prensa", "gimnasio", "sentadilla", "compuesto"),
  ej("multi", "gimnasio", "zancada", "compuesto", ["zanc-aisl", "zanc-comp"]),
  ej("zanc-aisl", "casa", "zancada", "aislamiento"),
  ej("zanc-comp", "casa", "zancada", "compuesto"),
]);

test("adapta a casa y conserva los ambos", () => {
  assert.deepEqual(adaptarALugar(["sentadilla-goblet", "plancha"], "casa", indice), [
    { id: "sentadilla-goblet", usar: "sentadilla-silla", cambiado: true, sinEquivalente: false },
    { id: "plancha", usar: "plancha", cambiado: false, sinEquivalente: false },
  ]);
});
test("sin equivalentes se conserva y se marca", () => {
  assert.deepEqual(adaptarALugar(["prensa"], "casa", indice), [{ id: "prensa", usar: "prensa", cambiado: false, sinEquivalente: true }]);
});
test("la sustitución manual gana al equivalente", () => {
  const r = adaptarALugar(["sentadilla-goblet"], "casa", indice, { "sentadilla-goblet": "sentadilla-bulgara-casa" });
  assert.equal(r[0].usar, "sentadilla-bulgara-casa");
  assert.equal(r[0].cambiado, true);
});
test("sustitución con id inexistente se ignora", () => {
  const r = adaptarALugar(["sentadilla-goblet"], "casa", indice, { "sentadilla-goblet": "nada" });
  assert.equal(r[0].usar, "sentadilla-silla");
});
test("en gimnasio un ejercicio de casa se adapta", () => {
  assert.deepEqual(adaptarALugar(["sentadilla-silla"], "gimnasio", indice), [
    { id: "sentadilla-silla", usar: "sentadilla-goblet", cambiado: true, sinEquivalente: false },
  ]);
});
test("prefiere el equivalente del mismo tipo", () => {
  assert.equal(adaptarALugar(["multi"], "casa", indice)[0].usar, "zanc-comp");
});
test("descarta ids inexistentes y no muta", () => {
  const ids = ["nada", "plancha"]; const sus = { plancha: "x" };
  const r = adaptarALugar(ids, "casa", indice, sus);
  assert.deepEqual(r.map((x) => x.id), ["plancha"]);
  assert.deepEqual(ids, ["nada", "plancha"]);
  assert.deepEqual(sus, { plancha: "x" });
});
test("alternativas: mismo patrón y lugar, equivalentes primero", () => {
  assert.deepEqual(alternativas("sentadilla-goblet", "casa", indice), ["sentadilla-silla", "sentadilla-bulgara-casa"]);
});
test("alternativas de id inexistente", () => assert.deepEqual(alternativas("nada", "casa", indice), []));
