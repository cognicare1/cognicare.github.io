const $=selector=>document.querySelector(selector)
const photos=[
 ['ready','Store the cover on the stand.',
  'The two spare parts nest together beside the assembled robot. Before moving CogniCare, lift the cover off the stand and set it aside. Have a second person support the body.',
  'The assembled robot and the cover seated on the spare transport stand'],
 ['cables','Disconnect the cables.',
  'Shut down and unplug mains power. The emergency stop only cuts servo power. Disconnect the rear loop or free the central cables before lifting. For separate screen transport, unplug the touchscreen and slide it out of its mount.',
  'Side view of the cable loop from the upper body to the computer base'],
 ['slots','Release the hip.',
  'Support the upper body while removing the bolts that hold the hip unit in the frame slots. Lift the upper body straight up. The photo shows the open base after separation.',
  'Four fixed supports around the opening in the top of the computer base'],
 ['portable','Protect the hip drive.',
  'Lower the body onto the portable stand. The stand takes the load and keeps the protruding hip gear and servo off the table. Check that it sits level.',
  'Upper body resting on the portable stand without the screen'],
 ['hooks','Secure the loose leads.',
  'Gather the disconnected cables and tuck them into the two hooks on the back. Keep the plugs clear of the bottom of the stand so the wires do not dangle in transit.',
  'Both hooks hold the disconnected cable bundle against the back of the body'],
 ['cover','Cover the base.',
  'Fit the extra top plate over the open computer bay with the four handle supports. Keep the fasteners together and protect the touchscreen. Move the computer base and upper body separately.',
  'A translucent cover over the computer bay between the white supports'],
 ['packed','Ready to move.',
  'The cover shields the open bay from dust and incidental splashes. Keep the base dry. Move the covered base and the supported body separately. Protect the screen if you have removed it.',
  'Upper body on its stand with the covered base and separate touchscreen'],
 ['kit','Reassemble at the destination.',
  'Lift off the cover. Feed any central cables through before seating the hip. Secure the bolts, refit the screen and reconnect the leads. Check hip clearance. Store the cover on the empty stand.',
  'Stand and computer base before the two modules are rejoined']
]
export function setupTransport(){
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
  $('#photoIndex').textContent=current?'Step 0'+current+' / 0'+(photos.length-1):'Before you move'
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
 large.querySelector('.dismiss').onclick=()=>large.close()
 large.onclick=e=>{if(e.target===large)large.close()}

}
