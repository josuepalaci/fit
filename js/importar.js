/* Exportar e importar listas, ejercicios propios e historial. Sin DOM; nunca muta lo que recibe. */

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

function conTexto(items,campo){
  return items.filter(function(e){return esObjeto(e)&&typeof e[campo]==="string"&&e[campo]!=="";});
}

export function validarArchivo(obj){
  function mal(error){return {ok:false,error:error};}
  if(!esObjeto(obj)||obj.app!=="rutina")return mal("El archivo no es una copia de Rutina.");
  if(obj.version!==1)return mal("La versión del archivo no es compatible.");
  if(!["listas","propios","historial"].every(function(k){return Array.isArray(obj[k]);}))return mal("El archivo está dañado o incompleto.");
  /* las entradas sin identificador se descartan */
  return {ok:true,datos:{
    listas:conTexto(obj.listas,"id"),
    propios:conTexto(obj.propios,"id"),
    historial:conTexto(obj.historial,"fecha")
  }};
}

function remapear(ids,mapa){
  return (Array.isArray(ids)?ids:[]).map(function(id){return mapa.has(id)?mapa.get(id):id;});
}

/* Añade los entrantes a los existentes. Un id reservado o usado por algo distinto pasa a
   base-2, base-3…; lo idéntico no se repite. mapa lleva cada id del archivo a su id final.
   preparar ajusta las referencias de un entrante antes de compararlo. */
function unir(existentes,entrantes,reservados,preparar){
  var porId=new Map(existentes.map(function(e){return [e.id,e];}));
  var delArchivo=new Set(entrantes.map(function(e){return e.id;}));
  var mapa=new Map(),nuevos=[];
  entrantes.forEach(function(original){
    var item=preparar(copiar(original));
    var base=item.id,id=base;
    var libre=function(x){return !reservados.has(x)&&!porId.has(x);};
    if(!libre(base)){
      if(!reservados.has(base)&&iguales(porId.get(base),item)){
        if(!mapa.has(base))mapa.set(base,base);
        return;
      }
      var n=2;
      /* tampoco se toma un id que use otra entrada del archivo */
      while(!libre(base+"-"+n)||delArchivo.has(base+"-"+n))n++;
      id=base+"-"+n;
      item.id=id;
    }
    if(!mapa.has(base))mapa.set(base,id);
    porId.set(id,item);
    nuevos.push(item);
  });
  return {todos:existentes.concat(nuevos),nuevos:nuevos,mapa:mapa};
}

function importar(estado,datos,idsCatalogo,previos){
  var propios=unir(previos.propios,datos.propios,idsCatalogo,function(p){return p;});
  /* los equivalentes se remapean cuando ya se conocen todos los ids nuevos */
  propios.nuevos.forEach(function(p){
    if(p.equivalentes)p.equivalentes=remapear(p.equivalentes,propios.mapa);
  });
  var listas=unir(previos.listas,datos.listas,new Set(),function(l){
    l.ejercicios=remapear(l.ejercicios,propios.mapa);
    return l;
  });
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
