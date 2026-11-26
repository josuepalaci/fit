import { test } from "node:test";
import assert from "node:assert/strict";
import {
  iniciarSesion, terminarSesion, sesionVigente, idsUsados, filasDeSesion, filasCalentamiento, opcionesCambio,
  cambiarSustitucion, alternarHecho, alternarCalentado, listasEmpezables, recomendacionLibre, ultimaVez,
  dosisDeFila, segundosDeFila, rutinasPermitidas, puedeEmpezarRutina, pendientesConDia, extenderPlan,
  nivelDePrueba, notaDeRutina, haMarcado
} from "../js/vistas/hoy.js";
import { indexar } from "../js/catalogo.js";
import { normalizarEstado } from "../js/estado.js";
import { exportar, validarArchivo } from "../js/importar.js";
import { agendaDelDia } from "../js/agenda.js";
import { listaPlanOriginal } from "../js/semilla.js";
import { restaurarLista } from "../js/vistas/listas.js";

const E = (id, o) => ({
  id, nombre: id, tipo: "compuesto", lugar: "casa", patron: "sentadilla", medida: "reps", dosis: "3×10",
  equipo: [], equivalentes: [], instrucciones: "", musculos: { principal: "cuadriceps", secundarios: [] }, ...o
});
const EMP = { patron: "empuje-horizontal", musculos: { principal: "pecho", secundarios: [] } };
const indice = indexar([
  E("silla", { familia: "sent", nivel: 1, equivalentes: ["goblet"] }),
  E("libre", { familia: "sent", nivel: 2, equivalentes: ["goblet"] }),
  E("mochila", { familia: "sent", nivel: 3, equivalentes: ["goblet"] }),
  E("goblet", { lugar: "gimnasio", equivalentes: ["silla"] }),
  E("prensa", { lugar: "gimnasio" }),
  E("pared", { ...EMP, familia: "emp", nivel: 1 }),
  E("inclinada", { ...EMP, familia: "emp", nivel: 2 }),
  E("plancha", { tipo: "core", lugar: "ambos", patron: "core-estatico", musculos: { principal: "core", secundarios: [] }, medida: "tiempo", dosis: "3×30 s" }),
  E("caminata", { tipo: "cardio", lugar: "ambos", patron: "cardio", medida: "tiempo", dosis: "20–30 min" }),
  E("marcha", { tipo: "cardio", lugar: "ambos", patron: "cardio", medida: "tiempo", dosis: "5–10 min" })
]);
const PLAN = { grupo: "plan", categoria: "Plan semanal", lugar: "casa", ordenAuto: false, creada: 0 };
const fuerzaA = { ...PLAN, id: "plan-fuerza-a", nombre: "Fuerza A", ejercicios: ["libre", "inclinada", "plancha"] };
const cal = { ...PLAN, id: "plan-calentamiento", nombre: "Calentamiento", ejercicios: ["marcha", "silla"] };
const caminata = { ...PLAN, id: "plan-caminata", nombre: "Caminata", ejercicios: ["caminata"] };
const pierna = { id: "l-pierna", nombre: "Pierna", categoria: "Pierna", lugar: "casa", ejercicios: ["silla", "borrado", "plancha"], ordenAuto: false, creada: 1 };
const LUNES = "2026-11-23";
const opts = (o) => ({ lugar: "casa", nivel: "intermedio", indice, hoy: LUNES, ...o });

test("iniciarSesion del plan guarda rutina, nivel y calentamiento", () => {
  const s = iniciarSesion(fuerzaA, opts({ rutina: { semana: 0, slot: 0, tipo: "fuerza-a" }, calentamiento: cal }));
  assert.deepEqual(s, {
    listaId: "plan-fuerza-a", lugar: "casa", nivel: "intermedio", orden: ["libre", "inclinada", "plancha"],
    sustituciones: {}, hechos: {}, calentamiento: ["marcha", "silla"], calentados: {}, inicio: LUNES, rutina: { semana: 0, slot: 0 }
  });
  const libre = iniciarSesion(pierna, opts({ minima: true, prueba: true }));
  assert.deepEqual(libre.orden, ["silla", "plancha"]);
  assert.deepEqual(libre.calentamiento, []);
  assert.equal(libre.rutina, undefined);
  assert.equal(libre.minima, true);
  assert.equal(libre.prueba, true);
});

test("terminarSesion: null sin hechos; el calentamiento no cuenta", () => {
  const s = iniciarSesion(fuerzaA, opts({ rutina: { semana: 0, slot: 0 }, calentamiento: cal }));
  assert.equal(terminarSesion(s, fuerzaA, LUNES, indice), null);
  alternarCalentado(s, "marcha");
  alternarCalentado(s, "silla");
  assert.equal(terminarSesion(s, fuerzaA, LUNES, indice), null);
  assert.equal(haMarcado(s), true);
});

test("terminarSesion del plan: completa solo con todos y forma de Sesion válida al exportar", () => {
  const s = iniciarSesion(fuerzaA, opts({ rutina: { semana: 0, slot: 0 }, calentamiento: cal }));
  s.hechos.libre = 1;
  s.hechos.plancha = 1;
  s.energia = 3;
  const parcial = terminarSesion(s, fuerzaA, LUNES, indice, []);
  assert.deepEqual(parcial, {
    id: "s-2026-11-23-1", fecha: LUNES, listaId: "plan-fuerza-a", categoria: "Cuerpo completo", lugar: "casa",
    hechos: ["libre", "plancha"], total: 3, completa: false, origen: "plan", nivel: "intermedio", energia: 3,
    rutina: { semana: 0, slot: 0 }
  });
  s.hechos.inclinada = 1;
  s.esfuerzo = 5;
  const completa = terminarSesion(s, fuerzaA, LUNES, indice, [parcial]);
  assert.equal(completa.completa, true);
  assert.equal(completa.id, "s-2026-11-23-2");
  assert.equal(completa.esfuerzo, 5);
  const camina = terminarSesion({ ...iniciarSesion(caminata, opts({ rutina: { semana: 0, slot: 1 } })), hechos: { caminata: 1 } }, caminata, LUNES, indice);
  assert.equal(camina.categoria, "Cardio y movilidad");
  const libre = terminarSesion({ ...iniciarSesion(pierna, opts()), hechos: { silla: 1 } }, pierna, LUNES, indice);
  assert.deepEqual(libre, {
    id: "s-2026-11-23-1", fecha: LUNES, listaId: "l-pierna", categoria: "Pierna", lugar: "casa",
    hechos: ["libre"], total: 2, completa: false, origen: "lista", nivel: "intermedio"
  });
  const estado = normalizarEstado({ listas: [fuerzaA, cal, caminata, pierna], historial: [parcial, completa, camina, libre] }, LUNES);
  const v = validarArchivo(exportar(estado, LUNES));
  assert.equal(v.ok, true, v.error);
});

test("una sesión empezada un día y terminada al siguiente se registra al terminar con su rutina", () => {
  const s = iniciarSesion(fuerzaA, opts({ rutina: { semana: 1, slot: 3 } }));
  s.hechos.plancha = 1;
  const r = terminarSesion(s, fuerzaA, "2026-12-04", indice);
  assert.equal(r.fecha, "2026-12-04");
  assert.deepEqual(r.rutina, { semana: 1, slot: 3 });
});

test("los ids registrados son los usados tras el nivel y el lugar", () => {
  const exp = iniciarSesion(fuerzaA, opts({ nivel: "experto" }));
  Object.assign(exp.hechos, { libre: 1, inclinada: 1 });
  assert.deepEqual(idsUsados(exp, fuerzaA, indice), ["mochila", "inclinada"]);
  assert.deepEqual(terminarSesion(exp, fuerzaA, LUNES, indice).hechos, ["mochila", "inclinada"]);
  const pri = iniciarSesion(fuerzaA, opts({ nivel: "principiante" }));
  Object.assign(pri.hechos, { libre: 1, inclinada: 1 });
  assert.deepEqual(terminarSesion(pri, fuerzaA, LUNES, indice).hechos, ["silla", "pared"]);
  const gim = iniciarSesion(fuerzaA, opts({ lugar: "gimnasio" }));
  gim.hechos.libre = 1;
  assert.deepEqual(terminarSesion(gim, fuerzaA, LUNES, indice).hechos, ["goblet"]);
  // fijado: el nivel no lo cambia
  const fij = { ...fuerzaA, fijados: ["libre"] };
  const s = iniciarSesion(fij, opts({ nivel: "experto" }));
  assert.equal(filasDeSesion(s, fij, indice)[0].usar, "libre");
});

test("probar el nivel siguiente usa siguienteNivel sin cambiar estado.level", () => {
  const estado = { level: "principiante" };
  assert.equal(nivelDePrueba(estado), "intermedio");
  assert.equal(nivelDePrueba({ level: "experto" }), null);
  const s = iniciarSesion(fuerzaA, opts({ nivel: nivelDePrueba(estado), prueba: true, rutina: { semana: 0, slot: 0 } }));
  s.hechos.libre = 1;
  const r = terminarSesion(s, fuerzaA, LUNES, indice);
  assert.equal(r.prueba, true);
  assert.equal(r.nivel, "intermedio");
  assert.deepEqual(r.hechos, ["libre"]);
  assert.equal(estado.level, "principiante");
});

test("recomendacionLibre ignora las listas del plan y las vacías", () => {
  const vacia = { ...pierna, id: "l-vacia", categoria: "Core", ejercicios: ["borrado"], creada: -1 };
  const estado = { listas: [fuerzaA, cal, vacia, pierna], historial: [] };
  assert.equal(recomendacionLibre(estado, indice, LUNES).lista.id, "l-pierna");
  assert.equal(recomendacionLibre({ listas: [fuerzaA], historial: [] }, indice, LUNES), null);
});

test("una lista del plan vaciada no se puede empezar y se restaura en el sitio", () => {
  const vacia = { ...fuerzaA, ejercicios: [] };
  assert.deepEqual(listasEmpezables([vacia, { ...fuerzaA, ejercicios: ["borrado"] }], indice), []);
  const estado = { listas: [{ ...listaPlanOriginal("plan-fuerza-a", 5), ejercicios: [], nombre: "Mía", dosis: { x: "1" } }] };
  const obj = estado.listas[0];
  assert.equal(restaurarLista(estado, "plan-fuerza-a", 9), true);
  assert.equal(estado.listas[0], obj);
  assert.deepEqual(obj, listaPlanOriginal("plan-fuerza-a", 9));
  assert.equal(restaurarLista(estado, "l-otra", 9), false);
  const sin = { listas: [] };
  assert.equal(restaurarLista(sin, "plan-minima", 9), true);
  assert.equal(sin.listas[0].id, "plan-minima");
});

test("sesionVigente descarta lo dañado y sigue con sesiones de la versión anterior", () => {
  const vieja = { listaId: "l-pierna", lugar: "casa", orden: ["silla"], sustituciones: {}, hechos: { silla: 1 }, inicio: LUNES };
  const estado = { level: "experto", listas: [pierna], sesionActiva: vieja };
  const s = sesionVigente(estado);
  assert.equal(s, vieja);
  assert.equal(s.nivel, "experto");
  assert.deepEqual([s.calentamiento, s.calentados], [[], {}]);
  assert.deepEqual(filasDeSesion(s, pierna, indice)[0].usar, "mochila");
  for (const malo of [[], "x", { listaId: "l-pierna" }, { listaId: "l-pierna", lugar: "luna", orden: [] },
    { listaId: "otra", lugar: "casa", orden: [] }, { listaId: "l-pierna", lugar: "casa", orden: [3] }]) {
    const e = { level: "intermedio", listas: [pierna], sesionActiva: malo };
    assert.equal(sesionVigente(e), null, JSON.stringify(malo));
    assert.equal(e.sesionActiva, null);
  }
  const rota = { level: "intermedio", listas: [{ id: "l-pierna", ejercicios: "x" }], sesionActiva: { ...vieja } };
  assert.equal(sesionVigente(rota), null);
  const e = {
    level: "intermedio", listas: [pierna], sesionActiva: {
      ...vieja, nivel: "dios", sustituciones: [], hechos: { silla: 1, otra: 1 }, calentamiento: ["marcha", 4], calentados: { marcha: 1, x: 1 },
      rutina: { semana: -1, slot: 0 }, minima: "si", prueba: false, energia: 9, esfuerzo: 4
    }
  };
  const r = sesionVigente(e);
  assert.deepEqual([r.nivel, r.sustituciones, r.hechos, r.calentamiento, r.calentados, r.rutina, r.minima, r.prueba, r.energia, r.esfuerzo],
    ["intermedio", {}, { silla: 1 }, ["marcha"], { marcha: 1 }, undefined, undefined, undefined, undefined, 4]);
});

test("Cambiar se ofrece también por nivel; volver al original o al de por defecto queda guardado", () => {
  const s = iniciarSesion(fuerzaA, opts({ nivel: "experto" }));
  const op = opcionesCambio("libre", s, fuerzaA, indice);
  assert.equal(op.defecto, "mochila");
  assert.deepEqual(op.ids.slice(0, 2), ["mochila", "libre"]);
  assert.ok(op.ids.includes("silla"));
  s.hechos.libre = 1;
  assert.equal(cambiarSustitucion(s, fuerzaA, "libre", "libre", indice), true);
  assert.deepEqual(s.sustituciones, { libre: "libre" });
  assert.deepEqual(s.hechos, {});
  assert.equal(filasDeSesion(s, fuerzaA, indice)[0].usar, "libre");
  assert.equal(cambiarSustitucion(s, fuerzaA, "libre", "libre", indice), false);
  assert.equal(cambiarSustitucion(s, fuerzaA, "libre", "mochila", indice), true);
  assert.deepEqual(s.sustituciones, { libre: "mochila" });
  // sin sustitución posible no hay Cambiar
  assert.deepEqual(opcionesCambio("plancha", s, fuerzaA, indice).ids, []);
  // por lugar: el original no sirve en el gimnasio y no se ofrece
  const g = iniciarSesion(fuerzaA, opts({ lugar: "gimnasio" }));
  const og = opcionesCambio("libre", g, fuerzaA, indice);
  assert.equal(og.defecto, "goblet");
  assert.deepEqual(og.ids, ["goblet", "prensa"]);
});

test("dosis y cronómetro salen de dosisPara: series de la semana, minutos de caminata y listas libres", () => {
  const s = iniciarSesion(fuerzaA, opts({ rutina: { semana: 2, slot: 0 }, calentamiento: cal }));
  const fila = filasDeSesion(s, fuerzaA, indice)[2];
  assert.equal(dosisDeFila(fila, s, fuerzaA, indice), "3×30 s");
  assert.equal(segundosDeFila(fila, s, fuerzaA, indice), 30);
  const exp = iniciarSesion(fuerzaA, opts({ nivel: "experto", rutina: { semana: 3, slot: 0 } }));
  assert.equal(dosisDeFila(filasDeSesion(exp, fuerzaA, indice)[0], exp, fuerzaA, indice), "2×10");
  const c = iniciarSesion(caminata, opts({ rutina: { semana: 0, slot: 1 } }));
  const fc = filasDeSesion(c, caminata, indice)[0];
  assert.equal(dosisDeFila(fc, c, caminata, indice), "15–20 min");
  assert.equal(segundosDeFila(fc, c, caminata, indice), 1200);
  // el calentamiento no se adapta al lugar; el nivel, como mucho hasta intermedio (nunca con carga)
  const calDe = (o) => filasCalentamiento(iniciarSesion(fuerzaA, opts({ calentamiento: cal, ...o })), cal, indice).map((f) => f.usar);
  assert.deepEqual(calDe({ nivel: "principiante" }), ["marcha", "silla"]);
  assert.deepEqual(calDe({ nivel: "experto" }), ["marcha", "libre"]);
  assert.deepEqual(calDe({ nivel: "experto", lugar: "gimnasio" }), ["marcha", "libre"]);
  assert.deepEqual(calDe({ nivel: "principiante", lugar: "gimnasio" }), ["marcha", "silla"]);
  // sin dosis en la lista: una sola serie de la del catálogo (un tiempo continuo queda igual)
  const fCal = filasCalentamiento(s, cal, indice);
  assert.equal(dosisDeFila(fCal[0], s, cal, indice), "5–10 min");
  assert.equal(dosisDeFila(fCal[1], s, cal, indice), "1×10");
  // la dosis escrita en la lista gana; al cambiar por nivel, una serie del sustituto
  const calD = { ...cal, dosis: { marcha: "1–2 min", silla: "1×6" } };
  const sp = iniciarSesion(fuerzaA, opts({ nivel: "principiante", lugar: "gimnasio", rutina: { semana: 2, slot: 0 }, calentamiento: calD }));
  const fp = filasCalentamiento(sp, calD, indice);
  assert.deepEqual(fp.map((f) => dosisDeFila(f, sp, calD, indice)), ["1–2 min", "1×6"]);
  assert.equal(segundosDeFila(fp[0], sp, calD, indice), 120);
  const fi = filasCalentamiento(s, calD, indice);
  assert.equal(dosisDeFila(fi[1], s, calD, indice), "1×10");
  // la versión mínima no se adapta al lugar: en el gimnasio muestra sus dosis y no ofrece "Cambiar"
  const minima = { ...PLAN, id: "plan-minima", nombre: "Versión mínima", ejercicios: ["silla", "pared"], fijados: ["silla", "pared"], dosis: { silla: "1×5", pared: "1×5" } };
  const sm = iniciarSesion(minima, opts({ lugar: "gimnasio", nivel: "experto", rutina: { semana: 0, slot: 0 }, minima: true }));
  const fm = filasDeSesion(sm, minima, indice);
  assert.deepEqual(fm.map((f) => [f.usar, f.porLugar, f.sinEquivalente, dosisDeFila(f, sm, minima, indice)]), [["silla", false, false, "1×5"], ["pared", false, false, "1×5"]]);
  assert.deepEqual(opcionesCambio("silla", sm, minima, indice).ids, []);
  const l = iniciarSesion(pierna, opts({ nivel: "experto" }));
  assert.equal(dosisDeFila(filasDeSesion(l, pierna, indice)[1], l, pierna, indice), "4×30 s");
  assert.equal(segundosDeFila(filasDeSesion(l, pierna, indice)[0], l, pierna, indice), 0);
  const editada = { ...fuerzaA, dosis: { plancha: "1×20 s" } };
  assert.equal(segundosDeFila(filasDeSesion(s, editada, indice)[2], s, editada, indice), 20);
});

test("rutinas del plan: solo la de hoy, las pendientes o repetir una hecha hoy", () => {
  // miércoles 25, lunes y martes sin hacer
  const hoy = "2026-11-25";
  const ag = agendaDelDia(hoy, LUNES, 4, []);
  const perm = rutinasPermitidas(ag, [], hoy).map((r) => r.slot);
  assert.deepEqual(perm.sort(), [0, 1, 2]);
  assert.equal(puedeEmpezarRutina({ semana: 0, slot: 3 }, ag, [], hoy), false);
  assert.equal(puedeEmpezarRutina({ semana: 0, slot: 0 }, ag, [], hoy), true);
  assert.deepEqual(pendientesConDia(ag, LUNES, [], hoy).map((p) => [p.rutina.slot, p.hace]), [[0, 2], [1, 1]]);
  // hecha hoy la de anteayer: se puede repetir aunque ya no esté pendiente
  const h = [{ id: "a", fecha: hoy, origen: "plan", rutina: { semana: 0, slot: 0 }, listaId: "plan-fuerza-a" }];
  const ag2 = agendaDelDia(hoy, LUNES, 4, h);
  assert.equal(puedeEmpezarRutina({ semana: 0, slot: 0 }, ag2, h, hoy), true);
  assert.equal(puedeEmpezarRutina({ semana: 1, slot: 0 }, ag2, h, hoy), false);
  assert.equal(puedeEmpezarRutina({ semana: 0, slot: 0 }, agendaDelDia(hoy, "2026-12-07", 4, []), [], hoy), false);
  // domingo: no recibe rutinas corridas, pero sí se puede recuperar la del viernes (el sábado es opcional)
  const dom = agendaDelDia("2026-11-29", LUNES, 4, []);
  assert.deepEqual(pendientesConDia(dom, LUNES, [], "2026-11-29").map((p) => [p.rutina.slot, p.hace]), [[4, 2]]);
  assert.equal(puedeEmpezarRutina({ semana: 0, slot: 4 }, dom, [], "2026-11-29"), true);
  assert.equal(puedeEmpezarRutina({ semana: 0, slot: 3 }, dom, [], "2026-11-29"), false);
  // sábado: sí se recupera la del jueves y la del viernes
  const sab = agendaDelDia("2026-11-28", LUNES, 4, []);
  assert.deepEqual(pendientesConDia(sab, LUNES, [], "2026-11-28").map((p) => [p.rutina.slot, p.hace]), [[3, 2], [4, 1]]);
});

test("extenderPlan suma 4 semanas hasta 52 y notaDeRutina da texto por tipo", () => {
  const e = { weeks: 4 };
  assert.equal(extenderPlan(e), true);
  assert.equal(e.weeks, 8);
  e.weeks = 50;
  extenderPlan(e);
  assert.equal(e.weeks, 52);
  assert.equal(extenderPlan(e), false);
  assert.match(notaDeRutina({ tipo: "fuerza-a", semana: 0, slot: 0 }, "intermedio").nota, /Dos series/);
  assert.equal(notaDeRutina({ tipo: "camina", semana: 0, slot: 1 }, "intermedio").duracion, "15–20 min");
  assert.match(notaDeRutina({ tipo: "movil", semana: 0, slot: 5, opcional: true }, "intermedio").nota, /opcional/);
  for (const n of ["principiante", "intermedio", "experto"]) for (let w = 0; w < 6; w++) for (const r of [{ tipo: "fuerza-b" }, { tipo: "camina", slot: 5, opcional: true }, { tipo: "movil" }]) {
    assert.doesNotMatch(notaDeRutina({ ...r, semana: w }, n).nota, /vuelta/i);
  }
});

test("alternarHecho marca y desmarca por id original; ultimaVez", () => {
  const s = iniciarSesion(pierna, opts());
  assert.equal(alternarHecho(s, "silla"), true);
  assert.equal(alternarHecho(s, "silla"), false);
  assert.equal(alternarHecho(s, "no-esta"), false);
  assert.deepEqual(s.hechos, {});
  assert.equal(haMarcado(s), false);
  const h = [{ fecha: "2026-11-01", listaId: "a" }, { fecha: "2026-11-09", listaId: "a" }];
  assert.equal(ultimaVez("a", h), "2026-11-09");
  assert.equal(ultimaVez("c", h), null);
});
