/* Contenido del plan semanal por nivel (sin DOM ni estado). Todo en series, nunca en vueltas. */

const HABITOS = [
  "Cumple el horario elegido, aunque hagas la versión mínima.",
  "Prepara la silla y la ropa la noche anterior.",
  "Registra cada sesión y cómo te sentiste.",
  "Elige los días y horarios que continuarás el próximo mes.",
  "Sigue con tus días y horarios. Revisa cada semana qué ajustar."
];
const NOMBRES = ["Adaptación", "Repetición", "Construcción", "Consolidación", "Mantenimiento"];

export const NIVEL_INFO = {
  principiante: {
    nombre: "Principiante",
    desc: "Empezar o retomar con suavidad. Ejercicios de apoyo, una o dos series y esfuerzo de 3 a 5 sobre 10.",
    esfuerzo: "Lo ideal es quedarte entre 3 y 5.",
    notaCaminata: "Esfuerzo 3–5 de 10: puedes hablar en frases.",
    nombreCaminata: "Camina o marcha a ritmo cómodo",
    consejoCaminata: "En casa, pasillo o patio. También puedes salir si el clima lo permite.",
    descanso: "Descansa 45–90 s entre ejercicios.",
    duracionFuerza: "12–20 min",
    duracionMovilidad: "5–10 min"
  },
  intermedio: {
    nombre: "Intermedio",
    desc: "Ya te mueves con regularidad. Menos apoyo, dos o tres series, caminata más larga y esfuerzo de 4 a 6 sobre 10.",
    esfuerzo: "Lo ideal es quedarte entre 4 y 6.",
    notaCaminata: "Esfuerzo 4–6 de 10: puedes hablar, pero en frases cortas.",
    nombreCaminata: "Camina a paso ligero",
    consejoCaminata: "Alterna 3 min a paso ligero con 1 min más suave. En casa, patio o en la calle.",
    descanso: "Descansa 30–60 s entre ejercicios.",
    duracionFuerza: "20–30 min",
    duracionMovilidad: "8–12 min"
  },
  experto: {
    nombre: "Experto",
    desc: "Entrenas con constancia y buena técnica. Ejercicios más exigentes, tres series, caminata rápida o trote suave y esfuerzo de 5 a 7 sobre 10.",
    esfuerzo: "Lo ideal es quedarte entre 5 y 7.",
    notaCaminata: "Esfuerzo 5–7 de 10: respiras fuerte y solo dices frases cortas.",
    nombreCaminata: "Camina rápido o trota suave",
    consejoCaminata: "Intervalos: 1 min rápido (o trote suave) y 2 min a paso cómodo. Si trotas, empieza con 30 s.",
    descanso: "Descansa 30–45 s entre ejercicios.",
    duracionFuerza: "25–35 min",
    duracionMovilidad: "10–15 min"
  }
};

/* Por nivel, las semanas 1–4 y la de mantenimiento (índice 4). */
const SEMANAS = {
  principiante: {
    series: [1, 1, 2, 2, 2],
    caminata: ["8–10 min", "10–12 min", "12–15 min", "15–20 min si lo toleras", "15–20 min si lo toleras"],
    notas: [
      "Una serie de cada ejercicio. Movimientos lentos y cómodos.",
      "Una serie de cada ejercicio. Si acabas cómodo, añade 1–2 repeticiones por ejercicio.",
      "Dos series de cada ejercicio, solo si te recuperas bien y el esfuerzo sigue en 5/10 o menos. Si no, quédate en una.",
      "Dos series de cada ejercicio, o una si hace falta. Prioriza buena técnica, no velocidad.",
      "Dos series de cada ejercicio, o una si hace falta. Si te recuperas bien, añade 1–2 repeticiones, sin pasar de 5/10 de esfuerzo."
    ]
  },
  intermedio: {
    series: [2, 2, 3, 3, 3],
    caminata: ["15–20 min", "20–25 min", "25–30 min", "30 min", "30 min"],
    notas: [
      "Dos series de cada ejercicio. Descansa 45 s entre series y controla la bajada.",
      "Dos series de cada ejercicio. Añade 1–2 repeticiones por serie si acabas con margen.",
      "Tres series de cada ejercicio solo si te recuperas bien. Si no, quédate en dos y sube las repeticiones.",
      "Tres series de cada ejercicio, o dos si hace falta. Baja en 3 segundos y busca la mejor técnica.",
      "Tres series de cada ejercicio, o dos si hace falta. Sube repeticiones o pausas antes de añadir más series, sin pasar de 6/10 de esfuerzo."
    ]
  },
  experto: {
    series: [3, 3, 3, 2, 3],
    caminata: ["25–30 min", "30–35 min", "35–40 min", "30 min", "30 min"],
    notas: [
      "Tres series de cada ejercicio. Descansa 30–45 s entre series y baja en 3 segundos.",
      "Tres series de cada ejercicio. Añade 2 repeticiones por serie o 5 segundos de pausa.",
      "Tres series de cada ejercicio. Añade una cuarta solo si la técnica no se deteriora.",
      "Semana de descarga: dos series de cada ejercicio con la mejor técnica para recuperar y consolidar.",
      "Tres series de cada ejercicio. Cada dos semanas sube repeticiones o carga y alterna una semana de descarga. Esfuerzo hasta 7/10."
    ]
  }
};

/* semana empieza en 0; desde la 4 (quinta semana) es "Mantenimiento". Nivel desconocido: principiante. */
export function semanaDelPlan(nivel, semana) {
  const s = SEMANAS[nivel] || SEMANAS.principiante;
  const w = Math.max(0, Math.min(4, Math.floor(+semana) || 0));
  return { nombre: NOMBRES[w], nota: s.notas[w], series: s.series[w], caminata: s.caminata[w], habito: HABITOS[w] };
}

export const PREGUNTAS = [
  "¿Qué día y horario me resultó más fácil?",
  "¿Qué ejercicio se sintió más cómodo y cuál debo adaptar?",
  "¿Mi energía se mantuvo, mejoró o empeoró?",
  "¿Qué obstáculo apareció y cómo lo hago más fácil la próxima semana?"
];

export const SENALES_PARA_PARAR = [
  "Detén el ejercicio si aparece dolor u opresión en el pecho, falta de aire intensa o inusual, mareo importante, sensación de desmayo, palpitaciones con malestar o dolor agudo. Si los síntomas son intensos o no ceden, busca atención médica.",
  "Mantén el esfuerzo en 3–5 de 10: respiras más rápido, pero puedes hablar en frases."
];
