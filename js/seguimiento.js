/* Seguimiento: estado de un día, racha y sugerencia de nivel a partir del historial.
   Funciones puras, sin DOM; las entradas mal formadas se ignoran. */
import { iso, parseIso } from "./fechas.js";
import { NIVEL_INFO } from "./planContenido.js";

const NIVELES = ["principiante", "intermedio", "experto"];

const fechaValida = (f) => typeof f === "string" && parseIso(f) !== null && iso(parseIso(f)) === f;
const sesiones = (historial) => (Array.isArray(historial) ? historial : [])
  .filter((s) => s && typeof s === "object" && fechaValida(s.fecha));

/* "nada" | "parcial" | "completo" | "extra" (completo con dos sesiones o más). */
export function estadoDelDia(fecha, historial, activa) {
  const delDia = sesiones(historial).filter((s) => s.fecha === fecha);
  if (delDia.some((s) => s.completa === true || s.minima === true)) return delDia.length > 1 ? "extra" : "completo";
  if (delDia.length) return "parcial";
  const enCurso = !!activa && activa.inicio === fecha && !!activa.hechos && typeof activa.hechos === "object"
    && Object.values(activa.hechos).some(Boolean);
  return enCurso ? "parcial" : "nada";
}

/* ¿Queda algún día de lunes a viernes entre las dos fechas, sin contarlas? */
function hayHabilEntre(desde, hasta) {
  const d = parseIso(desde);
  for (d.setDate(d.getDate() + 1); iso(d) < hasta; d.setDate(d.getDate() + 1)) {
    if (d.getDay() !== 0 && d.getDay() !== 6) return true;
  }
  return false;
}

/* Días seguidos con actividad hasta hoy. Un sábado, un domingo u hoy sin sesión no rompen ni suman. */
export function racha(historial, hoy) {
  if (!fechaValida(hoy)) return { actual: 0, mejor: 0, dias: 0 };
  const activos = [...new Set(sesiones(historial).map((s) => s.fecha).filter((f) => f <= hoy))].sort();
  let seguidos = 0, mejor = 0;
  activos.forEach((fecha, i) => {
    seguidos = i && !hayHabilEntre(activos[i - 1], fecha) ? seguidos + 1 : 1;
    mejor = Math.max(mejor, seguidos);
  });
  const rota = activos.length > 0 && hayHabilEntre(activos[activos.length - 1], hoy);
  return { actual: rota ? 0 : seguidos, mejor, dias: activos.length };
}

/* Texto que propone cambiar de nivel según el esfuerzo de las últimas sesiones, o "". */
export function sugerirNivel(historial, nivel) {
  const k = NIVELES.indexOf(nivel);
  if (k < 0) return "";
  const rec = sesiones(historial)
    .filter((s) => Number.isFinite(s.esfuerzo) && s.esfuerzo >= 1 && s.esfuerzo <= 10 && !s.minima && !s.prueba
      && !(s.heredada && s.listaId === null)) // días de descanso del avance antiguo
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .slice(-6).map((s) => s.esfuerzo);
  if (rec.length < 4) return "";
  const avg = rec.reduce((a, b) => a + b, 0) / rec.length, m = avg.toFixed(1).replace(".", ",");
  const inicio = "Tus últimas " + rec.length + " sesiones tuvieron un esfuerzo medio de " + m + " sobre 10. ";
  if (avg <= 3 && k < 2) return inicio + "Se sienten fáciles: considera subir a " + NIVEL_INFO[NIVELES[k + 1]].nombre + ".";
  if (avg >= 8 && k > 0) return inicio + "Es mucho: considera bajar a " + NIVEL_INFO[NIVELES[k - 1]].nombre + ".";
  return "";
}
