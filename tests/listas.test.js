import { test } from "node:test";
import assert from "node:assert/strict";
import {
  crearLista, ejerciciosVisibles, editarLista, revisarLista, agregarEjercicio, quitarDeLista,
  moverEjercicio, ordenarAutomatico, borrarLista, agruparListas, CATEGORIAS
} from "../js/vistas/listas.js";
import { ordenarEjercicios } from "../js/ordenador.js";
import { indexar } from "../js/catalogo.js";
import { validarArchivo } from "../js/importar.js";

const E = (id, tipo, principal) => ({ id, nombre: id, tipo, musculos: { principal, secundarios: [] } });
const indice = indexar([
  E("plancha", "core", "core"),
  E("sentadilla", "compuesto", "cuadriceps"),
  E("curl", "aislamiento", "biceps"),
  E("trote", "cardio", "cuerpo-completo"),
  E("circulos", "movilidad", "hombro")
]);
const datos = { nombre: "Pierna casa", categoria: "Pierna", lugar: "casa" };
const copia = (x) => JSON.parse(JSON.stringify(x));
const archivo = (listas) => ({ app: "rutina", version: 1, listas, propios: [], historial: [] });

test("crearLista arma una lista vacía en orden automático", () => {
  assert.deepEqual(crearLista(datos, new Set(), 100),
    { id: "l-pierna-casa", nombre: "Pierna casa", categoria: "Pierna", lugar: "casa", ejercicios: [], ordenAuto: true, creada: 100 });
});

test("crearLista evita ids repetidos, recorta textos y sirve para la copia de seguridad", () => {
  assert.equal(crearLista(datos, new Set(["l-pierna-casa"]), 100).id, "l-pierna-casa-2");
  assert.equal(crearLista(datos, new Set(["l-pierna-casa", "l-pierna-casa-2"]), 100).id, "l-pierna-casa-3");
  const l = crearLista({ nombre: "  Día de brazo ¡ya!  ", categoria: "  ", lugar: "ambos" }, new Set(), 5);
  assert.equal(l.id, "l-dia-de-brazo-ya");
  assert.equal(l.nombre, "Día de brazo ¡ya!");
  assert.equal(l.categoria, "");
  assert.equal(crearLista({ nombre: "¿?", categoria: "", lugar: "casa" }, new Set(), 5).id, "l-lista");
  assert.equal(validarArchivo(archivo([l])).ok, true);
});

test("revisarLista exige nombre y lugar válido", () => {
  assert.deepEqual(revisarLista(datos), {});
  assert.deepEqual(Object.keys(revisarLista({ nombre: "   ", categoria: "", lugar: "parque" })), ["nombre", "lugar"]);
});

test("editarLista mezcla sobre el objeto guardado sin perder campos", () => {
  const l = { ...crearLista(datos, new Set(), 100), ejercicios: ["curl"], ordenAuto: false, nota: "campo desconocido" };
  const r = editarLista(l, { nombre: " Brazo ", categoria: " Hombro y brazos ", lugar: "gimnasio" });
  assert.equal(r, l);
  assert.deepEqual(l, { id: "l-pierna-casa", nombre: "Brazo", categoria: "Hombro y brazos", lugar: "gimnasio", ejercicios: ["curl"], ordenAuto: false, creada: 100, nota: "campo desconocido" });
});

test("ejerciciosVisibles omite ids borrados", () => {
  assert.deepEqual(ejerciciosVisibles({ ordenAuto: false, ejercicios: ["curl", "borrado", "plancha"] }, indice), ["curl", "plancha"]);
});

test("ejerciciosVisibles respeta el orden manual y aplica el automático", () => {
  const ejercicios = ["trote", "plancha", "borrado", "curl", "sentadilla", "circulos"];
  assert.deepEqual(ejerciciosVisibles({ ordenAuto: false, ejercicios }, indice), ["trote", "plancha", "curl", "sentadilla", "circulos"]);
  const auto = ejerciciosVisibles({ ordenAuto: true, ejercicios }, indice);
  assert.deepEqual(auto, ordenarEjercicios(ejercicios, indice));
  assert.deepEqual(auto, ["circulos", "sentadilla", "curl", "plancha", "trote"]);
  assert.deepEqual(ejercicios[0], "trote");
  assert.deepEqual(ejerciciosVisibles({}, indice), []);
});

test("agregarEjercicio y quitarDeLista no duplican", () => {
  const l = crearLista(datos, new Set(), 1);
  assert.equal(agregarEjercicio(l, "curl"), true);
  assert.equal(agregarEjercicio(l, "curl"), false);
  agregarEjercicio(l, "plancha");
  assert.deepEqual(l.ejercicios, ["curl", "plancha"]);
  assert.equal(quitarDeLista(l, "curl"), true);
  assert.equal(quitarDeLista(l, "curl"), false);
  assert.deepEqual(l.ejercicios, ["plancha"]);
});

test("moverEjercicio parte del orden visible y pasa a orden manual", () => {
  const l = { ordenAuto: true, ejercicios: ["trote", "sentadilla", "circulos"] };
  assert.equal(moverEjercicio(l, indice, "trote", -1), true);
  assert.equal(l.ordenAuto, false);
  assert.deepEqual(l.ejercicios, ["circulos", "trote", "sentadilla"]);
  assert.equal(moverEjercicio(l, indice, "circulos", 1), true);
  assert.deepEqual(l.ejercicios, ["trote", "circulos", "sentadilla"]);
});

test("moverEjercicio no hace nada en los extremos ni con ids que no están", () => {
  const l = { ordenAuto: true, ejercicios: ["trote", "sentadilla"] };
  const antes = copia(l);
  assert.equal(moverEjercicio(l, indice, "sentadilla", -1), false);
  assert.equal(moverEjercicio(l, indice, "trote", 1), false);
  assert.equal(moverEjercicio(l, indice, "curl", 1), false);
  assert.deepEqual(l, antes);
});

test("moverEjercicio salta los ids borrados y los conserva en su sitio", () => {
  const l = { ordenAuto: false, ejercicios: ["curl", "borrado", "plancha", "trote"] };
  assert.equal(moverEjercicio(l, indice, "plancha", -1), true);
  assert.deepEqual(l.ejercicios, ["plancha", "borrado", "curl", "trote"]);
  assert.equal(moverEjercicio(l, indice, "borrado", 1), false);
});

test("ordenarAutomatico vuelve al orden automático", () => {
  const l = { ordenAuto: false, ejercicios: ["trote", "circulos"] };
  ordenarAutomatico(l);
  assert.equal(l.ordenAuto, true);
  assert.deepEqual(ejerciciosVisibles(l, indice), ["circulos", "trote"]);
});

test("borrarLista quita la lista y la sesión en curso, pero conserva el historial", () => {
  const listas = [crearLista(datos, new Set(), 1), crearLista(datos, new Set(["l-pierna-casa"]), 2)];
  const historial = [{ fecha: "2026-11-01", listaId: "l-pierna-casa" }];
  const estado = { listas, historial, sesionActiva: { listaId: "l-pierna-casa" } };
  assert.equal(borrarLista(estado, "l-pierna-casa"), true);
  assert.equal(estado.listas, listas);
  assert.deepEqual(listas.map((l) => l.id), ["l-pierna-casa-2"]);
  assert.equal(estado.sesionActiva, null);
  assert.equal(estado.historial.length, 1);
  const otra = { listaId: "x" };
  estado.sesionActiva = otra;
  borrarLista(estado, "l-pierna-casa-2");
  assert.equal(estado.sesionActiva, otra);
  assert.equal(borrarLista(estado, "no-esta"), false);
});

test("agruparListas junta por categoría: sugeridas en su orden, luego libres, sin categoría al final", () => {
  const L = (id, categoria, creada) => ({ id, nombre: id, categoria, creada });
  const g = agruparListas([L("a", "", 1), L("b", "Yoga", 2), L("c", "Core", 3), L("d", "pierna ", 5), L("e", "Pierna", 4), L("f", "Boxeo", 6), L("g", undefined, 0)]);
  assert.deepEqual(g.map((x) => x.categoria), ["Pierna", "Core", "Boxeo", "Yoga", "Sin categoría"]);
  assert.deepEqual(g.map((x) => x.listas.map((l) => l.id)), [["e", "d"], ["c"], ["f"], ["b"], ["g", "a"]]);
  assert.deepEqual(CATEGORIAS, ["Pierna", "Pecho", "Espalda", "Hombro y brazos", "Cuerpo completo", "Core", "Cardio y movilidad"]);
});
