import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

function listar(dir, raiz, salida) {
  if (!existsSync(dir)) return salida;
  for (const nombre of readdirSync(dir).sort()) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) listar(ruta, raiz, salida);
    else salida.push(relative(raiz, ruta).split(sep).join("/"));
  }
  return salida;
}

function extraer(archivo, nombre) {
  if (!existsSync(archivo)) return [];
  const m = readFileSync(archivo, "utf8").match(new RegExp(nombre + "\\s*=\\s*\\[([\\s\\S]*?)\\]"));
  if (!m) return [];
  return [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1]);
}

export function faltantes(raiz) {
  // js/app.js es el punto de entrada: contiene APP_FILES y se excluye de la revision.
  const archivos = [...listar(join(raiz, "js"), raiz, []), ...listar(join(raiz, "data"), raiz, [])].filter((f) => f !== "js/app.js");
  const sw = new Set(extraer(join(raiz, "sw.js"), "FILES"));
  const app = new Set(extraer(join(raiz, "js", "app.js"), "APP_FILES"));
  return {
    sw: archivos.filter((f) => !sw.has("./" + f)).map((f) => "./" + f),
    refrescar: archivos.filter((f) => !app.has(f)),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const raiz = fileURLToPath(new URL("..", import.meta.url));
  const f = faltantes(raiz);
  for (const x of f.sw) console.log("Falta en FILES de sw.js: " + x);
  for (const x of f.refrescar) console.log("Falta en APP_FILES de js/app.js: " + x);
  process.exit(f.sw.length || f.refrescar.length ? 1 : 0);
}
