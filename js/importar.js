/* Exportar e importar listas, ejercicios propios e historial. Sin DOM; nunca muta lo que recibe. */
import { MUSCULOS, TIPOS, LUGARES, MEDIDAS, PATRONES } from "./catalogo.js";
import { iso, parseIso } from "./fechas.js";

function esObjeto(x){return !!x&&typeof x==="object"&&!Array.isArray(x);}
function copiar(x){return JSON.parse(JSON.stringify(x));}

function iguales(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
  var ka=Object.keys(a);
  return ka.length===Object.keys(b).length&&ka.every(function(k){return Object.prototype.hasOwnProperty.call(b,k)&&iguales(a[k],b[k]);});
}

export function exportar(estado,hoy){
  return copiar({
    app:"rutina",version:1,exportado:hoy,
    listas:estado.listas||[],
    propios:estado.propios||[],
    historial:(estado.historial||[]).filter(function(s){return s.origen==="lista";})
  });
}

var texto=function(x){return typeof x==="string";};
var lleno=function(x){return texto(x)&&x.trim()!=="";};
var textos=function(x){return Array.isArray(x)&&x.every(texto);};
var en=function(vocab){return function(x){return vocab.indexOf(x)>=0;};};
var lugarSesion=en(["casa","gimnasio"]);
function fechaReal(x){return texto(x)&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&iso(parseIso(x))===x;}

var REGLAS={
  listas:{nombre:"La lista",invalido:"no es válida",campos:{
    id:lleno,nombre:texto,categoria:texto,lugar:en(LUGARES),ejercicios:textos,
    ordenAuto:function(x){return typeof x==="boolean";},creada:Number.isFinite
  }},
  propios:{nombre:"El ejercicio propio",invalido:"no es válido",campos:{
    id:lleno,nombre:lleno,
    musculos:function(m){
      return esObjeto(m)&&en(MUSCULOS)(m.principal)&&Array.isArray(m.secundarios)&&m.secundarios.every(en(MUSCULOS));
    },
    tipo:en(TIPOS),lugar:en(LUGARES),patron:en(PATRONES),medida:en(MEDIDAS),
    equipo:textos,equivalentes:textos,dosis:lleno,instrucciones:texto,
    arte:function(x){return x===undefined||texto(x);}
  }},
  historial:{nombre:"La entrada del historial",invalido:"no es válida",campos:{
    fecha:fechaReal,listaId:function(x){return x===null||texto(x);},categoria:texto,
    lugar:lugarSesion,hechos:textos,origen:en(["lista","plan"])
  }}
};

/* null si todas las entradas valen; si no, qué está mal en la primera que falla */
function revisar(entradas,regla){
  for(var i=0;i<entradas.length;i++){
    var e=entradas[i],quien=regla.nombre+" "+(i+1);
    if(!esObjeto(e))return quien+" "+regla.invalido+": no es un objeto.";
    var campo=Object.keys(regla.campos).find(function(k){return !regla.campos[k](e[k]);});
    if(campo)return quien+" "+regla.invalido+": revisa el campo «"+campo+"».";
  }
  return null;
}

export function validarArchivo(obj){
  function mal(error){return {ok:false,error:error};}
  if(!esObjeto(obj)||obj.app!=="rutina")return mal("El archivo no es una copia de Rutina.");
  if(obj.version!==1)return mal("La versión del archivo no es compatible.");
  var datos={};
  for(var k in REGLAS){
    if(!Array.isArray(obj[k]))return mal("El archivo está dañado: falta la sección «"+k+"».");
    var error=revisar(obj[k],REGLAS[k]);
    if(error)return mal(error);
    datos[k]=obj[k];
  }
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
  var items=entrantes.filter(function(e,i){
    return entrantes.findIndex(function(o){return iguales(o,e);})===i;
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
  var mapa=new Map(),nuevos=[];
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
    }
    if(!mapa.has(base))mapa.set(base,id);
  });
  return {todos:existentes.concat(nuevos),nuevos:nuevos,mapa:mapa};
}

function importar(estado,datos,idsCatalogo,previos){
  var propios=unir(previos.propios,datos.propios,idsCatalogo,"equivalentes");
  /* los equivalentes se remapean cuando ya se conocen todos los ids nuevos */
  propios.nuevos.forEach(function(p){p.equivalentes=remapear(p.equivalentes,propios.mapa);});
  var entrantes=datos.listas.map(function(l){
    return Object.assign({},l,{ejercicios:remapear(l.ejercicios,propios.mapa)});
  });
  var listas=unir(previos.listas,entrantes,new Set(),null);
  var historial=datos.historial.map(function(s){
    var c=copiar(s);
    if(listas.mapa.has(c.listaId))c.listaId=listas.mapa.get(c.listaId);
    return c;
  });
  return Object.assign({},estado,{propios:propios.todos,listas:listas.todos,historial:historial});
}

export function reemplazar(estado,datos,idsCatalogo){
  return importar(estado,datos,idsCatalogo,{propios:[],listas:[]});
}

export function combinar(estado,datos,idsCatalogo){
  var r=importar(estado,datos,idsCatalogo,{propios:estado.propios||[],listas:estado.listas||[]});
  var vistas=new Set();
  var clave=function(s){return JSON.stringify([s.fecha,s.listaId]);};
  var historial=(estado.historial||[]).slice();
  historial.forEach(function(s){vistas.add(clave(s));});
  r.historial.forEach(function(s){
    if(vistas.has(clave(s)))return;
    vistas.add(clave(s));
    historial.push(s);
  });
  r.historial=historial;
  return r;
}
