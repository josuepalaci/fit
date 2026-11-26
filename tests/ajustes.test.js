import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_BYTES, nombreRespaldo, leerRespaldo, aplicarImportacion, borrarPropiosYListas, borrarAvancePlan, resumenTx, pierdeSesion, textoModo, detalleRespaldo } from "../js/vistas/ajustes.js";
import { exportar } from "../js/importar.js";
import { normalizarEstado } from "../js/estado.js";
import { sembrar, migrarAvance, listaPlanOriginal, LISTAS_PLAN } from "../js/semilla.js";

const propio = (id, o) => ({
  id, nombre: id, musculos: { principal: "core", secundarios: [] }, tipo: "core", lugar: "ambos", patron: "core-estatico",
  medida: "reps", dosis: "3×10", equipo: [], equivalentes: [], instrucciones: "", propio: true, ...o
});
const lista = (id, ejercicios) => ({ id, nombre: id, categoria: "Pierna", lugar: "casa", ejercicios, ordenAuto: true, creada: 1 });
const sesion = (listaId) => ({ fecha: "2026-11-20", listaId, categoria: "Pierna", lugar: "casa", hechos: ["silla"], origen: "lista" });
const nuevoEstado = () => normalizarEstado({
  days: { 0: { done: true } }, notes: { 0: "n" }, weeks: 8, level: "experto", start: "2026-11-02", alert: false,
  ajustes: { planYListas: "juntos", lugar: "gimnasio" },
  listas: [lista("l-a", ["u-x", "silla"])], propios: [propio("u-x")], historial: [sesion("l-a")],
  sesionActiva: { listaId: "l-a", lugar: "casa", orden: ["silla"], sustituciones: {}, hechos: {}, inicio: "2026-11-25" }
}, "2026-11-02");
const conPlan = () => {
  const e = nuevoEstado();
  sembrar(e, 3);
  migrarAvance(e);
  return e;
};
const ids = new Set(["silla"]);
const planDe = (e) => JSON.stringify([e.days, e.notes, e.weeks, e.level, e.start, e.alert, e.ajustes]);
const datosDe = (e) => leerRespaldo(JSON.stringify(exportar(e, "2026-11-25"))).datos;
/* el mismo respaldo con el formato de la versión 1 */
const datosV1 = (e) => {
  const x = exportar(e, "2026-11-25");
  return leerRespaldo(JSON.stringify({ app: "rutina", version: 1, exportado: x.exportado, listas: x.listas, propios: x.propios,
    historial: x.historial.filter((s) => s.origen === "lista") })).datos;
};

test("nombreRespaldo lleva la fecha", () => {
  assert.equal(nombreRespaldo("2026-11-25"), "rutina-respaldo-2026-11-25.json");
});

test("leerRespaldo acepta una copia exportada, con o sin BOM", () => {
  const texto = JSON.stringify(exportar(nuevoEstado(), "2026-11-25"));
  for (const t of [texto, "﻿" + texto]) {
    const r = leerRespaldo(t);
    assert.equal(r.ok, true);
    assert.equal(r.datos.listas.length, 1);
    assert.equal(r.exportado, "2026-11-25");
  }
});

test("leerRespaldo rechaza con motivo texto cualquiera, JSON ajeno y archivos enormes", () => {
  for (const t of ["hola", "", "{", "[1]", "{\"app\":\"otra\"}", "null"]) {
    const r = leerRespaldo(t);
    assert.equal(r.ok, false, t);
    assert.ok(r.error.length > 10);
  }
  assert.match(leerRespaldo(" ".repeat(MAX_BYTES + 1)).error, /grande/);
  const profundo = "{\"app\":\"rutina\",\"version\":1,\"listas\":[],\"propios\":[],\"historial\":" + "[".repeat(100000) + "]".repeat(100000) + "}";
  assert.equal(leerRespaldo(profundo).ok, false);
});

test("reemplazar v1 escribe en el mismo objeto y no toca el plan ni los ajustes", () => {
  const origen = nuevoEstado();
  const datos = datosV1(origen);
  const estado = nuevoEstado();
  borrarPropiosYListas(estado);
  const plan = planDe(estado);
  const ref = estado;
  const r = aplicarImportacion(estado, datos, "reemplazar", ids);
  assert.equal(estado, ref);
  assert.deepEqual(estado.listas.filter((l) => !l.grupo), origen.listas);
  assert.equal(estado.listas.filter((l) => l.grupo === "plan").length, 6);
  assert.deepEqual(estado.propios, origen.propios);
  /* el respaldo lleva las sesiones completas (con total) */
  assert.deepEqual(estado.historial, exportar(origen, "x").historial);
  assert.equal(planDe(estado), plan);
  assert.deepEqual(r, { listas: 7, propios: 1, sesiones: 1, sesionDescartada: false });
});

test("reemplazar descarta la sesión activa solo si su lista desaparece", () => {
  const conserva = nuevoEstado();
  assert.equal(aplicarImportacion(conserva, datosV1(nuevoEstado()), "reemplazar", ids).sesionDescartada, false);
  assert.equal(conserva.sesionActiva.listaId, "l-a");
  const otra = { ...nuevoEstado(), listas: [lista("l-b", [])], historial: [] };
  const estado = nuevoEstado();
  assert.equal(aplicarImportacion(estado, datosV1(otra), "reemplazar", ids).sesionDescartada, true);
  assert.equal(estado.sesionActiva, null);
});

test("combinar dos veces no duplica y cuenta solo lo agregado", () => {
  const otra = normalizarEstado({ listas: [lista("l-b", [])], propios: [propio("u-y")], historial: [sesion("l-b")] }, "2026-11-02");
  const datos = datosDe(otra);
  const estado = nuevoEstado();
  const plan = planDe(estado);
  assert.deepEqual(aplicarImportacion(estado, datos, "combinar", ids), { listas: 1, propios: 1, sesiones: 1, sesionDescartada: false });
  assert.deepEqual(aplicarImportacion(estado, datos, "combinar", ids), { listas: 0, propios: 0, sesiones: 0, sesionDescartada: false });
  assert.deepEqual([estado.listas.length, estado.propios.length, estado.historial.length], [2, 2, 2]);
  assert.equal(estado.sesionActiva.listaId, "l-a");
  assert.equal(planDe(estado), plan);
});

test("reemplazar v2 copia también el avance, el inicio, las semanas y el nivel", () => {
  const origen = conPlan();
  const estado = normalizarEstado({}, "2030-01-07");
  const ref = estado;
  const n = aplicarImportacion(estado, datosDe(origen), "reemplazar", ids);
  assert.equal(estado, ref);
  for (const k of ["listas", "propios", "days", "notes", "start", "weeks", "level"]) assert.deepEqual(estado[k], origen[k], k);
  assert.deepEqual(estado.historial, exportar(origen, "x").historial);
  assert.equal(n.sesiones, origen.historial.length);
});

test("combinar v2 completa días y notas sin cambiar inicio, semanas ni nivel", () => {
  const estado = conPlan();
  const otra = conPlan();
  Object.assign(otra, { days: { 9: { done: true } }, notes: { 0: "otra", 3: "nueva" }, weeks: 20, level: "principiante", start: "2026-01-05" });
  aplicarImportacion(estado, datosDe(otra), "combinar", ids);
  assert.deepEqual(estado.days, { 0: { done: true }, 9: { done: true } });
  assert.deepEqual(estado.notes, { 0: "n", 3: "nueva" });
  assert.deepEqual([estado.weeks, estado.level, estado.start], [8, "experto", "2026-11-02"]);
});

test("borrarAvancePlan quita sesiones del plan, días, notas y la sesión de una rutina; conserva listas y migraciones", () => {
  const estado = conPlan();
  estado.sesionActiva.rutina = { semana: 0, slot: 1 };
  const listas = JSON.stringify(estado.listas);
  borrarAvancePlan(estado);
  assert.deepEqual([estado.days, estado.notes, estado.weeks, estado.sesionActiva], [{}, {}, 4, null]);
  assert.ok(estado.historial.length === 1 && estado.historial.every((s) => s.origen === "lista"));
  assert.deepEqual(estado.migraciones, { avance: true });
  assert.equal(JSON.stringify(estado.listas), listas);
  assert.equal(migrarAvance(estado), false);
  const libre = conPlan();
  borrarAvancePlan(libre);
  assert.equal(libre.sesionActiva.listaId, "l-a");
});

test("borrarPropiosYListas deja solo las listas del plan originales y sus sesiones, y nada del avance", () => {
  const estado = conPlan();
  estado.listas.find((l) => l.id === "plan-fuerza-a").ejercicios = ["u-x"];
  const plan = planDe(estado);
  const delPlan = estado.historial.filter((s) => s.origen === "plan");
  borrarPropiosYListas(estado, 9);
  assert.deepEqual(estado.listas, LISTAS_PLAN.map((l) => listaPlanOriginal(l.id, 9)));
  assert.deepEqual([estado.propios, estado.sesionActiva], [[], null]);
  assert.deepEqual(estado.historial, delPlan);
  assert.ok(delPlan.length > 0);
  assert.equal(planDe(estado), plan);
  assert.equal(estado.sembradas, true);
});

test("resumenTx usa singular y plural", () => {
  assert.equal(resumenTx({ listas: 1, propios: 1 }), "1 lista, 1 ejercicio propio");
  assert.equal(resumenTx({ listas: 0, propios: 2 }), "0 listas, 2 ejercicios propios");
});

const conRutina = () => {
  const e = conPlan();
  e.sesionActiva = { listaId: "plan-fuerza-a", lugar: "casa", orden: ["silla"], sustituciones: {}, hechos: {}, inicio: "2026-11-25", rutina: { semana: 0, slot: 0 } };
  return e;
};

test("reemplazar v2 descarta la sesión del plan aunque su lista siga; v1 y combinar la conservan", () => {
  const v2 = datosDe(conPlan());
  const estado = conRutina();
  assert.equal(pierdeSesion(estado, v2, "reemplazar"), true);
  assert.equal(aplicarImportacion(estado, v2, "reemplazar", ids).sesionDescartada, true);
  assert.equal(estado.sesionActiva, null);
  for (const [datos, modo] of [[v2, "combinar"], [datosV1(conPlan()), "reemplazar"], [datosV1(conPlan()), "combinar"]]) {
    const e = conRutina();
    assert.equal(pierdeSesion(e, datos, modo), false);
    assert.equal(aplicarImportacion(e, datos, modo, ids).sesionDescartada, false);
    assert.equal(e.sesionActiva.listaId, "plan-fuerza-a");
  }
});

test("reemplazar v2 conserva la sesión libre si su lista viene en el archivo", () => {
  const estado = conPlan();
  assert.equal(pierdeSesion(estado, datosDe(conPlan()), "reemplazar"), false);
  assert.equal(pierdeSesion({ ...estado, sesionActiva: null }, datosDe(estado), "reemplazar"), false);
});

test("textoModo dice qué se reemplaza según la versión del archivo", () => {
  const v2 = textoModo(2, "reemplazar");
  for (const t of [/listas del plan/, /historial/, /notas/, /inicio/, /semanas/, /nivel/]) assert.match(v2, t);
  const v1 = textoModo(1, "reemplazar");
  assert.match(v1, /respaldo antiguo/i);
  assert.match(v1, /sesiones libres/);
  assert.match(v1, /no cambian/);
  assert.match(textoModo(2, "combinar"), /no se duplica/);
  assert.match(textoModo(2, "combinar"), /nivel/);
  assert.match(textoModo(1, "combinar"), /avance/);
});

test("detalleRespaldo resume sesiones y, en la versión 2, nivel y plan", () => {
  assert.deepEqual(detalleRespaldo(datosDe(conPlan())),
    ["Historial: 2 sesiones.", "Nivel Experto. Plan de 8 semanas desde el 2 nov 2026."]);
  assert.deepEqual(detalleRespaldo(datosV1(nuevoEstado())),
    ["Historial: 1 sesión.", "Es un respaldo antiguo: no trae el avance del plan ni el nivel."]);
});
