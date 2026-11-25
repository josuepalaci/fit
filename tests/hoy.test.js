import { test } from "node:test";
import assert from "node:assert/strict";
import {
  iniciarSesion, terminarSesion, sesionVigente, idsUsados, opcionesCambio, cambiarSustitucion,
  alternarHecho, listasEmpezables, recomendacionDeHoy, ultimaVez
} from "../js/vistas/hoy.js";
import { tipoDePlan } from "../js/plan.js";
import { indexar } from "../js/catalogo.js";
import { ejerciciosVisibles } from "../js/vistas/listas.js";
import { validarArchivo } from "../js/importar.js";

const E = (id, o) => ({
  id, nombre: id, tipo: "compuesto", lugar: "casa", patron: "sentadilla", medida: "reps", dosis: "3×10",
  equipo: [], equivalentes: [], instrucciones: "", musculos: { principal: "cuadriceps", secundarios: [] }, ...o
});
const indice = indexar([
  E("silla", { equivalentes: ["goblet", "prensa"] }),
  E("goblet", { lugar: "gimnasio", equivalentes: ["silla"] }),
  E("prensa", { lugar: "gimnasio", equivalentes: ["silla"] }),
  E("hack", { lugar: "gimnasio" }),
  E("sentadilla-gluteo", { lugar: "gimnasio", musculos: { principal: "gluteo", secundarios: [] } }),
  E("plancha", { tipo: "core", lugar: "ambos", patron: "core-estatico", musculos: { principal: "core", secundarios: [] }, medida: "tiempo", dosis: "3×30 s" }),
  E("remo", { lugar: "casa", patron: "tiron-horizontal", musculos: { principal: "espalda", secundarios: [] } })
]);
const lista = { id: "l-pierna", nombre: "Pierna", categoria: "Pierna", lugar: "casa", ejercicios: ["plancha", "borrado", "silla", "remo"], ordenAuto: false, creada: 1 };

test("tipoDePlan sigue el patrón semanal del plan", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(tipoDePlan), ["fuerza", "camina", "movil", "fuerza", "camina", "movil", "descanso"]);
  assert.equal(tipoDePlan(12), "movil");
  assert.equal(tipoDePlan(19), "camina");
  assert.equal(tipoDePlan(26), "camina");
  assert.equal(tipoDePlan(27), "descanso");
  assert.equal(tipoDePlan(14), "fuerza");
});

test("iniciarSesion conserva el orden visible e ignora ids inexistentes", () => {
  const s = iniciarSesion(lista, "gimnasio", indice, "2026-11-25");
  assert.deepEqual(s, { listaId: "l-pierna", lugar: "gimnasio", orden: ["plancha", "silla", "remo"], sustituciones: {}, hechos: {}, inicio: "2026-11-25" });
  assert.deepEqual(s.orden, ejerciciosVisibles(lista, indice));
  const auto = iniciarSesion({ ...lista, ordenAuto: true }, "casa", indice, "2026-11-25");
  assert.deepEqual(auto.orden, ejerciciosVisibles({ ...lista, ordenAuto: true }, indice));
  assert.ok(!auto.orden.includes("borrado"));
});

test("terminarSesion sin hechos devuelve null", () => {
  const s = iniciarSesion(lista, "casa", indice, "2026-11-25");
  assert.equal(terminarSesion(s, lista, "2026-11-26", indice), null);
  s.hechos.borrado = 1;
  assert.equal(terminarSesion(s, lista, "2026-11-26", indice), null);
});

test("terminarSesion con dos hechos arma la sesión con categoría y lugar", () => {
  const s = iniciarSesion(lista, "casa", indice, "2026-11-25");
  s.hechos.plancha = 1;
  s.hechos.silla = 1;
  const r = terminarSesion(s, lista, "2026-11-26", indice);
  assert.deepEqual(r, { fecha: "2026-11-26", listaId: "l-pierna", categoria: "Pierna", lugar: "casa", hechos: ["plancha", "silla"], origen: "lista" });
  assert.equal(validarArchivo({ app: "rutina", version: 1, listas: [], propios: [], historial: [r] }).ok, true);
});

test("terminarSesion guarda los ids usados tras la sustitución, sin repetir", () => {
  const s = iniciarSesion(lista, "gimnasio", indice, "2026-11-25");
  s.hechos.silla = 1;
  s.hechos.plancha = 1;
  s.hechos.remo = 1;
  // silla se adapta a goblet (primer equivalente); remo no tiene equivalente y se conserva
  assert.deepEqual(terminarSesion(s, lista, "2026-11-26", indice).hechos, ["plancha", "goblet", "remo"]);
  s.sustituciones.silla = "prensa";
  assert.deepEqual(terminarSesion(s, lista, "2026-11-26", indice).hechos, ["plancha", "prensa", "remo"]);
  // dos originales que acaban en el mismo ejercicio cuentan una vez
  const dos = { listaId: "x", lugar: "gimnasio", orden: ["silla", "goblet"], sustituciones: {}, hechos: { silla: 1, goblet: 1 }, inicio: "2026-11-25" };
  assert.deepEqual(terminarSesion(dos, { ...lista, id: "x" }, "2026-11-26", indice).hechos, ["goblet"]);
  assert.deepEqual(idsUsados(s, indice), ["plancha", "prensa", "remo"]);
});

test("sesionVigente descarta sesiones mal formadas o de listas borradas", () => {
  const estado = { listas: [lista], sesionActiva: iniciarSesion(lista, "casa", indice, "2026-11-25") };
  assert.equal(sesionVigente(estado), estado.sesionActiva);
  for (const malo of [[], "x", 3, { listaId: "l-pierna" }, { listaId: "l-pierna", lugar: "casa", orden: "silla" },
    { listaId: "l-pierna", lugar: "luna", orden: [] }, { listaId: "otra", lugar: "casa", orden: [] },
    { listaId: "l-pierna", lugar: "casa", orden: [3] }]) {
    const e = { listas: [lista], sesionActiva: malo };
    assert.equal(sesionVigente(e), null, JSON.stringify(malo));
    assert.equal(e.sesionActiva, null);
  }
  // campos opcionales dañados se reparan sin perder el avance
  const e = { listas: [lista], sesionActiva: { listaId: "l-pierna", lugar: "casa", orden: ["silla"], sustituciones: [], hechos: { silla: 1, otra: "x" } } };
  const s = sesionVigente(e);
  assert.deepEqual(s.sustituciones, {});
  assert.deepEqual(s.hechos, { silla: 1 });
  assert.equal(sesionVigente({ listas: [], sesionActiva: null }), null);
});

test("opcionesCambio: mismo músculo principal y siempre la vuelta al sustituto por defecto", () => {
  // silla en gimnasio: por defecto goblet; prensa y hack tienen el mismo patrón y músculo; el de glúteo no
  assert.deepEqual(opcionesCambio("silla", "gimnasio", indice), { defecto: "goblet", ids: ["goblet", "prensa", "hack"] });
  // remo en gimnasio: sin equivalente ni alternativas → sin opciones (se oculta "Cambiar")
  assert.deepEqual(opcionesCambio("remo", "gimnasio", indice), { defecto: "remo", ids: [] });
  // en su propio lugar no se adapta
  assert.deepEqual(opcionesCambio("silla", "casa", indice), { defecto: "silla", ids: [] });
});

test("cambiarSustitucion borra la marca de hecho y volver al defecto quita la sustitución", () => {
  const s = iniciarSesion(lista, "gimnasio", indice, "2026-11-25");
  s.hechos.silla = 1;
  s.hechos.plancha = 1;
  cambiarSustitucion(s, "silla", "prensa", indice);
  assert.deepEqual(s.sustituciones, { silla: "prensa" });
  assert.deepEqual(s.hechos, { plancha: 1 });
  s.hechos.silla = 1;
  cambiarSustitucion(s, "silla", "goblet", indice);
  assert.deepEqual(s.sustituciones, {});
  assert.equal(s.hechos.silla, undefined);
});

test("alternarHecho marca y desmarca por id original", () => {
  const s = iniciarSesion(lista, "casa", indice, "2026-11-25");
  assert.equal(alternarHecho(s, "silla"), true);
  assert.deepEqual(s.hechos, { silla: 1 });
  assert.equal(alternarHecho(s, "silla"), false);
  assert.deepEqual(s.hechos, {});
  assert.equal(alternarHecho(s, "no-esta"), false);
  assert.deepEqual(s.hechos, {});
});

test("listasEmpezables deja fuera las listas sin ejercicios visibles", () => {
  const vacia = { ...lista, id: "vacia", ejercicios: ["borrado"] };
  const sin = { ...lista, id: "sin", ejercicios: [] };
  assert.deepEqual(listasEmpezables([vacia, lista, sin], indice).map((l) => l.id), ["l-pierna"]);
});

test("recomendacionDeHoy usa el historial y, si van juntos, también el plan", () => {
  const cc = { id: "l-cc", nombre: "Todo", categoria: "Cuerpo completo", lugar: "casa", ejercicios: ["silla"], ordenAuto: true, creada: 0 };
  const vacia = { id: "l-vacia", nombre: "Vacía", categoria: "Core", lugar: "casa", ejercicios: ["borrado"], ordenAuto: true, creada: -1 };
  const estado = {
    listas: [vacia, cc, lista], historial: [{ fecha: "2026-11-20", listaId: "l-pierna", categoria: "Pierna", lugar: "casa", hechos: ["silla"], origen: "lista" }],
    days: { 21: { done: true } }, start: "2026-11-03", ajustes: { planYListas: "separados", lugar: "casa" }
  };
  // separados: Cuerpo completo nunca hecha va primero; la vacía nunca se recomienda
  assert.equal(recomendacionDeHoy(estado, indice, "2026-11-25").lista.id, "l-cc");
  // juntos: el día 21 (lunes 24 nov, fuerza) cuenta como Cuerpo completo → ahora toca Pierna
  estado.ajustes.planYListas = "juntos";
  const r = recomendacionDeHoy(estado, indice, "2026-11-25");
  assert.equal(r.lista.id, "l-pierna");
  assert.equal(r.motivo, "Hace 5 días que no haces Pierna");
  assert.equal(recomendacionDeHoy({ ...estado, listas: [vacia] }, indice, "2026-11-25"), null);
});

test("ultimaVez da la fecha más reciente de la lista o null", () => {
  const h = [{ fecha: "2026-11-01", listaId: "a" }, { fecha: "2026-11-09", listaId: "a" }, { fecha: "2026-11-20", listaId: "b" }];
  assert.equal(ultimaVez("a", h), "2026-11-09");
  assert.equal(ultimaVez("c", h), null);
});
