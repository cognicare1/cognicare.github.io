import {enableStory} from './story.js?v=7'
import {createViewer} from './viewer.js?v=7'
import {setupTransport} from './transport.js?v=7'
import {setupLibrary} from './library.js?v=7'
const $=s=>document.querySelector(s)
const guide=await (await fetch('assets/guides/robot-assembly/guide.json?v=7')).json()
const {steps,chapters,parts,cadBase,pcFit}=guide
const select=$('#step'),video=$('video'),dialog=$('#clip'),split=$('#separation')
const pad=n=>String(n).padStart(2,'0')
const format=t=>t.replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>').replaceAll('\n','<br>')
$('#pcFit').innerHTML=format(guide.computerChoice+'\n'+pcFit)
$('#notes ul').innerHTML=guide.notes.split('\n').map(note=>'<li>'+format(note.replace(/^- /,''))+'</li>').join('')
const doneKey='assembly-guide:assets/guides/robot-assembly/:done'
let completed=new Set()
try{completed=new Set(JSON.parse(localStorage.getItem(doneKey)||'[]'))}catch{}
let current=-1,viewer
setupTransport()
const library=setupLibrary(guide,central=>{
 viewer?.setCentral(central)
 if(current>=0)library.updateRoute(current)
},format)
for(const [j,ch] of chapters.entries()){
 const group=document.createElement('optgroup')
 group.label=ch.title
 select.append(group)
 const start=steps.findIndex(s=>s.chapter===ch.id)
 $('#cards').insertAdjacentHTML('beforeend',`<a href="#build/${start+1}"><span>${pad(j+1)}</span><img src="assets/ch${j}.webp" alt=""><strong>${ch.title}<svg><use href="#arrow"/></svg></strong></a>`)
 steps.forEach((s,i)=>{if(s.chapter===ch.id)group.append(new Option(pad(i+1)+' · '+s.title,i))})
}
function links(s){
 const downloads=[...(s.downloads||[]),...(s.prints||[]).map(q=>parts[q.part]),...(s.cuts||[]).map(k=>parts[k])]
 const files=new Set(downloads.map(p=>p?.files?.step).filter(Boolean))
 if(!files.size)return ''
 return '<details><summary>STEP files ('+files.size+')</summary>'+Array.from(files,f=>'<a target="_blank" rel="noopener" href="'+cadBase+encodeURIComponent(f)+'">'+f.slice(0,-5)+' ↗</a>').join('')+'</details>'
}
function route(){
 $('#partPreview').close()
 $('#library').close()
 if(dialog.open)dialog.close()

 if($('#largePhoto').open)$('#largePhoto').close()
 const hit=location.hash.match(/^#build\/(\d+)$/)
 current=hit?Math.max(0,Math.min(94,+hit[1]-1)):-1
 const build=current>=0
 $('#overview').hidden=$('#assembly').hidden=$('#transport').hidden=build
 $('#build').hidden=!build
 const parent=$(build?'#mount':'#home')
 if($('#stage').parentElement!==parent)parent.append($('#stage'))
 if(build){
  const s=steps[current]
  select.value=current
  $('progress').value=current+1
  $('#details').innerHTML=`<small>${s.phase} · ${current+1} / 95</small><h2>${s.title}</h2><p>${format(s.text)}</p>`+
   [s.warning,current===94&&guide.harness,s.tip].filter(Boolean).map(t=>'<aside>'+format(t)+'</aside>').join('')+
   library.stepGraphics(s,current)
  library.updateRoute(current)
  $('#details').insertAdjacentHTML('beforeend',links(s))
  $('#details').insertAdjacentHTML('beforeend','<label class="stepDone"><input type="checkbox"> Step complete</label>')
  const check=$('.stepDone input')
  check.checked=completed.has(s.id)
  check.onchange=()=>{
   if(check.checked)completed.add(s.id)
   else completed.delete(s.id)
   try{localStorage.setItem(doneKey,JSON.stringify([...completed]))}catch{}
  }
  if(current===94)$('#details').insertAdjacentHTML('beforeend','<p><a href="#transport">See how to transport CogniCare →</a></p>')
  $('#details').scrollTop=0
  $('#prev').disabled=!current
  $('#next').textContent=current===94?'Finish ✓':'Next step →'
 }
 enableStory(!build)
 viewer?.show(current)
 const prep=location.hash.match(/^#prepare\/(kit|prints|laser|profiles|visor|wiring)$/)
 if(prep){
  $('#prepare').scrollIntoView()
  library.open(prep[1])
 }else if(['#assembly','#transport','#prepare','#chapters'].includes(location.hash))$(location.hash).scrollIntoView()
 else window.scrollTo(0,0)
 if(!build&&location.hash==='#transport')showTransport(true)
}
window.onhashchange=route
const navObserver=new IntersectionObserver(entries=>{
 for(const entry of entries){
  const link=document.querySelector('nav a[href="#'+entry.target.id+'"]')
  link.classList.toggle('on',entry.isIntersecting)
 }
},{rootMargin:'-15% 0px -60% 0px'})
navObserver.observe($('#overview'))
navObserver.observe($('#transport'))
// Reuse the main canvas and CAD meshes. Only one section needs the renderer at a time.
function showTransport(visible){
 if(!viewer?.canSplit||current!==-1)return
 const mount=visible?$('#splitMount'):$('#home')
 if($('#stage').parentElement===mount)return
 enableStory(!visible)
 mount.append($('#stage'))
 viewer.show(visible?-2:-1)
}
const travelObserver=new IntersectionObserver(([entry])=>showTransport(entry.isIntersecting))
travelObserver.observe(split)
select.onchange=()=>location.hash='build/'+(+select.value+1)
$('#next').onclick=()=>location.hash=current===94?'assembly':'build/'+(current+2)
$('#prev').onclick=()=>location.hash='build/'+current
$('#replay').onclick=()=>viewer?.show(current)
$('#watch').onclick=()=>{
 dialog.showModal()
 const play=()=>{
  if(!dialog.open)return
  video.currentTime=steps[current].start
  video.play().catch(()=>{})
 }
 if(video.readyState)play()
 else {video.addEventListener('loadedmetadata',play,{once:true});video.load()}
}
video.ontimeupdate=()=>{if(video.currentTime>=steps[current]?.end)video.pause()}
$('#close').onclick=()=>dialog.close()
dialog.onclose=()=>video.pause()
window.onkeydown=e=>{
 if(current<0||document.querySelector('dialog[open]')||e.target===select)return
 if(e.key==='ArrowRight')$('#next').click()
 if(e.key==='ArrowLeft')$('#prev').click()
}
route()
function usePosters(err){
 viewer=null
 split.hidden=true
 if($('#stage').parentElement===$('#splitMount'))$('#home').append($('#stage'))

 console.error(err)
 $('#hint').innerHTML='<a href="#assembly">3D unavailable · Assembly guide →</a>'
 $('.controls').hidden=true
 $('#explode').hidden=$('#replay').hidden=true
 $('#stage').classList.add('fallback')
 $('#overview').classList.add('unavailable');enableStory(current<0)
}
try{
 viewer=await createViewer(usePosters)
 viewer.setCentral(library.central)
 viewer.show(current)
 split.hidden=!viewer.canSplit
}catch(err){usePosters(err)}
