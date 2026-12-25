// Fusion coordinates are centimetres. +Y is up, +Z faces the user.
// Time is the zero-based guide step plus its fractional progress.
const up=[0,1,0], down=[0,-1,0], front=[0,0,1], back=[0,0,-1]
const left=[1,0,0],right=[-1,0,0]
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
export const remaining=(time,from,to)=>1-ease((time-from)/(to-from))
export const faceOffset=72

// Each move is relative to the final CAD pose. A second move can carry
// a completed subassembly as one unit, including every internal body.
export function routeFor(s,j,side,c){
 const moves=[]
 const sideAxis=side>0?left:right
 function move(from,to,axis,length){
  moves.push({from,to,axis,length})
 }
 function seat(axis,length=23,delay=0,finish=1){
  move(s+delay,s+finish,axis,length)
 }
 // Correct grouped parts that were previously assigned to the installation
 // step rather than the bench assembly shown in the source instructions.
 if(j===96)s=27
 if(j===97)s=31
 if(j===103)s=32 // Printed backplate belongs to the I/O panel, not the GPU.
 if(j===47)s=53
 if(j===50)s=58
 if(j===54)s=60
 if(j===61)s=61
 if(j===65&&s===69)s=68 // disconnected ribs belong to the front moulding
 const glass=j===65&&s===70
 if(j===65&&s===71)s=70
 if(j===67)s=77
 if(j===128)s=83
 if(j===81&&c===1)s=19
 if(j===81&&s===21)s=20

 if(j===81){
  // The riser and holder sit above the case until the card is secured.
  if(s===19&&c===1)seat(up,11,.4,1)
  if(s===19&&c===0)seat(up,8,0,.38)
  if(s===20){
   if(c===0)seat(up,8)
   move(21,22,up,12)
  }
  if(s===22)seat([0,1,1],11)
  move(23,24,up,21)
  move(23.62,23.89,front,1.2)
 }else if(j===95||j===96){
  seat(j===95?up:down,6)
  move(28,29,right,15)
 }else if([97,101,102,103,119,120].includes(j)){
  // Fit the socket and printed GPU surround to the loose acrylic first.
  // All four parts share a rigid translation onto the computer base.
  if(j===97)seat(right,12)
  else if(j===103)seat(right,11,.4,1)
  else if(j===101||j===102)seat(left,8,0,.48)
  else seat(right,7,.78,1) // Fit both edge strips last.
  move(33,33.72,right,16)
  // Clear the lower rail and GPU holder, then settle onto the slots.
  move(33.68,33.78,up,.48)
 }else if(s>=43&&s<=47){
  if(j===35)seat(up,8,0,.48)
  else if(j===36)seat(up,13,.45)
  else seat(up,17)
  move(48,49,up,20)
 }else if(j===63){
  seat(back)
  // Temporarily remove the servo PSU while the mount slides over the rails.
  move(53.55,54,front,22)
  move(54.72,55,back,22)
 }else if(j>=45&&j<=47){
  if(j===47)seat(front,16)
  else seat(up,j===45?9:17)
  move(54,54.72,up,36)
 }else if(j===137||j===127){
  // Attach the camera connector on the bench while the chest is accessible.
  s=89
  if(j===137)seat(front,10,0,.4)
  move(89.42,90,front,18)
 }else if(j===135||j===145){
  // Seat the screen, then bring the magnetic clip down behind its top edge.
  if(j===135)seat([0,.58,1],23,0,.55)
  else seat([0,.866,-.5],16,.57,1)
 }else if(j===50||j===51){
  if(j===51)seat(up,8)
  move(59,60,up,12)
 }else if(j===60||j===61){
  if(j===60)seat(left,9)
  move(62,63,left,13)
 }else if(j===55||j===56){
  // Bearings go down between the ears first, then press outward.
  move(63,63.58,up,11)
  move(63.58,64,side>0?right:left,2.4)
 }else if(j===57||j===58||j===59){
  const start=j===59?64.48:s,end=j===57?64.48:s+1
  move(start,end,up,j===59?19:10)
  move(start+.57*(end-start),end,side>0?right:left,j===59?1.25:2.5)
 }else if(j===65){
  // Assemble the face in front of the neck. Internal parts enter through
  // the open rear. The visor and driver pairs stay on their own carriers.
  if(s===68)seat(front,28)
  if(s===70){
   if(glass)seat(front,6)
   move(71,72,back,20)
  }
  if(s>=72&&s<=74){
   const install=side<0?73:74
   if(s>72){s=72;seat(side>0?right:left,3.5)}
   move(install,install+.74,back,15)
   move(install+.74,install+1,side>0?right:left,2.7)
  }
  if(s===75){
   move(side<0?75:75.1,75.6,back,17)
  }
  move(76,77,front,faceOffset)
 }else if(j===67||j===68){
  if(j===68)seat(down,10)
  move(78,79,[0,.5,-1],30)
 }else if(j===128||j===133||j===134){
  if(j!==128)seat(sideAxis,12)
  move(85,86,back,26)
 }else{
  switch(s){
   case 0: case 1:
    if(s===0)seat(sideAxis,25)
    else seat(j===0||j===4?front:back,18)
    move(2.55,3,sideAxis,4)
    break
   case 2: seat(j===2?front:back,18,0,.55);break
   case 4: case 5: case 6: seat(down,21);break
   case 8: case 9: case 10: case 12: case 14: case 15: case 16: case 17:
   case 24: case 26: case 37: case 38: case 39: case 40: case 41: case 42:
   case 50: case 56: case 66: seat(up,27);break
   case 11: case 25: case 35: seat(left);break
   case 29: seat(right);break
   case 34: case 55: seat(back);break
   case 88: seat([0,.5,-1]);break
   case 81: case 82: break // curved approaches in place()
   case 36: seat(front);break
   case 49: {
    const t=(j-38)/3
    seat(up,17,t,t+1/3)
    break
   }
   case 52: case 57: seat(sideAxis);break
   case 60: {
    const t=[49,52,53,54].indexOf(j)/4
    seat(up,10+t*10,t,t+.25)
    break
   }
   case 67: seat(j===64?front:back,15);break
   case 86: case 87: case 90: case 91:
    seat([side*.7,0,s<88?-1:1],22);break
   default: throw Error('Missing approach for CAD part '+j)
  }
 }
 return {s,moves,hinge:s===75?side:0}
}
// Panel offsets and angles around the display mount, in centimetres and degrees.
// The lower section swings in sideways. The midsection tips over the connector.
const lowerPath=[[8,0,17,30],[8,0,4.3,30],[5,0,3,30],[3,0,2.5,20],[1.5,0,2,11],[.96,0,2.2,8],[0,0,0,0]]
const midPath=[[0,15,19,0],[0,14,12,0],[0,11,7,12],[0,6,2,20],[0,3,0,18],[0,1,0,12],[0,0,0,0]]
function swing(p,time,out,rotation){
 const lower=p.j===131,path=lower?lowerPath:midPath
 const t=ease(time-p.s)*(path.length-1)
 const i=Math.min(path.length-2,Math.floor(t))
 const [x,y,z,degrees]=path[i].map((v,k)=>v+(path[i+1][k]-v)*(t-i))
 const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 // Rotate about (0,32,7) instead of the world origin.
 if(lower)out.set(x-7*s,y,z+7*(1-c))
 else out.set(x,y+32*(1-c)+7*s,z+7*(1-c)-32*s)
 if(rotation)rotation[lower?'y':'x']=a
}
export function place(p,time,out,rotation){
 out.set(0,0,0)
 if(rotation)rotation.set(0,0,0)
 if((p.j===130||p.j===131)&&time<p.s+1)swing(p,time,out,rotation)
 for(const {from,to,axis,length} of p.moves){
  if(time>=to)continue
  const d=length*remaining(time,from,to)
  out.x+=axis[0]*d
  out.y+=axis[1]*d
  out.z+=axis[2]*d
 }
 if(p.hinge&&time<76){
  // Turn each display around its inner edge to clear the speaker drivers.
  const start=p.moves[0].to
  const angle=.56*remaining(time,start,start+.4)
  const inset=(1-remaining(time,start,start+.18))*remaining(time,start+.33,start+.4)
  out.x-=p.hinge*(5.65*Math.sin(angle)+Math.min(.21+.83*angle,.49*inset))
  out.z+=5.65*(1-Math.cos(angle))+.25*inset*remaining(time,start+.23,start+.33)
  if(rotation)rotation.y=p.hinge*angle
 }
 return out
}
export function movesAt(p,i){
 return p.s===i||p.moves.some(m=>m.from<i+1&&m.to>i)
}

// Keep the bench, assembly and installation phases in the same order in
// both the scroll tour and the individual step player.
const timing=[
 [.38,0],[.85,2],[1.7,9],[1.86,9],[2.16,19],[2.36,24],[2.49,27],[2.7,37],[2.86,43],
 [3.14,49],[3.26,50],[3.75,58],[3.86,58],[4.72,68],[4.93,68],
 [5.08,70],[5.22,72],[5.42,75],[5.55,76],[5.7,77],[5.84,79],
 [6.04,81],[6.72,93],[6.9,94]
]
export function buildTime(x){
 for(let k=1;k<timing.length;k++){
  const [to,end]=timing[k]
  if(x>to)continue
  const [from,start]=timing[k-1]
  return start+(end-start)*Math.max(0,(x-from)/(to-from))
 }
 return 95
}
