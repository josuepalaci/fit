/* Plan: seguimiento de solo lectura. Racha, avance del plan y calendario por bloques de 4 semanas
   con el estado de cada día; tocar un día muestra lo que se hizo. Aquí no se marca ningún día:
   todo sale del historial (y de la sesión en curso). Las funciones puras de arriba se prueban en Node. */
import { agendaDelDia, semanaEfectiva, rutinaBase } from "../agenda.js";
import { estadoDelDia, racha } from "../seguimiento.js";
import { NIVEL_INFO, semanaDelPlan } from "../planContenido.js";
import { iso, parseIso, mondayOf, diasEntre } from "../fechas.js";
import { extenderPlan } from "./hoy/logica.js";
import { MES_LARGO, DIAS, TIPO_CLASE } from "./hoy/textos.js";
import { el, ICONO, guardarOAvisar, idUnico } from "./ui.js";
import { LUGAR_TX } from "./biblioteca.js";

/* ---------- funciones puras ---------- */
const POR_PAGINA = 4;
const TAG = { "fuerza-a": "Fza A", "fuerza-b": "Fza B", camina: "Camina", movil: "Movil." };
const NOMBRE_RUTINA = { "fuerza-a": "Fuerza A", "fuerza-b": "Fuerza B", camina: "Caminata", movil: "Movilidad" };
export const ESTADO_TX = { nada: "sin actividad", parcial: "a medias", completo: "completo", extra: "más de una sesión" };

const esObjeto = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const semanas = (estado) => (Number.isInteger(estado.weeks) && estado.weeks > 0 ? estado.weeks : 4);
/* Lunes (Date) de la semana 1, o null. */
export function lunesDelPlan(start) {
  const d = parseIso(start);
  return d ? mondayOf(d) : null;
}
const sumarDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/* Rutinas obligatorias (lunes a viernes) hechas sobre las previstas. Cuenta cada rutina una vez,
   aunque se repita o se recupere otro día; el sábado opcional y el domingo no cuentan. */
export function avancePlan(estado) {
  const w = semanas(estado);
  const hechas = new Set();
  (Array.isArray(estado.historial) ? estado.historial : []).forEach((s) => {
    if (!esObjeto(s) || s.origen !== "plan" || !esObjeto(s.rutina)) return;
    const { semana, slot } = s.rutina;
    if (Number.isInteger(semana) && semana >= 0 && semana < w && Number.isInteger(slot) && slot >= 0 && slot <= 4) hechas.add(semana + "-" + slot);
  });
  return { hechas: hechas.size, previstas: w * 5 };
}

/* Semanas del calendario (hechas = rutinas de lunes a viernes registradas en esa semana):
   [{ semana, nombre, hechas, dias: [{ i, fecha, rutina, estado, hoy, futuro }] }].
   La rutina de cada día es la efectiva (con las recuperaciones); null = descanso. */
export function semanasDelCalendario(estado, hoy) {
  const lunes = lunesDelPlan(estado.start);
  if (!lunes) return [];
  const hist = Array.isArray(estado.historial) ? estado.historial : [];
  const out = [];
  for (let w = 0; w < semanas(estado); w++) {
    const efectiva = semanaEfectiva(w, iso(lunes), hist, hoy);
    const dias = efectiva.map((rutina, d) => {
      const fecha = iso(sumarDias(lunes, w * 7 + d));
      return { i: w * 7 + d, fecha, rutina, estado: estadoDelDia(fecha, hist, estado.sesionActiva), hoy: fecha === hoy, futuro: fecha > hoy };
    });
    // por fecha, como las celdas: si se cambió el inicio, lo hecho antes se queda en sus días
    const desde = dias[0].fecha, hasta = dias[6].fecha;
    const hechas = new Set(hist.filter((s) => esObjeto(s) && s.origen === "plan" && esObjeto(s.rutina) && s.fecha >= desde && s.fecha <= hasta
      && Number.isInteger(s.rutina.slot) && s.rutina.slot >= 0 && s.rutina.slot <= 4).map((s) => s.rutina.slot)).size;
    out.push({ semana: w, nombre: semanaDelPlan(estado.level, w).nombre, hechas, dias });
  }
  return out;
}

/* Día elegido al abrir: hoy si cae dentro del plan; antes del inicio, el primero; después, el último. */
export function diaInicial(estado, hoy) {
  const lunes = lunesDelPlan(estado.start);
  const total = semanas(estado) * 7;
  if (!lunes || !parseIso(hoy)) return 0;
  const n = diasEntre(iso(lunes), hoy);
  return n < 0 ? 0 : Math.min(n, total - 1);
}

/* Sesiones de una fecha, en el orden en que se registraron. */
export const sesionesDe = (historial, fecha) => (Array.isArray(historial) ? historial : []).filter((s) => esObjeto(s) && s.fecha === fecha);

/* ---------- vista ---------- */
export function montar(contenedor, ctx) {
  const { almacen, indice } = ctx;
  const estado = almacen.estado;
  let sel = diaInicial(estado, ctx.hoy());
  let pagina = Math.floor(sel / (POR_PAGINA * 7));
  let diaPintado = null;
  let datos = [];

  const listaDe = (id) => (Array.isArray(estado.listas) ? estado.listas : []).find((l) => l && l.id === id) || null;
  const nombreLista = (l) => (l && typeof l.nombre === "string" && l.nombre.trim()) || "";
  const nombreRutina = (r) => (r ? nombreLista(listaDe(r.listaId)) || NOMBRE_RUTINA[r.tipo] || "Rutina" : "Descanso");
  const fechaLarga = (f) => { const d = parseIso(f); return d ? DIAS[(d.getDay() + 6) % 7] + " " + d.getDate() + " de " + MES_LARGO[d.getMonth()] : ""; };
  const reduce = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches);

  /* ----- piezas fijas: se crean una vez; los escuchadores no se acumulan al repintar ----- */
  const resumen = el("section", { class: "seg-resumen", "aria-label": "Racha y avance" });
  const idCal = idUnico("seg-cal");
  const anterior = el("button", { type: "button", "aria-label": "Ver las 4 semanas anteriores", html: ICONO.atras, onclick: () => cambiarPagina(-1) });
  const siguiente = el("button", { type: "button", "aria-label": "Ver las 4 semanas siguientes", html: ICONO.flecha, onclick: () => cambiarPagina(1) });
  const paginaTx = el("span", { "aria-live": "polite" });
  const pager = el("div", { class: "pager" }, anterior, paginaTx, siguiente);
  const semanasEl = el("div", { class: "seg-semanas" });
  semanasEl.addEventListener("click", (e) => {
    const b = e.target.closest(".day[data-i]");
    if (!b) return;
    elegir(+b.dataset.i);
    detalle.scrollIntoView({ behavior: reduce() ? "auto" : "smooth", block: "start" });
  });
  const cal = el("section", { class: "cal", "aria-labelledby": idCal },
    el("h2", { id: idCal, class: "solo-lector", text: "Calendario del plan" }),
    pager,
    el("div", { class: "dow", "aria-hidden": "true" }, ["L", "M", "M", "J", "V", "S", "D"].map((x) => el("span", { text: x }))),
    semanasEl,
    leyenda());
  const detalle = el("section", { class: "seg-dia", "aria-live": "polite" });
  contenedor.append(el("div", { class: "seg" }, resumen, cal, detalle));

  function leyenda() {
    const tipo = (clase, tx) => el("span", { class: clase }, el("i"), tx);
    const marca = (clase, tx) => el("span", null, el("b", { class: "ley-dia " + clase }), tx);
    return el("div", { class: "seg-leyenda" },
      el("p", { class: "legend" }, tipo("t-fuerza", "Fuerza"), tipo("t-camina", "Caminata"), tipo("t-movil", "Movilidad"), tipo("t-descanso", "Descanso")),
      el("p", { class: "legend t-descanso" }, marca("nada", "Sin actividad"), marca("parcial", "A medias"), marca("completo", "Completo"), marca("extra", "Más de una sesión")));
  }

  /* ----- resumen: racha y avance ----- */
  function pintarResumen(agenda) {
    const r = racha(estado.historial, ctx.hoy());
    const a = avancePlan(estado);
    const pct = a.previstas ? Math.round(a.hechas / a.previstas * 100) : 0;
    const dias = (n) => n + (n === 1 ? " día" : " días");
    const lunes = lunesDelPlan(estado.start);
    let fase;
    if (agenda.estado === "antes") fase = lunes ? "Empieza el lunes " + lunes.getDate() + " de " + MES_LARGO[lunes.getMonth()] + "." : "Todavía no empieza.";
    else if (agenda.estado === "terminado") fase = "Terminaste las " + semanas(estado) + " semanas.";
    else fase = "Semana " + (agenda.semana + 1) + " de " + semanas(estado) + " · " + semanaDelPlan(estado.level, agenda.semana).nombre;
    const extender = agenda.ofrecerExtender ? el("button", {
      type: "button", class: agenda.estado === "terminado" ? "cta" : "ghost", text: "Seguir 4 semanas más",
      onclick: () => {
        if (!extenderPlan(estado)) return;
        guardarOAvisar(almacen, "El plan sigue: ahora son " + estado.weeks + " semanas.");
        pintar();
        const b = resumen.querySelector(".seg-avance-tit");
        if (b) b.focus({ preventScroll: true });
      }
    }) : null;
    resumen.replaceChildren(
      el("div", { class: "seg-racha" },
        el("p", { class: "seg-racha-num" }, el("b", { text: String(r.actual) }), " " + (r.actual === 1 ? "día seguido" : "días seguidos")),
        el("p", { class: "seg-racha-tx", text: r.actual ? "Tu racha actual." : r.dias ? "Sin racha ahora: entrena un día para empezar otra." : "Tu racha empieza con la primera sesión." }),
        el("dl", { class: "seg-cifras" },
          el("div", null, el("dt", { text: "Mejor racha" }), el("dd", { text: dias(r.mejor) })),
          el("div", null, el("dt", { text: "Días activos" }), el("dd", { text: dias(r.dias) }))),
        el("p", { class: "hint", text: "Cuenta cualquier sesión, del plan o libre. Un sábado o domingo sin entrenar no la rompe." })),
      el("div", { class: "seg-avance" },
        el("h2", { class: "seg-avance-tit", tabindex: "-1", text: "Plan de " + semanas(estado) + " semanas" }),
        el("p", { class: "hoy-meta", text: fase }),
        el("div", { class: "avance" },
          el("div", { class: "bar", role: "progressbar", "aria-label": "Rutinas del plan hechas", "aria-valuemin": "0", "aria-valuemax": String(a.previstas), "aria-valuenow": String(a.hechas) },
            el("i", { style: "width:" + pct + "%" })),
          el("span", { class: "count" }, el("b", { text: String(a.hechas) }), " de " + a.previstas)),
        el("p", { class: "hint", text: "Rutinas de lunes a viernes hechas. El sábado es opcional." }),
        extender));
  }

  /* ----- calendario ----- */
  function celda(dia) {
    const r = dia.rutina;
    const clase = r ? TIPO_CLASE[r.tipo] : "t-descanso";
    const d = parseIso(dia.fecha);
    const tag = r ? (r.opcional ? "Opc." : TAG[r.tipo]) : "Desc.";
    const label = fechaLarga(dia.fecha) + ", " + nombreRutina(r) + (r && r.opcional ? " (opcional)" : "") + ", " + ESTADO_TX[dia.estado] + (dia.hoy ? ", hoy" : "");
    return el("button", {
      type: "button", class: "day " + clase + " " + dia.estado + (dia.hoy ? " today" : "") + (dia.i === sel ? " sel" : ""),
      "data-i": String(dia.i), "aria-pressed": dia.i === sel ? "true" : "false", "aria-label": label
    },
      el("span", { class: "num", text: String(d.getDate()) }),
      el("span", { class: "tag", text: tag }));
  }

  function pintarCalendario() {
    const paginas = Math.max(1, Math.ceil(datos.length / POR_PAGINA));
    pagina = Math.max(0, Math.min(pagina, paginas - 1));
    const w0 = pagina * POR_PAGINA, w1 = Math.min(datos.length, w0 + POR_PAGINA);
    pager.hidden = paginas < 2;
    paginaTx.textContent = "Semanas " + (w0 + 1) + "–" + w1;
    anterior.disabled = pagina === 0;
    siguiente.disabled = pagina >= paginas - 1;
    semanasEl.replaceChildren(...datos.slice(w0, w1).map((s) => el("div", { class: "week" },
      el("div", { class: "week-head" },
        el("span", { text: "Semana " + (s.semana + 1) + " · " + s.nombre }),
        el("span", { text: s.hechas + "/5 rutinas" })),
      el("div", { class: "week-grid" }, s.dias.map(celda)))));
  }

  function cambiarPagina(delta) {
    pagina += delta;
    pintarCalendario();
  }

  function elegir(i) {
    sel = i;
    semanasEl.querySelectorAll(".day[data-i]").forEach((b) => {
      const on = +b.dataset.i === sel;
      b.classList.toggle("sel", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    pintarDetalle();
  }

  /* ----- lo que se hizo el día elegido ----- */
  function pintarDetalle() {
    const dia = datos.length ? datos[Math.floor(sel / 7)].dias[sel % 7] : null;
    if (!dia) { detalle.replaceChildren(); return; }
    const r = dia.rutina;
    const sem = Math.floor(sel / 7);
    const ses = sesionesDe(estado.historial, dia.fecha);
    const activa = esObjeto(estado.sesionActiva) && estado.sesionActiva.inicio === dia.fecha ? estado.sesionActiva : null;
    const idTit = idUnico("seg-dia");
    const partes = [
      el("div", { class: "seg-dia-cab" },
        el("p", { class: "hoy-motivo", text: fechaLarga(dia.fecha) + (dia.hoy ? " · hoy" : "") + " · Semana " + (sem + 1) }),
        el("h2", { id: idTit, text: nombreRutina(r) }),
        el("p", { class: "seg-dia-estado" },
          el("span", { class: "ley-dia " + dia.estado, "aria-hidden": "true" }),
          el("span", { text: ESTADO_TX[dia.estado].replace(/^./, (c) => c.toUpperCase()) + (r && r.opcional ? " · rutina opcional" : "") })))
    ];
    if (ses.length) partes.push(el("ul", { class: "seg-sesiones" }, ses.map((s) => el("li", null, fichaSesion(s)))));
    if (activa) {
      const marcados = Object.keys(esObjeto(activa.hechos) ? activa.hechos : {}).length;
      partes.push(el("div", { class: "seg-activa" },
        el("p", null, el("b", { text: "Sesión en curso" }), " · " + nombreLista(listaDe(activa.listaId)) + " · " + marcados + (marcados === 1 ? " ejercicio marcado" : " ejercicios marcados")),
        el("button", { type: "button", class: "ghost", text: "Seguir en Hoy", onclick: () => ctx.ir("hoy") })));
    }
    if (!ses.length && !activa) {
      partes.push(el("p", { class: "hoy-meta", text: dia.futuro ? "Este día todavía no llega." : dia.hoy ? "Todavía no hay actividad hoy." : "No hubo actividad este día." }));
    }
    const nota = typeof estado.notes[sem] === "string" ? estado.notes[sem].trim() : "";
    if (nota) {
      partes.push(el("details", { class: "seg-notas" },
        el("summary", { text: "Tus notas de la semana " + (sem + 1) }),
        el("p", { class: "seg-notas-tx", text: estado.notes[sem] })));
    }
    detalle.className = "seg-dia hoy-tarjeta " + (r ? TIPO_CLASE[r.tipo] : "t-descanso");
    detalle.setAttribute("aria-labelledby", idTit);
    detalle.replaceChildren(...partes);
  }

  function fichaSesion(s) {
    const lista = s.listaId ? listaDe(s.listaId) : null;
    const rb = s.origen === "plan" && esObjeto(s.rutina) ? rutinaBase(s.rutina.semana, s.rutina.slot) : null;
    let titulo = nombreLista(lista);
    if (!titulo) titulo = s.heredada && !s.listaId ? "Descanso cumplido" : rb ? NOMBRE_RUTINA[rb.tipo] : (typeof s.categoria === "string" && s.categoria) || "Sesión";
    let origen;
    if (s.origen === "plan") {
      const sl = esObjeto(s.rutina) ? s.rutina.slot : null;
      origen = "Plan semanal" + (Number.isInteger(sl) && sl >= 0 && sl <= 6 ? " · rutina del " + DIAS[sl].toLowerCase() + (s.rutina.semana !== Math.floor(sel / 7) ? " de la semana " + (s.rutina.semana + 1) : "") : "");
    } else origen = "Ejercicio libre" + (typeof s.categoria === "string" && s.categoria ? " · " + s.categoria : "");
    const insignias = [];
    if (s.minima) insignias.push(el("span", { class: "insignia", text: "Versión mínima" }));
    else if (s.completa === false) insignias.push(el("span", { class: "insignia tenue", text: "A medias" }));
    if (s.prueba) insignias.push(el("span", { class: "insignia", text: "Probando nivel" }));
    if (s.heredada) insignias.push(el("span", { class: "insignia tenue", text: "Versión anterior" }));

    const datosS = [];
    const dato = (k, v) => datosS.push(el("div", null, el("dt", { text: k }), el("dd", { text: v })));
    if (NIVEL_INFO[s.nivel]) dato("Nivel", NIVEL_INFO[s.nivel].nombre);
    if (LUGAR_TX[s.lugar] && !s.heredada) dato("Lugar", LUGAR_TX[s.lugar]);
    if (Number.isFinite(s.energia)) dato("Energía", s.energia + " de 5");
    if (Number.isFinite(s.esfuerzo)) dato("Esfuerzo", s.esfuerzo + " de 10");

    const hechos = Array.isArray(s.hechos) ? s.hechos : [];
    const nombres = hechos.map((id) => { const e = indice.get(id); return e && e.nombre; }).filter(Boolean);
    const ejercicios = [];
    if (hechos.length) {
      ejercicios.push(el("p", { class: "seg-ej-tit", text: Number.isFinite(s.total) && s.total > 0 ? hechos.length + " de " + s.total + " ejercicios" : hechos.length + (hechos.length === 1 ? " ejercicio" : " ejercicios") }));
      if (nombres.length) ejercicios.push(el("ul", { class: "plain" }, nombres.map((n) => el("li", { text: n }))));
    } else if (s.heredada) {
      ejercicios.push(el("p", { class: "hint", text: "Marcado como hecho en la versión anterior de la app." }));
    }
    return el("article", { class: "seg-sesion" },
      el("div", { class: "seg-sesion-cab" },
        el("p", { class: "seg-sesion-nom", text: titulo }),
        insignias.length ? el("p", { class: "seg-insignias" }, insignias) : null),
      el("p", { class: "hoy-meta", text: origen }),
      datosS.length ? el("dl", { class: "seg-cifras chica" }, datosS) : null,
      ...ejercicios);
  }

  function pintar() {
    const hoy = ctx.hoy();
    diaPintado = hoy;
    datos = semanasDelCalendario(estado, hoy);
    if (sel >= datos.length * 7) sel = Math.max(0, datos.length * 7 - 1);
    pintarResumen(agendaDelDia(hoy, estado.start, estado.weeks, estado.historial));
    pintarCalendario();
    pintarDetalle();
  }

  /* pasada la medianoche con la app abierta: al volver se repinta con el día nuevo */
  function alVolverVisible() {
    if (document.visibilityState !== "visible" || !contenedor.isConnected || ctx.hoy() === diaPintado) return;
    sel = diaInicial(estado, ctx.hoy());
    pagina = Math.floor(sel / (POR_PAGINA * 7));
    pintar();
  }
  document.addEventListener("visibilitychange", alVolverVisible);

  pintar();
  return function limpiar() {
    document.removeEventListener("visibilitychange", alVolverVisible);
  };
}

