import { test } from "node:test";
import assert from "node:assert/strict";
import { indexar } from "../js/catalogo.js";
import { ordenarEjercicios } from "../js/ordenador.js";

const ej = (id, tipo, principal) => ({ id, nombre: id, musculos: { principal, secundarios: [] }, tipo, lugar: "ambos", equipo: [], patron: "x", equivalentes: [], medida: "reps", dosis: "3x10", instrucciones: "x" });
const indice = indexar([
  ej("curl", "aislamiento", "biceps"),
  ej("sentadilla", "compuesto", "cuadriceps"),
  ej("sent1", "compuesto", "cuadriceps"),
  ej("sent2", "compuesto", "cuadriceps"),
  ej("puente", "compuesto", "gluteo"),
  ej("plancha", "core", "core"),
  ej("press", "compuesto", "pecho"),
  ej("movilidad", "movilidad", "cuerpo-completo"),
  ej("remo", "compuesto", "espalda"),
  ej("cardio", "cardio", "cuerpo-completo"),
]);

test("ordena por bloque de tipo y por grupo", () => {
  const r = ordenarEjercicios(["curl", "sentadilla", "plancha", "press", "movilidad", "remo", "cardio"], indice);
  assert.deepEqual(r, ["movilidad", "sentadilla", "remo", "press", "curl", "plancha", "cardio"]);
});
test("separa vecinos con el mismo músculo principal dentro del grupo", () => {
  assert.deepEqual(ordenarEjercicios(["sent1", "sent2", "puente", "press"], indice), ["sent1", "puente", "sent2", "press"]);
});
test("descarta ids inexistentes", () => assert.deepEqual(ordenarEjercicios(["nada", "press"], indice), ["press"]));
test("lista vacía", () => assert.deepEqual(ordenarEjercicios([], indice), []));
test("no muta la entrada", () => {
  const e = ["curl", "press", "sentadilla"]; const copia = [...e];
  ordenarEjercicios(e, indice);
  assert.deepEqual(e, copia);
});
