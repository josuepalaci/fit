/* Rutas por hash: "#/hoy", "#/listas", "#/biblioteca", "#/plan", "#/ajustes". */

export const RUTAS = ["hoy", "listas", "biblioteca", "plan", "ajustes"];
export const RUTA_INICIAL = "hoy";

/* Devuelve el nombre de la ruta de un hash, o null si no es una ruta conocida. */
export function rutaDe(hash) {
  const m = /^#\/([a-z]+)\/?$/.exec(String(hash || ""));
  return m && RUTAS.includes(m[1]) ? m[1] : null;
}

/* Acepta "plan", "#/plan" o "/plan" y devuelve el hash canónico. */
export function hashDe(ruta) {
  const r = String(ruta || "").replace(/^#?\/?/, "").replace(/\/$/, "");
  return "#/" + (RUTAS.includes(r) ? r : RUTA_INICIAL);
}
