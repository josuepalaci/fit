/* Exportar e importar el respaldo (versión 2: listas, ejercicios propios, todo el historial y el avance
   del plan; se aceptan también archivos versión 1). Sin DOM; nunca muta lo que recibe. */
import { MUSCULOS, TIPOS, LUGARES, MEDIDAS, PATRONES } from "./catalogo.js";
import { iso, parseIso } from "./fechas.js";
import { identificarSesiones } from "./estado.js";
import { LISTAS_PLAN, listaPlanOriginal } from "./semilla.js";

function esObjeto(x){return !!x&&typeof x==="object"&&!Array.isArray(x);}
function copiar(x){return JSON.parse(JSON.stringify(x));}
function iguales(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
  var ka=Object.keys(a);
  return ka.length===Object.keys(b).length&&ka.every(function(k){return Object.prototype.hasOwnProperty.call(b,k)&&iguales(a[k],b[k]);});
}

var NIVELES=["principiante","intermedio","experto"];
var IDS_PLAN=new Set(LISTAS_PLAN.map(function(l){return l.id;}));
/* claves que nunca se aceptan: al copiarlas o asignarlas cambiarían el prototipo */
var PROHIBIDAS=new Set(["__proto__","constructor","prototype"]);

/* Las sesiones salen con id único, completa y total, por la misma regla que normalizarEstado. */
function sesionesParaExportar(historial){
  var h=copiar((historial||[]).filter(function(s){return esObjeto(s)&&s.fecha!=null&&s.fecha!=="";}));
  identificarSesiones(h);
  h.forEach(function(s){if(!Number.isFinite(s.total))s.total=Array.isArray(s.hechos)?s.hechos.length:0;});
  return h;
}
function soloDe(obj,vale){
  var r={};
  if(esObjeto(obj))Object.keys(obj).forEach(function(k){if(!PROHIBIDAS.has(k)&&vale(obj[k]))r[k]=obj[k];});
  return r;
}

export function exportar(estado,hoy){
  var w=Math.round(+estado.weeks);
  return copiar({
    app:"rutina",version:2,exportado:hoy,
    listas:estado.listas||[],
    propios:estado.propios||[],
    historial:sesionesParaExportar(estado.historial),
    days:soloDe(estado.days,esObjeto),
    notes:soloDe(estado.notes,texto),
    /* la fecha tal como la entiende la app (parseIso), escrita siempre como AAAA-MM-DD */
    start:parseIso(estado.start)?iso(parseIso(estado.start)):estado.start,
    weeks:Number.isFinite(w)?Math.max(4,Math.min(52,w)):4,
    level:NIVELES.indexOf(estado.level)>=0?estado.level:"principiante"
  });
}

var texto=function(x){return typeof x==="string";};
var lleno=function(x){return texto(x)&&x.trim()!=="";};
var textos=function(x){return Array.isArray(x)&&x.every(texto);};
var en=function(vocab){return function(x){return vocab.indexOf(x)>=0;};};
var opcional=function(regla){return function(x){return x===undefined||regla(x);};};
var entero=function(min,max){return function(x){return Number.isInteger(x)&&x>=min&&x<=max;};};
var booleano=function(x){return typeof x==="boolean";};
var lugarSesion=en(["casa","gimnasio"]);
var idSeguro=function(x){return lleno(x)&&!PROHIBIDAS.has(x);};
function fechaReal(x){return texto(x)&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&iso(parseIso(x))===x;}
/* objeto simple cuyas claves no tocan el prototipo y cuyos valores cumplen vale */
function mapaDe(vale){
  return function(x){
    return esObjeto(x)&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).every(function(k){return !PROHIBIDAS.has(k)&&vale(x[k]);});
  };
}

var LISTA={
  id:idSeguro,nombre:texto,categoria:texto,lugar:en(LUGARES),ejercicios:textos,
  ordenAuto:booleano,creada:Number.isFinite,
  /* "plan" solo en las seis listas del plan, y esas siempre lo llevan */
  grupo:function(x,l){return IDS_PLAN.has(l.id)?x==="plan":x===undefined;},
  fijados:opcional(textos),dosis:opcional(mapaDe(lleno))
};
var PROPIO={
  id:idSeguro,nombre:lleno,
  musculos:function(m){
    return esObjeto(m)&&en(MUSCULOS)(m.principal)&&Array.isArray(m.secundarios)&&m.secundarios.every(en(MUSCULOS));
  },
  tipo:en(TIPOS),lugar:en(LUGARES),patron:en(PATRONES),medida:en(MEDIDAS),
  equipo:textos,equivalentes:textos,dosis:lleno,instrucciones:texto,
  arte:opcional(texto),familia:opcional(texto),nivel:opcional(entero(1,3))
};
var SESION_V1={
  fecha:fechaReal,listaId:function(x){return x===null||texto(x);},categoria:texto,
  lugar:lugarSesion,hechos:textos,origen:en(["lista"])
};
var SESION_V2=Object.assign({},SESION_V1,{
  id:idSeguro,total:function(x){return Number.isInteger(x)&&x>=0;},completa:booleano,origen:en(["lista","plan"]),
  nivel:opcional(en(NIVELES)),energia:opcional(Number.isFinite),esfuerzo:opcional(Number.isFinite),
  minima:opcional(booleano),prueba:opcional(booleano),heredada:opcional(booleano),
  rutina:opcional(function(r){return esObjeto(r)&&entero(0,Infinity)(r.semana)&&entero(0,6)(r.slot);})
});

function reglas(version){
  return {
    listas:{nombre:"La lista",invalido:"no es válida",campos:LISTA},
    propios:{nombre:"El ejercicio propio",invalido:"no es válido",campos:PROPIO},
    historial:{nombre:"La entrada del historial",invalido:"no es válida",campos:version===2?SESION_V2:SESION_V1}
  };
}
var AVANCE={
  days:mapaDe(function(d){return mapaDe(function(){return true;})(d);}),
  notes:mapaDe(texto),start:fechaReal,weeks:entero(4,52),level:en(NIVELES)
};

/* true si en algún nivel hay una clave que tocaría el prototipo (recorrido sin recursión) */
function tieneProhibidas(obj){
  var pila=[obj];
  while(pila.length){
    var x=pila.pop();
    if(!x||typeof x!=="object")continue;
    var ks=Object.keys(x);
    for(var i=0;i<ks.length;i++){
      if(PROHIBIDAS.has(ks[i]))return true;
      pila.push(x[ks[i]]);
    }
  }
  return false;
}

/* null si todas las entradas valen; si no, qué está mal en la primera que falla */
function revisar(entradas,regla){
  for(var i=0;i<entradas.length;i++){
    var e=entradas[i],quien=regla.nombre+" "+(i+1);
    if(!esObjeto(e))return quien+" "+regla.invalido+": no es un objeto.";
    var campo=Object.keys(regla.campos).find(function(k){return !regla.campos[k](e[k],e);});
    if(campo)return quien+" "+regla.invalido+": revisa el campo «"+campo+"».";
  }
  return null;
}

export function validarArchivo(obj){
  function mal(error){return {ok:false,error:error};}
  if(!esObjeto(obj)||obj.app!=="rutina")return mal("El archivo no es una copia de Rutina.");
  if(obj.version!==1&&obj.version!==2)return mal("La versión del archivo no es compatible.");
  var datos={version:obj.version},rs=reglas(obj.version);
  for(var k in rs){
    if(!Array.isArray(obj[k]))return mal("El archivo está dañado: falta la sección «"+k+"».");
    var error=revisar(obj[k],rs[k]);
    if(error)return mal(error);
    datos[k]=obj[k];
  }
  var plan=new Set();
  for(var i=0;i<obj.listas.length;i++){
    var id=obj.listas[i].id;
    if(!IDS_PLAN.has(id))continue;
    if(plan.has(id))return mal("La lista "+(i+1)+" no es válida: repite una lista del plan.");
    plan.add(id);
  }
  if(obj.version===2){
    for(var a in AVANCE){
      if(!AVANCE[a](obj[a]))return mal("El archivo está dañado: revisa «"+a+"».");
      datos[a]=obj[a];
    }
  }
  if(tieneProhibidas(obj))return mal("El archivo está dañado: tiene datos no permitidos.");
  return {ok:true,datos:datos};
}

function remapear(ids,mapa){
  return ids.map(function(id){return mapa.has(id)?mapa.get(id):id;});
}

function sin(item,campo){
  var c=Object.assign({},item);
  delete c.id;
  if(campo)delete c[campo];
  return c;
}

/* "u-a" y "u-a-2", "u-a-3"…, con el id exacto primero */
function esDeFamilia(id,base){
  return id===base||(id.indexOf(base+"-")===0&&/^\d+$/.test(id.slice(base.length+1)));
}

/* Añade los entrantes a los existentes. Si ya hay base o base-N con el mismo contenido, se
   reutiliza; si no, un id ocupado o reservado pasa a base-2, base-3… mapa lleva cada id del
   archivo a su id final. refs es el campo (opcional) con ids de otros entrantes: se compara
   ya remapeado. */
function unir(existentes,entrantes,reservados,refs){
  var posiciones=[];
  var items=entrantes.filter(function(e,i){
    var unico=entrantes.findIndex(function(o){return iguales(o,e);})===i;
    if(unico)posiciones.push(i);
    return unico;
  });
  var primero=new Map();
  items.forEach(function(it,i){if(!primero.has(it.id))primero.set(it.id,i);});
  var candidatos=items.map(function(it){
    return existentes.filter(function(e){
      return !reservados.has(e.id)&&esDeFamilia(e.id,it.id)&&iguales(sin(e,refs),sin(it,refs));
    }).sort(function(a,b){return (b.id===it.id)-(a.id===it.id);});
  });

  /* supone que el entrante i es e y arrastra lo que eso exige a los que referencia */
  function encaja(i,e,asignados){
    asignados.set(i,e);
    if(!refs)return true;
    var mias=items[i][refs],suyas=e[refs]||[];
    return mias.length===suyas.length&&mias.every(function(r,k){
      var j=primero.get(r);
      if(j===undefined)return r===suyas[k];
      if(asignados.has(j))return asignados.get(j).id===suyas[k];
      var otro=candidatos[j].find(function(c){return c.id===suyas[k];});
      return !!otro&&encaja(j,otro,asignados);
    });
  }
  var reutilizados=new Map();
  items.forEach(function(it,i){
    if(reutilizados.has(i))return;
    candidatos[i].some(function(e){
      var prueba=new Map(reutilizados);
      if(!encaja(i,e,prueba))return false;
      reutilizados=prueba;
      return true;
    });
  });

  var ocupados=new Set(existentes.map(function(e){return e.id;}));
  var mapa=new Map(),nuevos=[],lugares=[];
  items.forEach(function(it,i){
    var base=it.id,id=base;
    if(reutilizados.has(i))id=reutilizados.get(i).id;
    else{
      var libre=function(x){return !reservados.has(x)&&!ocupados.has(x);};
      if(!libre(base)){
        var n=2;
        /* tampoco se toma un id que use otra entrada del archivo */
        while(!libre(base+"-"+n)||primero.has(base+"-"+n))n++;
        id=base+"-"+n;
      }
      ocupados.add(id);
      var nuevo=copiar(it);
      nuevo.id=id;
      nuevos.push(nuevo);
      lugares.push(posiciones[i]);
    }
    if(!mapa.has(base))mapa.set(base,id);
  });
  return {todos:existentes.concat(nuevos),nuevos:nuevos,mapa:mapa,lugares:lugares};
}

/* La lista con sus ids de ejercicio (ejercicios, fijados y claves de dosis) ya remapeados. */
function remapearLista(l,mapa){
  var c=Object.assign({},l,{ejercicios:remapear(l.ejercicios,mapa)});
  if(Array.isArray(l.fijados))c.fijados=remapear(l.fijados,mapa);
  if(esObjeto(l.dosis)){
    c.dosis={};
    Object.keys(l.dosis).forEach(function(k){c.dosis[mapa.has(k)?mapa.get(k):k]=l.dosis[k];});
  }
  return c;
}

/* Propios y listas del archivo unidos a los previos. Las listas del plan nunca se renombran: con
   plan:"local" se conservan las previas (y solo se agrega la del archivo si falta); con plan:"archivo"
   se toman las del archivo, en su lugar, y las que falten se restauran originales. */
function importar(datos,idsCatalogo,previos,plan){
  var propios=unir(previos.propios,datos.propios,idsCatalogo,"equivalentes");
  /* los equivalentes se remapean cuando ya se conocen todos los ids nuevos */
  propios.nuevos.forEach(function(p){p.equivalentes=remapear(p.equivalentes,propios.mapa);});
  var entrantes=datos.listas.map(function(l){return remapearLista(l,propios.mapa);});
  var delPlan=[],posPlan=[],otras=[];
  entrantes.forEach(function(l,i){
    if(IDS_PLAN.has(l.id)){delPlan.push(copiar(l));posPlan.push(i);}
    else otras.push(l);
  });
  var listas=unir(previos.listas,otras,IDS_PLAN,null);
  var todas;
  if(plan==="archivo"){
    /* el orden del archivo: cada lista en la posición de la que viene */
    var conLugar=delPlan.map(function(l,k){return [posPlan[k],l];});
    var lugarOtra=[];
    otras.forEach(function(l,k){lugarOtra.push(entrantes.indexOf(l));});
    listas.nuevos.forEach(function(l,k){conLugar.push([lugarOtra[listas.lugares[k]],l]);});
    todas=previos.listas.concat(conLugar.sort(function(a,b){return a[0]-b[0];}).map(function(x){return x[1];}));
    var ids=new Set(todas.map(function(l){return l.id;}));
    LISTAS_PLAN.forEach(function(l){if(!ids.has(l.id))todas.push(listaPlanOriginal(l.id,0));});
  }else{
    var hay=new Set(listas.todos.map(function(l){return l.id;}));
    todas=listas.todos.concat(delPlan.filter(function(l){return !hay.has(l.id);}));
  }
  var historial=datos.historial.map(function(s){
    var c=copiar(s);
    if(listas.mapa.has(c.listaId))c.listaId=listas.mapa.get(c.listaId);
    return c;
  });
  return {propios:propios.todos,listas:todas,historial:historial};
}

var AVANCE_CLAVES=["days","notes","start","weeks","level"];

/* Los ejercicios propios que usan esas listas (ejercicios, fijados o claves de dosis), y los equivalentes
   propios de estos, en su orden. */
function propiosUsados(propios,listas){
  var ids=new Set();
  listas.forEach(function(l){
    [].concat(l.ejercicios||[],l.fijados||[],Object.keys(l.dosis||{})).forEach(function(id){ids.add(id);});
  });
  /* un Set recorre también lo que se le añade mientras tanto */
  ids.forEach(function(id){
    propios.forEach(function(p){if(p.id===id)(p.equivalentes||[]).forEach(function(q){ids.add(q);});});
  });
  return propios.filter(function(p){return ids.has(p.id);});
}

/* Versión 2: todo lo del archivo. Versión 1: solo listas, propios e historial; se conservan las listas
   y las sesiones del plan locales, los ejercicios propios que esas listas usan y el avance. Si el archivo
   trae otro ejercicio con el id de uno conservado, el del archivo cambia de id, como al combinar. */
export function reemplazar(estado,datos,idsCatalogo){
  var v2=datos.version===2;
  var previas=v2?[]:copiar((estado.listas||[]).filter(function(l){return IDS_PLAN.has(l.id);}));
  var propios=v2?[]:copiar(propiosUsados(estado.propios||[],previas));
  var r=importar(datos,idsCatalogo,{propios:propios,listas:previas},v2?"archivo":"local");
  var delPlan=v2?[]:copiar((estado.historial||[]).filter(function(s){return s.origen==="plan";}));
  r.historial=identificarSesiones(delPlan.concat(r.historial));
  var avance={};
  if(v2)AVANCE_CLAVES.forEach(function(k){avance[k]=copiar(datos[k]);});
  return Object.assign({},estado,r,avance);
}

/* Agrega lo del archivo sin duplicar: las listas del plan locales se conservan, el historial se une por
   id (versión 1: por fecha y lista), días y notas completan solo las claves que falten, e inicio,
   semanas y nivel quedan los locales. Combinar dos veces da lo mismo que una. */
export function combinar(estado,datos,idsCatalogo){
  var r=importar(datos,idsCatalogo,{propios:estado.propios||[],listas:estado.listas||[]},"local");
  /* v2 compara con las sesiones locales en la forma en que se exportan, así el propio respaldo no duplica */
  var base=datos.version===2?sesionesParaExportar(estado.historial):(estado.historial||[]).slice();
  var locales=base.length,historial=base.slice();
  if(datos.version===2){
    historial=unir(base,r.historial,new Set(),null).todos;
  }else{
    var vistas=new Set();
    var clave=function(s){return JSON.stringify([s.fecha,s.listaId]);};
    historial.forEach(function(s){vistas.add(clave(s));});
    r.historial.forEach(function(s){
      if(vistas.has(clave(s)))return;
      vistas.add(clave(s));
      historial.push(s);
    });
  }
  /* las sesiones locales quedan como están (en v2, solo completadas como al exportar); las agregadas reciben id */
  r.historial=historial.slice(0,locales).concat(identificarSesiones(copiar(historial)).slice(locales));
  if(datos.version===2){
    ["days","notes"].forEach(function(k){
      var junto=copiar(esObjeto(estado[k])?estado[k]:{});
      Object.keys(datos[k]).forEach(function(c){
        if(!Object.prototype.hasOwnProperty.call(junto,c))junto[c]=copiar(datos[k][c]);
      });
      r[k]=junto;
    });
  }
  return Object.assign({},estado,r);
}
