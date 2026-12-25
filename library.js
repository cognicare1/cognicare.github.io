import {inspect} from './part-preview.js'
const $=s=>document.querySelector(s)
const base='assets/guides/robot-assembly/'
const categories=[
 ['kit','Kit & tools','img/tool-hex-keys.jpg'],
 ['profiles','Profile cuts','img/tool-mitre-saw.jpg'],
 ['prints','3D printing','parts/head-front-with-ribs.webp'],
 ['laser','Laser cutting','cuts/top-board.svg'],
 ['visor','Visor forming','parts/eye-glass-or-visor.webp'],
 ['wiring','Cable routing','img/mat-soft-cables.jpg']
]
const img=path=>path?`<img loading="lazy" src="${base+path}" alt="">`:''
const thumb=p=>p.kind==='cut'?'cuts/'+p.slug+'.svg':'parts/'+p.slug+'.webp'
const dims=p=>p.dims.join(' × ')+' mm'
const join=items=>items.filter(Boolean).join(' · ')
const printedKey='assembly-guide:'+base+':printed'
const displayPhoto=`<div class="displayRoute"><img loading="lazy" src="assets/transport/routing.webp" alt="Camera and magnetic microphone holder above the main screen. The highlighted cables pass through the space behind its mount.">
<svg viewBox="0 0 2752 3669" aria-hidden="true"><path d="M1385 2595 Q1100 2790 1148 2563 Q1160 2491 1325 2363 L1302 2242"/><circle cx="1385" cy="2595" r="27"/><circle cx="1302" cy="2242" r="27"/></svg></div>`
const readPrinted=()=>{
 try{return new Set(JSON.parse(localStorage.getItem(printedKey)||'[]'))}catch{return new Set()}
}
export function setupLibrary({kit,hardware,steps,tools,parts,cadBase,printMaterial,computerChoice,pcFit,harness},changeRoute,format){
 const dialog=$('#library'),catalogue=$('#catalogue')
 const groups={Tools:kit.tools,Hardware:Object.values(hardware),Electronics:kit.electronics,Computer:kit.computer,Materials:kit.materials}
 const queue=new Map()
 for(const [index,s] of steps.entries())for(const item of s.prints||[]){
  const q=queue.get(item.part)||{qty:0,step:index+1,uses:new Set()}
  q.uses.add(index+1)
  if(!item.fit)q.qty+=item.qty||1
  if(item.infill)q.infill=item.infill
  if(item.note)q.note=item.note
  queue.set(item.part,q)
 }
 let central=false
 const file=(p,type)=>p.files[type]?`<a href="${cadBase+encodeURIComponent(p.files[type])}" target="_blank" rel="noopener">${type.toUpperCase()} ↗</a>`:''
 const partCard=(part,q,printed)=>{
  const p=parts[part],print=!!q
  const note=print?join([q.infill&&q.infill+' infill',q.note,part==='Right Umbilical Cord Hole'&&'Rear loop only']):part==='Top Plate Extra'?'Transport cover':''
  const visual=print?`<button data-preview="${part}" aria-label="Preview ${p.name} in 3D">${img(thumb(p))}<svg><use href="#cube"/></svg></button>`:img(thumb(p))
  return `<div class="partCard">${visual}<strong>${p.name}${q?.qty>1?' × '+q.qty:''}</strong>
   <span>${join([dims(p),note])}</span>
   <div>${file(p,print?'stl':'dxf')} ${file(p,'step')} ${print?`<a href="#build/${q.step}">Step ${q.step}</a>`:''}</div>
   ${print?`<label><input type="checkbox" data-printed="${part}" ${printed.has(part)?'checked':''}> Printed</label>`:''}</div>`
 }
 function materials(group){
  const intro=group==='Tools'?'<p>The laser cutter, mitre saw and heat gun are only needed for short jobs. Borrow or rent them, or have a workshop cut the panels and profiles.</p>':group==='Electronics'?'<p>Choose a display and camera to suit your build. The models below are examples. Adapt the holders and connectors to your hardware.</p>':group==='Computer'?`<p>${format(computerChoice)}</p><p>${format(pcFit)}</p><p>${format(harness)}</p>`:''
  return intro+`<div class="kitGrid">`+groups[group].map(item=>`<div>${img(item.img)}<div><strong>${item.name}${item.qty>1?' × '+item.qty:''}</strong><span>${item.note||item.spec||''}</span></div></div>`).join('')+'</div>'
 }
 function profiles(){
  const max=Math.max(...kit.cutlist.map(c=>c.length))
  const sum=fn=>kit.cutlist.reduce((total,c)=>total+fn(c),0)
  return `<p>2020 aluminium V-slot · ${sum(c=>c.qty)} pieces · ${(sum(c=>c.qty*c.length)/1000).toFixed(2)} m plus saw kerf</p>`+
   kit.cutlist.map(c=>`<div class="profileRow"><strong>${c.length} mm</strong><div><div style="width:${100*c.length/max}%"></div>${c.use}</div>× ${c.qty}</div>`).join('')+
   '<a href="#build/1">Start the base frame →</a>'
 }
 function visor(){
  return `<div class="visorGuide">
   <h4>1. Print the mould and holder</h4>
   <p>The Eye Glass or Visor print shapes the clear sheet. The separate white Visor Holder stays inside the head.</p>
   <div class="mouldPair"><div>${img(thumb(parts['Eye Glass or Visor']))}Mould · ${file(parts['Eye Glass or Visor'],'stl')}</div><div>${img(thumb(parts['Visor Holder']))}Holder · ${file(parts['Visor Holder'],'stl')}</div></div>
   <h4>2. Form the acrylic</h4><p>Cut a 2–2.5 mm clear acrylic blank slightly larger than the mould. Cover the mould with thin cloth to avoid marks. Warm the sheet with a heat gun and form it over the cloth. Let it cool before trimming the edges.</p>
   <img src="${base}img/form-visor.png" alt="Cloth over the mould, softened acrylic formed around it, then the edges trimmed to fit.">
   <h4>3. Check brightness before bonding</h4><p>Tint is optional. Test it over the lit eye displays first. We removed ours because the LCDs looked too dim. Bond the finished visor to the holder with a clear acrylic-compatible adhesive tested on an offcut.</p>
   <details><summary>Optional tint application</summary><img loading="lazy" src="${base}img/tint-visor.png" alt="Clean the acrylic, apply the film, smooth out bubbles, then trim the film to the visor."></details>
   <a href="#build/71">Open step 71 →</a></div>`
 }
 function wiring(){
  const right=steps[84].downloads[0]
  return `<p>After step 77, run the head leads behind the neck and down the rear profiles. Choose how they reach the computer before you close the back in step 86.</p>
   <div class="wiring">
    <div class="routeOption">
     <div id="loopPhoto"><img src="assets/transport/routing.webp" alt="A loose external cable loop connects the rear port to the computer’s side panel.">
      <svg viewBox="0 0 2752 3669" aria-hidden="true"><path d="M1000 2482 Q830 2490 802 2735 C782 2990 738 3450 1030 3385 Q1120 3375 1236 3210"/><circle cx="1000" cy="2482" r="35"/><circle cx="1236" cy="3210" r="35"/></svg>
     </div>
     <h4>Outside · Rear loop</h4><p>For the desktop PC, bring the bundle out of the right rear opening. Let it curve down to the side panel in a loose U so the hip can turn. Close the left opening with its LED filler.</p>
     <button data-central="false">Use rear loop in 3D</button>
    </div>
    <div class="routeOption">
     <div id="centreDiagram">
      <svg viewBox="0 0 340 266" role="img" aria-label="Rear cutaway schematic. The cable passes inside the body through the centre of the rotating hip to the computer below. LED fillers close both side openings.">
       <g stroke="#9aabb0" fill="#fff"><path d="M90 18Q135 4 180 18L173 130Q135 144 97 130Z"/><path d="M107 135H163V158H107Z"/><rect x="35" y="158" width="200" height="91" rx="13"/><rect x="63" y="196" width="144" height="39" rx="9" fill="#eef2f3"/></g>
       <g stroke="#95a5aa" stroke-width="2"><path d="M118 30V119M152 30V119M100 141H170M100 151H170"/></g>
       <g stroke="#087975" fill="#cbeeea"><rect x="96" y="85" width="14" height="28" rx="5"/><rect x="160" y="85" width="14" height="28" rx="5"/></g>
       <path d="M135 23V90C135 108 144 110 144 119S135 129 135 148V190" stroke="#007875" stroke-width="5"/><path d="M128 181L135 191 142 181" stroke="#007875" stroke-width="4"/>
       <path d="M142 44H201M179 99H201M165 146H201" stroke="#6c8586"/>
       <g stroke="none" fill="#244349" font-size="12"><text x="207" y="48">Inside the body</text><text x="207" y="103">LED fillers</text><text x="207" y="150">Hip opening</text><text x="135" y="220" text-anchor="middle">Mac mini or SBC</text></g>
      </svg><span>Rear cutaway · schematic</span>
     </div>
     <h4>Inside · Central route</h4><p>With a smaller computer, check for a clear path through the hip. Run the cables down the centre into the base and fit both LED fillers. Leave slack so the bundle can turn without twisting tight.</p>
     <button data-central="true">Use central route in 3D</button>
    </div>
   </div>
   <p class="subtle" id="routeChoice" aria-live="polite"></p>
   <div class="fileRow"><a href="#build/85">Inspect the insert →</a><span>Left filler ${file(parts['Left Hole Filler With LEDs'],'stl')}</span><span>Right filler ${file(right,'stl')}</span></div>
   <div class="atDisplay">${displayPhoto}<div><h4>Behind the touchscreen</h4><p>Leave leads for the screen, microphone and chest camera in the gap behind the display bracket before closing the shell. The main HDMI cable has its own channel beside the display connector. Keep the plugs accessible.</p><p>${format(harness)}</p></div></div>
   <div class="fileRow"><a href="#build/77">Head wiring →</a><a href="#build/90">Chest connector →</a><a href="#build/94">Display and microphone →</a></div>`
 }
 function reflectRoute(){
  for(const b of catalogue.querySelectorAll('[data-central]')){
   const on=b.dataset.central===String(central)
   b.setAttribute('aria-pressed',String(on))
   b.textContent=(on?'✓ Selected · ':'Use ')+(b.dataset.central==='true'?'central route':'rear loop')+(on?'':' in 3D')
  }
  $('#routeChoice').textContent=central?'Step 85 now shows the right LED filler. Both openings are closed.':'Step 85 shows the open right cable port used in the desktop build.'
 }
 function open(key,focusPart){
  const title=categories.find(c=>c[0]===key)[1]
  const active=$('#categories [data-prep="'+key+'"]')
  for(const b of $('#categories').children)b.setAttribute('aria-pressed',String(b===active))
  let content=''
  if(key==='kit'){
   content='<div class="segments" role="group" aria-label="Equipment type">'+Object.keys(groups).map(name=>`<button data-group="${name}" aria-pressed="${name==='Tools'}">${name}</button>`).join('')+'</div><div id="equipment">'+materials('Tools')+'</div>'
  }else if(key==='prints'){
   const printed=readPrinted()
   content=`<p>${printMaterial} · <b id="printedCount"></b> · Select a part to rotate it in 3D.</p>
    <div class="partGrid">${Array.from(queue,([part,q])=>partCard(part,q,printed)).join('')}</div>`
  }else if(key==='laser'){
   content='<p>Cut the six base panels from 3 mm acrylic. Top Plate Extra covers the opening during transport.</p><div class="partGrid">'+Object.keys(parts).filter(k=>parts[k].kind==='cut').map(k=>partCard(k)).join('')+'</div>'
  }else content={wiring,profiles,visor}[key]()
  catalogue.innerHTML='<h3>'+title+'</h3>'+content
  if(key==='prints')countPrinted()
  if(key==='wiring')reflectRoute()
  if(!dialog.open)dialog.showModal()
  catalogue.scrollTop=0
  active.scrollIntoView({inline:'nearest',block:'nearest'})
  if(focusPart)catalogue.querySelector('[data-printed="'+CSS.escape(focusPart)+'"]')?.closest('.partCard').scrollIntoView({block:'center'})
 }
 function countPrinted(){
  $('#printedCount').textContent=catalogue.querySelectorAll('[data-printed]:checked').length+' / '+queue.size+' printed'
 }
 $('#prepCards').innerHTML=categories.map(([key,title,path])=>`<button data-prep="${key}">${img(path)}<span>${title}</span></button>`).join('')
 $('#categories').innerHTML=categories.map(([key,title])=>`<button data-prep="${key}">${title}</button>`).join('')
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-prep]')
  if(b)open(b.dataset.prep,b.dataset.part)
 })
 dialog.onclick=e=>{
  if(e.target===dialog||e.target.closest('.dismiss,a[href^="#"]'))dialog.close()
  const key=e.target.closest('[data-preview]')?.dataset.preview
  if(key){
   const p=parts[key],q=queue.get(key)
   const info=join([dims(p),printMaterial,'× '+(q.qty||1),q.infill&&q.infill+' infill',q.note])
   const used=Array.from(q.uses,n=>`<a href="#build/${n}">Step ${n} →</a>`).join('')
   inspect(p,base+'parts/'+p.slug,info,used+file(p,'stl')+file(p,'step')+file(p,'f3d'))
  }
  const {group,central:value}=e.target.dataset
  if(group){
   for(const b of catalogue.querySelectorAll('[data-group]'))b.setAttribute('aria-pressed',String(b===e.target))
   $('#equipment').innerHTML=materials(group)
  }
  if(value!==undefined){
   central=value==='true'
   reflectRoute()
   changeRoute(central)
  }
 }
 catalogue.onchange=e=>{
  const key=e.target.dataset.printed
  if(!key)return
  const printed=readPrinted()
  if(e.target.checked)printed.add(key)
  else printed.delete(key)
  try{localStorage.setItem(printedKey,JSON.stringify([...printed]))}catch{}
  countPrinted()
 }
 function stepGraphics(s,i){
  const action=(key,title)=>`<button class="textBtn" data-prep="${key}">${title} +</button>`
  let html=''
  if([52,55,56,77,78,79,80,84,85,86,90,93,94,95].includes(i+1))html+=action('wiring','View cable routes')
  if(s.action==='cut')html+=action('profiles','Profile cut list')
  if(i===70)html+=`<button class="instructionArt" data-prep="visor"><img src="${base}img/form-visor.png" alt="Form the acrylic over the cloth-covered mould, then trim it.">See the illustrated visor guide +</button>`
  if(i===94)html+='<div class="panSeries">'+['left','centre','right'].map((side,k)=>`<figure><a target="_blank" rel="noopener" href="assets/transport/pan-${side}.webp"><img src="assets/transport/pan-${side}.webp" alt="Head pan position, ${side}"></a><figcaption>${['Pan left','Straight','Pan right'][k]}</figcaption></figure>`).join('')+'</div>'
  if(s.safety)html+='<a href="'+s.safety+'" target="_blank" rel="noopener">Electrical safety · HSE ↗</a>'
  if([84,89,92,93].includes(i))html+=displayPhoto
  const group=(title,items)=>items.length?`<h4>${title}</h4><div class="stepGrid">${items.join('')}</div>`:''
  const row=(path,name,note)=>`${img(path)}<span>${name}${note?`<em>${note}</em>`:''}</span>`
  for(const photo of s.images||[])html+=`<a class="measurement" href="${base+photo.src}" target="_blank" rel="noopener">${img(photo.src)}${photo.caption} ↗</a>`
  html+=group('Laser cut',(s.cuts||[]).map(k=>`<button data-prep="laser">${row(thumb(parts[k]),k,dims(parts[k]))}</button>`))
  html+=group(s.prints?.every(p=>p.fit)?'Parts':'3D print',(s.prints||[]).map(p=>`<button data-prep="prints" data-part="${p.part}">${row(thumb(parts[p.part]),p.part,join([p.qty>1&&'× '+p.qty,p.infill&&p.infill+' infill',p.note]))}</button>`))
  html+=group('Tools',(s.tools||[]).map(k=>`<div>${row(tools[k]?.img,tools[k]?.name||k)}</div>`))
  html+=group('Components',(s.components||[]).map(name=>`<div>${row([...kit.computer,...kit.electronics,...kit.materials].find(x=>x.name===name)?.img,name)}</div>`))
  html+=group('Hardware',(s.hardware||[]).map(h=>`<div>${row(hardware[h.id]?.img,hardware[h.id]?.name||h.id,h.spec)}</div>`))
  return html
 }
 function updateRoute(i){
  const b=$('#details [data-prep=wiring]')
  if(b)b.textContent=(central?'Central route':'Rear loop')+' · View cable routes +'
  if(i===84){
   const instructions=$('#details > p'),tip=$('#details aside:last-of-type')
   instructions.hidden=central
   tip.hidden=!central
   const row=$('#details .stepGrid button')
   row.dataset.prep=central?'wiring':'prints'
   row.innerHTML=central?'<span>Right Hole Filler With LEDs<em>Central route · View files</em></span>':img(thumb(parts['Right Umbilical Cord Hole']))+'<span>Right Umbilical Cord Hole</span>'
  }
 }
 dialog.onclose=()=>{
  if(!dialog.open&&location.hash.startsWith('#prepare/'))history.replaceState(null,'','#prepare')
 }
 return {open,stepGraphics,updateRoute,get central(){return central}}
}
