/* Hoy: funciones puras de la sesión guiada, el plan semanal y el ejercicio libre (sin DOM).
   SesionActiva: { listaId, lugar, nivel, orden:[ids originales], sustituciones:{original: elegido},
     hechos:{original: 1}, calentamiento:[ids], calentados:{id: 1}, inicio, rutina?:{semana,slot},
     minima?:true, prueba?:true, energia?:1..5, esfuerzo?:1..10 } */
import { adaptarLista, siguienteNivel } from "../../niveles.js";
import { alternativas } from "../../adaptar.js";
import { dosisPara } from "../../dosis.js";
import { semanaDelPlan, NIVEL_INFO } from "../../planContenido.js";
import { rutinaBase, semanaEfectiva } from "../../agenda.js";
import { recomendar } from "../../recomendar.js";
import { segundosDe } from "../../temporizador.js";
import { parseIso } from "../../fechas.js";
import { ejerciciosVisibles } from "../listas.js";

export const NIVELES = ["principiante", "intermedio", "experto"];
const LUGARES_HOY = ["casa", "gimnasio"];
const esObjeto = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const sirve = (e, lugar) => e.lugar === lugar || e.lugar === "ambos";
const principal = (e) => (e && e.musculos ? e.musculos.principal : undefined);
const entre = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const rutinaValida = (r) => esObjeto(r) && Number.isInteger(r.semana) && r.semana >= 0 && entre(r.slot, 0, 5);
const mismaRutina = (a, b) => !!a && !!b && a.semana === b.semana && a.slot === b.slot;
/* El calentamiento y la versión mínima son iguales en casa y en el gimnasio: sin máquinas ni cinta. */
const SIN_LUGAR = ["plan-calentamiento", "plan-minima"];
const lugarDe = (sesion, lista) => (lista && SIN_LUGAR.includes(lista.id) ? null : sesion.lugar);
/* El calentamiento nunca pasa de intermedio: el experto no calienta con carga. */
const nivelCalentamiento = (nivel) => (nivel === "experto" ? "intermedio" : nivel);

export function iniciarSesion(lista, { lugar, nivel, indice, hoy, rutina, minima, prueba, calentamiento }) {
  const s = {
    listaId: lista.id, lugar, nivel, orden: ejerciciosVisibles(lista, indice), sustituciones: {}, hechos: {},
    calentamiento: calentamiento ? ejerciciosVisibles(calentamiento, indice) : [], calentados: {}, inicio: hoy
  };
  if (rutina) s.rutina = { semana: rutina.semana, slot: rutina.slot };
  if (minima) s.minima = true;
  if (prueba) s.prueba = true;
  return s;
}

/* La sesión guardada si se puede seguir; si está mal formada o su lista ya no existe (o está dañada),
   la descarta (estado.sesionActiva = null). Repara en el sitio los campos secundarios sin perder el avance;
   una sesión de la versión anterior (sin nivel ni calentamiento) sigue con el nivel global. */
export function sesionVigente(estado) {
  const s = estado.sesionActiva;
  const lista = esObjeto(s) && (estado.listas || []).find((l) => l && l.id === s.listaId);
  const ok = esObjeto(s) && typeof s.listaId === "string" && LUGARES_HOY.includes(s.lugar) &&
    Array.isArray(s.orden) && s.orden.every((x) => typeof x === "string") && !!lista && Array.isArray(lista.ejercicios);
  if (!ok) { estado.sesionActiva = null; return null; }
  if (!NIVELES.includes(s.nivel)) s.nivel = NIVELES.includes(estado.level) ? estado.level : "principiante";
  const sus = {};
  if (esObjeto(s.sustituciones)) for (const k in s.sustituciones) if (typeof s.sustituciones[k] === "string") sus[k] = s.sustituciones[k];
  s.sustituciones = sus;
  const marcas = (obj, ids) => {
    const r = {};
    if (esObjeto(obj)) for (const k in obj) if (obj[k] === 1 && ids.includes(k)) r[k] = 1;
    return r;
  };
  s.hechos = marcas(s.hechos, s.orden);
  s.calentamiento = Array.isArray(s.calentamiento) ? s.calentamiento.filter((x) => typeof x === "string") : [];
  s.calentados = marcas(s.calentados, s.calentamiento);
  if (!rutinaValida(s.rutina)) delete s.rutina;
  else s.rutina = { semana: s.rutina.semana, slot: s.rutina.slot };
  for (const k of ["minima", "prueba"]) if (s[k] !== true) delete s[k];
  if (!entre(s.energia, 1, 5)) delete s.energia;
  if (!entre(s.esfuerzo, 1, 10)) delete s.esfuerzo;
  return s;
}

/* Ejercicios de la sesión tal como se hacen hoy: [{id (original), usar, porLugar, porNivel, sinEquivalente}] */
export function filasDeSesion(sesion, lista, indice) {
  return adaptarLista(sesion.orden, { lugar: lugarDe(sesion, lista), nivel: sesion.nivel, sustituciones: sesion.sustituciones, fijados: lista && lista.fijados }, indice);
}
/* El calentamiento no se adapta al lugar; al nivel, como mucho hasta intermedio. */
export function filasCalentamiento(sesion, listaCal, indice) {
  return adaptarLista(sesion.calentamiento || [], { lugar: null, nivel: nivelCalentamiento(sesion.nivel), sustituciones: {}, fijados: listaCal && listaCal.fijados }, indice);
}

/* Ids realmente hechos (tras lugar, nivel y sustitución), sin repetir y en el orden de la sesión. */
export function idsUsados(sesion, lista, indice) {
  return [...new Set(filasDeSesion(sesion, lista, indice).filter((f) => sesion.hechos[f.id]).map((f) => f.usar))];
}

/* La dosis que se muestra y se cronometra. Fuerza A/B del plan: series de la semana y el nivel;
   Caminata: minutos de la semana; calentamiento: una serie (salvo su dosis escrita);
   el resto (mínima, listas libres) según dosisPara. */
export function dosisDeFila(fila, sesion, lista, indice) {
  const e = indice.get(fila.usar);
  if (!e) return "";
  const extra = {};
  if (lista && lista.id === "plan-calentamiento") extra.seriesSemana = 1;
  else if (lista && lista.grupo === "plan" && rutinaValida(sesion.rutina)) {
    const w = semanaDelPlan(sesion.nivel, sesion.rutina.semana);
    if (lista.id === "plan-fuerza-a" || lista.id === "plan-fuerza-b") extra.seriesSemana = w.series;
    if (lista.id === "plan-caminata") extra.minutosSemana = w.caminata;
  }
  const d = dosisPara({ ejercicio: e, lista, idOriginal: fila.id, usar: fila.usar, nivel: sesion.nivel, ...extra });
  return typeof d === "string" ? d : "";
}
/* Caminata del plan: el nombre y el consejo del nivel; el resto, el nombre del catálogo y sin consejo. */
const caminataDelPlan = (fila, sesion, lista) =>
  !!lista && lista.id === "plan-caminata" && lista.grupo === "plan" && rutinaValida(sesion.rutina) && fila.usar === "caminata";
const infoDe = (nivel) => NIVEL_INFO[nivel] || NIVEL_INFO.principiante;
export function nombreDeFila(fila, sesion, lista, indice) {
  if (caminataDelPlan(fila, sesion, lista)) return infoDe(sesion.nivel).nombreCaminata;
  const e = indice.get(fila.usar);
  return e ? e.nombre : "";
}
export function consejoDeFila(fila, sesion, lista) {
  return caminataDelPlan(fila, sesion, lista) ? infoDe(sesion.nivel).consejoCaminata : "";
}
export function segundosDeFila(fila, sesion, lista, indice) {
  const e = indice.get(fila.usar);
  return e && e.medida === "tiempo" ? segundosDe(dosisDeFila(fila, sesion, lista, indice)) : 0;
}

const categoriaDeTipo = (tipo) => (String(tipo).startsWith("fuerza") ? "Cuerpo completo" : "Cardio y movilidad");

function idLibre(fecha, historial) {
  const usados = new Set((historial || []).map((s) => s && s.id));
  let n = 1;
  while (usados.has("s-" + fecha + "-" + n)) n++;
  return "s-" + fecha + "-" + n;
}

/* La entrada para el historial (forma Sesion), o null si no se marcó ningún ejercicio.
   total = ejercicios de la sesión; completa = todos marcados; el calentamiento no cuenta. */
export function terminarSesion(sesion, lista, hoy, indice, historial) {
  const filas = filasDeSesion(sesion, lista, indice);
  const marcadas = filas.filter((f) => sesion.hechos[f.id]);
  if (!marcadas.length) return null;
  const rutina = rutinaValida(sesion.rutina) ? rutinaBase(sesion.rutina.semana, sesion.rutina.slot) : null;
  const s = {
    id: idLibre(hoy, historial), fecha: hoy, listaId: lista.id,
    categoria: rutina ? categoriaDeTipo(rutina.tipo) : typeof lista.categoria === "string" ? lista.categoria : "",
    lugar: sesion.lugar, hechos: [...new Set(marcadas.map((f) => f.usar))], total: filas.length,
    completa: marcadas.length === filas.length, origen: rutina ? "plan" : "lista"
  };
  if (NIVELES.includes(sesion.nivel)) s.nivel = sesion.nivel;
  if (entre(sesion.energia, 1, 5)) s.energia = sesion.energia;
  if (entre(sesion.esfuerzo, 1, 10)) s.esfuerzo = sesion.esfuerzo;
  if (sesion.minima === true) s.minima = true;
  if (sesion.prueba === true) s.prueba = true;
  if (rutina) s.rutina = { semana: rutina.semana, slot: rutina.slot };
  return s;
}

/* Opciones de "Cambiar" para `id`: el de por defecto (lugar y nivel) primero, el original si sirve en
   el lugar, y las alternativas del mismo patrón y músculo principal. ids vacío = sin "Cambiar". */
export function opcionesCambio(id, sesion, lista, indice) {
  const e = indice.get(id);
  if (!e) return { defecto: id, ids: [] };
  const [def] = adaptarLista([id], { lugar: lugarDe(sesion, lista), nivel: sesion.nivel, sustituciones: {}, fijados: lista && lista.fijados }, indice);
  const defecto = def ? def.usar : id;
  const elegido = esObjeto(sesion.sustituciones) && Object.hasOwn(sesion.sustituciones, id);
  if (defecto === id && !elegido && !(def && def.sinEquivalente)) return { defecto, ids: [] };
  const otros = alternativas(id, sesion.lugar, indice).filter((q) => principal(indice.get(q)) === principal(e));
  const ids = [...new Set([defecto, ...(lugarDe(sesion, lista) === null || sirve(e, sesion.lugar) ? [id] : []), ...otros])];
  return { defecto, ids: ids.length > 1 ? ids : [] };
}

/* Elige el ejercicio que se hace en lugar de `id`. Siempre se guarda (también el original o el de por
   defecto), así el nivel ya no lo vuelve a cambiar. Si de verdad cambia, se quita su marca de hecho. */
export function cambiarSustitucion(sesion, lista, id, nuevo, indice) {
  const actual = filasDeSesion({ ...sesion, orden: [id] }, lista, indice)[0];
  if (!actual || actual.usar === nuevo || !indice.has(nuevo)) return false;
  sesion.sustituciones[id] = nuevo;
  delete sesion.hechos[id];
  return true;
}

function alternar(marcas, ids, id) {
  if (!ids.includes(id)) return false;
  if (marcas[id]) { delete marcas[id]; return false; }
  marcas[id] = 1;
  return true;
}
/* Marca o desmarca (por id original). Devuelven si queda hecho. */
export const alternarHecho = (sesion, id) => alternar(sesion.hechos, sesion.orden, id);
export const alternarCalentado = (sesion, id) => alternar(sesion.calentados, sesion.calentamiento || [], id);
/* ¿Se marcó algo, ejercicio o calentamiento? (la versión mínima solo se ofrece antes) */
export const haMarcado = (sesion) => Object.keys(sesion.hechos).length > 0 || Object.keys(sesion.calentados || {}).length > 0;

/* Solo las listas con algún ejercicio visible se pueden recomendar y empezar. */
export function listasEmpezables(listas, indice) {
  return (listas || []).filter((l) => l && Array.isArray(l.ejercicios) && ejerciciosVisibles(l, indice).length > 0);
}
/* Ejercicio libre: las listas sin grupo. */
export const listasLibres = (listas) => (listas || []).filter((l) => l && !l.grupo);
export function recomendacionLibre(estado, indice, hoy) {
  return recomendar(listasEmpezables(listasLibres(estado.listas), indice), estado.historial || [], hoy);
}

export function ultimaVez(listaId, historial) {
  let u = null;
  for (const s of historial || []) if (s && s.listaId === listaId && (u === null || s.fecha > u)) u = s.fecha;
  return u;
}

/* ---------- plan semanal ---------- */

/* Rutinas del plan que se pueden empezar hoy: la de hoy, las pendientes de ayer y anteayer y las que
   ya se hicieron hoy (para repetirlas). Nunca la de otro día. */
export function rutinasPermitidas(agenda, historial, hoy) {
  const r = [];
  if (agenda && agenda.estado === "en-curso") {
    if (agenda.hoy) r.push(agenda.hoy);
    r.push(...agenda.pendientes);
  }
  for (const s of historial || []) {
    if (s && s.fecha === hoy && s.origen === "plan" && rutinaValida(s.rutina)) r.push(rutinaBase(s.rutina.semana, s.rutina.slot));
  }
  return r.filter((x, i) => x && r.findIndex((y) => mismaRutina(x, y)) === i);
}
export function puedeEmpezarRutina(rutina, agenda, historial, hoy) {
  return rutinasPermitidas(agenda, historial, hoy).some((r) => mismaRutina(r, rutina));
}

/* Las pendientes con cuántos días hace que tocaban (1 ayer, 2 anteayer), la más antigua primero. */
export function pendientesConDia(agenda, inicio, historial, hoy) {
  if (!agenda || agenda.estado !== "en-curso" || !agenda.pendientes.length) return [];
  const arr = semanaEfectiva(agenda.semana, inicio, historial, hoy);
  const d = (parseIso(hoy).getDay() + 6) % 7;
  return agenda.pendientes.map((rutina) => ({ rutina, hace: d - arr.findIndex((r) => mismaRutina(r, rutina)) }))
    .filter((p) => p.hace === 1 || p.hace === 2)
    .sort((a, b) => b.hace - a.hace);
}

/* "Seguir 4 semanas más" (hasta 52). true si cambió. */
export function extenderPlan(estado) {
  const w = Number.isInteger(estado.weeks) ? estado.weeks : 4;
  if (w >= 52) return false;
  estado.weeks = Math.min(52, w + 4);
  return true;
}

export const nivelDePrueba = (estado) => siguienteNivel(estado.level);

/* Nota de "Esta semana" y duración aproximada de una rutina del plan (todo en series). */
export function notaDeRutina(rutina, nivel) {
  const info = NIVEL_INFO[nivel] || NIVEL_INFO.principiante;
  const w = semanaDelPlan(nivel, rutina.semana);
  if (String(rutina.tipo).startsWith("fuerza")) return { nota: w.nota, duracion: info.duracionFuerza };
  if (rutina.tipo === "camina") {
    if (!rutina.opcional) return { nota: info.notaCaminata, duracion: w.caminata };
    const nota = rutina.semana === 3 ? "Esta semana la meta son 3 días de caminata, si lo toleras. Es opcional." : "Esta semana puedes hacer 2 o 3 días de caminata. Es opcional.";
    return { nota, duracion: w.caminata };
  }
  if (rutina.opcional) return { nota: "Paseo tranquilo o movilidad suave: elige lo que te apetezca. Es opcional.", duracion: info.duracionMovilidad };
  return { nota: "Día suave para soltar el cuerpo. Sin forzar ningún movimiento.", duracion: info.duracionMovilidad };
}
