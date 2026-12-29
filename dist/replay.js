import {Muxer,ArrayBufferTarget} from './mp4.js';
import {cast} from './cast.js';
import {clamp,smooth} from './logic.js';
const config={codec:'avc1.42001f',width:960,height:720,bitrate:4800000,framerate:24};
export async function clipSupported(){
 try{return !!(window.VideoEncoder&&window.VideoFrame&&(await VideoEncoder.isConfigSupported(config)).supported)}
 catch{return false}
}
// Render a deterministic four-second take. Only the stage is included, no screen or microphone access.
export async function recordClip(action,progress){
 const {w,pet,id}=action,{renderer}=w;
 const original={width:w.w,height:w.h,ratio:renderer.getPixelRatio(),t:action.t,mode:action.mode};
 const out=document.createElement('canvas');out.width=config.width;out.height=config.height;
 const c=out.getContext('2d',{alpha:false});
 const target=new ArrayBufferTarget(),muxer=new Muxer({target,video:{codec:'avc',width:out.width,height:out.height},fastStart:'in-memory'});
 let error=null;
 const encoder=new VideoEncoder({output:(chunk,meta)=>muxer.addVideoChunk(chunk,meta),error:e=>error=e});
 const count=96;
 try{
  encoder.configure({...config,avc:{format:'avc'}});
  w.w=out.width;w.h=out.height;renderer.setPixelRatio(1);renderer.setSize(w.w,w.h,false);
  const g=c.createLinearGradient(0,0,0,out.height);g.addColorStop(0,'#1c0604c7');g.addColorStop(.24,'#1b070000');g.addColorStop(.78,'#1b070000');g.addColorStop(1,'#1b0703cc');
  const start=action.leapTime*.92;
  for(let i=0;i<count;i++){
   if(error)throw error;
   const f=i/(count-1);action.t=start+(action.duration-start)*Math.min(1,f/.49)+Math.max(0,(f-.49)*4.35);
   action.catFrame();w.tick(50+i/24,null);w.render();
   c.drawImage(renderer.domElement,0,0);c.fillStyle=g;c.fillRect(0,0,960,720);
   c.save();c.textAlign='center';c.shadowColor='#270b08';c.shadowBlur=7;c.shadowOffsetY=2;
   c.fillStyle='#fff2d6';c.font='800 43px Fraunces, Georgia';
   c.fillText(cast[id].name+' found me',480,71);
   c.fillStyle='#ffdb9e';c.font='900 19px Nunito, sans-serif';c.fillText('P U R R S U I T',480,677);
   for(let j=0;j<6;j++){
    const h=clamp((f-.57-j*.041)/.24);
    c.globalAlpha=Math.sin(h*Math.PI);c.fillStyle=j%2?'#ff7170':'#ffd49a';c.font='900 '+(21+j*2)+'px Nunito, sans-serif';
    c.fillText('♥',605+Math.sin(j*35.3+h)*58,302-155*h);
   }
   c.restore();
   const frame=new VideoFrame(out,{timestamp:Math.round(i*1e6/24),duration:Math.round(1e6/24)});
   encoder.encode(frame,{keyFrame:i%48===0});frame.close();
   if(i%4===0){progress(Math.round((i+1)/count*100));await new Promise(r=>setTimeout(r,0))}
  }
  await encoder.flush();if(error)throw error;muxer.finalize();
  const link=document.createElement('a');let url=URL.createObjectURL(new Blob([target.buffer],{type:'video/mp4'}));
  link.href=url;link.download='Purrsuit-'+cast[id].name+'.mp4';document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000)
 }finally{
  if(encoder.state!=='closed')encoder.close();
  action.t=original.t;action.mode=original.mode;
  w.resize();action.catFrame();w.render();
 }
}
