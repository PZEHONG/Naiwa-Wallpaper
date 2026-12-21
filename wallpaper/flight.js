'use strict';
const canvas=document.getElementById('flight');
const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance'});
if(!gl) throw new Error('WebGL 2 is required for the landscape.');
const samplers=['noiseMap','horizon','castShadow','foliage','paint','lightDepth','frameColor'];
const frequencies=[.0207,.00911,.0381,.0417,.01963,.0837,.00951,.0264,.0521,.01077,.0355,.081];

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
const pilot=new Pilot();
function viewAt(t){
  const motion=stunt(t-pilot.started);
  const {dive,glide,recovery,laugh,bob,roll}=motion;
  const oscillate=(f,offset=0)=>Math.sin(t*f+offset);
  const travel=t*20.6+3.2*Math.sin(t*.54)+pilot.distance;
  const phases=frequencies.map((frequency,i)=>travel*frequency+offsets[i]);
  const wave=(i,z=0)=>Math.sin(phases[i]+frequencies[i]*z);
  const trail=z=>5.8*wave(0,z)+10.5*wave(1,z)+2.1*wave(2,z);
  const crest=z=>1.7*wave(3,z)+3.1*wave(4,z)+.44*wave(5,z);
  const sway=oscillate(.463,1.2)*.39+oscillate(.81)*.18;
  const heading=Math.atan((trail(31)-trail(-4))/35)*.45+.155+.029*oscillate(.291)+.137*glide;
  const bank=.391+.042*oscillate(.49,.23)+.031*oscillate(.88)+.015*wave(0)-.122*glide+.08*dive-.067*recovery;
  const cameraPitch=.309+.014*oscillate(.65)-.35*(crest(17)-crest(-5))/22+.041*glide+.196*dive-.066*recovery;
  const height=3.17+.16*oscillate(.89)+.17*oscillate(.306,.34)+11.8*glide-.19*recovery;
  const data={...motion,
    aspect:canvas.width/canvas.height,travel:travel%4096,clockTime:t%628.318530717959,
    phase:new Float32Array(phases.flatMap(a=>[Math.sin(a),Math.cos(a)])),
    cells:new Float32Array(rowLengths.flatMap(length=>{
      const row=travel/length;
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
  const {aspect,beat,wing}=data;
  const fit=Math.min(1,aspect*1.27)*(1-.19*pilot.weight*(1-laugh));
  const cruiseX=-.19*smooth((aspect-.74)/.88)+.092*Math.sin(.39*t)+.056*Math.sin(.73*t);
  const cruiseY=.046*Math.sin(.76*t)+.031*Math.sin(.34*t+.7);
  const steering=Math.max(-.45,Math.min(.45,pilot.vx*.23));
  data.bodyTwist=Math.PI+roll+(1-laugh)*(data.rollBody+.045*wing+steering)+laugh*.075*wing;
  data.bodyLean=(-.56-.035*beat-.109*dive+.067*recovery)*(1-laugh)+laugh*.06+.19*bob;
  data.bodyTilt=(-.267-data.yaw+.032*wing+.078*glide-.19*dive-steering)*(1-laugh)
    +laugh*(.91*bank+.09*Math.sin(t*6))+.064*bob;
  data.bodyScale=(.108+.002*beat-.008*glide-.009*dive+.004*recovery+.030*laugh+.005*bob)*fit;
  const bound=(v,m)=>Math.max(-m,Math.min(m,v));
  const mx=Math.max(.01,aspect*.5-.335*fit);
  const x=(cruiseX+data.drift*fit)*(1-.8*laugh)*(1-pilot.weight)+pilot.x*aspect*(1-.74*laugh);
  const y=cruiseY*(1-laugh)*(1-pilot.weight)+data.lift+.083*glide-.047*dive+.031*bob-pilot.y*.86*(1-.86*laugh);
  data.center=[bound(x,mx),bound(y,.5-(.336+.036*laugh)*fit)];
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
const params=new URLSearchParams(location.search);
const sample=params.get('frame');
let elapsed=Number.isFinite(Number(sample))?Number(sample):0;
if(params.has('dive'))pilot.started=0;
let previous=0,animationId=0,hintTimeout;
const host=window.chrome?.webview;
const hint=document.getElementById('hint');
const sound=new Audio('laugh.wav');
sound.volume=.46;
sound.preload='auto';
function showHint(text){
  hint.textContent=text;
  clearTimeout(hintTimeout);
  hintTimeout=setTimeout(()=>hint.textContent='',2800);
}
function syncPlayback(){
  cancelAnimationFrame(animationId);
  previous=0;
  if(!pilot.paused&&!document.hidden&&sample===null&&document.body.dataset.loaded){
    animationId=requestAnimationFrame(update);
    if(!pilot.muted&&pilot.soundPlayed&&elapsed-pilot.started<3.65)playLaugh();
  }else sound.pause();
}
function playLaugh(){
  sound.currentTime=Math.max(0,elapsed-pilot.started-.65);
  sound.play().catch(e=>{
    if(e.name!=='AbortError')showHint('声音未播放，请先点一下预览画面');
  });
}
function command(key){
  switch(key){
    case 'dive':pilot.dive(elapsed);break;
    case 'follow':
      pilot.follow=!pilot.follow;
      pilot.pointer=null;pilot.history.length=0;
      showHint(pilot.follow?'跟随鼠标 · 快速下划触发大笑':'自由飞行');break;
    case 'mute':
      pilot.muted=!pilot.muted;
      if(pilot.muted)sound.pause();
      showHint(pilot.muted?'已静音':'笑声已开启');break;
    case 'pause':
      pilot.paused=!pilot.paused;
      pilot.history.length=0;
      syncPlayback();
      showHint(pilot.paused?'飞行已暂停':'继续飞行');break;
  }
  host?.postMessage({follow:pilot.follow,muted:pilot.muted,paused:pilot.paused});
}
if(host)host.addEventListener('message',({data})=>{
  if(data.type==='pointer')pilot.move(data.x,data.y,performance.now(),elapsed);
  else if(data.type==='init'){
    pilot.muted=data.muted;pilot.follow=data.follow;
  }else command(data.type);
});
if(!params.has('desktop')){
  document.addEventListener('pointermove',e=>pilot.move(e.clientX/innerWidth,e.clientY/innerHeight,performance.now(),elapsed));
  document.addEventListener('click',()=>command('dive'));
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
    const action={KeyF:'follow',Space:'dive',KeyM:'mute',KeyP:'pause'}[e.code];
    if(action){e.preventDefault();command(action);}
  });
}
function update(now){
  animationId=requestAnimationFrame(update);
  if(previous&&now-previous<15)return;
  const dt=previous?Math.min((now-previous)*.001,.25):0;
  previous=now;
  elapsed+=dt;
  if(pilot.step(elapsed,dt))playLaugh();
  render(elapsed);
}
canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
canvas.addEventListener('webglcontextrestored',()=>location.reload());
loadImage(textures.horizon).then(mountains=>{
  texture(1,mountains,false);
  resize();
  render(elapsed);
  window.addEventListener('resize',()=>{ resize();render(elapsed); });
  document.addEventListener('visibilitychange',syncPlayback);
  document.body.dataset.loaded='true';
  if(!params.has('desktop')&&sample===null)showHint('F 跟随鼠标　空格 下坠大笑　M 静音　P 暂停');
  host?.postMessage('ready');
  syncPlayback();
});
