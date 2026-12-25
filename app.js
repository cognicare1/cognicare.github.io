import {enableStory} from './story.js'
import {createViewer} from './viewer.js?v=5'
import {setupTransport} from './transport.js?v=5'
import {setupLibrary} from './library.js'
const $=s=>document.querySelector(s)
const guide=await (await fetch('assets/guides/robot-assembly/guide.json?v=5')).json()
const {steps,chapters,parts,cadBase,pcFit}=guide
const select=$('#step'),video=$('video'),dialog=$('#clip'),split=$('#separation')
const pad=n=>String(n).padStart(2,'0')
const format=t=>t.replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>').replaceAll('\n','<br>')
$('#pcFit').innerHTML=format(pcFit)
let current=-1,viewer
const startTransport=setupTransport(mode=>viewer.transport(mode))
const library=setupLibrary(guide,central=>{
 viewer?.setCentral(central)
 if(current>=0)library.updateRoute(current)
})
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
 $('#library').close()
 if(split.open)split.close()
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
   [s.warning,s.tip].filter(Boolean).map(t=>'<aside>'+format(t)+'</aside>').join('')+
   library.stepGraphics(s,current)
  library.updateRoute(current)
  $('#details').insertAdjacentHTML('beforeend','<a style="color:var(--a)" href="project-robot-assembly.html#step-'+(current+1)+'">Full step &amp; part details ↗</a>')
  $('#details').insertAdjacentHTML('beforeend',links(s))
  if(current===94)$('#details').insertAdjacentHTML('beforeend','<p><a href="#transport">See how to transport CogniCare →</a></p>')
  $('#details').scrollTop=0
  $('#prev').disabled=!current
  $('#next').textContent=current===94?'Finish ✓':'Next step →'
 }
 enableStory(!build)
 viewer?.show(current)
 if(['#assembly','#transport','#prepare'].includes(location.hash))$(location.hash).scrollIntoView()
 else window.scrollTo(0,0)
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
$('#split').onclick=()=>{
 enableStory(false)
 $('#splitMount').append($('#stage'))
 split.showModal()
 startTransport()
}
split.onclose=()=>{
 if($('#stage').parentElement!==$('#splitMount'))return
 $('#home').append($('#stage'))
 viewer?.show(-1)
 enableStory(true)
}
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
 $('#split').hidden=true
 if(split.open)split.close()
 console.error(err)
 $('#hint').innerHTML='<a href="project-robot-assembly.html#guide">3D unavailable · Open video guide ↗</a>'
 $('.controls').hidden=true
 $('#explode').hidden=$('#replay').hidden=true
 $('#stage').classList.add('fallback')
 $('#overview').classList.add('unavailable');enableStory(current<0)
}
try{
 viewer=await createViewer(usePosters)
 viewer.setCentral(library.central)
 viewer.show(current)
 $('#split').hidden=!viewer.canSplit
}catch(err){usePosters(err)}
