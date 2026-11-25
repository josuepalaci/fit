// Adaptación de ejercicios entre casa y gimnasio (módulo puro, sin DOM).

const sirve = (e, lugar) => e.lugar === lugar || e.lugar === "ambos";

export function adaptarALugar(ids, lugar, indice, sustituciones = {}) {
  const salida = [];
  for (const id of ids) {
    const e = indice.get(id);
    if (!e) continue;
    let usar = id;
    let sinEquivalente = false;
    const manual = sustituciones && sustituciones[id];
    if (sirve(e, lugar)) {
      // se conserva
    } else if (manual && indice.has(manual)) {
      usar = manual;
    } else {
      const cands = (e.equivalentes || []).map((q) => indice.get(q)).filter((q) => q && sirve(q, lugar));
      const elegido = cands.find((q) => q.tipo === e.tipo) || cands[0];
      if (elegido) usar = elegido.id;
      else sinEquivalente = true;
    }
    salida.push({ id, usar, cambiado: usar !== id, sinEquivalente });
  }
  return salida;
}

export function alternativas(id, lugar, indice) {
  const e = indice.get(id);
  if (!e) return [];
  const validos = (q) => q && q.id !== id && q.patron === e.patron && sirve(q, lugar);
  const primeros = (e.equivalentes || []).map((q) => indice.get(q)).filter(validos).map((q) => q.id);
  const resto = [...indice.values()].filter((q) => validos(q) && !primeros.includes(q.id)).map((q) => q.id);
  return [...new Set([...primeros, ...resto])];
}
