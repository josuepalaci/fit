import { test } from "node:test";
import assert from "node:assert/strict";
import { agendaDelDia, semanaEfectiva, rutinaBase, cuentaEnSemana } from "../js/agenda.js";

const INICIO = "2026-11-23"; // lunes
const ses = (fecha, semana, slot, extra = {}) => ({ id: fecha + "-" + slot + (extra.id || ""), fecha, listaId: null, categoria: "", lugar: "casa",
  hechos: [], total: 0, completa: true, origen: "plan", nivel: "intermedio", rutina: { semana, slot }, ...extra });
const tipos = (arr) => arr.map((r) => (r ? r.tipo + (r.opcional ? "?" : "") + "@" + r.slot : null));
const tiposP = (arr) => arr.map((r) => r.tipo + "@" + r.slot);

test("rutinaBase: semana base y sábado opcional según la semana", () => {
  assert.deepEqual(rutinaBase(0, 0), { tipo: "fuerza-a", listaId: "plan-fuerza-a", semana: 0, slot: 0, opcional: false });
  assert.equal(rutinaBase(0, 1).tipo, "camina");
  assert.equal(rutinaBase(0, 2).tipo, "movil");
  assert.equal(rutinaBase(0, 3).listaId, "plan-fuerza-b");
  assert.equal(rutinaBase(0, 4).listaId, "plan-caminata");
  assert.deepEqual(rutinaBase(1, 5), { tipo: "movil", listaId: "plan-movilidad", semana: 1, slot: 5, opcional: true });
  assert.deepEqual(rutinaBase(2, 5), { tipo: "camina", listaId: "plan-caminata", semana: 2, slot: 5, opcional: true });
  assert.equal(rutinaBase(0, 6), null);
});

test("sábado de semana 0 es movilidad opcional, de semana 2 caminata", () => {
  const a = agendaDelDia("2026-11-28", INICIO, 4, []);
  assert.equal(a.hoy.tipo, "movil");
  assert.equal(a.hoy.opcional, true);
  const b = agendaDelDia("2026-12-12", INICIO, 4, []);
  assert.equal(b.semana, 2);
  assert.equal(b.hoy.tipo, "camina");
  assert.equal(b.hoy.opcional, true);
});

test("jueves sin historial: hoy B, pendientes camina(mar) y movil(mié)", () => {
  const a = agendaDelDia("2026-11-26", INICIO, 4, []);
  assert.equal(a.estado, "en-curso");
  assert.equal(a.semana, 0);
  assert.equal(a.hoy.tipo, "fuerza-b");
  assert.equal(a.hechaHoy, false);
  assert.deepEqual(tiposP(a.pendientes), ["camina@1", "movil@2"]);
  assert.equal(a.ofrecerExtender, false);
});

test("algo de 3 días atrás no aparece en pendientes", () => {
  const a = agendaDelDia("2026-11-26", INICIO, 4, []);
  assert.ok(!a.pendientes.some((r) => r.slot === 0));
});

test("viernes con lun–mié hechas y B sin hacer: pendientes [B], hoy caminata", () => {
  const h = [ses("2026-11-23", 0, 0), ses("2026-11-24", 0, 1), ses("2026-11-25", 0, 2)];
  const a = agendaDelDia("2026-11-27", INICIO, 4, h);
  assert.equal(a.hoy.tipo, "camina");
  assert.equal(a.hoy.slot, 4);
  assert.deepEqual(tiposP(a.pendientes), ["fuerza-b@3"]);
});

test("ejemplo del spec: B del jueves hecha el viernes corre la caminata al sábado y quita la opcional", () => {
  const h = [ses("2026-11-23", 0, 0), ses("2026-11-24", 0, 1), ses("2026-11-25", 0, 2), ses("2026-11-27", 0, 3)];
  const copia = JSON.parse(JSON.stringify(h));
  const sem = semanaEfectiva(0, INICIO, h, "2026-11-27");
  assert.equal(sem.length, 7);
  assert.deepEqual(tipos(sem), ["fuerza-a@0", "camina@1", "movil@2", null, "fuerza-b@3", "camina@4", null]);
  assert.deepEqual(h, copia, "no muta el historial");
  const a = agendaDelDia("2026-11-27", INICIO, 4, h);
  assert.equal(a.hoy.tipo, "fuerza-b");
  assert.equal(a.hechaHoy, true);
  assert.deepEqual(a.pendientes, []);
  const sab = agendaDelDia("2026-11-28", INICIO, 4, h);
  assert.equal(sab.hoy.tipo, "camina");
  assert.equal(sab.hoy.slot, 4);
  assert.equal(sab.hoy.opcional, false);
  assert.equal(sab.hechaHoy, false);
});

test("con la caminata del viernes ya hecha, recuperar B no desplaza", () => {
  const h = [ses("2026-11-27", 0, 4), ses("2026-11-27", 0, 3)];
  const sem = semanaEfectiva(0, INICIO, h, "2026-11-27");
  assert.deepEqual(tipos(sem), ["fuerza-a@0", "camina@1", "movil@2", "fuerza-b@3", "camina@4", "movil?@5", null]);
  const a = agendaDelDia("2026-11-27", INICIO, 4, h);
  assert.equal(a.hoy.tipo, "camina");
  assert.equal(a.hechaHoy, true);
  assert.deepEqual(tiposP(a.pendientes), ["movil@2"]);
});

test("domingo recupera la del viernes sin desplazar nada", () => {
  const h = [ses("2026-11-29", 0, 4)];
  const sem = semanaEfectiva(0, INICIO, h, "2026-11-29");
  assert.deepEqual(tipos(sem), ["fuerza-a@0", "camina@1", "movil@2", "fuerza-b@3", "camina@4", "movil?@5", null]);
  const a = agendaDelDia("2026-11-29", INICIO, 4, h);
  assert.equal(a.hoy, null);
  assert.equal(a.hechaHoy, false);
  assert.deepEqual(a.pendientes, []);
});

test("domingo sin historial: pendiente solo la del viernes, nunca la opcional", () => {
  const a = agendaDelDia("2026-11-29", INICIO, 4, []);
  assert.equal(a.hoy, null);
  assert.deepEqual(tiposP(a.pendientes), ["camina@4"]);
});

test("lunes 30 no hay pendientes de la semana anterior", () => {
  const a = agendaDelDia("2026-11-30", INICIO, 4, []);
  assert.equal(a.semana, 1);
  assert.equal(a.hoy.tipo, "fuerza-a");
  assert.equal(a.hoy.semana, 1);
  assert.deepEqual(a.pendientes, []);
  const m = agendaDelDia("2026-12-01", INICIO, 4, []);
  assert.deepEqual(tiposP(m.pendientes), ["fuerza-a@0"]);
});

test("antes del inicio y después de la última semana", () => {
  const a = agendaDelDia("2026-11-22", INICIO, 4, []);
  assert.deepEqual(a, { estado: "antes", semana: null, hoy: null, hechaHoy: false, pendientes: [], ofrecerExtender: false });
  const t = agendaDelDia("2026-12-21", INICIO, 4, []);
  assert.equal(t.estado, "terminado");
  assert.equal(t.semana, null);
  assert.equal(t.hoy, null);
  assert.deepEqual(t.pendientes, []);
  assert.equal(t.ofrecerExtender, true);
  assert.equal(agendaDelDia("2026-12-21", INICIO, 52, []).ofrecerExtender, false);
});

test("ofrecerExtender en la última semana", () => {
  assert.equal(agendaDelDia("2026-12-14", INICIO, 4, []).ofrecerExtender, true);
  assert.equal(agendaDelDia("2026-12-13", INICIO, 4, []).ofrecerExtender, false);
});

test("inicio que no es lunes: cuenta desde el lunes de esa semana", () => {
  const a = agendaDelDia("2026-11-26", "2026-11-25", 4, []);
  assert.equal(a.semana, 0);
  assert.equal(a.hoy.tipo, "fuerza-b");
});

test("sesiones heredadas cuentan como hechas; las de lista o sin rutina no", () => {
  const h = [
    ses("2026-11-24", 0, 1, { heredada: true }),
    { id: "x", fecha: "2026-11-25", origen: "lista", rutina: { semana: 0, slot: 2 } },
    { id: "y", fecha: "2026-11-25", origen: "plan" },
    null, "basura"
  ];
  const a = agendaDelDia("2026-11-26", INICIO, 4, h);
  assert.deepEqual(tiposP(a.pendientes), ["movil@2"]);
});

test("una sesión de otra semana no desplaza ni marca nada", () => {
  const h = [ses("2026-11-27", 1, 3)];
  const sem = semanaEfectiva(0, INICIO, h, "2026-11-27");
  assert.deepEqual(tipos(sem), ["fuerza-a@0", "camina@1", "movil@2", "fuerza-b@3", "camina@4", "movil?@5", null]);
  // sesión de la semana 0 fechada fuera de su semana: ni cuenta como hecha ni desplaza
  const h2 = [ses("2026-12-01", 0, 3)];
  const sem2 = semanaEfectiva(0, INICIO, h2, "2026-12-01");
  assert.deepEqual(tipos(sem2), ["fuerza-a@0", "camina@1", "movil@2", "fuerza-b@3", "camina@4", "movil?@5", null]);
});

test("dos recuperaciones en la semana se aplican en orden de fecha", () => {
  // mié recupera la caminata del mar; vie recupera la movilidad (que había pasado a jue). Se dan desordenadas.
  const h = [ses("2026-11-27", 0, 2), ses("2026-11-25", 0, 1)];
  const sem = semanaEfectiva(0, INICIO, h, "2026-11-27");
  // tras mié: [A, null, camina1, movil2, B3, camina4] ; tras vie (movil2 estaba en jue): [A, null, camina1, null, movil2, B3]
  assert.deepEqual(tipos(sem), ["fuerza-a@0", null, "camina@1", null, "movil@2", "fuerza-b@3", null]);
  const sab = agendaDelDia("2026-11-28", INICIO, 4, h);
  assert.equal(sab.hoy.tipo, "fuerza-b");
  assert.equal(sab.hoy.opcional, false);
});

test("dos sesiones el mismo día se aplican en el orden en que aparecen", () => {
  // vie: se recupera mié (movil) y luego jue (B)
  const h = [ses("2026-11-27", 0, 2), ses("2026-11-27", 0, 3)];
  const sem = semanaEfectiva(0, INICIO, h, "2026-11-27");
  // tras movil: [A, camina1, null, B3, movil2, camina4]; B en jue (antes de vie), pero vie ya hecho → no desplaza
  assert.deepEqual(tipos(sem), ["fuerza-a@0", "camina@1", null, "fuerza-b@3", "movil@2", "camina@4", null]);
});

test("repetir una rutina ya hecha no desplaza", () => {
  const h = [ses("2026-11-26", 0, 3), ses("2026-11-27", 0, 3, { id: "r" })];
  const sem = semanaEfectiva(0, INICIO, h, "2026-11-27");
  assert.deepEqual(tipos(sem), ["fuerza-a@0", "camina@1", "movil@2", "fuerza-b@3", "camina@4", "movil?@5", null]);
});

test("entradas inválidas no lanzan", () => {
  assert.equal(agendaDelDia("2026-11-26", "nada", 4, []).estado, "antes");
  assert.equal(agendaDelDia("2026-11-26", undefined, 4, null).estado, "antes");
  assert.doesNotThrow(() => agendaDelDia("2026-11-26", INICIO, 4, [{ fecha: "mal", origen: "plan", rutina: { semana: 0, slot: 1 } }, { origen: "plan", rutina: null }]));
  assert.equal(semanaEfectiva(0, "nada", [], "2026-11-26").length, 7);
});

test("mover el inicio no mueve lo hecho: la rutina vuelve a estar sin hacer", () => {
  const h = [ses("2026-11-23", 0, 0), ses("2026-11-24", 0, 1)];
  const lun = agendaDelDia("2026-11-25", INICIO, 4, h);
  assert.deepEqual(tiposP(lun.pendientes), []);
  // el inicio pasa al lunes 30: las sesiones del 23 y 24 quedan antes de la semana 0
  const tarde = agendaDelDia("2026-12-01", "2026-11-30", 4, h);
  assert.equal(tarde.hoy.tipo, "camina");
  assert.equal(tarde.hechaHoy, false);
  assert.deepEqual(tiposP(tarde.pendientes), ["fuerza-a@0"]);
  // el inicio pasa al lunes 16: el 23 cae en la semana 1, pero la sesión es de la semana 0
  assert.equal(cuentaEnSemana(h[0], 0, "2026-11-16"), false);
  assert.equal(cuentaEnSemana(h[0], 1, "2026-11-16"), false);
  assert.equal(cuentaEnSemana(h[0], 0, INICIO), true);
  assert.equal(cuentaEnSemana(h[0], 0, "2026-11-26"), true); // cualquier día de la semana da el mismo lunes
  assert.equal(cuentaEnSemana({ ...h[0], origen: "lista" }, 0, INICIO), false);
  assert.equal(cuentaEnSemana(h[0], 0, "x"), false);
});
