// Dosis en series × repeticiones o series × tiempo (módulo puro, sin DOM).

/* El catálogo separa las series con «×»; en las dosis escritas por el usuario vale también «x». */
const CON_SERIES = /^\s*(\d+)\s*[×x]\s*(.*\S)\s*$/;
const CAMBIO_POR_NIVEL = { principiante: -1, experto: 1 };

export function parsearDosis(texto) {
  const m = CON_SERIES.exec(texto);
  return m ? { series: Number(m[1]), resto: m[2] } : { series: null, resto: texto };
}

/* La misma dosis con n series; una dosis continua ("20–30 min") queda igual. */
export function conSeries(texto, n) {
  const { series, resto } = parsearDosis(texto);
  return series === null ? texto : n + "×" + resto;
}

/* Dosis que se muestra para `ejercicio` (el del catálogo para `usar`), en orden de prioridad:
   la editada en la lista, los minutos de caminata de la semana, las series de la semana,
   el catálogo (listas del plan) y, en las listas libres, una serie menos o más según el nivel. */
export function dosisPara({ ejercicio, lista, idOriginal, usar, nivel, seriesSemana, minutosSemana }) {
  const editada = usar === idOriginal ? lista?.dosis?.[idOriginal] : null;
  if (editada) return editada;
  if (minutosSemana && usar === "caminata") return minutosSemana;
  const base = ejercicio.dosis;
  if (typeof seriesSemana === "number") return conSeries(base, seriesSemana);
  const cambio = CAMBIO_POR_NIVEL[nivel];
  if (lista?.grupo === "plan" || !cambio) return base;
  return conSeries(base, Math.max(1, parsearDosis(base).series + cambio));
}
