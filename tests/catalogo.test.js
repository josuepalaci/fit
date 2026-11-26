import { test } from "node:test";
import assert from "node:assert/strict";
import { validarCatalogo, grupoDe, indexar } from "../js/catalogo.js";

const base = () => [
  { id: "sentadilla-goblet", nombre: "Sentadilla goblet", musculos: { principal: "cuadriceps", secundarios: ["gluteo"] }, tipo: "compuesto", lugar: "gimnasio", equipo: ["mancuerna"], patron: "sentadilla", equivalentes: ["sentadilla-silla"], medida: "reps", dosis: "3x10", instrucciones: "x" },
  { id: "sentadilla-silla", nombre: "Sentadilla a silla", musculos: { principal: "cuadriceps", secundarios: [] }, tipo: "compuesto", lugar: "casa", equipo: [], patron: "sentadilla", equivalentes: ["sentadilla-goblet"], medida: "reps", dosis: "3x12", instrucciones: "x", arte: "silla" },
  { id: "plancha", nombre: "Plancha", musculos: { principal: "core", secundarios: [] }, tipo: "core", lugar: "ambos", equipo: [], patron: "core-estatico", equivalentes: [], medida: "tiempo", dosis: "3x30s", instrucciones: "x" },
];
const con = (i, cambios) => { const c = base(); Object.assign(c[i], cambios); return c; };
const hay = (errs, id, txt) => errs.some(e => e.startsWith(id) && (!txt || e.includes(txt)));

test("catálogo válido no tiene errores", () => assert.deepEqual(validarCatalogo(base()), []));
test("id repetido", () => {
  const c = base(); c.push({ ...c[2] });
  assert.ok(hay(validarCatalogo(c), "plancha", "duplicado"));
});
test("id sin forma slug", () => assert.ok(hay(validarCatalogo(con(2, { id: "Plancha_X" })), "Plancha_X")));
test("equivalente inexistente", () => assert.ok(hay(validarCatalogo(con(0, { equivalentes: ["nada"] })), "sentadilla-goblet")));
test("equivalente del mismo lugar", () => {
  const c = con(0, { lugar: "casa" });
  assert.ok(hay(validarCatalogo(c), "sentadilla-goblet"));
});
test("casa sin equivalentes", () => assert.ok(hay(validarCatalogo(con(1, { equivalentes: [] })), "sentadilla-silla")));
test("patrón distinto entre equivalentes", () => {
  assert.ok(hay(validarCatalogo(con(1, { patron: "bisagra" })), "sentadilla-silla"));
  assert.ok(hay(validarCatalogo(con(1, { patron: "bisagra" })), "sentadilla-goblet"));
});
test("arte inexistente", () => assert.ok(hay(validarCatalogo(con(1, { arte: "inexistente" })), "sentadilla-silla")));
test("músculo fuera de vocabulario", () => {
  assert.ok(hay(validarCatalogo(con(2, { musculos: { principal: "alas", secundarios: [] } })), "plancha"));
  assert.ok(hay(validarCatalogo(con(2, { musculos: { principal: "core", secundarios: ["alas"] } })), "plancha"));
});
test("tipo, lugar, medida y patrón fuera de vocabulario; dosis vacía", () => {
  for (const k of [{ tipo: "x" }, { lugar: "x" }, { medida: "x" }, { patron: "x" }, { dosis: "" }])
    assert.ok(hay(validarCatalogo(con(2, k)), "plancha"), JSON.stringify(k));
});
test("grupoDe", () => {
  assert.equal(grupoDe("cuadriceps"), "pierna");
  assert.equal(grupoDe("pantorrilla"), "pierna");
  assert.equal(grupoDe("biceps"), "brazo");
  assert.equal(grupoDe("triceps"), "brazo");
  assert.equal(grupoDe("core"), "core");
  assert.equal(grupoDe("cuerpo-completo"), "cuerpo-completo");
});
test("indexar une grupos por id", () => {
  const m = indexar(base().slice(0, 2), base().slice(2));
  assert.equal(m.size, 3);
  assert.equal(m.get("plancha").nombre, "Plancha");
});

const familia = (a = {}, b = {}) => {
  const c = base();
  c.push({ ...c[1], id: "sentadilla-honda", familia: "sentadillas", nivel: 3, ...b });
  Object.assign(c[1], { familia: "sentadillas", nivel: 1 }, a);
  return validarCatalogo(c);
};
test("familia válida no tiene errores", () => assert.deepEqual(familia(), []));
test("familia sin nivel y nivel sin familia", () => {
  assert.ok(hay(familia({ nivel: undefined }), "sentadilla-silla", "nivel"));
  assert.ok(hay(familia({ familia: undefined }), "sentadilla-silla", "familia"));
});
test("nivel fuera de 1 a 3", () => {
  for (const nivel of [0, 4, "2", 1.5])
    assert.ok(hay(familia({}, { nivel }), "sentadilla-honda", "nivel"), String(nivel));
});
test("familia vacía", () => assert.ok(hay(familia({}, { familia: " " }), "sentadilla-honda", "familia")));
test("miembros de una familia comparten músculo principal, patrón y lugar", () => {
  for (const [campo, cambios] of [["músculo", { musculos: { principal: "gluteo", secundarios: [] } }], ["patrón", { patron: "bisagra" }], ["lugar", { lugar: "ambos" }]])
    assert.ok(hay(familia({}, cambios), "sentadilla-honda", campo), campo);
});
