import { grupoDe } from "./catalogo.js";

const TIPOS = ["movilidad", "compuesto", "aislamiento", "core", "cardio"];
const GRUPOS = ["cuerpo-completo", "pierna", "espalda", "pecho", "hombro", "brazo"];
const rango = (lista, v) => { const i = lista.indexOf(v); return i < 0 ? lista.length : i; };

export function ordenarEjercicios(ids, indice) {
  const lista = ids.filter(id => indice.has(id)).map(id => indice.get(id));
  const porGrupo = t => t === "compuesto" || t === "aislamiento";
  const clave = e => [rango(TIPOS, e.tipo), porGrupo(e.tipo) ? rango(GRUPOS, grupoDe(e.musculos.principal)) : 0];
  // Array.prototype.sort es estable: respeta el orden de entrada en empates.
  const orden = lista.map((e, i) => ({ e, k: clave(e), i }))
    .sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.i - b.i)
    .map(x => x.e);
  const mismo = (a, b) => clave(a)[0] === clave(b)[0] && clave(a)[1] === clave(b)[1];
  for (let i = 1; i < orden.length; i++) {
    if (!porGrupo(orden[i].tipo) || !mismo(orden[i], orden[i - 1])) continue;
    if (orden[i].musculos.principal !== orden[i - 1].musculos.principal) continue;
    for (let j = i + 1; j < orden.length && mismo(orden[j], orden[i]); j++) {
      if (orden[j].musculos.principal !== orden[i - 1].musculos.principal) {
        [orden[i], orden[j]] = [orden[j], orden[i]];
        break;
      }
    }
  }
  return orden.map(e => e.id);
}
