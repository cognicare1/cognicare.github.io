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
const displayPhoto='<img class="displayPhoto" loading="lazy" src="assets/transport/routing.webp" alt="The camera on the chest connector above the magnetic microphone clip on the touchscreen.">'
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
  const intro=group==='Computer'?`<p>${format(computerChoice)}</p><p>${format(pcFit)}</p><p>${format(harness)}</p>`:''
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
  const stages=[
   ['Print the mould',thumb(parts['Eye Glass or Visor']),'Print Eye Glass or Visor as the forming mould. Print the Visor Holder separately.'],
   ['Cut a blank','img/mat-acrylic-clear.jpg','Use 2–2.5 mm clear acrylic. Leave a margin around the mould for trimming.'],
   ['Form the curve',tools.heatgun.img,'Warm the sheet with a heat gun and press it over the mould. A thin cloth between them helps prevent marks.'],
   ['Trim and fit',thumb(parts['Visor Holder']),'Once cool, trim to fit and bond the visor to its holder. Avoid superglue, which can fog the acrylic.']
  ]
  return `<div class="visorSteps">${stages.map(([title,path,copy],i)=>`<div>${img(path)}<strong>${i+1}. ${title}</strong><p>${copy}</p></div>`).join('')}</div>
   <div class="fileRow"><a href="#build/71">Open step 71 →</a><span>Mould ${file(parts['Eye Glass or Visor'],'stl')}</span><span>Holder ${file(parts['Visor Holder'],'stl')}</span></div>`
 }
 function wiring(){
  const right=steps[84].downloads[0]
  return `<p>After step 77, feed the eye display, speaker, servo and optional camera leads behind the neck and down the back profiles. Leave slack for pan and tilt.</p>
   <div class="wiring">
    <div class="routeVisual">
     <div id="loopPhoto"><img src="assets/transport/routing.webp" alt="The cable bundle curves down from the rear opening and back up to the side of the base.">
      <svg viewBox="0 0 2752 3669" aria-hidden="true"><path d="M1000 2482 Q830 2490 802 2735 C782 2990 738 3450 1030 3385 Q1120 3375 1236 3210"/><circle cx="1000" cy="2482" r="35"/><circle cx="1236" cy="3210" r="35"/></svg>
     </div>
     <div id="centreDiagram" hidden>
      <svg viewBox="0 0 300 300" role="img" aria-label="Schematic of both rear openings filled and a cable running through the hip into the computer base">
       <g fill="#fff" stroke="#a5acb3"><path d="M64 33Q150 18 236 33L217 152Q150 170 83 152Z"/><rect x="107" y="158" width="86" height="19" rx="5"/><rect x="24" y="177" width="252" height="102" rx="12"/><rect x="61" y="208" width="178" height="48" rx="8"/></g>
       <g stroke="#087975" fill="#cbeeea"><rect x="83" y="96" width="24" height="42" rx="6"/><rect x="193" y="96" width="24" height="42" rx="6"/></g>
       <path d="M150 38V103C150 120 162 123 162 136S150 150 150 167V207" stroke="#087975" stroke-width="5" stroke-dasharray="7 6"/>
       <g stroke="none" text-anchor="middle" fill="#303638" font-size="12"><text x="107" y="66">Left filler</text><text x="196" y="66">Right filler</text><text x="150" y="236">Mac mini or SBC</text></g>
       <path d="M107 72L95 91M196 72L205 91" stroke="#818991"/>
      </svg>Central route · schematic
     </div>
    </div>
    <div>
     <div class="segments" role="group" aria-label="3D guide cable route"><button data-central="false">Rear loop</button><button data-central="true">Central</button></div>
     <div id="rearInfo"><h4>Out to the side panel</h4><p>Thread the cables through the right rear port and down to the side I/O panel. Fit the left LED filler.</p><p>${format(harness)}</p></div>
     <div id="centralInfo" hidden><h4>Through the hip</h4><p>If a Mac mini or single-board computer leaves a clear path, run the bundle through the centre into the base. Fit both LED fillers in the rear section. Check for rubbing and twisting as the hip turns.</p></div>
     <div class="fileRow">Left filler ${file(parts['Left Hole Filler With LEDs'],'stl')} <span>Right filler ${file(right,'stl')}</span></div>
     <p class="subtle">Your choice changes the right insert in the 3D guide from step 85.</p>
     <a href="#build/85">Inspect the insert →</a>
    </div>
   </div>
   <div class="atDisplay">${displayPhoto}<div><h4>At the display</h4><p>Route the main HDMI cable beside the display connector. The small magnetic microphone holder attaches to the top edge of the touchscreen. Use the raised chest connector above it for a chest camera, or use the head mount instead.</p></div></div>
   <div class="fileRow"><a href="#build/77">Head wiring →</a><a href="#build/93">Camera →</a><a href="#build/94">Display and microphone →</a></div>`
 }
 function reflectRoute(){
  for(const b of catalogue.querySelectorAll('[data-central]'))b.setAttribute('aria-pressed',String(b.dataset.central===String(central)))
  $('#loopPhoto').hidden=$('#rearInfo').hidden=central
  $('#centreDiagram').hidden=$('#centralInfo').hidden=!central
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
  if([52,55,56,77,78,79,80,84,85,86,93,94,95].includes(i+1))html+=action('wiring','View cable routes')
  if(s.action==='cut')html+=action('profiles','Profile cut list')
  if(i===70)html+=action('visor','How to form the visor')
  if(i===92||i===93)html+=displayPhoto
  const group=(title,items)=>items.length?`<h4>${title}</h4><div class="stepGrid">${items.join('')}</div>`:''
  const row=(path,name,note)=>`${img(path)}<span>${name}${note?`<em>${note}</em>`:''}</span>`
  html+=group('Laser cut',(s.cuts||[]).map(k=>`<button data-prep="laser">${row(thumb(parts[k]),k,dims(parts[k]))}</button>`))
  html+=group(s.prints?.every(p=>p.fit)?'Parts':'3D print',(s.prints||[]).map(p=>`<button data-prep="prints" data-part="${p.part}">${row(thumb(parts[p.part]),p.part,join([p.qty>1&&'× '+p.qty,p.infill&&p.infill+' infill',p.note]))}</button>`))
  html+=group('Tools',(s.tools||[]).map(k=>`<div>${row(tools[k]?.img,tools[k]?.name||k)}</div>`))
  html+=group('Components',(s.components||[]).map(name=>`<div>${row([...kit.computer,...kit.electronics,...kit.materials].find(x=>x.name===name)?.img,name)}</div>`))
  html+=group('Hardware',(s.hardware||[]).map(h=>`<div>${row(hardware[h.id]?.img,hardware[h.id]?.name||h.id,h.spec)}</div>`))
  for(const photo of s.images||[])html+=`<a class="measurement" href="${base+photo.src}" target="_blank" rel="noopener">${img(photo.src)}${photo.caption} ↗</a>`
  return html
 }
 function updateRoute(i){
  const b=$('#details [data-prep=wiring]')
  if(b)b.textContent=(central?'Central route':'Rear loop')+' · View cable routes +'
  if(i===84){
   const instructions=$('#details > p'),tip=$('#details aside')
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
