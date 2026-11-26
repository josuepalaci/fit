/* Ajustes: nivel, fecha de inicio del plan, respaldo (exportar e importar) y borrado de datos.
   Las funciones puras de arriba se prueban en Node; la vista empieza en montar(). */
import { exportar, validarArchivo, reemplazar, combinar } from "../importar.js";
import { listaPlanOriginal, LISTAS_PLAN } from "../semilla.js";
import { parseIso, iso, mondayOf } from "../fechas.js";
import { el, confirmar, avisar, guardarOAvisar, grupoOpciones, idUnico, selector } from "./ui.js";
import { nEjercicios } from "./listas.js";
import { MES_LARGO } from "./hoy/textos.js";
import { nListas } from "./biblioteca.js";
import { NIVEL_INFO } from "../planContenido.js";
import { NIVELES } from "./hoy/logica.js";

/* Un respaldo real ocupa unos pocos KB y el almacenamiento del navegador ronda los 5 MB. */
export const MAX_BYTES = 5 * 1024 * 1024;
const GRANDE = "El archivo es demasiado grande para ser un respaldo de Rutina (máximo 5 MB).";
const ILEGIBLE = "No se pudo leer el archivo: no es un respaldo de Rutina o está dañado.";

/* ---------- funciones puras ---------- */
export function nombreRespaldo(hoy) { return "rutina-respaldo-" + hoy + ".json"; }

/* Texto de un archivo elegido: { ok: true, datos, exportado } o { ok: false, error }. */
export function leerRespaldo(texto) {
  if (texto.length > MAX_BYTES) return { ok: false, error: GRANDE };
  try {
    const obj = JSON.parse(texto.replace(/^﻿/, ""));
    const r = validarArchivo(obj);
    return r.ok ? { ok: true, datos: r.datos, exportado: obj.exportado } : r;
  } catch (e) {
    return { ok: false, error: ILEGIBLE };
  }
}

const nPropios = (n) => nEjercicios(n).replace(/ejercicio(s?)$/, "ejercicio$1 propio$1");
const nSesiones = (n) => n + (n === 1 ? " sesión" : " sesiones");
/* "2 listas, 1 ejercicio propio" */
export function resumenTx(n) { return nListas(n.listas) + ", " + nPropios(n.propios); }

const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function fechaTx(f) {
  const d = typeof f === "string" ? parseIso(f) : null;
  return d ? d.getDate() + " " + MES[d.getMonth()] + " " + d.getFullYear() : "";
}

/* Qué hace cada forma de importar; la versión 1 no trae el avance del plan. */
const MODO_IMPORTAR = {
  1: {
    combinar: "Se agregan las listas, los ejercicios propios y el historial del archivo; lo repetido no se duplica. Tus listas del plan, el avance y el nivel no cambian.",
    reemplazar: "Es un respaldo antiguo: se reemplazan tus listas, ejercicios propios y sesiones libres por los del archivo. Las listas del plan, los ejercicios propios que usan, sus sesiones, las notas, el inicio, las semanas y el nivel no cambian."
  },
  2: {
    combinar: "Se agrega lo del archivo y se completan los días y notas que te falten; lo repetido no se duplica. Tus listas del plan, el inicio, las semanas y el nivel no cambian.",
    reemplazar: "Se reemplaza todo por lo del archivo: tus listas y las listas del plan, ejercicios propios, historial, avance y notas del plan, inicio, semanas y nivel."
  }
};
export function textoModo(version, modo) { return MODO_IMPORTAR[version === 2 ? 2 : 1][modo]; }

/* Líneas del resumen de un archivo válido, además de sus listas y ejercicios propios. */
export function detalleRespaldo(datos) {
  const historial = "Historial: " + nSesiones(datos.historial.length) + ".";
  if (datos.version !== 2) return [historial, "Es un respaldo antiguo: no trae el avance del plan ni el nivel."];
  return [historial, "Nivel " + NIVEL_INFO[datos.level].nombre + ". Plan de " + datos.weeks + " semanas desde el " + fechaTx(datos.start) + "."];
}

/* ¿Importar así descarta la sesión en curso? Solo al reemplazar: con la versión 2, la de una rutina del
   plan (su avance cambia entero); en ambas, la de una lista que no queda (las del plan siempre quedan). */
export function pierdeSesion(estado, datos, modo) {
  const s = estado.sesionActiva;
  if (modo !== "reemplazar" || !s) return false;
  if (datos.version === 2 && s.rutina) return true;
  return !LISTAS_PLAN.some((l) => l.id === s.listaId) && !datos.listas.some((l) => l.id === s.listaId);
}

/* Importa sobre el mismo objeto estado (el almacén y las vistas guardan esa referencia). Cambia listas,
   propios, historial, el avance del plan (days, notes, start, weeks, level, según el modo y la versión) y,
   si pierdeSesion, la sesión en curso. Se calcula todo antes de escribir: si algo falla, no cambia nada.
   Devuelve cuánto quedó (reemplazar) o cuánto se agregó (combinar). */
export function aplicarImportacion(estado, datos, modo, idsCatalogo) {
  const sumar = modo === "combinar";
  const r = (sumar ? combinar : reemplazar)(estado, datos, idsCatalogo);
  const cuenta = (k) => r[k].length - (sumar ? (estado[k] || []).length : 0);
  const n = { listas: cuenta("listas"), propios: cuenta("propios"), sesiones: cuenta("historial"), sesionDescartada: pierdeSesion(estado, datos, modo) };
  for (const k of ["listas", "propios", "historial", "days", "notes", "start", "weeks", "level"]) estado[k] = r[k];
  if (n.sesionDescartada) estado.sesionActiva = null;
  return n;
}

/* Quita las sesiones del plan, los días y las notas, y vuelve a 4 semanas; también la sesión en curso si es
   de una rutina del plan. Las listas, las sesiones libres y las migraciones hechas se conservan. */
export function borrarAvancePlan(estado) {
  estado.historial = (estado.historial || []).filter((s) => s.origen !== "plan");
  estado.days = {};
  estado.notes = {};
  estado.weeks = 4;
  if (estado.sesionActiva && estado.sesionActiva.rutina) estado.sesionActiva = null;
}

/* Quita las listas propias, los ejercicios propios, las sesiones libres y la sesión en curso, y deja las
   listas del plan como vienen. El avance del plan no se toca. */
export function borrarPropiosYListas(estado, ahora) {
  estado.listas = LISTAS_PLAN.map((l) => listaPlanOriginal(l.id, ahora));
  estado.propios = [];
  estado.historial = (estado.historial || []).filter((s) => s.origen !== "lista");
  estado.sesionActiva = null;
}

/* "El plan empieza el lunes 23 de noviembre de 2026." */
export function textoInicio(start) {
  const d = typeof start === "string" ? parseIso(start) : null;
  if (!d) return "";
  const l = mondayOf(d);
  return "El plan empieza el lunes " + l.getDate() + " de " + MES_LARGO[l.getMonth()] + " de " + l.getFullYear() + ".";
}

/* ---------- vista ---------- */
export function montar(contenedor, ctx) {
  const { almacen } = ctx;
  const estado = almacen.estado;
  const relojes = new Set();
  let lectura = 0; // solo cuenta el último archivo elegido

  function seccion(titulo, ...hijos) {
    const id = idUnico("aj");
    return el("section", { class: "bloque", "aria-labelledby": id }, el("h3", { id, text: titulo }), el("div", { class: "aj-panel" }, hijos));
  }

  /* ===== nivel (el mismo que se elige en Hoy) ===== */
  const idNivel = idUnico("aj-nivel");
  const nivelTx = el("p", { class: "aj-tx", id: idNivel + "-tx", "aria-live": "polite" });
  const nivelCaja = selector({
    etiqueta: "Tu nivel", id: idNivel, valor: estado.level,
    opciones: NIVELES.map((n) => ({ valor: n, texto: NIVEL_INFO[n].nombre })),
    alCambiar: (e) => {
      if (!NIVELES.includes(e.target.value)) return;
      estado.level = e.target.value;
      guardarOAvisar(almacen, "Nivel guardado.");
      pintarNivel();
    }
  });
  const nivelIn = nivelCaja.querySelector("select");
  nivelIn.setAttribute("aria-describedby", nivelTx.id);
  function pintarNivel() {
    nivelIn.value = estado.level;
    nivelTx.textContent = NIVEL_INFO[estado.level].desc;
  }
  pintarNivel();
  const nivelBloque = seccion("Nivel", nivelCaja, nivelTx,
    el("p", { class: "hint", text: "Cambia ejercicios y series al entrenar. Los fijados no se sustituyen por nivel, aunque sí según el lugar; tu dosis no se usa en un sustituto. Una sesión a medias sigue con su nivel." }));

  /* ===== plan semanal: fecha de inicio (siempre el lunes de la semana elegida) ===== */
  const idInicio = idUnico("aj-inicio");
  const inicioIn = el("input", { type: "date", id: idInicio, value: estado.start, "aria-describedby": idInicio + "-tx" });
  const inicioTx = el("p", { class: "aj-tx", id: idInicio + "-tx", "aria-live": "polite" });
  function pintarInicio() {
    inicioIn.value = estado.start;
    inicioTx.textContent = textoInicio(estado.start);
  }
  inicioIn.addEventListener("change", () => {
    const d = parseIso(inicioIn.value);
    if (!d || !inicioIn.value) { pintarInicio(); return; }
    const nuevo = iso(mondayOf(d));
    if (nuevo === estado.start) { pintarInicio(); return; }
    estado.start = nuevo;
    guardarOAvisar(almacen, "Fecha de inicio guardada.");
    pintarInicio();
  });
  pintarInicio();
  const inicioBloque = seccion("Plan semanal",
    el("label", { class: "field" }, "Fecha de inicio (lunes de la semana 1)", inicioIn),
    inicioTx,
    el("p", { class: "hint", text: "Si eliges otro día, se usa el lunes de esa semana. Cambiarla no mueve lo que ya hiciste." }));

  /* ===== respaldo ===== */
  const zona = el("div", { class: "aj-zona" });
  const archivo = el("input", {
    type: "file", accept: ".json,application/json", class: "solo-lector", tabindex: "-1", "aria-hidden": "true", "data-archivo": true,
    onchange: () => {
      const f = archivo.files && archivo.files[0];
      archivo.value = ""; // así elegir el mismo archivo otra vez vuelve a avisar
      if (f) leer(f);
    }
  });
  const listo = ctx.estadoCatalogo === "listo";
  const importarBtn = el("button", { type: "button", class: "ghost", text: "Importar respaldo", disabled: !listo, onclick: () => archivo.click() });
  let espera = null; // la importación necesita los ids del catálogo para no repetirlos
  if (ctx.estadoCatalogo === "cargando") espera = el("p", { class: "hint", role: "status", text: "Cargando la biblioteca. En un momento podrás importar." });
  else if (!listo) espera = el("div", { class: "pila" },
    el("p", { class: "error-campo", role: "alert", text: "No se cargó la biblioteca de ejercicios, y hace falta para importar." }),
    el("button", {
      type: "button", class: "ghost", text: "Reintentar",
      onclick: (e) => { e.currentTarget.disabled = true; e.currentTarget.textContent = "Cargando…"; ctx.recargarCatalogo(); }
    }));

  const respaldo = seccion("Respaldo",
    el("p", { class: "aj-tx", text: "Guarda en un archivo tus listas (también las del plan), ejercicios propios, historial, avance y notas del plan, inicio, semanas y nivel, para no perderlos o pasarlos a otro dispositivo." }),
    el("button", { type: "button", class: "cta", text: "Exportar respaldo", onclick: descargar }),
    importarBtn, espera, archivo, zona);

  function descargar() {
    const nombre = nombreRespaldo(ctx.hoy());
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(exportar(estado, ctx.hoy()), null, 2)], { type: "application/json" }));
      const a = el("a", { href: url, download: nombre, hidden: true });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      avisar("Respaldo creado: " + nombre);
    } catch (e) {
      console.error(e);
      avisar("No se pudo crear el respaldo en este navegador.");
    }
  }

  function fallo(nombre, motivo) {
    zona.replaceChildren(el("div", { class: "aj-resultado mal", role: "alert" },
      el("p", { class: "aj-res-tit", text: "No se importó «" + nombre + "»" }),
      el("p", { text: motivo }),
      el("p", { text: "Tus datos no cambiaron." })));
  }

  async function leer(f) {
    const turno = ++lectura;
    zona.replaceChildren();
    let r;
    if (f.size > MAX_BYTES) r = { ok: false, error: GRANDE };
    else {
      try { r = leerRespaldo(await f.text()); }
      catch (e) { r = { ok: false, error: "No se pudo abrir el archivo. Vuelve a elegirlo." }; }
    }
    if (turno !== lectura || !contenedor.isConnected) return;
    if (!r.ok) { fallo(f.name, r.error); return; }
    revisar(f.name, r);
  }

  /* resumen del archivo válido y elección de cómo importarlo */
  function revisar(nombre, r) {
    const datos = r.datos;
    const contiene = { listas: datos.listas.length, propios: datos.propios.length };
    let modo = "combinar";
    const modoTx = el("p", { class: "aj-tx", text: textoModo(datos.version, modo) });
    const titulo = el("p", { class: "aj-res-tit", tabindex: "-1", text: "Archivo listo para importar" });
    const fecha = fechaTx(r.exportado);
    const seguir = el("button", { type: "button", class: "cta", text: "Combinar", onclick: () => importar() });
    zona.replaceChildren(el("div", { class: "aj-revision" },
      titulo,
      el("p", { class: "aj-archivo", text: nombre + (fecha ? " · exportado el " + fecha : "") }),
      el("p", { class: "aj-cuenta", text: resumenTx(contiene) }),
      detalleRespaldo(datos).map((t) => el("p", { class: "hint", text: t })),
      grupoOpciones({
        leyenda: "Cómo importarlo", nombre: idUnico("aj-modo"), tipo: "radio", clase: "segmento",
        opciones: [{ valor: "combinar", texto: "Combinar" }, { valor: "reemplazar", texto: "Reemplazar" }],
        marcados: [modo],
        alCambiar: (e) => {
          modo = e.target.value;
          modoTx.textContent = textoModo(datos.version, modo);
          seguir.textContent = modo === "combinar" ? "Combinar" : "Reemplazar";
          seguir.classList.toggle("peligro", modo === "reemplazar");
        }
      }),
      el("div", { "aria-live": "polite" }, modoTx),
      seguir,
      el("button", { type: "button", class: "ghost", text: "Cancelar", onclick: () => { zona.replaceChildren(); importarBtn.focus(); } })));
    titulo.focus({ preventScroll: true });
    titulo.scrollIntoView({ block: "nearest" });

    async function importar() {
      const turno = lectura;
      const reemplaza = modo === "reemplazar";
      const si = await confirmar({
        titulo: reemplaza ? "¿Reemplazar tus datos?" : "¿Combinar con tus datos?", dentro: contenedor,
        si: reemplaza ? "Sí, reemplazar" : "Sí, combinar", peligro: reemplaza,
        texto: [
          "El archivo tiene " + resumenTx(contiene) + ".",
          textoModo(datos.version, modo),
          pierdeSesion(estado, datos, modo) ? "También se descarta la sesión en curso." : null
        ]
      });
      if (!si || turno !== lectura || !contenedor.isConnected) return;
      let n;
      try { n = aplicarImportacion(estado, datos, modo, new Set(ctx.catalogo.map((e) => e.id))); }
      catch (e) { console.error(e); fallo(nombre, ILEGIBLE); return; }
      const guardado = guardarOAvisar(almacen);
      ctx.actualizarIndice();
      const hecho = el("p", { class: "aj-res-tit", tabindex: "-1", text: "Importación lista" });
      zona.replaceChildren(el("div", { class: "aj-resultado", role: "status" },
        hecho,
        el("p", { text: (reemplaza ? "Ahora tienes " : "Se agregaron ") + resumenTx(n) + "." }),
        el("p", { text: (reemplaza ? "Historial: " : "Sesiones agregadas: ") + (reemplaza ? nSesiones(n.sesiones) : n.sesiones) + "." }),
        n.sesionDescartada ? el("p", { text: "La sesión en curso se descartó." }) : null,
        guardado ? null : el("p", { text: "No se pudo guardar en este dispositivo: se perderá al cerrar la app." })));
      pintarNivel();
      pintarInicio();
      pintarCuentas();
      hecho.focus({ preventScroll: true });
      hecho.scrollIntoView({ block: "nearest" });
    }
  }

  /* ===== borrar datos ===== */
  /* doble toque: el primero arma el botón durante 4 s */
  function borrado(etiqueta, explicacion, accion) {
    const armadoTx = "¿Seguro? Toca otra vez para borrar";
    const anuncio = el("p", { class: "solo-lector", role: "status", "aria-live": "polite" });
    const idTx = idUnico("aj-borra");
    let armado = false, reloj = 0;
    function desarmar() {
      clearTimeout(reloj);
      relojes.delete(reloj);
      armado = false;
      boton.textContent = etiqueta;
      boton.classList.remove("armado");
      anuncio.textContent = "";
    }
    const boton = el("button", {
      type: "button", class: "ghost peligro", text: etiqueta, "aria-describedby": idTx,
      onclick: () => {
        if (!armado) {
          armado = true;
          boton.textContent = armadoTx;
          boton.classList.add("armado");
          anuncio.textContent = armadoTx;
          reloj = setTimeout(desarmar, 4000);
          relojes.add(reloj);
          return;
        }
        desarmar();
        accion();
      }
    });
    const texto = el("p", { class: "aj-tx", id: idTx, text: explicacion });
    return el("div", { class: "aj-borrar" }, texto, boton, anuncio);
  }

  const cuentas = el("p", { class: "hint" });
  function pintarCuentas() {
    cuentas.textContent = "Ahora tienes " + resumenTx({ listas: estado.listas.length, propios: estado.propios.length }) + ", contando las listas del plan.";
  }
  pintarCuentas();

  const borrar = seccion("Borrar datos",
    borrado("Borrar avance del plan",
      "Borra las sesiones y los días marcados del plan, las notas semanales y las semanas extra (vuelve a 4), y descarta la sesión del plan a medias. Las sesiones libres, tus listas, el inicio y el nivel se conservan.",
      () => {
        borrarAvancePlan(estado);
        guardarOAvisar(almacen, "Avance del plan borrado.");
      }),
    borrado("Borrar listas y ejercicios propios",
      "Borra tus listas, tus ejercicios propios, las sesiones libres y la sesión en curso, y restaura las listas del plan como venían. Las sesiones y notas del plan se conservan.",
      () => {
        borrarPropiosYListas(estado, Date.now());
        guardarOAvisar(almacen, "Listas y ejercicios propios borrados.");
        ctx.actualizarIndice();
        lectura++;
        zona.replaceChildren();
        pintarCuentas();
      }),
    cuentas);

  contenedor.append(el("div", { class: "ajustes" }, nivelBloque, inicioBloque, respaldo, borrar,
    el("p", { class: "hint", text: "Tus datos se guardan solo en este navegador y en este dispositivo." })));

  return function limpiar() {
    lectura++;
    relojes.forEach(clearTimeout);
    relojes.clear();
    /* una pregunta abierta se cierra como "no" */
    contenedor.querySelectorAll("dialog[open]").forEach((d) => d.dispatchEvent(new Event("cancel", { cancelable: true })));
  };
}
