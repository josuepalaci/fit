/* Qué rutina del plan toca cada día, con recuperación de ayer y anteayer. Funciones puras, sin DOM.
   La semana empieza en el lunes de la fecha de inicio; el domingo siempre es descanso. */
import { iso, parseIso, mondayOf, diasEntre } from "./fechas.js";

const BASE = [
  ["fuerza-a", "plan-fuerza-a"], ["camina", "plan-caminata"], ["movil", "plan-movilidad"],
  ["fuerza-b", "plan-fuerza-b"], ["camina", "plan-caminata"]
];

/* Rutina base del día `slot` (0 lun … 6 dom) de la semana `semana`; null el domingo. */
export function rutinaBase(semana, slot) {
  if (!Number.isInteger(slot) || slot < 0 || slot > 5) return null;
  if (slot === 5) {
    const [tipo, listaId] = semana >= 2 ? ["camina", "plan-caminata"] : ["movil", "plan-movilidad"];
    return { tipo, listaId, semana, slot, opcional: true };
  }
  const [tipo, listaId] = BASE[slot];
  return { tipo, listaId, semana, slot, opcional: false };
}

const aIso = (x) => (x instanceof Date ? (isNaN(x) ? null : iso(x)) : parseIso(x) ? iso(parseIso(x)) : null);

/* Lunes (iso) de la semana 0, o null si el inicio no es válido. */
function lunesInicio(inicio) {
  const d = parseIso(aIso(inicio));
  return d ? iso(mondayOf(d)) : null;
}

const delPlan = (s) => s && typeof s === "object" && s.origen === "plan" && s.rutina && typeof s.rutina === "object"
  && Number.isInteger(s.rutina.semana) && Number.isInteger(s.rutina.slot) && aIso(s.fecha) !== null;

/* ¿La sesión cuenta para una rutina de la semana `semana`? Solo si es del plan, su rutina es de esa semana
   y su fecha cae entre el lunes y el domingo de esa semana según el inicio actual. Cambiar el inicio
   nunca mueve lo hecho: lo que queda fuera de su semana deja de contar como hecho. */
export function cuentaEnSemana(s, semana, inicio) {
  const lunes0 = lunesInicio(inicio);
  if (!lunes0 || !delPlan(s) || s.rutina.semana !== semana) return false;
  const dia = diasEntre(lunes0, aIso(s.fecha)) - semana * 7;
  return dia >= 0 && dia <= 6;
}

function calcular(semana, lunes0, historial, hoyIso) {
  const arr = [];
  for (let d = 0; d < 7; d++) arr.push(rutinaBase(semana, d));
  const hechas = new Set();
  if (!lunes0) return { arr, hechas };
  const b = parseIso(lunes0);
  const lunes = iso(new Date(b.getFullYear(), b.getMonth(), b.getDate() + semana * 7));
  // Fuera de su semana (p. ej. tras mover el inicio) no cuentan ni desplazan.
  const sesiones = (Array.isArray(historial) ? historial : [])
    .filter((s) => cuentaEnSemana(s, semana, lunes0) && (!hoyIso || aIso(s.fecha) <= hoyIso))
    .map((s, i) => ({ slot: s.rutina.slot, dia: diasEntre(lunes, aIso(s.fecha)), i }));
  sesiones
    .sort((a, b) => a.dia - b.dia || a.i - b.i)
    .forEach(({ slot, dia }) => {
      const p = arr.findIndex((r) => r && r.slot === slot);
      const yaHecha = hechas.has(slot);
      hechas.add(slot);
      if (p < 0 || yaHecha || p >= dia || dia > 5) return;
      const rec = arr[p];
      arr[p] = null;
      if (!arr[dia]) { arr[dia] = rec; return; }
      if (hechas.has(arr[dia].slot)) { arr[p] = rec; return; }
      arr.splice(dia, 0, rec); // corre dia..sáb un día
      arr.splice(6, arr.length - 6, null); // lo que pase del sábado se descarta; domingo descanso
    });
  return { arr, hechas };
}

/* Las 7 rutinas efectivas (null = descanso) de la semana, aplicando las recuperaciones. */
export function semanaEfectiva(semana, inicio, historial, hoy) {
  return calcular(semana, lunesInicio(inicio), historial, aIso(hoy)).arr;
}

export function agendaDelDia(hoy, inicio, weeks, historial) {
  const vacio = (estado, ext) => ({ estado, semana: null, hoy: null, hechaHoy: false, pendientes: [], ofrecerExtender: ext });
  const lunes0 = lunesInicio(inicio), hoyIso = aIso(hoy);
  const total = Number.isInteger(weeks) && weeks > 0 ? weeks : 4;
  if (!lunes0 || !hoyIso) return vacio("antes", false);
  const dias = diasEntre(lunes0, hoyIso);
  if (dias < 0) return vacio("antes", false);
  const semana = Math.floor(dias / 7), d = dias % 7;
  const extender = total < 52 && semana >= total - 1;
  if (semana >= total) return vacio("terminado", extender);
  const { arr, hechas } = calcular(semana, lunes0, historial, hoyIso);
  const hecha = (r) => !!r && hechas.has(r.slot);
  const pendientes = [d - 2, d - 1].filter((k) => k >= 0).map((k) => arr[k])
    .filter((r) => r && !r.opcional && !hecha(r));
  return { estado: "en-curso", semana, hoy: arr[d], hechaHoy: hecha(arr[d]), pendientes, ofrecerExtender: extender };
}
