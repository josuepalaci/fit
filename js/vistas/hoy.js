/* Hoy: nivel y lugar, la rutina del plan semanal que toca (con recuperación de ayer y anteayer)
   y el ejercicio libre. Las funciones puras viven en ./hoy/logica.js; la sesión guiada en ./hoy/sesion.js. */
import { ART } from "../arte.js";
import { agendaDelDia, rutinaBase } from "../agenda.js";
import { NIVEL_INFO, semanaDelPlan, PREGUNTAS } from "../planContenido.js";
import { sugerirNivel } from "../seguimiento.js";
import { parseIso, mondayOf } from "../fechas.js";
import { el, ICONO, abrirHoja, confirmar, avisar, guardarOAvisar, grupoOpciones, idUnico, selector } from "./ui.js";
import { nEjercicios, nombreDe, CATEGORIAS, SIN_CATEGORIA, restaurarLista } from "./listas.js";
import { LUGAR_TX } from "./biblioteca.js";
import {
  NIVELES, iniciarSesion, sesionVigente, filasDeSesion, dosisDeFila, listasEmpezables, listasLibres, recomendacionLibre,
  ultimaVez, puedeEmpezarRutina, pendientesConDia, extenderPlan, notaDeRutina, nombreDeFila, consejoDeFila
} from "./hoy/logica.js";
import { crearSesion } from "./hoy/sesion.js";
import { MES_LARGO, DIAS, fechaCorta, haceTx, nHechos, categoriaDe, GENERICO, TIPO_CLASE, TIPO_ARTE, HACE_TX } from "./hoy/textos.js";

export * from "./hoy/logica.js";

/* ---------- vista ---------- */
export function montar(contenedor, ctx) {
  const { almacen, indice } = ctx;
  const estado = almacen.estado;
  const hojas = [];
  let diaPintado = null;
  let avisadoNotas = false;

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
  const listaDe = (id) => estado.listas.find((l) => l && l.id === id) || null;
  const empezable = (l) => !!l && listasEmpezables([l], indice).length > 0;
  /* sesionVigente, guardando si hubo que descartar o reparar una sesión */
  function vigente() {
    const antes = JSON.stringify(estado.sesionActiva);
    const s = sesionVigente(estado);
    if (JSON.stringify(estado.sesionActiva) !== antes) almacen.guardar();
    return s;
  }
  const agendaHoy = () => agendaDelDia(ctx.hoy(), estado.start, estado.weeks, estado.historial);

  const sesion = crearSesion({
    estado, almacen, indice, ctx, contenedor, raiz, hoja, listaDe, vigente,
    alVolver: (foco) => pintarInicio(foco),
    empezar: (lista, o) => empezar(lista, o)
  });

  /* ===== inicio ===== */
  function pintarInicio(foco) {
    sesion.salir();
    diaPintado = ctx.hoy();
    const activa = vigente();
    const agenda = agendaHoy();
    raiz.replaceChildren(...[
      controles(),
      activa ? tarjetaActiva(activa) : null,
      tarjetaPlan(agenda, activa),
      bloqueLibre(activa)].filter(Boolean));
    const destino = foco && raiz.querySelector(foco);
    if (destino) destino.focus({ preventScroll: true });
  }

  function controles() {
    const idNivel = idUnico("hoy-nivel");
    const sel = selector({
      etiqueta: "Nivel", id: idNivel, valor: estado.level,
      opciones: NIVELES.map((n) => ({ valor: n, texto: NIVEL_INFO[n].nombre })),
      alCambiar: (e) => {
        if (!NIVELES.includes(e.target.value)) return;
        estado.level = e.target.value;
        guardarOAvisar(almacen);
        pintarInicio(".hoy-controles select");
      }
    });
    const lugar = grupoOpciones({
      leyenda: "Estoy en", nombre: idUnico("hoy-lugar"), tipo: "radio", clase: "segmento hoy-lugar",
      opciones: ["casa", "gimnasio"].map((v) => ({ valor: v, texto: LUGAR_TX[v] })), marcados: [estado.ajustes.lugar],
      alCambiar: (e) => {
        estado.ajustes.lugar = e.target.value;
        guardarOAvisar(almacen);
        pintarInicio(".hoy-lugar input:checked");
      }
    });
    const tip = sugerirNivel(estado.historial, estado.level);
    return el("div", { class: "hoy-controles-caja" },
      el("div", { class: "hoy-controles" }, sel, lugar),
      el("p", { class: "hint hoy-nivel-desc", text: NIVEL_INFO[estado.level] ? NIVEL_INFO[estado.level].desc : "" }),
      tip ? el("p", { class: "note hoy-sugerencia", role: "status", text: tip }) : null);
  }

  function tarjetaActiva(s) {
    const lista = listaDe(s.listaId);
    const filas = filasDeSesion(s, lista, indice);
    const hechos = filas.filter((f) => s.hechos[f.id]).length;
    const idTit = idUnico("hoy-tit");
    const pct = filas.length ? Math.round(hechos / filas.length * 100) : 0;
    const rb = s.rutina ? rutinaBase(s.rutina.semana, s.rutina.slot) : null;
    const meta = [LUGAR_TX[s.lugar], s.inicio !== ctx.hoy() && fechaCorta(s.inicio) ? "empezada el " + fechaCorta(s.inicio) : null].filter(Boolean).join(" · ");
    return el("section", { class: "hoy-tarjeta hoy-activa " + (rb ? TIPO_CLASE[rb.tipo] : "t-lista"), "aria-labelledby": idTit },
      el("div", { class: "hoy-cab-tx" },
        el("h2", { id: idTit, tabindex: "-1", text: nombreDe(lista) }),
        el("p", { class: "hoy-motivo", text: "Sesión a medias" }),
        el("p", { class: "hoy-meta", text: meta })),
      el("div", { class: "avance" },
        el("div", { class: "bar", role: "progressbar", "aria-label": "Avance de la sesión", "aria-valuemin": "0", "aria-valuemax": String(filas.length), "aria-valuenow": String(hechos) },
          el("i", { style: "width:" + pct + "%" })),
        el("span", { class: "count" }, el("b", { text: String(hechos) }), " de " + filas.length)),
      el("button", { type: "button", class: "cta", "data-continuar": "", text: "Continuar sesión", onclick: () => sesion.pintar() }),
      el("button", { type: "button", class: "ghost peligro", text: "Descartar sesión", onclick: (e) => descartar(e.currentTarget) }));
  }

  /* ===== plan semanal ===== */
  function tarjetaPlan(agenda, activa) {
    const idTit = idUnico("hoy-plan");
    const hoy = ctx.hoy();
    const d = (parseIso(hoy).getDay() + 6) % 7;
    const sem = agenda.semana;
    const cab = (sub, clase, arte) => el("div", { class: "hoy-cab" },
      el("span", { class: "hero", html: ART[arte] || GENERICO }),
      el("div", { class: "hoy-cab-tx" },
        el("h2", { id: idTit, tabindex: "-1", text: "Plan semanal" }),
        sub ? el("p", { class: "hoy-meta", text: sub }) : null));
    const caja = (clase, ...hijos) => el("section", { class: "hoy-tarjeta hoy-plan " + clase, "aria-labelledby": idTit }, ...hijos);

    if (agenda.estado === "antes") {
      const ini = parseIso(estado.start);
      const lunes = ini ? mondayOf(ini) : null;
      return caja("t-descanso", cab(null, "", "descanso"),
        el("p", { class: "hoy-motivo", text: lunes ? "Tu plan empieza el lunes " + lunes.getDate() + " de " + MES_LARGO[lunes.getMonth()] + "." : "Tu plan todavía no empieza." }),
        el("p", { class: "hoy-meta", text: "Mientras tanto, puedes hacer ejercicio libre." }));
    }
    if (agenda.estado === "terminado") {
      return caja("t-descanso", cab(null, "", "descanso"),
        el("p", { class: "hoy-motivo", text: "Terminaste las " + estado.weeks + " semanas del plan." }),
        agenda.ofrecerExtender ? botonExtender("cta") : el("p", { class: "hoy-meta", text: "Llegaste al máximo de 52 semanas. Puedes seguir con ejercicio libre." }));
    }

    const info = semanaDelPlan(estado.level, sem);
    const sub = "Semana " + (sem + 1) + " · " + info.nombre + " · " + DIAS[d];
    const pendientes = pendientesConDia(agenda, estado.start, estado.historial, hoy);
    const avisos = pendientes.length ? el("ul", { class: "hoy-pendientes" }, pendientes.map((p) => {
      const l = listaDe(p.rutina.listaId);
      return el("li", { class: "hoy-pendiente " + TIPO_CLASE[p.rutina.tipo] },
        el("p", null, "Pendiente de " + HACE_TX[p.hace] + ": ", el("b", { text: nombreDe(l || { nombre: "" }) })),
        el("button", { type: "button", class: "ghost", text: "Hacer la de " + HACE_TX[p.hace], onclick: (e) => empezarRutina(p.rutina, e.currentTarget) }));
    })) : null;
    const extender = agenda.ofrecerExtender ? el("div", { class: "hoy-extender" },
      el("p", { class: "hoy-meta", text: "Es la última semana del plan." }), botonExtender("ghost")) : null;

    const r = agenda.hoy;
    if (!r) {
      const domingo = d === 6;
      return caja("t-descanso", cab(sub, "", "descanso"),
        el("p", { class: "hoy-motivo", text: domingo ? "Hoy toca descanso" : "Hoy no queda rutina del plan" }),
        el("p", { class: "hoy-meta", text: domingo ? "Descansar también es parte del plan." : "El plan se corrió esta semana. Descansa o haz ejercicio libre." }),
        avisos,
        domingo ? repaso(sem, info) : null,
        extender);
    }
    const lista = listaDe(r.listaId);
    const { nota, duracion } = notaDeRutina(r, estado.level);
    const enCurso = activa && activa.rutina && activa.rutina.semana === r.semana && activa.rutina.slot === r.slot;
    const partes = [cab(sub, "", TIPO_ARTE[r.tipo])];
    const titulo = el("div", { class: "hoy-rutina" },
      el("p", { class: "hoy-rutina-nom" }, el("span", { text: nombreDe(lista || { nombre: "" }) }),
        r.opcional ? el("span", { class: "insignia tenue", text: "Opcional" }) : null,
        agenda.hechaHoy ? el("span", { class: "insignia", text: "Hecha hoy" }) : null),
      el("p", { class: "hoy-meta", text: [empezable(lista) ? nEjercicios(cuantos(lista, r)) : null, duracion].filter(Boolean).join(" · ") }));
    partes.push(titulo);
    if (!empezable(lista)) {
      partes.push(el("div", { class: "aviso hoy-vacia", role: "note" },
        el("p", { class: "aviso-tit", text: lista ? "Vaciaste la lista «" + nombreDe(lista) + "»" : "Falta la lista de esta rutina" }),
        el("p", { class: "aviso-tx", text: "Agrégale ejercicios en Listas o vuelve a la original del plan." }),
        el("div", { class: "fila-btns" },
          el("button", { type: "button", class: "ghost", text: "Restaurar original", onclick: (e) => restaurar(r.listaId, e.currentTarget) }),
          el("button", { type: "button", class: "ghost", text: "Ir a Listas", onclick: () => ctx.ir("listas") }))));
    } else {
      partes.push(el("p", { class: "note" }, el("b", { text: "Esta semana" }), nota));
      partes.push(previa(previaSesion(r), lista));
      if (enCurso) partes.push(el("button", { type: "button", class: "cta", text: "Continuar sesión", onclick: () => sesion.pintar() }));
      else if (agenda.hechaHoy) partes.push(el("button", { type: "button", class: "ghost hoy-repetir", text: "Volver a hacerla", onclick: (e) => empezarRutina(r, e.currentTarget) }));
      else partes.push(el("button", { type: "button", class: "cta hoy-empezar", text: "Empezar", onclick: (e) => empezarRutina(r, e.currentTarget) }));
    }
    if (avisos) partes.push(avisos);
    if (extender) partes.push(extender);
    return caja(TIPO_CLASE[r.tipo] || "t-lista", ...partes);
  }

  /* cómo se haría ahora la lista o la rutina (para la vista previa) */
  const modelo = (lista, r) => iniciarSesion(lista, { lugar: estado.ajustes.lugar, nivel: estado.level, indice, hoy: ctx.hoy(), rutina: r });
  const previaSesion = (r) => modelo(listaDe(r.listaId), r);
  const cuantos = (lista, r) => filasDeSesion(modelo(lista, r), lista, indice).length;

  function previa(s, lista) {
    const filas = filasDeSesion(s, lista, indice);
    const MAX = 6;
    const ol = el("ol", { class: "hoy-previa" }, filas.slice(0, MAX).map((f) => el("li", null,
      el("span", { class: "hoy-previa-nom", text: nombreDeFila(f, s, lista, indice) }),
      el("span", { class: "hoy-previa-dosis", text: dosisDeFila(f, s, lista, indice) }))));
    const consejos = filas.map((f) => consejoDeFila(f, s, lista)).filter(Boolean);
    if (filas.length > MAX) ol.append(el("li", { class: "hoy-previa-mas", text: "y " + (filas.length - MAX) + " más" }));
    const cambian = filas.filter((f) => f.usar !== f.id).length;
    const sinEq = filas.filter((f) => f.sinEquivalente).length;
    const tx = [];
    if (cambian) tx.push(cambian === 1 ? "1 ejercicio se adapta a tu nivel o al lugar." : cambian + " ejercicios se adaptan a tu nivel o al lugar.");
    if (sinEq) tx.push(sinEq === 1 ? "1 ejercicio no tiene equivalente y se mantiene." : sinEq + " ejercicios no tienen equivalente y se mantienen.");
    return el("div", { class: "hoy-previa-caja" }, ol, ...consejos.map((c) => el("p", { class: "hint", text: c })),
      tx.length ? el("p", { class: "hint", text: tx.join(" ") }) : null);
  }

  function repaso(sem, info) {
    const id = idUnico("hoy-notas");
    const ta = el("textarea", { id, placeholder: "Escribe aquí lo que notaste esta semana" });
    ta.value = typeof estado.notes[sem] === "string" ? estado.notes[sem] : "";
    ta.addEventListener("input", () => {
      estado.notes[sem] = ta.value;
      if (!almacen.guardar() && !avisadoNotas) {
        avisadoNotas = true;
        avisar("No se pudo guardar el cambio en este dispositivo. Se perderá al cerrar la app.");
      }
    });
    return el("div", { class: "hoy-repaso" },
      el("div", { class: "block" },
        el("h3", { text: "Repaso de la semana " + (sem + 1) }),
        el("ul", { class: "plain" }, PREGUNTAS.map((q) => el("li", { text: q })))),
      el("div", { class: "field" }, el("label", { for: id, text: "Tus notas de la semana" }), ta),
      el("p", { class: "note" }, el("b", { text: "Meta de hábito" }), info.habito));
  }

  function botonExtender(clase) {
    return el("button", {
      type: "button", class: clase, text: "Seguir 4 semanas más",
      onclick: () => {
        if (!extenderPlan(estado)) return;
        guardarOAvisar(almacen, "El plan sigue: ahora son " + estado.weeks + " semanas.");
        pintarInicio(".hoy-plan h2");
      }
    });
  }

  async function restaurar(id, boton) {
    const l = listaDe(id);
    const si = await confirmar({
      titulo: "¿Restaurar la lista original?", dentro: contenedor, si: "Restaurar", no: "Cancelar",
      texto: ["«" + nombreDe(l || { nombre: "" }) + "» vuelve a tener los ejercicios del plan.", "Se pierden los cambios que le hiciste.",
        estado.sesionActiva && estado.sesionActiva.listaId === id ? "También se descartará la sesión en curso." : null]
    });
    if (!contenedor.isConnected) return;
    if (!si) { if (boton.isConnected) boton.focus({ preventScroll: true }); return; }
    restaurarLista(estado, id, Date.now());
    guardarOAvisar(almacen, "Lista restaurada.");
    pintarInicio(".hoy-plan h2");
  }

  /* ===== ejercicio libre ===== */
  function bloqueLibre(activa) {
    const hoy = ctx.hoy();
    const idTit = idUnico("hoy-libre");
    const libres = listasLibres(estado.listas);
    const rec = recomendacionLibre(estado, indice, hoy);
    const partes = [el("h2", { id: idTit, text: "Ejercicio libre" })];
    if (!libres.length) {
      partes.push(el("p", { class: "hoy-meta", text: "Todavía no tienes listas propias. Arma una con los ejercicios que quieras." }),
        el("button", { type: "button", class: "ghost", text: "Crear una lista", onclick: () => ctx.ir("listas") }));
      return el("section", { class: "hoy-tarjeta hoy-libre t-lista", "aria-labelledby": idTit }, ...partes);
    }
    if (rec) {
      const enCurso = activa && activa.listaId === rec.lista.id;
      partes.push(el("div", { class: "hoy-rec" },
        el("div", { class: "hoy-rec-tx" },
          el("span", { class: "insignia", text: "Recomendada" }),
          el("p", { class: "hoy-rec-nom", text: nombreDe(rec.lista) }),
          el("p", { class: "hoy-meta", text: [rec.motivo, nEjercicios(cuantos(rec.lista))].join(" · ") })),
        el("div", { class: "fila-btns" },
          el("button", { type: "button", class: "ghost", text: "Ver ejercicios", onclick: () => verLista(rec.lista) }),
          el("button", { type: "button", class: "cta", text: enCurso ? "Continuar" : "Empezar", onclick: () => empezar(rec.lista) }))));
    }
    const grupos = new Map();
    const orden = [...CATEGORIAS, SIN_CATEGORIA];
    libres.filter((l) => !rec || l !== rec.lista).forEach((l) => {
      const c = categoriaDe(l);
      if (!grupos.has(c)) grupos.set(c, []);
      grupos.get(c).push(l);
    });
    const claves = [...grupos.keys()].sort((a, b) => (orden.indexOf(a) + 1 || 99) - (orden.indexOf(b) + 1 || 99) || a.localeCompare(b, "es"));
    partes.push(el("div", { class: "hoy-cats" }, claves.map((c) => {
      const idC = idUnico("hoy-cat");
      return el("section", { class: "bloque", "aria-labelledby": idC },
        el("h3", { id: idC, text: c }),
        el("ul", { class: "filas" }, grupos.get(c).map((l) => el("li", null, filaLista(l, activa, hoy)))));
    })));
    return el("section", { class: "hoy-tarjeta hoy-libre t-lista", "aria-labelledby": idTit }, ...partes);
  }

  function filaLista(lista, activa, hoy) {
    const ok = empezable(lista);
    const n = ok ? cuantos(lista) : 0;
    const meta = ok ? [nEjercicios(n), haceTx(ultimaVez(lista.id, estado.historial), hoy)].join(" · ") : "Sin ejercicios: agrégalos en Listas";
    const enCurso = activa && activa.listaId === lista.id;
    return el("button", {
      type: "button", class: "fila" + (ok ? "" : " hoy-sin"), "data-lista": lista.id,
      onclick: () => { if (!ok) ctx.ir("listas"); else if (enCurso) sesion.pintar(); else verLista(lista); }
    },
      el("span", { class: "fila-tx" }, el("span", { class: "fila-nom", text: nombreDe(lista) }), el("span", { class: "fila-meta", text: meta })),
      enCurso ? el("span", { class: "insignia", text: "En curso" }) : null,
      el("span", { class: "fila-chev", html: ICONO.flecha }));
  }

  /* vista previa de una lista libre, con su botón de empezar al alcance del pulgar */
  function verLista(lista) {
    const h = hoja({ titulo: nombreDe(lista) });
    const s = iniciarSesion(lista, { lugar: estado.ajustes.lugar, nivel: estado.level, indice, hoy: ctx.hoy() });
    h.poner(nombreDe(lista), [
      el("p", { class: "hoy-meta", text: [categoriaDe(lista), LUGAR_TX[estado.ajustes.lugar], NIVEL_INFO[estado.level].nombre].join(" · ") }),
      previa(s, lista)
    ], [
      el("button", { type: "button", class: "cta", text: "Empezar", onclick: () => { h.cerrar(); empezar(lista); } }),
      el("button", { type: "button", class: "ghost", text: "Cerrar", onclick: () => h.cerrar() })
    ]);
  }

  /* ===== empezar y descartar ===== */
  async function empezarRutina(r, boton) {
    const lista = listaDe(r.listaId);
    if (!empezable(lista)) { restaurar(r.listaId, boton); return; }
    empezar(lista, { rutina: r });
  }

  /* o: { rutina?, minima?, prueba?, nivel? } */
  async function empezar(lista, o = {}) {
    if (!lista || !contenedor.isConnected) return;
    const previa = vigente();
    const misma = previa && previa.listaId === lista.id &&
      (previa.rutina ? !!o.rutina && previa.rutina.semana === o.rutina.semana && previa.rutina.slot === o.rutina.slot : !o.rutina);
    if (previa && misma && !o.prueba) { sesion.pintar(); return; }
    if (previa) {
      const vieja = listaDe(previa.listaId);
      const filas = filasDeSesion(previa, vieja, indice);
      const si = await confirmar({
        titulo: "¿Empezar otra sesión?", dentro: contenedor, peligro: true, si: "Descartar y empezar", no: "Cancelar",
        texto: ["Tienes «" + nombreDe(vieja) + "» a medias (" + nHechos(filas.filter((f) => previa.hechos[f.id]).length, filas.length) + ").",
          "Si empiezas «" + nombreDe(lista) + "», ese avance se pierde."]
      });
      if (!si || !contenedor.isConnected) return;
    }
    const hoy = ctx.hoy();
    if (o.rutina && !puedeEmpezarRutina(o.rutina, agendaHoy(), estado.historial, hoy)) {
      avisar("Esa rutina ya no se puede hacer hoy.");
      pintarInicio(".hoy-plan h2");
      return;
    }
    if (!empezable(lista)) { avisar("Esa lista no tiene ejercicios."); pintarInicio(); return; }
    const rb = o.rutina ? rutinaBase(o.rutina.semana, o.rutina.slot) : null;
    const fuerza = !!rb && rb.tipo.startsWith("fuerza") && !o.minima;
    estado.sesionActiva = iniciarSesion(lista, {
      lugar: estado.ajustes.lugar, nivel: NIVELES.includes(o.nivel) ? o.nivel : estado.level, indice, hoy,
      rutina: rb, minima: o.minima, prueba: o.prueba, calentamiento: fuerza ? listaDe("plan-calentamiento") : null
    });
    guardarOAvisar(almacen);
    sesion.pintar();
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
    pintarInicio(".hoy-plan h2");
  }

  /* pasada la medianoche con la app abierta: al volver a la app se repinta el inicio con el día nuevo */
  function alVolverVisible() {
    if (document.visibilityState !== "visible" || !contenedor.isConnected) return;
    if (sesion.activa() || hojas.length || ctx.hoy() === diaPintado) return;
    pintarInicio();
  }
  document.addEventListener("visibilitychange", alVolverVisible);

  pintarInicio();
  return function limpiar() {
    document.removeEventListener("visibilitychange", alVolverVisible);
    hojas.slice().forEach((h) => h.cerrar());
    sesion.salir();
  };
}

