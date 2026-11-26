import { ART } from "./arte.js";

export const MUSCULOS = ["cuadriceps", "gluteo", "isquiosurales", "pantorrilla", "espalda", "pecho", "hombro", "biceps", "triceps", "core", "cuerpo-completo"];
export const TIPOS = ["compuesto", "aislamiento", "core", "cardio", "movilidad"];
export const LUGARES = ["casa", "gimnasio", "ambos"];
export const MEDIDAS = ["reps", "tiempo"];
export const PATRONES = ["sentadilla", "bisagra", "zancada", "puente", "gemelo", "empuje-horizontal", "empuje-vertical", "tiron-horizontal", "tiron-vertical", "elevacion-lateral", "curl", "extension-triceps", "core-estatico", "core-dinamico", "cardio", "movilidad", "cuerpo-completo"];

const PIERNA = ["cuadriceps", "gluteo", "isquiosurales", "pantorrilla"];
const BRAZO = ["biceps", "triceps"];

export function grupoDe(m) {
  if (PIERNA.includes(m)) return "pierna";
  if (BRAZO.includes(m)) return "brazo";
  return m;
}

export function validarCatalogo(ejercicios) {
  const errores = [];
  const porId = new Map();
  const vistos = new Set();
  const familias = new Map();
  for (const e of ejercicios) {
    if (vistos.has(e.id)) errores.push(`${e.id}: id duplicado`);
    vistos.add(e.id);
    if (!porId.has(e.id)) porId.set(e.id, e);
  }
  const enVocab = (campo, valor, vocab, id) => {
    if (!vocab.includes(valor)) errores.push(`${id}: ${campo} fuera de vocabulario (${valor})`);
  };
  for (const e of ejercicios) {
    const id = e.id;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(id))) errores.push(`${id}: id sin forma slug`);
    enVocab("músculo principal", e.musculos?.principal, MUSCULOS, id);
    for (const s of e.musculos?.secundarios ?? []) enVocab("músculo secundario", s, MUSCULOS, id);
    enVocab("tipo", e.tipo, TIPOS, id);
    enVocab("lugar", e.lugar, LUGARES, id);
    enVocab("medida", e.medida, MEDIDAS, id);
    enVocab("patrón", e.patron, PATRONES, id);
    if (e.arte !== undefined && !Object.hasOwn(ART, e.arte)) errores.push(`${id}: arte inexistente (${e.arte})`);
    if (typeof e.dosis !== "string" || !e.dosis.trim()) errores.push(`${id}: dosis vacía`);
    if (e.familia !== undefined || e.nivel !== undefined) {
      if (typeof e.familia !== "string" || !e.familia.trim()) errores.push(`${id}: nivel sin familia`);
      else {
        if (![1, 2, 3].includes(e.nivel)) errores.push(`${id}: familia sin nivel 1, 2 o 3 (${e.nivel})`);
        const ref = familias.get(e.familia);
        if (!ref) familias.set(e.familia, e);
        else {
          if (ref.musculos?.principal !== e.musculos?.principal) errores.push(`${id}: músculo principal distinto en la familia ${e.familia}`);
          if (ref.patron !== e.patron) errores.push(`${id}: patrón distinto en la familia ${e.familia}`);
          if (ref.lugar !== e.lugar) errores.push(`${id}: lugar distinto en la familia ${e.familia}`);
        }
      }
    }
    if (e.lugar === "casa" || e.lugar === "gimnasio") {
      const contrario = e.lugar === "casa" ? "gimnasio" : "casa";
      const eqs = e.equivalentes ?? [];
      if (!eqs.length) errores.push(`${id}: sin equivalentes`);
      for (const q of eqs) {
        const o = porId.get(q);
        if (!o) errores.push(`${id}: equivalente inexistente (${q})`);
        else {
          if (o.lugar !== contrario && o.lugar !== "ambos") errores.push(`${id}: equivalente ${q} es del mismo lugar`);
          if (o.patron !== e.patron) errores.push(`${id}: equivalente ${q} tiene otro patrón`);
        }
      }
    }
  }
  return errores;
}

export function indexar(...grupos) {
  const m = new Map();
  for (const g of grupos) for (const e of g) m.set(e.id, e);
  return m;
}
