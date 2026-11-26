import test from "node:test";
import assert from "node:assert/strict";
import { exportar, validarArchivo, reemplazar, combinar } from "../js/importar.js";

const prop = (id, nombre) => ({ id, nombre: nombre || id, musculos: { principal: "pecho", secundarios: [] }, tipo: "compuesto", lugar: "casa", equipo: [], patron: "empuje-horizontal", equivalentes: [], medida: "reps", dosis: "3x10", instrucciones: "x", propio: true });
const lista = (id, ejercicios, extra) => Object.assign({ id, nombre: id, categoria: "Pecho", lugar: "casa", ejercicios, ordenAuto: true, creada: 1 }, extra || {});
const ses = (fecha, listaId) => ({ fecha, listaId, categoria: "Pecho", lugar: "casa", hechos: [], origen: "lista" });
const base = () => ({
  start: "2026-01-01", days: { a: { x: 1 } }, notes: { n: "t" }, weeks: 4, level: "intermedio", alert: null,
  listas: [lista("l1", ["u-banca"])], propios: [prop("u-banca", "Banca")], historial: [ses("2026-11-01", "l1")],
  sesionActiva: { z: 1 }, ajustes: { planYListas: "separados", lugar: "casa" }, extra: 5,
});
const CAT = new Set(["flexiones"]);

test("exportar devuelve la versión 2 con todo el historial y el avance", () => {
  const e = base();
  e.historial.push({ fecha: "2026-11-02", listaId: null, categoria: "x", lugar: "casa", hechos: [], origen: "plan" });
  const r = exportar(e, "2026-11-25");
  assert.deepEqual(Object.keys(r), ["app", "version", "exportado", "listas", "propios", "historial", "days", "notes", "start", "weeks", "level"]);
  assert.equal(r.app, "rutina");
  assert.equal(r.version, 2);
  assert.equal(r.exportado, "2026-11-25");
  assert.equal(r.historial.length, 2);
  assert.deepEqual(r.days, e.days);
  assert.deepEqual(r.notes, e.notes);
});

test("validarArchivo rechaza lo inválido", () => {
  assert.equal(validarArchivo(null).ok, false);
  assert.equal(validarArchivo([]).ok, false);
  assert.equal(validarArchivo("x").ok, false);
  assert.equal(validarArchivo({ app: "otra", version: 1 }).ok, false);
  const v = validarArchivo({ app: "rutina", version: 3, listas: [], propios: [], historial: [] });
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

/* ---------- versión 2 ---------- */
import { normalizarEstado } from "../js/estado.js";
import { sembrar, migrarAvance, listaPlanOriginal, LISTAS_PLAN } from "../js/semilla.js";

const conPlan = () => {
  const e = normalizarEstado({
    start: "2026-11-02", days: { 0: { done: true, energy: 4, effort: 5 }, 2: { done: true, min: true } }, notes: { 0: "bien" },
    weeks: 8, level: "intermedio", alert: false,
    propios: [prop("u-banca", "Banca")],
    historial: [{ fecha: "2026-11-20", listaId: "l1", categoria: "Pecho", lugar: "casa", hechos: ["u-banca"], origen: "lista" }],
  }, "2026-11-02");
  sembrar(e, 7);
  e.listas.push(lista("l1", ["u-banca"]));
  migrarAvance(e);
  return e;
};
const ida = (e) => JSON.parse(JSON.stringify(exportar(e, "2026-11-25")));
const v2 = (cambios) => Object.assign(ida(conPlan()), cambios);
const SALDO = ["listas", "propios", "historial", "days", "notes", "start", "weeks", "level"];
const sesV2 = (id, fecha, listaId, extra) => Object.assign({ id, fecha, listaId, categoria: "Pecho", lugar: "casa", hechos: [], total: 2, completa: false, origen: "lista" }, extra || {});
const rechazaV2 = (cambios, patron) => {
  const r = validarArchivo(v2(cambios));
  assert.equal(r.ok, false, JSON.stringify(cambios));
  assert.match(r.error, patron);
};

test("v2: ida y vuelta de un estado con plan", () => {
  const e = conPlan();
  const v = validarArchivo(ida(e));
  assert.equal(v.ok, true, v.error);
  assert.equal(v.datos.version, 2);
  const vacio = normalizarEstado({}, "2030-01-06");
  const r = reemplazar(vacio, v.datos, CAT);
  const x = ida(e);
  for (const k of SALDO) assert.deepEqual(r[k], k === "historial" ? x.historial : e[k], k);
  assert.ok(r.historial.some((s) => s.origen === "plan"));
  assert.deepEqual(ida(r), x);
});

test("v2: exportar normaliza sesiones sin id, total ni completa y siempre pasa la validación", () => {
  const e = conPlan();
  e.historial.push({ fecha: "2026-11-20", listaId: "l1", categoria: "Pecho", lugar: "casa", hechos: ["u-banca"], origen: "lista" });
  e.historial.push({ id: e.historial[0].id, fecha: "2026-11-20", listaId: "l1", categoria: "Pecho", lugar: "casa", hechos: [], origen: "lista" });
  const antes = JSON.stringify(e);
  const x = exportar(e, "2026-11-25");
  assert.equal(JSON.stringify(e), antes);
  assert.equal(new Set(x.historial.map((s) => s.id)).size, x.historial.length);
  for (const s of x.historial) {
    assert.ok(typeof s.id === "string" && s.id);
    assert.equal(typeof s.completa, "boolean");
    assert.ok(Number.isFinite(s.total));
  }
  assert.deepEqual(exportar(e, "2026-11-25"), x);
  assert.equal(validarArchivo(JSON.parse(JSON.stringify(x))).ok, true);
});

test("v1: se acepta y no toca el avance ni las listas y sesiones del plan locales", () => {
  const e = conPlan();
  e.listas[0].nombre = "Mi fuerza A";
  const editada = listaPlanOriginal("plan-fuerza-a", 1);
  editada.ejercicios = ["flexiones"];
  const datos = validarArchivo(archivo({ listas: [editada, lista("l9", [])], historial: [ses("2026-11-21", "l9")] }));
  assert.equal(datos.ok, true, datos.error);
  for (const fn of [reemplazar, combinar]) {
    const r = fn(e, datos.datos, CAT);
    for (const k of ["days", "notes", "start", "weeks", "level"]) assert.deepEqual(r[k], e[k], k);
    assert.deepEqual(r.listas.filter((l) => l.grupo === "plan"), e.listas.filter((l) => l.grupo === "plan"));
    assert.deepEqual(r.historial.filter((s) => s.origen === "plan"), e.historial.filter((s) => s.origen === "plan"));
    assert.ok(r.listas.some((l) => l.id === "l9"));
    assert.ok(r.historial.every((s) => typeof s.id === "string" && s.id && typeof s.completa === "boolean"));
    assert.equal(new Set(r.historial.map((s) => s.id)).size, r.historial.length);
  }
});

test("v2: dos sesiones del mismo día y lista sobreviven a combinar, y combinar dos veces no duplica", () => {
  const e = conPlan();
  const local = ida(e).historial.find((s) => s.origen === "lista");
  const datos = validarArchivo(v2({
    historial: [
      sesV2("s-2026-11-24-1", "2026-11-24", "l1"), sesV2("s-2026-11-24-2", "2026-11-24", "l1", { hechos: ["u-banca"] }),
      sesV2(local.id, local.fecha, "l1", { hechos: ["otro"] }), JSON.parse(JSON.stringify(local)),
    ],
  }));
  assert.equal(datos.ok, true, datos.error);
  const uno = combinar(e, datos.datos, CAT);
  assert.equal(uno.historial.length, e.historial.length + 3);
  assert.equal(uno.historial.filter((s) => s.fecha === "2026-11-24").length, 2);
  assert.equal(new Set(uno.historial.map((s) => s.id)).size, uno.historial.length);
  const dos = combinar(uno, datos.datos, CAT);
  for (const k of SALDO) assert.deepEqual(dos[k], uno[k], k);
  /* el respaldo propio, sin total en las sesiones locales, tampoco duplica */
  const propio = combinar(e, validarArchivo(ida(e)).datos, CAT);
  assert.equal(propio.historial.length, e.historial.length);
  assert.deepEqual(propio.historial.map((s) => s.id), e.historial.map((s) => s.id));
});

test("v2: la lista del plan editada localmente no se pisa al combinar y sí al reemplazar", () => {
  const e = conPlan();
  e.listas.find((l) => l.id === "plan-fuerza-a").ejercicios = ["mio"];
  const archivo2 = validarArchivo(ida(conPlan())).datos;
  const c = combinar(e, archivo2, CAT);
  assert.deepEqual(c.listas.find((l) => l.id === "plan-fuerza-a").ejercicios, ["mio"]);
  assert.equal(c.listas.filter((l) => l.grupo === "plan").length, 6);
  assert.ok(!c.listas.some((l) => /^plan-.*-\d+$/.test(l.id)));
  const r = reemplazar(e, archivo2, CAT);
  assert.deepEqual(r.listas.find((l) => l.id === "plan-fuerza-a").ejercicios, LISTAS_PLAN[0].ejercicios);
});

test("v2: combinar completa días y notas ausentes y conserva inicio, semanas y nivel locales", () => {
  const e = conPlan();
  const datos = validarArchivo(v2({ days: { 0: { done: false }, 5: { done: true } }, notes: { 0: "otra", 1: "nueva" }, start: "2026-01-05", weeks: 12, level: "experto" }));
  assert.equal(datos.ok, true, datos.error);
  const r = combinar(e, datos.datos, CAT);
  assert.deepEqual(r.days, { ...e.days, 5: { done: true } });
  assert.deepEqual(r.notes, { 0: "bien", 1: "nueva" });
  assert.deepEqual([r.start, r.weeks, r.level], [e.start, e.weeks, e.level]);
});

test("v2: reemplazar con un archivo sin listas del plan las restaura originales", () => {
  const datos = validarArchivo(v2({ listas: [lista("l1", [])] }));
  assert.equal(datos.ok, true, datos.error);
  const r = reemplazar(conPlan(), datos.datos, CAT);
  assert.deepEqual(r.listas.filter((l) => l.grupo === "plan").map((l) => l.id), LISTAS_PLAN.map((l) => l.id));
});

test("v2: rechaza avance, nivel y secciones inválidos", () => {
  rechazaV2({ weeks: 99 }, /weeks/);
  rechazaV2({ weeks: 3 }, /weeks/);
  rechazaV2({ weeks: 4.5 }, /weeks/);
  rechazaV2({ level: "medio" }, /level/);
  rechazaV2({ start: "2026-02-30" }, /start/);
  rechazaV2({ days: [] }, /days/);
  rechazaV2({ days: { 0: 1 } }, /days/);
  rechazaV2({ days: { 0: null } }, /days/);
  rechazaV2({ notes: { 0: 3 } }, /notes/);
  rechazaV2({ notes: null }, /notes/);
});

test("v2: valida cada sesión del historial", () => {
  const malos = {
    id: ["", 3, undefined], fecha: ["2026-02-30"], listaId: [3], categoria: [null], lugar: ["ambos"], hechos: [[1]],
    total: [undefined, "2", -1, NaN], completa: [undefined, "si"], origen: ["otro"], nivel: ["medio", 2],
    energia: ["4"], esfuerzo: ["5"], minima: ["si"], rutina: [null, 3, { semana: -1, slot: 0 }, { semana: 0, slot: 7 }, { semana: 0 }],
  };
  for (const [campo, valores] of Object.entries(malos)) {
    for (const v of valores) rechazaV2({ historial: [sesV2("a", "2026-11-01", "l1", { [campo]: v })] }, new RegExp("historial 1.*" + campo));
  }
  const bueno = sesV2("a", "2026-11-01", null, { origen: "plan", nivel: "experto", energia: 3, esfuerzo: 6, minima: true, rutina: { semana: 2, slot: 6 } });
  assert.equal(validarArchivo(v2({ historial: [bueno] })).ok, true);
});

test("listas: grupo solo del plan y en sus ids; fijados y dosis válidos; ids del plan reservados", () => {
  for (const fn of [archivo, v2]) {
    const no = (listas, patron) => {
      const r = validarArchivo(fn({ listas }));
      assert.equal(r.ok, false, JSON.stringify(listas));
      assert.match(r.error, patron);
    };
    no([lista("l1", [], { grupo: "plan" })], /lista 1.*grupo/);
    no([lista("plan-fuerza-a", [])], /lista 1.*grupo/);
    no([Object.assign(listaPlanOriginal("plan-minima", 1), { grupo: "otro" })], /lista 1.*grupo/);
    no([listaPlanOriginal("plan-caminata", 1), listaPlanOriginal("plan-caminata", 1)], /lista 2/);
    no([lista("l1", [], { fijados: "x" })], /lista 1.*fijados/);
    no([lista("l1", [], { fijados: [1] })], /lista 1.*fijados/);
    no([lista("l1", [], { dosis: [] })], /lista 1.*dosis/);
    no([lista("l1", [], { dosis: { a: "" } })], /lista 1.*dosis/);
    no([lista("l1", [], { dosis: { a: 3 } })], /lista 1.*dosis/);
    for (const k of ["__proto__", "constructor", "prototype"]) {
      no([JSON.parse('{"id":"l1","nombre":"l","categoria":"","lugar":"casa","ejercicios":[],"ordenAuto":true,"creada":1,"dosis":{"' + k + '":"1×5"}}')], /dosis/);
    }
    const ok = validarArchivo(fn({ listas: [listaPlanOriginal("plan-minima", 1), lista("l1", ["a"], { fijados: ["a"], dosis: { a: "2×8" } })] }));
    assert.equal(ok.ok, true, ok.error);
  }
});

test("propios: familia texto y nivel 1 a 3", () => {
  const malos = { familia: [3, null], nivel: [0, 4, 1.5, "2"] };
  for (const [campo, valores] of Object.entries(malos)) {
    for (const v of valores) rechaza({ propios: [Object.assign(prop("u-a"), { [campo]: v })] }, new RegExp("ejercicio propio 1.*" + campo));
  }
  assert.equal(validarArchivo(archivo({ propios: [Object.assign(prop("u-a"), { familia: "sentadilla", nivel: 2 })] })).ok, true);
});

test("ninguna importación contamina prototipos", () => {
  const malos = [
    '{"days":{"__proto__":{"done":true}}}',
    '{"days":{"0":{"__proto__":{"x":1}}}}',
    '{"notes":{"constructor":"x"}}',
    '{"historial":[{"id":"a","fecha":"2026-11-01","listaId":null,"categoria":"","lugar":"casa","hechos":[],"total":0,"completa":true,"origen":"lista","__proto__":{"x":1}}]}',
    '{"propios":[{"id":"__proto__","nombre":"x","musculos":{"principal":"pecho","secundarios":[]},"tipo":"compuesto","lugar":"casa","equipo":[],"patron":"empuje-horizontal","equivalentes":[],"medida":"reps","dosis":"3x10","instrucciones":""}]}',
  ];
  for (const m of malos) {
    const r = validarArchivo(Object.assign(ida(conPlan()), JSON.parse(m)));
    assert.equal(r.ok, false, m);
    assert.ok(r.error.length > 10);
  }
  const v1 = JSON.parse('{"app":"rutina","version":1,"listas":[],"propios":[],"historial":[{"fecha":"2026-11-01","listaId":null,"categoria":"","lugar":"casa","hechos":[],"origen":"lista","__proto__":{"polucion":1}}]}');
  assert.equal(validarArchivo(v1).ok, false);
  assert.equal({}.polucion, undefined);
  assert.equal({}.x, undefined);
});

test("v2: ids repetidos en el archivo se reasignan y nada muta la entrada", () => {
  const e = conPlan();
  e.start = "2026-11-2";
  const x = ida(e);
  assert.equal(x.start, "2026-11-02");
  x.historial = [sesV2("a", "2026-11-01", "l1"), sesV2("a", "2026-11-02", "l1")];
  const v = validarArchivo(x);
  assert.equal(v.ok, true, v.error);
  const copiaE = JSON.stringify(e), copiaD = JSON.stringify(v.datos);
  for (const fn of [reemplazar, combinar]) {
    const r = fn(e, v.datos, CAT);
    assert.equal(new Set(r.historial.map((s) => s.id)).size, r.historial.length);
    assert.equal(JSON.stringify(e), copiaE);
    assert.equal(JSON.stringify(v.datos), copiaD);
  }
  assert.deepEqual(reemplazar(e, v.datos, CAT).historial.map((s) => s.id), ["a", "s-2026-11-02-1"]);
});

test("v1 reemplazar conserva los ejercicios propios que usan las listas del plan locales", () => {
  const propio = (id, nombre, equivalentes = []) => ({ id, nombre, musculos: { principal: "core", secundarios: [] }, tipo: "core", lugar: "ambos",
    patron: "core-estatico", medida: "reps", dosis: "3×10", equipo: [], equivalentes, instrucciones: "" });
  const delPlan = (id, extra) => ({ id, nombre: id, grupo: "plan", categoria: "Plan semanal", lugar: "casa", ordenAuto: false, creada: 1, ejercicios: [], ...extra });
  const estado = {
    days: {}, notes: {}, start: "2026-11-23", weeks: 4, level: "intermedio", historial: [],
    propios: [propio("u-a", "En ejercicios", ["u-eq"]), propio("u-b", "Fijado"), propio("u-c", "Con dosis"), propio("u-eq", "Equivalente"), propio("u-libre", "Sin uso en el plan")],
    listas: [delPlan("plan-fuerza-a", { ejercicios: ["u-a"], fijados: ["u-b"], dosis: { "u-c": "2×5" } })]
  };
  const antes = JSON.stringify(estado);
  const archivo = {
    app: "rutina", version: 1, historial: [{ fecha: "2026-11-20", listaId: "l-v1", categoria: "Core", lugar: "casa", hechos: ["u-a"], origen: "lista" }],
    propios: [propio("u-a", "Otro con el mismo id"), propio("u-c", "Con dosis"), propio("u-nuevo", "Nuevo", ["u-a"])],
    listas: [{ id: "l-v1", nombre: "Del archivo", categoria: "Core", lugar: "casa", ejercicios: ["u-a", "u-c", "u-nuevo"], fijados: ["u-a"], dosis: { "u-a": "1×1" }, ordenAuto: true, creada: 1 }]
  };
  const v = validarArchivo(archivo);
  assert.equal(v.ok, true);
  const r = reemplazar(estado, v.datos, new Set());
  const nombres = Object.fromEntries(r.propios.map((p) => [p.id, p.nombre]));
  assert.deepEqual(nombres, { "u-a": "En ejercicios", "u-b": "Fijado", "u-c": "Con dosis", "u-eq": "Equivalente", "u-a-2": "Otro con el mismo id", "u-nuevo": "Nuevo" });
  assert.deepEqual(r.listas.find((l) => l.id === "plan-fuerza-a"), estado.listas[0]);
  const delArchivo = r.listas.find((l) => l.id === "l-v1");
  assert.deepEqual([delArchivo.ejercicios, delArchivo.fijados, delArchivo.dosis], [["u-a-2", "u-c", "u-nuevo"], ["u-a-2"], { "u-a-2": "1×1" }]);
  assert.deepEqual(r.propios.find((p) => p.id === "u-nuevo").equivalentes, ["u-a-2"]);
  assert.equal(JSON.stringify(estado), antes);
  assert.equal(validarArchivo(exportar(r, "2026-11-26")).ok, true);
  /* repetirlo no acumula copias */
  assert.deepEqual(reemplazar(r, v.datos, new Set()).propios, r.propios);
});
