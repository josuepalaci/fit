import test from "node:test";
import assert from "node:assert/strict";
import { exportar, validarArchivo, reemplazar, combinar } from "../js/importar.js";

const prop = (id, nombre) => ({ id, nombre: nombre || id, musculos: { principal: "pecho", secundarios: [] }, tipo: "fuerza", lugar: "casa", equipo: [], patron: "empuje", equivalentes: [], medida: "reps", dosis: "3x10", instrucciones: "x", propio: true });
const lista = (id, ejercicios, extra) => Object.assign({ id, nombre: id, categoria: "Pecho", lugar: "casa", ejercicios, ordenAuto: true, creada: 1 }, extra || {});
const ses = (fecha, listaId) => ({ fecha, listaId, categoria: "Pecho", lugar: "casa", hechos: [], origen: "lista" });
const base = () => ({
  start: "2026-01-01", days: { a: { x: 1 } }, notes: { n: "t" }, weeks: 4, level: "medio", alert: null,
  listas: [lista("l1", ["u-banca"])], propios: [prop("u-banca", "Banca")], historial: [ses("2026-11-01", "l1")],
  sesionActiva: { z: 1 }, ajustes: { planYListas: "separados", lugar: "casa" }, extra: 5,
});
const CAT = new Set(["flexiones"]);

test("exportar devuelve solo las claves esperadas", () => {
  const e = base();
  e.historial.push({ fecha: "2026-11-02", listaId: null, categoria: "x", lugar: "casa", hechos: [], origen: "plan" });
  const r = exportar(e, "2026-11-25");
  assert.deepEqual(Object.keys(r), ["app", "version", "exportado", "listas", "propios", "historial"]);
  assert.equal(r.app, "rutina");
  assert.equal(r.version, 1);
  assert.equal(r.exportado, "2026-11-25");
  assert.equal(r.historial.length, 1);
});

test("validarArchivo rechaza lo inválido", () => {
  assert.equal(validarArchivo(null).ok, false);
  assert.equal(validarArchivo([]).ok, false);
  assert.equal(validarArchivo("x").ok, false);
  assert.equal(validarArchivo({ app: "otra", version: 1 }).ok, false);
  const v = validarArchivo({ app: "rutina", version: 2, listas: [], propios: [], historial: [] });
  assert.equal(v.ok, false);
  assert.ok(v.error.includes("versión"));
  assert.equal(validarArchivo({ app: "rutina", version: 1, listas: "x", propios: [], historial: [] }).ok, false);
  assert.equal(validarArchivo({ app: "rutina", version: 1, listas: [], propios: {}, historial: [] }).ok, false);
  assert.equal(validarArchivo({ app: "rutina", version: 1, listas: [], propios: [], historial: 3 }).ok, false);
});

test("validarArchivo acepta un archivo válido", () => {
  const r = validarArchivo(exportar(base(), "2026-11-25"));
  assert.equal(r.ok, true);
  assert.equal(r.datos.listas.length, 1);
});

test("combinar renombra propio distinto con mismo id y actualiza la lista importada", () => {
  const datos = { listas: [lista("l2", ["u-banca"])], propios: [prop("u-banca", "Otra")], historial: [] };
  const r = combinar(base(), datos, CAT);
  assert.equal(r.propios.length, 2);
  assert.ok(r.propios.some(p => p.id === "u-banca-2"));
  assert.deepEqual(r.listas.find(l => l.id === "l2").ejercicios, ["u-banca-2"]);
  assert.deepEqual(r.listas.find(l => l.id === "l1").ejercicios, ["u-banca"]);
});

test("combinar con tercer choque usa -3 y remapea equivalentes", () => {
  const e = base();
  e.propios.push(prop("u-banca-2", "Z"));
  const b = prop("u-b", "B"); b.equivalentes = ["u-banca"];
  const datos = { listas: [], propios: [prop("u-banca", "Otra"), b], historial: [] };
  const r = combinar(e, datos, CAT);
  assert.ok(r.propios.some(p => p.id === "u-banca-3"));
  assert.deepEqual(r.propios.find(p => p.id === "u-b").equivalentes, ["u-banca-3"]);
});

test("combinar no duplica propio con mismo contenido", () => {
  const datos = { listas: [], propios: [prop("u-banca", "Banca")], historial: [] };
  const r = combinar(base(), datos, CAT);
  assert.equal(r.propios.length, 1);
});

test("propio con id de catálogo se renombra en combinar y reemplazar", () => {
  const datos = { listas: [lista("l9", ["flexiones"])], propios: [prop("flexiones", "F")], historial: [] };
  datos.listas[0].ejercicios = ["flexiones"];
  for (const fn of [combinar, reemplazar]) {
    const r = fn(base(), datos, CAT);
    assert.ok(r.propios.some(p => p.id === "flexiones-2"));
    assert.ok(!r.propios.some(p => p.id === "flexiones"));
    assert.deepEqual(r.listas.find(l => l.id === "l9").ejercicios, ["flexiones-2"]);
  }
});

test("combinar renombra listas que chocan y remapea historial importado", () => {
  const datos = { listas: [lista("l1", [], { nombre: "otra" })], propios: [], historial: [ses("2026-11-05", "l1")] };
  const r = combinar(base(), datos, CAT);
  assert.equal(r.listas.length, 2);
  assert.ok(r.listas.some(l => l.id === "l1-2"));
  assert.ok(r.historial.some(h => h.fecha === "2026-11-05" && h.listaId === "l1-2"));
});

test("combinar conserva nombres duplicados y no repite historial", () => {
  const datos = { listas: [lista("l1", ["u-banca"])], propios: [], historial: [ses("2026-11-01", "l1"), ses("2026-11-06", "l1")] };
  const r = combinar(base(), datos, CAT);
  assert.equal(r.listas.length, 1);
  assert.equal(r.historial.length, 2);
});

test("reemplazar sustituye listas, propios e historial", () => {
  const datos = { listas: [lista("n1", [])], propios: [prop("u-n")], historial: [ses("2026-12-01", "n1")] };
  const r = reemplazar(base(), datos, CAT);
  assert.deepEqual(r.listas.map(l => l.id), ["n1"]);
  assert.deepEqual(r.propios.map(p => p.id), ["u-n"]);
  assert.equal(r.historial.length, 1);
});

test("no muta la entrada ni toca el plan", () => {
  const e = base();
  const copia = JSON.parse(JSON.stringify(e));
  const datos = { listas: [lista("l2", ["u-banca"])], propios: [prop("u-banca", "Otra")], historial: [] };
  const dcopia = JSON.parse(JSON.stringify(datos));
  for (const fn of [combinar, reemplazar]) {
    const r = fn(e, datos, CAT);
    assert.deepEqual(e, copia);
    assert.deepEqual(datos, dcopia);
    ["days", "notes", "weeks", "level", "start", "alert", "ajustes", "sesionActiva", "extra"].forEach(k => assert.deepEqual(r[k], copia[k]));
  }
});
