import * as T from './assets/three.js'
import {scenes,clamp,smooth,connect} from './story.js'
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
  const geo=new T.BufferGeometry(),positions=new Float32Array(v.length)
  for(let k=0;k<v.length;k++)positions[k]=v[k]/300
  geo.setAttribute('position',new T.BufferAttribute(positions,3))
  geo.setIndex(new T.BufferAttribute(indices,1));geo.computeVertexNormals();geo.computeBoundingBox()
  const box=geo.boundingBox,center=box.getCenter(new V())
  const dir=new V(center.x,center.y<17?-4:5,center.z)
  if(j===135)dir.set(0,1,6)
  if(j===67)dir.set(0,1,-3)
  if(j===65&&s===68)dir.set(0,1,3)
  dir.normalize()
  const chapter=scenes.findIndex(a=>s<=a[3])
  const [, ,first,last]=scenes[chapter]
  const when=chapter+(chapter===0?.46:.93)+(s-first)/Math.max(1,last-first)*(chapter===0?.91:.5)+(j%4)*.021
  parts.push({geo,s,j,c:j===135?7:c,box,dir,when,dist:center.y>60?25:17})
  if(parts.length%32===0)await new Promise(done=>setTimeout(done,0))
 }
 return parts
}
// Keep the same scene, camera and gestures when WebGL 2 is unavailable.
// Queue at most one new pose while rendering and sharpen the settled view.
function softwareRenderer(parts,onFailure){
 const ctx=canvas.getContext('2d',{alpha:true})
 if(!ctx)throw Error('Canvas unavailable')
 const worker=new Worker(new URL('./raster-worker.js',import.meta.url))
 worker.onerror=event=>{worker.terminate();onFailure(event.message)}
 const ids=new Map()
 worker.postMessage({parts:parts.map(({geo,c},i)=>{
  ids.set(geo,i)
  geo.computeBoundingSphere()
  const sphere=geo.boundingSphere
  return {position:geo.attributes.position.array,normal:geo.attributes.normal.array,
   index:geo.index.array,kind:c,bounds:[...sphere.center.toArray(),sphere.radius]}
 })})
 let width,height,dpr,busy=false,pending,recycle,timer
 function send(pose,sharp){
  if(busy){pending={pose,sharp};return}
  busy=true
  const ratio=Math.min(dpr,Math.sqrt((sharp?1850000:320000)/(width*height)))
  const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio))
  const scale=h/pose.span
  const msg={...pose,w,h,scale,ox:-pose.left*scale,oy:pose.top*scale,returned:recycle}
  worker.postMessage(msg,recycle?[recycle]:[])
  recycle=null
 }
 worker.onmessage=({data:{pixels,w,h}})=>{
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels),w,h),0,0)
  recycle=pixels
  busy=false
  if(pending){
   const next=pending
   pending=null
   send(next.pose,next.sharp)
  }
 }
 return {
  setDrawingBufferSize(w,h,ratio){width=w;height=h;dpr=ratio},
  render(scene,cam){
   cam.updateMatrixWorld()
   const objects=[],glass=[]
   for(const mesh of scene.children){
    if(!mesh.visible)continue
    const {kind,highlight}=mesh.material.uniforms
    const {x,y,z}=mesh.position
    const group=kind.value===3?glass:objects
    group.push([ids.get(mesh.geometry),x,y,z,highlight.value])
   }
   const pose={objects:objects.concat(glass),matrix:cam.matrixWorldInverse.elements.slice(),
    span:cam.top-cam.bottom,left:cam.left,top:cam.top,
    portrait:scene.children[0].material.uniforms.portrait.value}
   send(pose,false)
   clearTimeout(timer)
   timer=setTimeout(()=>send(pose,true),125)
  }
 }
}
export async function createViewer(onFailure){
 const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})
 const overview=await geometry('assets/scroll.bin')
 const r=context?new T.WebGLRenderer({canvas,context,alpha:true,antialias:true}):softwareRenderer(overview,onFailure)
 canvas.dataset.renderer=context?'webgl':'software'
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-50,50,50,-50,.1,700)
 const materials=Array.from({length:8},(_,kind)=>new T.ShaderMaterial({
  vertexShader,fragmentShader,side:T.DoubleSide,transparent:kind===3,depthWrite:kind!==3,
  uniforms:{kind:{value:kind},highlight:{value:0},portrait:{value:0}}
 }))
 const highlighted=materials.map(m=>{const a=m.clone();a.uniforms.highlight.value=1;return a})
 let detail,parts,step=-1,yaw=0,pitch=0,zoom=1,x=0,expanded=false,amount=0,drag,frame=0,started=0,last=0,stepSize=100,w,h
 const focus=new V(),target=new V()
 function use(list){
  if(parts===list)return
  scene.clear();parts=list
  for(const p of parts){
   p.mesh??=new T.Mesh(p.geo,materials[p.c])
   scene.add(p.mesh)
  }
 }
 function setStep(i){
  step=i;expanded=false;amount=0;zoom=1;yaw=pitch=0
  $('#explode span').textContent='Exploded view'
  use(i<0?overview:detail||overview)
  started=performance.now()
  if(i<0)return
  const box=new T.Box3(),all=!parts.some(p=>p.s===i)
  $('#replay').textContent=all?'↻ Reset view':'↻ Replay 3D'
  for(const p of parts){
   p.mesh.visible=p.s<=i
   if(p.mesh.visible&&(all||p.s===i))box.union(p.box)
   p.mesh.material=(p.s===i?highlighted:materials)[p.c]
  }
  box.getCenter(focus)
  stepSize=Math.min(119,Math.max(27,box.getSize(new V()).length()*1.35))
  yaw=[34,51,55,69,71,75,77,78,83,84,85,86,87,88].includes(i)?2.75:[29,31,32,33].includes(i)?-1.18:i===35?1.18:.52
  pitch=i<=6&&i>=4?-.8:i<50?.66:.26
  if(i===75)pitch=.05
  if(i>=43&&i<=49)pitch=1.15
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
  const portrait=1-smooth(x/.95)
  const mobile=w<=760&&h>500
  const full=document.fullscreenElement===stage
  for(const m of materials)m.uniforms.portrait.value=portrait
  const index=Math.min(6,Math.max(0,Math.floor(x+.16)-1))
  const next=scenes[index],prev=scenes[Math.max(0,index-1)]
  const f=smooth((x-index-.84)/.57)
  const mix=k=>prev[k]+(next[k]-prev[k])*f
  const final=index===6
  const size=mix(5)*(full?1:mobile?Math.max(1.67,.84*h/w):Math.max(1,1.78*h/w))*(1+amount*.54)/(final?zoom:1)
  const initial=Math.max(43,30*h/w)
  const slide=smooth((x-.06)/.91)
  target.set(0,T.MathUtils.lerp(87-initial*(mobile?.144:.088),mix(4),slide),0)
  const turn=.12*Math.sin(Math.PI*clamp(x-index-.84))
  const a=T.MathUtils.lerp(.52,mix(6)+(final?yaw:turn),slide)
  const b=T.MathUtils.lerp(.025,mix(7)+(final?pitch:0),slide)
  camera(a,b,T.MathUtils.lerp(initial,size,slide)+24*Math.sin(slide*Math.PI),
   full||mobile?0:size*w/h*.217*slide,full||!mobile?0:size*(.1+.045*smooth(x-6.65))*slide)
  for(const p of parts){
   const reveal=x<1&&p.s>8
   const u=reveal?1:smooth((x-p.when+.08)/.37)
   const inside=(x>3.2&&[78,79].includes(p.j))||(x>6.98&&[63,64,66,69,70,71,72].includes(p.j))
   p.mesh.visible=reveal?(p.s>=43&&p.s!==69&&p.s!==93&&p.s!==92):u>0&&(!inside||amount>.015)
   if(!p.mesh.visible)continue
   p.mesh.material=materials[p.c]
   if(reveal){
    p.mesh.position.copy(p.dir).multiplyScalar(smooth((x-.22)/.73)*27)
    p.mesh.position.y+=smooth((x-.2)/.83)*115
   }else{
    p.mesh.position.copy(p.dir).multiplyScalar((1-u)*(p.s<=8?28:48)+amount*p.dist)
   }
  }
 }
 function drawStep(t,still){
  for(const m of materials)m.uniforms.portrait.value=0
  target.copy(focus)
  camera(yaw,pitch,stepSize*Math.max(1,.92*h/w)/zoom)
  const phase=motion.matches||still?1:1-Math.pow(1-clamp((t-started)/1100),3)
  for(const p of parts)if(p.mesh.visible)p.mesh.position.copy(p.dir).multiplyScalar(p.s===step?(1-phase)*stepSize*.43:0)
  return phase<1
 }
 function draw(t){
  frame=0
  if(!w||!h)return
  const delta=Number(expanded)-amount
  amount+=motion.matches||Math.abs(delta)<.002?delta:delta*(1-Math.exp(-Math.min(48,t-last)/120))
  last=t
  const animate=step<0?drawStory():drawStep(t,false)
  r.render(scene,cam)
  if(animate||amount!==Number(expanded))request()
 }
 function request(){if(!frame)frame=requestAnimationFrame(draw)}
 function resize(){
  const changed=w!==stage.clientWidth||h!==stage.clientHeight
  w=stage.clientWidth;h=stage.clientHeight
  if(!w||!h)return
  const ratio=Math.min(devicePixelRatio,1.75,Math.sqrt(2150000/(w*h)))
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
  if(i<0||loading||!context)return
  loading=true
  geometry('assets/robot.bin').then(list=>{
   detail=list
   if(step>=0){
    const state=[yaw,pitch,zoom,started]
    setStep(step);[yaw,pitch,zoom,started]=state;request()
   }
  }).catch(()=>{loading=false;$('#hint').textContent='Lightweight model'})
 }
 return {show}
}
