import { ART } from "./arte.js";

/* Cronómetro de cuenta atrás reutilizable. No toca el DOM al importarse:
   los elementos se resuelven al abrirlo por primera vez. */

export function segundosDe(d){var m=/(\d+)(?:\s*[–-]\s*(\d+))?\s*(s|min)\b/.exec(d);if(!m)return 0;var n=+(m[2]||m[1]);return m[3]==="min"?n*60:n;}

var E=null;
var T={secs:0,phase:"",end:0,left:0,iv:0,ctx:null,wl:null,last:-1,opener:null,resume:"",o:null};

function fmt(n){var m=Math.floor(n/60),r=n%60;return m+":"+(r<10?"0":"")+r;}
function activo(){return !!(T.o&&T.o.alerta());}
function beep(f,ms,delay){
  if(!activo()||!T.ctx)return;
  try{var o=T.ctx.createOscillator(),g=T.ctx.createGain(),t=T.ctx.currentTime+(delay||0)/1000;
    o.type="sine";o.frequency.value=f;o.connect(g);g.connect(T.ctx.destination);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.4,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+ms/1000);
    o.start(t);o.stop(t+ms/1000+.05);}catch(e){}
}
function buzz(p){if(activo()&&navigator.vibrate){try{navigator.vibrate(p);}catch(e){}}}
function setAlertLabel(){E.alert.textContent="Sonido y vibración: "+(activo()?"activados":"desactivados");}
function wake(){try{if(navigator.wakeLock&&!T.wl){navigator.wakeLock.request("screen").then(function(l){T.wl=l;l.addEventListener("release",function(){T.wl=null;});}).catch(function(){});}}catch(e){}}
function paint(ms){
  var sec=Math.max(0,Math.ceil(ms/1000));
  E.num.textContent=fmt(sec);
  if(T.phase==="prep")E.fill.style.width="0%";
  else E.fill.style.width=(100-Math.min(100,ms/(T.secs*1000)*100))+"%";
  return sec;
}
function startPhase(ph){
  T.phase=ph;T.last=-1;
  var dur=ph==="prep"?5000:T.secs*1000;
  T.end=Date.now()+dur;
  E.el.classList.remove("finished");E.pause.hidden=false;E.pause.textContent="Pausar";
  E.phase.textContent=ph==="prep"?"Prepárate":"En marcha";
  paint(dur);
  clearInterval(T.iv);T.iv=setInterval(tick,200);
}
function tick(){
  if(T.phase==="pause"||T.phase==="done")return;
  var ms=T.end-Date.now(),sec=paint(ms);
  if(sec!==T.last){
    T.last=sec;
    if(ms>0&&sec<=3&&sec>=1)beep(660,120);
  }
  if(ms<=0){
    if(T.phase==="prep"){beep(880,300);buzz(120);startPhase("run");}
    else{
      T.phase="done";clearInterval(T.iv);
      E.el.classList.add("finished");E.phase.textContent="¡Tiempo!";E.num.textContent="0:00";E.fill.style.width="100%";E.pause.hidden=true;
      beep(880,220,0);beep(880,220,320);beep(1175,500,640);buzz([300,150,300,150,600]);
    }
  }
}
/* El cronómetro cubre la pantalla: el contenido y el menú inferior quedan inertes mientras está abierto. */
function bloquear(v){document.querySelectorAll("main, .menu").forEach(function(n){n.inert=v;});}
function cerrar(){
  clearInterval(T.iv);T.phase="";E.el.hidden=true;bloquear(false);document.body.style.overflow="";
  if(T.wl){try{T.wl.release();}catch(e){}T.wl=null;}
  var o=T.opener;if(o&&o.isConnected&&o.focus)o.focus();
}
function enlazar(){
  E={el:document.getElementById("timer"),num:document.getElementById("tNum"),phase:document.getElementById("tPhase"),fill:document.getElementById("tFill"),
     pause:document.getElementById("tPause"),alert:document.getElementById("tAlert"),done:document.getElementById("tDone")};
  document.getElementById("tClose").addEventListener("click",cerrar);
  document.getElementById("tReset").addEventListener("click",function(){startPhase("prep");});
  E.pause.addEventListener("click",function(){
    if(T.phase==="pause"){T.end=Date.now()+T.left;T.phase=T.resume;E.phase.textContent=T.phase==="prep"?"Prepárate":"En marcha";E.pause.textContent="Pausar";T.iv=setInterval(tick,200);}
    else if(T.phase==="prep"||T.phase==="run"){T.left=Math.max(0,T.end-Date.now());T.resume=T.phase;T.phase="pause";clearInterval(T.iv);E.phase.textContent="En pausa";E.pause.textContent="Seguir";}
  });
  E.alert.addEventListener("click",function(){
    var v=!T.o.alerta();T.o.alAlternarAlerta(v);setAlertLabel();
    if(v){beep(660,120);buzz(80);}
  });
  E.done.addEventListener("click",function(){var fin=T.o.alTerminar;cerrar();fin();});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!E.el.hidden)cerrar();});
  document.addEventListener("visibilitychange",function(){if(!E.el.hidden&&document.visibilityState==="visible"){wake();tick();}});
}

/* Cierra el cronómetro si está abierto, sin llamar a alTerminar (p. ej. al cambiar de sección). */
export function cerrarTemporizador(){if(E&&!E.el.hidden)cerrar();}

export function abrirTemporizador(o){
  if(!E)enlazar();
  T.o=o;T.secs=o.segundos;T.opener=o.abridor||null;
  document.getElementById("tName").textContent=o.nombre;
  document.getElementById("tArt").innerHTML=o.arte?ART[o.arte]:"";
  E.el.className="timer "+(o.clase||"");
  try{var AC=window.AudioContext||window.webkitAudioContext;if(AC){T.ctx=T.ctx||new AC();if(T.ctx.resume)T.ctx.resume();}}catch(e){}
  setAlertLabel();
  E.el.hidden=false;bloquear(true);document.body.style.overflow="hidden";
  wake();startPhase("prep");
  E.done.focus();
}
