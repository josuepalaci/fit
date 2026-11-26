import { test } from "node:test";
import assert from "node:assert/strict";
import { CLAVE, normalizarEstado, crearAlmacen, identificarSesiones } from "../js/estado.js";

const D = "2026-11-23";
const AJ = { planYListas: "separados", lugar: "casa" };

test("conserva campos legados y agrega los nuevos", () => {
  const e = normalizarEstado({ start: D, days: { 0: { done: true } }, notes: { 0: "hola" }, weeks: 8, level: "experto", alert: false }, D);
  assert.deepEqual(e, { start: D, days: { 0: { done: true } }, notes: { 0: "hola" }, weeks: 8, level: "experto", alert: false, listas: [], propios: [], historial: [], sesionActiva: null, ajustes: AJ, migraciones: {} });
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

test("historial: las sesiones sin id reciben uno único y estable, y completa", () => {
  const raw = () => ({ historial: [
    { fecha: "2026-11-20", listaId: "a", hechos: ["x"] },
    { fecha: "2026-11-20", listaId: "b", hechos: [] },
    { id: "s-2026-11-20-1", fecha: "2026-11-20", listaId: "c", hechos: [], completa: false },
    { fecha: "2026-11-21", listaId: "a", hechos: ["x"], total: 3 },
    { fecha: "2026-11-21", listaId: "a", hechos: ["x", "y"], total: 2 }
  ] });
  const h = normalizarEstado(raw(), D).historial;
  assert.deepEqual(h.map((s) => s.id), ["s-2026-11-20-2", "s-2026-11-20-3", "s-2026-11-20-1", "s-2026-11-21-1", "s-2026-11-21-2"]);
  assert.deepEqual(h.map((s) => s.completa), [true, true, false, false, true]);
  assert.equal(new Set(h.map((s) => s.id)).size, h.length);
  assert.deepEqual(normalizarEstado(raw(), D).historial, h);
  assert.deepEqual(normalizarEstado(JSON.parse(JSON.stringify({ historial: h })), D).historial, h);
  assert.deepEqual(h[0].hechos, ["x"]);
});

test("historial: un id repetido o no textual se reasigna, el primero se conserva", () => {
  const raw = () => ({ historial: [
    { id: "x", fecha: "2026-11-20", hechos: [] },
    { id: "x", fecha: "2026-11-20", hechos: [] },
    { id: 5, fecha: "2026-11-21", hechos: [] },
    { id: "s-2026-11-20-1", fecha: "2026-11-20", hechos: [] }
  ] });
  const h = normalizarEstado(raw(), D).historial;
  assert.deepEqual(h.map((s) => s.id), ["x", "s-2026-11-20-2", "s-2026-11-21-1", "s-2026-11-20-1"]);
  assert.deepEqual(normalizarEstado(raw(), D).historial, h);
  assert.deepEqual(identificarSesiones(raw().historial), h);
});

test("migraciones: objeto; se conserva el que hay", () => {
  assert.deepEqual(normalizarEstado({ migraciones: "x" }, D).migraciones, {});
  assert.deepEqual(normalizarEstado({ migraciones: { avance: true } }, D).migraciones, { avance: true });
});

test("ajustes: se conservan las claves desconocidas", () => {
  assert.equal(normalizarEstado({ ajustes: { otra: 1 } }, D).ajustes.otra, 1);
});
