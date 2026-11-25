import { test } from "node:test";
import assert from "node:assert/strict";
import { rutaDe, hashDe, RUTAS } from "../js/rutas.js";

test("rutaDe reconoce las cinco rutas y rechaza el resto", () => {
  for (const r of RUTAS) assert.equal(rutaDe("#/" + r), r);
  assert.equal(rutaDe("#/plan/"), "plan");
  assert.equal(rutaDe(""), null);
  assert.equal(rutaDe("#"), null);
  assert.equal(rutaDe("#/otra"), null);
  assert.equal(rutaDe("#plan"), null);
  assert.equal(rutaDe(undefined), null);
});

test("hashDe normaliza la ruta y cae en Hoy si no existe", () => {
  assert.equal(hashDe("plan"), "#/plan");
  assert.equal(hashDe("#/listas"), "#/listas");
  assert.equal(hashDe("/biblioteca"), "#/biblioteca");
  assert.equal(hashDe("nada"), "#/hoy");
});
