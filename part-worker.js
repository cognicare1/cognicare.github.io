// The printable GLBs each contain a single Draco-compressed triangle mesh.
// Decode only the selected part, then use the same software renderer as the robot.
importScripts('assets/draco_decoder.js','raster-worker.js?v=3')
const raster=onmessage
onmessage=async({data:url})=>{
 try{
  const [draco,response]=await Promise.all([DracoDecoderModule(),fetch(url)])
  if(!response.ok)throw Error('Part unavailable')
  const part=decodePart(draco,await response.arrayBuffer())
  raster({data:{parts:[part]}})
  onmessage=raster
  postMessage({ready:true})
 }catch(err){postMessage({error:err.message})}
}
function decodePart(d,buf){
 const jsonLength=new DataView(buf).getUint32(12,true)
 const glb=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jsonLength)))
 const primitive=glb.meshes[0].primitives[0]
 const compression=primitive.extensions.KHR_draco_mesh_compression
 const view=glb.bufferViews[compression.bufferView]
 const bytes=new Int8Array(buf,28+jsonLength+(view.byteOffset||0),view.byteLength)
 const decoder=new d.Decoder(),mesh=new d.Mesh()
 try{
  if(!decoder.DecodeArrayToMesh(bytes,bytes.length,mesh).ok())throw Error('Invalid part')
  function read(Type,length,copy){
   const size=Type.BYTES_PER_ELEMENT*length,ptr=d._malloc(size)
   try{
    copy(size,ptr)
    return new Type(d.HEAPF32.buffer,ptr,length).slice()
   }finally{d._free(ptr)}
  }
  function vectors(name){
   const attr=decoder.GetAttributeByUniqueId(mesh,compression.attributes[name])
   return read(Float32Array,mesh.num_points()*3,(size,ptr)=>decoder.GetAttributeDataArrayForAllPoints(mesh,attr,d.DT_FLOAT32,size,ptr))
  }
  const position=vectors('POSITION'),normal=vectors('NORMAL')
  const index=read(Uint32Array,mesh.num_faces()*3,(size,ptr)=>decoder.GetTrianglesUInt32Array(mesh,size,ptr))
  const {min,max}=glb.accessors[primitive.attributes.POSITION]
  const center=min.map((v,i)=>(v+max[i])/2)
  let r2=0
  for(let i=0;i<position.length;i+=3){
   const x=position[i]-=center[0],y=position[i+1]-=center[1],z=position[i+2]-=center[2]
   r2=Math.max(r2,x*x+y*y+z*z)
  }
  const radius=Math.sqrt(r2)
  for(let i=0;i<position.length;i++)position[i]/=radius
  return {position,normal,index,kind:0,bounds:[0,0,0,1]}
 }finally{d.destroy(mesh);d.destroy(decoder)}
}
