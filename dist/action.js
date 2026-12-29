import * as T from './three.module.js';
import {cast} from './cast.js';
import {clamp,mix,smooth,ballistic,FOCAL,CX,CY,EYE} from './logic.js';
import {makeCat} from './cat.js';
import {makeSlipper} from './slipper.js';
import {glowMap} from './world.js';
const V=T.Vector3;
const lowerLeg=new V(-.24,.14,0);
function yarn(){
 const group=new T.Group(),radius=.055;
 const core=new T.Mesh(new T.SphereGeometry(radius,36,24),new T.MeshStandardMaterial({color:0x95131b,roughness:1}));
 group.add(core);
 // Raised packets of yarn wound on intersecting axes. All strands rotate with the core.
 const paths=[],color=[];
 for(let k=0;k<12;k++){
  let axis=new V(Math.sin(k*1.43),Math.cos(k*2.13),Math.sin(k*3.67)).normalize();
  let a=new V(0,0,1).cross(axis).normalize(),b=axis.clone().cross(a);
  for(let j=0;j<9;j++){
   const off=(j-4)*.0032,r=Math.sqrt((radius+.00042*k)**2-off*off),pts=[];
   for(let f=0;f<52;f++){
    const q=f/52*Math.PI*2;
    pts.push(a.clone().multiplyScalar(Math.cos(q)*r).addScaledVector(b,Math.sin(q)*r).addScaledVector(axis,off));
   }
   let g=new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),52,.00165,5,true).toNonIndexed();
   paths.push(...g.attributes.position.array);
   let c=new T.Color([0xd61b22,0xc9161f,0xb61019,0xec2c30][(k+j)%4]);
   for(let f=0;f<g.attributes.position.count;f++) color.push(c.r,c.g,c.b);
   g.dispose();
  }
 }
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(paths,3));geo.setAttribute('color',new T.Float32BufferAttribute(color,3));geo.computeVertexNormals();
 group.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1})));return group
}
export class Action{
 constructor(world,sound,onImpact,onFriend,reduced){
  this.w=world;this.sound=sound;this.impact=onImpact;this.friend=onFriend;this.reduced=reduced;
  this.leg=makeSlipper();this.leg.position.set(-.14,0,-.85);
  this.ball=yarn();this.leg.visible=this.ball.visible=false;world.scene.add(this.ball,this.leg);
  const map=glowMap();
  this.sparkles=Array.from({length:22},(_,i)=>{
   let s=new T.Sprite(new T.SpriteMaterial({map,color:i%2?0xffcc69:0xfff9c5,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
   s.visible=false;world.scene.add(s);return s
  });
  this.mode='idle';this.t=0
 }
 toss(x,y,id,hand){
  if(this.mode!=='idle')return;
  const w=this.w,look=w.window;
  
  this.target=w.targets.find(c=>c.id===id);this.where={x:look.left+x/look.scale,y:look.top+y/look.scale};
  // Reproject the selected surface and solve a gravity arc for the measured distance.
  this.hit=this.target?.anchor.clone();
  if(!this.hit){
   let d=w.depth(look.left+x/look.scale,look.top+y/look.scale);
   this.hit=w.ray(x,y,d+w.cam.position.z);
   this.hit.y=Math.max(.055,this.hit.y)
  }
  this.hit.z+=.064;this.hit.y=Math.max(.056,this.hit.y);
  this.start=w.ray(hand.x,hand.y,.45);
  this.duration=clamp(.16+this.start.distanceTo(this.hit)*.077,.31,.59);
  this.mode='fly';this.t=-.14;this.sound.play('throw')
 }
 beginCat(id,repeat=false){
  const w=this.w;
  this.target=w.targets.find(c=>c.id===id);this.target.mesh.visible=false;
  this.id=id;this.isReplay=repeat;this.showed=false;
  this.pet=makeCat({...cast[id],...w.art.details[id],portrait:w.art.photos[id]});
  const a=this.target.anchor;this.from=new V(a.x,Math.max(0,a.y-.275),a.z+.07);
  this.leapTime=clamp(.54+this.from.y*.18,.54,.98);
  this.landing=new V(this.from.x*.36,0,Math.min(-1.53,this.from.z+.86));
  this.walkTime=clamp(this.landing.distanceTo(new V(.1,0,-.85))*.74,1.05,2.25);
  this.duration=this.leapTime+this.walkTime;
  this.t=repeat||this.reduced?this.duration+.18:0;
  this.mode='approach';
  this.saved={pos:w.cam.position.clone(),view:{...w.window}};
  w.scene.add(this.pet.root);this.leg.visible=true;this.ball.visible=false;
  this.sound.play('hit',id)
 }
 throwFrame(){
  const {ball,t,duration,start,hit}=this;
  if(t<0)return;
  const f=clamp(t/duration);
  ball.visible=true;ball.position.copy(ballistic(start,hit,f,duration));ball.rotation.set(f*10,f*8.4,f*3.2);
  ball.scale.setScalar(1+.17*(1-f));
  if(f===1){
   let id=this.target?.id??null;
   this.impact(id);
   if(this.target)this.beginCat(id);
   else{this.mode='bounce';this.t=0;this.sound.play('miss')}
  }
 }
 bounceFrame(){
  const {ball,hit,t}=this;
  // A soft rebound with diminishing energy. The next ball is immediately available.
  const ground=Math.max(0,hit.y-.056),fall=Math.sqrt(ground/4.905+.015);
  const h=t<fall?ground*(1-(t/fall)**2):Math.max(0,(t-fall)*(.90-4.905*(t-fall)));
  ball.position.set(hit.x+Math.sin(hit.x*48)*.27*t,h+.056,hit.z+.40*t);ball.rotation.x+=.18;
  let s=1-smooth((t-.45)/.31);ball.scale.set(s,s*(1-.2*Math.exp(-((t-fall)**2)/.001)),s);
  if(t>.76)this.setIdle()
 }
 setIdle(){this.mode='idle';this.ball.visible=false;this.t=0}
 close(){
  if(!this.pet)return;
  this.mode='return';this.t=0;this.startCam=this.w.cam.position.clone();this.startRot=this.w.cam.quaternion.clone();this.oldProjection=this.w.cam.projectionMatrix.clone();
 }
 cleanup(){
  this.leg.visible=false;this.pet.dispose();this.pet=null;this.setIdle();this.sparkles.forEach(s=>s.visible=false)
 }
 camera(f,aim,reach){
  const {w,saved}=this,{cam}=w,a=saved.view;
  const aspect=w.w/w.h;
  const hClose=2*FOCAL*Math.max(Math.tan(42*Math.PI/360),.33/aspect);
  const h=mix(Math.min(814,1194/aspect),hClose,reach),width=h*aspect;
  cam.position.copy(saved.pos).lerp(new V(.025,.925,.026),reach);
  const pitch=Math.max(Math.atan2(h*.5,FOCAL)-.307,Math.atan2(cam.position.y-aim.y,cam.position.z-aim.z));
  cam.rotation.set(-pitch*f,0,0);
  const distance=Math.max(.6,Math.hypot(aim.y-cam.position.y,aim.z-cam.position.z));
  const center=CX+FOCAL*(aim.x-cam.position.x)/distance;
  const l=mix(clamp(center-width/2,92,2*CX-92-width),center-width/2,reach);
  w.frustum(mix(a.left,l,f),mix(a.top,CY-h/2,f),mix(a.width,width,f),mix(a.height,h,f));
 }
 catFrame(){
  const {w,t,from,landing,duration,walkTime,leapTime,pet}=this;
  const jump=clamp(t/leapTime),stride=clamp((t-leapTime)/walkTime),hug=smooth((t-duration+.02)/.81);
  const stop=1-smooth((stride-.79)/.21),travel=stride*(1.21-.21*stride);
  const pos=pet.root.position;
  if(jump<1){
   pos.copy(from).lerp(landing,jump);pos.y=from.y*(1-jump*jump)+.63*jump*(1-jump);
  }else{
   pos.copy(landing).lerp(new V(.1,0,-.85),travel);
   pos.x+=.065*Math.sin(Math.PI*travel);
  }
  pet.root.rotation.y=jump<1?Math.atan2(landing.x-from.x,landing.z-from.z)*(.53*Math.sin(jump*Math.PI)):Math.atan2(.1-landing.x,-.85-landing.z)*stop*.78;
  pet.root.rotation.x=jump<1?(jump-.3)*.33*Math.sin(jump*Math.PI):0;
  pet.root.scale.setScalar(.77+.23*smooth(jump));
  pet.pose(t*1.16,stop*(.64+.36*jump),hug,lowerLeg);
  const reach=smooth((stride-.13)/.87);
  const aim=new V(pos.x*.76,.30+pos.y,pos.z).lerp(new V(.018,.203,pos.z),reach);
  const f=smooth(t/(leapTime*.98));
  this.camera(f,aim,reach);
  this.sparkles.forEach((s,i)=>{
   const f=clamp(t/.72);s.visible=f>0&&f<1&&!this.reduced;
   if(!s.visible)return;
   let a=i*2.3999;s.position.copy(this.target.anchor).add(new V(Math.cos(a)*.34*f,Math.sin(a)*.39*f+.1*f,.19+f*.21));s.scale.setScalar((.06+i%4*.016)*Math.sin(f*Math.PI));s.material.opacity=1-f
  });
  if(t>=duration+.03&&!this.showed){this.showed=true;this.sound.play('purr',this.id);this.friend(this.target)}
  if(t>=duration+.80)this.mode='hug'
 }
 update(dt){
  this.t+=dt;
  if(this.mode==='fly')this.throwFrame();
  else if(this.mode==='bounce')this.bounceFrame();
  else if(this.mode==='approach'||this.mode==='hug')this.catFrame();
  else if(this.mode==='return'){
   const {w}=this,cam=w.cam;const f=this.reduced?1:smooth(this.t/.64),a=this.saved.view;
   cam.position.copy(this.startCam).lerp(this.saved.pos,f);cam.quaternion.copy(this.startRot).slerp(new T.Quaternion(),f);
   w.frustum(a.left,a.top,a.width,a.height);
   const m=cam.projectionMatrix.elements,b=this.oldProjection.elements;
   for(let i=0;i<16;i++)m[i]=mix(b[i],m[i],f);
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
   this.pet.root.position.y=-.51*smooth(this.t/.34);this.pet.root.position.z+=dt*1.65;
   if(f===1)this.cleanup();
  }
 }
}
