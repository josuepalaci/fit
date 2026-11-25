import { test } from "node:test";
import assert from "node:assert/strict";
import { filtrar, nuevoIdPropio, SIN_EQUIPO, armarPropio, revisarPropio, quitarEjercicio, enCuantasListas } from "../js/vistas/biblioteca.js";
import { validarArchivo } from "../js/importar.js";

const E = (id, nombre, principal, lugar, equipo = []) => ({ id, nombre, musculos: { principal, secundarios: [] }, lugar, equipo });
const lista = [
  E("goblet", "Sentadilla goblet", "cuadriceps", "gimnasio", ["mancuernas"]),
  E("silla", "Sentadilla con silla", "cuadriceps", "casa", ["silla"]),
  E("plancha", "Plancha", "core", "ambos"),
  E("remo", "Remo con mancuerna", "espalda", "gimnasio", ["mancuernas", "banco"]),
  E("curl", "Curl de bíceps", "biceps", "casa", ["botellas"])
];
const ids = (r) => r.map((e) => e.id);
const vacio = { texto: "", grupo: null, lugar: null, equipo: null };

test("filtrar por texto ignora mayúsculas y acentos", () => {
  assert.deepEqual(ids(filtrar(lista, { ...vacio, texto: "sentadilla" })), ["goblet", "silla"]);
  assert.deepEqual(ids(filtrar(lista, { ...vacio, texto: "SENTADILLA Goblet" })), ["goblet"]);
  assert.deepEqual(ids(filtrar([E("x", "sentadilla", "cuadriceps", "casa")], { ...vacio, texto: "Séntadilla" })), ["x"]);
  assert.deepEqual(ids(filtrar(lista, { ...vacio, texto: "biceps" })), ["curl"]);
  assert.deepEqual(ids(filtrar(lista, { ...vacio, texto: "   " })), ids(lista));
});

test("filtrar por lugar incluye los de ambos", () => {
  assert.deepEqual(ids(filtrar(lista, { ...vacio, lugar: "casa" })), ["silla", "plancha", "curl"]);
  assert.deepEqual(ids(filtrar(lista, { ...vacio, lugar: "gimnasio" })), ["goblet", "plancha", "remo"]);
});

test("filtrar por grupo y equipo, y combinados", () => {
  assert.deepEqual(ids(filtrar(lista, { ...vacio, grupo: "pierna" })), ["goblet", "silla"]);
  assert.deepEqual(ids(filtrar(lista, { ...vacio, grupo: "brazo" })), ["curl"]);
  assert.deepEqual(ids(filtrar(lista, { ...vacio, equipo: "mancuernas" })), ["goblet", "remo"]);
  assert.deepEqual(ids(filtrar(lista, { ...vacio, equipo: SIN_EQUIPO })), ["plancha"]);
  assert.deepEqual(ids(filtrar(lista, { texto: "sentadilla", grupo: "pierna", lugar: "casa", equipo: null })), ["silla"]);
  assert.deepEqual(ids(filtrar(lista, { texto: "remo", grupo: "espalda", lugar: "casa", equipo: null })), []);
});

test("nuevoIdPropio hace un slug con prefijo u- y evita repetidos", () => {
  assert.equal(nuevoIdPropio("Press de banca", new Set()), "u-press-de-banca");
  assert.equal(nuevoIdPropio("Press de banca", new Set(["u-press-de-banca"])), "u-press-de-banca-2");
  assert.equal(nuevoIdPropio("Press de banca", new Set(["u-press-de-banca", "u-press-de-banca-2"])), "u-press-de-banca-3");
  assert.equal(nuevoIdPropio("Sentadilla búlgara!", new Set()), "u-sentadilla-bulgara");
  assert.equal(nuevoIdPropio("  ¿¡ !? ", new Set()), "u-ejercicio");
  assert.match(nuevoIdPropio("Ñandú  3×10  (pesado)", new Set()), /^u-[a-z0-9]+(-[a-z0-9]+)*$/);
});

const datos = { nombre: "  Remo con toalla ", principal: "espalda", secundarios: ["biceps"], tipo: "compuesto", lugar: "casa", patron: "tiron-horizontal", medida: "reps", dosis: "3×10", equipo: ["toalla"], equivalentes: ["remo"], instrucciones: "Tira." };

test("armarPropio produce un ejercicio que la importación acepta", () => {
  const p = armarPropio(datos, new Set(["u-remo-con-toalla"]));
  assert.equal(p.id, "u-remo-con-toalla-2");
  assert.equal(p.nombre, "Remo con toalla");
  assert.equal(p.propio, true);
  const r = validarArchivo({ app: "rutina", version: 1, listas: [], propios: [p], historial: [] });
  assert.equal(r.ok, true, r.error);
  /* al editar se conserva el id y el arte */
  const ed = armarPropio({ ...datos, nombre: "Otro" }, new Set(), { id: "u-x", arte: "silla" });
  assert.equal(ed.id, "u-x");
  assert.equal(ed.arte, "silla");
});

test("armarPropio al editar conserva los campos desconocidos y el arte existente", () => {
  const previo = { id: "u-x", nombre: "Viejo", musculos: { principal: "core", secundarios: [], detalle: "x" }, arte: "arte-de-otra-version", nota: "importada", extra: { a: 1 }, propio: true, dosis: "1×1" };
  const ed = armarPropio({ ...datos, nombre: "Nuevo" }, new Set(), previo);
  assert.equal(ed.id, "u-x");
  assert.equal(ed.nombre, "Nuevo");
  assert.equal(ed.dosis, "3×10");
  assert.equal(ed.arte, "arte-de-otra-version");
  assert.equal(ed.nota, "importada");
  assert.deepEqual(ed.extra, { a: 1 });
  assert.deepEqual(ed.musculos, { principal: "espalda", secundarios: ["biceps"], detalle: "x" });
  assert.equal(previo.nombre, "Viejo");
});

test("revisarPropio exige nombre, dosis y una duración válida para medida tiempo", () => {
  assert.deepEqual(revisarPropio(datos), {});
  assert.ok(revisarPropio({ ...datos, nombre: " " }).nombre);
  assert.ok(revisarPropio({ ...datos, dosis: "" }).dosis);
  assert.ok(revisarPropio({ ...datos, medida: "tiempo", dosis: "3 vueltas" }).dosis);
  assert.deepEqual(revisarPropio({ ...datos, medida: "tiempo", dosis: "3×30 s" }), {});
  assert.ok(revisarPropio({ ...datos, principal: "cola" }).principal);
});

test("quitarEjercicio lo saca de listas, equivalentes y sesión activa, mutando el estado", () => {
  const estado = {
    listas: [{ id: "a", ejercicios: ["u-x", "goblet", "u-x"] }, { id: "b", ejercicios: ["goblet"] }],
    propios: [{ id: "u-x", equivalentes: [] }, { id: "u-y", equivalentes: ["u-x", "goblet"] }],
    sesionActiva: { orden: ["u-x", "goblet"], sustituciones: { "u-x": "silla", goblet: "u-x" }, hechos: { "u-x": 1, goblet: 1 } }
  };
  const listas = estado.listas;
  assert.equal(enCuantasListas(estado, "u-x"), 1);
  quitarEjercicio(estado, "u-x");
  assert.equal(estado.listas, listas);
  assert.deepEqual(estado.listas.map((l) => l.ejercicios), [["goblet"], ["goblet"]]);
  assert.deepEqual(estado.propios, [{ id: "u-y", equivalentes: ["goblet"] }]);
  assert.deepEqual(estado.sesionActiva, { orden: ["goblet"], sustituciones: {}, hechos: { goblet: 1 } });
  const sin = { listas: [], propios: [], sesionActiva: null };
  quitarEjercicio(sin, "u-z");
  assert.equal(sin.sesionActiva, null);
});
