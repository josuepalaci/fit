/* Hoy: qué lista toca (y por qué), dónde estás, y la sesión guiada de la lista elegida.
   Las funciones puras de arriba se prueban en Node; la vista empieza en montar(). */
import { ART, svg } from "../arte.js";
import { recomendar, historialConPlan } from "../recomendar.js";
import { adaptarALugar, alternativas } from "../adaptar.js";
import { segundosDe } from "../temporizador.js";
import { tipoDePlan } from "../plan.js";
import { parseIso } from "../fechas.js";
import { el, ICONO, abrirHoja, confirmar, avisar, guardarOAvisar, grupoOpciones, idUnico } from "./ui.js";
import { ejerciciosVisibles, nEjercicios, nombreDe } from "./listas.js";
import { metaDe, LUGAR_TX } from "./biblioteca.js";

/* ---------- funciones puras ----------
   SesionActiva: { listaId, lugar, orden: [ids originales], sustituciones: {original: elegido}, hechos: {original: 1}, inicio } */
const LUGARES_HOY = ["casa", "gimnasio"];
const esObjeto = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const sirve = (e, lugar) => e.lugar === lugar || e.lugar === "ambos";
const principal = (e) => e && e.musculos ? e.musculos.principal : undefined;

export function iniciarSesion(lista, lugar, indice, hoy) {
  return { listaId: lista.id, lugar, orden: ejerciciosVisibles(lista, indice), sustituciones: {}, hechos: {}, inicio: hoy };
}

/* La sesión guardada si se puede seguir; si está mal formada o su lista ya no existe, la descarta (estado.sesionActiva = null).
   Repara en el sitio los campos secundarios dañados sin perder el avance. */
export function sesionVigente(estado) {
  const s = estado.sesionActiva;
  const ok = esObjeto(s) && typeof s.listaId === "string" && LUGARES_HOY.includes(s.lugar) &&
    Array.isArray(s.orden) && s.orden.every((x) => typeof x === "string") &&
    (estado.listas || []).some((l) => l && l.id === s.listaId);
  if (!ok) { estado.sesionActiva = null; return null; }
  const sus = {};
  if (esObjeto(s.sustituciones)) for (const k in s.sustituciones) if (typeof s.sustituciones[k] === "string") sus[k] = s.sustituciones[k];
  s.sustituciones = sus;
  const hechos = {};
  if (esObjeto(s.hechos)) for (const k in s.hechos) if (s.hechos[k] === 1 && s.orden.includes(k)) hechos[k] = 1;
  s.hechos = hechos;
  return s;
}

/* Ejercicios de la sesión tal como se hacen hoy: [{id (original), usar, cambiado, sinEquivalente}] */
export function filasDeSesion(sesion, indice) {
  return adaptarALugar(sesion.orden, sesion.lugar, indice, sesion.sustituciones);
}

/* Ids realmente hechos (tras la sustitución), sin repetir y en el orden de la sesión. */
export function idsUsados(sesion, indice) {
  const usados = indice
    ? filasDeSesion(sesion, indice).filter((f) => sesion.hechos[f.id]).map((f) => f.usar)
    : sesion.orden.filter((id) => sesion.hechos[id]).map((id) => sesion.sustituciones[id] || id);
  return [...new Set(usados)];
}

/* La entrada para el historial, o null si no se marcó ningún ejercicio. */
export function terminarSesion(sesion, lista, hoy, indice) {
  const hechos = idsUsados(sesion, indice);
  if (!hechos.length) return null;
  return { fecha: hoy, listaId: lista.id, categoria: typeof lista.categoria === "string" ? lista.categoria : "", lugar: sesion.lugar, hechos, origen: "lista" };
}

/* Opciones de "Cambiar" para un ejercicio adaptado: el sustituto por defecto primero (la vuelta atrás)
   y luego las alternativas del mismo patrón y el mismo músculo principal. ids vacío = no hay a qué cambiar. */
export function opcionesCambio(id, lugar, indice) {
  const e = indice.get(id);
  if (!e || sirve(e, lugar)) return { defecto: id, ids: [] };
  const defecto = adaptarALugar([id], lugar, indice)[0].usar;
  const otros = alternativas(id, lugar, indice).filter((q) => q !== defecto && principal(indice.get(q)) === principal(e));
  return { defecto, ids: otros.length ? [defecto, ...otros] : [] };
}

/* Cambia el ejercicio que sustituye a `id`. Volver al de por defecto quita la sustitución.
   Si de verdad cambia, la marca de hecho de ese ejercicio se borra. Devuelve si cambió. */
export function cambiarSustitucion(sesion, id, nuevo, indice) {
  const actual = filasDeSesion({ ...sesion, orden: [id] }, indice)[0];
  if (!actual || actual.usar === nuevo) return false;
  const { defecto } = opcionesCambio(id, sesion.lugar, indice);
  if (nuevo === defecto) delete sesion.sustituciones[id];
  else sesion.sustituciones[id] = nuevo;
  delete sesion.hechos[id];
  return true;
}

/* Marca o desmarca (por id original). Devuelve si queda hecho. */
export function alternarHecho(sesion, id) {
  if (!sesion.orden.includes(id)) return false;
  if (sesion.hechos[id]) { delete sesion.hechos[id]; return false; }
  sesion.hechos[id] = 1;
  return true;
}

/* Solo las listas con algún ejercicio visible se pueden recomendar y empezar. */
export function listasEmpezables(listas, indice) {
  return (listas || []).filter((l) => ejerciciosVisibles(l, indice).length > 0);
}

/* recomendar() sobre el historial; con "Plan y listas: juntos" también cuentan los días hechos del plan. */
export function recomendacionDeHoy(estado, indice, hoy) {
  let hist = estado.historial || [];
  if (estado.ajustes && estado.ajustes.planYListas === "juntos") {
    try { hist = historialConPlan(hist, estado.days, estado.start, tipoDePlan); } catch (e) { /* inicio dañado: solo el historial */ }
  }
  return recomendar(listasEmpezables(estado.listas, indice), hist, hoy);
}

export function ultimaVez(listaId, historial) {
  let u = null;
  for (const s of historial || []) if (s && s.listaId === listaId && (u === null || s.fecha > u)) u = s.fecha;
  return u;
}

/* ---------- textos ---------- */
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function fechaCorta(f) { const d = parseIso(f); return d ? d.getDate() + " " + MES[d.getMonth()] : ""; }
function haceTx(fecha, hoy) {
  if (!fecha) return "Todavía no la has hecho";
  const d = Math.max(0, Math.round((parseIso(hoy) - parseIso(fecha)) / 864e5));
  return d === 0 ? "La hiciste hoy" : d === 1 ? "La hiciste ayer" : "La hiciste hace " + d + " días";
}
const EN_LUGAR = { casa: "En casa", gimnasio: "En el gimnasio" };
const nHechos = (h, t) => h + " de " + t + (t === 1 ? " hecho" : " hechos");
const categoriaDe = (l) => (typeof l.categoria === "string" && l.categoria.trim()) || "Sin categoría";
/* ícono genérico para ejercicios sin ilustración propia: una mancuerna */
const GENERICO = svg('<path d="M14 24v16M50 24v16M8 28v8M56 28v8M14 32h36"/><path d="M20 20v24M44 20v24"/>');
const arteDe = (e) => (e && typeof e.arte === "string" && Object.hasOwn(ART, e.arte) ? ART[e.arte] : GENERICO);

/* ---------- vista ---------- */
export function montar(contenedor, ctx) {
  const { almacen, indice } = ctx;
  const estado = almacen.estado;
  const hojas = [];
  let elegidaId = null; // lista elegida a mano (si no, se muestra la recomendada)
  let modo = "inicio";

  const raiz = el("div", { class: "hoy" });
  contenedor.append(raiz);

  function hoja(opciones) {
    const h = abrirHoja({
      ...opciones, dentro: contenedor,
      alCerrar: () => { const i = hojas.indexOf(h); if (i >= 0) hojas.splice(i, 1); if (opciones.alCerrar) opciones.alCerrar(); }
    });
    hojas.push(h);
    return h;
  }
  function arriba(nodo) {
    window.scrollTo(0, 0);
    if (nodo) nodo.focus({ preventScroll: true });
  }
  const listaDe = (id) => estado.listas.find((l) => l.id === id) || null;
  /* sesionVigente, guardando si hubo que descartar una sesión dañada o de una lista borrada */
  function vigente() {
    const habia = estado.sesionActiva != null;
    const s = sesionVigente(estado);
    if (habia && !s) almacen.guardar();
    return s;
  }

  /* ===== inicio ===== */
  function pintarInicio(foco) {
    modo = "inicio";
    const sesion = vigente();
    if (!estado.listas.length) {
      raiz.replaceChildren(el("div", { class: "vacio" },
        el("span", { class: "vacio-ico", html: GENERICO }),
        el("p", { class: "vacio-tit", text: "Todavía no tienes listas" }),
        el("p", { class: "vacio-tx", text: "Arma una lista con los ejercicios que quieras hacer. Aquí verás cada día cuál te toca y podrás empezarla." }),
        el("button", { type: "button", class: "cta vacio-cta", text: "Crear una lista", onclick: () => ctx.ir("listas") }),
        el("a", { class: "ghost enlace", href: "#/plan", text: "Ir al plan de 4 semanas" })));
      return;
    }
    const zona = el("div", { class: "hoy-zona" });
    const lugar = grupoOpciones({
      leyenda: "Estoy en", nombre: idUnico("hoy-lugar"), tipo: "radio", clase: "segmento hoy-lugar",
      opciones: LUGARES_HOY.map((v) => ({ valor: v, texto: LUGAR_TX[v] })), marcados: [estado.ajustes.lugar],
      alCambiar: (e) => { estado.ajustes.lugar = e.target.value; guardarOAvisar(almacen); pintarZona(zona); }
    });
    raiz.replaceChildren(lugar, zona);
    const enfocar = pintarZona(zona, sesion);
    if (foco === "tarjeta" && enfocar) enfocar.focus({ preventScroll: true });
  }

  /* tarjeta principal y otras listas. Devuelve el título de la tarjeta (para el foco). */
  function pintarZona(zona, sesionDada) {
    const sesion = sesionDada === undefined ? vigente() : sesionDada;
    const hoy = ctx.hoy();
    const rec = recomendacionDeHoy(estado, indice, hoy);
    const empezables = listasEmpezables(estado.listas, indice);
    let mostrada = null;
    if (!sesion) {
      const elegida = elegidaId ? empezables.find((l) => l.id === elegidaId) : null;
      if (!elegida) elegidaId = null;
      mostrada = elegida || (rec && rec.lista) || null;
    }
    let tarjeta, titulo = null;
    if (sesion) [tarjeta, titulo] = tarjetaSesion(sesion);
    else if (mostrada) [tarjeta, titulo] = tarjetaLista(mostrada, rec, hoy);
    else tarjeta = el("div", { class: "vacio compacto" },
      el("p", { class: "vacio-tit", text: "Tus listas no tienen ejercicios" }),
      el("p", { class: "vacio-tx", text: "Agrega ejercicios a una lista para poder empezarla." }),
      el("button", { type: "button", class: "ghost", text: "Ir a Listas", onclick: () => ctx.ir("listas") }));

    const otras = estado.listas.filter((l) => !mostrada || l.id !== mostrada.id);
    const bloque = otras.length ? el("section", { class: "bloque", "aria-labelledby": "hoy-otras" },
      el("h3", { id: "hoy-otras", text: sesion || !mostrada ? "Tus listas" : "Otras listas" }),
      el("ul", { class: "filas" }, otras.map((l) => el("li", null, filaLista(l, sesion, empezables.includes(l)))))) : null;
    zona.replaceChildren(tarjeta, bloque);
    return titulo;
  }

  function tarjetaLista(lista, rec, hoy) {
    const lugar = estado.ajustes.lugar;
    const ids = ejerciciosVisibles(lista, indice);
    const filas = adaptarALugar(ids, lugar, indice);
    const cambios = filas.filter((f) => f.cambiado).length;
    const sinEq = filas.filter((f) => f.sinEquivalente).length;
    const esRec = rec && rec.lista.id === lista.id;
    const idTit = idUnico("hoy-tit");
    const h2 = el("h2", { id: idTit, tabindex: "-1", text: nombreDe(lista) });
    const MAX = 5;
    const previa = el("ol", { class: "hoy-previa" }, filas.slice(0, MAX).map((f) => {
      const e = indice.get(f.usar);
      return el("li", null, el("span", { class: "hoy-previa-nom", text: e.nombre }), el("span", { class: "hoy-previa-dosis", text: e.dosis || "" }));
    }));
    if (filas.length > MAX) previa.append(el("li", { class: "hoy-previa-mas", text: "y " + (filas.length - MAX) + " más" }));
    const adapta = [];
    if (cambios) adapta.push(EN_LUGAR[lugar] + (cambios === 1 ? " se cambia 1 ejercicio" : " se cambian " + cambios + " ejercicios") + " por su equivalente.");
    if (sinEq) adapta.push(sinEq === 1 ? "1 ejercicio no tiene equivalente y se mantiene." : sinEq + " ejercicios no tienen equivalente y se mantienen.");
    const tarjeta = el("section", { class: "hoy-tarjeta t-lista", "aria-labelledby": idTit },
      el("div", { class: "hoy-cab" },
        el("span", { class: "hero", html: arteDe(indice.get(filas[0].usar)) }),
        el("div", { class: "hoy-cab-tx" },
          h2,
          el("p", { class: "hoy-motivo", text: esRec ? rec.motivo : haceTx(ultimaVez(lista.id, estado.historial), hoy) }),
          el("p", { class: "hoy-meta", text: [categoriaDe(lista), nEjercicios(filas.length)].join(" · ") }))),
      previa,
      adapta.length ? el("p", { class: "note hoy-adapta", text: adapta.join(" ") }) : null,
      el("button", { type: "button", class: "cta hoy-empezar", text: "Empezar", onclick: () => empezar(lista) }),
      esRec ? null : el("button", {
        type: "button", class: "ghost", text: rec ? "Volver a la recomendada" : "Volver",
        onclick: () => { elegidaId = null; pintarInicio("tarjeta"); }
      }));
    return [tarjeta, h2];
  }

  function tarjetaSesion(sesion) {
    const lista = listaDe(sesion.listaId);
    const filas = filasDeSesion(sesion, indice);
    const hechos = filas.filter((f) => sesion.hechos[f.id]).length;
    const idTit = idUnico("hoy-tit");
    const h2 = el("h2", { id: idTit, tabindex: "-1", text: nombreDe(lista) });
    const pct = filas.length ? Math.round(hechos / filas.length * 100) : 0;
    const tarjeta = el("section", { class: "hoy-tarjeta t-lista", "aria-labelledby": idTit },
      el("div", { class: "hoy-cab-tx" },
        h2,
        el("p", { class: "hoy-motivo", text: "Sesión a medias" }),
        el("p", { class: "hoy-meta", text: [LUGAR_TX[sesion.lugar], fechaCorta(sesion.inicio) ? "empezada el " + fechaCorta(sesion.inicio) : null].filter(Boolean).join(" · ") })),
      el("div", { class: "avance" },
        el("div", { class: "bar", role: "progressbar", "aria-label": "Avance de la sesión", "aria-valuemin": "0", "aria-valuemax": String(filas.length), "aria-valuenow": String(hechos) },
          el("i", { style: "width:" + pct + "%" })),
        el("span", { class: "count" }, el("b", { text: String(hechos) }), " de " + filas.length)),
      el("button", { type: "button", class: "cta", text: "Continuar sesión", onclick: () => pintarSesion() }),
      el("button", { type: "button", class: "ghost peligro", text: "Descartar sesión", onclick: (e) => descartar(e.currentTarget) }));
    return [tarjeta, h2];
  }

  function filaLista(lista, sesion, empezable) {
    const n = ejerciciosVisibles(lista, indice).length;
    const meta = empezable
      ? [categoriaDe(lista), nEjercicios(n), haceTx(ultimaVez(lista.id, estado.historial), ctx.hoy())].join(" · ")
      : "Sin ejercicios: agrégalos en Listas";
    const enCurso = sesion && sesion.listaId === lista.id;
    return el("button", {
      type: "button", class: "fila" + (empezable ? "" : " hoy-sin"), "data-lista": lista.id,
      onclick: () => {
        if (!empezable) { ctx.ir("listas"); return; }
        if (enCurso) { pintarSesion(); return; }
        if (sesion) { empezar(lista); return; }
        elegidaId = lista.id;
        pintarInicio("tarjeta");
        window.scrollTo(0, 0);
      }
    },
      el("span", { class: "fila-tx" }, el("span", { class: "fila-nom", text: nombreDe(lista) }), el("span", { class: "fila-meta", text: meta })),
      enCurso ? el("span", { class: "insignia", text: "En curso" }) : null,
      el("span", { class: "fila-chev", html: ICONO.flecha }));
  }

  async function empezar(lista) {
    const previa = vigente();
    if (previa && previa.listaId !== lista.id) {
      const vieja = listaDe(previa.listaId);
      const hechos = filasDeSesion(previa, indice).filter((f) => previa.hechos[f.id]).length;
      const si = await confirmar({
        titulo: "¿Empezar otra lista?", dentro: contenedor, peligro: true, si: "Descartar y empezar", no: "Cancelar",
        texto: ["Tienes «" + nombreDe(vieja) + "» a medias (" + nHechos(hechos, filasDeSesion(previa, indice).length) + ").",
          "Si empiezas «" + nombreDe(lista) + "», ese avance se pierde."]
      });
      if (!si || !contenedor.isConnected) return;
    } else if (previa) { pintarSesion(); return; }
    estado.sesionActiva = iniciarSesion(lista, estado.ajustes.lugar, indice, ctx.hoy());
    elegidaId = null;
    guardarOAvisar(almacen);
    pintarSesion();
  }

  async function descartar(boton) {
    const s = vigente();
    if (!s) { pintarInicio(); return; }
    const si = await confirmar({
      titulo: "¿Descartar la sesión?", dentro: contenedor, peligro: true, si: "Descartar", no: "Seguir con ella",
      texto: ["Se borra lo que marcaste en «" + nombreDe(listaDe(s.listaId)) + "».", "No se guarda en tu historial."]
    });
    if (!si || !contenedor.isConnected) { if (boton && boton.isConnected) boton.focus({ preventScroll: true }); return; }
    estado.sesionActiva = null;
    guardarOAvisar(almacen, "Sesión descartada.");
    pintarInicio("tarjeta");
  }

  /* ===== sesión guiada ===== */
  function pintarSesion() {
    const sesion = vigente();
    if (!sesion) { pintarInicio("tarjeta"); return; }
    modo = "sesion";
    const lista = listaDe(sesion.listaId);
    const filas = filasDeSesion(sesion, indice);
    const h2 = el("h2", { tabindex: "-1", text: nombreDe(lista) });
    const cuenta = el("b");
    const total = el("span");
    const barra = el("i");
    const progreso = el("div", { class: "bar", role: "progressbar", "aria-label": "Avance de la sesión", "aria-valuemin": "0" }, barra);
    const anuncio = el("p", { class: "solo-lector", role: "status", "aria-live": "polite" });
    function pintarAvance(anunciar) {
      const actuales = filasDeSesion(sesion, indice);
      const h = actuales.filter((f) => sesion.hechos[f.id]).length;
      cuenta.textContent = String(h);
      total.textContent = " de " + actuales.length;
      barra.style.width = (actuales.length ? Math.round(h / actuales.length * 100) : 0) + "%";
      progreso.setAttribute("aria-valuemax", String(actuales.length));
      progreso.setAttribute("aria-valuenow", String(h));
      if (anunciar) anuncio.textContent = nHechos(h, actuales.length);
    }
    const adaptados = filas.filter((f) => f.cambiado).length;
    const lista_ = el("ol", { class: "steps sesion-lista" }, filas.map((f) => itemDe(sesion, f, pintarAvance)));
    raiz.replaceChildren(el("div", { class: "sesion t-lista" },
      el("button", {
        type: "button", class: "ghost con-ico sesion-volver", onclick: () => { pintarInicio(); arriba(raiz.querySelector(".hoy-tarjeta h2")); }
      }, el("span", { class: "ico", html: ICONO.atras }), "Hoy"),
      el("div", { class: "sesion-cab" },
        h2,
        el("p", { class: "hoy-meta", text: [categoriaDe(lista), LUGAR_TX[sesion.lugar]].join(" · ") }),
        el("div", { class: "avance" }, progreso, el("span", { class: "count" }, cuenta, total))),
      adaptados ? el("p", { class: "note", text: EN_LUGAR[sesion.lugar] + ": " + (adaptados === 1 ? "1 ejercicio se cambió" : adaptados + " ejercicios se cambiaron") + " por su equivalente. Puedes elegir otro con «Cambiar»." }) : null,
      filas.length ? lista_ : el("p", { class: "note", text: "Los ejercicios de esta sesión ya no están en la biblioteca." }),
      anuncio,
      el("div", { class: "sesion-pie" },
        el("button", { type: "button", class: "cta", text: "Terminar sesión", onclick: (e) => terminar(e.currentTarget) }))));
    pintarAvance(false);
    arriba(h2);
  }

  function itemDe(sesion, f, pintarAvance) {
    const e = indice.get(f.usar);
    const orig = indice.get(f.id);
    const hecho = !!sesion.hechos[f.id];
    const segs = e.medida === "tiempo" ? segundosDe(e.dosis || "") : 0;
    const op = opcionesCambio(f.id, sesion.lugar, indice);
    const li = el("li", { class: "ej" + (hecho ? " on" : ""), "data-id": f.id });
    const boton = el("button", {
      type: "button", class: "step", "aria-pressed": hecho ? "true" : "false",
      onclick: () => {
        const actual = vigente();
        if (actual !== sesion) { pintarSesion(); return; }
        const on = alternarHecho(sesion, f.id);
        boton.setAttribute("aria-pressed", on ? "true" : "false");
        li.classList.toggle("on", on);
        guardarOAvisar(almacen);
        pintarAvance(true);
      }
    },
      el("span", { class: "ico", html: arteDe(e) }),
      el("span", { class: "txt" },
        el("span", { class: "name", text: e.nombre }),
        el("span", { class: "dose" }, el("span", { class: "solo-lector", text: "Dosis: " }), e.dosis || "")),
      el("span", { class: "box", "aria-hidden": "true" }));
    const reloj = segs > 0 ? el("button", {
      type: "button", class: "timer-btn", html: RELOJ, "aria-label": "Cronómetro de " + e.dosis + ": " + e.nombre,
      onclick: (ev) => abrirReloj(sesion, f, e, segs, ev.currentTarget, pintarAvance)
    }) : null;
    li.append(el("div", { class: "ej-fila" }, boton, reloj));
    if (typeof e.instrucciones === "string" && e.instrucciones.trim()) li.append(el("p", { class: "ej-instr", text: e.instrucciones }));
    const cambiar = op.ids.length ? el("button", {
      type: "button", class: "ghost", "data-cambiar": f.id, text: "Cambiar", "aria-label": "Cambiar " + e.nombre + " por otro ejercicio",
      onclick: () => elegirCambio(sesion, f, pintarAvance)
    }) : null;
    if (f.cambiado) li.append(el("div", { class: "ej-cambio" }, el("p", null, "Sustituye a ", el("b", { text: orig.nombre })), cambiar));
    else if (f.sinEquivalente) li.append(el("div", { class: "ej-cambio aviso-eq" },
      el("p", { text: "Sin equivalente para " + (sesion.lugar === "gimnasio" ? "el gimnasio" : "casa") + ": se mantiene este ejercicio." }), cambiar));
    return li;
  }

  function abrirReloj(sesion, f, e, segs, abridor, pintarAvance) {
    ctx.abrirTemporizador({
      segundos: segs, nombre: e.nombre, arte: typeof e.arte === "string" && Object.hasOwn(ART, e.arte) ? e.arte : "",
      clase: "t-lista", abridor,
      alerta: () => estado.alert !== false,
      alAlternarAlerta: (v) => { estado.alert = v; guardarOAvisar(almacen); },
      alTerminar: () => {
        /* solo si sigue siendo la misma sesión, en esta pantalla */
        if (vigente() !== sesion || !contenedor.isConnected || modo !== "sesion" || sesion.hechos[f.id]) return;
        alternarHecho(sesion, f.id);
        guardarOAvisar(almacen);
        const li = [...raiz.querySelectorAll("li.ej")].find((x) => x.dataset.id === f.id);
        if (li) {
          li.classList.add("on");
          const b = li.querySelector(".step");
          if (b) b.setAttribute("aria-pressed", "true");
        }
        pintarAvance(true);
      }
    });
  }

  function elegirCambio(sesion, f, pintarAvance) {
    const op = opcionesCambio(f.id, sesion.lugar, indice);
    const orig = indice.get(f.id);
    const h = hoja({
      titulo: "Cambiar ejercicio",
      alCerrar: () => queueMicrotask(() => {
        const b = [...raiz.querySelectorAll("[data-cambiar]")].find((x) => x.dataset.cambiar === f.id);
        if (b) b.focus({ preventScroll: true });
      })
    });
    const actual = filasDeSesion({ ...sesion, orden: [f.id] }, indice)[0].usar;
    const filas = op.ids.map((id) => {
      const q = indice.get(id);
      const sel = id === actual;
      return el("li", null, el("button", {
        type: "button", class: "fila elegible", "aria-pressed": sel ? "true" : "false",
        onclick: () => {
          if (vigente() !== sesion) { h.cerrar(); pintarSesion(); return; }
          if (cambiarSustitucion(sesion, f.id, id, indice)) {
            guardarOAvisar(almacen);
            const viejo = [...raiz.querySelectorAll("li.ej")].find((x) => x.dataset.id === f.id);
            const nuevo = itemDe(sesion, filasDeSesion({ ...sesion, orden: [f.id] }, indice)[0], pintarAvance);
            if (viejo) viejo.replaceWith(nuevo);
            pintarAvance(true);
          }
          h.cerrar();
        }
      },
        el("span", { class: "fila-tx" },
          el("span", { class: "fila-nom", text: q.nombre }),
          el("span", { class: "fila-meta", text: id === op.defecto ? (id === f.id ? "El original, sin cambiar" : "Equivalente sugerido") + " · " + (q.dosis || "") : metaDe(q) })),
        el("span", { class: "marca", html: ICONO.hecho })));
    });
    h.poner("Cambiar ejercicio", [
      el("p", { class: "hoy-meta" }, "En lugar de ", el("b", { text: orig.nombre }), ". Mismo movimiento y músculo. Si ya lo marcaste como hecho, la marca se quita."),
      el("ul", { class: "filas" }, filas)
    ], [el("button", { type: "button", class: "ghost", text: "Cancelar", onclick: () => h.cerrar() })]);
  }

  async function terminar(boton) {
    const sesion = vigente();
    if (!sesion) { pintarInicio("tarjeta"); return; }
    const lista = listaDe(sesion.listaId);
    const entrada = terminarSesion(sesion, lista, ctx.hoy(), indice);
    if (!entrada) {
      const si = await confirmar({
        titulo: "No marcaste ningún ejercicio", dentro: contenedor, peligro: true, si: "Descartar sesión", no: "Seguir entrenando",
        texto: ["Una sesión cuenta cuando marcas al menos un ejercicio como hecho.", "¿Quieres descartarla?"]
      });
      if (!contenedor.isConnected) return;
      if (!si) { if (boton.isConnected) boton.focus({ preventScroll: true }); return; }
      estado.sesionActiva = null;
      guardarOAvisar(almacen, "Sesión descartada.");
      pintarInicio("tarjeta");
      return;
    }
    estado.historial.push(entrada);
    estado.sesionActiva = null;
    guardarOAvisar(almacen, "Sesión guardada: " + nEjercicios(entrada.hechos.length) + " de «" + nombreDe(lista) + "».");
    pintarInicio("tarjeta");
    window.scrollTo(0, 0);
  }

  pintarInicio();
  return function limpiar() {
    hojas.slice().forEach((h) => h.cerrar());
  };
}

const RELOJ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>';
