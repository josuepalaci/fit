/* Textos e ilustraciones compartidos por Hoy y la sesión guiada (sin DOM). */
import { ART, svg } from "../../arte.js";
import { parseIso } from "../../fechas.js";
import { SIN_CATEGORIA } from "../listas.js";

export const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
export const fechaCorta = (f) => { const d = parseIso(f); return d ? d.getDate() + " " + MES[d.getMonth()] : ""; };
export function haceTx(fecha, hoy) {
  if (!fecha) return "Todavía no la has hecho";
  const d = Math.max(0, Math.round((parseIso(hoy) - parseIso(fecha)) / 864e5));
  return d === 0 ? "La hiciste hoy" : d === 1 ? "La hiciste ayer" : "La hiciste hace " + d + " días";
}
export const nHechos = (h, t) => h + " de " + t + (t === 1 ? " hecho" : " hechos");
export const categoriaDe = (l) => (typeof l.categoria === "string" && l.categoria.trim()) || SIN_CATEGORIA;
/* ícono genérico para ejercicios sin ilustración propia: una mancuerna */
export const GENERICO = svg('<path d="M14 24v16M50 24v16M8 28v8M56 28v8M14 32h36"/><path d="M20 20v24M44 20v24"/>');
export const arteDe = (e) => (e && typeof e.arte === "string" && Object.hasOwn(ART, e.arte) ? ART[e.arte] : GENERICO);
/* color y dibujo de cada tipo de rutina (los mismos del calendario del plan) */
export const TIPO_CLASE = { "fuerza-a": "t-fuerza", "fuerza-b": "t-fuerza", camina: "t-camina", movil: "t-movil" };
export const TIPO_ARTE = { "fuerza-a": "silla", "fuerza-b": "bisagra", camina: "camina", movil: "movil" };
export const HACE_TX = { 1: "ayer", 2: "anteayer" };

export const MES_LARGO = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
