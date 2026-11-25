import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

// El calendario marca el día elegido con .sel: ningún estilo suelto puede reutilizar esa clase.
test("la clase .sel solo se usa junto a .day", () => {
  const sueltas = [...html.matchAll(/(?<!\.day)(?<!:not\()\.sel(?![\w-])[^{}\n]*\{/g)].map((m) => m[0]);
  assert.deepEqual(sueltas, []);
});
