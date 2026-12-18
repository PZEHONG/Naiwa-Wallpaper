'use strict';
const canvas=document.getElementById('flight');
const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance'});
if(!gl) throw new Error('WebGL 2 is required for the landscape.');
const samplers=['noiseMap','horizon','castShadow','foliage','paint','lightDepth','frameColor'];
const frequencies=[.0207,.00911,.0381,.0417,.01963,.0837,.00951,.0264,.0521,.01077,.0355,.081];
if(movieLoop){
  for(let i=0;i<frequencies.length;i++){
    frequencies[i]=Math.round(frequencies[i]/waveNumber)*waveNumber;
  }
}
const offsets=[.6,3.35,1.7,.48,4.04,.45,1.2,2.25,.4,2.3,.96,5.1];
const scales=[.00625,.021,.054,.053,.192,.008,.45,.075,.00075];
let randomSeed=978131;
function random(){
  randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0;
  return randomSeed/4294967296;
}
function shader(type,source){
  const s=gl.createShader(type);
  gl.shaderSource(s,globals+source);
  gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function pipeline(vertex,fragment){
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
  gl.bindAttribLocation(program,0,'a');
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniforms={};
  for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
    const info=gl.getActiveUniform(program,i);
    const key=info.name.replace('[0]','');
    const loc=gl.getUniformLocation(program,info.name);
    if(info.type===gl.SAMPLER_2D || info.type===gl.SAMPLER_2D_SHADOW)gl.uniform1i(loc,samplers.indexOf(key));
    else uniforms[key]=loc;
  }
  return (data,mesh,instances=1)=>{
    gl.useProgram(program);
    for(const key in uniforms){
      const value=data[key];
      if(typeof value==='number')gl.uniform1f(uniforms[key],value);
      else gl.uniform2fv(uniforms[key],value);
    }
    gl.bindVertexArray(mesh.vao);
    if(instances===1)gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0);
    else gl.drawElementsInstanced(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0,instances);
  };
}
function grid(w,h){
  const points=new Float32Array((w+1)*(h+1)*2);
  const tris=new Uint32Array(w*h*6);
  let q=0;
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
    const k=j*(w+1)+i;
    points[2*k]=i/w;points[2*k+1]=j/h;
    if(i<w&&j<h){
      tris[q++]=k; tris[q++]=k+1; tris[q++]=k+w+1;
      tris[q++]=k+w+1; tris[q++]=k+1; tris[q++]=k+w+2;
    }
  }
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,tris,gl.STATIC_DRAW);
  return {vao,count:tris.length};
}
function texture(unit,source,repeat=true){
  gl.activeTexture(gl.TEXTURE0+unit);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  if(source instanceof Uint8Array)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
  else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
  for(const edge of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,edge,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
}
function loadImage(src){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error('Cannot load '+src));
    image.src=src;
  });
}
function paintedTexture(){
  const paper=document.createElement('canvas');
  paper.width=paper.height=768;
  const g=paper.getContext('2d');
  g.fillStyle='#808080';g.fillRect(0,0,768,768);
  for(const [count,size,opacity] of [[800,77,.35],[4500,33,.43],[8300,12,.47],[11000,5,.45]]){
    g.globalAlpha=opacity;
    for(let k=0;k<count;k++){
      const x=random()*768,y=random()*768,r=size*(.2+random());
      const angle=(random()-.5)*1.12;
      const wide=(.095+random()*.42)*r;
      g.fillStyle='rgb('+[0,1,2].map(()=>Math.floor(random()*255)).join(',')+')';
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        let px=x+i*768,py=y+j*768;
        if(px<-r||px>768+r||py<-r||py>768+r)continue;
        g.save();g.translate(px,py);g.rotate(angle);
        g.beginPath();g.moveTo(0,-r);g.lineTo(wide*.46,-.4*r);g.lineTo(.52*wide,.2*r);
        g.lineTo(-.15*wide,r);g.lineTo(-.24*wide,r*.27);g.lineTo(-.5*wide,r*.05);
        g.closePath();g.fill();g.restore();
      }
    }
  }
  return paper;
}
const sky=pipeline(quadVertex,skyFragment);
const hills=pipeline(hillVertex,hillFragment);
const meadow=pipeline(meadowVertex,meadowFragment);
const flat=grid(1,1), terrainMesh=grid(334,290);
const flier=createFlier(gl,pipeline);
const wake=createWake(gl,pipeline,flat);
const noise=new Uint8Array(256*256*4);
for(let i=0;i<noise.length;i++) noise[i]=Math.floor(random()*256);
texture(0,noise);
texture(4,paintedTexture());
texture(3,buildAtlas(random),false);
function resize(){
  const scale=Math.min(window.devicePixelRatio||1,2160/innerHeight,3840/innerWidth);
  canvas.width=Math.round(innerWidth*scale);
  canvas.height=Math.round(innerHeight*scale);
  gl.viewport(0,0,canvas.width,canvas.height);
  wake.resize();
}
function viewAt(t){
  // Integrate the speed boost over each dive. Position and velocity stay
  // continuous at the period boundary, even during an all-day session.
  const cycle=movieLoop?loopSeconds:15.6, lap=Math.floor(t/cycle), local=t-lap*cycle;
  if(movieLoop)t=local;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  const ease=x=>{x=clamp(x);return x*x*x*(10+x*(6*x-15))};
  const u=clamp((local-4.45)/3.7);
  const up=smooth((local-1.65)/2.95);
  const glide=up*(1-ease(u));
  const dive=Math.sin(Math.PI*u)**2;
  const recovery=smooth((local-7.0)/1.1)*(1-smooth((local-8.1)/1.85));
  const roll=4*Math.PI*ease(u);
  // Match both the value and velocity of each secondary motion at the cut.
  const blend=movieLoop?ease((t-2)/7.6):0;
  function oscillate(frequency,offset=0){
    const angle=t*frequency+offset;
    const current=Math.sin(angle);
    return movieLoop?current+blend*(Math.sin(angle-loopSeconds*frequency)-current):current;
  }
  const cruise=movieLoop?2*Math.PI/loopSeconds:.54;
  const distanceBoost=(movieLoop?0:lap)+u-Math.sin(2*Math.PI*u)/(2*Math.PI);
  const travel=t*20.6+3.2*Math.sin(t*cruise)+30.5*distanceBoost;
  const phases=frequencies.map((frequency,i)=>travel*frequency+offsets[i]);
  const wave=(i,z=0)=>Math.sin(phases[i]+frequencies[i]*z);
  const trail=z=>5.8*wave(0,z)+10.5*wave(1,z)+2.1*wave(2,z);
  const crest=z=>1.7*wave(3,z)+3.1*wave(4,z)+.44*wave(5,z);
  const sway=oscillate(.463,1.2)*.39+oscillate(.81)*.18;
  const heading=Math.atan((trail(31)-trail(-4))/35)*.45+.155+.029*oscillate(.291)+.137*glide;
  const bank=.391+.042*oscillate(.49,.23)+.031*oscillate(.88)+.015*wave(0)-.122*glide+.08*dive-.067*recovery;
  const cameraPitch=.309+.014*oscillate(.65)-.35*(crest(17)-crest(-5))/22+.041*glide+.196*dive-.066*recovery;
  const height=3.17+.16*oscillate(.89)+.17*oscillate(.306,.34)+11.8*glide-.19*recovery;
  const heat=smooth((local-4.54)/1.16)*(1-smooth((local-6.99)/1.32));
  const data={roll,dive,glide,recovery,heat,
    aspect:canvas.width/canvas.height,travel:travel%4096,clockTime:t%628.318530717959,
    phase:new Float32Array(phases.flatMap(a=>[Math.sin(a),Math.cos(a)])),
    cells:new Float32Array(rowLengths.flatMap((length,index)=>{
      const row=movieLoop?travel*rowsPerLoop[index]/loopDistance:travel/length;
      return [Math.floor(row)%8388608,row%1];
    })),
    scroll:new Float32Array(scales.flatMap((s,i)=>[0,(travel*s)%(i<3?256:(i===3?50:i===4?100:1))])),
    bank,cameraPitch,heading,cameraX:trail(0)+.82+sway+glide*8.,cameraHeight:crest(0)+height,clearance:height,
    rollBody:.087*oscillate(.87)+.052*oscillate(1.447,.4)+.11*recovery,
    lift:.010*oscillate(1.79,.53)+.009*oscillate(.743)+.042*glide-.06*dive+.024*recovery,
    drift:.024*oscillate(.487)+.014*oscillate(.947,.45)+.095*dive,
    beat:oscillate(2.12,.36),wing:oscillate(1.237,.4),
    look:Math.pow(.5+.5*oscillate(.448,Math.PI/2+.65*oscillate(.23)),6),
    pitch:.77+.03*oscillate(.747,.8)-.127*glide+.12*dive,
    yaw:.095+.056*oscillate(.464)+.047*oscillate(.815,.7),
    stride:oscillate(1.504,.936),breeze:oscillate(9.56),cloudDrift:oscillate(.038)
  };
  return data;
}
function render(t){
  const data=viewAt(t);
  flier.projectShadow(data);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
  sky(data,flat);
  gl.enable(gl.DEPTH_TEST);
  hills(data,terrainMesh);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  meadow(data,flat,8970);
  gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  gl.disable(gl.BLEND);
  wake.render(t,data);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  flier.draw(data);
}
const sample=new URLSearchParams(location.search).get('frame');
let elapsed=Number.isFinite(Number(sample))?Number(sample):0;
let previous=0, paused=false, animationId=0;
function syncPlayback(){
  cancelAnimationFrame(animationId);
  previous=0;
  if(!paused && !document.hidden && sample===null && document.body.dataset.loaded){
    animationId=requestAnimationFrame(update);
  }
}
function livelyWallpaperPlaybackChanged(data){
  const playback=typeof data==='string'?JSON.parse(data):data;
  paused=(playback?.IsPaused ?? playback?.State)===true;
  syncPlayback();
}
function update(now){
  animationId=requestAnimationFrame(update);
  if(!movieLoop&&previous&&now-previous<11.8)return;
  if(previous)elapsed+=Math.min((now-previous)*.001,.08);
  previous=now;
  render(elapsed);
}
canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
canvas.addEventListener('webglcontextrestored',()=>location.reload());
loadImage(textures.horizon).then(mountains=>{
  texture(1,mountains,false);
  resize();
  render(elapsed);
  window.addEventListener('resize',()=>{ resize(); render(elapsed); });
  document.addEventListener('visibilitychange',syncPlayback);
  document.body.dataset.loaded='true';
  syncPlayback();
});
