import { test } from "node:test";
import assert from "node:assert/strict";
import { indexar } from "../js/catalogo.js";
import { NUMERO_DE_NIVEL, siguienteNivel, ajustarNivel, adaptarLista } from "../js/niveles.js";

const ej = (id, lugar, patron, extra = {}) => ({ id, nombre: id, musculos: { principal: "pecho", secundarios: [] }, tipo: "compuesto", lugar, equipo: [], patron, equivalentes: [], medida: "reps", dosis: "3×10", instrucciones: "x", ...extra });
const emp = (nivel) => ({ familia: "empuje", nivel });
const tal = (nivel) => ({ familia: "talones", nivel });
const indice = indexar([
  ej("pared", "casa", "empuje-horizontal", emp(1)),
  ej("inclinadas", "casa", "empuje-horizontal", emp(2)),
  ej("suelo", "casa", "empuje-horizontal", emp(3)),
  ej("a", "casa", "gemelo", tal(1)),
  ej("c", "casa", "gemelo", tal(3)),
  ej("press", "gimnasio", "empuje-horizontal", { equivalentes: ["inclinadas"] }),
  ej("suelto", "casa", "empuje-horizontal"),
  // misma familia en otro lugar: no es candidato
  ej("maquina", "gimnasio", "empuje-horizontal", { ...emp(1), equivalentes: ["pared"] }),
  // empates de distancia y de nivel
  ej("d-propio", "casa", "curl", { familia: "dobles", nivel: 1 }),
  ej("d-uno", "casa", "curl", { familia: "dobles", nivel: 3 }),
  ej("d-dos", "casa", "curl", { familia: "dobles", nivel: 3 }),
]);
const adaptar = (ids, op = {}) => adaptarLista(ids, { lugar: "casa", nivel: "principiante", ...op }, indice);
const fila = (id, usar, porLugar = false, porNivel = false, sinEquivalente = false) => ({ id, usar, porLugar, porNivel, sinEquivalente });

test("números y siguiente nivel", () => {
  assert.deepEqual(NUMERO_DE_NIVEL, { principiante: 1, intermedio: 2, experto: 3 });
  assert.equal(siguienteNivel("principiante"), "intermedio");
  assert.equal(siguienteNivel("intermedio"), "experto");
  assert.equal(siguienteNivel("experto"), null);
  assert.equal(siguienteNivel("nada"), null);
});
test("ajustarNivel toma el miembro del nivel pedido", () => {
  assert.equal(ajustarNivel("inclinadas", "principiante", indice), "pared");
  assert.equal(ajustarNivel("inclinadas", "experto", indice), "suelo");
});
test("ajustarNivel usa el más cercano; en empate, el más fácil", () => {
  assert.equal(ajustarNivel("a", "intermedio", indice), "a");
  assert.equal(ajustarNivel("c", "intermedio", indice), "a");
  assert.equal(ajustarNivel("a", "experto", indice), "c");
});
test("ajustarNivel: el propio se queda si ya es del nivel; si no, orden del índice", () => {
  assert.equal(ajustarNivel("d-dos", "experto", indice), "d-dos");
  assert.equal(ajustarNivel("d-propio", "experto", indice), "d-uno");
});
test("ajustarNivel devuelve igual lo que no tiene familia o no existe", () => {
  assert.equal(ajustarNivel("suelto", "experto", indice), "suelto");
  assert.equal(ajustarNivel("nada", "experto", indice), "nada");
  assert.equal(ajustarNivel("inclinadas", "nada", indice), "inclinadas");
});
test("adaptarLista: primero lugar y después nivel", () => {
  assert.deepEqual(adaptar(["press"]), [fila("press", "pared", true, true)]);
  assert.deepEqual(adaptar(["press"], { nivel: "intermedio" }), [fila("press", "inclinadas", true, false)]);
  assert.deepEqual(adaptar(["inclinadas", "suelto"]), [fila("inclinadas", "pared", false, true), fila("suelto", "suelto")]);
});
test("adaptarLista: los fijados no cambian por nivel pero sí por lugar", () => {
  assert.deepEqual(adaptar(["inclinadas"], { fijados: ["inclinadas"] }), [fila("inclinadas", "inclinadas")]);
  assert.deepEqual(adaptar(["press"], { fijados: ["press"] }), [fila("press", "inclinadas", true, false)]);
});
test("adaptarLista: la sustitución manual gana y no se re-ajusta", () => {
  assert.deepEqual(adaptar(["press"], { sustituciones: { press: "suelo" } }), [fila("press", "suelo", true, false)]);
});
test("adaptarLista: la sustitución manual vale aunque el original sirva en el lugar", () => {
  assert.deepEqual(adaptar(["inclinadas"], { sustituciones: { inclinadas: "suelo" } }), [fila("inclinadas", "suelo")]);
  assert.deepEqual(adaptar(["inclinadas"], { sustituciones: { inclinadas: "inclinadas" } }), [fila("inclinadas", "inclinadas")]);
});
test("adaptarLista: una sustitución inexistente se ignora", () => {
  assert.deepEqual(adaptar(["press"], { sustituciones: { press: "nada" } }), [fila("press", "pared", true, true)]);
  assert.deepEqual(adaptar(["inclinadas"], { sustituciones: { inclinadas: "nada" } }), [fila("inclinadas", "pared", false, true)]);
});
test("adaptarLista: sin equivalente se marca e ids inexistentes se omiten", () => {
  assert.deepEqual(adaptar(["nada", "suelto"], { lugar: "gimnasio" }), [fila("suelto", "suelto", false, false, true)]);
});
test("adaptarLista no modifica sus entradas", () => {
  const ids = Object.freeze(["press", "inclinadas"]);
  const sustituciones = Object.freeze({ press: "suelo" });
  const fijados = Object.freeze(["inclinadas"]);
  assert.equal(adaptar(ids, { sustituciones, fijados }).length, 2);
});
