import * as T from './three.module.js';
import {WIDTH as W,HEIGHT as H,EYE,FOCAL,CX,CY,clamp,smooth,mix,stagePoint,makeWindow} from './logic.js';
import {placements} from './cast.js';
export const src=file=>window.__assets?.[file]??file;
const v3=T.Vector3;
const point=(x,y,d)=>new v3().copy(stagePoint(x,y,d));
const texture=async url=>{const map=await new T.TextureLoader().loadAsync(src(url));map.colorSpace=T.SRGBColorSpace;return map};
export async function loadArt(){
 const [room,rug,range,details,...photos]=await Promise.all([texture('assets/room.webp'),texture('assets/rug.webp'),
  fetch(src('assets/range.bin')).then(r=>r.arrayBuffer()).then(b=>new Uint8Array(b)),
  fetch(src('assets/cats/manifest.json')).then(r=>r.json()),
  ...Array.from({length:16},(_,i)=>texture('assets/cats/'+i+'.webp'))]);
 return {room,rug,range,details,photos}
}
export function roomDepth(range,x,y){
 const index=clamp(Math.round(x*479/W),0,479)+480*clamp(Math.round(y*269/H),0,269);
 const metric=FOCAL*EYE/(225+range[index]*1.46);
 const floor=FOCAL*EYE/Math.max(160,y-CY);
 // Keep the rug flat where the cat's paws land.
 return mix(metric,floor,smooth((y-589)/85)*smooth((x-265)/170)*smooth((1400-x)/210))
}
function roomMesh(art){
 const geo=new T.PlaneGeometry(1,1,320,180), p=geo.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=(p.getX(i)+.5)*W,y=(.5-p.getY(i))*H;
  let d=roomDepth(art.range,x,y),pos=stagePoint(x,y,d);
  p.setXYZ(i,pos.x,pos.y,pos.z);
 }
 art.room.anisotropy=4;
 const mat=new T.MeshBasicMaterial({map:art.room,side:T.DoubleSide});
 const time={value:0};
 mat.onBeforeCompile=s=>{
  s.uniforms.clock=time;
  s.fragmentShader='uniform float clock;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 q = vec2(vMapUv.x*1672., (1.-vMapUv.y)*941.);
   vec2 p = q - vec2(949.,490.);
   float gl = exp(-dot(p,p)*.000049);
   float pulse = .045*sin(clock*8.7)+.06*sin(clock*5.3)+.035*sin(clock*12.7+1.3);
   float shape=1.-smoothstep(.35,1.,length(p/vec2(63.,77.)));
   float phase=p.y*.11+clock*6.3+sin(clock*3.1+p.x*.15);
   vec2 turbulence=vec2(2.25*sin(phase)+2.7*sin(p.x*.15+clock*4.),(2.6+2.8*sin(phase*.47))*sin(clock*7.+p.x*.246));
   vec4 texel=texture2D(map,vMapUv+shape*turbulence/vec2(1672.,941.));
   texel.rgb *= 1.+pulse*gl*1.75;
   texel.rgb += vec3(.045,.012,.001)*gl*(1.+pulse*4.);
   vec2 refl=(q-vec2(951.,622.))/vec2(54.,40.);
   texel.rgb *= 1.+pulse*2.*exp(-dot(refl,refl));
   diffuseColor*=texel;
  `);
 };
 const mesh=new T.Mesh(geo,mat);mesh.name='Christmas room';mesh.userData.time=time;return mesh;
}
function canvasMap(w,h,paint){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;
 paint(cv.getContext('2d'),cv);const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;return map;
}
export function glowMap(){
 return canvasMap(128,128,c=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.11,'#ffffffa0');g.addColorStop(.32,'#ffffff44');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,128,128)});
}
function decorate(scene,depth){
 const light=glowMap();
 const bulbs=[[515,59,73],[505,137,22],[532,193,26],[573,222,30],[486,238,20],[469,307,22],[568,396,20],[611,436,23],[673,407,35],[559,450,21],[398,386,21],[416,434,27],[345,445,20],[495,387,27],[447,230,21],[520,275,24],[655,373,22],[467,156,16],[533,118,19],[463,342,23],[639,325,22],[448,499,22],[784,176,31],[757,192,31],[827,222,41],[1050,227,38],[1098,206,38],[1131,232,40],[965,259,26],[839,278,23],[746,283,22],[1202,322,26],[1177,273,21],[953,501,221],[943,631,125],[258,392,55],[1290,311,171]];
 const twinkles=bulbs.map(([x,y,w],i)=>{
  const d=depth(x,y)*.975;
  const sprite=new T.Sprite(new T.SpriteMaterial({map:light,depthWrite:false,depthTest:false,color:i===33?0xff8019:0xffc365,transparent:true,blending:T.AdditiveBlending}));
  sprite.position.copy(point(x,y,d));sprite.scale.setScalar(w*d/FOCAL);sprite.renderOrder=2;scene.add(sprite);return sprite;
 });
 const snowGeo=new T.BufferGeometry(),n=116,positions=new T.BufferAttribute(new Float32Array(n*3),3);
 snowGeo.setAttribute('position',positions);
 const snow=new T.Points(snowGeo,new T.PointsMaterial({map:light,size:.026,color:0xf3faff,opacity:.94,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending}));
 snow.frustumCulled=false;snow.renderOrder=1;scene.add(snow);
 const dustGeo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(126*3),3);dustGeo.setAttribute('position',pos);
 const dust=new T.Points(dustGeo,new T.PointsMaterial({map:light,size:.012,color:0xffce84,opacity:.49,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 dust.frustumCulled=false;scene.add(dust);
 let vals=Array.from({length:160},(_,i)=>[Math.random(),Math.random(),Math.random(),Math.random()]);
 return t=>{
  twinkles.forEach((s,i)=>{s.material.opacity=(i>=33?.21:.43)+.16*Math.sin(t*(2+i%3)+i*71)+.10*Math.sin(i+t*3.9)});
  for(let i=0;i<n;i++){
   const [a,b,c]=vals[i],x=254+a*140+5*Math.sin(t*.77+i), y=30+((t*(11+14*c)+b*390)%390);
   const blocked=y<38+(x-257)*.39||x<260-(y-50)*.084||x>396-y*.03||Math.abs(x-317)<5||Math.abs(x-355)<2||Math.abs(y-122-(x-280)*.31)<3||Math.abs(y-208-(x-280)*.2)<4||Math.abs(y-289-(x-280)*.14)<4||y>326&&x<341||x>367&&y>234;
   let p=stagePoint(x,y,4.61);positions.setXYZ(i,p.x,blocked?12:p.y,p.z);
  }
  positions.needsUpdate=true;
  for(let i=0;i<pos.count;i++){
   const [a,b,c,e]=vals[i];
   if(i<27){const f=(t*(.34+c*.32)+b)%1;let p=stagePoint(945+(a-.5)*108+Math.sin(t*3+i)*6,539-144*f,4.44);pos.setXYZ(i,p.x,p.y,p.z)}
   else pos.setXYZ(i,5*a-2.5+.055*Math.sin(t*.33+i),((2*b+t*(.011+e*.017))%2),-1.28-c*3);
  }
  pos.needsUpdate=true;
 };
}
function peeker(spot,art,depth){
 const {x,y,width,angle,clip,id}=spot,info=art.details[id],portrait=art.photos[id].image;
 const [l,r]=info.eyes,ox=(l[0]+r[0])/2,oy=(l[1]+r[1])/2;
 const d=depth(x,y),anchor=point(x,y,d),size=width*1.6;
 let draw,old;
 const map=canvasMap(384,384,(c,cv)=>{
  draw=(blink,lift)=>{
   if(old===blink*100+lift)return;old=blink*100+lift;
   c.clearRect(0,0,384,384);
   c.save();c.scale(384/size,384/size);c.translate(size/2,size/2);
   c.beginPath();for(let j=0;j<clip.length;j+=2)c.lineTo(clip[j]-x,clip[j+1]-y);c.closePath();c.clip();
   c.rotate(angle*Math.PI/180);c.translate(0,-lift);let h=width*info.height/info.width;
   c.translate(-ox*width,-oy*h);
   c.shadowColor='rgba(18,6,1,.9)';c.shadowBlur=17;c.shadowOffsetX=5;c.shadowOffsetY=12;
   c.drawImage(portrait,0,0,width,h);c.shadowColor='transparent';
   if(blink)for(let [u,v] of info.eyes){
    c.save();c.beginPath();c.ellipse(u*width,v*h,width*info.eyeWidth*.64,h*info.eyeHeight*.64,0,0,Math.PI*2);c.clip();
    c.drawImage(portrait,(u-info.eyeWidth*.7)*portrait.width,(v-info.eyeHeight*1.7)*portrait.height,info.eyeWidth*1.4*portrait.width,info.eyeHeight*portrait.height,(u-info.eyeWidth*.7)*width,(v-info.eyeHeight*.7)*h,width*info.eyeWidth*1.4,h*info.eyeHeight*1.4);
    c.beginPath();c.moveTo((u-info.eyeWidth*.53)*width,v*h);c.quadraticCurveTo(u*width,(v+.03)*h,(u+info.eyeWidth*.53)*width,v*h);c.strokeStyle='#241811';c.lineWidth=.018*h;c.stroke();c.restore();
   }
   c.globalCompositeOperation='source-atop';
   const g=c.createLinearGradient(0,0,width*.3,h*.85);g.addColorStop(0,'#ffae5420');g.addColorStop(.56,'#4c1e0508');g.addColorStop(1,'#1d0802ad');c.fillStyle=g;c.fillRect(-width,-h,width*3,h*3);c.restore();
  };draw(0,0)
 });
 const k=spot.light;
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false,color:new T.Color().setRGB(k,k*.917,k*.794,T.SRGBColorSpace)});
 const mesh=new T.Mesh(new T.PlaneGeometry(size*d/FOCAL,size*d/FOCAL),mat);
 mesh.position.copy(anchor);mesh.renderOrder=3;
 function animate(t,active){
  const phase=(t+id*2.38)%(5.8+(id%5)*1.27),lift=(t+id*1.71)%(10.1+id*.41);
  const prev=old;
  draw(phase<.146?1:0,Math.round((active?1.6:1)*width*.064*(lift<2?Math.sin(lift*Math.PI)**2:0)));
  if(old!==prev) map.needsUpdate=true;
 }
 return {...spot,mesh,anchor,d,animate,dispose(){map.dispose();mat.dispose();mesh.geometry.dispose()}}
}
export class Room{
 constructor(canvas,art){
  this.art=art;
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  this.scene=new T.Scene();this.scene.background=new T.Color(0x35180c);
  this.cam=new T.PerspectiveCamera(50,1,.012,40);
  this.depth=(x,y)=>roomDepth(art.range,x,y);
  this.room=roomMesh(art);this.scene.add(this.room);
  // Mirrored wings complete the peripheral scenery for wide cinematic camera moves.
  for(const side of [-1,1]){
   const wing=this.room.clone();wing.geometry=this.room.geometry.clone();
   const p=wing.geometry.attributes.position;
   for(let i=0;i<p.count;i++)p.setX(i,-p.getX(i)-side*W*p.getZ(i)/FOCAL);
   wing.geometry.computeBoundingSphere();this.scene.add(wing);
  }
  this.decorate=decorate(this.scene,this.depth);
  const rug=art.rug;rug.wrapS=rug.wrapT=T.MirroredRepeatWrapping;rug.repeat.set(4,4);rug.anisotropy=8;
  const floor=new T.Mesh(new T.PlaneGeometry(10,10),new T.MeshBasicMaterial({map:rug,color:0xbb9577}));
  floor.rotation.x=-Math.PI/2;floor.position.set(0,-.017,-1);this.scene.add(floor);
  const fill=new T.HemisphereLight(0xffeddb,0xeab780,1.74),key=new T.DirectionalLight(0xffe3c3,1.86),rim=new T.DirectionalLight(0xffbd68,2.25);
  key.position.set(-2,4,2);rim.position.set(1,2,-3);this.scene.add(fill,key,rim);
  this.look={x:W/2,y:H/2,z:1};this.go={...this.look};
  this.tilt={x:0,y:0};this.w=innerWidth;this.h=innerHeight;this.resize();this.applyView(0,0)
 }
 resize(){
  this.w=innerWidth;this.h=innerHeight;
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(4050000/this.w/this.h)));
  this.renderer.setSize(this.w,this.h,false);this.cam.aspect=this.w/this.h;
 }
 populate(save){for(const c of this.targets||[]){this.scene.remove(c.mesh);c.dispose()}
  this.targets=placements(save.round).map(s=>peeker(s,this.art,this.depth));for(const c of this.targets){c.mesh.visible=!save.caught.includes(c.id);this.scene.add(c.mesh)}
 }
 applyView(t,dt){
  const tween=dt===0?1:1-Math.exp(-dt*14),{cam,look,go,w,h}=this;
  for(let k of ['x','y','z'])look[k]=mix(look[k],go[k],tween);
  const a=this.window=makeWindow(w,h,look.z,look.x,look.y);
  const u=(a.left+a.width/2-W*.5)/W,v=(a.top+a.height/2-H*.5)/H;
  const zoom=1-1/look.z;
  const dx=(this.tilt.x*.016+u*.082),dy=this.tilt.y*.01+v*.025;
  cam.position.set(dx+u*zoom*.18,EYE+dy-v*zoom*.12,-.22*zoom);
  cam.rotation.set(0,0,0);this.frustum(a.left,a.top,a.width,a.height);
 }
 frustum(left,top,w,h){
  const c=this.cam,n=c.near,f=n/FOCAL;
  c.projectionMatrix.makePerspective((left-CX)*f,(left+w-CX)*f,(CY-top)*f,(CY-top-h)*f,n,c.far);
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();c.updateMatrixWorld();
 }
 fit(x,y,z){
  const a=makeWindow(this.w,this.h,z,x,y);
  this.go={x:a.left+a.width/2,y:a.top+a.height/2,z:clamp(z,1,3.5)}
 }
 zoom(delta,x=this.w/2,y=this.h/2){
  const {w,h,go}=this,a=makeWindow(w,h,go.z,go.x,go.y);
  let z=clamp(go.z*delta,1,3.5),diff=1/go.z-1/z;
  this.fit(go.x+(x-w/2)*diff*go.z/a.scale,go.y+(y-h/2)*diff*go.z/a.scale,z);
 }
 project(p){
  const q=p.clone().project(this.cam);return {x:(.5+q.x*.5)*this.w,y:(.5-q.y*.5)*this.h}
 }
 ray(x,y,d){
  const v=new v3(x*2/this.w-1,1-y*2/this.h,.5).unproject(this.cam).sub(this.cam.position);
  return v.multiplyScalar(-d/v.z).add(this.cam.position)
 }
 targetsOnScreen(){
  return this.targets.map(c=>{let pos=this.project(c.anchor),r=c.width*.52*this.window.scale*c.d/(c.d+this.cam.position.z);
   return {...pos,rx:r,ry:r*.90,id:c.id}});
 }
 tick(t,hintId){
  this.room.userData.time.value=t;this.decorate(t);
  for(let c of this.targets)if(c.mesh.visible)c.animate(t,c.id===hintId)
 }
 render(){this.renderer.render(this.scene,this.cam)}
}
