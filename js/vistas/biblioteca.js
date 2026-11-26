/* Biblioteca: buscar y filtrar ejercicios, ver su ficha, agregarlos a una lista y
   crear, editar o borrar ejercicios propios. Las funciones puras de arriba se prueban en Node. */
import { MUSCULOS, TIPOS, LUGARES, PATRONES, MEDIDAS, grupoDe } from "../catalogo.js";
import { segundosDe } from "../temporizador.js";
import { ART } from "../arte.js";
import { LISTAS_PLAN } from "../semilla.js";
import { el, ICONO, abrirHoja, confirmar, avisar, guardarOAvisar, grupoOpciones, valoresDe, selector, idUnico } from "./ui.js";

/* ---------- vocabulario en pantalla ---------- */
export const MUSCULO_TX = { cuadriceps: "Cuádriceps", gluteo: "Glúteo", isquiosurales: "Isquiosurales", pantorrilla: "Pantorrilla", espalda: "Espalda", pecho: "Pecho", hombro: "Hombro", biceps: "Bíceps", triceps: "Tríceps", core: "Core", "cuerpo-completo": "Cuerpo completo" };
export const GRUPO_TX = { pierna: "Pierna", espalda: "Espalda", pecho: "Pecho", hombro: "Hombro", brazo: "Brazo", core: "Core", "cuerpo-completo": "Cuerpo completo" };
export const TIPO_TX = { compuesto: "Compuesto", aislamiento: "Aislamiento", core: "Core", cardio: "Cardio", movilidad: "Movilidad" };
export const LUGAR_TX = { casa: "Casa", gimnasio: "Gimnasio", ambos: "Casa y gimnasio" };
export const MEDIDA_TX = { reps: "Repeticiones", tiempo: "Tiempo" };
export const PATRON_TX = { sentadilla: "Sentadilla", bisagra: "Bisagra de cadera", zancada: "Zancada", puente: "Puente de glúteo", gemelo: "Elevación de talones", "empuje-horizontal": "Empuje horizontal", "empuje-vertical": "Empuje vertical", "tiron-horizontal": "Tirón horizontal", "tiron-vertical": "Tirón vertical", "elevacion-lateral": "Elevación lateral", curl: "Curl", "extension-triceps": "Extensión de tríceps", "core-estatico": "Core estático", "core-dinamico": "Core dinámico", cardio: "Cardio", movilidad: "Movilidad", "cuerpo-completo": "Cuerpo completo" };
const tx = (mapa, v) => mapa[v] || String(v ?? "");
export const GRUPOS = [...new Set(MUSCULOS.map(grupoDe))];
/* valor de `equipo` en el filtro que pide ejercicios sin equipo */
export const SIN_EQUIPO = "__sin-equipo";

/* ---------- funciones puras ---------- */
export function plano(s) {
  return String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/* texto: cada palabra debe aparecer en el nombre (sin mayúsculas ni acentos).
   lugar "casa"/"gimnasio" incluye los de "ambos". equipo: un nombre de equipo o SIN_EQUIPO. */
export function filtrar(ejercicios, f) {
  const palabras = plano(f && f.texto).split(/\s+/).filter(Boolean);
  return ejercicios.filter((e) => {
    if (palabras.length) {
      const n = plano(e.nombre);
      if (!palabras.every((p) => n.includes(p))) return false;
    }
    if (f.grupo && grupoDe(e.musculos && e.musculos.principal) !== f.grupo) return false;
    if (f.lugar && e.lugar !== f.lugar && e.lugar !== "ambos") return false;
    if (f.equipo) {
      const eq = Array.isArray(e.equipo) ? e.equipo : [];
      if (f.equipo === SIN_EQUIPO ? eq.length : !eq.includes(f.equipo)) return false;
    }
    return true;
  });
}

export function nuevoIdPropio(nombre, usados) {
  const slug = plano(nombre).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "ejercicio";
  const base = "u-" + slug;
  if (!usados.has(base)) return base;
  let n = 2;
  while (usados.has(base + "-" + n)) n++;
  return base + "-" + n;
}

const unicos = (xs) => [...new Set(xs)];
const textoLleno = (x) => typeof x === "string" && x.trim() !== "";

export const NIVEL_TX = { 1: "Principiante", 2: "Intermedio", 3: "Experto" };
const esNivel = (n) => n === 1 || n === 2 || n === 3;

/* Familias de progresión a las que puede unirse un ejercicio con ese músculo principal, patrón y lugar:
   todas sus integrantes (sin contar sinId, el que se edita) coinciden en los tres.
   [{familia, miembros (por nivel)}], por el nombre de su primer miembro. */
export function familiasCompatibles(ejercicios, { principal, patron, lugar }, sinId) {
  const porFamilia = new Map();
  for (const e of ejercicios) {
    if (!textoLleno(e.familia) || e.id === sinId) continue;
    if (!porFamilia.has(e.familia)) porFamilia.set(e.familia, []);
    porFamilia.get(e.familia).push(e);
  }
  if (!principal || !patron || !lugar) return [];
  return [...porFamilia].filter(([, ms]) => ms.every((e) => e.musculos && e.musculos.principal === principal && e.patron === patron && e.lugar === lugar))
    .map(([familia, ms]) => ({ familia, miembros: ms.slice().sort((a, b) => a.nivel - b.nivel) }))
    .sort((a, b) => String(a.miembros[0].nombre).localeCompare(String(b.miembros[0].nombre), "es"));
}

/* La familia del ejercicio, por nivel (vacío si no tiene). */
export function progresionDe(ejercicios, e) {
  if (!e || !textoLleno(e.familia)) return [];
  return ejercicios.filter((q) => q.familia === e.familia && q.lugar === e.lugar).sort((a, b) => a.nivel - b.nivel);
}

/* Errores del formulario: { campo: mensaje }. Vacío si todo vale.
   familias (opcional): las familias compatibles; una familia fuera de ellas es un error. */
export function revisarPropio(d, familias) {
  const err = {};
  if (!textoLleno(d.nombre)) err.nombre = "Escribe un nombre.";
  if (!LUGARES.includes(d.lugar)) err.lugar = "Elige dónde se hace.";
  if (!MUSCULOS.includes(d.principal)) err.principal = "Elige el músculo principal.";
  if (!Array.isArray(d.secundarios) || !d.secundarios.every((m) => MUSCULOS.includes(m))) err.secundarios = "Revisa los músculos secundarios.";
  if (!TIPOS.includes(d.tipo)) err.tipo = "Elige el tipo de ejercicio.";
  if (!PATRONES.includes(d.patron)) err.patron = "Elige el patrón de movimiento.";
  if (!MEDIDAS.includes(d.medida)) err.medida = "Elige cómo se mide.";
  if (!textoLleno(d.dosis)) err.dosis = d.medida === "tiempo" ? "Escribe la duración, por ejemplo 3×30 s." : "Escribe la dosis, por ejemplo 3×10.";
  else if (d.medida === "tiempo" && !(segundosDe(d.dosis) > 0)) err.dosis = "Para medirlo por tiempo, escribe la duración con «s» o «min», por ejemplo 3×30 s o 10 min.";
  if (!Array.isArray(d.equipo) || !d.equipo.every((x) => typeof x === "string")) err.equipo = "Revisa el equipo.";
  if (!Array.isArray(d.equivalentes) || !d.equivalentes.every((x) => typeof x === "string")) err.equivalentes = "Revisa los equivalentes.";
  if (d.instrucciones !== undefined && typeof d.instrucciones !== "string") err.instrucciones = "Revisa las instrucciones.";
  if (textoLleno(d.familia)) {
    if (Array.isArray(familias) && !familias.includes(d.familia)) err.familia = "Esa familia ya no coincide con el músculo, el patrón o el lugar. Elige otra o ninguna.";
    else if (!esNivel(d.nivel)) err.nivel = "Elige el nivel de este ejercicio dentro de la familia.";
  }
  return err;
}

/* Ejercicio propio listo para guardar (y para sobrevivir a exportar e importar).
   previo: el propio que se edita (completo: se conservan sus campos) o, al duplicar, {arte} del original. */
export function armarPropio(d, usados, previo) {
  const nombre = d.nombre.trim();
  const p = {
    id: previo && previo.id ? previo.id : nuevoIdPropio(nombre, usados),
    nombre,
    musculos: { principal: d.principal, secundarios: unicos(d.secundarios).filter((m) => m !== d.principal) },
    tipo: d.tipo,
    lugar: d.lugar,
    equipo: unicos(d.equipo.map((x) => x.trim()).filter(Boolean)),
    patron: d.patron,
    equivalentes: d.lugar === "ambos" ? [] : unicos(d.equivalentes),
    medida: d.medida,
    dosis: d.dosis.trim(),
    instrucciones: typeof d.instrucciones === "string" ? d.instrucciones.trim() : "",
    propio: true
  };
  /* al editar se parte del objeto guardado: no se pierde ningún campo que la app no conozca (p. ej. de una
     importación) ni un arte que esta versión no tenga */
  /* familia y nivel van siempre juntos (o ninguno) */
  const conFamilia = (x) => {
    delete x.familia; delete x.nivel;
    if (textoLleno(d.familia) && esNivel(d.nivel)) { x.familia = d.familia; x.nivel = d.nivel; }
    return x;
  };
  if (previo && previo.id) {
    const copia = JSON.parse(JSON.stringify(previo));
    if (copia.musculos && typeof copia.musculos === "object" && !Array.isArray(copia.musculos)) p.musculos = Object.assign(copia.musculos, p.musculos);
    return conFamilia(Object.assign(copia, p));
  }
  if (previo && typeof previo.arte === "string" && Object.hasOwn(ART, previo.arte)) p.arte = previo.arte;
  return conFamilia(p);
}

export function enCuantasListas(estado, id) {
  return (estado.listas || []).filter((l) => Array.isArray(l.ejercicios) && l.ejercicios.includes(id)).length;
}

export function estaEnSesion(estado, id) {
  const s = estado.sesionActiva;
  if (!s || typeof s !== "object") return false;
  return (Array.isArray(s.orden) && s.orden.includes(id)) ||
    (Array.isArray(s.calentamiento) && s.calentamiento.includes(id)) ||
    (s.sustituciones && typeof s.sustituciones === "object" && Object.keys(s.sustituciones).some((k) => k === id || s.sustituciones[k] === id)) ||
    (s.hechos && typeof s.hechos === "object" && Object.hasOwn(s.hechos, id));
}

/* Borra un ejercicio propio de todas partes, mutando el estado en su sitio
   (las listas y propios conservan su identidad: otras vistas guardan referencias). */
export function quitarEjercicio(estado, id) {
  for (const l of estado.listas || []) {
    if (Array.isArray(l.ejercicios)) l.ejercicios = l.ejercicios.filter((x) => x !== id);
    if (Array.isArray(l.fijados)) {
      l.fijados = l.fijados.filter((x) => x !== id);
      if (!l.fijados.length) delete l.fijados;
    }
    if (l.dosis && typeof l.dosis === "object" && Object.hasOwn(l.dosis, id)) {
      delete l.dosis[id];
      if (!Object.keys(l.dosis).length) delete l.dosis;
    }
  }
  const propios = estado.propios || [];
  for (let i = propios.length - 1; i >= 0; i--) {
    if (propios[i].id === id) propios.splice(i, 1);
    else if (Array.isArray(propios[i].equivalentes)) propios[i].equivalentes = propios[i].equivalentes.filter((x) => x !== id);
  }
  const s = estado.sesionActiva;
  if (s && typeof s === "object") {
    if (Array.isArray(s.orden)) s.orden = s.orden.filter((x) => x !== id);
    if (s.sustituciones && typeof s.sustituciones === "object") {
      for (const k of Object.keys(s.sustituciones)) if (k === id || s.sustituciones[k] === id) delete s.sustituciones[k];
    }
    if (s.hechos && typeof s.hechos === "object") delete s.hechos[id];
    if (Array.isArray(s.calentamiento)) s.calentamiento = s.calentamiento.filter((x) => x !== id);
    if (s.calentados && typeof s.calentados === "object") delete s.calentados[id];
  }
}

/* "3 listas", "1 lista" */
export function nListas(n) { return n + (n === 1 ? " lista" : " listas"); }

/* ---------- vista ---------- */
/* el filtro se recuerda mientras la app siga abierta */
const filtro = { texto: "", grupo: null, lugar: null, equipo: null };

export function ordenar(xs) { return xs.slice().sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es")); }
export function metaDe(e) {
  return [GRUPO_TX[grupoDe(e.musculos && e.musculos.principal)] || tx(MUSCULO_TX, e.musculos && e.musculos.principal), LUGAR_TX[e.lugar] || e.lugar, e.dosis].filter(Boolean).join(" · ");
}
function mayuscula(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
const IDS_PLAN = LISTAS_PLAN.map((l) => l.id);
function esPlan(l) { return !!l && IDS_PLAN.includes(l.id); }
export function insigniaPropio() { return el("span", { class: "insignia", text: "Propio" }); }

/* equipos distintos que aparecen en los ejercicios, en orden alfabético */
function equiposDe(ejercicios) {
  return unicos(ejercicios.flatMap((e) => Array.isArray(e.equipo) ? e.equipo : [])).filter((x) => typeof x === "string" && x.trim()).sort((a, b) => a.localeCompare(b, "es"));
}

/* Controles de búsqueda y filtros (Biblioteca y el selector de ejercicios de Listas).
   `filtro` es el objeto que recibe `filtrar`; los controles lo mutan y llaman a alCambiar().
   prefijo: para ids y nombres únicos; la lista de resultados debe tener id prefijo + "-res".
   Devuelve { nodo, pintarEquipo() (tras cambiar los ejercicios), reiniciar() (quita los filtros sin avisar) }. */
export function crearFiltros({ filtro, prefijo, ejercicios, alCambiar }) {
  const buscador = el("input", {
    type: "search", id: prefijo + "-buscar", class: "buscar-in", placeholder: "Buscar por nombre", autocomplete: "off", enterkeyhint: "search",
    "aria-controls": prefijo + "-res", value: filtro.texto,
    oninput: () => { filtro.texto = buscador.value; alCambiar(); }
  });
  buscador.addEventListener("keydown", (e) => { if (e.key === "Enter") buscador.blur(); });
  const lugares = grupoOpciones({
    leyenda: "Lugar", nombre: prefijo + "-lugar", oculta: true, clase: "segmento",
    opciones: [{ valor: "", texto: "Todos" }, { valor: "casa", texto: "Casa" }, { valor: "gimnasio", texto: "Gimnasio" }],
    marcados: [filtro.lugar || ""],
    alCambiar: (e) => { filtro.lugar = e.target.value || null; alCambiar(); }
  });
  const grupos = grupoOpciones({
    leyenda: "Músculo", nombre: prefijo + "-grupo", oculta: true, clase: "chips desliza",
    opciones: [{ valor: "", texto: "Todos" }, ...GRUPOS.map((g) => ({ valor: g, texto: GRUPO_TX[g] || g }))],
    marcados: [filtro.grupo || ""],
    alCambiar: (e) => { filtro.grupo = e.target.value || null; alCambiar(); }
  });
  let equipoSel;
  function pintarEquipo() {
    const lista = equiposDe(ejercicios());
    if (filtro.equipo && filtro.equipo !== SIN_EQUIPO && !lista.includes(filtro.equipo)) filtro.equipo = null;
    const nuevo = selector({
      etiqueta: "Equipo", id: prefijo + "-equipo", oculta: true,
      opciones: [{ valor: "", texto: "Cualquier equipo" }, { valor: SIN_EQUIPO, texto: "Sin equipo" }, ...lista.map((q) => ({ valor: q, texto: mayuscula(q) }))],
      valor: filtro.equipo || "",
      alCambiar: (e) => { filtro.equipo = e.target.value || null; alCambiar(); }
    });
    if (equipoSel) equipoSel.replaceWith(nuevo);
    equipoSel = nuevo;
  }
  pintarEquipo();
  const nodo = el("div", { class: "filtros", role: "search", "aria-label": "Buscar y filtrar ejercicios" },
    el("label", { class: "buscar" },
      el("span", { class: "solo-lector", text: "Buscar ejercicio" }),
      el("span", { class: "buscar-ico", html: ICONO.buscar }),
      buscador),
    lugares, grupos, equipoSel);
  function reiniciar() {
    filtro.texto = ""; filtro.grupo = null; filtro.lugar = null; filtro.equipo = null;
    buscador.value = "";
    lugares.querySelector('input[value=""]').checked = true;
    grupos.querySelector('input[value=""]').checked = true;
    equipoSel.querySelector("select").value = "";
  }
  return { nodo, pintarEquipo, reiniciar };
}

export function montar(contenedor, ctx) {
  const { almacen } = ctx;
  const estado = almacen.estado;
  let hojaAbierta = null;
  const todos = () => [...ctx.indice.values()];
  const equipos = () => equiposDe(todos());

  /* --- controles --- */
  const controles = crearFiltros({ filtro, prefijo: "bib", ejercicios: todos, alCambiar: () => pintarLista() });

  const cuenta = el("p", { class: "resumen-tx", role: "status", "aria-live": "polite" });
  const nuevoBtn = el("button", { type: "button", class: "ghost con-ico", onclick: () => abrirFormulario(null) },
    el("span", { class: "ico", html: ICONO.mas }), "Nuevo ejercicio");
  const resultados = el("ul", { class: "filas", id: "bib-res", "aria-label": "Ejercicios" });
  const sinResultados = el("div", { class: "vacio compacto", hidden: true },
    el("p", { class: "vacio-tit", text: "Ningún ejercicio coincide" }),
    el("p", { class: "vacio-tx", text: "Prueba con otra palabra o quita algún filtro." }),
    el("button", { type: "button", class: "ghost", text: "Quitar filtros", onclick: quitarFiltros }));

  contenedor.append(
    controles.nodo,
    el("div", { class: "resumen" }, cuenta, nuevoBtn),
    resultados, sinResultados);

  function quitarFiltros() {
    controles.reiniciar();
    pintarLista();
    enfocarTitulo();
  }
  /* el título de la sección (tabindex -1) recibe el foco sin abrir el teclado del teléfono */
  function enfocarTitulo() {
    const h = contenedor.closest("[data-vista]") && contenedor.closest("[data-vista]").querySelector("h1");
    if (h) h.focus({ preventScroll: true });
  }

  function pintarLista() {
    const r = ordenar(filtrar(todos(), filtro));
    cuenta.textContent = r.length === 1 ? "1 ejercicio" : r.length + " ejercicios";
    resultados.replaceChildren(...r.map((e) => el("li", null,
      el("button", { type: "button", class: "fila", "data-id": e.id, onclick: () => abrirFicha(e.id) },
        el("span", { class: "fila-tx" },
          el("span", { class: "fila-nom", text: e.nombre }),
          el("span", { class: "fila-meta", text: metaDe(e) })),
        e.propio ? insigniaPropio() : null,
        el("span", { class: "fila-chev", html: ICONO.flecha })))));
    resultados.hidden = !r.length;
    sinResultados.hidden = !!r.length;
  }
  pintarLista();

  function refrescar() { ctx.actualizarIndice(); controles.pintarEquipo(); pintarLista(); }

  /* --- ficha de un ejercicio --- */
  function hoja(titulo, enfocar) {
    if (hojaAbierta && hojaAbierta.abierta) return hojaAbierta;
    hojaAbierta = abrirHoja({ titulo, dentro: contenedor, enfocar, alCerrar: () => { hojaAbierta = null; } });
    return hojaAbierta;
  }

  function abrirFicha(id) {
    const e = ctx.indice.get(id);
    if (!e) return;
    const h = hoja(e.nombre);
    const m = e.musculos || {};
    const sec = (m.secundarios || []).map((x) => tx(MUSCULO_TX, x));
    const eq = Array.isArray(e.equipo) && e.equipo.length ? mayuscula(e.equipo.join(", ")) : "Sin equipo";
    const otro = e.lugar === "casa" ? "gimnasio" : e.lugar === "gimnasio" ? "casa" : null;
    const equivalentes = (e.equivalentes || []).map((q) => ctx.indice.get(q)).filter(Boolean);
    const dato = (k, v) => [el("dt", { text: k }), el("dd", { text: v })];
    const arte = typeof e.arte === "string" && Object.hasOwn(ART, e.arte) ? ART[e.arte] : null;
    const cuerpo = [
      el("div", { class: "ficha-cab" },
        arte ? el("span", { class: "ficha-arte", html: arte }) : null,
        el("div", { class: "ficha-cab-tx" },
          el("p", { class: "ficha-lugar" }, LUGAR_TX[e.lugar] || e.lugar, e.propio ? insigniaPropio() : null),
          el("p", { class: "ficha-dosis" }, el("span", { class: "solo-lector", text: "Dosis sugerida: " }), e.dosis || ""))),
      textoLleno(e.instrucciones) ? el("p", { class: "ficha-instr", text: e.instrucciones }) : null,
      el("dl", { class: "datos" },
        dato("Músculo principal", tx(MUSCULO_TX, m.principal)),
        sec.length ? dato("Secundarios", sec.join(", ")) : null,
        dato("Equipo", eq),
        dato("Tipo", tx(TIPO_TX, e.tipo)),
        dato("Movimiento", tx(PATRON_TX, e.patron)),
        dato("Se mide por", tx(MEDIDA_TX, e.medida))),
      otro ? el("section", { class: "bloque", "aria-label": "Equivalentes en " + otro },
        el("h3", { text: "Equivalente en " + otro }),
        equivalentes.length
          ? el("ul", { class: "filas" }, equivalentes.map((q) => el("li", null,
            el("button", { type: "button", class: "fila", onclick: () => abrirFicha(q.id) },
              el("span", { class: "fila-tx" }, el("span", { class: "fila-nom", text: q.nombre }), el("span", { class: "fila-meta", text: metaDe(q) })),
              q.propio ? insigniaPropio() : null,
              el("span", { class: "fila-chev", html: ICONO.flecha })))))
          : el("p", { class: "hint", text: "Sin equivalente: al cambiar de lugar, este ejercicio se conserva." })) : null,
      bloqueProgresion(e)
    ];
    const acciones = [el("button", { type: "button", class: "cta", text: "Agregar a una lista", onclick: () => elegirLista(e.id) })];
    if (e.propio) {
      acciones.push(el("div", { class: "fila-btns" },
        el("button", { type: "button", class: "ghost", text: "Editar", onclick: () => abrirFormulario(e) }),
        el("button", { type: "button", class: "ghost peligro", text: "Borrar", onclick: () => borrar(e) })));
    } else {
      acciones.push(el("button", { type: "button", class: "ghost", text: "Duplicar como propio", onclick: () => abrirFormulario(e, true) }));
    }
    h.poner(e.nombre, cuerpo, acciones);
    h.enfocarTitulo();
  }

  /* la familia del ejercicio, de principiante a experto */
  function bloqueProgresion(e) {
    const ms = progresionDe(todos(), e);
    if (ms.length < 2) return null;
    return el("section", { class: "bloque", "aria-label": "Progresión por nivel" },
      el("h3", { text: "Progresión por nivel" }),
      el("p", { class: "hint", text: "En tus listas, Hoy usa el de tu nivel, salvo que fijes el ejercicio." }),
      el("ul", { class: "filas" }, ms.map((q) => {
        const este = q.id === e.id;
        return el("li", null, el(este ? "div" : "button", {
          type: este ? null : "button", class: "fila", "aria-current": este ? "true" : null, onclick: este ? null : () => abrirFicha(q.id)
        },
        el("span", { class: "fila-tx" },
          el("span", { class: "fila-nom", text: q.nombre }),
          el("span", { class: "fila-meta", text: [NIVEL_TX[q.nivel], q.dosis].filter(Boolean).join(" · ") })),
        q.propio ? insigniaPropio() : null,
        este ? el("span", { class: "insignia tenue", text: "Este" }) : el("span", { class: "fila-chev", html: ICONO.flecha })));
      })));
  }

  /* --- agregar a una lista --- */
  function elegirLista(id) {
    const e = ctx.indice.get(id);
    if (!e) return;
    const h = hoja("Agregar a una lista");
    const listas = estado.listas || [];
    const volver = el("button", { type: "button", class: "ghost con-ico", onclick: () => abrirFicha(id) },
      el("span", { class: "ico", html: ICONO.atras }), "Volver a la ficha");
    if (!listas.length) {
      h.poner("Agregar a una lista", [
        el("div", { class: "vacio compacto" },
          el("p", { class: "vacio-tit", text: "Todavía no tienes listas" }),
          el("p", { class: "vacio-tx", text: "Crea una lista en la sección Listas y vuelve aquí para agregar «" + e.nombre + "»." }))
      ], [el("button", { type: "button", class: "cta", text: "Ir a Listas", onclick: () => { h.cerrar(); ctx.ir("listas"); } }), volver]);
      h.enfocarTitulo();
      return;
    }
    const filaDe = (l) => {
      const ya = Array.isArray(l.ejercicios) && l.ejercicios.includes(id);
      const n = Array.isArray(l.ejercicios) ? l.ejercicios.length : 0;
      return el("li", null, el("button", {
        type: "button", class: "fila", disabled: ya, "aria-disabled": ya ? "true" : null,
        onclick: () => agregar(l, e)
      },
      el("span", { class: "fila-tx" },
        el("span", { class: "fila-nom", text: textoLleno(l.nombre) ? l.nombre : "Lista sin nombre" }),
        el("span", { class: "fila-meta", text: [esPlan(l) ? null : textoLleno(l.categoria) ? l.categoria : null, LUGAR_TX[l.lugar], n === 1 ? "1 ejercicio" : n + " ejercicios"].filter(Boolean).join(" · ") })),
      ya ? el("span", { class: "insignia tenue", text: "Ya está" }) : el("span", { class: "fila-chev", html: ICONO.mas })));
    };
    const delPlan = LISTAS_PLAN.map((p) => listas.find((l) => l.id === p.id)).filter(Boolean);
    const mias = listas.filter((l) => !esPlan(l));
    const grupo = (titulo, ls) => ls.length ? el("section", { class: "bloque", "aria-label": titulo },
      el("h3", { text: titulo }), el("ul", { class: "filas" }, ls.map(filaDe))) : null;
    h.poner("Agregar a una lista", [
      el("p", { class: "hint" }, "Elige dónde agregar «", e.nombre, "»."),
      grupo("Plan semanal", delPlan),
      grupo("Mis listas", mias)
    ], [volver]);
    h.enfocarTitulo();
  }
  function agregar(lista, e) {
    if (!Array.isArray(lista.ejercicios)) lista.ejercicios = [];
    if (!lista.ejercicios.includes(e.id)) lista.ejercicios.push(e.id);
    const nombre = textoLleno(lista.nombre) ? lista.nombre : "la lista";
    guardarOAvisar(almacen, "Agregado a «" + nombre + "»");
    abrirFicha(e.id);
  }

  /* --- borrar un propio --- */
  async function borrar(e) {
    const n = enCuantasListas(estado, e.id);
    const textos = [n ? "Está en " + nListas(n) + ". Se quitará de " + (n === 1 ? "ella." : "ellas.") : "No está en ninguna lista."];
    if (estaEnSesion(estado, e.id)) textos.push("También se quitará de la sesión en curso.");
    textos.push("Esto no se puede deshacer.");
    const ok = await confirmar({ titulo: "¿Borrar «" + e.nombre + "»?", texto: textos, si: "Borrar ejercicio", peligro: true, dentro: contenedor });
    if (!ok || !contenedor.isConnected) return;
    quitarEjercicio(estado, e.id);
    guardarOAvisar(almacen, "Ejercicio borrado");
    if (hojaAbierta) hojaAbierta.cerrar();
    refrescar();
    enfocarTitulo();
  }

  /* --- formulario de propio (crear, editar, duplicar) --- */
  function abrirFormulario(base, duplicar) {
    const editando = base && base.propio && !duplicar ? base : null;
    const titulo = editando ? "Editar ejercicio" : duplicar ? "Duplicar como propio" : "Nuevo ejercicio";
    const v = base ? {
      nombre: base.nombre || "", lugar: base.lugar, principal: base.musculos && base.musculos.principal,
      secundarios: (base.musculos && base.musculos.secundarios) || [], tipo: base.tipo, patron: base.patron, medida: base.medida,
      dosis: base.dosis || "", equipo: Array.isArray(base.equipo) ? base.equipo.slice() : [], equivalentes: Array.isArray(base.equivalentes) ? base.equivalentes.slice() : [],
      instrucciones: base.instrucciones || "",
      familia: textoLleno(base.familia) ? base.familia : "", nivel: esNivel(base.nivel) ? base.nivel : null
    } : { nombre: "", lugar: filtro.lugar || (estado.ajustes && estado.ajustes.lugar) || "casa", principal: "", secundarios: [], tipo: "compuesto", patron: "", medida: "reps", dosis: "", equipo: [], equivalentes: [], instrucciones: "", familia: "", nivel: null };

    const id = idUnico("pf");
    const errores = {};
    let nivelCampo;
    function campo(clave, control, ayuda) {
      const err = el("p", { class: "error-campo", id: id + "-err-" + clave, hidden: true });
      errores[clave] = err;
      const ay = ayuda ? el("p", { class: "hint", id: id + "-ay-" + clave, text: ayuda }) : null;
      return el("div", { class: "campo", "data-campo": clave }, control, ay, err);
    }
    const nombre = el("input", { type: "text", id: id + "-nombre", value: v.nombre, maxlength: "80", autocomplete: "off", required: true });
    const lugar = grupoOpciones({ leyenda: "Dónde se hace", nombre: id + "-lugar", clase: "segmento", opciones: LUGARES.map((x) => ({ valor: x, texto: x === "ambos" ? "Los dos" : LUGAR_TX[x] })), marcados: [v.lugar], alCambiar: () => { pintarEquivalentes(); pintarFamilias(); } });
    const principal = selector({ etiqueta: "Músculo principal", id: id + "-principal", valor: v.principal || "",
      opciones: [{ valor: "", texto: "Elige un músculo" }, ...MUSCULOS.map((x) => ({ valor: x, texto: MUSCULO_TX[x] }))], alCambiar: () => { marcarPrincipal(); pintarFamilias(); } });
    const secundarios = grupoOpciones({ leyenda: "Músculos secundarios", nombre: id + "-sec", tipo: "checkbox", opciones: MUSCULOS.map((x) => ({ valor: x, texto: MUSCULO_TX[x] })), marcados: v.secundarios });
    const tipo = selector({ etiqueta: "Tipo", id: id + "-tipo", valor: v.tipo || "", opciones: [{ valor: "", texto: "Elige un tipo" }, ...TIPOS.map((x) => ({ valor: x, texto: TIPO_TX[x] }))] });
    const patron = selector({ etiqueta: "Patrón de movimiento", id: id + "-patron", valor: v.patron || "",
      opciones: [{ valor: "", texto: "Elige un patrón" }, ...PATRONES.map((x) => ({ valor: x, texto: PATRON_TX[x] }))], alCambiar: () => { pintarEquivalentes(); pintarFamilias(); } });
    const medida = grupoOpciones({ leyenda: "Se mide por", nombre: id + "-medida", clase: "segmento", opciones: MEDIDAS.map((x) => ({ valor: x, texto: MEDIDA_TX[x] })), marcados: [v.medida], alCambiar: ayudaDosis });
    const dosis = el("input", { type: "text", id: id + "-dosis", value: v.dosis, maxlength: "40", autocomplete: "off" });
    const ayDosis = el("p", { class: "hint", id: id + "-ay-dosis" });
    const conocidos = unicos([...equipos(), ...v.equipo]).sort((a, b) => a.localeCompare(b, "es"));
    let equipo = grupoOpciones({ leyenda: "Equipo", nombre: id + "-eq", tipo: "checkbox", opciones: conocidos.map((q) => ({ valor: q, texto: mayuscula(q) })), marcados: v.equipo });
    const otroEq = el("input", { type: "text", id: id + "-otro", maxlength: "40", autocomplete: "off", placeholder: "Otro equipo" });
    otroEq.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); agregarEquipo(); } });
    const equivalentes = el("div", { class: "campo" });
    /* familia de progresión: solo las que coinciden en músculo principal, patrón y lugar */
    const familiaCont = el("div", { class: "pila" });
    const nivelGrupo = grupoOpciones({ leyenda: "Nivel dentro de la familia", nombre: id + "-nivel", clase: "segmento",
      opciones: [1, 2, 3].map((n) => ({ valor: String(n), texto: NIVEL_TX[n] })), marcados: v.nivel ? [String(v.nivel)] : [] });
    let familiaElegida = v.familia;
    let familiaSel = null;
    function compatibles() {
      return familiasCompatibles(todos(), { principal: principal.querySelector("select").value, patron: patron.querySelector("select").value, lugar: marcados(lugar)[0] }, editando ? editando.id : null);
    }
    function pintarFamilias() {
      if (familiaSel) familiaElegida = familiaSel.value;
      const fs = compatibles();
      const quitada = familiaElegida && !fs.some((f) => f.familia === familiaElegida);
      if (quitada) familiaElegida = "";
      const caja = selector({
        etiqueta: "Familia de progresión (opcional)", id: id + "-familia", valor: familiaElegida,
        opciones: [{ valor: "", texto: "Ninguna" }, ...fs.map((f) => ({ valor: f.familia, texto: f.miembros.map((q) => q.nombre).join(" → ") || f.familia }))],
        alCambiar: () => { familiaElegida = familiaSel.value; nivelCampo.hidden = !familiaElegida; }
      });
      familiaSel = caja.querySelector("select");
      familiaSel.setAttribute("aria-describedby", id + "-ay-fam");
      const ayuda = quitada ? "La familia elegida ya no coincide con el músculo, el patrón o el lugar, así que se quitó."
        : fs.length ? "Con una familia, Hoy cambia este ejercicio por el de tu nivel. Solo aparecen las que coinciden en músculo principal, patrón y lugar."
          : "No hay familias con este músculo principal, patrón y lugar.";
      familiaCont.replaceChildren(caja, el("p", { class: "hint", id: id + "-ay-fam", text: ayuda }));
      familiaSel.disabled = !fs.length;
      nivelCampo.hidden = !familiaElegida;
    }
    const instrucciones = el("textarea", { id: id + "-instr", maxlength: "600", rows: "4" });
    instrucciones.value = v.instrucciones;

    function marcados(grupo) { return valoresDe(grupo); }
    function marcarPrincipal() {
      const p = principal.querySelector("select").value;
      secundarios.querySelectorAll("input").forEach((i) => {
        const es = i.value === p;
        if (es) i.checked = false;
        i.disabled = es;
        i.closest(".chip").classList.toggle("apagado", es);
      });
    }
    function ayudaDosis() {
      const t = marcados(medida)[0] === "tiempo";
      ayDosis.textContent = t ? "Con «s» o «min» para poder usar el cronómetro, por ejemplo 3×30 s o 10 min." : "Series y repeticiones, por ejemplo 3×10 o 3×8 por lado.";
    }
    function agregarEquipo() {
      const q = otroEq.value.trim();
      if (!q) return;
      const ya = [...equipo.querySelectorAll("input")].find((i) => plano(i.value) === plano(q));
      if (ya) ya.checked = true;
      else equipo.querySelector(".grupo-op-in").append(el("label", { class: "chip" },
        el("input", { type: "checkbox", name: id + "-eq", value: q, checked: true }), el("span", { text: q })));
      otroEq.value = "";
      otroEq.focus();
    }
    let elegidosEq = new Set(v.equivalentes);
    function pintarEquivalentes() {
      equivalentes.querySelectorAll("input:checked").forEach((i) => elegidosEq.add(i.value));
      equivalentes.querySelectorAll("input:not(:checked)").forEach((i) => elegidosEq.delete(i.value));
      const lu = marcados(lugar)[0];
      const pa = patron.querySelector("select").value;
      if (lu !== "casa" && lu !== "gimnasio") {
        equivalentes.replaceChildren(el("p", { class: "hint", text: "Un ejercicio de casa y gimnasio no necesita equivalentes." }));
        return;
      }
      const otro = lu === "casa" ? "gimnasio" : "casa";
      const leyenda = "Equivalentes en " + otro + " (opcional)";
      if (!pa) {
        equivalentes.replaceChildren(el("p", { class: "leyenda", text: leyenda }), el("p", { class: "hint", text: "Elige el patrón de movimiento para ver ejercicios equivalentes." }));
        return;
      }
      const cands = ordenar(todos().filter((q) => q.patron === pa && (q.lugar === otro || q.lugar === "ambos") && (!editando || q.id !== editando.id)));
      if (!cands.length) {
        equivalentes.replaceChildren(el("p", { class: "leyenda", text: leyenda }), el("p", { class: "hint", text: "No hay ejercicios de " + otro + " con este patrón." }));
        return;
      }
      const fs = el("fieldset", { class: "grupo-op" }, el("legend", { class: "leyenda", text: leyenda }),
        el("p", { class: "hint", text: "Se usan cuando haces una lista en " + otro + "." }),
        el("div", { class: "opciones" }, cands.map((q) => el("label", { class: "opcion" },
          el("input", { type: "checkbox", value: q.id, checked: elegidosEq.has(q.id) }),
          el("span", { class: "fila-tx" }, el("span", { class: "fila-nom", text: q.nombre }), el("span", { class: "fila-meta", text: metaDe(q) }))))));
      equivalentes.replaceChildren(fs);
    }

    const form = el("form", { class: "formulario", novalidate: true, id: id + "-form" },
      campo("nombre", el("div", { class: "field" }, el("label", { for: nombre.id, text: "Nombre" }), nombre)),
      campo("lugar", lugar),
      campo("principal", principal),
      campo("secundarios", secundarios, "Opcional."),
      el("div", { class: "dos-col" }, campo("tipo", tipo), campo("patron", patron)),
      campo("familia", familiaCont),
      (nivelCampo = campo("nivel", nivelGrupo)),
      campo("medida", medida),
      el("div", { class: "campo", "data-campo": "dosis" },
        el("div", { class: "field" }, el("label", { for: dosis.id, text: "Dosis sugerida" }), dosis), ayDosis,
        (errores.dosis = el("p", { class: "error-campo", id: id + "-err-dosis", hidden: true }))),
      campo("equipo", el("div", { class: "pila" }, equipo,
        el("div", { class: "agregar-otro" },
          el("label", { for: otroEq.id, class: "solo-lector", text: "Otro equipo" }), otroEq,
          el("button", { type: "button", class: "ghost", text: "Agregar", onclick: agregarEquipo }))),
      "Sin marcar, el ejercicio no necesita equipo."),
      equivalentes,
      campo("instrucciones", el("div", { class: "field" }, el("label", { for: instrucciones.id, text: "Instrucciones (opcional)" }), instrucciones)),
      editando ? el("button", { type: "button", class: "ghost peligro", text: "Borrar ejercicio", onclick: () => borrar(editando) }) : null);
    form.addEventListener("submit", (e) => { e.preventDefault(); guardar(); });
    dosis.setAttribute("aria-describedby", ayDosis.id + " " + errores.dosis.id);

    marcarPrincipal(); ayudaDosis(); pintarEquivalentes(); pintarFamilias();

    function leer() {
      equivalentes.querySelectorAll("input").forEach((i) => { if (i.checked) elegidosEq.add(i.value); else elegidosEq.delete(i.value); });
      const lu = marcados(lugar)[0];
      const pa = patron.querySelector("select").value;
      const otro = lu === "casa" ? "gimnasio" : "casa";
      /* solo equivalentes que siguen siendo válidos para el lugar y patrón elegidos */
      const eqs = [...elegidosEq].filter((q) => { const o = ctx.indice.get(q); return o && o.patron === pa && (o.lugar === otro || o.lugar === "ambos") && (!editando || q !== editando.id); });
      return {
        nombre: nombre.value, lugar: lu, principal: principal.querySelector("select").value,
        secundarios: marcados(secundarios), tipo: tipo.querySelector("select").value, patron: pa,
        medida: marcados(medida)[0], dosis: dosis.value, equipo: marcados(equipo), equivalentes: eqs, instrucciones: instrucciones.value,
        familia: familiaSel ? familiaSel.value : "", nivel: Number(marcados(nivelGrupo)[0]) || null
      };
    }
    function mostrarErrores(err) {
      let primero = null;
      for (const k in errores) {
        const msg = err[k];
        errores[k].hidden = !msg;
        errores[k].textContent = msg || "";
        const caja = form.querySelector('[data-campo="' + k + '"]');
        const control = caja && caja.querySelector("input:not([type=checkbox]):not([type=radio]), select, textarea") || caja && caja.querySelector("input");
        if (caja) caja.classList.toggle("invalido", !!msg);
        if (control) {
          if (msg) control.setAttribute("aria-invalid", "true"); else control.removeAttribute("aria-invalid");
          if (k !== "dosis") { if (msg) control.setAttribute("aria-describedby", errores[k].id); else control.removeAttribute("aria-describedby"); }
        }
        if (msg && !primero) primero = control;
      }
      if (primero) primero.focus();
    }
    function guardar() {
      const d = leer();
      const err = revisarPropio(d, compatibles().map((f) => f.familia));
      if (Object.keys(err).length) { mostrarErrores(err); return; }
      mostrarErrores({});
      const usados = new Set([...ctx.indice.keys(), ...ctx.catalogo.map((x) => x.id), ...estado.propios.map((x) => x.id)]);
      const previo = editando ? editando : duplicar && base ? { arte: base.arte } : null;
      const p = armarPropio(d, usados, previo);
      const i = estado.propios.findIndex((x) => x.id === p.id);
      if (i >= 0) estado.propios.splice(i, 1, p); else estado.propios.push(p);
      guardarOAvisar(almacen, editando ? "Cambios guardados" : "Ejercicio creado");
      refrescar();
      abrirFicha(p.id);
    }

    const h = hoja(titulo);
    h.poner(titulo, [form], [
      el("button", { type: "submit", class: "cta", form: form.id, text: editando ? "Guardar cambios" : "Guardar ejercicio" }),
      el("button", { type: "button", class: "ghost", text: "Cancelar", onclick: () => (editando || duplicar) ? abrirFicha(base.id) : h.cerrar() })
    ]);
    nombre.focus({ preventScroll: true });
  }

  return function limpiar() {
    if (hojaAbierta) hojaAbierta.cerrar();
  };
}
