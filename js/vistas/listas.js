/* Listas: crear, editar y borrar listas propias, elegir sus ejercicios y ordenarlos.
   Las funciones puras de arriba se prueban en Node; la pantalla Hoy puede reutilizarlas. */
import { LUGARES } from "../catalogo.js";
import { ordenarEjercicios } from "../ordenador.js";
import { el, ICONO, abrirHoja, confirmar, guardarOAvisar, grupoOpciones, valoresDe, idUnico } from "./ui.js";
import { plano, filtrar, crearFiltros, ordenar, metaDe, insigniaPropio, LUGAR_TX } from "./biblioteca.js";

export const CATEGORIAS = ["Pierna", "Pecho", "Espalda", "Hombro y brazos", "Cuerpo completo", "Core", "Cardio y movilidad"];
export const SIN_CATEGORIA = "Sin categoría";

/* ---------- funciones puras ---------- */
const texto = (x) => typeof x === "string" ? x.trim() : "";
const idsDe = (lista) => Array.isArray(lista.ejercicios) ? lista.ejercicios : [];
const camposDe = (d) => ({ nombre: texto(d.nombre), categoria: texto(d.categoria), lugar: d.lugar });

/* Errores del formulario: { campo: mensaje }. Vacío si todo vale. */
export function revisarLista(d) {
  const err = {};
  if (!texto(d.nombre)) err.nombre = "Escribe un nombre para la lista.";
  if (!LUGARES.includes(d.lugar)) err.lugar = "Elige dónde se hace.";
  return err;
}

/* datos ya revisados con revisarLista. usados: ids que no se pueden repetir. */
export function crearLista(datos, usados, ahora) {
  const campos = camposDe(datos);
  const base = "l-" + (plano(campos.nombre).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "lista");
  let id = base;
  for (let n = 2; usados.has(id); n++) id = base + "-" + n;
  return { id, ...campos, ejercicios: [], ordenAuto: true, creada: ahora };
}

/* Cambia nombre, categoría y lugar sobre el objeto guardado: no se pierde ningún otro campo. */
export function editarLista(lista, datos) {
  return Object.assign(lista, camposDe(datos));
}

/* Ids que se muestran (y se entrenan): los que existen, en el orden que toca. Devuelve un array nuevo. */
export function ejerciciosVisibles(lista, indice) {
  const ids = idsDe(lista);
  return lista.ordenAuto ? ordenarEjercicios(ids, indice) : ids.filter((id) => indice.has(id));
}

export function agregarEjercicio(lista, id) {
  if (idsDe(lista).includes(id)) return false;
  lista.ejercicios = [...idsDe(lista), id];
  return true;
}

export function quitarDeLista(lista, id) {
  if (!idsDe(lista).includes(id)) return false;
  lista.ejercicios = lista.ejercicios.filter((x) => x !== id);
  return true;
}

/* Sube (delta -1) o baja (+1) un ejercicio partiendo del orden visible; la lista pasa a orden manual.
   Los ids que no están en el índice no cuentan y se quedan en su posición. */
export function moverEjercicio(lista, indice, id, delta) {
  const visibles = ejerciciosVisibles(lista, indice);
  const i = visibles.indexOf(id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= visibles.length) return false;
  [visibles[i], visibles[j]] = [visibles[j], visibles[i]];
  let k = 0;
  lista.ejercicios = idsDe(lista).map((x) => indice.has(x) ? visibles[k++] : x);
  lista.ordenAuto = false;
  return true;
}

export function ordenarAutomatico(lista) { lista.ordenAuto = true; }

/* Borra la lista (mutando estado.listas) y descarta la sesión en curso si era de ella.
   El historial se conserva. */
export function borrarLista(estado, id) {
  const i = estado.listas.findIndex((l) => l.id === id);
  if (i < 0) return false;
  estado.listas.splice(i, 1);
  if (estado.sesionActiva && estado.sesionActiva.listaId === id) estado.sesionActiva = null;
  return true;
}

/* [{categoria, listas}]: sugeridas en su orden, después las propias (alfabético) y al final las que no tienen.
   Igual que el recomendador, no distingue mayúsculas; el título es el de la lista más antigua del grupo. */
export function agruparListas(listas) {
  const grupos = new Map();
  const porCreada = listas.slice().sort((a, b) => (a.creada || 0) - (b.creada || 0));
  for (const l of porCreada) {
    const clave = texto(l.categoria).toLowerCase();
    if (!grupos.has(clave)) grupos.set(clave, { categoria: texto(l.categoria) || SIN_CATEGORIA, listas: [] });
    grupos.get(clave).listas.push(l);
  }
  const sugeridas = CATEGORIAS.map((c) => c.toLowerCase());
  const rango = (clave) => !clave ? sugeridas.length + 1 : sugeridas.includes(clave) ? sugeridas.indexOf(clave) : sugeridas.length;
  return [...grupos.keys()]
    .sort((a, b) => rango(a) - rango(b) || a.localeCompare(b, "es"))
    .map((k) => grupos.get(k));
}

export function nEjercicios(n) { return n + (n === 1 ? " ejercicio" : " ejercicios"); }
export function nombreDe(lista) { return texto(lista.nombre) || "Lista sin nombre"; }

/* ---------- vista ---------- */
export function montar(contenedor, ctx) {
  const { almacen } = ctx;
  const estado = almacen.estado;
  /* hojas abiertas, de la más baja a la más alta */
  const hojas = [];

  function hoja(opciones) {
    const h = abrirHoja({
      ...opciones, dentro: contenedor,
      alCerrar: () => {
        const i = hojas.indexOf(h);
        if (i >= 0) hojas.splice(i, 1);
        if (opciones.alCerrar) opciones.alCerrar();
      }
    });
    hojas.push(h);
    return h;
  }

  const raiz = el("div", { class: "listas" });
  contenedor.append(raiz);

  /* el título de la sección (tabindex -1) recibe el foco sin abrir el teclado del teléfono */
  function enfocarTitulo() {
    const sec = contenedor.closest("[data-vista]");
    const h = sec && sec.querySelector("h1");
    if (h) h.focus({ preventScroll: true });
  }
  function enfocarFila(id) {
    const fila = [...raiz.querySelectorAll("[data-lista]")].find((b) => b.dataset.lista === id);
    if (fila) fila.focus({ preventScroll: true }); else enfocarTitulo();
  }

  /* --- todas las listas --- */
  function pintar() {
    const listas = estado.listas;
    if (!listas.length) {
      raiz.replaceChildren(el("div", { class: "vacio" },
        el("span", { class: "vacio-ico", html: iconoDeSeccion() }),
        el("p", { class: "vacio-tit", text: "Todavía no tienes listas" }),
        el("p", { class: "vacio-tx", text: "Junta ejercicios de casa o gimnasio y la app los ordena por ti." }),
        el("button", { type: "button", class: "cta", text: "Crear mi primera lista", onclick: () => abrirFormulario(null) })));
      return;
    }
    raiz.replaceChildren(
      el("button", { type: "button", class: "cta con-ico", onclick: () => abrirFormulario(null) },
        el("span", { class: "ico", html: ICONO.mas }), "Nueva lista"),
      ...agruparListas(listas).map((g) => {
        const idTit = idUnico("cat");
        return el("section", { class: "bloque", "aria-labelledby": idTit },
          el("h2", { class: "cat-tit", id: idTit, text: g.categoria }),
          el("ul", { class: "filas" }, g.listas.map((l) => el("li", null,
            el("button", { type: "button", class: "fila", "data-lista": l.id, onclick: () => abrirDetalle(l.id) },
              el("span", { class: "fila-tx" },
                el("span", { class: "fila-nom", text: nombreDe(l) }),
                el("span", { class: "fila-meta", text: [LUGAR_TX[l.lugar], nEjercicios(ejerciciosVisibles(l, ctx.indice).length)].filter(Boolean).join(" · ") })),
              el("span", { class: "fila-chev", html: ICONO.flecha }))))));
      }));
  }
  /* el mismo icono que la sección tiene en el menú (marcado fijo de la app) */
  function iconoDeSeccion() {
    const svg = document.querySelector('.menu a[data-ruta="listas"] svg');
    return svg ? svg.outerHTML : ICONO.mas;
  }

  /* --- una lista: sus ejercicios, en orden --- */
  function abrirDetalle(id) {
    const lista = estado.listas.find((l) => l.id === id);
    if (!lista) return;
    let btnAgregar, btnEditar;
    const meta = el("p", { class: "ficha-lugar" });
    const ordenTx = el("p", { class: "orden-tx", tabindex: "-1" });
    const ordenBtn = el("button", {
      type: "button", class: "ghost", text: "Ordenar automáticamente",
      onclick: () => {
        ordenarAutomatico(lista);
        cambiado();
        ordenTx.focus({ preventScroll: true });
        anuncio.textContent = "Ejercicios ordenados automáticamente.";
      }
    });
    const barra = el("div", { class: "orden-barra" }, ordenTx, ordenBtn);
    const items = el("ol", { class: "filas", "aria-label": "Ejercicios de la lista" });
    const vacia = el("div", { class: "vacio compacto" },
      el("p", { class: "vacio-tit", text: "Esta lista está vacía" }),
      el("p", { class: "vacio-tx", text: "Pulsa «Agregar ejercicios» y elige los que quieras de la biblioteca." }));
    const anuncio = el("p", { class: "solo-lector", role: "status", "aria-live": "polite" });

    /* en una microtarea: va después de que la hoja devuelva el foco a quien la abrió, que puede no ser la fila */
    const h = hoja({ titulo: nombreDe(lista), clase: "alta", alCerrar: () => queueMicrotask(() => { if (contenedor.isConnected) enfocarFila(id); }) });
    btnAgregar = el("button", { type: "button", class: "cta con-ico", onclick: () => abrirSelector(lista, pintarDetalle, () => btnAgregar.focus({ preventScroll: true })) },
      el("span", { class: "ico", html: ICONO.mas }), "Agregar ejercicios");
    /* Safari no enfoca los botones al tocarlos: el foco vuelve a su sitio de forma explícita */
    btnEditar = el("button", {
      type: "button", class: "ghost", text: "Editar lista",
      onclick: () => abrirFormulario(lista, () => {
        h.titulo.textContent = nombreDe(lista);
        pintarDetalle();
        btnEditar.focus({ preventScroll: true });
      })
    });
    h.poner(nombreDe(lista), [meta, barra, items, vacia, anuncio], [
      btnAgregar,
      el("div", { class: "fila-btns" },
        btnEditar,
        el("button", { type: "button", class: "ghost peligro", text: "Borrar lista", onclick: () => borrar(lista, h) }))
    ]);
    h.enfocarTitulo();

    function cambiado() {
      guardarOAvisar(almacen);
      pintarDetalle();
      pintar();
    }

    function pintarDetalle() {
      const ids = ejerciciosVisibles(lista, ctx.indice);
      meta.textContent = [texto(lista.categoria) || SIN_CATEGORIA, LUGAR_TX[lista.lugar], nEjercicios(ids.length)].filter(Boolean).join(" · ");
      barra.hidden = ids.length < 2;
      ordenTx.textContent = lista.ordenAuto ? "Orden automático: de movilidad a cardio, con la fuerza en medio." : "Orden hecho a mano.";
      ordenBtn.hidden = !!lista.ordenAuto;
      items.hidden = !ids.length;
      vacia.hidden = !!ids.length;
      items.replaceChildren(...ids.map((ejId, i) => {
        const e = ctx.indice.get(ejId);
        const boton = (accion, icono, etiqueta, apagado, alPulsar) => el("button", {
          type: "button", class: "paso-btn " + accion, "data-accion": accion, "aria-label": etiqueta, title: etiqueta,
          disabled: apagado, html: icono, onclick: alPulsar
        });
        return el("li", { class: "paso", "data-id": ejId },
          el("span", { class: "paso-num", "aria-hidden": "true", text: String(i + 1) }),
          el("span", { class: "fila-tx" },
            el("span", { class: "fila-nom", text: e.nombre }),
            el("span", { class: "fila-meta", text: metaDe(e) })),
          el("span", { class: "paso-mover" },
            boton("subir", ICONO.arriba, "Subir «" + e.nombre + "»", i === 0, () => mover(ejId, -1)),
            boton("bajar", ICONO.abajo, "Bajar «" + e.nombre + "»", i === ids.length - 1, () => mover(ejId, 1))),
          boton("quitar", ICONO.cerrar, "Quitar «" + e.nombre + "» de la lista", false, () => quitar(ejId, i)));
      }));
    }

    const pasoDe = (ejId) => [...items.children].find((li) => li.dataset.id === ejId);

    /* el foco sigue al ejercicio movido; si llegó a un extremo, pasa al otro botón */
    function mover(ejId, delta) {
      if (!moverEjercicio(lista, ctx.indice, ejId, delta)) return;
      cambiado();
      const li = pasoDe(ejId);
      if (!li) return;
      let b = li.querySelector(delta < 0 ? ".subir" : ".bajar");
      if (b.disabled) b = li.querySelector(delta < 0 ? ".bajar" : ".subir");
      b.focus();
      const ids = ejerciciosVisibles(lista, ctx.indice);
      anuncio.textContent = "«" + ctx.indice.get(ejId).nombre + "» ahora es el " + (ids.indexOf(ejId) + 1) + " de " + ids.length + ".";
    }

    function quitar(ejId, i) {
      const nombre = ctx.indice.get(ejId).nombre;
      if (!quitarDeLista(lista, ejId)) return;
      cambiado();
      const sig = items.children[Math.min(i, items.children.length - 1)];
      if (sig) sig.querySelector(".quitar").focus(); else btnAgregar.focus();
      anuncio.textContent = "«" + nombre + "» se quitó de la lista.";
    }

    pintarDetalle();
  }

  /* --- selector de ejercicios: tocar agrega o quita al momento --- */
  function abrirSelector(lista, alCambiarLista, alCerrar) {
    const prefijo = idUnico("sel");
    const filtro = { texto: "", grupo: null, lugar: lista.lugar === "casa" || lista.lugar === "gimnasio" ? lista.lugar : null, equipo: null };
    const todos = () => [...ctx.indice.values()];
    const controles = crearFiltros({ filtro, prefijo, ejercicios: todos, alCambiar: () => pintarResultados() });
    const cuenta = el("p", { class: "resumen-tx", role: "status", "aria-live": "polite" });
    const enLista = el("p", { class: "resumen-tx", role: "status", "aria-live": "polite" });
    const resultados = el("ul", { class: "filas", id: prefijo + "-res", "aria-label": "Ejercicios" });
    const sinResultados = el("div", { class: "vacio compacto" },
      el("p", { class: "vacio-tit", text: "Ningún ejercicio coincide" }),
      el("p", { class: "vacio-tx", text: "Prueba con otra palabra o quita algún filtro." }),
      el("button", { type: "button", class: "ghost", text: "Quitar filtros", onclick: () => { controles.reiniciar(); pintarResultados(); h.enfocarTitulo(); } }));

    const h = hoja({ titulo: "Agregar ejercicios", clase: "alta", alCerrar });
    h.poner("Agregar ejercicios", [controles.nodo, el("div", { class: "resumen" }, cuenta, enLista), resultados, sinResultados],
      [el("button", { type: "button", class: "cta", text: "Listo", onclick: () => h.cerrar() })]);
    h.enfocarTitulo();

    function contar() {
      enLista.textContent = ejerciciosVisibles(lista, ctx.indice).length + " en la lista";
    }
    function marca(dentro) {
      return el("span", { class: "marca", "aria-hidden": "true", html: dentro ? ICONO.hecho : ICONO.mas });
    }
    function pintarResultados() {
      const r = ordenar(filtrar(todos(), filtro));
      cuenta.textContent = nEjercicios(r.length);
      resultados.replaceChildren(...r.map((e) => {
        const dentro = idsDe(lista).includes(e.id);
        const b = el("button", { type: "button", class: "fila elegible", "aria-pressed": String(dentro) },
          el("span", { class: "fila-tx" },
            el("span", { class: "fila-nom", text: e.nombre }),
            el("span", { class: "fila-meta", text: metaDe(e) })),
          e.propio ? insigniaPropio() : null,
          marca(dentro));
        b.addEventListener("click", () => {
          const agregado = !quitarDeLista(lista, e.id) && agregarEjercicio(lista, e.id);
          guardarOAvisar(almacen);
          b.setAttribute("aria-pressed", String(agregado));
          b.querySelector(".marca").replaceWith(marca(agregado));
          contar();
          alCambiarLista();
          pintar();
        });
        return el("li", null, b);
      }));
      resultados.hidden = !r.length;
      sinResultados.hidden = !!r.length;
    }
    contar();
    pintarResultados();
  }

  /* --- crear o editar --- */
  function abrirFormulario(lista, alGuardar) {
    const id = idUnico("lf");
    const v = lista
      ? { nombre: lista.nombre || "", categoria: lista.categoria || "", lugar: lista.lugar }
      : { nombre: "", categoria: "", lugar: estado.ajustes.lugar };
    const titulo = lista ? "Editar lista" : "Nueva lista";

    const nombre = el("input", { type: "text", id: id + "-nombre", value: v.nombre, maxlength: "60", autocomplete: "off", required: true, placeholder: "Por ejemplo, Pierna en casa" });
    const errNombre = el("p", { class: "error-campo", id: id + "-err-nombre", hidden: true });
    const cajaNombre = el("div", { class: "campo" }, el("div", { class: "field" }, el("label", { for: nombre.id, text: "Nombre" }), nombre), errNombre);

    const categoria = el("input", { type: "text", id: id + "-cat", value: v.categoria, maxlength: "40", autocomplete: "off", "aria-describedby": id + "-ay-cat" });
    const sugerencias = grupoOpciones({
      leyenda: "Categorías sugeridas", nombre: id + "-sug", oculta: true,
      opciones: CATEGORIAS.map((c) => ({ valor: c, texto: c })),
      alCambiar: (e) => { categoria.value = e.target.value; }
    });
    function marcarSugerencia() {
      const t = plano(categoria.value.trim());
      sugerencias.querySelectorAll("input").forEach((i) => { i.checked = plano(i.value) === t; });
    }
    categoria.addEventListener("input", marcarSugerencia);
    marcarSugerencia();

    const lugar = grupoOpciones({ leyenda: "Dónde se hace", nombre: id + "-lugar", clase: "segmento", opciones: LUGARES.map((x) => ({ valor: x, texto: x === "ambos" ? "Los dos" : LUGAR_TX[x] })), marcados: [v.lugar] });
    const errLugar = el("p", { class: "error-campo", hidden: true });

    const form = el("form", { class: "formulario", novalidate: true, id: id + "-form" },
      cajaNombre,
      el("div", { class: "campo" },
        el("div", { class: "field" }, el("label", { for: categoria.id, text: "Categoría" }), categoria),
        el("p", { class: "hint", id: id + "-ay-cat", text: "Elige una o escribe la tuya. La app la usa para recomendarte qué toca." }),
        sugerencias),
      el("div", { class: "campo" }, lugar, errLugar));
    form.addEventListener("submit", (e) => { e.preventDefault(); guardar(); });

    const h = hoja({ titulo, clase: "alta" });
    h.poner(titulo, [form], [
      el("button", { type: "submit", class: "cta", form: form.id, text: lista ? "Guardar cambios" : "Crear lista" }),
      el("button", { type: "button", class: "ghost", text: "Cancelar", onclick: () => h.cerrar() })
    ]);
    nombre.focus({ preventScroll: true });

    function guardar() {
      const d = { nombre: nombre.value, categoria: categoria.value, lugar: valoresDe(lugar)[0] };
      const err = revisarLista(d);
      for (const [clave, nodo] of [["nombre", errNombre], ["lugar", errLugar]]) {
        nodo.hidden = !err[clave];
        nodo.textContent = err[clave] || "";
      }
      cajaNombre.classList.toggle("invalido", !!err.nombre);
      if (err.nombre) {
        nombre.setAttribute("aria-invalid", "true");
        nombre.setAttribute("aria-describedby", errNombre.id);
      } else {
        nombre.removeAttribute("aria-invalid");
        nombre.removeAttribute("aria-describedby");
      }
      if (Object.keys(err).length) { (err.nombre ? nombre : lugar.querySelector("input")).focus(); return; }

      if (lista) {
        editarLista(lista, d);
        guardarOAvisar(almacen, "Cambios guardados");
        pintar();
        h.cerrar();
        if (alGuardar) alGuardar();
        return;
      }
      /* tampoco se reutiliza el id de una lista borrada: heredaría su historial */
      const usados = new Set([...estado.listas.map((l) => l.id), ...estado.historial.map((s) => s.listaId)]);
      const nueva = crearLista(d, usados, Date.now());
      estado.listas.push(nueva);
      guardarOAvisar(almacen, "Lista creada");
      pintar();
      h.cerrar();
      abrirDetalle(nueva.id);
    }
  }

  /* --- borrar --- */
  async function borrar(lista, detalle) {
    const textos = ["Sus ejercicios siguen en la biblioteca y el historial se conserva."];
    if (estado.sesionActiva && estado.sesionActiva.listaId === lista.id) textos.push("También se descartará la sesión en curso.");
    textos.push("Esto no se puede deshacer.");
    const ok = await confirmar({ titulo: "¿Borrar «" + nombreDe(lista) + "»?", texto: textos, si: "Borrar lista", peligro: true, dentro: contenedor });
    if (!ok || !contenedor.isConnected) return;
    if (!borrarLista(estado, lista.id)) return;
    guardarOAvisar(almacen, "Lista borrada");
    pintar();
    detalle.cerrar();
    enfocarTitulo();
  }

  pintar();

  return function limpiar() {
    for (const h of hojas.slice().reverse()) h.cerrar();
  };
}
