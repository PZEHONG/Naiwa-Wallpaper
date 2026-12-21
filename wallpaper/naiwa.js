'use strict';

// Read the locally embedded gliding pose. All six primitives share one
// draw call. The source viewer cancels the root yaw to face the model forward.
function makeFlierMesh(gl,source) {
  const raw = atob(source);
  const bytes = new Uint8Array(raw.length);
  for (let i=0; i<raw.length; ++i) bytes[i]=raw.charCodeAt(i);
  const header = new DataView(bytes.buffer);
  const jsonSize = header.getUint32(12,true);
  const asset = JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonSize)));
  const start = 28+jsonSize;
  const types = {5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
  function view(ref,component,count) {
    const block=asset.bufferViews[ref.bufferView];
    return new types[component](bytes.buffer,start+(block.byteOffset||0)+(ref.byteOffset||0),count);
  }
  function attribute(index) {
    if(index==null) return null;
    const acc=asset.accessors[index];
    const width=acc.type==='SCALAR'?1:3;
    const data=acc.bufferView==null ? new Float32Array(width*acc.count) :
      view(acc,acc.componentType,acc.count*width);
    if(acc.sparse) {
      const {indices,values,count}=acc.sparse;
      const ids=view(indices,indices.componentType,count);
      const changes=view(values,acc.componentType,count*width);
      for(let i=0;i<count;i++) data.set(changes.subarray(i*width,(i+1)*width),ids[i]*width);
    }
    return data;
  }
  const primitives = asset.meshes.flatMap(mesh=>mesh.primitives);
  const sizes=[3,3,3,3,3,3,3,3];
  const stride=sizes.reduce((a,b)=>a+b);
  const vertexCount=primitives.reduce((n,p)=>n+asset.accessors[p.attributes.POSITION].count,0);
  const indexCount=primitives.reduce((n,p)=>n+asset.accessors[p.indices].count,0);
  const data=new Float32Array(vertexCount*stride);
  const indices=new Uint32Array(indexCount);
  let base=0, cursor=0;
  for (const prim of primitives) {
    const pos=attribute(prim.attributes.POSITION);
    const norm=attribute(prim.attributes.NORMAL);
    const colors=attribute(prim.attributes.COLOR_0);
    const pbr=asset.materials[prim.material].pbrMetallicRoughness;
    const tint=pbr.baseColorFactor||[1,1,1];
    const targets=[0,1].flatMap(i=>[attribute(prim.targets?.[i]?.POSITION),attribute(prim.targets?.[i]?.NORMAL)]);
    for(let j=0;j<pos.length;j+=3){
      const offset=(base+j/3)*stride;
      for(let k=0;k<3;k++){
        data[offset+k]=pos[j+k];
        data[offset+3+k]=norm[j+k];
        data[offset+6+k]=tint[k]*(colors?colors[j+k]:1);
        for(let t=0;t<4;t++)data[offset+12+t*3+k]=targets[t]?.[j+k]??0;
      }
      data[offset+9]=prim.material;
      data[offset+10]=pbr.roughnessFactor;
      data[offset+11]=asset.materials[prim.material].extensions.KHR_materials_specular.specularFactor;
    }
    const src=attribute(prim.indices);
    for(const id of src)indices[cursor++]=base+id;
    base+=pos.length/3;
  }
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for (const [slot,size] of sizes.entries()) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot,size,gl.FLOAT,false,stride*4,slot*12);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {vao,count:indices.length};
}

const flierVertex = `
layout(location=0) in vec3 a;
layout(location=1) in vec3 restNormal;
layout(location=2) in vec3 baseColor;
layout(location=3) in vec3 material;
layout(location=4) in vec3 deltaA;
layout(location=5) in vec3 normalA;
layout(location=6) in vec3 deltaB;
layout(location=7) in vec3 normalB;
out vec3 point,normal,albedo,lightCoord;
flat out vec3 surfaceData;

vec3 orient(vec3 v){
  // A bank about the frog's own head-to-toe axis comes before camera pitch.
  v.xz=spin(bodyTwist)*v.xz;
  v.yz=spin(bodyLean)*v.yz;
  v.xy=spin(bodyTilt)*v.xy;
  v.yz=spin(pitch)*v.yz;
  return v;
}
void main(){
  // The folded pose also carries the sculpted BellyPress morph.
  vec2 weights=material.x>2.5 ? vec2(.29*wing-.31*look,.21*beat+.15*look)
                             : vec2(press,0.);
  vec3 pos=a+weights.x*deltaA+weights.y*deltaB;
  vec3 n=restNormal+weights.x*normalA+weights.y*normalB;
  // Part the existing lips around the sculpted mouth cavity. Taper the
  // displacement into the cheeks and chin so it follows the head in 3D.
  if(folded>.5&&a.y>3.82&&a.z>.25){
    float edge=1.-smoothstep(.045,.212,abs(a.x));
    float chin=smoothstep(3.83,4.49,a.y)*(1.-smoothstep(4.54,4.68,a.y));
    float open=(.10+.164*press)*laugh;
    float lip=smoothstep(4.516,4.534,a.y);
    pos.y+=chin*(open*edge*(lip-.83)+laugh*.044*smoothstep(.05,.21,abs(a.x))*(1.-smoothstep(.21,.35,abs(a.x))));
    pos.x*=1.+.27*chin*laugh*(1.-smoothstep(.17,.40,abs(a.x)));
    if(material.x<.5||material.x>2.5){
      pos.y=4.75+(pos.y-4.75)*(1.-.40*press);
    }
  }
  float side=sign(pos.x);
  float reach=(1.-folded)*smoothstep(1.04,1.74,abs(pos.x))*smoothstep(2.35,2.76,pos.y);
  float sweep=side*reach*(.100+.054*wing-.49*dive+.043*beat+.09*recovery);
  float rise=reach*(side*(.025+.081*beat-.18*dive)+.068*stride);
  vec2 shoulder=vec2(.97*side,3.25);
  pos.xy=shoulder+spin(sweep)*(pos.xy-shoulder);
  n.xy=spin(sweep)*n.xy;
  pos.xz=vec2(shoulder.x,0.)+spin(rise)*(pos.xz-vec2(shoulder.x,0.));
  n.xz=spin(rise)*n.xz;
  float leg=(1.-smoothstep(.74,1.54,pos.y))*smoothstep(.03,.49,abs(pos.x));
  float kick=leg*(side*(-.275+.13*stride)+.063*beat-.06+folded*(.29*side+.36*bob));
  pos.yz=vec2(1.26,0.)+spin(kick)*(pos.yz-vec2(1.26,0.));
  n.yz=spin(kick)*n.yz;
  float splay=side*leg*(.041+.058*wing);
  pos.xy=vec2(.64*side,1.35)+spin(splay)*(pos.xy-vec2(.64*side,1.35));
  n.xy=spin(splay)*n.xy;
  vec3 p=orient(pos-vec3(0.,2.527,0.));
  point=p;
  normal=orient(n);
  albedo=baseColor;
  surfaceData=material;
  lightCoord=vec3(.5+(p.xy-p.z*vec2(-.42,.08))/7.6,.5-p.z*.14);
#ifdef LIGHT_PASS
  gl_Position=vec4(lightCoord*2.-1.,1.);
#else
  p.yz=spin(-pitch)*p.yz;
  p.xy=spin(-bank*.91)*p.xy;
  float perspective=1.-.055*p.z;
  gl_Position=vec4(2.*(center*perspective+bodyScale*p.xy)/vec2(aspect,1.),-p.z*.23,perspective);
#endif
}
`;

const silhouetteFragment = `
out vec4 color;
void main(){color=vec4(1.);}
`;

const flierFragment = `
uniform highp sampler2DShadow lightDepth;
in vec3 point,normal,albedo,lightCoord;
flat in vec3 surfaceData;
out vec4 color;
const vec3 sunDirection=normalize(vec3(-.42,.08,1.));
float lightVisibility(vec3 n){
  vec3 q=lightCoord;
  q.z-=.0016+.0028/max(.13,dot(n,sunDirection));
  vec2 d=vec2(1.25)/vec2(textureSize(lightDepth,0));
  float sum=texture(lightDepth,q)*2.;
  sum+=texture(lightDepth,vec3(q.xy+d,q.z));
  sum+=texture(lightDepth,vec3(q.xy-d,q.z));
  sum+=texture(lightDepth,vec3(q.xy+vec2(-d.x,d.y),q.z));
  sum+=texture(lightDepth,vec3(q.xy+vec2(d.x,-d.y),q.z));
  return sum/6.;
}
vec3 srgb(vec3 c){
  return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
}
void main(){
  vec3 n=normalize(normal);
  vec3 v=normalize(vec3(0.,-sin(pitch),cos(pitch))-.055*point);
  if(!gl_FrontFacing)n=-n;
  float exposure=lightVisibility(n);
  float direct=max(0.,dot(n,sunDirection))*exposure;
  vec3 ambient=mix(vec3(.375,.30,.224),vec3(.555,.583,.625),.5+.5*n.z);
  vec3 key=vec3(.718,.593,.414)*direct;
  vec3 rimDir=normalize(vec3(.73,.65,.49));
  vec3 fill=vec3(.287,.311,.365)*max(dot(n,rimDir),0.);
  float fresnel=pow(1.-sat(dot(n,v)),4.);
  float gloss=pow(sat(dot(n,normalize(v+sunDirection))),2./pow(surfaceData.y,4.)-2.);
  vec3 rgb=albedo*(ambient+key+fill)*.92;
  rgb+=surfaceData.z*(gloss*exposure*(surfaceData.x==1.?.10:.20)+fresnel*.060)*vec3(.99,.955,.89);
  rgb+=vec3(.095,.078,.046)*fresnel*max(0.,dot(n,rimDir));
  float glow=dive*(.2+.8*pow(1.-sat(dot(n,v)),2.));
  rgb+=glow*vec3(.56,.107,.007);
  // The sky lights the shaded rim as the frog goes over the crest.
  rgb+=vec3(.13,.16,.19)*pow(1.-sat(dot(n,v)),3.2)*sat(.35+.65*n.z);
  rgb+=vec3(.12,.085,.024)*pow(sat(dot(n,normalize(v+rimDir))),16.);
  if(surfaceData.x==2.&&folded>.5)rgb=vec3(.075,.008,.006);
  color=vec4(srgb(rgb),1.);
}
`;
function createFlier(gl,pipeline) {
  const poses=[makeFlierMesh(gl,naiwaGLB),makeFlierMesh(gl,bellyGLB)];
  const shadow=pipeline('#define LIGHT_PASS\n'+flierVertex,silhouetteFragment);
  const surface=pipeline(flierVertex,flierFragment);
  const framebuffer=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  const size=768;
  function attachment(unit,channel,format,levels) {
    const tex=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texStorage2D(gl.TEXTURE_2D,levels,format,size,size);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,levels===1?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,channel,gl.TEXTURE_2D,tex,0);
  }
  attachment(2,gl.COLOR_ATTACHMENT0,gl.R8,10);
  attachment(5,gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24,1);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) {
    throw new Error('Cannot create the flier shadow map.');
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return {
    projectShadow(data){
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
      gl.viewport(0,0,size,size);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      shadow(data,poses[data.folded]);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.activeTexture(gl.TEXTURE2);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    },
    draw(data){surface(data,poses[data.folded]);}
  };
}
