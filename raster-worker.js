// Software rendering for the orthographic CAD viewer. Geometry stays in
// this worker across frames. Turning parts supply their own view matrix.
let parts, detailed, width, height, rgba, depth, screen, background
let levels

function resize(w,h){
 if(width===w && height===h)return
 width=w
 height=h
 depth=new Float32Array(w*h)
 rgba=new Uint32Array(w*h)
 background=new Uint32Array(w*h)
}

function light(nx,ny,nz,kind,x,y,portrait){
 if(nz<0){nx=-nx;ny=-ny;nz=-nz}
 if(kind===7){
  const d=(x+.5*(y-36)-10)/10
  return 15+24*Math.exp(-d*d)+Math.min(21,Math.max(0,x+10))
 }
 if(kind===6){
  const g=nx-.28*ny
  return 6+36*Math.exp(-44*(g+.43)**2)+31*Math.exp(-204*(g-.72)**2)+31*Math.exp(-28*(ny-.55)**2)
 }
 const key=Math.max(0,-.612*nx+.72*ny+.324*nz)
 const rim=Math.max(0,.862*nx+.294*ny-.412*nz)
 const bounce=Math.max(0,.541*nx-.295*ny+.787*nz)
 const edge=(1-nz)**3
 const l=.19+.62*key+.17*bounce+.7*rim+.12*edge+.1*ny
 const shine=Math.max(0,1-19*(nx+.45)**2-7*(ny-.52)**2)
 if(kind===1)return 186*l+46*shine
 if(kind===2)return 12+54*l+51*shine
 if(kind===3)return 28+99*l+51*shine
 if(kind===4)return 64+191*l
 return 33+224*l+43*shine+portrait*(-38+38*key+13*edge)
}

// Barycentric interpolation with a depth buffer. Test only the screen
// rectangle occupied by each triangle and increment edge values per pixel.
function triangles(indices,kind,lcd){
 const glass=kind===3
 for(let k=0;k<indices.length;k+=3){
  const a=indices[k]*4,b=indices[k+1]*4,c=indices[k+2]*4
  const x=screen[a],y=screen[a+1],z=screen[a+2],l=screen[a+3]
  const bx=screen[b]-x,by=screen[b+1]-y,cx=screen[c]-x,cy=screen[c+1]-y
  const det=bx*cy-by*cx
  // Solid CAD bodies have outward winding. Screen Y points down, so
  // front-facing triangles have negative area. Keep both glass faces.
  if(glass?Math.abs(det)<.02:det>-.02)continue
  const startX=Math.max(0,Math.ceil(x+Math.min(0,bx,cx)))
  const endX=Math.min(width-1,Math.floor(x+Math.max(0,bx,cx)))
  if(startX>endX)continue
  const startY=Math.max(0,Math.ceil(y+Math.min(0,by,cy)))
  const endY=Math.min(height-1,Math.floor(y+Math.max(0,by,cy)))
  if(startY>endY)continue
  const ux=cy/det,uy=-cx/det,vx=-by/det,vy=bx/det
  const bz=screen[b+2]-z,cz=screen[c+2]-z
  const bl=screen[b+3]-l,cl=screen[c+3]-l
  const face=lcd&&lcd.front[indices[k]]&&lcd.front[indices[k+1]]&&lcd.front[indices[k+2]]
  let s,t,su,tu,sv,tv
  if(face){
   const pos=lcd.position,i=indices[k]*3,j=indices[k+1]*3,h=indices[k+2]*3
   s=(pos[i]+17.36)/34.4;t=(45.75-pos[i+1])/16.758
   su=(pos[j]-pos[i])/34.4;tu=(pos[i+1]-pos[j+1])/16.758
   sv=(pos[h]-pos[i])/34.4;tv=(pos[i+1]-pos[h+1])/16.758
  }
  for(let row=startY;row<=endY;row++){
   let u=(startX-x)*ux+(row-y)*uy,v=(startX-x)*vx+(row-y)*vy
   let offset=row*width+startX
   for(let col=startX;col<=endX;col++,offset++,u+=ux,v+=vx){
    if(u<-.00001||v<-.00001||u+v>1.00001)continue
    const d=z+u*bz+v*cz
    if(d<=depth[offset])continue
    depth[offset]=d
    let value=Math.max(0,Math.min(255,l+u*bl+v*cl))|0
    if(face){
     const px=s+u*su+v*sv,py=t+u*tu+v*tv
     if(px>=0&&py>=0&&px<1&&py<1){
      const {start,home,on,fade}=lcd
      const i=((py*start.height|0)*start.width+(px*start.width|0))*4
      const a=(1-on)*value,b=on*(1-fade),c=on*fade
      const red=a+b*start.data[i]+c*home.data[i]
      const green=a+b*start.data[i+1]+c*home.data[i+1]
      const blue=a+b*start.data[i+2]+c*home.data[i+2]
      rgba[offset]=0xff000000|(red|0)|(green<<8)|(blue<<16)
      continue
     }
    }
    if(kind===5){
     rgba[offset]=0xff1a29cc
    }else if(glass && background[offset]){
     rgba[offset]=0xff000000|(((background[offset] & 0xfefefe)>>>1)+(value>>1)*0x010101)
    }else{
     rgba[offset]=(glass?0x93000000:0xff000000)|value*0x010101
    }
   }
  }
 }
}

function render({w,h,matrix,scale,ox,oy,objects,portrait,guide,sharp,rect,power}){
 resize(w,h)
 depth.fill(-Infinity)
 rgba.fill(0)
 let glass=false
 for(const [id,tx,ty,tz,highlight,m=matrix] of objects){
  const {position,normal,index,kind,bounds}=(sharp&&guide&&detailed?detailed:parts)[id]
  const dx=ox+scale*(m[0]*tx+m[4]*ty+m[8]*tz+m[12])
  const dy=oy-scale*(m[1]*tx+m[5]*ty+m[9]*tz+m[13])
  const dz=m[2]*tx+m[6]*ty+m[10]*tz
  const [mx,my,mz,r]=bounds
  const centerX=dx+scale*(m[0]*mx+m[4]*my+m[8]*mz)
  const centerY=dy-scale*(m[1]*mx+m[5]*my+m[9]*mz)
  if(centerX+r*scale<0||centerX-r*scale>w||centerY+r*scale<0||centerY-r*scale>h)continue
  if(kind===3&&!glass){background.set(rgba);glass=true}
  for(let i=0,j=0;i<position.length;i+=3,j+=4){
   const x=position[i],y=position[i+1],z=position[i+2]
   screen[j]=dx+scale*(m[0]*x+m[4]*y+m[8]*z)
   screen[j+1]=dy-scale*(m[1]*x+m[5]*y+m[9]*z)
   screen[j+2]=dz+m[2]*x+m[6]*y+m[10]*z
   let a=normal[i],b=normal[i+1],c=normal[i+2]
   if(kind===6){
    a=x*.072;b=(y-76)*.065+.36;c=1/Math.sqrt(1+a*a+b*b)
    a*=c;b*=c
   }
   const l=light(m[0]*a+m[4]*b+m[8]*c,m[1]*a+m[5]*b+m[9]*c,m[2]*a+m[6]*b+m[10]*c,kind,x,y,portrait)
   screen[j+3]=highlight ? .68*l+81.6 : l
  }
  let lcd
  if(kind===7&&levels&&power[0]>0){
   // Only the outward-facing glass plane of the ViewSonic gets the image.
   const front=new Uint8Array(position.length/3)
   for(let i=0;i<front.length;i++)front[i]=position[i*3+1]*.5+position[i*3+2]*.8660254>33.47
   const [start,home]=levels[scale<12?0:scale<24?1:2]
   lcd={start,home,position,front,on:power[0],fade:power[1]}
  }
  triangles(index,kind,lcd)
 }
 const pixels=rgba.buffer
 postMessage({pixels,w,h,rect},[pixels])
}

onmessage=({data})=>{
 if(data.levels){levels=data.levels;return}
 if(data.parts){
  if(data.detail)detailed=data.parts
  else parts=data.parts
  const size=Math.max(...data.parts.map(p=>p.position.length))/3*4
  if(!screen||screen.length<size)screen=new Float32Array(size)
  return
 }
 if(data.returned)rgba=new Uint32Array(data.returned)
 render(data)
}
