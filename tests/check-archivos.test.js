import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { faltantes } from "../scripts/check-archivos.mjs";

test("faltantes detecta archivos sin listar y los acepta una vez listados", () => {
  const raiz = mkdtempSync(join(tmpdir(), "fit-"));
  mkdirSync(join(raiz, "js"));
  writeFileSync(join(raiz, "sw.js"), 'var FILES=["./","./index.html"];');
  writeFileSync(join(raiz, "js", "app.js"), 'var APP_FILES=["./","index.html"];');
  writeFileSync(join(raiz, "js", "x.js"), "");
  assert.deepEqual(faltantes(raiz), { sw: ["./js/x.js"], refrescar: ["js/x.js"] });

  writeFileSync(join(raiz, "sw.js"), 'var FILES=["./","./index.html","./js/x.js"];');
  writeFileSync(join(raiz, "js", "app.js"), 'var APP_FILES=["./","index.html","js/x.js"];');
  assert.deepEqual(faltantes(raiz), { sw: [], refrescar: [] });
});
