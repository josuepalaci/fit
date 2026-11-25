import { test } from "node:test";
import assert from "node:assert/strict";
import { segundosDe } from "../js/temporizador.js";

test("segundosDe convierte la dosis a segundos", () => {
  assert.equal(segundosDe("30 s"), 30);
  assert.equal(segundosDe("2–3 min"), 180);
  assert.equal(segundosDe("45–90 s"), 90);
  assert.equal(segundosDe("6–10 rep."), 0);
  assert.equal(segundosDe("30 s por lado"), 30);
});
