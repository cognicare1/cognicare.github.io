import {routeFor,place,movesAt,buildTime,remaining,faceOffset} from './assembly.js?v=7'
import * as T from './assets/three.js'
import {scenes,clamp,smooth,connect} from './story.js?v=7'
const $=s=>document.querySelector(s), canvas=$('canvas'), stage=$('#stage')
const V=T.Vector3
const motion=matchMedia('(prefers-reduced-motion: reduce)')

// Soft studio lights in view space. The visor reflects two broad strip lights.
const vertexShader=`
 varying vec3 N;
 varying vec3 local;
 void main(){
  local=position;
  N = normalMatrix * normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
 }`
const fragmentShader=`
 varying vec3 N;
 varying vec3 local;
 uniform float kind;
 uniform float highlight;
 uniform float portrait;
 uniform vec2 power;
 uniform sampler2D welcome;
 uniform sampler2D home;
 float strip(float a, float b, float width) {
  return exp(-pow(abs(a-b)/width,2.));
 }
 void main(){
  vec3 n=normalize(N);
  if(n.z<0.)n=-n;
  float edge=pow(1.-n.z,3.);
  float key=max(0.,dot(n,normalize(vec3(-.85,1.,.45))));
  float right=max(0.,dot(n,normalize(vec3(.88,.3,-.42))));
  float bounce=max(0.,dot(n,normalize(vec3(.55,-.3,.8))));
  float light=.19+.62*key+.17*bounce+right*.7+edge*.12+.1*n.y;
  float sheen=strip(n.x,-.45,.16)*strip(n.y,.52,.28)+.48*strip(n.x,.79,.075)*strip(n.y,.28,.6);
  float tone=.13+light*.88+sheen*.17;
  tone+=portrait*(-.15+.15*key+.05*edge);
  float opacity=1.;
  if(kind==1.)tone=light*.73+.18*sheen;
  if(kind==2.)tone=.045+light*.21+.2*sheen;
  if(kind==3.){tone=.11+light*.39+sheen*.2;opacity=.5;}
  if(kind==4.)tone=.25+light*.75;
  if(kind==7.){
   float diagonal=local.x+.5*(local.y-36.);
   tone=.045+.09*smoothstep(-10.,15.,diagonal)+.095*strip(diagonal,10.,10.);
  }
  if(kind==6.){
   // Continuous curvature across the two halves of the visor.
   vec3 glass=normalize(vec3(local.x*.072,(local.y-76.)*.065+.36,1.));
   n=normalize(mat3(viewMatrix)*glass);
   float g=n.x-.28*n.y;
   tone=.022+.14*strip(g,-.43,.15)+.12*strip(g,.72,.07)+.12*strip(n.y,.55,.19);
  }
  vec3 color=vec3(tone)*vec3(.994,.996,1.);
  if(kind==7. && power.x>0. && dot(local.yz,vec2(.5,.8660254))>33.47){
   vec2 uv=vec2((local.x+17.36)/34.4,(45.75-local.y)/16.758);
   if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThanEqual(uv,vec2(1.)))){
    vec3 ui=mix(texture2D(welcome,uv).rgb,texture2D(home,uv).rgb,power.y);
    color=mix(color,ui,power.x);
   }
  }
  if(kind==5.)color=vec3(.8,.16,.1)*light;
  gl_FragColor=vec4(mix(color,vec3(1.),highlight*.32),opacity);
 }`
async function geometry(url){
 const data=await fetch(url)
 if(!data.ok)throw Error('Could not load '+url)
 const raw=await new Response(data.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const parts=[]
 for(let p=0;p<raw.byteLength;){
  const [s,j,c,n,m]=new Uint32Array(raw.slice(p,p+20));p+=20
  const v=new Int16Array(raw,p,n*3);p+=n*6
  const end=p+m*(n>65535?4:2)
  const indices=n>65535?new Uint32Array(raw.slice(p,end)):new Uint16Array(raw,p,m)
  p=end
  const positions=new Float32Array(v.length)
  for(let k=0;k<v.length;k++)positions[k]=v[k]/300
  // The CAD export paired the brackets. Keep each half on its own path.
  const split=j===65&&(s===72||s===75)
  for(const half of split?[-1,1]:[0]){
   let xyz=positions,idx=indices
   if(split){
    const remap=new Map(),points=[],faces=[]
    for(let k=0;k<m;k+=3){
     if(positions[indices[k]*3]*half<0)continue
     for(let l=k;l<k+3;l++){
      const old=indices[l]
      if(!remap.has(old)){
       remap.set(old,points.length/3)
       points.push(...positions.subarray(3*old,3*old+3))
      }
      faces.push(remap.get(old))
     }
    }
    xyz=Float32Array.from(points);idx=Uint16Array.from(faces)
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(xyz,3))
   geo.setIndex(new T.BufferAttribute(idx,1));geo.computeVertexNormals();geo.computeBoundingBox()
   const box=geo.boundingBox,center=box.getCenter(new V())
   // The right LED filler uses the same seat as the external cable port.
   const path=s===96?{s,moves:[]}:routeFor(s,j===144?134:j,Math.sign(center.x),c)
   // The free exploded view spreads components radially for inspection.
   const dir=new V(center.x,center.y<17?-4:5,center.z)
   if(j===135)dir.set(0,1,6)
   if(j===67)dir.set(0,1,-3)
   if(j===65&&s===68)dir.set(0,1,3)
   dir.normalize()
   const shell=j===65&&[68,70,71].includes(s)||j===67||j===68||j>=123&&j<=134&&j!==124
   parts.push({geo,j,c:j===135?7:j===65&&s===71?0:c,box,dir,...path,shell,dist:center.y>60?25:17})
  }
  if(parts.length%32===0)await new Promise(done=>setTimeout(done,0))
 }
 return parts
}
// Keep the same scene, camera and gestures when WebGL 2 is unavailable.
// Queue at most one new pose while rendering and sharpen the settled view.
function softwareRenderer(parts,onFailure){
 const ctx=canvas.getContext('2d',{alpha:true})
 if(!ctx)throw Error('Canvas unavailable')
 // Keep the worker's cropped-frame protocol in sync across cached deployments.
 const worker=new Worker(new URL('./raster-worker.js?v=3',import.meta.url))
 worker.onerror=event=>{worker.terminate();onFailure(event.message)}
 const ids=new Map()
 function sendParts(list,detail){
  worker.postMessage({detail,parts:list.map(({geo,c},i)=>{
   ids.set(geo,i)
   geo.computeBoundingSphere()
   const sphere=geo.boundingSphere
   return {position:geo.attributes.position.array,normal:geo.attributes.normal.array,
    index:geo.index.array,kind:c,bounds:[...sphere.center.toArray(),sphere.radius]}
  })})
 }
 sendParts(parts,false)
 let width,height,dpr,busy=false,pending,recycle,timer,lastPose,oldRect
 function send(pose,sharp){
  if(busy){pending={pose,sharp};return}
  busy=true
  // Leave the moving model at display resolution. At rest, sample at
  // twice CSS resolution and let the compositor antialias the contours.
  const ratio=sharp?Math.min(Math.max(2,dpr*1.35),Math.sqrt(8500000/(width*height))):dpr
  const cw=Math.max(1,Math.round(width*ratio)),ch=Math.max(1,Math.round(height*ratio))
  const scale=ch/pose.span
  const ox=-pose.left*scale,oy=pose.top*scale
  // Crop the worker's depth and color buffers to the projected assembly.
  // Round outwards to reuse buffers as the camera moves.
  let x0=cw,y0=ch,x1=0,y1=0
  for(const [id,tx,ty,tz,,m=pose.matrix] of pose.objects){
   const {min,max}=parts[id].box
   const x=(min.x+max.x)*.5+tx,y=(min.y+max.y)*.5+ty,z=(min.z+max.z)*.5+tz
   const dx=max.x-min.x,dy=max.y-min.y,dz=max.z-min.z
   const cx=ox+scale*(m[0]*x+m[4]*y+m[8]*z+m[12])
   const cy=oy-scale*(m[1]*x+m[5]*y+m[9]*z+m[13])
   const rx=.5*scale*(Math.abs(m[0])*dx+Math.abs(m[4])*dy+Math.abs(m[8])*dz)+4
   const ry=.5*scale*(Math.abs(m[1])*dx+Math.abs(m[5])*dy+Math.abs(m[9])*dz)+4
   x0=Math.min(x0,cx-rx);x1=Math.max(x1,cx+rx)
   y0=Math.min(y0,cy-ry);y1=Math.max(y1,cy+ry)
  }
  x0=Math.max(0,Math.floor(x0/128)*128);y0=Math.max(0,Math.floor(y0/128)*128)
  const w=Math.max(1,Math.min(cw,Math.ceil(x1/128)*128)-x0)
  const h=Math.max(1,Math.min(ch,Math.ceil(y1/128)*128)-y0)
  const msg={...pose,sharp,w,h,rect:[cw,ch,x0,y0],scale,ox:ox-x0,oy:oy-y0,returned:recycle}
  worker.postMessage(msg,recycle?[recycle]:[])
  recycle=null
 }
 worker.onmessage=({data:{pixels,w,h,rect:[cw,ch,x0,y0]}})=>{
  if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
  else if(oldRect)ctx.clearRect(...oldRect)
  ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels),w,h),x0,y0)
  oldRect=[x0,y0,w,h]
  recycle=pixels
  busy=false
  if(pending){
   const next=pending
   pending=null
   send(next.pose,next.sharp)
  }
 }
 return {
  screens(images){
   // Downsample once for small on-screen displays, including the phone view.
   const levels=[320,640,1280].map(width=>images.map(img=>{
    const surface=document.createElement('canvas')
    surface.width=width;surface.height=width*9/16
    const ctx=surface.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(img,0,0,width,surface.height)
    return ctx.getImageData(0,0,width,surface.height)
   }))
   worker.postMessage({levels})
  },
  addDetail(list){
   sendParts(list,true)
   if(lastPose?.guide&&!busy)send(lastPose,true)
  },
  setDrawingBufferSize(w,h,ratio){width=w;height=h;dpr=ratio},
  render(scene,cam){
   cam.updateMatrixWorld()
   const objects=[],glass=[]
   for(const mesh of scene.children){
    if(!mesh.visible)continue
    const {kind,highlight}=mesh.material.uniforms
    const {x,y,z}=mesh.position
    const group=kind.value===3?glass:objects
    const id=ids.get(mesh.geometry)
    if(mesh.rotation.x||mesh.rotation.y){
     mesh.updateMatrix()
     const view=new T.Matrix4().multiplyMatrices(cam.matrixWorldInverse,mesh.matrix)
     group.push([id,0,0,0,highlight.value,view.elements])
    }else group.push([id,x,y,z,highlight.value])
   }
   const pose={objects:objects.concat(glass),matrix:cam.matrixWorldInverse.elements.slice(),
    span:cam.top-cam.bottom,left:cam.left,top:cam.top,
    portrait:scene.children[0].material.uniforms.portrait.value}
   pose.guide=stage.parentElement.id==='mount'
   pose.power=scene.userData.power.toArray()
   lastPose=pose
   send(pose,false)
   clearTimeout(timer)
   timer=setTimeout(()=>send(pose,true),75)
  }
 }
}
export async function createViewer(onFailure){
 const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})
 const [overview,stand,fixtures,clip]=await Promise.all([geometry('assets/scroll.bin?v=2'),
  geometry('assets/transport/stand.bin').catch(()=>[]),
  geometry('assets/transport/fixtures.bin').catch(()=>[]),
  geometry('assets/transport/clip.bin').catch(()=>[])])
 const extras=[...stand,...fixtures,...clip]
 overview.push(...extras)
 const r=context?new T.WebGLRenderer({canvas,context,alpha:true,antialias:true}):softwareRenderer(overview,onFailure)
 canvas.dataset.renderer=context?'webgl':'software'
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-50,50,50,-50,.1,700)
 const materials=Array.from({length:8},(_,kind)=>new T.ShaderMaterial({
  vertexShader,fragmentShader,side:T.DoubleSide,transparent:kind===3,depthWrite:kind!==3,
  uniforms:{kind:{value:kind},highlight:{value:0},portrait:{value:0},
   power:{value:new T.Vector2()},welcome:{value:null},home:{value:null}}
 }))
 const highlighted=materials.map(m=>{const a=m.clone();a.uniforms.highlight.value=1;return a})
 let detail,parts,step=-1,yaw=0,pitch=0,zoom=1,x=0,expanded=false,amount=0,drag,frame=0,started=0,last=0,stepSize=100,w,h
 const focus=new V(),target=new V()
 const power=scene.userData.power=materials[7].uniforms.power.value
 let ready=false,boot=0,hold
 const timeline=$('#timeline')
 let central=false
 const insertVisible=j=>j===134?!central:j!==144||central
 $('#showScreen').onchange=request
 let onScreen=true
 new IntersectionObserver(([entry])=>{
  onScreen=entry.isIntersecting
  if(onScreen)request()
  else if(step===-1){boot=0;clearTimeout(hold)}
 }).observe(stage)
 let seek=null
 const durationMs=19000,play=$('#replaySplit')
 let lastCue=-1
 const cues=[
  [0,'Stand and cover','The cover rests on the spare stand. Disconnect the cables and support the body before releasing the hip bolts.'],
  [.055,'Free the stand','Lift the cover by its four supports and set it clear of the robot.'],
  [.16,'Lift straight up','Clear the opening before moving the body sideways. The frame around the opening helps protect the computer below.'],
  [.285,'Seat the upper body','Lower the body onto the stand so the hip drive stays above the table. Gather the cables on the rear hooks.'],
  [.37,'Cover the computer','Seat the cover between the four fixed supports on the base.'],
  [.46,'Ready for transport','The base and upper body now travel separately. The touchscreen can also travel separately.'],
  [.56,'Remove the cover','At the destination, set the cover aside and clear the opening.'],
  [.64,'Return the body','Lift the body off the stand. Guide any central leads through, then align the hip with the frame slots.'],
  [.79,'Secure the hip','Fasten the hip bolts, reconnect the leads and check the slack through the full range of motion.'],
  [.86,'Nest the spare parts','Return the cover to the empty stand. The two pieces fit together until the next move.']
 ]
 timeline.oninput=()=>{seek=timeline.valueAsNumber/1000;request()}
 play.onclick=()=>{
  if(seek===null)seek=timeline.valueAsNumber/1000
  else{started=performance.now()-(seek===1?0:seek*durationMs);seek=null}
  request()
 }
 Promise.all(['start','home'].map(async name=>{
  const img=new Image()
  img.src='assets/display/'+name+'.webp'
  await img.decode()
  return img
 })).then(images=>{
  if(context){
   for(const [i,name] of ['welcome','home'].entries()){
    const texture=new T.Texture(images[i])
    texture.flipY=false;texture.needsUpdate=true
    materials[7].uniforms[name].value=texture
   }
  }else r.screens(images)
  ready=true;request()
 }).catch(()=>{ /* Keep the unpowered CAD face if the screenshots are offline. */ })
 $('#power').onclick=()=>{boot=0;request()}
 function startScreen(t){
  const enabled=ready&&((step===-1&&x>=6.96&&amount<.02&&!expanded)||step===94)
  $('#power').hidden=!enabled||motion.matches
  if(!enabled){boot=0;power.set(0,0);return false}
  if(!boot)boot=t
  const elapsed=motion.matches?3000:t-boot
  power.set(smooth(elapsed/440),smooth((elapsed-1900)/550))
  // Sleep through the hold on the greeting, then wake for the crossfade.
  if(elapsed>=440&&elapsed<1900){
   clearTimeout(hold)
   hold=setTimeout(request,1901-elapsed)
   return false
  }
  return elapsed<2450
 }
 function use(list){
  if(parts===list)return
  scene.clear();parts=list
  for(const p of parts){
   p.mesh??=new T.Mesh(p.geo,materials[p.c])
   scene.add(p.mesh)
  }
 }
 function setStep(i){
  clearTimeout(hold)
  boot=0
  seek=(i===-2&&motion.matches) ? .5 : null
  step=i;expanded=false;amount=0;zoom=1;yaw=pitch=0
  $('#explode span').textContent='Exploded view'
  use(i<0?overview:detail||overview)
  started=performance.now()
  if(i<0)return
  const box=new T.Box3(),all=!parts.some(p=>movesAt(p,i))
  const looseGPU=i>=19&&i<=22
  const looseHead=i>=68&&i<=75
  const loosePanel=i===31||i===32
  const looseRear=i===83||i===84
  $('#replay').textContent=all?'↻ Reset view':'↻ Replay 3D'
  for(const p of parts){
   const moving=movesAt(p,i)
   p.mesh.visible=p.s<=i&&insertVisible(p.j)&&(!looseHead||p.j===65)
    &&(!looseGPU||p.j===81)
    &&(!loosePanel||[97,101,102,103].includes(p.j))
    &&(!looseRear||[128,133,134,144].includes(p.j))
   if(p.mesh.visible&&(all||moving)){
    const shift=place(p,i+1,new V())
    box.union(p.box.clone().translate(shift))
   }
   p.mesh.material=(moving?highlighted:materials)[p.c]
  }
  box.getCenter(focus)
  stepSize=Math.min(119,Math.max(32,box.getSize(new V()).length()*1.38))
  yaw=[34,51,55,77,78,83,84,85,86,87,88].includes(i)?2.75:[27,28,29,31,32,33].includes(i)?-1.18:[11,25,35].includes(i)?1.18:.52
  pitch=i<=6&&i>=4?-.8:i<50?.66:.26
  if(loosePanel){focus.set(-34,7,0);yaw=-1.04;pitch=.29;stepSize=45}
  if(i===33){focus.set(-11,7,0);yaw=-.98;pitch=.43;stepSize=74}
  if(looseHead){
   focus.set(0,74,faceOffset)
   stepSize=52
   yaw=i===68?.58:2.7
   pitch=.29
  }
  if(looseGPU){focus.set(-6,i===19?26:32,12);stepSize=i===19?34:43;pitch=.52;yaw=-.61}
  if(i===69){yaw=3.14;pitch=.02;stepSize=36}
  if(i===76){focus.set(0,69,0);yaw=2.6;stepSize=55}
  if(i===78){focus.set(0,76,-13);yaw=2.15;stepSize=69}
  if(i===79){focus.set(0,60,0);yaw=2.7;stepSize=69}
  if(looseRear){focus.set(0,31,-32);yaw=i===83?2.06:-2.06;pitch=.22;stepSize=43}
  if(i===85){focus.set(0,30,-13);yaw=-2.3;stepSize=76}
  if(i===54){focus.set(0,49,5);stepSize=75}
  if(i>=80&&i<=82){focus.set(0,33,12);yaw=i===81?.84:1.14;stepSize=68}
  if(i===89){focus.set(0,53,18);yaw=.96;stepSize=66}
  if(i===92){focus.set(0,53,10);yaw=.85;stepSize=40}
  if(i===48||i===23){focus.y+=8;stepSize=60}
  if(i>=43&&i<=47)pitch=.92
  if(i===60||i===64||i===65)pitch=.6
  if(i===93){focus.set(0,41,13);yaw=-.98;pitch=.36;stepSize=75}
  return [stepSize,...focus.toArray()]
 }
 function camera(a,b,size,offset=0,lift=0){
  const d=size*.5
  cam.top=d+lift;cam.bottom=-d+lift
  cam.left=-d*w/h-offset;cam.right=d*w/h-offset
  cam.updateProjectionMatrix()
  cam.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(260).add(target)
  cam.lookAt(target)
 }
 function drawStory(){
  const time=buildTime(x)
  const portrait=1-smooth(x/.95)
  const mobile=w<=760&&h>500
  const full=document.fullscreenElement===stage
  for(const m of materials)m.uniforms.portrait.value=portrait
  const index=Math.min(6,Math.max(0,Math.floor(x+.16)-1))
  const next=scenes[index],prev=scenes[Math.max(0,index-1)]
  const f=smooth((x-index-.84)/.57)
  const mix=k=>prev[k]+(next[k]-prev[k])*f
  const final=index===6
  const size=(mix(5)+10*smooth((x-5.45)/.25)*(1-smooth((x-5.75)/.25)))*(full?1:mobile?Math.max(1.67,.84*h/w):Math.max(1,1.78*h/w))*(1+amount*.54)/(final?zoom:1)
  const initial=Math.max(43,30*h/w)
  const slide=smooth((x-.06)/.91)
  target.set(0,T.MathUtils.lerp(87-initial*(mobile?.144:.088),mix(4)-(mobile?0:2.3)*smooth((x-6.65)/.4),slide),0)
  // Track the loose face. Look into its rear until the displays are seated.
  target.z=faceOffset*smooth((x-4.84)/.27)*remaining(time,76,77)
  const rearView=smooth((x-4.8)/.39)*(1-smooth((x-5.61)/.36))
  const turn=1.78*rearView+.12*Math.sin(Math.PI*clamp(x-index-.84))
  const a=T.MathUtils.lerp(.52,mix(6)+(final?yaw:turn),slide)
  const b=T.MathUtils.lerp(.025,mix(7)+(final?pitch:0),slide)
  camera(a,b,T.MathUtils.lerp(initial,size,slide)+24*Math.sin(slide*Math.PI),
   full||mobile?0:size*w/h*.217*slide,full||!mobile?0:size*(.1+.045*smooth(x-6.65))*slide)
  for(const p of parts){
   if(p.s===96||!insertVisible(p.j)){p.mesh.visible=false;continue}
   const reveal=x<1&&p.s>8
   const inside=(time>43&&[78,79].includes(p.j))||
    (time>79&&[64,66].includes(p.j))||
    (time>93&&[63,69,70,71,72].includes(p.j))
   p.mesh.visible=reveal?p.s>=43:time>=p.s&&(!inside||amount>.015)
   if(!p.mesh.visible)continue
   p.mesh.material=materials[p.c]
   if(reveal){
    // Lift the assembled upper body clear without pulling its internals through the cover.
    p.mesh.position.set(0,smooth((x-.2)/.83)*129,0)
    p.mesh.rotation.set(0,0,0)
   }else{
    place(p,time,p.mesh.position,p.mesh.rotation)
    if(amount)p.mesh.position.addScaledVector(p.dir,amount*p.dist)
   }
  }
 }
 function drawStep(t,still){
  for(const m of materials)m.uniforms.portrait.value=0
  target.copy(focus)
  const duration=[19,20,32,33,81,82,89,93].includes(step)?2500:1350
  const phase=motion.matches||still?1:clamp((t-started)/duration)
  // Follow the open head until it seats, leaving the neck opening in view.
  if(step===76)target.z=faceOffset*remaining(phase,0,1)
  const size=stepSize*Math.max(1,.92*h/w)/zoom
  camera(yaw,pitch,size,0,step===94&&h<500?-size*.08:0)
  for(const p of parts)if(p.mesh.visible)place(p,step+phase,p.mesh.position,p.mesh.rotation)
  return phase<1
 }
 function drawTransport(t){
  const phase=seek??clamp((t-started)/durationMs)
  if(phase===1)seek=1
  const cue=cues.findLastIndex(([from])=>phase>=from)
  if(lastCue!==cue){
   lastCue=cue
   $('#splitTitle').textContent=cues[cue][1]
   $('.splitCaption p').textContent=cues[cue][2]
  }
  play.textContent=seek===null?'Pause':seek===1?'Replay':'Play'
  timeline.value=Math.round(phase*1000)
  timeline.style.setProperty('--played',phase*100+'%')
  timeline.setAttribute('aria-valuetext',cues[cue][1]+' · '+Math.round(phase*100)+'%')
  // One reversible trip. Bring the cover forward, clear of the hip's lift path.
  const u=Math.min(phase,1-phase)
  const travel=(a,b)=>smooth((u-a)/(b-a))
  const lift=travel(.16,.22),across=travel(.22,.30),lower=travel(.30,.37)
  const standY=5.686,seatY=standY-16.3033
  const lidX=-23+46*travel(.34,.405)
  const lidY=standY-16.2156+18*travel(.052,.098)+18*travel(.32,.373)-(standY-16.2156+36)*travel(.42,.47)
  const lidZ=39*(travel(.083,.157)-travel(.377,.423))
  const screen=$('#showScreen').checked
  for(const m of materials)m.uniforms.portrait.value=0
  const near=1-travel(.01,.115)
  target.set(-3*near,38-7*lower-7*near,0)
  const span=Math.max(139-20*lower-24*near,116*h/w)
  camera(.33+yaw,.36+.19*near+pitch,span/zoom)
  for(const p of parts){
   p.mesh.visible=insertVisible(p.j)&&(screen||![135,145].includes(p.j))
   p.mesh.rotation.set(0,0,0)
   p.mesh.material=materials[p.c]
   if(p.j===138)p.mesh.position.set(-23,standY,-.0023)
   else if(p.j>=139&&p.j<=143)p.mesh.position.set(lidX,lidY,lidZ)
   else if(p.s<43)p.mesh.position.set(23,0,0)
   else p.mesh.position.set(23-46*across,14*lift+(seatY-14)*lower,0)
  }
  return seek===null
 }
 function draw(t){
  frame=0
  if(!w||!h||(!onScreen&&step===-1))return
  const delta=Number(expanded)-amount
  amount+=motion.matches||Math.abs(delta)<.002?delta:delta*(1-Math.exp(-Math.min(48,t-last)/120))
  last=t
  const animate=step===-2?drawTransport(t):step<0?drawStory():drawStep(t,false)
  const starting=startScreen(t)
  r.render(scene,cam)
  if(animate||starting||amount!==Number(expanded))request()
 }
 function request(){if(!frame)frame=requestAnimationFrame(draw)}
 function resize(){
  const changed=w!==stage.clientWidth||h!==stage.clientHeight
  w=stage.clientWidth;h=stage.clientHeight
  if(!w||!h)return
  const ratio=Math.min(devicePixelRatio,2.5,Math.sqrt(5200000/(w*h)))
  if(changed)r.setDrawingBufferSize(w,h,ratio)
  request()
 }
 new ResizeObserver(resize).observe(stage)
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
  if(!drag)return
  yaw-=(e.clientX-drag[0])*.009;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag[1])*.008,-1.55,1.3)
  drag=[e.clientX,e.clientY];request()
 }
 canvas.onlostpointercapture=()=>drag=null
 function scale(f){zoom=T.MathUtils.clamp(zoom*f,.38,3.5);request()}
 $('#plus').onclick=()=>scale(1.25);$('#minus').onclick=()=>scale(.8)
 $('#reset').onclick=()=>{setStep(step);request()}
 $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen()
 if(!document.fullscreenEnabled)$('#full').hidden=true
 $('#explode').onclick=()=>{
  expanded=!expanded
  $('#explode span').textContent=expanded?'Assembled view':'Exploded view';request()
 }
 $('#hint').textContent='↔  Drag to rotate'
 connect(value=>{
  if(value<7&&x>=7)setStep(-1)
  if(value===x)return
  x=value;request()
 })
 let loading=false
 function show(i){
  setStep(i);resize()
  if(i<0||loading)return
  loading=true
  geometry('assets/robot.bin').then(list=>{
   detail=list.map((p,k)=>p.shell?overview[k]:p).concat(extras)
   if(!context){r.addDetail(detail);return}
   if(step>=0){
    const state=[yaw,pitch,zoom,started]
    setStep(step);[yaw,pitch,zoom,started]=state;request()
   }
  }).catch(()=>{loading=false;$('#hint').textContent='Lightweight model'})
 }
 return {show,canSplit:stand.length>0&&fixtures.length>0,

  setCentral(value){
   central=value&&fixtures.length>0
   if(step>=84)show(step)
   else request()
  }}
}
