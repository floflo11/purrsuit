import {cast} from './cast.js';
export function download(world,save,target){
 const cv=document.createElement('canvas'),c=cv.getContext('2d');cv.width=1440;cv.height=1080;
 const glass=(x,y,w,h,r,color)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()};
 function cover(img,x,y,w,h){
  const scale=Math.max(w/img.width,h/img.height);
  c.drawImage(img,(img.width-w/scale)*.5,(img.height-h/scale)*.5,w/scale,h/scale,x,y,w,h)
 }
 const label=(text,x,y,size,serif=false,color='#fff2d9')=>{
  c.fillStyle=color;c.font=(serif?'800 ':'850 ')+size+'px '+(serif?'Fraunces,Georgia':'Nunito,Arial');c.textAlign='center';c.fillText(text,x,y);
 };
 if(target){
  const cat=cast[target.id],{renderer,cam}=world;
  const matrix=cam.projectionMatrix.clone(),ratio=renderer.getPixelRatio();
  try{
   renderer.setPixelRatio(1);renderer.setSize(1440,1080,false);
   const h=2*1058*Math.tan(42*Math.PI/360);
   world.frustum(830-h*2/3,360-h/2,h*4/3,h);
   world.render();c.drawImage(renderer.domElement,0,0,1440,1080);
  }finally{
   renderer.setPixelRatio(ratio);renderer.setSize(world.w,world.h,false);
   cam.projectionMatrix.copy(matrix);cam.projectionMatrixInverse.copy(matrix).invert();world.render();
  }
  let g=c.createLinearGradient(0,0,0,1080);
  g.addColorStop(0,'#160900a8');g.addColorStop(.32,'#14080000');g.addColorStop(.65,'#14080000');g.addColorStop(1,'#160600e6');
  c.fillStyle=g;c.fillRect(0,0,1440,1080);
  label(cat.name+' found me',720,133,78,true);
  label('“'+target.line+'”',720,970,43,true);
  label('PURRSUIT    •    '+save.caught.length+' / 16 CATS FOUND',720,1023,26,false,'#ffda98');
 }else{
  cover(world.art.room.image,0,0,1440,1080);glass(0,0,1440,1080,0,'#200e08ac');
  label('Purrsuit',720,118,97,true);label(save.caught.length===16?'All 16 cats chose me!':save.caught.length+' of 16 cats chose me!',720,185,46,false,'#ffdf9c');
  for(let i=0;i<16;i++){
   let x=175+(i%4)*280,y=225+(i>>2)*188;glass(x,y,251,172,22,'#311c12e0');
   if(save.caught.includes(i)){
    let im=world.art.photos[i].image;c.drawImage(im,x+66,y+6,120,124);label(cast[i].name,x+126,y+158,27,true)
   }else label('?',x+126,y+117,76,true,'#b89569');
  }
  label(save.shots+' throws     •     '+save.hints+' hints     •     One very warm lap',720,1027,32);
 }
 c.lineWidth=3;c.strokeStyle='#ffd995bc';c.beginPath();c.roundRect(19,19,1402,1042,28);c.stroke();
 const a=document.createElement('a');a.href=cv.toDataURL('image/jpeg',.95);a.download='Purrsuit-'+(target?cast[target.id].name:'Album')+'.jpg';document.body.append(a);a.click();a.remove()
}
