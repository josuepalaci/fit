import { test } from "node:test";
import assert from "node:assert/strict";
import { estadoDelDia, racha, sugerirNivel } from "../js/seguimiento.js";

// 2026-11-23 es lunes; 27 viernes; 28 sábado; 29 domingo; 30 lunes.
const ses = (fecha, extra = {}) => ({ id: fecha, fecha, listaId: "l-1", categoria: "", lugar: "casa", hechos: ["a"], total: 1,
  completa: true, origen: "lista", nivel: "principiante", ...extra });
const parcial = (fecha, extra = {}) => ses(fecha, { completa: false, total: 3, ...extra });
const conEsfuerzo = (n, esfuerzo, extra = {}) => Array.from({ length: n }, (_, i) => ses("2026-11-" + String(10 + i), { esfuerzo, ...extra }));
const activa = (inicio, hechos = { a: 1 }) => ({ listaId: "l-1", inicio, orden: ["a", "b"], hechos, calentados: {} });
const BASURA = [null, undefined, 3, "x", [], {}, { fecha: 5 }, { fecha: "ayer" }, { fecha: "2026-13-45", completa: true, esfuerzo: 2 }];

test("estadoDelDia: nada", () => {
  assert.equal(estadoDelDia("2026-11-26", [], null), "nada");
  assert.equal(estadoDelDia("2026-11-26", [ses("2026-11-25")], null), "nada");
});

test("estadoDelDia: parcial con sesiones sin ninguna completa (también dos)", () => {
  assert.equal(estadoDelDia("2026-11-26", [parcial("2026-11-26")], null), "parcial");
  assert.equal(estadoDelDia("2026-11-26", [parcial("2026-11-26"), parcial("2026-11-26")], null), "parcial");
});

test("estadoDelDia: completo con sesión completa o mínima", () => {
  assert.equal(estadoDelDia("2026-11-26", [ses("2026-11-26")], null), "completo");
  assert.equal(estadoDelDia("2026-11-26", [parcial("2026-11-26", { minima: true })], null), "completo");
});

test("estadoDelDia: extra si hay una completa y al menos dos sesiones", () => {
  assert.equal(estadoDelDia("2026-11-26", [ses("2026-11-26"), parcial("2026-11-26")], null), "extra");
  assert.equal(estadoDelDia("2026-11-26", [parcial("2026-11-26", { minima: true }), ses("2026-11-26")], null), "extra");
});

test("estadoDelDia: la sesión activa con algo hecho cuenta como parcial el día que empezó", () => {
  assert.equal(estadoDelDia("2026-11-26", [], activa("2026-11-26")), "parcial");
  assert.equal(estadoDelDia("2026-11-27", [], activa("2026-11-26")), "nada");
  assert.equal(estadoDelDia("2026-11-26", [], activa("2026-11-26", {})), "nada");
  assert.equal(estadoDelDia("2026-11-26", [ses("2026-11-26")], activa("2026-11-26")), "completo");
});

test("estadoDelDia: entradas mal formadas no lanzan ni cuentan", () => {
  assert.equal(estadoDelDia("2026-11-26", BASURA, { inicio: "2026-11-26", hechos: null }), "nada");
  assert.equal(estadoDelDia("2026-11-26", null, "x"), "nada");
  assert.equal(estadoDelDia(undefined, [{}], {}), "nada");
});

test("racha: viernes y lunes con el fin de semana vacío suman 2", () => {
  assert.deepEqual(racha([ses("2026-11-27"), ses("2026-11-30")], "2026-11-30"), { actual: 2, mejor: 2, dias: 2 });
});

test("racha: un hueco en miércoles rompe", () => {
  const h = [ses("2026-11-23"), ses("2026-11-24"), ses("2026-11-26")];
  assert.deepEqual(racha(h, "2026-11-26"), { actual: 1, mejor: 2, dias: 3 });
});

test("racha: hoy sin sesión conserva, y un día hábil pasado sin sesión rompe", () => {
  const h = [ses("2026-11-23"), ses("2026-11-24")];
  assert.equal(racha(h, "2026-11-25").actual, 2);
  assert.deepEqual(racha(h, "2026-11-26"), { actual: 0, mejor: 2, dias: 2 });
  assert.equal(racha([ses("2026-11-27")], "2026-11-30").actual, 1, "lunes vacío tras el fin de semana");
  assert.equal(racha([ses("2026-11-27")], "2026-11-29").actual, 1, "domingo");
});

test("racha: el fin de semana con sesión suma", () => {
  const h = ["2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30"].map((f) => ses(f));
  assert.deepEqual(racha(h, "2026-11-30"), { actual: 4, mejor: 4, dias: 4 });
});

test("racha: cualquier sesión cuenta, un día suma una vez y el orden no importa", () => {
  const h = [parcial("2026-11-25"), ses("2026-11-24", { origen: "plan", listaId: null, heredada: true }),
    ses("2026-11-23", { origen: "plan", prueba: true }), ses("2026-11-25", { minima: true })];
  const copia = JSON.parse(JSON.stringify(h));
  assert.deepEqual(racha(h, "2026-11-25"), { actual: 3, mejor: 3, dias: 3 });
  assert.deepEqual(h, copia, "no muta el historial");
});

test("racha: ignora lo fechado después de hoy y lo mal formado", () => {
  assert.deepEqual(racha([...BASURA, ses("2026-11-26"), ses("2026-11-27")], "2026-11-26"), { actual: 1, mejor: 1, dias: 1 });
  assert.deepEqual(racha([], "2026-11-26"), { actual: 0, mejor: 0, dias: 0 });
  assert.deepEqual(racha(null, "2026-11-26"), { actual: 0, mejor: 0, dias: 0 });
  assert.deepEqual(racha([ses("2026-11-26")], "mal"), { actual: 0, mejor: 0, dias: 0 });
});

test("sugerencia: con 3 sesiones no hay; con 4 fáciles sugiere subir", () => {
  assert.equal(sugerirNivel(conEsfuerzo(3, 2), "principiante"), "");
  assert.equal(sugerirNivel(conEsfuerzo(4, 2), "principiante"),
    "Tus últimas 4 sesiones tuvieron un esfuerzo medio de 2,0 sobre 10. Se sienten fáciles: considera subir a Intermedio.");
});

test("sugerencia: esfuerzo alto sugiere bajar; extremos y medios no sugieren", () => {
  assert.equal(sugerirNivel(conEsfuerzo(4, 8), "experto"),
    "Tus últimas 4 sesiones tuvieron un esfuerzo medio de 8,0 sobre 10. Es mucho: considera bajar a Intermedio.");
  assert.equal(sugerirNivel(conEsfuerzo(4, 2), "experto"), "");
  assert.equal(sugerirNivel(conEsfuerzo(4, 9), "principiante"), "");
  assert.equal(sugerirNivel(conEsfuerzo(4, 5), "intermedio"), "");
  assert.equal(sugerirNivel(conEsfuerzo(4, 2), "otro"), "");
});

test("sugerencia: solo las 6 más recientes por fecha, empates por orden del historial", () => {
  const viejas = [ses("2026-11-01", { esfuerzo: 10 }), ses("2026-11-02", { esfuerzo: 10 })];
  const h = [...conEsfuerzo(6, 3), ...viejas];
  assert.match(sugerirNivel(h, "principiante"), /^Tus últimas 6 sesiones .* 3,0 /);
  const mismoDia = [10, 1, 1, 1, 1, 1, 1].map((esfuerzo) => ses("2026-11-20", { esfuerzo }));
  assert.match(sugerirNivel(mismoDia, "principiante"), / 1,0 /);
});

test("sugerencia: no cuentan mínimas, pruebas, descansos heredados, sin esfuerzo ni basura", () => {
  const base = conEsfuerzo(3, 2);
  for (const extra of [{ minima: true }, { prueba: true }, { heredada: true, listaId: null }, { esfuerzo: undefined }, { esfuerzo: "2" }, { esfuerzo: 0 }]) {
    const h = [...base, ses("2026-11-20", { esfuerzo: 2, ...extra })];
    assert.equal(sugerirNivel(h, "principiante"), "", JSON.stringify(extra));
  }
  assert.equal(sugerirNivel([...base, ...BASURA], "principiante"), "");
  assert.equal(sugerirNivel(null, "principiante"), "");
  const heredadas = conEsfuerzo(4, 2, { heredada: true, origen: "plan" });
  assert.match(sugerirNivel(heredadas, "principiante"), /Intermedio/);
});
