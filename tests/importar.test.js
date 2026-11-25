import test from "node:test";
import assert from "node:assert/strict";
import { exportar, validarArchivo, reemplazar, combinar } from "../js/importar.js";

const prop = (id, nombre) => ({ id, nombre: nombre || id, musculos: { principal: "pecho", secundarios: [] }, tipo: "compuesto", lugar: "casa", equipo: [], patron: "empuje-horizontal", equivalentes: [], medida: "reps", dosis: "3x10", instrucciones: "x", propio: true });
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

const archivo = (cambios) => Object.assign({ app: "rutina", version: 1, listas: [], propios: [], historial: [] }, cambios);
const rechaza = (cambios, patron) => {
  const r = validarArchivo(archivo(cambios));
  assert.equal(r.ok, false, JSON.stringify(cambios));
  assert.match(r.error, patron);
};

test("validarArchivo rechaza el archivo entero si una entrada no es un objeto", () => {
  for (const malo of [null, 1, "a", []]) {
    rechaza({ listas: [lista("l", []), malo] }, /lista 2/);
    rechaza({ propios: [malo] }, /ejercicio propio 1/);
    rechaza({ historial: [malo] }, /historial/);
  }
});

test("validarArchivo valida los campos de cada ejercicio propio", () => {
  const malos = {
    id: ["", 3], nombre: ["", null],
    musculos: [null, [], { principal: "x", secundarios: [] }, { principal: "pecho" }, { principal: "pecho", secundarios: ["x"] }],
    tipo: ["fuerza", undefined], lugar: ["parque"], patron: ["empuje"], medida: ["metros"],
    equipo: ["x", [1]], equivalentes: [undefined, [null]], dosis: ["", " ", 3], instrucciones: [undefined, 2], arte: [4],
  };
  for (const [campo, valores] of Object.entries(malos)) {
    for (const v of valores) rechaza({ propios: [Object.assign(prop("u-a"), { [campo]: v })] }, new RegExp("ejercicio propio 1.*" + campo));
  }
  const bueno = Object.assign(prop("u-a"), { arte: "x", instrucciones: "" });
  assert.equal(validarArchivo(archivo({ propios: [bueno] })).ok, true);
});

test("validarArchivo valida los campos de cada lista", () => {
  const malos = { id: ["", 1], nombre: [1], categoria: [null], lugar: ["parque"], ejercicios: ["abc", [1], undefined], ordenAuto: ["true"], creada: ["1", Infinity, NaN] };
  for (const [campo, valores] of Object.entries(malos)) {
    for (const v of valores) rechaza({ listas: [lista("l", [], { [campo]: v })] }, new RegExp("lista 1.*" + campo));
  }
  assert.equal(validarArchivo(archivo({ listas: [lista("l", [], { lugar: "ambos", nombre: "" })] })).ok, true);
});

test("validarArchivo valida los campos del historial", () => {
  const malos = { fecha: ["abc", "2026-02-30", "2026-13-01", "2026-1-5", 20261101, ""], listaId: [3, undefined], categoria: [null], lugar: ["ambos"], hechos: ["x", [1]], origen: ["otro", "plan", undefined] };
  for (const [campo, valores] of Object.entries(malos)) {
    for (const v of valores) rechaza({ historial: [Object.assign(ses("2026-11-01", "l"), { [campo]: v })] }, new RegExp("historial.*" + campo));
  }
  const bueno = ses("2028-02-29", null);
  assert.equal(validarArchivo(archivo({ historial: [bueno] })).ok, true);
});

const conEq = (id, nombre, equivalentes) => Object.assign(prop(id, nombre), { equivalentes });
const dosVeces = (estado, datos) => {
  assert.equal(validarArchivo(archivo(datos)).ok, true);
  const uno = combinar(estado, datos, CAT);
  const dos = combinar(uno, datos, CAT);
  assert.deepEqual(dos.propios, uno.propios);
  assert.deepEqual(dos.listas, uno.listas);
  assert.deepEqual(dos.historial, uno.historial);
  return uno;
};

test("combinar dos veces no cambia nada, con equivalentes a otro propio renombrado", () => {
  const e = base();
  e.propios.push(prop("u-remo", "Remo"));
  const datos = {
    propios: [conEq("u-a", "A", ["u-banca"]), prop("u-banca", "Otra"), conEq("u-remo", "Otro remo", [])],
    listas: [lista("l1", ["u-banca", "u-a", "u-remo"])],
    historial: [ses("2026-11-05", "l1")],
  };
  const r = dosVeces(e, datos);
  assert.deepEqual(r.propios.find(p => p.id === "u-a").equivalentes, ["u-banca-2"]);
  assert.equal(r.propios.length, 5);
  assert.equal(r.listas.length, 2);
  assert.equal(r.historial.length, 2);
});

test("combinar dos veces con equivalentes mutuos y renombrados", () => {
  const e = base();
  e.propios.push(prop("u-remo", "Remo"));
  const datos = { propios: [conEq("u-banca", "B2", ["u-remo"]), conEq("u-remo", "R2", ["u-banca"])], listas: [], historial: [] };
  const r = dosVeces(e, datos);
  assert.equal(r.propios.length, 4);
  assert.deepEqual(r.propios.find(p => p.id === "u-banca-2").equivalentes, ["u-remo-2"]);
});

test("combinar renombra un propio igual cuyo equivalente cambió, y es estable", () => {
  const e = base();
  e.propios = [conEq("u-a", "A", ["u-banca"]), prop("u-banca", "Banca")];
  const datos = { propios: [conEq("u-a", "A", ["u-banca"]), prop("u-banca", "Otra")], listas: [], historial: [] };
  const r = dosVeces(e, datos);
  assert.deepEqual(r.propios.find(p => p.id === "u-a-2").equivalentes, ["u-banca-2"]);
  assert.deepEqual(r.propios.find(p => p.id === "u-a").equivalentes, ["u-banca"]);
});

test("combinar dos veces con id de catálogo e ids repetidos en el archivo", () => {
  const datos = {
    propios: [prop("flexiones", "F"), prop("u-banca", "Uno"), prop("u-banca", "Dos"), prop("u-banca", "Dos")],
    listas: [lista("l1", ["flexiones"]), lista("l1", ["u-banca"])],
    historial: [ses("2026-11-05", "l1")],
  };
  const r = dosVeces(base(), datos);
  assert.equal(r.propios.length, 4);
  assert.equal(r.listas.length, 3);
});

test("validarArchivo rechaza sesiones de plan y conserva las de listas ausentes", () => {
  rechaza({ historial: [ses("2026-11-01", "l"), Object.assign(ses("2026-11-02", null), { origen: "plan" })] }, /historial 2.*origen/);
  const v = validarArchivo(archivo({ historial: [ses("2026-11-01", "borrada")] }));
  assert.equal(v.ok, true);
  for (const fn of [combinar, reemplazar]) {
    assert.ok(fn(base(), v.datos, CAT).historial.some(h => h.listaId === "borrada"));
  }
});
