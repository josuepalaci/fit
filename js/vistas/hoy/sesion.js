/* Sesión guiada de Hoy: calentamiento, versión mínima, energía, ejercicios con su dosis y cronómetro,
   esfuerzo, señales para parar y el aviso al terminar (Repetir / Probar nivel siguiente / Listo por hoy). */
import { ART } from "../../arte.js";
import { rutinaBase } from "../../agenda.js";
import { NIVEL_INFO, SENALES_PARA_PARAR } from "../../planContenido.js";
import { el, ICONO, confirmar, avisar, guardarOAvisar, idUnico } from "../ui.js";
import { nEjercicios, nombreDe } from "../listas.js";
import { LUGAR_TX } from "../biblioteca.js";
import {
  filasDeSesion, filasCalentamiento, dosisDeFila, segundosDeFila, nombreDeFila, consejoDeFila, opcionesCambio, cambiarSustitucion,
  alternarHecho, alternarCalentado, haMarcado, terminarSesion, iniciarSesion, nivelDePrueba, notaDeRutina
} from "./logica.js";
import { DIAS, fechaCorta, nHechos, categoriaDe, arteDe, TIPO_CLASE } from "./textos.js";

const RELOJ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>';
const NIVEL_TX = { 1: "Nivel principiante", 2: "Nivel intermedio", 3: "Nivel experto" };
export const TEXTO_FIN = "Ya completaste tu sesión de hoy. Si aún tienes energía, puedes continuar o subir la intensidad.";

/* api: { estado, almacen, indice, ctx, contenedor, raiz, hoja, listaDe, vigente, alVolver(foco), empezar(lista, o) } */
export function crearSesion(api) {
  const { estado, almacen, indice, ctx, contenedor, raiz, hoja, listaDe, vigente } = api;
  let enSesion = false;

  const arriba = (nodo) => { window.scrollTo(0, 0); if (nodo) nodo.focus({ preventScroll: true }); };
  const nivelTx = (n) => (NIVEL_INFO[n] ? NIVEL_INFO[n].nombre : "");
  const rutinaDe = (s) => (s.rutina ? rutinaBase(s.rutina.semana, s.rutina.slot) : null);

  function pintar() {
    const sesion = vigente();
    if (!sesion) { api.alVolver(".hoy-plan h2"); return; }
    enSesion = true;
    const lista = listaDe(sesion.listaId);
    const listaCal = listaDe("plan-calentamiento");
    const rb = rutinaDe(sesion);
    const filas = filasDeSesion(sesion, lista, indice);
    const calent = filasCalentamiento(sesion, listaCal, indice);

    const h2 = el("h2", { tabindex: "-1", text: nombreDe(lista) });
    const cuenta = el("b");
    const total = el("span");
    const barra = el("i");
    const progreso = el("div", { class: "bar", role: "progressbar", "aria-label": "Avance de la sesión", "aria-valuemin": "0" }, barra);
    const anuncio = el("p", { class: "solo-lector", role: "status", "aria-live": "polite" });
    const minimaCaja = el("div", { class: "sesion-minima" });
    function pintarAvance(anunciar) {
      const actuales = filasDeSesion(sesion, lista, indice);
      const h = actuales.filter((f) => sesion.hechos[f.id]).length;
      cuenta.textContent = String(h);
      total.textContent = " de " + actuales.length;
      barra.style.width = (actuales.length ? Math.round(h / actuales.length * 100) : 0) + "%";
      progreso.setAttribute("aria-valuemax", String(actuales.length));
      progreso.setAttribute("aria-valuenow", String(h));
      if (anunciar) anuncio.textContent = nHechos(h, actuales.length);
      pintarMinima();
    }
    /* la versión mínima es una alternativa solo antes de marcar nada */
    function pintarMinima() {
      if (!rb || haMarcado(sesion)) { minimaCaja.replaceChildren(); minimaCaja.hidden = true; return; }
      minimaCaja.hidden = false;
      minimaCaja.replaceChildren(sesion.minima
        ? el("button", { type: "button", class: "ghost", text: "Volver a la sesión completa", onclick: () => cambiarVersion(false) })
        : el("button", { type: "button", class: "ghost con-sub", onclick: () => cambiarVersion(true) },
          el("span", { text: "Versión mínima de 5 min" }), el("span", { class: "sub", text: "Poca energía hoy: solo lo esencial" })));
    }

    const meta = rb
      ? ["Semana " + (rb.semana + 1), DIAS[rb.slot], LUGAR_TX[sesion.lugar], nivelTx(sesion.nivel)]
      : [categoriaDe(lista), LUGAR_TX[sesion.lugar], nivelTx(sesion.nivel)];
    if (sesion.inicio !== ctx.hoy() && fechaCorta(sesion.inicio)) meta.push("empezada el " + fechaCorta(sesion.inicio));

    const avisos = [];
    if (sesion.prueba) avisos.push(el("p", { class: "note sesion-prueba" }, el("b", { text: "Probando " + nivelTx(sesion.nivel) }),
      "Solo en esta sesión. Tu nivel sigue en " + nivelTx(estado.level) + "."));
    if (rb && sesion.minima) avisos.push(el("p", { class: "note" }, el("b", { text: "Versión mínima" }), "Cinco minutos también cuentan. Si incluso esto es demasiado, descansa sin culpa."));
    else if (rb) avisos.push(el("p", { class: "note" }, el("b", { text: "Esta semana" }), notaDeRutina(rb, sesion.nivel).nota));

    const bloques = [];
    if (calent.length) {
      bloques.push(el("section", { class: "block", "aria-label": "Calentamiento" },
        el("h3", { text: "Calentamiento · 3–4 min" }),
        el("ol", { class: "steps sesion-lista" }, calent.map((f) => itemDe(sesion, f, listaCal, true, pintarAvance)))));
    }
    bloques.push(el("section", { class: "block", "aria-label": "Ejercicios" },
      el("h3", { text: rb && rb.tipo === "camina" ? "Qué hacer" : "Ejercicios" }),
      filas.length
        ? el("ol", { class: "steps sesion-lista" }, filas.map((f) => itemDe(sesion, f, lista, false, pintarAvance)))
        : el("p", { class: "note", text: "Los ejercicios de esta sesión ya no están en la biblioteca." }),
      rb && rb.tipo === "camina" ? null : el("p", { class: "hint", text: (NIVEL_INFO[sesion.nivel] || NIVEL_INFO.principiante).descanso })));

    raiz.replaceChildren(el("div", { class: "sesion " + (rb ? TIPO_CLASE[rb.tipo] : "t-lista") },
      el("button", { type: "button", class: "ghost con-ico sesion-volver", onclick: () => { salir(); api.alVolver("[data-continuar]"); window.scrollTo(0, 0); } },
        el("span", { class: "ico", html: ICONO.atras }), "Hoy"),
      el("div", { class: "sesion-cab" },
        h2,
        el("p", { class: "hoy-meta", text: meta.filter(Boolean).join(" · ") }),
        el("div", { class: "avance" }, progreso, el("span", { class: "count" }, cuenta, total))),
      ...avisos,
      minimaCaja,
      escala(sesion, "energia", 5, "Energía antes", "1 muy baja · 5 muy alta"),
      ...bloques,
      anuncio,
      escala(sesion, "esfuerzo", 10, "Esfuerzo (opcional)", (NIVEL_INFO[sesion.nivel] || NIVEL_INFO.principiante).esfuerzo),
      el("details", { class: "sesion-senales" },
        el("summary", { text: "Señales para parar" }),
        el("div", { class: "inner" }, SENALES_PARA_PARAR.map((t) => el("p", { text: t })))),
      el("div", { class: "sesion-pie" },
        el("button", { type: "button", class: "cta", text: "Terminar sesión", onclick: (e) => terminar(e.currentTarget) }))));
    pintarAvance(false);
    arriba(h2);
  }

  /* energía (1–5) o esfuerzo (1–10): tocar el mismo número lo quita */
  function escala(sesion, campo, max, titulo, ayuda) {
    const idT = idUnico("esc");
    const botones = [];
    for (let v = 1; v <= max; v++) {
      botones.push(el("button", {
        type: "button", "aria-pressed": sesion[campo] === v ? "true" : "false", "aria-label": v + " de " + max, text: String(v),
        onclick: () => {
          if (vigente() !== sesion) { pintar(); return; }
          if (sesion[campo] === v) delete sesion[campo]; else sesion[campo] = v;
          botones.forEach((b, i) => b.setAttribute("aria-pressed", sesion[campo] === i + 1 ? "true" : "false"));
          guardarOAvisar(almacen);
        }
      }));
    }
    return el("div", { class: "block", role: "group", "aria-labelledby": idT },
      el("h3", { id: idT, text: titulo }),
      el("div", { class: "scale s" + max }, botones),
      el("p", { class: "hint", text: ayuda }));
  }

  function itemDe(sesion, f, lista, esCalent, pintarAvance) {
    const e = indice.get(f.usar);
    const orig = indice.get(f.id);
    const marcas = esCalent ? sesion.calentados : sesion.hechos;
    const hecho = !!marcas[f.id];
    const dosis = dosisDeFila(f, sesion, lista, indice);
    const segs = segundosDeFila(f, sesion, lista, indice);
    const nombre = nombreDeFila(f, sesion, lista, indice);
    const consejo = consejoDeFila(f, sesion, lista);
    const li = el("li", { class: "ej" + (esCalent ? " ej-calent" : "") + (hecho ? " on" : ""), "data-id": f.id, "data-calent": esCalent ? "1" : null });
    const marcar = (on) => {
      li.classList.toggle("on", on);
      const b = li.querySelector(".step");
      if (b) b.setAttribute("aria-pressed", on ? "true" : "false");
    };
    const boton = el("button", {
      type: "button", class: "step" + (esCalent ? " small" : ""), "aria-pressed": hecho ? "true" : "false",
      onclick: () => {
        if (vigente() !== sesion) { pintar(); return; }
        marcar(esCalent ? alternarCalentado(sesion, f.id) : alternarHecho(sesion, f.id));
        guardarOAvisar(almacen);
        pintarAvance(true);
      }
    },
      esCalent ? null : el("span", { class: "ico", html: arteDe(e) }),
      el("span", { class: "txt" },
        el("span", { class: "name", text: nombre }),
        el("span", { class: "dose" }, el("span", { class: "solo-lector", text: "Dosis: " }), dosis)),
      el("span", { class: "box", "aria-hidden": "true" }));
    const reloj = segs > 0 ? el("button", {
      type: "button", class: "timer-btn", html: RELOJ, "aria-label": "Cronómetro de " + dosis + ": " + nombre,
      onclick: (ev) => abrirReloj(sesion, f, { ...e, nombre }, segs, esCalent, ev.currentTarget, marcar, pintarAvance)
    }) : null;
    li.append(el("div", { class: "ej-fila" }, boton, reloj));
    if (consejo) li.append(el("p", { class: "ej-instr", text: consejo }));
    if (!esCalent && typeof e.instrucciones === "string" && e.instrucciones.trim()) li.append(el("p", { class: "ej-instr", text: e.instrucciones }));
    if (esCalent) return li;
    const op = opcionesCambio(f.id, sesion, lista, indice);
    const cambiar = op.ids.length ? el("button", {
      type: "button", class: "ghost", "data-cambiar": f.id, text: "Cambiar", "aria-label": "Cambiar " + nombre + " por otro ejercicio",
      onclick: () => elegirCambio(sesion, f, lista, pintarAvance)
    }) : null;
    if (f.usar !== f.id) {
      const tx = f.porNivel && !f.porLugar ? "Adaptado a tu nivel: sustituye a " : "Sustituye a ";
      li.append(el("div", { class: "ej-cambio" }, el("p", null, tx, el("b", { text: orig.nombre })), cambiar));
    } else if (f.sinEquivalente) {
      li.append(el("div", { class: "ej-cambio aviso-eq" },
        el("p", { text: "Sin equivalente para " + (sesion.lugar === "gimnasio" ? "el gimnasio" : "casa") + ": se mantiene este ejercicio." }), cambiar));
    } else if (cambiar) {
      li.append(el("div", { class: "ej-cambio" }, el("p", { text: "Es el de tu lista, sin adaptar." }), cambiar));
    }
    return li;
  }

  function abrirReloj(sesion, f, e, segs, esCalent, abridor, marcar, pintarAvance) {
    ctx.abrirTemporizador({
      segundos: segs, nombre: e.nombre, arte: typeof e.arte === "string" && Object.hasOwn(ART, e.arte) ? e.arte : "",
      clase: rutinaDe(sesion) ? TIPO_CLASE[rutinaDe(sesion).tipo] : "t-lista", abridor,
      alerta: () => estado.alert !== false,
      alAlternarAlerta: (v) => { estado.alert = v; guardarOAvisar(almacen); },
      alTerminar: () => {
        /* solo si sigue siendo la misma sesión, en esta pantalla */
        const marcas = esCalent ? sesion.calentados : sesion.hechos;
        if (vigente() !== sesion || !contenedor.isConnected || !enSesion || marcas[f.id]) return;
        if (esCalent) alternarCalentado(sesion, f.id); else alternarHecho(sesion, f.id);
        guardarOAvisar(almacen);
        if (abridor.isConnected) marcar(true);
        pintarAvance(true);
      }
    });
  }

  function elegirCambio(sesion, f, lista, pintarAvance) {
    const op = opcionesCambio(f.id, sesion, lista, indice);
    const orig = indice.get(f.id);
    const h = hoja({
      titulo: "Cambiar ejercicio",
      alCerrar: () => queueMicrotask(() => {
        const b = [...raiz.querySelectorAll("[data-cambiar]")].find((x) => x.dataset.cambiar === f.id);
        if (b) b.focus({ preventScroll: true });
      })
    });
    const actual = filasDeSesion({ ...sesion, orden: [f.id] }, lista, indice)[0].usar;
    const filas = op.ids.map((id) => {
      const q = indice.get(id);
      const etiqueta = id === f.id ? "El de tu lista" : id === op.defecto ? "Sugerido para tu nivel y lugar" : NIVEL_TX[q.nivel] || "Mismo movimiento";
      return el("li", null, el("button", {
        type: "button", class: "fila elegible", "aria-pressed": id === actual ? "true" : "false",
        onclick: () => {
          if (vigente() !== sesion) { h.cerrar(); pintar(); return; }
          if (cambiarSustitucion(sesion, lista, f.id, id, indice)) {
            guardarOAvisar(almacen);
            const viejo = [...raiz.querySelectorAll("li.ej:not(.ej-calent)")].find((x) => x.dataset.id === f.id);
            const nuevo = itemDe(sesion, filasDeSesion({ ...sesion, orden: [f.id] }, lista, indice)[0], lista, false, pintarAvance);
            if (viejo) viejo.replaceWith(nuevo);
            pintarAvance(true);
          }
          h.cerrar();
        }
      },
        el("span", { class: "fila-tx" },
          el("span", { class: "fila-nom", text: q.nombre }),
          el("span", { class: "fila-meta", text: [etiqueta, dosisDeFila({ id: f.id, usar: id }, sesion, lista, indice)].filter(Boolean).join(" · ") })),
        el("span", { class: "marca", html: ICONO.hecho })));
    });
    h.poner("Cambiar ejercicio", [
      el("p", { class: "hoy-meta" }, "En lugar de ", el("b", { text: orig.nombre }), ". Mismo movimiento y músculo. Si ya lo marcaste como hecho, la marca se quita."),
      el("ul", { class: "filas" }, filas)
    ], [el("button", { type: "button", class: "ghost", text: "Cancelar", onclick: () => h.cerrar() })]);
  }

  /* cambia entre la rutina completa y la versión mínima, sin perder energía ni la rutina */
  function cambiarVersion(minima) {
    const s = vigente();
    if (!s || !s.rutina || haMarcado(s)) { pintar(); return; }
    const rb = rutinaDe(s);
    const lista = listaDe(minima ? "plan-minima" : rb.listaId);
    if (!lista || !filasDeSesion(iniciarSesion(lista, { lugar: s.lugar, nivel: s.nivel, indice, hoy: s.inicio }), lista, indice).length) {
      avisar(minima ? "La lista «Versión mínima» está vacía. Agrégale ejercicios en Listas." : "La lista de esta rutina está vacía.");
      return;
    }
    const nueva = iniciarSesion(lista, {
      lugar: s.lugar, nivel: s.nivel, indice, hoy: s.inicio, rutina: s.rutina, minima, prueba: s.prueba,
      calentamiento: !minima && rb.tipo.startsWith("fuerza") ? listaDe("plan-calentamiento") : null
    });
    if (s.energia) nueva.energia = s.energia;
    estado.sesionActiva = nueva;
    guardarOAvisar(almacen);
    pintar();
  }

  async function terminar(boton) {
    const sesion = vigente();
    if (!sesion) { api.alVolver(".hoy-plan h2"); return; }
    const lista = listaDe(sesion.listaId);
    const entrada = terminarSesion(sesion, lista, ctx.hoy(), indice, estado.historial);
    if (!entrada) {
      const si = await confirmar({
        titulo: "No marcaste ningún ejercicio", dentro: contenedor, peligro: true, si: "Descartar sesión", no: "Seguir entrenando",
        texto: ["Una sesión cuenta cuando marcas al menos un ejercicio como hecho (el calentamiento no cuenta).", "¿Quieres descartarla?"]
      });
      if (!contenedor.isConnected) return;
      if (!si) { if (boton.isConnected) boton.focus({ preventScroll: true }); return; }
      estado.sesionActiva = null;
      guardarOAvisar(almacen, "Sesión descartada.");
      salir();
      api.alVolver(".hoy-plan h2");
      return;
    }
    estado.historial.push(entrada);
    estado.sesionActiva = null;
    const ok = guardarOAvisar(almacen);
    salir();
    api.alVolver();
    window.scrollTo(0, 0);
    aviso(entrada, lista, ok);
  }

  /* el aviso al terminar, con el texto y los botones literales */
  function aviso(entrada, lista, guardado) {
    const siguiente = nivelDePrueba(estado);
    const opciones = { rutina: entrada.rutina ? rutinaBase(entrada.rutina.semana, entrada.rutina.slot) : null, minima: entrada.minima };
    let despues = null;
    let btnListo = null;
    const h = hoja({
      titulo: "Sesión guardada", clase: "confirmar hoy-fin",
      enfocar: () => btnListo,
      alCerrar: () => { if (despues) queueMicrotask(despues); }
    });
    const repetir = (o) => { despues = () => api.empezar(listaDe(entrada.listaId), o); h.cerrar(); };
    btnListo = el("button", { type: "button", class: "ghost", text: "Listo por hoy", onclick: () => h.cerrar() });
    h.poner("Sesión guardada", [
      el("p", { text: TEXTO_FIN }),
      el("p", { text: (entrada.completa ? "Hiciste " + (entrada.total === 1 ? "el ejercicio" : "los " + entrada.total + " ejercicios") : "Hiciste " + entrada.hechos.length + " de " + nEjercicios(entrada.total)) + " de «" + nombreDe(lista) + "»." }),
      guardado ? null : el("p", { text: "No se pudo guardar en este dispositivo: se perderá al cerrar la app." })
    ], [
      el("button", { type: "button", class: "cta", text: "Repetir", onclick: () => repetir({ ...opciones }) }),
      siguiente ? el("button", { type: "button", class: "ghost", text: "Probar nivel siguiente", onclick: () => repetir({ ...opciones, nivel: siguiente, prueba: true }) }) : null,
      btnListo
    ]);
    btnListo.focus({ preventScroll: true });
  }

  function salir() { enSesion = false; }

  return { pintar, salir, activa: () => enSesion };
}
