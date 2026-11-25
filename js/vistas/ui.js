/* Piezas de interfaz compartidas por las vistas. Todo el texto entra con textContent:
   nunca se interpreta como HTML lo que escribe el usuario ni lo que llega de un archivo importado.
   No toca el DOM al importarse (las pruebas de Node cargan módulos que dependen de este). */

/* el("button", {class:"ghost", type:"button", onclick:fn, "aria-label":"…"}, "texto", nodo, …)
   - text: pone textContent; html: SOLO para marcado fijo de la app (iconos SVG propios), nunca para datos
   - on*: escuchadores; booleanos true/false ponen o quitan el atributo; null/undefined se ignoran */
export function el(tag, attrs, ...hijos) {
  const n = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v === null || v === undefined || v === false) continue;
    if (k === "text") n.textContent = v;
    else if (k === "html") n.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else if (k === "value" || k === "checked") n[k] = v;
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  for (const h of hijos.flat()) {
    if (h === null || h === undefined || h === false) continue;
    n.append(h instanceof Node ? h : document.createTextNode(String(h)));
  }
  return n;
}

/* Iconos de la interfaz (marcado fijo). */
export const ICONO = {
  cerrar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  buscar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/></svg>',
  mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  flecha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  atras: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  abajo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  arriba: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
  hecho: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
};

let ultimoId = 0;
export function idUnico(base) { ultimoId++; return (base || "u") + "-" + ultimoId; }

/* Hoja (diálogo modal): abajo en el teléfono, centrada en pantallas anchas.
   <dialog>.showModal() atrapa el foco y cierra con Escape; al cerrar se devuelve el foco a quien la abrió.
   opciones: { titulo, clase, dentro (dónde se inserta; por defecto body), enfocar: () => Element, alCerrar }
   Devuelve { dialog, cuerpo, pie, titulo(h2), poner(titulo, nodosCuerpo, nodosPie), cerrar() } */
export function abrirHoja(opciones) {
  const o = opciones || {};
  const previo = document.activeElement;
  const idTit = idUnico("hoja-tit");
  const h2 = el("h2", { id: idTit, tabindex: "-1" });
  const cuerpo = el("div", { class: "hoja-cuerpo" });
  const pie = el("div", { class: "hoja-pie" });
  const dialog = el("dialog", { class: "hoja" + (o.clase ? " " + o.clase : ""), "aria-labelledby": idTit },
    el("div", { class: "hoja-cab" }, h2,
      el("button", { type: "button", class: "hbtn hoja-cerrar", "aria-label": "Cerrar", html: ICONO.cerrar, onclick: () => cerrar() })),
    cuerpo, pie);
  let cerrada = false;
  function cerrar() {
    if (cerrada) return;
    cerrada = true;
    if (dialog.open) dialog.close();
    dialog.remove();
    if (o.alCerrar) o.alCerrar();
    if (previo && previo.isConnected && typeof previo.focus === "function") previo.focus({ preventScroll: true });
  }
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); cerrar(); });
  /* tocar el fondo oscuro también cierra (el clic cae en el propio <dialog>, fuera de su caja) */
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) cerrar();
  });
  function poner(titulo, nodosCuerpo, nodosPie) {
    h2.textContent = titulo;
    cuerpo.replaceChildren(...(nodosCuerpo || []).filter(Boolean));
    pie.replaceChildren(...(nodosPie || []).filter(Boolean));
    pie.hidden = !pie.childNodes.length;
    cuerpo.scrollTop = 0;
  }
  poner(o.titulo || "", [], []);
  (o.dentro || document.body).append(dialog);
  dialog.showModal();
  const foco = o.enfocar && o.enfocar();
  (foco || h2).focus({ preventScroll: true });
  return { dialog, cuerpo, pie, titulo: h2, poner, cerrar, enfocarTitulo: () => h2.focus({ preventScroll: true }), get abierta() { return !cerrada; } };
}

/* Pregunta de confirmación. Resuelve true solo si se pulsa el botón de aceptar.
   El foco empieza en "Cancelar" para que Enter no borre nada por accidente. */
export function confirmar({ titulo, texto, si = "Aceptar", no = "Cancelar", peligro = false, dentro }) {
  return new Promise((resolver) => {
    let respuesta = false;
    let btnNo;
    const h = abrirHoja({
      titulo, clase: "confirmar", dentro,
      enfocar: () => btnNo,
      alCerrar: () => resolver(respuesta)
    });
    btnNo = el("button", { type: "button", class: "ghost", text: no, onclick: () => h.cerrar() });
    const btnSi = el("button", { type: "button", class: peligro ? "cta peligro" : "cta", text: si, onclick: () => { respuesta = true; h.cerrar(); } });
    h.poner(titulo, (Array.isArray(texto) ? texto : [texto]).filter(Boolean).map((t) => el("p", { text: t })), [btnSi, btnNo]);
    btnNo.focus({ preventScroll: true });
  });
}

/* Aviso breve. Usa la capa superior (popover) para quedar visible incluso sobre una hoja abierta. */
let avisoEl = null, avisoT = 0;
export function avisar(msg) {
  if (!avisoEl) {
    avisoEl = el("div", { class: "toast flotante", role: "status", "aria-live": "polite" });
    if (typeof avisoEl.showPopover === "function") avisoEl.setAttribute("popover", "manual");
    else avisoEl.hidden = true;
    document.body.append(avisoEl);
  }
  avisoEl.textContent = msg;
  avisoEl.classList.toggle("arriba", !!document.querySelector("dialog[open]"));
  if (avisoEl.hasAttribute("popover")) {
    try { avisoEl.hidePopover(); } catch (e) { /* no estaba abierto */ }
    avisoEl.showPopover();
  } else avisoEl.hidden = false;
  clearTimeout(avisoT);
  avisoT = setTimeout(() => {
    if (avisoEl.hasAttribute("popover")) { try { avisoEl.hidePopover(); } catch (e) { /* ya cerrado */ } }
    else avisoEl.hidden = true;
  }, 3500);
}

/* Guarda y avisa si el navegador no lo permitió. Devuelve lo que devolvió almacen.guardar(). */
export function guardarOAvisar(almacen, exito) {
  const ok = almacen.guardar();
  if (!ok) avisar("No se pudo guardar el cambio en este dispositivo. Se perderá al cerrar la app.");
  else if (exito) avisar(exito);
  return ok;
}

/* Grupo de opciones con aspecto de botones (radio o checkbox). Accesible con teclado de forma nativa.
   opciones: [{valor, texto}]; tipo: "radio" | "checkbox"; clase: "segmento" | "chips" …
   Devuelve un <fieldset>; leerlo con valoresDe(fieldset). */
export function grupoOpciones({ leyenda, nombre, tipo = "radio", opciones, marcados = [], clase = "chips", alCambiar, oculta = false }) {
  const fs = el("fieldset", { class: "grupo-op " + clase },
    el("legend", { class: oculta ? "solo-lector" : "leyenda", text: leyenda }));
  const caja = el("div", { class: "grupo-op-in" });
  for (const op of opciones) {
    caja.append(el("label", { class: "chip" },
      el("input", { type: tipo, name: nombre, value: op.valor, checked: marcados.includes(op.valor), onchange: alCambiar }),
      el("span", { text: op.texto })));
  }
  fs.append(caja);
  return fs;
}
export function valoresDe(contenedor) {
  return [...contenedor.querySelectorAll("input:checked")].map((i) => i.value);
}

/* <select> con flecha propia. opciones: [{valor, texto}] */
export function selector({ etiqueta, id, opciones, valor, alCambiar, oculta = false }) {
  const sel = el("select", { id, onchange: alCambiar });
  for (const op of opciones) sel.append(el("option", { value: op.valor, text: op.texto }));
  sel.value = valor ?? "";
  return el("div", { class: "field" },
    el("label", { for: id, class: oculta ? "solo-lector" : null, text: etiqueta }),
    el("span", { class: "sel-caja" }, sel, el("span", { class: "sel-ico", html: ICONO.abajo })));
}
