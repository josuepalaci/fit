import { parseIso } from "./fechas.js";

export const CLAVE = "rutina4sem.v1";
const NIVELES = ["principiante", "intermedio", "experto"];
const AJUSTES = { planYListas: "separados", lugar: "casa" };

function objeto(x) { return x && typeof x === "object" && !Array.isArray(x) ? x : {}; }
function lista(x, campo) {
  return Array.isArray(x) ? x.filter(function (e) { return e && typeof e === "object" && e[campo] != null && e[campo] !== ""; }) : [];
}

/* Cada sesión sin id recibe "s-"+fecha+"-"+n (el primer n libre, en el orden del historial), así
   los mismos datos dan siempre los mismos ids. Sin "completa": true si no hay total previsto. */
function identificarSesiones(historial) {
  const usados = new Set(historial.map(function (s) { return s.id; }));
  historial.forEach(function (s) {
    if (typeof s.id !== "string" || s.id === "") {
      let n = 1;
      while (usados.has("s-" + s.fecha + "-" + n)) n++;
      s.id = "s-" + s.fecha + "-" + n;
      usados.add(s.id);
    }
    if (typeof s.completa !== "boolean") {
      s.completa = !Number.isFinite(s.total) || (Array.isArray(s.hechos) ? s.hechos.length : 0) >= s.total;
    }
  });
  return historial;
}

export function normalizarEstado(raw, inicioPorDefecto) {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  o.days = objeto(o.days);
  o.notes = objeto(o.notes);
  o.weeks = Math.max(4, Math.min(52, +o.weeks || 4));
  if (NIVELES.indexOf(o.level) < 0) o.level = "principiante";
  if (typeof o.alert !== "boolean") o.alert = true;
  if (!parseIso(o.start)) o.start = inicioPorDefecto;
  o.listas = lista(o.listas, "id");
  o.propios = lista(o.propios, "id");
  o.historial = identificarSesiones(lista(o.historial, "fecha"));
  o.migraciones = objeto(o.migraciones);
  if (o.sesionActiva === undefined || (o.sesionActiva !== null && typeof o.sesionActiva !== "object")) o.sesionActiva = null;
  const aj = objeto(o.ajustes);
  o.ajustes = Object.assign({}, aj, {
    planYListas: aj.planYListas === "separados" || aj.planYListas === "juntos" ? aj.planYListas : AJUSTES.planYListas,
    lugar: aj.lugar === "casa" || aj.lugar === "gimnasio" ? aj.lugar : AJUSTES.lugar
  });
  return o;
}

export function crearAlmacen(storage, inicioPorDefecto) {
  let raw = null;
  try { raw = JSON.parse(storage.getItem(CLAVE)); } catch (e) { raw = null; }
  const estado = normalizarEstado(raw, inicioPorDefecto);
  return {
    estado: estado,
    guardar: function () {
      try { storage.setItem(CLAVE, JSON.stringify(estado)); return true; } catch (e) { return false; }
    }
  };
}
