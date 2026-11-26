import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { indexar } from "../js/catalogo.js";
import { adaptarLista } from "../js/niveles.js";
import { validarArchivo } from "../js/importar.js";
import { normalizarEstado } from "../js/estado.js";
import { LISTAS_PLAN, LISTAS_INICIALES, listaPlanOriginal, sembrar, migrarAvance } from "../js/semilla.js";
import { NIVEL_INFO, semanaDelPlan, PREGUNTAS, SENALES_PARA_PARAR } from "../js/planContenido.js";

const catalogo = JSON.parse(readFileSync(new URL("../data/ejercicios.json", import.meta.url), "utf8")).ejercicios;
const indice = indexar(catalogo);
const AHORA = 1764000000000;
const D = "2026-11-23";
const nuevo = (extra = {}) => normalizarEstado({ start: D, ...extra }, D);
const copia = (x) => JSON.parse(JSON.stringify(x));

test("sembrar: estado vacío crea 12 listas y la segunda vez no cambia nada", () => {
  const e = nuevo();
  assert.equal(sembrar(e, AHORA), true);
  assert.equal(e.listas.length, 12);
  assert.equal(e.sembradas, true);
  assert.equal(e.listas.filter((l) => l.grupo === "plan").length, 6);
  assert.ok(e.listas.filter((l) => l.grupo !== "plan").every((l) => l.id.startsWith("l-ini-")));
  const antes = copia(e);
  assert.equal(sembrar(e, AHORA + 5), false);
  assert.deepEqual(e, antes);
});

test("sembrar: una inicial borrada no reaparece; una del plan sí", () => {
  const e = nuevo();
  sembrar(e, AHORA);
  const ini = e.listas.find((l) => l.id.startsWith("l-ini-")).id;
  e.listas = e.listas.filter((l) => l.id !== ini && l.id !== "plan-fuerza-b");
  assert.equal(sembrar(e, AHORA), true);
  assert.ok(!e.listas.some((l) => l.id === ini));
  assert.ok(e.listas.some((l) => l.id === "plan-fuerza-b"));
  assert.equal(e.listas.length, 11);
});

test("sembrar: no toca las listas que ya hay ni duplica las del plan editadas", () => {
  const mia = { id: "l-1", nombre: "Mía", categoria: "Pierna", lugar: "casa", ejercicios: ["plancha"], ordenAuto: true, creada: 1 };
  const editada = { ...listaPlanOriginal("plan-fuerza-a", 2), ejercicios: ["plancha"] };
  const e = nuevo({ listas: [mia, editada] });
  sembrar(e, AHORA);
  assert.deepEqual(e.listas[0], mia);
  assert.deepEqual(e.listas[1], editada);
  assert.equal(e.listas.filter((l) => l.id === "plan-fuerza-a").length, 1);
  assert.equal(e.listas.length, 13);
});

test("listas del plan e iniciales: forma, ids del catálogo y reglas de validarArchivo", () => {
  const e = nuevo();
  sembrar(e, AHORA);
  for (const l of [...LISTAS_PLAN, ...LISTAS_INICIALES]) {
    assert.ok(l.ejercicios.length > 0, l.id);
    for (const id of l.ejercicios) assert.ok(indice.has(id), l.id + ": " + id);
  }
  assert.equal(LISTAS_INICIALES.length, 6);
  for (const l of LISTAS_INICIALES) assert.ok(l.ejercicios.length >= 4 && l.ejercicios.length <= 6, l.id);
  assert.deepEqual(LISTAS_INICIALES.map((l) => l.lugar), ["casa", "casa", "casa", "gimnasio", "gimnasio", "gimnasio"]);
  for (const l of LISTAS_INICIALES) for (const id of l.ejercicios) {
    const lugar = indice.get(id).lugar;
    assert.ok(lugar === l.lugar || lugar === "ambos", l.id + ": " + id);
  }
  for (const l of LISTAS_PLAN) {
    assert.equal(l.grupo, "plan");
    assert.equal(l.ordenAuto, false);
    assert.equal(l.lugar, "casa");
    assert.equal(l.categoria, "Plan semanal");
  }
  const r = validarArchivo({ app: "rutina", version: 1, listas: e.listas, propios: [], historial: [] });
  assert.equal(r.ok, true, r.error);
});

test("listaPlanOriginal: contenido y copias independientes", () => {
  assert.deepEqual(LISTAS_PLAN.map((l) => l.id), ["plan-fuerza-a", "plan-fuerza-b", "plan-caminata", "plan-movilidad", "plan-calentamiento", "plan-minima"]);
  assert.deepEqual(listaPlanOriginal("plan-caminata").ejercicios, ["caminata", "vuelta-calma"]);
  const m = listaPlanOriginal("plan-minima");
  assert.equal(m.nombre, "Versión mínima");
  assert.deepEqual(m.fijados, ["marcha-en-sitio", "sentadilla-silla", "flexiones-pared"]);
  assert.deepEqual(m.dosis, { "marcha-en-sitio": "1 min", "sentadilla-silla": "1×5", "flexiones-pared": "1×5" });
  m.ejercicios.push("x");
  m.fijados.push("x");
  assert.equal(listaPlanOriginal("plan-minima").ejercicios.length, 3);
  assert.equal(listaPlanOriginal("plan-minima").fijados.length, 3);
  assert.equal(listaPlanOriginal("nada"), null);
});

test("dosis sembradas: calentamiento corto, marcha breve en Fuerza B y Movilidad", () => {
  const c = listaPlanOriginal("plan-calentamiento");
  assert.deepEqual(c.dosis, { "marcha-en-sitio": "1–2 min", "circulos-hombros": "30 s", "circulos-cadera": "30 s", "sentadilla-peso-corporal": "1×6–8" });
  // la sentadilla no se fija: el nivel la cambia (principiante: la de la silla)
  assert.ok(!(c.fijados || []).includes("sentadilla-peso-corporal"));
  assert.equal(listaPlanOriginal("plan-fuerza-b").dosis["marcha-en-sitio"], "30–45 s");
  assert.equal(listaPlanOriginal("plan-movilidad").dosis["marcha-en-sitio"], "2–3 min");
});

test("Fuerza A adaptada por nivel", () => {
  const a = listaPlanOriginal("plan-fuerza-a");
  const usar = (nivel) => adaptarLista(a.ejercicios, { lugar: "casa", nivel }, indice).map((f) => f.usar);
  assert.deepEqual(usar("principiante"), ["sentadilla-silla", "flexiones-pared", "puente-gluteos", "zancada-atras-apoyo", "elevacion-talones"]);
  assert.deepEqual(usar("experto"), ["sentadilla-mochila", "flexiones", "puente-una-pierna", "sentadilla-bulgara-silla", "elevacion-talones-escalon"]);
});

test("migrarAvance: crea sesiones de los días hechos, conserva days y no repite", () => {
  const days = { 0: { done: true, effort: 4 }, 6: { done: true }, 7: {} };
  const e = nuevo({ days: copia(days), level: "intermedio", notes: { 0: "nota" } });
  assert.equal(migrarAvance(e), true);
  assert.deepEqual(e.days, days);
  assert.deepEqual(e.notes, { 0: "nota" });
  assert.equal(e.migraciones.avance, true);
  assert.deepEqual(e.historial, [
    { id: "plan-dia-0", fecha: "2026-11-23", listaId: "plan-fuerza-a", categoria: "Cuerpo completo", lugar: "casa", hechos: [], total: 0, completa: true,
      origen: "plan", nivel: "intermedio", heredada: true, rutina: { semana: 0, slot: 0 }, esfuerzo: 4 },
    { id: "plan-dia-6", fecha: "2026-11-29", listaId: null, categoria: "", lugar: "casa", hechos: [], total: 0, completa: true,
      origen: "plan", nivel: "intermedio", heredada: true, rutina: { semana: 0, slot: 6 } }
  ]);
  assert.equal(migrarAvance(e), false);
  assert.equal(e.historial.length, 2);
});

test("migrarAvance: tipos de día, energía, mínima y semanas", () => {
  const days = {
    1: { done: true, energy: 3, min: true }, 2: { done: true, min: false }, 3: { done: true },
    5: { done: true }, 19: { done: true }
  };
  const e = nuevo({ days });
  migrarAvance(e);
  const por = Object.fromEntries(e.historial.map((s) => [s.id, s]));
  assert.equal(por["plan-dia-1"].listaId, "plan-caminata");
  assert.equal(por["plan-dia-1"].categoria, "Cardio y movilidad");
  assert.equal(por["plan-dia-1"].energia, 3);
  assert.equal(por["plan-dia-1"].minima, true);
  assert.ok(!("minima" in por["plan-dia-2"]));
  assert.ok(!("energia" in por["plan-dia-2"]) && !("esfuerzo" in por["plan-dia-2"]));
  assert.equal(por["plan-dia-2"].listaId, "plan-movilidad");
  assert.equal(por["plan-dia-3"].listaId, "plan-fuerza-b");
  assert.equal(por["plan-dia-5"].listaId, "plan-movilidad");
  assert.equal(por["plan-dia-19"].listaId, "plan-caminata");
  assert.deepEqual(por["plan-dia-19"].rutina, { semana: 2, slot: 5 });
  assert.equal(por["plan-dia-19"].fecha, "2026-12-12");
  assert.equal(por["plan-dia-1"].nivel, "principiante");
});

test("migrarAvance: tolera entradas dañadas y no duplica una sesión existente", () => {
  const days = { x: { done: true }, 2: "hecho", 3: null, 4: [1], 5: { done: true }, "-1": { done: true }, "1.5": { done: true } };
  const previa = { id: "plan-dia-5", fecha: "2026-11-28", listaId: "plan-movilidad", categoria: "Cardio y movilidad", lugar: "casa", hechos: ["a"], total: 1, completa: true, origen: "plan" };
  const e = nuevo({ days: copia(days), historial: [copia(previa)] });
  assert.equal(migrarAvance(e), true);
  assert.deepEqual(e.days, days);
  assert.deepEqual(e.historial, [previa]);
});

test("migrarAvance: estado nuevo sin days solo marca la migración", () => {
  const e = nuevo();
  assert.equal(migrarAvance(e), true);
  assert.deepEqual(e.historial, []);
  assert.equal(e.migraciones.avance, true);
});

test("semanaDelPlan: series por nivel y semana, mantenimiento desde la 5", () => {
  const series = (n) => [0, 1, 2, 3, 4, 9].map((w) => semanaDelPlan(n, w).series);
  assert.deepEqual(series("principiante"), [1, 1, 2, 2, 2, 2]);
  assert.deepEqual(series("intermedio"), [2, 2, 3, 3, 3, 3]);
  assert.deepEqual(series("experto"), [3, 3, 3, 2, 3, 3]);
  assert.equal(semanaDelPlan("experto", 3).series, 2);
  assert.equal(semanaDelPlan("intermedio", 0).nombre, "Adaptación");
  assert.equal(semanaDelPlan("intermedio", 7).nombre, "Mantenimiento");
  assert.equal(semanaDelPlan("intermedio", 1).caminata, "20–25 min");
  assert.equal(semanaDelPlan("principiante", 6).caminata, "15–20 min si lo toleras");
  assert.equal(semanaDelPlan("experto", 0).habito, "Cumple el horario elegido, aunque hagas la versión mínima.");
  assert.equal(semanaDelPlan("experto", 4).habito, "Sigue con tus días y horarios. Revisa cada semana qué ajustar.");
  assert.equal(semanaDelPlan("otro", 0).series, 1);
});

test("contenido del plan: ningún texto dice vuelta", () => {
  const textos = [];
  for (const n of Object.keys(NIVEL_INFO)) {
    textos.push(...Object.values(NIVEL_INFO[n]));
    for (let w = 0; w < 6; w++) { const s = semanaDelPlan(n, w); textos.push(s.nombre, s.nota, s.caminata, s.habito); }
  }
  textos.push(...PREGUNTAS, ...SENALES_PARA_PARAR);
  assert.deepEqual(Object.keys(NIVEL_INFO), ["principiante", "intermedio", "experto"]);
  for (const t of textos) {
    assert.equal(typeof t, "string");
    assert.ok(!/vuelta/i.test(t), t);
  }
  assert.equal(PREGUNTAS.length, 4);
  assert.equal(SENALES_PARA_PARAR.length, 2);
  assert.equal(NIVEL_INFO.intermedio.descanso, "Descansa 30–60 s entre ejercicios.");
});
