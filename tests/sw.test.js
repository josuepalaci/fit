import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const codigo = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

class Request {
  constructor(url, opciones = {}) {
    this.url = url;
    this.method = opciones.method || "GET";
    this.cache = opciones.cache || "default";
    this.mode = opciones.mode || "cors";
  }
}

function cargar() {
  const oyentes = {};
  const instalados = [];
  const guardado = { respuesta: "desde la caché" };
  const contexto = {
    self: {
      addEventListener: (tipo, fn) => { oyentes[tipo] = fn; },
      skipWaiting: () => Promise.resolve(),
      clients: { claim: () => Promise.resolve() },
    },
    caches: {
      // Como el navegador: una URL suelta en addAll equivale a una Request con cache "default".
      open: async () => ({ addAll: async (lista) => { for (const x of lista) instalados.push(typeof x === "string" ? new Request(x) : x); } }),
      match: async () => guardado,
      keys: async () => [],
      delete: async () => true,
    },
    Request,
    Response: { error: () => ({ error: true }) },
    fetch: async () => { throw new Error("sin red"); },
  };
  vm.createContext(contexto);
  vm.runInContext(codigo, contexto);
  return { oyentes, instalados, guardado, archivos: contexto.FILES };
}

function pedir(oyentes, request) {
  const respuestas = [];
  oyentes.fetch({ request, respondWith: (r) => respuestas.push(r) });
  return respuestas;
}

test("instalar pide cada archivo de FILES saltando la caché HTTP", async () => {
  const sw = cargar();
  let espera;
  sw.oyentes.install({ waitUntil: (p) => { espera = p; } });
  await espera;
  assert.deepEqual(sw.instalados.map((r) => r.url), [...sw.archivos]);
  assert.deepEqual(sw.instalados.filter((r) => r.cache !== "reload").map((r) => r.url), []);
});

test("un pedido con cache reload que no es navegación va a la red", () => {
  const sw = cargar();
  assert.equal(pedir(sw.oyentes, new Request("./index.html", { cache: "reload" })).length, 0);
});

test("una navegación con cache reload se responde desde la caché", async () => {
  const sw = cargar();
  const respuestas = pedir(sw.oyentes, new Request("./", { cache: "reload", mode: "navigate" }));
  assert.equal(respuestas.length, 1);
  assert.equal(await respuestas[0], sw.guardado);
});
