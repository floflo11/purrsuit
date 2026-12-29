import * as T from './three.module.js';

const V = T.Vector3, { sin, cos, PI, max, min, abs, exp } = Math, tau = 2 * PI;
const clamp = x => max(0, min(1, x));
const S = (a,b,x) => { const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };
const lerp = (a,b,t) => a+(b-a)*t;

// A series of elliptical rings, with a continuous seam and a dense undercoat.
function loft(length, width, material, colorAt) {
  const geom=new T.BufferGeometry(), pos=new T.BufferAttribute(new Float32Array((length+1)*width*3),3);
  const uv=new T.BufferAttribute(new Float32Array(pos.count*2),2);
  const rgb=new T.BufferAttribute(new Float32Array(pos.count*3),3), index=[];
  for(let j=0;j<=length;j++) for(let i=0;i<width;i++) {
    const a=j*width+i,b=j*width+(i+1)%width;
    if(j<length)index.push(a,b,a+width, b,b+width,a+width);
    const c=colorAt(j/length,i*tau/width);
    uv.setXY(a,i/width,j/length);
    rgb.setXYZ(a,c.r,c.g,c.b);
  }
  geom.setIndex(index); geom.setAttribute('uv',uv); geom.setAttribute('position',pos); geom.setAttribute('color',rgb);
  const mesh=new T.Mesh(geom,material);
  mesh.frustumCulled=false;
  function draw(ring) {
    for(let j=0;j<=length;j++) {
      const [x,y,z,ax,ay,az,bx,by,bz]=ring(j/length,j);
      for(let i=0;i<width;i++) {
        const a=cos(i*tau/width),b=sin(i*tau/width);
        pos.setXYZ(j*width+i,x+ax*a+bx*b,y+ay*a+by*b,z+az*a+bz*b);
      }
    }
    pos.needsUpdate=true;
    geom.computeVertexNormals();
  }
  return {mesh,draw};
}

// Roots use barycentric coordinates on the moving skin. Tips trail along the coat.
function comb(surface, count, length, rng, material, direction) {
  const skin=surface.geometry, idx=skin.index.array, pos=skin.attributes.position.array;
  const colors=skin.attributes.color.array, geom=new T.BufferGeometry();
  const p=new T.BufferAttribute(new Float32Array(count*9),3), n=new T.BufferAttribute(new Float32Array(count*9),3);
  const c=new T.BufferAttribute(new Float32Array(count*9),3), strands=[];
  for(let k=0;k<count;k++){
    const i=Math.floor(rng()*idx.length/3)*3;
    const ia=idx[i]*3,ib=idx[i+1]*3,ic=idx[i+2]*3;
    const u=rng(),v=rng()*(1-u),w=1-u-v;
    const scale=(.68+rng()*.75),r=.00049+rng()*.00075;
    const nx=rng()-.5,ny=rng()-.5,nz=rng()-.5;
    const l=length*(.45+rng()*.78);
    strands.push([ia,ib,ic,u,v,w,r,nx,ny,nz,l]);
    for(let j=0;j<3;j++){
      const vcol=(u*colors[ia+j]+v*colors[ib+j]+w*colors[ic+j])*scale;
      c.array[9*k+j]=c.array[9*k+3+j]=vcol*.88;
      c.array[9*k+6+j]=vcol*1.13;
    }
  }
  geom.setAttribute('position',p);geom.setAttribute('normal',n);geom.setAttribute('color',c);
  const tuft=new T.Mesh(geom,material);tuft.frustumCulled=false;surface.add(tuft);
  function update(){
    const norm=skin.attributes.normal.array;
    for(let k=0;k<count;k++) {
      const [a,b,c,u,v,w,r,rx,ry,rz,len]=strands[k];
      const x=pos[a]*u+pos[b]*v+pos[c]*w,y=pos[a+1]*u+pos[b+1]*v+pos[c+1]*w,z=pos[a+2]*u+pos[b+2]*v+pos[c+2]*w;
      const nx=norm[a],ny=norm[a+1],nz=norm[a+2];
      const dx=(ny*rz-nz*ry)*r,dy=(nz*rx-nx*rz)*r,dz=(nx*ry-ny*rx)*r;
      p.setXYZ(3*k,x-dx,y-dy,z-dz);
      p.setXYZ(3*k+1,x+dx,y+dy,z+dz);
      p.setXYZ(3*k+2,x+(nx*.68+rx*.22+direction[0])*len,y+(ny*.68+ry*.22+direction[1])*len,z+(nz*.68+rz*.22+direction[2])*len);
      for(let h=0;h<3;h++) n.setXYZ(3*k+h,nx,ny,nz);
    }
    p.needsUpdate=n.needsUpdate=true;
  }
  return update;
}
function shadowTexture(){
  const size=96,rgba=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++){
    const r2=((i%size+.5)*2/size-1)**2+((Math.floor(i/size)+.5)*2/size-1)**2;
    rgba.set([255,255,255,Math.round(255*max(0,1-r2)**3)],i*4);
  }
  const t=new T.DataTexture(rgba,size,size);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
}

function headSurface(portrait,eyes,eyeWidth,eyeHeight) {
  const h=.251,w=h*T.MathUtils.clamp((portrait.image?.width||1)/(portrait.image?.height||1),.84,1.07);
  const geom=new T.PlaneGeometry(w,h,60,66);
  const pos=geom.attributes.position,uv=geom.attributes.uv;
  for(let i=0;i<pos.count;i++){
    const u=uv.getX(i),v=1-uv.getY(i),x=u-.5,y=.47-v;
    const brow=exp(-6*x*x-6*y*y);
    const nose=exp(-88*x*x-95*(y+.15)**2);
    const cheeks=exp(-100*(abs(x)-.12)**2-110*(y+.22)**2);
    const bib=S(.69,1,v);
    const depth=.016+.065*brow+.021*nose+.014*cheeks-.022*S(.72,.99,v)-.038*S(.35,.5,abs(x));
    pos.setXYZ(i,x*w*(1-.36*bib),(.5-v)*h+.024*bib*abs(x)*2,depth);
  }
  geom.computeVertexNormals();
  const blink={value:0},twitch={value:0};
  const mat=new T.MeshBasicMaterial({map:portrait,transparent:true,depthWrite:true,alphaTest:.03,toneMapped:false});
  const left=eyes?.[0]||[.34,.47],right=eyes?.[1]||[.66,.47];
  const el=new T.Vector2(left[0],1-left[1]),er=new T.Vector2(right[0],1-right[1]);
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{catBlink:blink,catEar:twitch,eyeA:{value:el},eyeB:{value:er},
      eyeRadius:{value:new T.Vector2((eyeWidth||.136)*.55,(eyeHeight||.10)*.61)}});
    shader.vertexShader='uniform float catEar;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float movable=smoothstep(0.8,1.,uv.y)*(1.-smoothstep(.24,.48,uv.x));
      transformed.x-=catEar*movable*.018;
      transformed.y-=catEar*movable*.012;
      transformed.z+=catEar*movable*.008;
    `);
    shader.fragmentShader=`
      uniform float catBlink;
      uniform vec2 eyeA,eyeB,eyeRadius;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=vMapUv;
      vec2 eye=p.x<.5 ? eyeA : eyeB;
      vec2 q=(p-eye)/eyeRadius;
      float lid=q.y+.11-.21*q.x*q.x;
      float aperture=sqrt(max(0.,1.-q.x*q.x))*(1.-catBlink);
      if(catBlink>.002 && dot(q,q)<1.89){
        // Roll two folds of fur over each iris. A curved dark line separates the lids.
        float side=sign(lid);
        vec2 samplePoint=vec2(p.x+.013*q.y*q.x,eye.y+side*(1.59-.30*q.x*q.x-.51*abs(q.y))*eyeRadius.y);
        vec3 fur=texture2D(map,samplePoint).rgb;
        float edge=abs(lid)-aperture;
        float rim=smoothstep(.015,.103,edge);
        float fade=1.-smoothstep(.77,1.65,dot(q,q));
        float coverage=smoothstep(-.072,.0,edge)*fade*smoothstep(0.,.13,catBlink);
        diffuseColor.rgb=mix(diffuseColor.rgb,fur*(.025+.91*rim),coverage);
      }
      float edge=1.-smoothstep(.25,.5,abs(p.x-.5));
      float ruff=smoothstep(.015,.215,p.y-.095*(1.-edge));
      diffuseColor.a*=ruff;
      diffuseColor.rgb*=vec3(1.,.958,.913)*(.85+.15*edge)*(.79+.21*smoothstep(0.,.27,p.y));
    `);
  };
  const face=new T.Mesh(geom,mat);
  face.name='face';face.frustumCulled=false;
  const localCamera=new V(),world=new V();
  face.onBeforeRender=(_r,_s,camera)=>{
    camera.getWorldPosition(world);
    localCamera.copy(world);face.parent.worldToLocal(localCamera);
    const yaw=Math.atan2(localCamera.x,localCamera.z),pitch=-Math.atan2(localCamera.y,Math.hypot(localCamera.x,localCamera.z));
    face.rotation.set(T.MathUtils.clamp(pitch,-1.15,.25)*.91+(face.userData.nod||0),
      T.MathUtils.clamp(yaw,-.78,.78)*.8,face.userData.tilt||0,'YXZ');
    face.updateMatrixWorld(true);
  };
  return {face,blink,twitch};
}

export function makeCat({fur=0xba763b,accent=0xf0dbb7,pattern='',portrait,eyes,eyeWidth,eyeHeight}){
  const root=new T.Group();root.name='cat';
  const body=new T.Group();root.add(body);
  let seed=(fur*31337+accent)>>>0;
  const rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  const base=new T.Color(fur),light=new T.Color(/ragdoll/i.test(pattern)?0xfff3e9:accent),dark=base.clone().multiplyScalar(.31);
  const striped=/tabby|maine|bengal|strip|lynx|tiger|mackerel|marbl/i.test(pattern);
  const spotted=/calico|tort|tricolou?r|bengal/i.test(pattern);
  const bib=/tux|calico|mitten|pieba|snowshoe|bicolou?r|ragdoll|and white/i.test(pattern);
  const point=/siam|point|snowshoe|birman/i.test(pattern);
  const fluffy=/long|angora|persian|maine|siber|fluff|ragdoll|forest/i.test(pattern);
  const bare=/sphynx|hairless/i.test(pattern);
  const skin=new T.MeshStandardMaterial({roughness:1,metalness:0,vertexColors:true});
  // Anisotropic guard hairs are stable in UV space even on a moving leg.
  if(!bare)skin.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 fiberUv;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nfiberUv=uv;');
    shader.fragmentShader=`
      varying vec2 fiberUv;
      float hashFiber(vec2 q) {
        vec3 p = fract(vec3(q.xyx)*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float fiberNoise(vec2 q) {
        vec2 ij=floor(q), f=fract(q);
        f=f*f*(3.-2.*f);
        return mix(mix(hashFiber(ij),hashFiber(ij+vec2(1.,0.)),f.x),mix(hashFiber(ij+vec2(0.,1.)),hashFiber(ij+1.),f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvF=vec2(fiberUv.x*342.+sin(fiberUv.y*17.+fiberUv.x*35.)*.75,fiberUv.y*39.);
      diffuseColor.rgb*=.56+.56*fiberNoise(uvF)+.30*fiberNoise(uvF*2.29);
    `);
  };
  const fleece=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  fleece.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;');
  };
  fleece.visible=!bare;
  const coat=(u,a,part)=>{
    const c=base.clone(),side=cos(a),up=sin(a);
    let stripe=sin(51*u+2.9*up+.63*sin(a*3+u*18)+.27*sin(a*8+u*9));
    if(part==='tail')stripe=cos(55*u+sin(a)*.62);
    if(part==='leg')stripe=cos(23*u+.8*sin(a*2));
    if(striped)c.lerp(dark,.65*S(.19,.99,stripe));
    if(/bengal/i.test(pattern)) {
      const z=sin(43*u+4.8*up+sin(6*a+u*18))+.86*sin(a*7.3+.62*sin(u*33));
      c.lerp(new T.Color(0x28170e),.91*S(.26,.07,abs(z-.6)));
    }else if(spotted) {
      const cloud=sin(14*u+4*side+5*up)+.7*cos(a*3.3+18*u)+.5*sin(4*a-39*u);
      c.lerp(new T.Color(0x291c19),S(.05,.5,cloud)).lerp(new T.Color(0xcf793b),S(-.23,-.65,cloud));
    }
    if(part==='body'){
      if(bib)c.lerp(light,S(.1,-.5,up-.8*S(.68,.95,u)));
      c.multiplyScalar(.81+.29*S(-.5,1,up));
      if(!bib && !point) c.lerp(light,.21*S(.76,.98,u)*S(.8,-.34,up));
    }else if(part==='leg'){
      if(bib)c.lerp(light,S(.66,.83,u+.04*sin(a*2)));
      if(point)c.lerp(new T.Color(0x372523),.9*S(.35,.91,u));
      c.multiplyScalar(.74+.21*u);
    }else if(part==='tail'){
      if(point)c.lerp(new T.Color(0x352421),.89);
      if(striped)c.lerp(dark,S(.88,.98,u));
    }
    return c.multiplyScalar(.82+.35*rng());
  };
  const torso=loft(72,56,skin,(u,a)=>coat(u,a,'body'));
  const upper=[[-.246,.23,.0001,.0001],[-.21,.222,.068,.078],[-.162,.222,.089,.108],[-.09,.225,.086,.099],[-.02,.222,.081,.096],[.055,.222,.085,.099],[.13,.225,.091,.109],[.18,.254,.077,.091],[.21,.284,.054,.064],[.22,.30,.0001,.0001]];
  const spline=new T.CatmullRomCurve3(upper.map(([z,y,width])=>new V(z,y,width)));
  const spine=new T.CatmullRomCurve3(upper.map((a,i)=>new V(i,a[3],0)));
  torso.draw(u=>{
    const pt=spline.getPoint(u),h=spine.getPoint(u).y;
    return [0,pt.y,pt.x,pt.z,0,0,0,h,0];
  });
  torso.mesh.name='body';body.add(torso.mesh);
  comb(torso.mesh,16500,fluffy?.016:.009,rng,fleece,[0,-.25,-.58])();
  const shadowTex=shadowTexture();
  function shade(sx,sz,opacity) {
    const o=new T.Mesh(new T.PlaneGeometry(sx,sz),new T.MeshBasicMaterial({color:0x281912,transparent:true,opacity,map:shadowTex,depthWrite:false}));
    o.rotation.x=-PI/2;o.position.y=.001;root.add(o);return o;
  }
  const floor=shade(.50,.82,.64);floor.position.z=.016;
  const legs=[];
  for(const fore of [true,false]) for(const sign of [-1,1]){
    const leg=loft(24,22,skin,(u,a)=>coat(u,a,'leg'));root.add(leg.mesh);
    const paw=new T.Group();root.add(paw);paw.name=fore?'forepaw':'hindpaw';
    const footTone=coat(.956,0,'leg').lerp(coat(1,.74,'leg'),.48);
    const plush=new T.MeshStandardMaterial({roughness:1,vertexColors:true});
    if(!bare)plush.onBeforeCompile=shader=>{
      skin.onBeforeCompile(shader);
      shader.fragmentShader=shader.fragmentShader.replace('342.','63.').replace('39.','16.').replace('*.75,fiberUv','*.23,fiberUv');
    };
    function footGeo(w,h){
      const g=new T.SphereGeometry(1,w,h),pos=g.attributes.position;
      const colors=new T.BufferAttribute(new Float32Array(pos.count*3),3);
      for(let i=0;i<pos.count;i++){
        const l=(.82+rng()*.23)*(.84+.15*pos.getY(i));
        colors.setXYZ(i,footTone.r*l,footTone.g*l,footTone.b*l);
      }
      g.setAttribute('color',colors);
      return g;
    }
    const pad=new T.Mesh(footGeo(20,14),plush);pad.scale.set(.027,.023,.033);pad.position.set(0,.022,.006);paw.add(pad);
    for(let k=-1;k<=1;k++){
      const toe=new T.Mesh(footGeo(14,10),plush);
      toe.scale.set(.0125,.016,.019);toe.position.set(k*.015,.015,.026-.004*abs(k));paw.add(toe);
    }
    const spot=shade(.126,.185,.61), furUpdate=comb(leg.mesh,880,fluffy?.009:.005,rng,fleece,[0,-.62,0]);
    legs.push({fore,sign,leg,paw,spot,furUpdate});
  }
  const skull=new T.Group();body.add(skull);
  const dome=new T.Mesh(new T.SphereGeometry(1,36,24),new T.MeshStandardMaterial({color:bib?light:base,roughness:1}));
  dome.scale.set(.059,.056,.059);dome.position.set(0,-.002,-.019);skull.add(dome);
  const {face,blink,twitch}=headSurface(portrait,eyes,eyeWidth,eyeHeight);skull.add(face);
  const tail=loft(68,22,skin,(u,a)=>coat(u,a,'tail'));
  tail.mesh.name='tail';root.add(tail.mesh);
  const tailFur=comb(tail.mesh,3150,fluffy?.02:.009,rng,fleece,[0,-.09,-.04]);
  const nodes=Array.from({length:13},()=>new V());
  const curl=new T.CatmullRomCurve3(nodes);
  const tangent=new V(),normal=new V(),binormal=new V(),pt=new V();
  let embracedAt=null;
  function pose(time,walk=0,cuddle=0,legPosition=null){
    const t=time, stride=t*11.5, w=clamp(walk), hug=clamp(cuddle), lean=legPosition?.x>0?1:-1;
    const breathe=.002*sin(4.8*t),bounce=.005*w*cos(stride*2)+breathe-.008*hug;
    body.position.set(.008*w*sin(stride)+lean*.022*hug,bounce,0);
    body.rotation.set(.014*w*sin(stride*2),.021*w*cos(stride)+lean*.047*hug,-lean*.026*hug);
    const nuzzle=sin(t*4.6);
    skull.position.set(.007*sin(stride+.6)*w+lean*(.044+.009*nuzzle)*hug,.357+.004*w*cos(2*stride-.5)+.008*nuzzle*hug,.186+.008*w*sin(2*stride));
    face.userData.tilt=.035*w*sin(stride)+.025*sin(t*2.9)-lean*hug*(.197+.087*sin(4*t));
    face.userData.nod=.043*hug*nuzzle+.017*w*sin(stride*2);
    if(hug<.8)embracedAt=null;
    else if(embracedAt===null)embracedAt=t;
    const wink=embracedAt===null?0:(t-embracedAt)%4.85;
    blink.value=S(.51,.69,wink)*(1-S(.8,.99,wink));
    twitch.value=exp(-(((t+.31)%3.04-1.29)**2)*104);
    const shoulders=body.position.x;
    for(const {fore,sign,leg,paw,spot,furUpdate} of legs) {
      const phase=stride+(sign>0?PI:0)+(fore?0:PI+.61);
      const lifting=max(0,sin(phase)),step=w*lifting**1.8;
      const sy=(fore?.294:.288)+bounce;
      const gz=fore?.142:-.163,gx=sign*(fore?.057:.064);
      const fz=gz+(fore?.013:0)-.081*w*cos(phase)+.012*(sign*lean)*hug;
      const fx=gx+.008*sign*step+lean*.009*hug, fy=step*.048;
      paw.position.set(fx,fy,fz);paw.rotation.y=-sign*.055;
      spot.position.set(fx,.002,fz+.011);spot.material.opacity=.82-step*.62;
      leg.draw(u=>{
        const thigh=S(.18,.69,u),ankle=S(.46,.94,u);
        const x=lerp(gx*.82+shoulders,fx,S(0,.75,u)),y=lerp(sy,fy+.016,u);
        const z=lerp(gz,fz,u)+(fore?-.024:.047)*sin(PI*u)-(fore?0:.036)*sin(PI*2*max(0,u-.42))+.012*step*sin(PI*u);
        const r=(fore?.044:.052)-(fore?.021:.03)*thigh+.001*ankle;
        const radius=r*(1-.22*S(.86,1,u))*Math.sqrt(S(-.025,.202,u));
        return [x,y,z,radius,0,0,0,0,radius*(fore?1.08:1.12+.48*(1-thigh))];
      });furUpdate();
    }
    const lx=legPosition?.x??-.22, lz=legPosition?.z||0, ly=Math.max(.067,legPosition?.y||.14);
    const swish=.055*sin(t*3)+.027*w*cos(stride);
    for(let j=0;j<nodes.length;j++){
      const u=j/(nodes.length-1);
      const x=shoulders*(1-u)+u*(swish-lean*.151)+.036*sin(u*6.1+t*3)*u;
      const y=.27+bounce+.342*sin(u*1.65)-.068*S(.78,1,u);
      const z=-.198-.159*sin(u*PI*.98)-.056*u+.036*S(.75,1,u)*sin(t*2.1);
      const a=(j-3)/9*(PI*1.29),r=(fluffy?.12:.11)+.005*cos(a*2)+.012*S(.75,1,u);
      let qx=lx+lean*r*sin(a),qy=ly-.019+.043*u+.004*sin(5*t+u*5),qz=lz-r*cos(a);
      if(j<3){
        const f=j/3;
        qx=lerp(shoulders,lx,f);qy=lerp(.269+bounce,ly-.008,f);qz=lerp(-.199,lz-.122,f)-.066*sin(f*PI);
      }
      const sweep=S(.18*u,.76+.24*u,hug);
      if(j<3){
        nodes[j].set(lerp(x,qx,sweep),lerp(y,qy,sweep),lerp(z,qz,sweep));
      }else{
        // Interpolate the arc in polar space so a winding tail cannot cross the ankle.
        const reach=S(.06*u,.65+.16*u,hug);
        const angle=lerp(Math.atan2(lean*(x-lx),lz-z),a,S(.11*u,.76+.24*u,hug));
        const radius=lerp(Math.hypot(x-lx,z-lz),r,reach);
        const lateral=lean*radius*sin(angle),forward=-radius*cos(angle);
        // The player's ankle is flexed. Send the front half of the spiral up
        // over the knitted instep and down again beside the inside edge.
        const overSock=S(-.042,.095,forward)*S(.06,.78,hug);
        const outer=S(.03,.11,lateral*lean);
        const rise=(.151+.004*outer)*overSock;
        const cuff=overSock*S(-.12,.098,lateral*lean);
        const bendBehind=S(.027,.093,lateral*lean)*S(0,.091,forward)*S(.24,.86,hug);
        const tip=S(.851,1,u)*S(.74,1,hug);
        nodes[j].set(lx+lateral+lean*(.029*cuff+.01*bendBehind+.041*tip),
          lerp(y,qy,sweep)+rise-.038*bendBehind-.135*tip,
          lz+forward+.044*overSock+.039*tip);
      }
    }
    normal.set(1,0,0);
    tail.draw((u,i)=>{
      curl.getPoint(u,pt);curl.getTangent(u,tangent);
      if(i===0 && abs(tangent.x)>.85)normal.set(0,1,0);
      binormal.crossVectors(tangent,normal).normalize();
      normal.crossVectors(binormal,tangent).normalize();
      const r=(fluffy?.035:.0265)*(1-.25*u)*(1-.985*S(.915,1,u));
      return [pt.x,pt.y,pt.z,r*normal.x,r*normal.y,r*normal.z,r*binormal.x,r*binormal.y,r*binormal.z];
    });tailFur();
  }
  pose(0,0,0);
  function dispose(){
    const disposable=new Set([shadowTex]);
    root.traverse(o=>{ if(o.geometry)disposable.add(o.geometry);if(o.material)disposable.add(o.material); });
    disposable.forEach(o=>o.dispose());root.removeFromParent();
  }
  return {root,pose,dispose};
}
