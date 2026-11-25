import { initPlan } from "./plan.js";

initPlan();

/* ---------- actualizar ---------- */
var toastEl=document.getElementById("toast"),toastT;
function toast(msg){toastEl.textContent=msg;toastEl.hidden=false;clearTimeout(toastT);toastT=setTimeout(function(){toastEl.hidden=true;},3500);}
var APP_FILES=["./","index.html","manifest.webmanifest","fonts/bricolage.woff2","fonts/figtree.woff2","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png","js/app.js","js/plan.js","js/arte.js","js/fechas.js","js/estado.js","js/temporizador.js","js/catalogo.js","js/ordenador.js","js/adaptar.js","js/recomendar.js","js/importar.js","data/ejercicios.json"];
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
