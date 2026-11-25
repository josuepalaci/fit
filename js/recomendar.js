import { diasEntre, iso, parseIso } from "./fechas.js";

function clave(c){return String(c||"").trim().toLowerCase();}

function ultima(sesiones){
  var u=null;
  sesiones.forEach(function(s){if(u===null||s.fecha>u)u=s.fecha;});
  return u;
}

/* nunca hecha primero; luego la de fecha más antigua; empate por creada */
function elegir(items){
  var mejor=null;
  items.forEach(function(it){
    if(!mejor){mejor=it;return;}
    var a=it.ultima,b=mejor.ultima;
    var antes;
    if(a===null||b===null){antes=(a===null&&b!==null)||(a===null&&b===null&&it.creada<mejor.creada);}
    else if(a!==b){antes=a<b;}
    else{antes=it.creada<mejor.creada;}
    if(antes)mejor=it;
  });
  return mejor;
}

export function recomendar(listas,historial,hoy){
  var grupos={};
  (listas||[]).forEach(function(l){
    if(!l||!l.ejercicios||!l.ejercicios.length)return;
    var k=clave(l.categoria);
    var g=grupos[k]||(grupos[k]={listas:[],primera:l});
    g.listas.push(l);
    if(l.creada<g.primera.creada)g.primera=l;
  });
  var claves=Object.keys(grupos);
  if(!claves.length)return null;
  var hist=historial||[];
  var cats=claves.map(function(k){
    var g=grupos[k];
    return {k:k,g:g,creada:g.primera.creada,ultima:ultima(hist.filter(function(s){return clave(s.categoria)===k;}))};
  });
  var cat=elegir(cats);
  var items=cat.g.listas.map(function(l){
    return {lista:l,creada:l.creada,ultima:ultima(hist.filter(function(s){return clave(s.categoria)===cat.k&&s.listaId===l.id;}))};
  });
  var lista=elegir(items).lista;
  var nombre=cat.g.primera.categoria;
  var dias=cat.ultima===null?null:Math.max(0,diasEntre(cat.ultima,hoy));
  var motivo=dias===null?"Todavía no has hecho "+nombre:dias===0?"Hoy ya hiciste "+nombre:dias===1?"Hace 1 día que no haces "+nombre:"Hace "+dias+" días que no haces "+nombre;
  return {lista:lista,categoria:nombre,diasDesde:dias,motivo:motivo};
}

export function historialConPlan(historial,days,start,tipoDe){
  var out=(historial||[]).slice();
  var base=parseIso(start);
  Object.keys(days||{}).map(Number).sort(function(a,b){return a-b;}).forEach(function(i){
    if(!days[i]||!days[i].done)return;
    var t=tipoDe(i),cat;
    if(t==="fuerza")cat="Cuerpo completo";
    else if(t==="camina"||t==="movil")cat="Cardio y movilidad";
    else return;
    var d=new Date(base.getFullYear(),base.getMonth(),base.getDate()+i);
    out.push({fecha:iso(d),listaId:null,categoria:cat,lugar:"casa",hechos:[],origen:"plan"});
  });
  return out;
}
