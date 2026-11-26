import { test } from "node:test";
import assert from "node:assert/strict";
import { avancePlan, semanasDelCalendario, diaInicial, sesionesDe } from "../js/vistas/seguimiento.js";
import { textoInicio } from "../js/vistas/ajustes.js";
import { normalizarEstado } from "../js/estado.js";
import { sembrar, migrarAvance } from "../js/semilla.js";

/* Datos como los guarda la versión publicada: solo el plan antiguo. */
const publicado = () => normalizarEstado({
  start: "2026-11-23", weeks: 4, level: "intermedio", alert: true,
  days: { 0: { done: true, effort: 5, energy: 3 }, 1: { done: true, min: true }, 2: { steps: { s0: 1 } }, 6: { done: true } },
  notes: { 0: "Me costó el martes" }
}, "2026-11-23");

test("datos de la versión publicada: el avance y la racha se ven tras migrar, days y notes intactos", () => {
  const e = publicado();
  const days = JSON.stringify(e.days), notes = JSON.stringify(e.notes);
  assert.equal(migrarAvance(e), true);
  sembrar(e, 1);
  assert.equal(JSON.stringify(e.days), days);
  assert.equal(JSON.stringify(e.notes), notes);
  assert.deepEqual(avancePlan(e), { hechas: 2, previstas: 20 }); // lunes y martes; el domingo no cuenta
  const cal = semanasDelCalendario(e, "2026-11-26");
  assert.equal(cal.length, 4);
  assert.deepEqual(cal[0].dias.map((d) => d.estado), ["completo", "completo", "nada", "nada", "nada", "nada", "completo"]);
  assert.equal(cal[0].hechas, 2);
  assert.equal(cal[0].dias[3].hoy, true);
  assert.equal(cal[0].dias[4].futuro, true);
  // otra vez al arrancar: no duplica
  const n = e.historial.length;
  assert.equal(migrarAvance(e), false);
  assert.equal(e.historial.length, n);
});

test("avancePlan cuenta cada rutina obligatoria una vez, sin sábado ni domingo ni semanas fuera del plan", () => {
  const s = (semana, slot, fecha) => ({ fecha: fecha || "2026-11-24", origen: "plan", rutina: { semana, slot } });
  const e = { start: "2026-11-23", weeks: 4, historial: [s(0, 0), s(0, 0), s(0, 3), s(0, 5), s(0, 6), s(4, 0, "2026-12-21"), s(1, 0, "2026-12-01"),
    { fecha: "2026-11-24", origen: "lista" }, null] };
  assert.deepEqual(avancePlan(e), { hechas: 3, previstas: 20 });
});

test("mover el inicio: lo hecho fuera de su semana deja de contar en el avance y en la semana", () => {
  const e = publicado();
  migrarAvance(e);
  assert.equal(avancePlan(e).hechas, 2);
  e.start = "2026-11-30";
  assert.equal(avancePlan(e).hechas, 0);
  assert.equal(semanasDelCalendario(e, "2026-12-01")[0].hechas, 0);
  e.start = "2026-11-16"; // el 23 y el 24 caen ahora en la semana 1, pero sus rutinas son de la semana 0
  assert.equal(avancePlan(e).hechas, 0);
  assert.deepEqual(semanasDelCalendario(e, "2026-11-26").map((w) => w.hechas), [0, 0, 0, 0]);
  e.start = "2026-11-23";
  assert.equal(avancePlan(e).hechas, 2);
});

test("el calendario marca extra y parcial, y no muestra días antes del inicio", () => {
  const e = normalizarEstado({ start: "2026-11-23", historial: [
    { fecha: "2026-11-20", origen: "lista", completa: true, listaId: "x" },
    { fecha: "2026-11-23", origen: "plan", rutina: { semana: 0, slot: 0 }, completa: true },
    { fecha: "2026-11-23", origen: "lista", completa: true, listaId: "x" },
    { fecha: "2026-11-24", origen: "lista", completa: false, total: 3, hechos: ["a"] }
  ] }, "2026-11-23");
  const cal = semanasDelCalendario(e, "2026-11-25");
  assert.equal(cal[0].dias[0].fecha, "2026-11-23");
  assert.equal(cal[0].dias[0].estado, "extra");
  assert.equal(cal[0].dias[1].estado, "parcial");
  assert.equal(sesionesDe(e.historial, "2026-11-23").length, 2);
});

test("el calendario usa la semana efectiva: Fuerza B recuperada el viernes", () => {
  const e = normalizarEstado({ start: "2026-11-23", historial: [
    { fecha: "2026-11-27", origen: "plan", rutina: { semana: 0, slot: 3 }, completa: true }
  ] }, "2026-11-23");
  const dias = semanasDelCalendario(e, "2026-11-28")[0].dias;
  assert.equal(dias[4].rutina.tipo, "fuerza-b");
  assert.equal(dias[5].rutina.tipo, "camina");
  assert.equal(dias[6].rutina, null);
});

test("diaInicial: hoy dentro del plan, el primero antes y el último después", () => {
  const e = { start: "2026-11-23", weeks: 4 };
  assert.equal(diaInicial(e, "2026-11-26"), 3);
  assert.equal(diaInicial(e, "2026-11-01"), 0);
  assert.equal(diaInicial(e, "2027-03-01"), 27);
});

test("textoInicio usa el lunes de la semana", () => {
  assert.equal(textoInicio("2026-11-26"), "El plan empieza el lunes 23 de noviembre de 2026.");
  assert.equal(textoInicio("x"), "");
});
