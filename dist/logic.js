export const WIDTH=1672, HEIGHT=941, FOCAL=1058, CX=836, CY=360, EYE=1.04;
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=t=>(t=clamp(t))*t*(3-2*t);
export function readSave(str){
 let data;try{data=JSON.parse(str)}catch{};data=data||{};
 const caught=[...new Set(Array.isArray(data.caught)? data.caught.filter(i=>Number.isInteger(i)&&i>=0&&i<16):[])];
 const nat=n=>Number.isSafeInteger(n)&&n>0?n:0;
 return {round:nat(data.round)%16,caught,shots:Math.max(caught.length,nat(data.shots)),hints:nat(data.hints),sound:data.sound!==false};
}
export function register(save,id){
 if(!Number.isInteger(id)||id<0||id>=16||save.caught.includes(id)) return false;
 save.caught.push(id);return true;
}
export function makeWindow(w,h,zoom,x,y){
 const scale=Math.max(w/WIDTH,h/HEIGHT)*clamp(zoom,1,3.5)*1.034;
 const width=w/scale,height=h/scale,margin=14;
 return {width,height,scale,left:clamp(x-width/2,margin,WIDTH-margin-width),top:clamp(y-height/2,margin,HEIGHT-margin-height)};
}
export function stagePoint(x,y,d){return {x:(x-CX)*d/FOCAL,y:EYE+(CY-y)*d/FOCAL,z:-d}}
export function sourcePoint(p){return {x:CX-p.x*FOCAL/p.z,y:CY+(p.y-EYE)*FOCAL/p.z}}
export function findTarget(targets,x,y,caught,touch){
 let best=1,bingo=null;
 for(let cat of targets){
  if(caught.includes(cat.id)) continue;
  let r=touch?23:14;
  let d=((cat.x-x)/Math.max(cat.rx,r))**2+((cat.y-y)/Math.max(cat.ry,r))**2;
  if(d<=best){best=d;bingo=cat.id}
 }
 return bingo;
}
export function ballistic(a,b,t,seconds){
 return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)+4.905*seconds*seconds*t*(1-t),z:mix(a.z,b.z,t)};
}
