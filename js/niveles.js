// Niveles y familias de progresión (módulo puro, sin DOM).
import { adaptarALugar } from "./adaptar.js";

export const NUMERO_DE_NIVEL = { principiante: 1, intermedio: 2, experto: 3 };
const NIVELES = Object.keys(NUMERO_DE_NIVEL);

export function siguienteNivel(n) {
  const i = NIVELES.indexOf(n);
  return i < 0 ? null : NIVELES[i + 1] || null;
}

/* El miembro de la familia (en el mismo lugar) más cercano al nivel; en empate, el más fácil y luego el orden del índice. */
export function ajustarNivel(id, nivel, indice) {
  const e = indice.get(id);
  const n = NUMERO_DE_NIVEL[nivel];
  if (!e || !e.familia || !n || e.nivel === n) return id;
  const distancia = (q) => Math.abs(q.nivel - n);
  const candidatos = [...indice.values()].filter((q) => q.familia === e.familia && q.lugar === e.lugar);
  candidatos.sort((a, b) => distancia(a) - distancia(b) || a.nivel - b.nivel);
  return candidatos[0].id;
}

/* Cómo se hace hoy una lista: primero se adapta al lugar y después al nivel. Una sustitución manual
   se respeta tal cual; los fijados (por id original) no cambian por nivel. Con lugar null no se adapta
   al lugar (calentamiento y versión mínima). Devuelve [{id (original), usar, porLugar, porNivel, sinEquivalente}]. */
export function adaptarLista(ids, { lugar, nivel, sustituciones, fijados }, indice) {
  const delSitio = lugar === null
    ? ids.filter((id) => indice.has(id)).map((id) => ({ id, usar: id, sinEquivalente: false }))
    : adaptarALugar(ids, lugar, indice, sustituciones);
  return delSitio.map(({ id, usar, sinEquivalente }) => {
    const elegido = sustituciones?.[id];
    const manual = elegido && indice.has(elegido) ? elegido : null;
    // adaptarALugar ignora la sustitución si el original ya sirve en el lugar.
    const delLugar = manual && usar !== manual ? id : usar;
    const final = manual || (fijados?.includes(id) ? delLugar : ajustarNivel(delLugar, nivel, indice));
    return { id, usar: final, porLugar: delLugar !== id, porNivel: !manual && final !== delLugar, sinEquivalente };
  });
}
