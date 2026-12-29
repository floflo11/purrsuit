import {loadArt,Room,src} from './world.js';
import {readSave,register,findTarget,clamp,WIDTH,HEIGHT,makeWindow} from './logic.js';
import {Action} from './action.js';
import {Sound} from './sound.js';
import {cast} from './cast.js';
import {clipSupported,recordClip} from './replay.js';
import {download} from './keepsake.js';

const $=s=>document.querySelector(s),el=id=>document.getElementById(id);
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const game=el('game'),canvas=el('view'),modal=el('modal'),canvasHint=el('clue'),ring=el('ring'),aim=el('aim'),glove=el('glove');
const saveKey='purrsuit:christmas:v1';
let save;try{save=readSave(localStorage.getItem(saveKey))}catch{save=readSave()}
function write(){try{localStorage.setItem(saveKey,JSON.stringify(save))}catch{}}
const sound=new Sound(save.sound);
let lastRemark=-12,recording=false,world,act,ready=false,time=0,last,friend=null,hint=null,revealUntil=0,noticeTimer,completeAfter=false,albumAfter=false,showGuide=true;
let aimX=innerWidth/2,aimY=innerHeight/2;
const moving=new Map(),held=new Set();
function notify(text,ms=1800){clearTimeout(noticeTimer);el('notice').textContent=text;el('notice').hidden=false;noticeTimer=setTimeout(()=>el('notice').hidden=true,ms)}
function speak(text){el('status').textContent=text}
function sync(){
 el('count').textContent=save.caught.length;
 el('score').setAttribute('aria-label',save.caught.length+' of 16 cats found. Open album');
 el('audio').innerHTML=icon(save.sound?'soundOn':'soundOff');
 el('audio').title=save.sound?'Mute sound (M)':'Turn on sound (M)';el('audio').setAttribute('aria-label',el('audio').title);
 el('hint').hidden=save.caught.length===16;write()
}
function hideHint(){hint=null;canvasHint.hidden=true;ring.hidden=true;revealUntil=0}
function suggest(){
 if(!ready||act.pet||modal.open||!['idle','bounce'].includes(act.mode))return;
 if(hint){locate();return}
 const spots=world.targetsOnScreen().filter(s=>!save.caught.includes(s.id));
 if(!spots.length){album();return}
 const r=world.w/world.h;
 const distance=s=>Math.hypot(s.x-world.w/2,(s.y-world.h/2)*r*.7);
 const near=spots.sort((a,b)=>distance(a)-distance(b))[0];
 hint=world.targets.find(t=>t.id===near.id);
 ++save.hints;write();el('clueText').textContent=hint.clue;
 canvasHint.hidden=false;$('.locate').textContent='Show me';sound.play('hint',hint.id);speak(hint.clue);
 if(near.x<24||near.x>world.w-24||near.y<85||near.y>world.h-100){world.fit(hint.x,hint.y,Math.max(1.33,world.go.z))}
}
function locate(){
 if(!hint)return;
 world.fit(hint.x,hint.y,Math.max(world.go.z,world.w<670?1.7:2.15));revealUntil=time+5.5;
 sound.play('hint',hint.id);$('.locate').textContent='Again'
}
function openPanel(title,body,wide=false){
 if(!ready||act.mode==='fly'||act.pet)return;
 modal.classList.toggle('wide',wide);
 el('content').innerHTML='<h2 id="panelTitle">'+title+'</h2>'+body;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;held.clear();moving.clear();sound.play('page')
}
function closePanel(){modal.close();canvas.focus({preventScroll:true})}
function help(){
 openPanel('How to play','<p>Sixteen cats are hiding in this room. Look for whiskers, ears and blinking eyes.</p><section class="tips"><div>'+icon('mouse')+'<span>Click or tap where you spot a cat to toss the yarn.</span></div><div>'+icon('drag')+'<span>Drag to look around. Scroll or pinch to zoom in.</span></div><div>'+icon('bulb')+'<span>Use Hint for a clue, then Show me if you’re stuck.</span></div><div>'+icon('paw')+'<span>Pet each new friend and visit them again in your album.</span></div></section><p class="keyguide">Aim with the arrow keys, zoom with + and −, and throw with Space.</p><div class="btnrow"><button data-do="close" class="button gold">Back to the hunt</button></div>')
}
function album(won=false){
 let ids=cast.map(c=>c.id),n=save.caught.length;
 let phrase=n===16?'16 cats, one pair of very warm socks. I finished Purrsuit in '+save.shots+' throws!':'I found '+n+' of 16 cats in Purrsuit. There’s one on my ankle right now.';
 const post='https://twitter.com/intent/tweet?text='+encodeURIComponent(phrase+' 🐾 #Purrsuit');
 const tiles=ids.map(id=>save.caught.includes(id)?'<button class="tile found" data-cat="'+id+'" title="Visit '+cast[id].name+'"><img class="face" alt="" src="'+src('assets/cats/'+id+'.webp')+'"><span>'+cast[id].name+'</span></button>':'<button class="tile" disabled aria-label="Still hiding">'+icon('paw')+'<span>?</span></button>').join('');
 openPanel(won?'All 16 found!':'Cat album','<div class="albumdata">'+icon('paw')+n+' of 16 found &nbsp; · &nbsp; '+save.shots+' throw'+(save.shots===1?'':'s')+' &nbsp; · &nbsp; '+save.hints+' hint'+(save.hints===1?'':'s')+'</div><div class="grid">'+tiles+'</div>'+
 (n?'<p class="notebook">Choose a cat for another cuddle.</p><div class="btnrow"><button class="button gold" data-do="save">'+icon('camera')+'Save album</button><a class="button ghost" href="'+post+'" rel="noreferrer noopener" target="_blank">'+icon('xmark')+'Share score</a></div>':'<p>Find a cat to add their portrait here.</p>')+
 (save.shots?'<button class="subtle" data-do="reset">'+(n===16?'Play again':'Restart hunt')+'</button>':'<div class="btnrow"><button class="button gold" data-do="close">Keep looking</button></div>'),true);
}
function reset(){
 act.setIdle();
 save=readSave(JSON.stringify({sound:save.sound,round:save.round+1}));sync();hideHint();resetView();
 world.populate(save);showGuide=true;closePanel();notify('The cats have swapped hiding spots.')
}
function resetView(){world.fit(WIDTH*.5,HEIGHT*.5,1);world.tilt.x=world.tilt.y=0}
function impact(id){
 if(id===null){
  const {x,y}=act.where;
  let remark;
  if(Math.hypot(x-515,y-60)<47){remark='You wished on a star!';celebrate(game)}
  else if(save.shots===3&&!save.caught.length)remark='Try Hint for a clue.';
  else if(time-lastRemark>5.5){
   let close=world.targets.find(c=>!save.caught.includes(c.id)&&Math.hypot(c.x-x,c.y-y)<c.width*.86);
   if(close){remark='A whisker away…';sound.play('hint',close.id)}
   else if(x>850&&x<1065&&y>397&&y<580)remark='That’s a hot spot. No cat, though.';
   else if(x>1170&&y>248&&y<346&&x<1358)remark='The lamp seems unbothered.';
   else if(x>854&&x<1055&&y>275&&y<402)remark='One stocking. Zero paws.';
   else if(x>235&&x<401&&y<385)remark='Just snow on the other side.';
   else if(x>450&&x<1210&&y>657)remark='The rug is already covered in fur.';
   else if(x>331&&x<760&&y>480&&y<640)remark='That one’s just socks.';
  }
  if(remark){notify(remark,1650);lastRemark=time}
  return
 }
 el('notice').hidden=true;hideHint();register(save,id);sync();
 el('score').classList.remove('pop');void el('score').offsetWidth;el('score').classList.add('pop');
 game.classList.add('meeting');speak(cast[id].name+' found you!');
}
function hearts(x,y,n=5){
 if(reduced)return;
 for(let i=0;i<n;i++){
  let a=document.createElement('span');a.className='heart';a.textContent='♥';a.style.left=x+(Math.random()-.5)*88+'px';a.style.top=y+(Math.random()-.5)*52+'px';
  a.style.setProperty('--sway',Math.random()*84-40+'px');a.style.animationDelay=(i*.112)+'s';a.style.color=['#ff7e74','#ff615a','#ffd489'][i%3];
  a.style.fontSize=16+Math.random()*21+'px';a.style.opacity=0;el('hearts').appendChild(a);setTimeout(()=>a.remove(),2700)
 }
}
function celebrate(parent){
 if(reduced)return;
 const layer=document.createElement('div');layer.className='celebrate';parent.append(layer);
 for(let i=0;i<64;i++){
  let bit=document.createElement('i'),f=i/64;
  bit.textContent=i%4===0?'✦':i%4===1?'•':'✧';
  bit.style.left=(f*100)+'%';bit.style.color=['#ffd884','#fff9dc','#df5844','#feac52'][i%4];
  bit.style.fontSize=(12+Math.random()*21)+'px';
  bit.style.animationDelay=(Math.random()*1.45)+'s';bit.style.animationDuration=(1.8+Math.random()*1.8)+'s';
  layer.append(bit)
 }
 setTimeout(()=>layer.remove(),5500)
}
function meet(target){
 friend=target;let cat=cast[target.id],details=world.art.details[target.id];
 el('breed').textContent=details.breed==='Domestic Shorthair'?details.coat:details.breed;
 el('name').textContent=cat.name;el('quip').textContent='“'+target.line+'”';
 el('continue').textContent=act.isReplay?'Back to album':save.caught.length===16?'See results':'Keep looking';
 el('friend').hidden=false;
 hearts(innerWidth*.61,innerHeight*.46);
}
function next(){
 if(recording)return;
 if(!act.pet||act.mode==='return')return;
 const last=!act.isReplay&&save.caught.length===16;
 albumAfter=act.isReplay;completeAfter=last;friend=null;
 el('friend').hidden=true;el('hearts').replaceChildren();act.close();canvas.focus({preventScroll:true})
}
function viewControl(){
 const a=world.go;
 let moved=a.z>1.04||Math.abs(a.x-WIDTH/2)>30||Math.abs(a.y-HEIGHT/2)>30;
 el('guide').hidden=!showGuide||moved;
 if(!moved&&showGuide&&world.w<481)el('guide').dataset.step=Math.floor(time/3.5)%3;
 el('resetView').hidden=!moved;
}
function button(id,handler){el(id).addEventListener('click',handler)}
function listen(){
 for(let type of ['pointerdown','keydown'])window.addEventListener(type,()=>sound.unlock(),{capture:true});
 button('hint',suggest);$('.clear').onclick=hideHint;$('.locate').onclick=locate;
 button('score',()=>album());button('album',()=>album());button('help',help);button('dismiss',closePanel);
 button('audio',()=>{save.sound=!save.sound;sound.set(save.sound);sync()});
 button('clip',async()=>{
  if(!friend||recording)return;
  recording=true;el('progress').textContent='0%';el('rec').hidden=false;el('friend').inert=true;
  try{await recordClip(act,p=>el('progress').textContent=p+'%');notify('Your clip is ready.')}
  catch(e){console.error(e);notify('This browser couldn’t save the video. Try Save photo.',4000)}
  finally{recording=false;el('rec').hidden=true;el('friend').inert=false;last=undefined}
 });
 clipSupported().then(ok=>el('clip').hidden=!ok);
 button('continue',next);button('picture',()=>{if(friend){download(world,save,friend);notify('Your photo is ready.')}});button('resetView',resetView);
 el('full').hidden=!document.fullscreenEnabled&&!document.documentElement.webkitRequestFullscreen;
 button('full',async()=>{
  try{if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else await (document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen).call(document.documentElement)
  }catch{notify('Full screen is unavailable in this window.')}
 });
 for(const type of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(type,()=>{
  let f=!!(document.fullscreenElement||document.webkitFullscreenElement);el('full').innerHTML=icon(f?'shrink':'expand');el('full').title=f?'Exit full screen':'Full screen';el('full').setAttribute('aria-label',el('full').title)
 });
 modal.addEventListener('click',e=>{
  if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePanel();return}
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.cat!==undefined){
   let id=Number(b.dataset.cat);closePanel();hideHint();game.classList.add('meeting');act.beginCat(id,true);return;
  }
  switch(b.dataset.do){
   case 'close':closePanel();break;
   case 'save':download(world,save,null);break;
   case 'reset':openPanel('Start a new hunt?','<p>The cats will swap places and your current album will be cleared.</p><div class="btnrow"><button class="button ghost" data-do="album">Cancel</button><button class="button gold" data-do="confirm">New hunt</button></div>');break;
   case 'confirm':reset();break;
   case 'album':album();break
  }
 });
 canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);
 canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',e=>moving.delete(e.pointerId));
 canvas.addEventListener('pointerleave',()=>{aim.style.opacity='0'});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('wheel',e=>{
  e.preventDefault();if(act.pet||act.mode==='fly')return;
  world.zoom(Math.exp(-clamp(e.deltaY*(e.ctrlKey?.014:.0016),-.47,.47)),e.clientX,e.clientY)
 },{passive:false});
 window.addEventListener('keydown',key);
 window.addEventListener('keyup',e=>held.delete(e.key));
 window.addEventListener('blur',()=>{held.clear();moving.clear()});
 window.addEventListener('resize',()=>{if(recording)return;world.resize();world.fit(world.go.x,world.go.y,world.go.z);setAim(innerWidth/2,innerHeight/2)});
 document.addEventListener('visibilitychange',()=>{last=undefined});
}
function key(e){
 if(recording||modal.open||e.ctrlKey||e.metaKey||e.altKey)return;
 if((e.key==='Enter'||e.key===' ')&&e.target.tagName==='BUTTON')return;
 if(e.key==='Escape'){if(act.pet){next()}else if(hint)hideHint();else resetView();return}
 let k=e.key.toLowerCase();
 if(k==='m'&&!e.repeat){el('audio').click();return}
 if(act.pet){if((k===' '||k==='enter')&&!e.repeat){e.preventDefault();next()}return}
 if(k==='a'&&!e.repeat)album();
 if(k==='h'&&!e.repeat)suggest();
 if(k==='?'&&!e.repeat)help();
 if(k==='f'&&!e.repeat)el('full').click();
 if(['=','+','-','_'].includes(k)){e.preventDefault();world.zoom(k==='-'||k==='_'?.84:1.19)}
 if(k==='0')resetView();
 if(k.startsWith('arrow')){e.preventDefault();held.add(e.key);setAim(aimX,aimY);canvas.focus({preventScroll:true})}
 if((k===' '||k==='enter')&&!e.repeat){e.preventDefault();shoot(aimX,aimY,true)}
}
function setAim(x,y){
 aimX=x;aimY=y;aim.style.left=x+'px';aim.style.top=y+'px';aim.style.opacity='1';
}
function down(e){
 if(e.button!==0||act.mode==='fly'||act.mode==='return')return;
 canvas.setPointerCapture(e.pointerId);
 setAim(e.clientX,e.clientY);moving.set(e.pointerId,{x:e.clientX,y:e.clientY,originX:e.clientX,originY:e.clientY,dragged:false});
 if(moving.size>1)for(let p of moving.values())p.dragged=true;
}
function move(e){
 const x=e.clientX,y=e.clientY;
 if(act.pet)return;
 setAim(x,y);if(act.mode==='fly')return;
 if(!reduced){world.tilt.x=(x/innerWidth-.5)*1.85;world.tilt.y=(y/innerHeight-.5)*1.85}
 let p=moving.get(e.pointerId);if(!p)return;
 if(moving.size===2){
  let q=[...moving.values()].find(a=>a!==p);
  let old=Math.hypot(q.x-p.x,q.y-p.y),dist=Math.hypot(x-q.x,y-q.y);
  if(old>10&&dist>10)world.zoom(dist/old,(x+q.x)/2,(y+q.y)/2);
 }else if(p.dragged||Math.hypot(x-p.originX,y-p.originY)>(e.pointerType==='touch'?8:4)){
  if(!p.dragged&&world.go.z<1.08&&world.w/world.h>1.28&&world.w/world.h<2.2){
   world.zoom(1.32,p.x,p.y)
  }
  p.dragged=true;
  let g=world.go,s=makeWindow(world.w,world.h,g.z,g.x,g.y).scale;
  world.fit(g.x+(p.x-x)/s,g.y+(p.y-y)/s,g.z);
  aim.style.opacity='.35'
 }
 p.x=x;p.y=y
}
function up(e){
 let p=moving.get(e.pointerId);moving.delete(e.pointerId);
 if(!p||moving.size)return;
 if(p.dragged){setAim(innerWidth/2,innerHeight/2);return}
 if(act.pet){
  if(act.mode==='hug'){hearts(e.clientX,e.clientY,4);sound.play('purr',act.id)}
  return
 }
 shoot(e.clientX,e.clientY,e.pointerType==='touch')
}
function shoot(x,y,touch){
 if(act.mode==='bounce')act.setIdle();
 if(act.mode!=='idle'||modal.open||act.pet)return;
 const id=findTarget(world.targetsOnScreen(),x,y,save.caught,touch);
 const r=glove.getBoundingClientRect();
 act.toss(x,y,id,{x:r.left+r.width*.26,y:r.top+r.height*.25});
 glove.classList.remove('throwing');void glove.clientWidth;glove.classList.add('throwing');
 ++save.shots;write();if(save.shots>=2)showGuide=false;
}
function frame(ms){
 const dt=last===undefined?0:clamp((ms-last)*.001,0,.16);last=ms;
 if(document.hidden){requestAnimationFrame(frame);return}
 if(!recording&&!modal.open){
  time+=dt;
  if(!act.pet){
   if(held.size){let ix=+held.has('ArrowRight')-held.has('ArrowLeft'),iy=+held.has('ArrowDown')-held.has('ArrowUp');
    let {x,y,z}=world.go;
    let speed=dt*310;
    let tx=aimX+ix*speed,ty=aimY+iy*speed;
    let bx=clamp(tx,14,world.w-14),by=clamp(ty,14,world.h-14);
    if(tx!==bx||ty!==by)world.fit(x+(tx-bx)/world.window.scale,y+(ty-by)/world.window.scale,z);
    setAim(bx,by)
   }

   if(act.mode!=='fly')world.applyView(time,dt);
   viewControl();
   if(hint&&time<revealUntil){
    const {x,y}=world.project(hint.anchor);ring.style.left=x+'px';ring.style.top=y+'px';ring.hidden=false
   }else ring.hidden=true;
  }
  world.tick(reduced?1:time,hint?.id);
  act.update(dt);
  if(!act.pet&&game.classList.contains('meeting')){
   game.classList.remove('meeting');
   if(completeAfter||albumAfter){album(completeAfter);if(completeAfter){sound.play('win');celebrate(modal)};completeAfter=albumAfter=false}
  }
  world.render()
 }
 requestAnimationFrame(frame)
}
async function init(){
 const art=await loadArt();world=new Room(canvas,art);world.populate(save);
 act=new Action(world,sound,impact,meet,reduced);sync();listen();
 showGuide=save.shots<2;ready=true;world.tick(0,null);world.render();
 el('load').style.pointerEvents='none';el('load').style.opacity='0';setTimeout(()=>el('load').hidden=true,370);
 requestAnimationFrame(frame);if(save.caught.length===16)album(true)
}
init().catch(e=>{console.error(e);el('loading').innerHTML='The room couldn’t open. Use a browser with WebGL 2 enabled.<br><br><button class="button gold" style="margin:auto" onclick="location.reload()">Try again</button>'});
