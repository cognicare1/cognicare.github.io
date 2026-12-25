// Distance is expressed in chapters. The fractional part controls part placement.
export const scenes = [
 ['The frame.', 'Four corner posts join two aluminium frames. The lower board carries the weight of the computer.', 0, 8, 4, 78, .66, .74],
 ['Inside the base.', 'We used a Mini-ITX desktop. You can adapt the mounts and outer panels for a Mac mini, a single-board computer or another system.', 9, 42, 8, 78, -.57, .52],
 ['The rotating core.', 'A geared servo turns the torso on a ring bearing. Four vertical rails carry the head and touchscreen.', 43, 57, 32, 87, .69, .32],
 ['Pan and tilt.', 'Two servos let CogniCare turn its head and nod. Each axis has its own gear and bearings.', 58, 67, 64, 50, -.72, .32],
 ['Behind the visor.', 'Two small displays sit behind one visor. Two speakers flank the displays, one on the left and one on the right.', 68, 79, 73, 48, .69, .13],
 ['The outer shell.', 'Nine printed panels wrap around the frame. A 16-inch touchscreen mounts at the front.', 80, 93, 46, 102, -.68, .19],
 ['CogniCare', 'A socially assistive desktop robot. Drag to rotate it or separate the parts in exploded view.', 94, 94, 42, 116, .43, .17]
]
export const clamp=x=>Math.max(0,Math.min(1,x))
export function smooth(x){x=clamp(x);return x*x*(3-2*x)}
const $=s=>document.querySelector(s)
const overview=$('#overview'),sticky=$('.sticky'),caption=$('#caption')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
let last=-2,active=true,frame=0,t=0,time=0,paint,range=1
function render(x){
 const index=Math.min(6,Math.floor(x+.16)-1)
 const end=index===6
 if(last!==index){
  last=index
  if(index>=0){
   $('#sceneLabel').textContent=end?'Fully assembled':String(index+1).padStart(2,'0')+' / 06'
   $('#sceneTitle').textContent=scenes[index][0]
   $('#storyText').textContent=end&&overview.classList.contains('unavailable')
    ?'A socially assistive desktop robot. Explore the build in the step-by-step video guide.'
    :scenes[index][1]
  }
  $('#finish').hidden=!end
  $('#home').classList.toggle('interactive',end)
  $('#scrollCue em').textContent=index<0?'Scroll to assemble':end?'Assembly guide':'Continue'
 }
 const u=x-index-.84
 caption.style.opacity=index<0?0:smooth(u/.14)*(end?1:smooth((1-u)/.14))
 caption.style.translate='0 '+(18*(1-smooth(u/.26)))+'px'
 $('#intro').style.opacity=smooth(1-x/.55)
 $('#intro').style.transform='translateY('+(-Math.min(x,1)*42)+'px)'
 $('#home').classList.toggle('assembling',index>=0&&!end)
 paint?.(x)
}
function target(){return motion.matches||overview.classList.contains('unavailable')?7.6:clamp(window.scrollY/range)*7.6}
function update(now){
 frame=0
 if(!active)return
 const dest=target(),dt=Math.min(64,now-time)
 time=now
 t+= (dest-t)*(1-Math.exp(-dt/68))
 if(Math.abs(dest-t)<.002)t=dest
 render(t)
 if(t!==dest)schedule()
}
function schedule(){if(active&&!frame)frame=requestAnimationFrame(update)}
function reset(){
 range=Math.max(1,overview.offsetHeight-sticky.offsetHeight)
 if(!active)return
 t=target();render(t)
}
export function enableStory(on){active=on;if(on){last=-2;reset()}}
export function connect(fn){paint=fn;reset()}
window.addEventListener('scroll',schedule,{passive:true})
window.addEventListener('resize',reset)
motion.addEventListener('change',reset)
$('#scrollCue').onclick=()=>{
 if(last===6){$('#assembly').scrollIntoView({behavior:motion.matches?'auto':'smooth'});return}
 window.scrollTo({top:(last+2.68)*range/7.6,behavior:'smooth'})
}
reset()
