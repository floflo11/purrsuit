import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/three.module.js'
import {makeCat} from '../dist/cat.js'
function create() {
  const portrait = new T.DataTexture(new Uint8Array(80*90*4).fill(255),80,90);
  return {portrait,cat:makeCat({fur:0xc47b52,accent:0xffead0,pattern:'ginger tabby',portrait,eyes:[[.34,.47],[.66,.48]]})}
}
test('rig supports stepping, rest and cuddle with valid bones and positions', ()=>{
  const {cat}=create(), {root,pose,dispose}=cat;
  assert.equal(root.isGroup,true);
  const tail=root.getObjectByName('tail'), face=root.getObjectByName('face');
  assert(tail?.isMesh && face?.isMesh);
  pose(0.2,1,0,null); root.updateMatrixWorld();
  const box=new T.Box3().setFromObject(root,true);
  assert(box.max.y>.45 && box.max.y<.85);
  assert(box.min.y>-.015 && box.min.y<.02);
  const paw=root.getObjectByName('forepaw'); assert(paw?.isObject3D);
  const rest=paw.getWorldPosition(new T.Vector3());
  for(let i=0;i<50;i++) {pose(i/15,Math.max(0,1-i/20),Math.min(1,i/30),new T.Vector3(-.22,0,0));}
  root.updateMatrixWorld();
  assert(rest.distanceTo(paw.getWorldPosition(new T.Vector3()))>.005);
  root.traverse(o=>{if (o.geometry) {for(const a of Object.values(o.geometry.attributes)) assert(a.array.every(Number.isFinite));}});
  const p=tail.geometry.attributes.position, tip=new T.Vector3().fromBufferAttribute(p,p.count-1);
  assert(tip.x<-.09 && tip.z>.02 && tip.y<.19,'tip should drape down the front of the leg');
  dispose()
});
test('caller-owned portrait survives rig disposal, resources are released',()=>{
 const {cat,portrait}=create();let textures=0,geometries=0;
 portrait.addEventListener('dispose',()=>textures++);
 cat.root.traverse(o=>o.geometry?.addEventListener('dispose',()=>geometries++));
 cat.dispose(); assert(geometries>0); assert.equal(textures,0)
});
test('hug winds round the supplied ankle height and avoids ankle penetration',()=>{
 const {cat}=create();cat.pose(1,0,1,new T.Vector3(-.24,.14,0));
 const tail=cat.root.getObjectByName('tail').geometry.attributes.position;
 for (let r=26;r<=68;r++) {
   const center=new T.Vector3();
   for(let i=0;i<22;i++)center.add(new T.Vector3().fromBufferAttribute(tail,r*22+i));
   center.divideScalar(22);
   if(center.z<-.07)assert(Math.abs(center.y-.14)<.054,'tail height follows ankle at rear');
   if(center.z>.136 && center.x<-.235 && center.x>-.3)assert(center.y>.28,'tail clears sloping instep');
   assert(Math.hypot(center.x+.24,center.z)>.096,'tail clears sock');
 }
 cat.dispose()
});
test('no clipping through the player during the sweep',()=>{
 const {cat}=create(), ankle=new T.Vector3(-.24,.14,0);
 for(let h=0;h<=1;h+=.05){
  cat.pose(1+h,0,h,ankle);
  const p=cat.root.getObjectByName('tail').geometry.attributes.position;
  for(let k=0;k<p.count;k++) assert(Math.hypot(p.getX(k)+.24,p.getZ(k))>.072,`tail clips the ankle at ${h}`);
 }
 cat.dispose()
})
