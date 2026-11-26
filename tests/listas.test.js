import { test } from "node:test";
import assert from "node:assert/strict";
import {
  crearLista, ejerciciosVisibles, editarLista, revisarLista, agregarEjercicio, quitarDeLista,
  moverEjercicio, ordenarAutomatico, borrarLista, agruparListas, CATEGORIAS,
  alternarFijado, ponerDosis, restaurarLista, esListaPlan
} from "../js/vistas/listas.js";
import { listaPlanOriginal, LISTAS_PLAN } from "../js/semilla.js";
import { ordenarEjercicios } from "../js/ordenador.js";
import { indexar } from "../js/catalogo.js";
import { validarArchivo } from "../js/importar.js";
import { adaptarLista } from "../js/niveles.js";
import { dosisPara } from "../js/dosis.js";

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

/* ---------- grupo del plan, fijar y dosis ---------- */
const plan = (id, creada) => listaPlanOriginal(id, creada);
const archivo2 = (listas) => ({ ...archivo(listas), version: 2, days: {}, notes: {}, start: "2026-11-02", weeks: 4, level: "intermedio" });

test("agruparListas pone primero el Plan semanal en el orden fijo y lo saca de las categorías", () => {
  const L = (id, categoria, creada) => ({ id, nombre: id, categoria, creada });
  const listas = [L("a", "Core", 1), plan("plan-minima", 0), plan("plan-fuerza-b", 9), L("b", "Plan semanal", 2), plan("plan-fuerza-a", 50)];
  const g = agruparListas(listas);
  assert.deepEqual(g[0], { categoria: "Plan semanal", plan: true, listas: [listas[4], listas[2], listas[1]] });
  assert.deepEqual(g.slice(1).map((x) => [x.categoria, x.plan, x.listas.map((l) => l.id)]), [["Core", undefined, ["a"]], ["Plan semanal", undefined, ["b"]]]);
  assert.equal(esListaPlan(listas[1]), true);
  assert.equal(esListaPlan(listas[3]), false);
});

test("borrarLista y editarLista no tocan las listas del plan; ordenarAutomatico tampoco", () => {
  const fa = plan("plan-fuerza-a", 1);
  const estado = { listas: [fa], historial: [], sesionActiva: { listaId: "plan-fuerza-a" } };
  assert.equal(borrarLista(estado, "plan-fuerza-a"), false);
  assert.equal(estado.listas.length, 1);
  assert.ok(estado.sesionActiva);
  const antes = copia(fa);
  assert.equal(editarLista(fa, { nombre: "Otra", categoria: "Pierna", lugar: "gimnasio" }), fa);
  ordenarAutomatico(fa);
  assert.deepEqual(fa, antes);
});

test("alternarFijado fija y suelta solo ejercicios de la lista", () => {
  const l = { id: "l-x", ejercicios: ["curl", "plancha"] };
  assert.equal(alternarFijado(l, "curl"), true);
  assert.deepEqual(l.fijados, ["curl"]);
  assert.equal(alternarFijado(l, "plancha"), true);
  assert.equal(alternarFijado(l, "curl"), false);
  assert.deepEqual(l.fijados, ["plancha"]);
  assert.equal(alternarFijado(l, "plancha"), false);
  assert.equal("fijados" in l, false);
  assert.equal(alternarFijado(l, "no-esta"), false);
  assert.equal("fijados" in l, false);
});

test("ponerDosis recorta, fija el ejercicio, quita con texto vacío y no deja un objeto vacío", () => {
  const l = { id: "l-x", ejercicios: ["curl", "plancha"] };
  ponerDosis(l, "curl", "  4×12  ");
  assert.deepEqual(l.fijados, ["curl"]);
  ponerDosis(l, "plancha", "3×40 s");
  assert.deepEqual(l.dosis, { curl: "4×12", plancha: "3×40 s" });
  assert.deepEqual(l.fijados, ["curl", "plancha"]);
  ponerDosis(l, "curl", "4×10");
  assert.deepEqual(l.fijados, ["curl", "plancha"]);
  ponerDosis(l, "curl", "   ");
  assert.deepEqual(l.dosis, { plancha: "3×40 s" });
  assert.deepEqual(l.fijados, ["curl", "plancha"], "borrar la dosis no suelta el ejercicio");
  ponerDosis(l, "plancha", "");
  assert.equal("dosis" in l, false);
  ponerDosis(l, "no-esta", "3×10");
  ponerDosis(l, "__proto__", "3×10");
  assert.equal("dosis" in l, false);
  assert.deepEqual(l.fijados, ["curl", "plancha"]);
});

test("soltar un ejercicio con dosis conserva la dosis", () => {
  const l = { id: "l-x", ejercicios: ["curl"] };
  ponerDosis(l, "curl", "4×12");
  assert.equal(alternarFijado(l, "curl"), false);
  assert.equal("fijados" in l, false);
  assert.deepEqual(l.dosis, { curl: "4×12" });
});

test("con dosis escrita el nivel no sustituye el ejercicio y la sesión usa esa dosis", () => {
  const ix = indexar([
    { ...E("silla", "compuesto", "cuadriceps"), lugar: "casa", familia: "sent", nivel: 1, dosis: "3×10" },
    { ...E("libre", "compuesto", "cuadriceps"), lugar: "casa", familia: "sent", nivel: 2, dosis: "3×12" }
  ]);
  const l = { id: "l-x", ejercicios: ["libre"] };
  const usar = () => adaptarLista(l.ejercicios, { lugar: "casa", nivel: "principiante", sustituciones: {}, fijados: l.fijados }, ix)[0].usar;
  assert.equal(usar(), "silla");
  ponerDosis(l, "libre", "5×5");
  assert.equal(usar(), "libre");
  assert.equal(dosisPara({ ejercicio: ix.get("libre"), lista: l, idOriginal: "libre", usar: "libre", nivel: "principiante" }), "5×5");
  assert.equal(dosisPara({ ejercicio: ix.get("libre"), lista: { ...l, grupo: "plan" }, idOriginal: "libre", usar: "libre", nivel: "principiante", seriesSemana: 1 }), "5×5");
});

test("quitarDeLista también quita su fijado y su dosis", () => {
  const l = { id: "l-x", ejercicios: ["curl", "plancha"], fijados: ["curl", "plancha"], dosis: { curl: "4×12" } };
  quitarDeLista(l, "curl");
  assert.deepEqual(l, { id: "l-x", ejercicios: ["plancha"], fijados: ["plancha"] });
  quitarDeLista(l, "plancha");
  assert.deepEqual(l, { id: "l-x", ejercicios: [] });
});

test("una lista del plan editada (fijados, dosis, orden) sigue pasando la copia de seguridad", () => {
  const fa = plan("plan-fuerza-a", 1);
  const resto = LISTAS_PLAN.filter((x) => x.id !== fa.id).map((x) => plan(x.id, 1));
  agregarEjercicio(fa, "curl");
  alternarFijado(fa, "curl");
  ponerDosis(fa, "curl", " 2×8 ");
  moverEjercicio(fa, indexar([...fa.ejercicios].map((id) => E(id, "compuesto", "cuadriceps"))), "curl", -1);
  quitarDeLista(fa, "elevacion-talones");
  assert.equal(fa.ordenAuto, false);
  assert.equal(validarArchivo(archivo2([fa, ...resto])).ok, true);
});

test("restaurarLista vuelve al original solo listas del plan y descarta su sesión en curso", () => {
  const fa = plan("plan-fuerza-a", 1);
  fa.ejercicios = ["curl"]; fa.fijados = ["curl"]; fa.dosis = { curl: "1×1" };
  const otra = { listaId: "plan-fuerza-b" };
  const estado = { listas: [fa, { id: "l-x", ejercicios: [] }], sesionActiva: otra };
  assert.equal(restaurarLista(estado, "plan-fuerza-a", 7), true);
  assert.equal(estado.listas[0], fa);
  assert.deepEqual(fa, listaPlanOriginal("plan-fuerza-a", 7));
  assert.equal(estado.sesionActiva, otra);
  estado.sesionActiva = { listaId: "plan-fuerza-a" };
  restaurarLista(estado, "plan-fuerza-a", 7);
  assert.equal(estado.sesionActiva, null);
  assert.equal(restaurarLista(estado, "l-x", 7), false);
  assert.equal(restaurarLista(estado, "plan-caminata", 7), true);
  assert.equal(estado.listas[2].id, "plan-caminata");
});
