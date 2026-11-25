import { test } from "node:test";
import assert from "node:assert/strict";
import { diasEntre } from "../js/fechas.js";

test("diasEntre cuenta dias entre dos fechas ISO", () => {
  assert.equal(diasEntre("2026-11-20", "2026-11-25"), 5);
  assert.equal(diasEntre("2026-11-25", "2026-11-25"), 0);
  assert.equal(diasEntre("2026-11-28", "2026-12-02"), 4);
});
