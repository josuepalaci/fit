export function mondayOf(dt){var d=new Date(dt.getFullYear(),dt.getMonth(),dt.getDate());var k=(d.getDay()+6)%7;d.setDate(d.getDate()-k);return d;}
export function iso(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
export function parseIso(s){var p=String(s).split("-");var d=new Date(+p[0],+p[1]-1,+p[2]);return isNaN(d)?null:d;}
export function diasEntre(a,b){return Math.round((parseIso(b)-parseIso(a))/864e5);}
