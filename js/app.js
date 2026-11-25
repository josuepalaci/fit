import { initPlan } from "./plan.js";
import { crearAlmacen } from "./estado.js";
import { iso, mondayOf } from "./fechas.js";
import { indexar } from "./catalogo.js";
import { abrirTemporizador, cerrarTemporizador } from "./temporizador.js";
import { rutaDe, hashDe, RUTA_INICIAL } from "./rutas.js";

/* ---------- almacén único: lo comparten el plan y todas las vistas ---------- */
var almacen=crearAlmacen((function(){try{return localStorage;}catch(e){return {getItem:function(){throw e;},setItem:function(){throw e;}};}})(),iso(mondayOf(new Date())));
initPlan(almacen);

/* ---------- vistas ----------
   Contrato de cada módulo de js/vistas/*.js:
     export function montar(contenedor, ctx) { ...; return function limpiar(){...}; }
   `contenedor` es un elemento nuevo dentro de .vista-cuerpo, creado en cada montaje y retirado al salir.
   ctx = { almacen, indice, catalogo, ir(ruta), hoy(), abrirTemporizador, actualizarIndice(), estadoCatalogo }
   Para conectar una vista nueva basta con poner `cargar: function(){return import("./vistas/x.js");}`.
   `catalogo: true` hace que la vista espere al catálogo y muestre el error con "Reintentar" si no carga. */
var VISTAS={
  hoy:{titulo:"Hoy",catalogo:true,cargar:function(){return import("./vistas/hoy.js");},pronto:"Aquí verás qué lista te toca hoy, con los ejercicios ordenados y listos para empezar.",alPlan:true},
  listas:{titulo:"Listas",catalogo:true,cargar:function(){return import("./vistas/listas.js");},pronto:"Aquí crearás tus listas de ejercicios, con su categoría y lugar."},
  biblioteca:{titulo:"Biblioteca",catalogo:true,cargar:function(){return import("./vistas/biblioteca.js");},pronto:"Aquí podrás buscar y filtrar los ejercicios de casa y gimnasio, y crear los tuyos."},
  plan:{titulo:"Plan de 4 semanas"},
  ajustes:{titulo:"Ajustes",catalogo:false,cargar:null,pronto:"Aquí podrás exportar, importar y borrar tus datos."}
};

/* ---------- catálogo ---------- */
var cat={estado:"cargando",lista:[]};
var indice=new Map();
/* Reconstruye el índice en el mismo Map (las referencias guardadas siguen valiendo). Llamar tras cambiar estado.propios. */
function actualizarIndice(){
  var n=indexar(cat.lista,almacen.estado.propios);
  indice.clear();n.forEach(function(v,k){indice.set(k,v);});
  return indice;
}
actualizarIndice();
function cargarCatalogo(){
  cat.estado="cargando";
  return fetch("data/ejercicios.json")
    .then(function(r){if(!r.ok)throw new Error(r.status);return r.json();})
    .then(function(d){if(!d||!Array.isArray(d.ejercicios))throw new Error("formato");cat.lista=d.ejercicios;cat.estado="listo";})
    .catch(function(){cat.estado="error";})
    .then(function(){
      actualizarIndice();
      if(actual&&VISTAS[actual].catalogo){desmontar();pintar(actual);}
    });
}

/* ---------- router ---------- */
var acciones=document.getElementById("acciones");
var menuLinks=[].slice.call(document.querySelectorAll(".menu a[data-ruta]"));
var gearBtn=document.getElementById("gearBtn");
var actual=null,limpiar=null,turno=0;

function seccion(r){return document.getElementById("vista-"+r);}
function contexto(){
  return {
    almacen:almacen,indice:indice,catalogo:cat.lista,estadoCatalogo:cat.estado,
    ir:function(ruta){var h=hashDe(ruta);if(location.hash===h){cerrarTemporizador();desmontar();pintar(actual);}else location.hash=h;},
    hoy:function(){return iso(new Date());},
    abrirTemporizador:abrirTemporizador,
    actualizarIndice:actualizarIndice
  };
}
function desmontar(){
  turno++;
  if(limpiar){try{limpiar();}catch(e){console.error(e);}}
  limpiar=null;
  if(actual&&actual!=="plan"){var c=seccion(actual).querySelector(".vista-cuerpo");if(c)c.innerHTML="";}
}
function icono(r){var a=document.querySelector('.menu a[data-ruta="'+r+'"] svg')||(r==="ajustes"&&gearBtn.querySelector("svg"));return a?a.outerHTML:"";}
function estadoVacio(cuerpo,r){
  var v=VISTAS[r];
  cuerpo.innerHTML='<div class="vacio"><span class="vacio-ico">'+icono(r)+'</span><p class="vacio-tit">Próximamente</p><p class="vacio-tx">'+v.pronto+'</p>'+
    (v.alPlan?'<a class="ghost enlace" href="#/plan">Ir al plan de 4 semanas</a>':"")+'</div>';
}
function estadoError(cuerpo,r,msg){
  cuerpo.innerHTML='<div class="aviso" role="alert"><p class="aviso-tit">'+msg+'</p><p class="aviso-tx">Revisa tu conexión e inténtalo de nuevo. El plan de 4 semanas sigue disponible sin esto.</p><button type="button" class="ghost" data-reintentar>Reintentar</button></div>';
  cuerpo.querySelector("[data-reintentar]").addEventListener("click",function(){
    if(VISTAS[r].catalogo&&cat.estado!=="listo"){estadoCargando(cuerpo);cargarCatalogo();}
    else{desmontar();pintar(r);}
  });
}
function estadoCargando(cuerpo){cuerpo.innerHTML='<p class="cargando" role="status">Cargando ejercicios…</p>';}
function pintar(r){
  if(r==="plan")return;
  var v=VISTAS[r],t=turno,cuerpo=document.createElement("div");
  cuerpo.className="vista-raiz";
  var caja=seccion(r).querySelector(".vista-cuerpo");caja.innerHTML="";caja.appendChild(cuerpo);
  if(v.catalogo&&cat.estado==="cargando"){estadoCargando(cuerpo);return;}
  if(v.catalogo&&cat.estado==="error"){estadoError(cuerpo,r,"No se pudo cargar la biblioteca de ejercicios.");return;}
  if(!v.cargar){estadoVacio(cuerpo,r);return;}
  v.cargar().then(function(m){
    if(t!==turno)return;
    var fin=m.montar(cuerpo,contexto());
    limpiar=typeof fin==="function"?fin:null;
  }).catch(function(e){console.error(e);if(t===turno&&cuerpo.isConnected)estadoError(cuerpo,r,"No se pudo abrir esta sección.");});
}
function mostrar(enfocar){
  var r=rutaDe(location.hash);
  cerrarTemporizador();
  if(!r){history.replaceState(null,"",location.pathname+location.search+hashDe(RUTA_INICIAL));r=RUTA_INICIAL;}
  desmontar();
  actual=r;
  document.querySelectorAll("[data-vista]").forEach(function(s){s.hidden=s.dataset.vista!==r;});
  menuLinks.forEach(function(a){if(a.dataset.ruta===r)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
  if(r==="ajustes")gearBtn.setAttribute("aria-current","page");else gearBtn.removeAttribute("aria-current");
  var sec=seccion(r);
  sec.querySelector(".top-row").appendChild(acciones);
  document.title=(r==="plan"?document.getElementById("title").textContent:VISTAS[r].titulo)+" · Rutina en casa";
  pintar(r);
  if(enfocar){
    window.scrollTo(0,0);
    var h=sec.querySelector("h1");if(h)h.focus({preventScroll:true});
  }
}
window.addEventListener("hashchange",function(){mostrar(true);});
/* tocar la sección en la que ya estás vuelve al principio */
document.querySelector(".menu").addEventListener("click",function(e){
  var a=e.target.closest("a[data-ruta]");if(!a||a.dataset.ruta!==actual)return;
  e.preventDefault();
  var reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion:reduce)").matches;
  window.scrollTo({top:0,behavior:reduce?"auto":"smooth"});
});
mostrar(false);
cargarCatalogo();

/* ---------- actualizar ---------- */
var toastEl=document.getElementById("toast"),toastT;
function toast(msg){toastEl.textContent=msg;toastEl.hidden=false;clearTimeout(toastT);toastT=setTimeout(function(){toastEl.hidden=true;},3500);}
var APP_FILES=["./","index.html","manifest.webmanifest","fonts/bricolage.woff2","fonts/figtree.woff2","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png","js/app.js","js/plan.js","js/arte.js","js/fechas.js","js/estado.js","js/temporizador.js","js/catalogo.js","js/ordenador.js","js/adaptar.js","js/recomendar.js","js/importar.js","js/rutas.js","js/vistas/ui.js","js/vistas/biblioteca.js","js/vistas/listas.js","js/vistas/hoy.js","data/ejercicios.json"];
var refreshBtn=document.getElementById("refreshBtn");
refreshBtn.addEventListener("click",function(){
  if(refreshBtn.classList.contains("busy"))return;
  if(navigator.onLine===false){toast("Sin internet: no se puede actualizar ahora.");return;}
  refreshBtn.classList.add("busy");
  /* 1) comprobar que hay conexión y traer archivos frescos, saltando la caché del navegador */
  Promise.all(APP_FILES.map(function(f){return fetch(f,{cache:"reload"}).then(function(r){if(!r.ok)throw new Error(f);});}))
  .then(function(){
    /* 2) solo si todo bajó bien, borrar la copia guardada y recargar. El avance (localStorage) no se toca */
    return (navigator.serviceWorker?navigator.serviceWorker.getRegistrations():Promise.resolve([])).then(function(rs){return Promise.all(rs.map(function(r){return r.unregister();}));})
      .then(function(){return window.caches?caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k);}));}):null;});
  })
  .then(function(){toast("Actualizada. Recargando…");setTimeout(function(){location.reload();},400);})
  .catch(function(){refreshBtn.classList.remove("busy");toast("No se pudo actualizar. Revisa tu conexión e inténtalo de nuevo.");});
});

/* ---------- sin internet ---------- */
if(navigator.storage&&navigator.storage.persist){navigator.storage.persist().catch(function(){});}
if("serviceWorker" in navigator){
  var off=document.getElementById("offMsg");
  navigator.serviceWorker.register("sw.js").then(function(){return navigator.serviceWorker.ready;}).then(function(){
    off.textContent="Lista para usarse sin internet. Para tenerla como app, usa Compartir › Añadir a pantalla de inicio.";
  }).catch(function(){off.textContent="Este navegador no puede guardarla para uso sin internet.";});
}
