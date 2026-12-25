const $=selector=>document.querySelector(selector)
const photos=[
 ['kit','Two modules, one kit.',
  'Plan the move with a second person. Have the transport stand ready before separating the modules. In the lab setup shown here, the touchscreen travels separately.',
  'Upper body on its stand beside the covered computer base and detached touchscreen'],
 ['cables','Disconnect the cables.',
  'Shut down and unplug mains power. The emergency stop only cuts servo power. Disconnect the rear loop or free the central cables before lifting. For separate screen transport, unplug the touchscreen and slide it out of its mount.',
  'Side view of the cable loop from the upper body to the computer base'],
 ['slots','Release the hip.',
  'Support the upper body while removing the bolts that hold the hip unit in the frame slots. Lift the upper body straight up. The photo shows the open base after separation.',
  'Four fixed supports around the opening in the top of the computer base'],
 ['stand','Protect the drive.',
  'Lower the upper body onto the printed stand. The hip gear and servo project below the body and need room underneath. Check that the body sits level on the stand.',
  'The upper body standing upright on the printed transport stand, with the touchscreen removed'],
 ['cover','Cover the base.',
  'Fit the extra top plate over the open computer bay with the four handle supports. Keep the fasteners together and protect the touchscreen. Move the computer base and upper body separately.',
  'A translucent cover over the computer bay between the white supports'],
 ['ready','Reconnect at the destination.',
  'Remove the cover and supports. Feed any central cables through before seating the hip. Align the slots, secure the bolts and refit any detached screen. Reconnect the cables, check hip clearance and then restore power.',
  'Reassembled CogniCare with the greeting on the front display and the empty stand beside it']
]

const views={
 both:['Separating the modules','Disconnect the cables and remove the hip bolts. Lift the body onto the stand, then cover the base.'],
 body:['Upper body on its stand','The stand keeps the hip drive clear of the table. Remove the screen to match the lab photos.'],
 base:['Computer base','The extra top plate covers the opening between the four fixed supports. A handle support fits on each edge.']
}
export function setupTransport(showView){
 function choose(mode){
  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
  $('#timeline').hidden=$('#replaySplit').hidden=mode!=='both'
  $('.splitCaption label').hidden=mode==='base'
  $('#splitTitle').textContent=views[mode][0]
  $('.splitCaption p').textContent=views[mode][1]
  showView(mode)
 }
 for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>choose(b.dataset.mode)
 $('#replaySplit').onclick=()=>choose('both')
 const photo=$('#photo'),steps=$('#photoSteps'),large=$('#largePhoto')
 let current=0,touch
 const slides=photos.map(([file,title,,alt],i)=>{
  const img=new Image()
  img.loading='lazy'
  img.alt=alt
  img.src='assets/transport/'+file+'.webp'
  photo.append(img)
  const dot=document.createElement('button')
  dot.setAttribute('aria-label','Photo '+(i+1)+' — '+title)
  dot.onclick=()=>show(i)
  steps.append(dot)
  return {img,dot}
 })
 function show(i){
  current=(i+photos.length)%photos.length
  slides.forEach(({img,dot},k)=>{
   img.classList.toggle('shown',k===current)
   img.setAttribute('aria-hidden',String(k!==current))
   dot.setAttribute('aria-current',String(k===current))
  })
  const [,title,copy]=photos[current]
  $('#photoIndex').textContent=current?'Step 0'+current+' / 05':'Before you move'
  $('#photoTitle').textContent=title
  $('#photoText').textContent=copy
  if(large.open)updateZoom()
 }
 function updateZoom(){
  const {img}=slides[current]
  $('#largePhoto img').src=img.src
  $('#largePhoto img').alt=img.alt
 }
 show(0)
 $('#backPhoto').onclick=()=>show(current-1)
 $('#nextPhoto').onclick=()=>show(current+1)
 for(const el of [$('.travel'),large])el.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault()
   show(current+(e.key==='ArrowLeft'?-1:1))
  }
 }
 photo.ontouchstart=e=>{touch=e.touches.length===1?e.touches[0]:null}
 photo.ontouchend=e=>{
  if(!touch)return
  const dx=e.changedTouches[0].clientX-touch.clientX
  const dy=e.changedTouches[0].clientY-touch.clientY
  if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)){
   if(e.cancelable)e.preventDefault()
   show(current+(dx<0?1:-1))
  }
  touch=null
 }
 photo.onclick=()=>{updateZoom();large.showModal()}
 for(const dialog of [large,$('#separation')]){
  dialog.querySelector('.dismiss').onclick=()=>dialog.close()
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
 }
 return ()=>choose('both')
}
