import { ART } from "./arte.js";
import { iso, parseIso, mondayOf } from "./fechas.js";

export function initPlan(){
"use strict";

/* ---------- contenido del plan ---------- */
var HABITOS=["Cumple el horario elegido, aunque hagas la versión mínima.","Prepara la silla y la ropa la noche anterior.","Registra cada sesión y cómo te sentiste.","Elige los días y horarios que continuarás el próximo mes."];
var NOMBRES=["Adaptación","Repetición","Construcción","Consolidación"];
function mkWeeks(f,walk,extra){
  var out=f.map(function(t,i){return {name:NOMBRES[i],fuerza:t,walk:walk[i],habito:HABITOS[i]};});
  out.push({name:"Mantenimiento",fuerza:extra,walk:walk[3],habito:"Sigue con tus días y horarios. Revisa cada semana qué ajustar."});
  return out;
}
var LEVELS={
 principiante:{
  name:"Principiante",
  desc:"Empezar o retomar con suavidad. Ejercicios de apoyo, una o dos vueltas y esfuerzo de 3 a 5 sobre 10.",
  weeks:mkWeeks([
    "Una sola vuelta. Movimientos lentos y cómodos.",
    "Una vuelta. Si acabas cómodo, añade 1–2 repeticiones por ejercicio.",
    "Añade una segunda vuelta solo si te recuperas bien y el esfuerzo sigue en 5/10 o menos.",
    "Mantén una o dos vueltas. Prioriza buena técnica, no velocidad."],
    ["8–10 min","10–12 min","12–15 min","15–20 min si lo toleras"],
    "Mantén una o dos vueltas. Si te recuperas bien, añade 1–2 repeticiones, sin pasar de 5/10 de esfuerzo."),
  effort:"Lo ideal es quedarte entre 3 y 5.", walkNote:"Esfuerzo 3–5 de 10: puedes hablar en frases.",
  walkName:"Camina o marcha a ritmo cómodo", walkTip:"En casa, pasillo o patio. También puedes salir si el clima lo permite.",
  rest:"Descansa 45–90 s entre ejercicios.", fuerzaDur:"12–20 min", movDur:"5–10 min",
  warm:[
    {n:"Marcha suave",d:"60 s",t:"Camina en el sitio sin levantar demasiado las rodillas."},
    {n:"Hombros",d:"30 s",t:"Círculos suaves hacia delante y atrás."},
    {n:"Tobillos y caderas",d:"60 s",t:"Alterna elevaciones de talones y pequeños movimientos de cadera."},
    {n:"Sentarse y levantarse",d:"5 rep. lentas",t:"Desde una silla alta, solo si no duele."}],
  A:[
    {a:"silla",n:"Sentarse y levantarse de una silla",d:"6–10 rep.",t:"Silla firme contra la pared. Inclina un poco el tronco, levántate y vuelve despacio. Apóyate con las manos si hace falta."},
    {a:"pared",n:"Flexiones contra la pared",d:"6–10 rep.",t:"Manos a la altura del pecho. Acerca el pecho a la pared y empuja sin arquear la espalda."},
    {a:"puente",n:"Puente de glúteos",d:"8–12 rep.",t:"Boca arriba, rodillas flexionadas. Eleva la pelvis sin forzar la zona lumbar."},
    {a:"talones",n:"Elevación de talones",d:"8–12 rep.",t:"De pie detrás de la silla, sube y baja los talones lentamente."}],
  B:[
    {a:"marcha",n:"Marcha sentado o de pie",d:"30–45 s",t:"Eleva los pies alternadamente a ritmo cómodo. Sujétate a una silla si lo necesitas."},
    {a:"bisagra",n:"Bisagra de cadera",d:"8–10 rep.",t:"Manos en las caderas. Lleva la cadera hacia atrás con la espalda larga y vuelve a erguirte."},
    {a:"birddog",n:"Bird-dog simplificado",d:"5 por lado",t:"A cuatro apoyos, desliza una pierna hacia atrás sin arquear la espalda. Alterna lados."},
    {a:"pared",n:"Flexión contra la pared",d:"6–10 rep.",t:"Misma técnica que en la rutina A."}],
  mov:[
    {a:"movil",n:"Círculos de hombros",d:"30 s",t:"Suaves, hacia delante y atrás."},
    {a:"talones",n:"Tobillos y caderas",d:"60 s",t:"Elevaciones de talones y pequeños movimientos de cadera."},
    {a:"marcha",n:"Marcha suave",d:"2–3 min",t:"En el sitio, sin levantar demasiado las rodillas."}]
 },
 intermedio:{
  name:"Intermedio",
  desc:"Ya te mueves con regularidad. Menos apoyo, dos o tres vueltas, caminata más larga y esfuerzo de 4 a 6 sobre 10.",
  weeks:mkWeeks([
    "Dos vueltas. Descansa 45 s entre ejercicios y controla la bajada.",
    "Dos vueltas. Añade 1–2 repeticiones por ejercicio si acabas con margen.",
    "Tres vueltas solo si te recuperas bien. Si no, quédate en dos y sube las repeticiones.",
    "Dos o tres vueltas. Baja en 3 segundos y busca la mejor técnica."],
    ["15–20 min","20–25 min","25–30 min","30 min"],
    "Dos o tres vueltas. Sube repeticiones o pausas antes de añadir más vueltas, sin pasar de 6/10 de esfuerzo."),
  effort:"Lo ideal es quedarte entre 4 y 6.", walkNote:"Esfuerzo 4–6 de 10: puedes hablar, pero en frases cortas.",
  walkName:"Camina a paso ligero", walkTip:"Alterna 3 min a paso ligero con 1 min más suave. En casa, patio o en la calle.",
  rest:"Descansa 30–60 s entre ejercicios.", fuerzaDur:"20–30 min", movDur:"8–12 min",
  warm:[
    {n:"Marcha con rodillas arriba",d:"90 s",t:"Sube las rodillas a la altura de la cadera y balancea los brazos."},
    {n:"Hombros",d:"30 s",t:"Círculos amplios hacia delante y atrás."},
    {n:"Cadera y tobillos",d:"60 s",t:"Círculos de cadera y elevaciones de talones."},
    {n:"Sentadillas lentas",d:"6 rep.",t:"Sin peso, bajando en 3 segundos."}],
  A:[
    {a:"silla",n:"Sentadilla a la silla, sin manos",d:"10–15 rep.",t:"Brazos cruzados al pecho. Toca la silla sin dejarte caer y sube. Baja en 3 segundos."},
    {a:"inclinada",n:"Flexiones inclinadas",d:"6–10 rep.",t:"Manos en una mesa o sofá firme. Cuerpo en línea recta, baja el pecho al borde y empuja."},
    {a:"puente",n:"Puente de glúteos con pausa",d:"10–15 rep.",t:"Sube la pelvis y mantén 2 segundos arriba. Baja con control."},
    {a:"zancada",n:"Zancada atrás con apoyo",d:"6–10 por pierna",t:"Una mano en una silla. Da un paso atrás, baja la rodilla sin tocar el suelo y vuelve."}],
  B:[
    {a:"marcha",n:"Elevación de rodillas de pie",d:"30–45 s",t:"Sube las rodillas a buen ritmo, sin saltar. Brazos activos."},
    {a:"bisagra",n:"Bisagra de cadera con peso",d:"10–12 rep.",t:"Sostén una mochila con libros pegada al pecho. Cadera atrás, espalda larga, y vuelve a erguirte."},
    {a:"birddog",n:"Bird-dog con pausa",d:"8 por lado",t:"Estira brazo y pierna contrarios, mantén 2 segundos sin mover la cadera. Alterna."},
    {a:"plancha",n:"Plancha apoyando las rodillas",d:"20–30 s",t:"Antebrazos en el suelo, cuerpo recto de rodillas a cabeza. Respira sin aguantar el aire."}],
  mov:[
    {a:"movil",n:"Círculos de hombros",d:"45 s",t:"Amplios y lentos, hacia delante y atrás."},
    {a:"talones",n:"Cadera y tobillos",d:"90 s",t:"Círculos de cadera y elevaciones de talones."},
    {a:"marcha",n:"Marcha con rodillas arriba",d:"3–4 min",t:"A ritmo cómodo, brazos sueltos."}]
 },
 experto:{
  name:"Experto",
  desc:"Entrenas con constancia y buena técnica. Ejercicios más exigentes, tres vueltas, caminata rápida o trote suave y esfuerzo de 5 a 7 sobre 10.",
  weeks:mkWeeks([
    "Tres vueltas. Descansa 30–45 s entre ejercicios y baja en 3 segundos.",
    "Tres vueltas. Añade 2 repeticiones por ejercicio o 5 segundos de pausa.",
    "Tres o cuatro vueltas. Solo sube a cuatro si la técnica no se deteriora.",
    "Semana de descarga: dos vueltas con la mejor técnica para recuperar y consolidar."],
    ["25–30 min","30–35 min","35–40 min","30 min"],
    "Tres vueltas. Cada dos semanas sube repeticiones o carga y alterna una semana de descarga. Esfuerzo hasta 7/10."),
  effort:"Lo ideal es quedarte entre 5 y 7.", walkNote:"Esfuerzo 5–7 de 10: respiras fuerte y solo dices frases cortas.",
  walkName:"Camina rápido o trota suave", walkTip:"Intervalos: 1 min rápido (o trote suave) y 2 min a paso cómodo. Si trotas, empieza con 30 s.",
  rest:"Descansa 30–45 s entre ejercicios.", fuerzaDur:"25–35 min", movDur:"10–15 min",
  warm:[
    {n:"Marcha con rodillas arriba",d:"2 min",t:"Sube el ritmo poco a poco hasta sentir calor."},
    {n:"Hombros y espalda alta",d:"60 s",t:"Círculos amplios y apertura de brazos."},
    {n:"Cadera y tobillos",d:"90 s",t:"Círculos de cadera, elevaciones de talones y sentadilla asistida."},
    {n:"Sentadillas lentas",d:"8 rep.",t:"Bajando en 3 segundos, sin peso."}],
  A:[
    {a:"silla",n:"Sentadilla con peso",d:"10–15 rep.",t:"Mochila con libros contra el pecho. Baja en 3 segundos hasta tocar la silla y sube con fuerza."},
    {a:"flexion",n:"Flexiones en el suelo",d:"8–15 rep.",t:"Manos bajo los hombros, cuerpo en línea. Si no llegas, apoya las rodillas en las últimas repeticiones."},
    {a:"puente",n:"Puente a una pierna",d:"8–12 por lado",t:"Una pierna estirada y la otra apoyada. Sube la pelvis sin girarla y baja con control."},
    {a:"zancada",n:"Zancadas alternas",d:"8–12 por pierna",t:"Paso largo, rodilla trasera cerca del suelo, tronco erguido. Empuja con el talón delantero."}],
  B:[
    {a:"bisagra",n:"Peso muerto rumano con mochila",d:"10–15 rep.",t:"Mochila cerca de las piernas. Cadera atrás, espalda neutra, baja hasta media espinilla y sube."},
    {a:"plancha",n:"Plancha",d:"30–45 s",t:"Antebrazos y puntas de los pies. Glúteos y abdomen firmes, cuerpo recto."},
    {a:"birddog",n:"Bird-dog con codo a rodilla",d:"8 por lado",t:"Estira brazo y pierna contrarios y junta codo y rodilla bajo el cuerpo. Sin balancear la cadera."},
    {a:"bisagra",n:"Remo inclinado con mochila",d:"10–12 rep.",t:"Torso inclinado con espalda larga. Lleva la mochila hacia la cintura juntando los omóplatos."}],
  mov:[
    {a:"movil",n:"Movilidad de hombros y espalda alta",d:"60 s",t:"Círculos amplios y apertura de brazos."},
    {a:"talones",n:"Cadera y tobillos",d:"90 s",t:"Sentadilla profunda asistida, apoyado en una silla, y elevaciones de talones."},
    {a:"marcha",n:"Marcha o trote suave",d:"4–5 min",t:"Ritmo cómodo para soltar las piernas."}]
 }
};
function LV(){return LEVELS[state.level]||LEVELS.principiante;}
function wk(w){var L=LV().weeks;return w<4?L[w]:L[4];}
var DOW=["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
var MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
var PREGUNTAS=["¿Qué día y horario me resultó más fácil?","¿Qué ejercicio se sintió más cómodo y cuál debo adaptar?","¿Mi energía se mantuvo, mejoró o empeoró?","¿Qué obstáculo apareció y cómo lo hago más fácil la próxima semana?"];

function plan(i){
  var L=LV(),w=Math.floor(i/7), d=i%7, W=wk(w);
  var walkSteps=[
    {a:"camina",n:L.walkName,d:W.walk,t:L.walkTip},
    {a:"movil",n:"Vuelta a la calma",d:"2–3 min",t:"Baja el ritmo y respira con calma. Sin estiramientos dolorosos."}
  ];
  switch(d){
    case 0: return {type:"fuerza",tag:"Fza A",art:"silla",title:"Rutina de fuerza A",dur:L.fuerzaDur,note:W.fuerza,warm:true,steps:L.A,rest:L.rest};
    case 3: return {type:"fuerza",tag:"Fza B",art:"bisagra",title:"Rutina de fuerza B",dur:L.fuerzaDur,note:W.fuerza,warm:true,steps:L.B,rest:L.rest};
    case 1: case 4: return {type:"camina",tag:"Camina",art:"camina",title:"Caminata o marcha suave",dur:W.walk,note:L.walkNote,steps:walkSteps};
    case 2: return {type:"movil",tag:"Movil.",art:"movil",title:"Movilidad o descanso",dur:L.movDur,note:"Día suave. Si prefieres descansar, márcalo como hecho igual.",steps:L.mov};
    case 5:
      if(w>=2) return {type:"camina",tag:"Opc.",art:"camina",title:w===3?"Tercera caminata de la semana":"Caminata extra (opcional)",dur:W.walk,note:w===3?"Esta semana la meta son 3 días de caminata, si lo toleras.":"Esta semana puedes hacer 2 o 3 días de caminata.",steps:walkSteps};
      return {type:"movil",tag:"Opc.",art:"camina",title:"Paseo agradable o movilidad",dur:"10–20 min, opcional",note:"Elige lo que te apetezca. Es opcional.",steps:[{a:"camina",n:"Paseo tranquilo",d:"10–20 min",t:"A ritmo de conversación."},{a:"movil",n:"O movilidad suave",d:"5–10 min",t:"Hombros, tobillos, caderas y marcha en el sitio."}]};
    default: return {type:"descanso",tag:"Desc.",art:"descanso",title:"Descanso",dur:"Sin sesión",note:"Descansar también es parte del plan.",steps:[],review:true};
  }
}

/* ---------- estado ---------- */
var KEY="rutina4sem.v1";
var storeOK=true;
function load(){
  try{var raw=localStorage.getItem(KEY);if(raw){var o=JSON.parse(raw);if(o&&typeof o==="object"){o.days=o.days||{};o.notes=o.notes||{};o.weeks=Math.max(4,Math.min(52,+o.weeks||4));if(!LEVELS[o.level])o.level="principiante";if(typeof o.alert!=="boolean")o.alert=true;if(!parseIso(o.start))o.start=iso(mondayOf(new Date()));return o;}}}
  catch(e){storeOK=false;}
  return {start:iso(mondayOf(new Date())),days:{},notes:{},weeks:4,level:"principiante",alert:true};
}
function save(){
  try{localStorage.setItem(KEY,JSON.stringify(state));storeOK=true;}catch(e){storeOK=false;}
  document.getElementById("storeMsg").textContent=storeOK?"El avance se guarda solo en este navegador y en este dispositivo.":"Este navegador no permite guardar. El avance se perderá al cerrar la página.";
}
var state=load();
function total(){return state.weeks*7;}
function day(i){return state.days[i]||(state.days[i]={});}
function dateOf(i){var d=parseIso(state.start);d.setDate(d.getDate()+i);return d;}
function todayIndex(){var s=parseIso(state.start),t=new Date();t=new Date(t.getFullYear(),t.getMonth(),t.getDate());var n=Math.round((t-s)/864e5);return n>=0&&n<total()?n:-1;}
function firstPending(){for(var i=0;i<total();i++){if(!(state.days[i]&&state.days[i].done))return i;}return total()-1;}
var sel=todayIndex()>=0?todayIndex():firstPending();
var page=Math.floor(sel/28);

/* ---------- calendario ---------- */
var weeksEl=document.getElementById("weeks");
weeksEl.style.cssText="display:flex;flex-direction:column;gap:12px";
function renderCal(){
  var ti=todayIndex(),html="",done=0;
  for(var j=0;j<total();j++){if(state.days[j]&&state.days[j].done)done++;}
  var w0=page*4,w1=Math.min(state.weeks,w0+4);
  for(var w=w0;w<w1;w++){
    var cnt=0,cells="";
    for(var d=0;d<7;d++){
      var i=w*7+d,p=plan(i),st=state.days[i]||{},dt=dateOf(i);
      if(st.done)cnt++;
      cells+='<button type="button" class="day t-'+p.type+(st.done?" done":"")+(i===sel?" sel":"")+(i===ti?" today":"")+'" data-i="'+i+'" aria-pressed="'+(i===sel)+'" aria-label="'+DOW[d]+" "+dt.getDate()+" de "+MES[dt.getMonth()]+", "+p.title+(st.done?", hecho":"")+(i===ti?", hoy":"")+'"><span class="num">'+dt.getDate()+'</span><span class="tag">'+p.tag+'</span></button>';
    }
    html+='<div class="week"><div class="week-head"><span>Semana '+(w+1)+" · "+wk(w).name+'</span><span>'+cnt+'/7</span></div><div class="week-grid">'+cells+'</div></div>';
  }
  weeksEl.innerHTML=html;
  document.getElementById("doneN").textContent=done;
  var T=state.weeks*7,all=done===T;
  document.getElementById("totalN").textContent=T;
  document.getElementById("title").textContent="Plan de "+state.weeks+" semanas";
  document.getElementById("barFill").style.width=(done/T*100)+"%";
  var bar=document.getElementById("bar");bar.setAttribute("aria-valuenow",done);bar.setAttribute("aria-valuemax",T);
  var pages=Math.ceil(state.weeks/4);
  document.getElementById("pager").hidden=pages<2;
  document.getElementById("pageLbl").textContent="Semanas "+(w0+1)+"–"+w1;
  document.getElementById("prevBtn").disabled=page===0;
  document.getElementById("nextBtn").disabled=page>=pages-1;
  var more=document.getElementById("moreBtn");
  more.hidden=!all;
  if(all&&state.weeks<52)more.textContent="¡Completaste las "+state.weeks+" semanas! Seguir 4 semanas más";
  else if(all)more.hidden=true;
}
weeksEl.addEventListener("click",function(e){
  var b=e.target.closest(".day");if(!b)return;
  sel=+b.dataset.i;renderCal();renderSheet();
  var reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion:reduce)").matches;
  sheet.scrollIntoView({behavior:reduce?"auto":"smooth",block:"start"});
});

/* ---------- ficha del día ---------- */
var sheet=document.getElementById("sheet");
function secsOf(d){var m=/(\d+)(?:\s*[–-]\s*(\d+))?\s*(s|min)\b/.exec(d);if(!m)return 0;var n=+(m[2]||m[1]);return m[3]==="min"?n*60:n;}
function stepBtn(id,s,on,small){
  var secs=secsOf(s.d);
  return '<li class="stepwrap'+(on?" on":"")+'"><button type="button" class="step'+(small?" small":"")+'" data-step="'+id+'" aria-pressed="'+on+'">'+
    (small?"":'<span class="ico">'+ART[s.a]+'</span>')+
    '<span class="txt"><span class="name">'+s.n+'</span><span class="dose">'+s.d+'</span><span class="tip">'+s.t+'</span></span><span class="box"></span></button>'+
    (secs?'<button type="button" class="timer-btn" data-timer="'+id+'" data-secs="'+secs+'" data-name="'+s.n.replace(/"/g,"&quot;")+'" data-art="'+(small?"":s.a)+'" aria-label="Cronómetro de '+s.d+': '+s.n.replace(/"/g,"&quot;")+'">'+'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>'+'</button>':"")+
    '</li>';
}
function scale(kind,max,val){
  var h='<div class="scale s'+max+'">';
  for(var v=1;v<=max;v++)h+='<button type="button" data-'+kind+'="'+v+'" aria-pressed="'+(val===v)+'" aria-label="'+v+" de "+max+'">'+v+'</button>';
  return h+'</div>';
}
function renderSheet(){
  var i=sel,w=Math.floor(i/7),d=i%7,p=plan(i),st=state.days[i]||{},steps=st.steps||{},dt=dateOf(i);
  sheet.className="sheet t-"+p.type;
  var h='<div class="sheet-head"><div class="hero">'+ART[p.art]+'</div><div><p class="when">'+DOW[d]+" "+dt.getDate()+" "+MES[dt.getMonth()]+" · Semana "+(w+1)+'</p><h2>'+p.title+'</h2><p class="dur">'+p.dur+'</p></div></div>';
  h+='<div class="note"><b>Esta semana</b>'+p.note+'</div>';
  if(st.min){
    h+='<div class="block"><h3>Versión mínima · 5 min</h3><ul class="steps">'+
      stepBtn("m0",{a:"marcha",n:"Marcha suave",d:"1 min",t:"Despacio."},!!steps.m0)+
      stepBtn("m1",{a:"silla",n:"Sentarte y levantarte de una silla",d:"5 veces",t:"Sin prisa."},!!steps.m1)+
      stepBtn("m2",{a:"pared",n:"Flexiones contra la pared",d:"5 rep.",t:"Sin arquear la espalda."},!!steps.m2)+
      stepBtn("m3",{a:"marcha",n:"Marcha suave",d:"1 min",t:"Si incluso esto es demasiado, descansa sin culpa."},!!steps.m3)+
      '</ul></div>';
  }else{
    if(p.warm){
      h+='<div class="block"><h3>Calentamiento · 3–4 min</h3><ul class="steps">';
      LV().warm.forEach(function(s,k){h+=stepBtn("w"+k,s,!!steps["w"+k],true);});
      h+='</ul></div>';
    }
    if(p.steps.length){
      h+='<div class="block"><h3>'+(p.type==="fuerza"?"Ejercicios":"Qué hacer")+'</h3><ul class="steps">';
      p.steps.forEach(function(s,k){h+=stepBtn("s"+k,s,!!steps["s"+k]);});
      h+='</ul>'+(p.rest?'<p class="hint">'+p.rest+'</p>':"")+'</div>';
    }
  }
  if(p.review){
    h+='<div class="block"><h3>Repaso de la semana '+(w+1)+'</h3><ul class="plain">'+PREGUNTAS.map(function(q){return "<li>"+q+"</li>";}).join("")+'</ul><label class="hint" for="weekNote">Tus notas</label><textarea id="weekNote" placeholder="Escribe aquí lo que notaste esta semana"></textarea></div>';
    h+='<div class="note"><b>Meta de hábito</b>'+wk(w).habito+'</div>';
  }else{
    h+='<button type="button" class="ghost" data-min aria-pressed="'+!!st.min+'">'+(st.min?"Volver a la sesión completa":"Poca energía hoy: ver versión mínima de 5 min")+'</button>';
    h+='<div class="block"><h3>Energía antes</h3>'+scale("energy",5,st.energy)+'<p class="hint">1 muy baja · 5 muy alta</p></div>';
    h+='<div class="block"><h3>Esfuerzo</h3>'+scale("effort",10,st.effort)+'<p class="hint">'+LV().effort+'</p></div>';
  }
  h+='<button type="button" class="cta'+(st.done?" is-done":"")+'" data-done>'+(st.done?"Hecho. Tocar para desmarcar":(p.type==="descanso"?"Marcar descanso cumplido":"Marcar día como hecho"))+'</button>';
  sheet.innerHTML=h;
  var ta=document.getElementById("weekNote");
  if(ta){ta.value=state.notes[w]||"";ta.addEventListener("input",function(){state.notes[w]=ta.value;save();});}
}
sheet.addEventListener("click",function(e){
  var tb=e.target.closest("[data-timer]");if(tb){openTimer(tb);return;}
  var b=e.target.closest("button");if(!b)return;
  var st=day(sel);
  if(b.dataset.step){st.steps=st.steps||{};if(st.steps[b.dataset.step])delete st.steps[b.dataset.step];else st.steps[b.dataset.step]=1;}
  else if(b.dataset.energy){var v=+b.dataset.energy;st.energy=st.energy===v?undefined:v;}
  else if(b.dataset.effort){var x=+b.dataset.effort;st.effort=st.effort===x?undefined:x;}
  else if("min" in b.dataset){st.min=!st.min;}
  else if("done" in b.dataset){st.done=!st.done;}
  else return;
  save();renderCal();renderSheet();renderLevel();
});

document.getElementById("prevBtn").addEventListener("click",function(){if(page>0){page--;renderCal();}});
document.getElementById("nextBtn").addEventListener("click",function(){if(page<Math.ceil(state.weeks/4)-1){page++;renderCal();}});
document.getElementById("moreBtn").addEventListener("click",function(){
  var first=total();state.weeks+=4;save();sel=first;page=Math.floor(first/28);renderCal();renderSheet();
  sheet.scrollIntoView({behavior:"smooth",block:"start"});
});

/* ---------- cronómetro ---------- */
var tEl=document.getElementById("timer"),tNum=document.getElementById("tNum"),tPhase=document.getElementById("tPhase"),tFill=document.getElementById("tFill"),
    tPause=document.getElementById("tPause"),tAlert=document.getElementById("tAlert");
var T={id:null,secs:0,phase:"",end:0,left:0,iv:0,ctx:null,wl:null,last:-1,opener:null};
function fmt(n){var m=Math.floor(n/60),r=n%60;return m+":"+(r<10?"0":"")+r;}
function beep(f,ms,delay){
  if(!state.alert||!T.ctx)return;
  try{var o=T.ctx.createOscillator(),g=T.ctx.createGain(),t=T.ctx.currentTime+(delay||0)/1000;
    o.type="sine";o.frequency.value=f;o.connect(g);g.connect(T.ctx.destination);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.4,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+ms/1000);
    o.start(t);o.stop(t+ms/1000+.05);}catch(e){}
}
function buzz(p){if(state.alert&&navigator.vibrate){try{navigator.vibrate(p);}catch(e){}}}
function setAlertLabel(){tAlert.textContent="Sonido y vibración: "+(state.alert?"activados":"desactivados");}
function wake(){try{if(navigator.wakeLock&&!T.wl){navigator.wakeLock.request("screen").then(function(l){T.wl=l;l.addEventListener("release",function(){T.wl=null;});}).catch(function(){});}}catch(e){}}
function paint(ms){
  var sec=Math.max(0,Math.ceil(ms/1000));
  tNum.textContent=fmt(sec);
  if(T.phase==="prep")tFill.style.width="0%";
  else tFill.style.width=(100-Math.min(100,ms/(T.secs*1000)*100))+"%";
  return sec;
}
function startPhase(ph){
  T.phase=ph;T.last=-1;
  var dur=ph==="prep"?5000:T.secs*1000;
  T.end=Date.now()+dur;
  tEl.classList.remove("finished");tPause.hidden=false;tPause.textContent="Pausar";
  tPhase.textContent=ph==="prep"?"Prepárate":"En marcha";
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
      tEl.classList.add("finished");tPhase.textContent="¡Tiempo!";tNum.textContent="0:00";tFill.style.width="100%";tPause.hidden=true;
      beep(880,220,0);beep(880,220,320);beep(1175,500,640);buzz([300,150,300,150,600]);
    }
  }
}
function openTimer(btn){
  T.id=btn.dataset.timer;T.secs=+btn.dataset.secs;T.opener=btn;
  document.getElementById("tName").textContent=btn.dataset.name;
  document.getElementById("tArt").innerHTML=btn.dataset.art?ART[btn.dataset.art]:"";
  tEl.className="timer "+sheet.className.replace("sheet","").trim();
  try{var AC=window.AudioContext||window.webkitAudioContext;if(AC){T.ctx=T.ctx||new AC();if(T.ctx.resume)T.ctx.resume();}}catch(e){}
  setAlertLabel();
  tEl.hidden=false;document.querySelector("main").inert=true;document.body.style.overflow="hidden";
  wake();startPhase("prep");
  document.getElementById("tDone").focus();
}
function closeTimer(){
  clearInterval(T.iv);T.phase="";tEl.hidden=true;document.querySelector("main").inert=false;document.body.style.overflow="";
  if(T.wl){try{T.wl.release();}catch(e){}T.wl=null;}
  var o=T.opener&&document.querySelector('[data-timer="'+T.id+'"]');(o||sheet).focus&&(o||sheet).focus();
}
document.getElementById("tClose").addEventListener("click",closeTimer);
document.getElementById("tReset").addEventListener("click",function(){startPhase("prep");});
tPause.addEventListener("click",function(){
  if(T.phase==="pause"){T.end=Date.now()+T.left;T.phase=T.resume;tPhase.textContent=T.phase==="prep"?"Prepárate":"En marcha";tPause.textContent="Pausar";T.iv=setInterval(tick,200);}
  else if(T.phase==="prep"||T.phase==="run"){T.left=Math.max(0,T.end-Date.now());T.resume=T.phase;T.phase="pause";clearInterval(T.iv);tPhase.textContent="En pausa";tPause.textContent="Seguir";}
});
tAlert.addEventListener("click",function(){state.alert=!state.alert;save();setAlertLabel();if(state.alert){beep(660,120);buzz(80);}});
document.getElementById("tDone").addEventListener("click",function(){
  var st=day(sel);st.steps=st.steps||{};st.steps[T.id]=1;save();
  closeTimer();renderCal();renderSheet();renderLevel();
});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!tEl.hidden)closeTimer();});
document.addEventListener("visibilitychange",function(){if(!tEl.hidden){if(document.visibilityState==="visible"){wake();tick();}}});

/* ---------- nivel ---------- */
var LKEYS=["principiante","intermedio","experto"];
function suggestion(){
  var rec=[];
  for(var i=0;i<total();i++){var st=state.days[i];if(st&&st.done&&st.effort&&plan(i).type!=="descanso")rec.push(st.effort);}
  rec=rec.slice(-6);
  if(rec.length<4)return "";
  var avg=rec.reduce(function(a,b){return a+b;},0)/rec.length,k=LKEYS.indexOf(state.level),m=avg.toFixed(1).replace(".",",");
  if(avg<=3&&k<2)return "Tus últimas "+rec.length+" sesiones tuvieron un esfuerzo medio de "+m+" sobre 10. Se sienten fáciles: considera subir a "+LEVELS[LKEYS[k+1]].name+".";
  if(avg>=8&&k>0)return "Tus últimas "+rec.length+" sesiones tuvieron un esfuerzo medio de "+m+" sobre 10. Es mucho: considera bajar a "+LEVELS[LKEYS[k-1]].name+".";
  return "";
}
function renderLevel(){
  var L=LV(),tip=suggestion(),h="";
  LKEYS.forEach(function(k){h+='<button type="button" data-level="'+k+'" aria-pressed="'+(k===state.level)+'">'+LEVELS[k].name+'</button>';});
  document.getElementById("levelBtns").innerHTML=h;
  document.getElementById("levelSum").textContent="Nivel: "+L.name+(tip?" · hay una sugerencia":"");
  document.getElementById("levelDesc").textContent=L.desc;
  var t=document.getElementById("levelTip");t.hidden=!tip;t.textContent=tip;
}
document.getElementById("levelBtns").addEventListener("click",function(e){
  var b=e.target.closest("button");if(!b||!b.dataset.level)return;
  state.level=b.dataset.level;save();renderCal();renderSheet();renderLevel();
});

/* ---------- ajustes ---------- */
var startInput=document.getElementById("startDate");
startInput.value=state.start;
startInput.addEventListener("change",function(){
  var d=parseIso(startInput.value);if(!d){startInput.value=state.start;return;}
  state.start=iso(mondayOf(d));startInput.value=state.start;save();
  if(todayIndex()>=0){sel=todayIndex();page=Math.floor(sel/28);}
  renderCal();renderSheet();
});
var resetBtn=document.getElementById("resetBtn"),armed=false,armT;
resetBtn.addEventListener("click",function(){
  if(!armed){armed=true;resetBtn.textContent="¿Seguro? Toca otra vez para borrar";armT=setTimeout(function(){armed=false;resetBtn.textContent="Borrar todo el avance";},4000);return;}
  clearTimeout(armT);armed=false;resetBtn.textContent="Borrar todo el avance";
  state.days={};state.notes={};state.weeks=4;sel=firstPending();page=0;save();renderCal();renderSheet();
});

renderCal();renderSheet();renderLevel();save();
}
