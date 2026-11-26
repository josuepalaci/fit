/* Service worker: guarda todo al instalar y sirve desde caché, así funciona sin internet.
   Al cambiar cualquier archivo, sube el número de VERSION para que los teléfonos se actualicen. */
var VERSION = "rutina-v8";
var FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./fonts/bricolage.woff2",
  "./fonts/figtree.woff2",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png",
  "./icons/icon.svg",
  "./js/app.js",
  "./js/arte.js",
  "./js/fechas.js",
  "./js/estado.js",
  "./js/temporizador.js",
  "./js/catalogo.js",
  "./js/ordenador.js",
  "./js/adaptar.js",
  "./js/niveles.js",
  "./js/dosis.js",
  "./js/planContenido.js",
  "./js/semilla.js",
  "./js/agenda.js",
  "./js/seguimiento.js",
  "./js/recomendar.js",
  "./js/importar.js",
  "./js/rutas.js",
  "./js/vistas/ui.js",
  "./js/vistas/biblioteca.js",
  "./js/vistas/listas.js",
  "./js/vistas/hoy.js",
  "./js/vistas/hoy/logica.js",
  "./js/vistas/hoy/sesion.js",
  "./js/vistas/hoy/textos.js",
  "./js/vistas/seguimiento.js",
  "./js/vistas/ajustes.js",
  "./data/ejercicios.json"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: "reload" }); })); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  /* El botón de actualizar pide con cache:"reload" para comprobar que hay conexión antes de borrar la copia:
     eso va directo a la red, nunca a la caché. */
  if (e.request.cache === "reload" && e.request.mode !== "navigate") return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).catch(function () {
        return e.request.mode === "navigate" ? caches.match("./index.html") : Response.error();
      });
    })
  );
});
