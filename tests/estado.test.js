import { test } from "node:test";
import assert from "node:assert/strict";
import { CLAVE, normalizarEstado, crearAlmacen } from "../js/estado.js";

const D = "2026-11-23";
const AJ = { planYListas: "separados", lugar: "casa" };

test("conserva campos legados y agrega los nuevos", () => {
  const e = normalizarEstado({ start: D, days: { 0: { done: true } }, notes: { 0: "hola" }, weeks: 8, level: "experto", alert: false }, D);
  assert.deepEqual(e, { start: D, days: { 0: { done: true } }, notes: { 0: "hola" }, weeks: 8, level: "experto", alert: false, listas: [], propios: [], historial: [], sesionActiva: null, ajustes: AJ });
});

test("basura produce los valores por defecto", () => {
  const e = normalizarEstado("basura", D);
  assert.equal(e.weeks, 4);
  assert.equal(e.level, "principiante");
  assert.equal(e.alert, true);
  assert.equal(e.start, D);
});

test("acota weeks y conserva campos desconocidos", () => {
  assert.equal(normalizarEstado({ weeks: 99 }, D).weeks, 52);
  assert.equal(normalizarEstado({ weeks: 1 }, D).weeks, 4);
  assert.equal(normalizarEstado({ foo: 1 }, D).foo, 1);
});

test("limpia listas, propios, historial y ajustes invalidos", () => {
  const e = normalizarEstado({ listas: "x", historial: 5, propios: {} }, D);
  assert.deepEqual([e.listas, e.historial, e.propios], [[], [], []]);
  assert.deepEqual(normalizarEstado({ listas: [{ nombre: "sin id" }] }, D).listas, []);
  assert.equal(normalizarEstado({ ajustes: { planYListas: "otro" } }, D).ajustes.planYListas, "separados");
});

test("almacen: guardar no lanza si setItem falla", () => {
  const a = crearAlmacen({ getItem: () => null, setItem() { throw new Error("lleno"); } }, D);
  assert.equal(a.guardar(), false);
});

test("almacen: JSON roto abre con defectos y guardar/reabrir conserva datos", () => {
  const roto = crearAlmacen({ getItem: () => "{roto", setItem() {} }, D);
  assert.equal(roto.estado.weeks, 4);
  const mem = {};
  const st = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = v; } };
  const a = crearAlmacen(st, D);
  a.estado.notes[3] = "x";
  assert.equal(a.guardar(), true);
  assert.ok(CLAVE in mem);
  assert.deepEqual(crearAlmacen(st, D).estado, a.estado);
});

test("ajustes: juntos se conserva, unidos se corrige", () => {
  assert.equal(normalizarEstado({ ajustes: { planYListas: "juntos" } }, D).ajustes.planYListas, "juntos");
  assert.equal(normalizarEstado({ ajustes: { planYListas: "unidos" } }, D).ajustes.planYListas, "separados");
});

test("ajustes: lugar solo casa o gimnasio", () => {
  assert.equal(normalizarEstado({ ajustes: { lugar: "playa" } }, D).ajustes.lugar, "casa");
  assert.equal(normalizarEstado({ ajustes: { lugar: "gimnasio" } }, D).ajustes.lugar, "gimnasio");
});
