import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_BYTES, nombreRespaldo, leerRespaldo, aplicarImportacion, borrarPropiosYListas, resumenTx } from "../js/vistas/ajustes.js";
import { borrarAvance } from "../js/plan.js";
import { exportar } from "../js/importar.js";

const propio = (id, o) => ({
  id, nombre: id, musculos: { principal: "core", secundarios: [] }, tipo: "core", lugar: "ambos", patron: "core-estatico",
  medida: "reps", dosis: "3×10", equipo: [], equivalentes: [], instrucciones: "", propio: true, ...o
});
const lista = (id, ejercicios) => ({ id, nombre: id, categoria: "Pierna", lugar: "casa", ejercicios, ordenAuto: true, creada: 1 });
const sesion = (listaId) => ({ fecha: "2026-11-20", listaId, categoria: "Pierna", lugar: "casa", hechos: ["silla"], origen: "lista" });
const nuevoEstado = () => ({
  days: { 0: { done: true } }, notes: { 0: "n" }, weeks: 8, level: "experto", start: "2026-11-02", alert: false,
  ajustes: { planYListas: "juntos", lugar: "gimnasio" },
  listas: [lista("l-a", ["u-x", "silla"])], propios: [propio("u-x")], historial: [sesion("l-a")],
  sesionActiva: { listaId: "l-a", lugar: "casa", orden: ["silla"], sustituciones: {}, hechos: {}, inicio: "2026-11-25" }
});
const ids = new Set(["silla"]);
const planDe = (e) => JSON.stringify([e.days, e.notes, e.weeks, e.level, e.start, e.alert, e.ajustes]);
const datosDe = (e) => leerRespaldo(JSON.stringify(exportar(e, "2026-11-25"))).datos;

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

test("reemplazar escribe en el mismo objeto y no toca el plan ni los ajustes", () => {
  const origen = nuevoEstado();
  const datos = datosDe(origen);
  const estado = nuevoEstado();
  borrarPropiosYListas(estado);
  const plan = planDe(estado);
  const ref = estado;
  const r = aplicarImportacion(estado, datos, "reemplazar", ids);
  assert.equal(estado, ref);
  assert.deepEqual(estado.listas, origen.listas);
  assert.deepEqual(estado.propios, origen.propios);
  assert.deepEqual(estado.historial, origen.historial);
  assert.equal(planDe(estado), plan);
  assert.deepEqual(r, { listas: 1, propios: 1, sesiones: 1, sesionDescartada: false });
});

test("reemplazar descarta la sesión activa solo si su lista desaparece", () => {
  const conserva = nuevoEstado();
  assert.equal(aplicarImportacion(conserva, datosDe(nuevoEstado()), "reemplazar", ids).sesionDescartada, false);
  assert.equal(conserva.sesionActiva.listaId, "l-a");
  const otra = { ...nuevoEstado(), listas: [lista("l-b", [])], historial: [] };
  const estado = nuevoEstado();
  assert.equal(aplicarImportacion(estado, datosDe(otra), "reemplazar", ids).sesionDescartada, true);
  assert.equal(estado.sesionActiva, null);
});

test("combinar dos veces no duplica y cuenta solo lo agregado", () => {
  const otra = { listas: [lista("l-b", [])], propios: [propio("u-y")], historial: [sesion("l-b")] };
  const datos = datosDe(otra);
  const estado = nuevoEstado();
  const plan = planDe(estado);
  assert.deepEqual(aplicarImportacion(estado, datos, "combinar", ids), { listas: 1, propios: 1, sesiones: 1, sesionDescartada: false });
  assert.deepEqual(aplicarImportacion(estado, datos, "combinar", ids), { listas: 0, propios: 0, sesiones: 0, sesionDescartada: false });
  assert.deepEqual([estado.listas.length, estado.propios.length, estado.historial.length], [2, 2, 2]);
  assert.equal(estado.sesionActiva.listaId, "l-a");
  assert.equal(planDe(estado), plan);
});

test("borrarPropiosYListas borra listas, propios, historial y sesión, y nada del plan", () => {
  const estado = nuevoEstado();
  const plan = planDe(estado);
  borrarPropiosYListas(estado);
  assert.deepEqual([estado.listas, estado.propios, estado.historial, estado.sesionActiva], [[], [], [], null]);
  assert.equal(planDe(estado), plan);
});

test("borrarAvance borra días, notas y semanas, y nada de las listas", () => {
  const estado = nuevoEstado();
  const resto = nuevoEstado();
  borrarAvance(estado);
  assert.deepEqual(estado, { ...resto, days: {}, notes: {}, weeks: 4 });
});

test("resumenTx usa singular y plural", () => {
  assert.equal(resumenTx({ listas: 1, propios: 1 }), "1 lista, 1 ejercicio propio");
  assert.equal(resumenTx({ listas: 0, propios: 2 }), "0 listas, 2 ejercicios propios");
});
