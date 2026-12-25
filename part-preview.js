import {Matrix4,Euler} from './assets/three.js'

let release
export function inspect(p,url,info,links){
 // A previous dialog's close event can still be queued during rapid navigation.
 release?.()
 const dialog=document.querySelector('#partPreview')
 const find=s=>dialog.querySelector(s)
 const canvas=find('canvas'),ctx=canvas.getContext('2d'),poster=find('img'),controls=find('.controls')
 const [minus,plus,reset]=controls.children
 poster.src=url+'.webp'
 poster.alt=p.name
 find('#partTitle').textContent=p.name
 find('p').textContent=info
 find('.fileRow').innerHTML=links
 find('small').textContent='Loading 3D preview'
 canvas.hidden=controls.hidden=true
 poster.hidden=false
 dialog.showModal()
 const worker=new Worker(new URL('part-worker.js',import.meta.url))
 let yaw=-.6,pitch=.46,zoom=1,drag,ready=false,busy=false,dirty=false,returned
 function draw(){
  if(!ready||!dialog.open)return
  if(busy){dirty=true;return}
  busy=true
  dirty=false
  const ratio=Math.min(drag?1:2,1400/Math.max(poster.parentElement.clientWidth,poster.parentElement.clientHeight))
  const w=Math.round(poster.parentElement.clientWidth*ratio),h=Math.round(poster.parentElement.clientHeight*ratio)
  const matrix=new Matrix4().makeRotationFromEuler(new Euler(pitch,yaw,0)).elements
  const pose={w,h,matrix,ox:w/2,oy:h/2-20*ratio,scale:Math.min(w,h-54*ratio)*.46*zoom,objects:[[0,0,0,0,0]],portrait:0,returned}
  worker.postMessage(pose,returned?[returned]:[])
  returned=null
 }
 function fallback(reason){
  console.warn('Part preview unavailable',p.name,reason)
  ready=false
  worker.terminate()
  find('small').textContent='Part preview'
  poster.hidden=false
  controls.hidden=canvas.hidden=true
 }
 worker.onerror=e=>fallback(e.message)
 worker.onmessage=({data})=>{
  if(data.error)return fallback(data.error)
  if(data.ready){ready=true;draw();return}
  const {pixels,w,h}=data
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels),w,h),0,0)
  returned=pixels
  poster.hidden=true
  canvas.hidden=controls.hidden=false
  find('small').textContent='Drag to rotate'
  busy=false
  if(dirty)draw()
 }
 worker.postMessage(url+'.glb')
 const resize=new ResizeObserver(draw)
 resize.observe(poster.parentElement)
 canvas.onpointerdown=e=>{drag=e;canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
  if(!drag)return
  yaw+=(e.clientX-drag.clientX)*.012
  pitch+=(e.clientY-drag.clientY)*.012
  drag=e
  draw()
 }
 canvas.onlostpointercapture=()=>{drag=null;draw()}
 function scale(f){zoom=Math.min(4,Math.max(.5,zoom*f));draw()}
 canvas.onwheel=e=>{e.preventDefault();scale(e.deltaY>0?.9:1.1)}
 plus.onclick=()=>scale(1.25)
 minus.onclick=()=>scale(.8)
 reset.onclick=()=>{yaw=-.6;pitch=.46;zoom=1;draw()}
 dialog.onclick=e=>{
  if(e.target===dialog||e.target.closest('.dismiss'))dialog.close()
  if(e.target.closest('a[href^="#"]')){dialog.close();document.querySelector('#library').close()}
 }
 release=()=>{
  ready=false
  worker.onmessage=worker.onerror=null
  worker.terminate()
  resize.disconnect()
  canvas.width=canvas.height=1
  release=null
 }
 dialog.onclose=()=>{if(!dialog.open)release?.()}
}
