/* Listas que trae la app (grupo del plan e iniciales) y conversión del avance antiguo. Sin DOM. */
import { iso, parseIso } from "./fechas.js";
import { rutinaBase } from "./agenda.js";

const PLAN = { grupo: "plan", categoria: "Plan semanal", lugar: "casa", ordenAuto: false };

export const LISTAS_PLAN = [
  { id: "plan-fuerza-a", nombre: "Fuerza A", ejercicios: ["sentadilla-peso-corporal", "flexiones-inclinadas", "puente-gluteos-pausa", "sentadilla-dividida", "elevacion-talones"] },
  { id: "plan-fuerza-b", nombre: "Fuerza B", ejercicios: ["marcha-en-sitio", "peso-muerto-mochila", "bird-dog", "plancha", "remo-mochila"],
    dosis: { "marcha-en-sitio": "30–45 s" } },
  { id: "plan-caminata", nombre: "Caminata", ejercicios: ["caminata", "vuelta-calma"] },
  { id: "plan-movilidad", nombre: "Movilidad", ejercicios: ["circulos-hombros", "circulos-cadera", "movilidad-tobillo", "marcha-en-sitio"],
    dosis: { "marcha-en-sitio": "2–3 min" } },
  /* Unos 3–4 min: una serie o un tiempo corto de cada uno. La sentadilla no se fija para que el nivel
     la cambie (principiante: la de la silla); si cambia, se hace una serie del sustituto. */
  { id: "plan-calentamiento", nombre: "Calentamiento", ejercicios: ["marcha-en-sitio", "circulos-hombros", "circulos-cadera", "sentadilla-peso-corporal"],
    dosis: { "marcha-en-sitio": "1–2 min", "circulos-hombros": "30 s", "circulos-cadera": "30 s", "sentadilla-peso-corporal": "1×6–8" } },
  {
    id: "plan-minima", nombre: "Versión mínima", ejercicios: ["marcha-en-sitio", "sentadilla-silla", "flexiones-pared"],
    fijados: ["marcha-en-sitio", "sentadilla-silla", "flexiones-pared"],
    dosis: { "marcha-en-sitio": "1 min", "sentadilla-silla": "1×5", "flexiones-pared": "1×5" }
  }
].map((l) => Object.freeze({ ...l, ...PLAN }));

export const LISTAS_INICIALES = [
  { id: "l-ini-pierna-casa", nombre: "Pierna en casa", categoria: "Pierna", lugar: "casa",
    ejercicios: ["sentadilla-peso-corporal", "sentadilla-dividida", "puente-gluteos-pausa", "peso-muerto-rumano-mochila", "elevacion-talones"] },
  { id: "l-ini-cuerpo-completo-casa", nombre: "Cuerpo completo en casa", categoria: "Cuerpo completo", lugar: "casa",
    ejercicios: ["sentadilla-peso-corporal", "flexiones-inclinadas", "remo-mochila", "puente-gluteos", "plancha"] },
  { id: "l-ini-core", nombre: "Core 15 min", categoria: "Core", lugar: "casa",
    ejercicios: ["plancha", "bird-dog", "bicho-muerto", "plancha-lateral", "encogimiento-abdominal"] },
  { id: "l-ini-pecho-triceps", nombre: "Pecho y tríceps", categoria: "Pecho", lugar: "gimnasio",
    ejercicios: ["press-banca-mancuernas", "press-inclinado-mancuernas", "aperturas-maquina", "extension-triceps-polea", "press-frances"] },
  { id: "l-ini-espalda-biceps", nombre: "Espalda y bíceps", categoria: "Espalda", lugar: "gimnasio",
    ejercicios: ["jalon-pecho", "remo-polea-sentado", "remo-mancuerna", "curl-mancuernas", "curl-martillo"] },
  { id: "l-ini-pierna-gimnasio", nombre: "Pierna en gimnasio", categoria: "Pierna", lugar: "gimnasio",
    ejercicios: ["sentadilla-goblet", "prensa-piernas", "peso-muerto-rumano-mancuernas", "curl-femoral-sentado", "gemelo-maquina"] }
].map((l) => Object.freeze({ ...l, ordenAuto: true }));

const copiar = (x) => JSON.parse(JSON.stringify(x));
const conFecha = (l, ahora) => Object.assign(copiar(l), { creada: Number.isFinite(ahora) ? ahora : 0 });

/* Una copia nueva de la lista del plan tal como viene, o null si el id no es del plan. */
export function listaPlanOriginal(id, ahora) {
  const l = LISTAS_PLAN.find((x) => x.id === id);
  return l ? conFecha(l, ahora) : null;
}

/* Añade las listas del plan que falten (siempre) y las iniciales una sola vez. Nunca cambia
   ni quita listas existentes. true si cambió el estado. */
export function sembrar(estado, ahora) {
  if (!Array.isArray(estado.listas)) estado.listas = [];
  const hay = new Set(estado.listas.map((l) => l && l.id));
  let cambio = false;
  const agregar = (l) => {
    if (hay.has(l.id)) return;
    estado.listas.push(conFecha(l, ahora));
    hay.add(l.id);
    cambio = true;
  };
  LISTAS_PLAN.forEach(agregar);
  if (estado.sembradas !== true) {
    LISTAS_INICIALES.forEach(agregar);
    estado.sembradas = true;
    cambio = true;
  }
  return cambio;
}

/* Lista y categoría de cada día del plan base (semana = floor(i/7)). Domingo: descanso. */
function rutinaDelDia(i) {
  const r = rutinaBase(Math.floor(i / 7), i % 7);
  if (!r) return { listaId: null, categoria: "" };
  return { listaId: r.listaId, categoria: r.tipo.startsWith("fuerza") ? "Cuerpo completo" : "Cardio y movilidad" };
}

/* Convierte una vez cada días[i].done antiguo en una sesión del historial, con la fecha de inicio
   vigente. No toca days ni notes; salta entradas dañadas y sesiones que ya existan. true si cambió. */
export function migrarAvance(estado) {
  if (!estado.migraciones || typeof estado.migraciones !== "object" || Array.isArray(estado.migraciones)) estado.migraciones = {};
  if (estado.migraciones.avance === true) return false;
  const inicio = parseIso(estado.start);
  if (!inicio) return false;
  if (!Array.isArray(estado.historial)) estado.historial = [];
  const days = estado.days && typeof estado.days === "object" && !Array.isArray(estado.days) ? estado.days : {};
  const ids = new Set(estado.historial.map((s) => s && s.id));
  const indices = Object.keys(days).filter((k) => /^\d+$/.test(k)).map(Number).sort((a, b) => a - b);
  for (const i of indices) {
    const st = days[i];
    if (!st || typeof st !== "object" || Array.isArray(st) || !st.done) continue;
    const id = "plan-dia-" + i;
    if (ids.has(id)) continue;
    const fecha = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
    const s = {
      id, fecha: iso(fecha), ...rutinaDelDia(i), lugar: "casa", hechos: [], total: 0, completa: true,
      origen: "plan", nivel: estado.level, heredada: true, rutina: { semana: Math.floor(i / 7), slot: i % 7 }
    };
    if (Number.isFinite(st.energy)) s.energia = st.energy;
    if (Number.isFinite(st.effort)) s.esfuerzo = st.effort;
    if (st.min) s.minima = true;
    estado.historial.push(s);
    ids.add(id);
  }
  estado.migraciones.avance = true;
  return true;
}
