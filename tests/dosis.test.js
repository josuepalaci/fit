import { test } from "node:test";
import assert from "node:assert/strict";
import { parsearDosis, conSeries, dosisPara } from "../js/dosis.js";

const libre = { id: "l1" };
const plan = { id: "plan-fuerza-a", grupo: "plan" };
const pedir = (dosis, extra = {}) => dosisPara({ ejercicio: { id: "a", dosis }, lista: libre, idOriginal: "a", usar: "a", nivel: "intermedio", ...extra });
const caminata = (extra) => pedir("20–30 min", { idOriginal: "caminata", usar: "caminata", lista: plan, ...extra });

test("parsearDosis separa las series del resto", () => {
  assert.deepEqual(parsearDosis("3×10"), { series: 3, resto: "10" });
  assert.deepEqual(parsearDosis("3×20–40 s"), { series: 3, resto: "20–40 s" });
  assert.deepEqual(parsearDosis("3×12 por lado"), { series: 3, resto: "12 por lado" });
  assert.deepEqual(parsearDosis("20–30 min"), { series: null, resto: "20–30 min" });
});

test("parsearDosis acepta x minúscula y espacios escritos por el usuario", () => {
  assert.deepEqual(parsearDosis("3x10"), { series: 3, resto: "10" });
  assert.deepEqual(parsearDosis(" 4 x 8 por lado "), { series: 4, resto: "8 por lado" });
  assert.deepEqual(parsearDosis("máximo posible"), { series: null, resto: "máximo posible" });
});

test("conSeries cambia solo las dosis con series", () => {
  assert.equal(conSeries("3×20–40 s", 2), "2×20–40 s");
  assert.equal(conSeries("3x10", 1), "1×10");
  assert.equal(conSeries("20–30 min", 2), "20–30 min");
});

test("lista libre: el nivel mueve una serie", () => {
  assert.equal(pedir("3×10", { nivel: "principiante" }), "2×10");
  assert.equal(pedir("3×10", { nivel: "intermedio" }), "3×10");
  assert.equal(pedir("3×10", { nivel: "experto" }), "4×10");
  assert.equal(pedir("1×10", { nivel: "principiante" }), "1×10");
  assert.equal(pedir("3x10", { nivel: "experto" }), "4×10");
});

test("una dosis continua no cambia por las series", () => {
  for (const nivel of ["principiante", "intermedio", "experto"]) assert.equal(pedir("20–30 min", { nivel }), "20–30 min");
  assert.equal(pedir("20–30 min", { lista: plan, seriesSemana: 2 }), "20–30 min");
});

test("la dosis editada en la lista gana si se hace el ejercicio original", () => {
  const lista = { ...plan, dosis: { a: "5×5" } };
  assert.equal(pedir("3×10", { lista, nivel: "experto", seriesSemana: 1 }), "5×5");
  assert.equal(pedir("3×10", { lista: { ...libre, dosis: { a: "5×5" } }, nivel: "experto" }), "5×5");
  assert.equal(caminata({ lista: { ...plan, dosis: { caminata: "45 min" } }, minutosSemana: "8–10 min" }), "45 min");
});

test("la dosis editada se ignora si se usa otro ejercicio", () => {
  const lista = { ...libre, dosis: { a: "5×5" } };
  assert.equal(pedir("3×10", { lista, usar: "b", nivel: "experto" }), "4×10");
});

test("los minutos de la semana solo aplican a la caminata", () => {
  assert.equal(caminata({ minutosSemana: "8–10 min", seriesSemana: 2 }), "8–10 min");
  assert.equal(caminata({}), "20–30 min");
  assert.equal(pedir("3×10", { lista: plan, minutosSemana: "8–10 min" }), "3×10");
});

test("las series de la semana mandan sobre el nivel", () => {
  assert.equal(pedir("3×10", { lista: plan, nivel: "experto", seriesSemana: 1 }), "1×10");
  assert.equal(pedir("3×10", { nivel: "principiante", seriesSemana: 3 }), "3×10");
});

test("lista del plan sin series de semana usa el catálogo", () => {
  for (const nivel of ["principiante", "experto"]) assert.equal(pedir("3×10", { lista: plan, nivel }), "3×10");
});

test("no modifica las entradas", () => {
  const entrada = Object.freeze({ ejercicio: Object.freeze({ dosis: "3×10" }), lista: Object.freeze({ dosis: Object.freeze({}) }), idOriginal: "a", usar: "a", nivel: "experto" });
  assert.equal(dosisPara(entrada), "4×10");
});
