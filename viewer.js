import * as T from './assets/three.js'
const $=s=>document.querySelector(s), canvas=$('canvas'), stage=$('#stage')
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
const V=T.Vector3
export async function createViewer(){
 const r=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
 r.setPixelRatio(Math.min(devicePixelRatio,2))
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-50,50,50,-50,.1,700)
 const light=new T.DirectionalLight(0xfffaf0,2.25)
 light.position.set(-60,120,80)
 light.target.position.y=40
 const rim=new T.DirectionalLight(0xd3ffff,2)
 rim.position.set(30,50,-70)
 scene.add(new T.HemisphereLight(0xf2faff,0x78859a,1.75),light,light.target,rim)
 const data=await fetch('assets/robot.bin')
 const raw=await new Response(data.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const parts=[]
 function add(mesh,s,j){
  const box=new T.Box3().setFromObject(mesh),center=box.getCenter(new V())
  const dir=new V(center.x*1.3,center.y-37,center.z*1.3).normalize()
  if(center.y<17)dir.set(center.x,-6,center.z).normalize()
  parts.push({mesh,s,j,box,dir,start:mesh.position.clone(),dist:center.y>60?32:21})
  scene.add(mesh)
 }
 const colors=[0xe2e6ec,0x91a2ac,0x243041,0x314757,0x00ab9c,0xe84b37,0x071727]
 for(let p=0;p<raw.byteLength;){
  const [s,j,c,n,m]=new Uint32Array(raw.slice(p,p+20));p+=20
  const v=new Int16Array(raw,p,n*3);p+=n*6
  const end=p+m*(n>65535?4:2)
  const indices=n>65535?new Uint32Array(raw.slice(p,end)):new Uint16Array(raw,p,m)
  p=end
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(v,x=>x/300),3))
  geo.setIndex(new T.BufferAttribute(indices,1));geo.computeVertexNormals()
  const mat=new T.MeshPhongMaterial({color:colors[c],shininess:c===6?80:28,specular:c===6?0x52627a:0x252525,transparent:c===3,opacity:c===3?.62:1,side:T.DoubleSide})
  add(new T.Mesh(geo,mat),s,j)
 }
 // Simulated display content sits just above the glass.
 const screen=document.createElement('canvas');screen.width=1024;screen.height=576
 const ctx=screen.getContext('2d'),bg=ctx.createLinearGradient(0,0,900,570)
 bg.addColorStop(0,'#182c44');bg.addColorStop(1,'#06141e');ctx.fillStyle=bg;ctx.fillRect(0,0,1024,576)
 for(let i=0;i<22;i++){
  ctx.beginPath();ctx.strokeStyle='#27dfca44';ctx.lineWidth=2
  ctx.moveTo(-10,350+i*12);ctx.bezierCurveTo(400,740-i*16,610,210+i*22,1040,410+i*6);ctx.stroke()
 }
 ctx.font='800 102px Manrope, sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText('CogniCare',512,332)
 ctx.strokeStyle='#46efdc';ctx.lineWidth=14;ctx.lineCap='round';ctx.lineJoin='round'
 ctx.beginPath();ctx.moveTo(417,164);for(const pt of [[467,164],[493,111],[526,206],[553,150],[568,164],[607,164]])ctx.lineTo(...pt);ctx.stroke()
 const tex=new T.CanvasTexture(screen);tex.colorSpace=T.SRGBColorSpace
 const display=new T.Mesh(new T.PlaneGeometry(33.2,19.4),new T.MeshBasicMaterial({map:tex}))
 display.rotation.x=-Math.PI/6;display.position.set(-.16,37.34,17.29);add(display,93,135)
 const eyes=[]
 for(const side of [-1,1]){
  const eye=new T.Mesh(new T.CapsuleGeometry(.78,1.65,8,18),new T.MeshBasicMaterial({color:0x56ffed}))
  eye.position.set(side*4.45,76,8.95);eye.rotation.x=-.36
  add(eye,75,65);eyes.push(eye)
 }
 let step=-1,yaw=.48,pitch=.21,zoom=1,size=112,focus=new V(),expanded=false,start=0,amount=0,drag,last=0,dirty=true,visible=true
 const home=()=>step<0
 function setStep(i){
  step=i;expanded=false;amount=0;zoom=1;start=performance.now();dirty=true
  const box=new T.Box3()
  const all=i<0||!parts.some(p=>p.s===i)
  $('#replay').textContent=all?'↻ Reset view':'↻ Replay 3D'
  for(const a of parts){
   a.mesh.visible=i<0||a.s<=i
   if(a.mesh.visible&&(all||a.s===i))box.union(a.box)
  }
  box.getCenter(focus)
  size=home()?114:Math.min(119,Math.max(27,box.getSize(new V()).length()*1.35))
  if(home())focus.set(0,38,0)
  yaw=home()?.48:[34,51,55,69,71,75,77,78,83,84,85,86,87,88].includes(i)?2.75:[29,31,32,33].includes(i)?-1.18:i===35?1.18:.52
  pitch=home()?.19:i<=6&&i>=4?-.8:i<50?.66:.26
  if(i===75)pitch=.05
  if(i>=43&&i<=49)pitch=1.15
  return [size,...focus.toArray()]
 }
 function draw(t,still=false){
  const w=stage.clientWidth,h=stage.clientHeight
  if(!w||!h)return
  const elapsed=(t-start)/1000
  const phase=reduce||still?1:1-Math.pow(1-Math.min(1,Math.max(0,elapsed/1.2)),4)
  const spin=home()&&!still&&!reduce&&!drag?.13*Math.sin(t*.00055):0
  const a=yaw+spin
  const d=size*Math.max(1,(home()?.6:.92)*h/w)*(1+amount*.6)/zoom/2
  cam.top=d;cam.bottom=-d;cam.left=-d*w/h;cam.right=-cam.left;cam.updateProjectionMatrix()
  cam.position.set(Math.sin(a)*Math.cos(pitch),Math.sin(pitch),Math.cos(a)*Math.cos(pitch)).multiplyScalar(260).add(focus)
  cam.lookAt(focus)
  for(const p of parts){
   if(!p.mesh.visible)continue
   const moving=p.s===step
   p.mesh.position.copy(p.start).addScaledVector(p.dir,amount*p.dist)
   if(moving)p.mesh.position.addScaledVector(p.dir,(1-phase)*size*.43)
   if(p.mesh.material.emissive)p.mesh.material.emissive.setHex(moving?0x006b61:0)
  }
  for(const e of eyes)e.scale.y=reduce||still?1:1-.92*Math.pow(Math.max(0,Math.cos(t*.0014)),180)
  r.render(scene,cam)
 }
 function loop(t){
  requestAnimationFrame(loop)
  if(!visible||document.hidden)return
  const diff=Number(expanded)-amount
  if(Math.abs(diff)>.001){amount+=reduce?diff:diff*.14;dirty=true}
  if(!dirty&&(reduce||(!home()&&t-start>1450)||t-last<40))return
  dirty=false;last=t;draw(t)
 }
 function resize(){r.setSize(stage.clientWidth,stage.clientHeight,false);dirty=true}
 new ResizeObserver(resize).observe(stage)
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;dirty=true}).observe(stage)
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
  if(!drag)return
  yaw-=(e.clientX-drag[0])*.009;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag[1])*.008,-1.5,1.5)
  drag=[e.clientX,e.clientY];dirty=true
 }
 canvas.onlostpointercapture=()=>drag=null
 function scale(f){zoom=T.MathUtils.clamp(zoom*f,.38,3.5);dirty=true}
 $('#plus').onclick=()=>scale(1.25);$('#minus').onclick=()=>scale(.8)
 $('#reset').onclick=()=>{setStep(step);label()}
 $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen()
 if(!document.fullscreenEnabled)$('#full').hidden=true
 function label(){$('#explode span').textContent=expanded?'Assembled view':'Exploded view';$('.shade').hidden=expanded}
 $('#explode').onclick=()=>{expanded=!expanded;label()}
 $('#hint').textContent='↔  Drag to rotate'
 resize();setStep(-1);loop(performance.now())
 return {show(i){setStep(i);label();resize()},check:setStep,snapshot(i){setStep(i);size=i===94?112:i>=50?110:76;resize();draw(performance.now(),true);return canvas.toDataURL('image/webp',.92)}}
}
