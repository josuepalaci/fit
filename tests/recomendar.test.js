import test from "node:test";
import assert from "node:assert/strict";
import { recomendar, historialConPlan } from "../js/recomendar.js";

const HOY = "2026-11-25";
const A = { id: "a", nombre: "A", categoria: "Pierna", lugar: "casa", ejercicios: ["x"], ordenAuto: true, creada: 1 };
const B = { id: "b", nombre: "B", categoria: "Pecho", lugar: "casa", ejercicios: ["y"], ordenAuto: true, creada: 2 };
const ses = (fecha, lista, categoria) => ({ fecha, listaId: lista ? lista.id : null, categoria, lugar: "casa", hechos: [], origen: "lista" });

test("historial vacío: la más antigua por creada, nunca hecha", () => {
  const r = recomendar([B, A], [], HOY);
  assert.equal(r.lista.id, "a");
  assert.equal(r.categoria, "Pierna");
  assert.equal(r.diasDesde, null);
  assert.equal(r.motivo, "Todavía no has hecho Pierna");
});

test("categoría con sesión más antigua", () => {
  const r = recomendar([A, B], [ses("2026-11-20", A, "Pierna"), ses("2026-11-24", B, "Pecho")], HOY);
  assert.equal(r.lista.id, "a");
  assert.equal(r.diasDesde, 5);
  assert.equal(r.motivo, "Hace 5 días que no haces Pierna");
});

test("singular: hace 1 día", () => {
  const r = recomendar([A, B], [ses("2026-11-24", A, "Pierna"), ses("2026-11-25", B, "Pecho")], HOY);
  assert.equal(r.categoria, "Pierna");
  assert.equal(r.motivo, "Hace 1 día que no haces Pierna");
});

test("hoy ya hiciste", () => {
  const r = recomendar([A, B], [ses(HOY, A, "Pierna"), ses(HOY, B, "Pecho")], HOY);
  assert.equal(r.categoria, "Pierna");
  assert.equal(r.diasDesde, 0);
  assert.equal(r.motivo, "Hoy ya hiciste Pierna");
});

test("sesión futura cuenta como 0 días", () => {
  const r = recomendar([A], [ses("2026-11-30", A, "Pierna")], HOY);
  assert.equal(r.diasDesde, 0);
});

test("dentro de la categoría: la lista con sesión más antigua", () => {
  const casa = { ...A, id: "casa", creada: 1 };
  const gim = { ...A, id: "gim", lugar: "gimnasio", creada: 2 };
  const r = recomendar([gim, casa], [ses("2026-11-21", casa, "Pierna"), ses("2026-11-23", gim, "Pierna")], HOY);
  assert.equal(r.lista.id, "casa");
});

test("dentro de la categoría: la nunca hecha gana", () => {
  const casa = { ...A, id: "casa", creada: 1 };
  const gim = { ...A, id: "gim", creada: 2 };
  const r = recomendar([casa, gim], [ses("2026-11-21", casa, "Pierna")], HOY);
  assert.equal(r.lista.id, "gim");
});

test("categorías sin distinguir mayúsculas ni espacios", () => {
  const p1 = { ...A, id: "p1", categoria: "Pierna", creada: 1 };
  const p2 = { ...A, id: "p2", categoria: "pierna ", creada: 2 };
  const r = recomendar([p2, p1], [ses("2026-11-24", p1, "PIERNA ")], HOY);
  assert.equal(r.lista.id, "p2");
  assert.equal(r.categoria, "Pierna");
  assert.equal(r.diasDesde, 1);
});

test("sesión de plan solo afecta la recencia de la categoría", () => {
  const r = recomendar([A, B], [ses("2026-11-24", null, "Pierna"), ses("2026-11-20", B, "Pecho")], HOY);
  assert.equal(r.categoria, "Pecho");
});

test("sin listas utilizables → null", () => {
  assert.equal(recomendar([], [], HOY), null);
  assert.equal(recomendar([{ ...A, ejercicios: [] }, { ...B, ejercicios: undefined }], [], HOY), null);
});

test("no muta las entradas", () => {
  const l = [B, A], h = [ses("2026-11-20", A, "Pierna")];
  const c = JSON.stringify([l, h]);
  recomendar(l, h, HOY);
  assert.equal(JSON.stringify([l, h]), c);
});

test("historialConPlan", () => {
  const h = [];
  const r = historialConPlan(h, { 0: { done: true }, 1: { done: true }, 2: {} }, "2026-11-23", i => ["fuerza", "camina", "movil"][i]);
  assert.equal(h.length, 0);
  assert.equal(r.length, 2);
  assert.deepEqual(r[0], { fecha: "2026-11-23", listaId: null, categoria: "Cuerpo completo", lugar: "casa", hechos: [], origen: "plan" });
  assert.equal(r[1].categoria, "Cardio y movilidad");
  assert.equal(r[1].fecha, "2026-11-24");
});

test("historialConPlan ignora descanso y conserva el historial", () => {
  const h = [ses("2026-11-01", A, "Pierna")];
  const r = historialConPlan(h, { 0: { done: true } }, "2026-11-23", () => "descanso");
  assert.equal(r.length, 1);
  assert.equal(r[0], h[0]);
});
