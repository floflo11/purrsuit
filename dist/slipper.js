import * as THREE from './three.module.js';

const { sin,cos,abs,pow,PI,min,max,exp }=Math;
const tau=2*PI;
const sat=x=>max(0,min(1,x));
const bell=(x,width)=>exp(-x*x/(width*width));

// Each cell of the colour chart describes a stitch, including the contrasting heel.
function woolChart(col,row){
  const dx=abs((col+12)%24-12), dy=abs(row-70);
  const a=min(dx,dy),b=max(dx,dy);
  const edge=abs(col-48)/48;
  const heel=pow((row-47)/15,2)+pow((edge-1)/.40,2)<1;
  if(row<17||heel)return 1;
  if(row===18||row===23||dy===15||dy===20||row===97)return 1;
  if(dy===13||dy===22||row===20)return (col>>1)%2;
  if(dy<12){
    const flake=b<10&&(!a||a===b&&b<=6||b-a===5&&a<3||a===1&&b===2||a===2&&b<=4||a===4&&b===5);
    return flake||abs(dx-12)+dy<2||abs(dx-12)+abs(dy-8)<2?1:0;
  }
  if(row>=27&&row<=40){
    const x=abs(col%12-6), y=abs(row-34);
    return +(x+y===5||x+y<2||x===6&&!y);
  }
  return 0;
}

function textile(plaid){
  const width=plaid?512:960, height=plaid?512:1080;
  const data=new Uint8Array(width*height*4);
  let seed=45721;
  function jitter(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296-.5}
  function warp(n){
    n=abs((n+128)%128-64);
    if(n<1.6)return [197,151,86];
    if(n<4.1)return [131,43,32];
    if(n<8||n>48&&n<54)return [12,29,27];
    if(n<24)return [24,43,44];
    if(n<27)return [148,63,47];
    if(n<43)return [35,83,66];
    if(n>57&&n<59)return [214,173,108];
    return [42,97,73];
  }
  const yarn=[[248,231,192],[179,26,35]];
  let k=0;
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    let shade, r,g,b;
    if(plaid){
      const across=warp(i),along=warp(j),t=((i+j)%6<3)?.85:.15;
      r=across[0]*t+along[0]*(1-t);
      g=across[1]*t+along[1]*(1-t);
      b=across[2]*t+along[2]*(1-t);
      shade=.95+.23*jitter()+.05*sin((i-j)*2.09);
    }else{
      // Two inclined yarn strands per knit loop, with darker interstices.
      const u=i/10+.047*sin(j*.082)+.023*cos(.041*i+j*.06);
      const f=u-Math.floor(u),x=abs(f-.5);
      const v=j/10-1.14*x+.055*sin(i*.037);
      const row=Math.floor(v),w=v-row;
      const loop=pow(.5-.5*cos(tau*x*2+.38*sin(w*tau)),.36);
      const rib=row>94&&Math.floor(u)%3===0?.79:1;
      shade=(.66+.37*loop+.09*sin(w*PI)+.045*sin(32*x-12*w)+.21*jitter())*rib;
      if(row===93)shade*=.74;
      [r,g,b]=yarn[woolChart(Math.floor(u+96)%96,row)];
    }
    data[k++]=min(255,r*shade); data[k++]=min(255,g*shade);
    data[k++]=min(255,b*shade); data[k++]=255;
  }
  const map=new THREE.DataTexture(data,width,height);
  map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipMapLinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  return new THREE.MeshStandardMaterial({map,roughness:1,vertexColors:true});
}

function surface(rows,cols,material,point){
  const pos=[],uv=[],color=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows;
    const [x,y,z,s,t,ao]=point(u,v);
    pos.push(x,y,z);uv.push(s,t);color.push(ao,ao,ao);
    if(i<cols&&j<rows){
      const k=j*(cols+1)+i;
      indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);
    }
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geom.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
  geom.setIndex(indices);geom.computeVertexNormals();
  const ns=geom.attributes.normal;
  for(let j=0;j<=rows;j++){
    const i=j*(cols+1);
    const n=new THREE.Vector3().fromBufferAttribute(ns,i).add(new THREE.Vector3().fromBufferAttribute(ns,i+cols)).normalize();
    ns.setXYZ(i,n.x,n.y,n.z);ns.setXYZ(i+cols,n.x,n.y,n.z);
  }
  return new THREE.Mesh(geom,material);
}

// Rows trace two independent curves along instep and sole, then bend round the heel.
const profile=[
  // x, half breadth, instep y/z, sole y/z, knitting chart row
  [.017,.0001,.039,-.211,.038,-.211,0],
  [.017,.031,.059,-.206,.018,-.206,4],
  [.015,.051,.076,-.190,.006,-.188,9],
  [.012,.063,.080,-.164,.001,-.16,15],
  [.011,.065,.084,-.14,.001,-.131,20],
  [.008,.064,.096,-.114,.002,-.103,26],
  [.005,.060,.120,-.086,.009,-.071,33],
  [.002,.063,.149,-.070,.003,-.032,40],
  [-.002,.071,.182,-.060,.001,.021,48],
  [-.007,.074,.210,-.045,.017,.059,55],
  [-.014,.075,.228,-.016,.056,.077,62],
  [-.022,.074,.246,.015,.092,.094,69],
  [-.034,.075,.258,.044,.117,.110,76],
  [-.050,.077,.267,.078,.125,.14,83],
  [-.064,.080,.278,.105,.127,.168,89],
  [-.076,.079,.287,.128,.135,.189,94],
  [-.088,.081,.297,.154,.145,.214,100],
  [-.100,.082,.305,.181,.151,.241,106],
  [-.113,.080,.313,.212,.16,.271,108]
];
const spline=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
function knit(u,v){
  const p=v*(profile.length-1),j=min(profile.length-2,Math.floor(p));
  const [cx,r,top,zt,base,zb,row]=profile[j].map((_,i)=>spline(profile[max(0,j-1)][i],profile[j][i],profile[j+1][i],profile[min(j+2,profile.length-1)][i],p-j));
  const angle=tau*(u-.5),s=sin(angle),c=cos(angle);
  const rib=sat((row-89)/4), bend=sat((row-39)/48);
  const wave=sin(3*angle+v*22)*.95+sin(5*angle+v*17)*.52;
  const k=row+wave;
  const ripple=.023*sin(.91*k)*bell(k-79,14)+.014*cos(angle*32)*rib-.028*bell(k-91,1.2)+.024*bell(k-94,1.4);
  const xi=s*(1+ripple),yi=c*(1+ripple);
  const x=cx+r*xi*(1-.06*bend)+bend*c*.008;
  const lift=.079*pow(sat((43-row)/43),1.28);
  const y=max(.0002,(top+base)/2+(top-base)*yi*.5)+lift;
  const z=(zt+zb)/2+(zt-zb)*yi*.5+bend*xi*.029;
  return [x,y,z,u,row/108,(.54+.46*sat(y/.055))*(1-.27*sat((row-97)/8))+ripple*1.45];
}

function flannel(u,v){
  const a=tau*(u-.5),s=sin(a),c=cos(a);
  const hem=.006*cos(2*a)+.004*sin(3*a);
  const d=v*.79+hem;
  const t=d+.014*sin(2*a+d*9)+.009*cos(3*a-14*d);
  const fold=.81*bell(t-.11,.026)-.51*bell(t-.15,.014)+.91*bell(t-.181,.025)
    -.48*bell(t-.197,.017)+.74*bell(t-.242,.032)+.3*sin(49*t+.42*cos(7*a))*exp(-3*d);
  const channel=.004*sin(7*a+8*d)+.002*sin(11*a-d*4)+.003*cos(4*a-d*5.1);
  const rim=bell(d-hem-.003,.005), seam=bell(d-hem-.045,.002);
  const r=.088+.026*sat(d/.18)+channel+.014*fold*sat(d/.05)+.003*rim-.002*seam-.011*bell(v,.006);
  const x=-.089-.40*d+r*(.927*s+.108*c);
  const y=.216+.365*d+r*.949*c;
  const z=.184+d+r*(.37*s-.30*c);
  const shade=(.92+.20*fold+channel*16-.23*seam-.32*bell(v,.007))*(.66+.34*sat(.5+.71*c));
  return [x,y,z,u*1.5,(v<.056?(1.3*v+.41):v)*1.9,shade];
}

function shadow(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'rgba(37,13,5,.68)');grad.addColorStop(.57,'rgba(32,12,4,.43)');grad.addColorStop(1,'rgba(38,13,5,0)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.228,.44),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false}));
  mesh.rotation.x=-PI/2;mesh.position.set(.006,.0001,-.069);
  return mesh;
}

export function makeSlipper(){
  const root=new THREE.Group();
  const sock=surface(160,96,textile(false),knit);
  const pants=surface(172,80,textile(true),flannel);
  sock.name='Fair Isle sock';pants.name='Tartan cuff';
  const sole=shadow(),heel=sole.clone();
  heel.position.set(0,.0002,.012);heel.scale.set(.82,.43,1);
  root.add(sock,pants,sole,heel);
  return root;
}
