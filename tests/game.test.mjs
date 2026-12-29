import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readSave,register,makeWindow,sourcePoint,stagePoint,findTarget,ballistic} from '../dist/logic.js';
test('normalize old or damaged saves without re-awarding cats',()=>{
 let s=readSave('{"caught":[1,1,99,3,-1],"shots":-4,"round":null}')
 assert.deepEqual(s.caught,[1,3]);assert.equal(s.shots,2)
 assert.equal(register(s,1),false);assert.equal(register(s,2),true);assert.equal(register(s,2),false);
 assert.deepEqual(readSave('{fail').caught,[])
})
test('the perspective projection round trips at multiple depths',()=>{
 for(const [w,h] of [[1600,900],[390,844],[1024,768],[2500,920]])for(let zoom of [1,1.7,3.2]){
   let v=makeWindow(w,h,zoom,630,501)
   for(let d of [1.8,3,5]){
     const p=stagePoint(617,443,d),q=sourcePoint(p)
     assert(Math.abs(q.x-617)<.0001);assert(Math.abs(q.y-443)<.0001)
     assert(v.width<=1672&&v.height<=941&&v.left>=0&&v.top>=0)
   }
 }
})
test('accurate throws select only nearby unfound cats with extra room on touch',()=>{
 const targets=[{id:0,x:25,y:75,rx:20,ry:20},{id:1,x:89,y:92,rx:9,ry:10}];
 assert.equal(findTarget(targets,25,75,[],false),0);assert.equal(findTarget(targets,25,75,[0],true),null)
 assert.equal(findTarget(targets,60,92,[],false),null);assert.equal(findTarget(targets,108,92,[],true),1)
})
test('the yarn starts in hand, arcs and makes contact exactly',()=>{
 let a={x:1,y:2,z:3},b={x:0,y:1,z:0};assert.deepEqual(ballistic(a,b,0,.6),a);assert.deepEqual(ballistic(a,b,1,.6),b);assert(ballistic(a,b,.5,.6).y>1.5)
})
import {cast,placements} from '../dist/cast.js';
test('every round has 16 distinct playable names, portraits, and hiding places',()=>{
 for(let i=0;i<16;i++){
  let places=placements(i);assert.equal(new Set(places.map(c=>cast[c.id].name)).size,16);
  for(const c of places){
   assert(c.clip.length>=6&&c.clip.length%2===0);
   for(const [w,h] of [[320,660],[390,844],[1400,650],[1920,1080],[1024,768]]){
    const v=makeWindow(w,h,2,c.x,c.y);
    const x=(c.x-v.left)*v.scale,y=(c.y-v.top)*v.scale;
    assert(x>16&&y>16&&x<w-16&&y<h-16);
   }
  }
 }
})
