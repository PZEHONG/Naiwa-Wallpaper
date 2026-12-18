'use strict';
// Paint the foliage atlas once. Each clump picks a lighting value and an individual silhouette.
function buildAtlas(rand){
  const atlas=document.createElement('canvas');
  const size=384;
  atlas.width=size*4;atlas.height=size*2;
  const g=atlas.getContext('2d');
  function stroke(x,y,w,h,angle,color){
    g.save();g.translate(x,y);g.rotate(angle);g.fillStyle=color;
    g.beginPath();g.moveTo(-w,.1*h);
    g.lineTo(-w*.41,-h*.79);g.lineTo(w*.25,-h);g.lineTo(w,-.13*h);
    g.lineTo(w*.58,h*.51);g.lineTo(w*.22,h);g.lineTo(-w*.75,h*.61);
    g.closePath();g.fill();g.restore();
  }
  function branch(x,y,u,v,width,color){
    g.strokeStyle=color;g.lineWidth=width;
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  const shade=['#102f30','#183c38','#235039','#36683c','#50843f','#73a349','#9ebc57','#c4d871'];
  for(let species=0;species<8;species++){
    g.save();g.translate(species%4*size,Math.floor(species/4)*size);
    g.beginPath();g.rect(2,2,size-4,size-4);g.clip();
    if(species<4){
      const bush=species===3,pine=species===2;
      const center=bush?257:159, radius=bush?107:128;
      const trunk=188+rand()*14;
      branch(193,384,trunk,center-36,bush?8:14,'#213a31');
      branch(189,384,trunk-4,center-36,3,'#596344');
      const knots=[];
      for(let k=0;k<(pine?74:58);k++){
        const a=rand()*Math.PI*2,r=Math.sqrt(rand());
        let x=192+Math.cos(a)*r*(bush?144:119);
        let y=center+Math.sin(a)*r*radius;
        let scale=25+rand()*22;
        if(pine){
          y=36+rand()*289;
          x=192+(rand()-.5)*(y*.56);
          scale=12+y*.068;
        }
        knots.push({x,y,scale});
        if(k%3===0)branch(trunk,Math.min(370,y+85),x,y,4,'#243e32');
      }
      knots.sort((a,b)=>b.y-a.y);
      for(const {x,y,scale} of knots){
        let light=Math.max(0,Math.min(4,Math.floor(1.5+(center-y)*.013+(x-192)*.007+rand()*1.9)));
        if(pine)light=Math.max(0,light-1);
        stroke(x,y,scale*1.14,scale,-.07,shade[light]);
        for(let i=0;i<37;i++){
          const a=rand()*Math.PI*2,r=Math.sqrt(rand())*scale;
          let dx=Math.cos(a)*r,dy=Math.sin(a)*r;
          let level=Math.min(7,Math.max(0,light+Math.floor(rand()*1.8+(dx*.53-dy)/scale*1.68)));
          const w=(.06+rand()*.34)*scale;
          stroke(x+dx,y+dy,w,w*(.42+rand()*.6),rand()*.8-.7,shade[level]);
        }
      }
    }else{
      const blooms=species!==4;
      const petal=species===5?'#fcfff7':species===6?'#c8e6ff':'#ffda79';
      for(let k=0;k<54;k++){
        const x=42+rand()*282,h=22+rand()*148;
        const dx=rand()*94-21;
        g.fillStyle=['#719934','#91b33d','#aec851','#cadd6c','#64913b'][k%5];
        g.beginPath();g.moveTo(x-4,384);g.quadraticCurveTo(x-8,384-h*.52,x+dx,384-h);
        g.quadraticCurveTo(x+12,384-h*.52,x+6,384);g.fill();
      }
      if(blooms)for(let k=0;k<8;k++){
        const base=44+rand()*244, height=120+rand()*189;
        const x=base+rand()*71-9,y=384-height;
        branch(base,384,x,y,2.6,'#668d35');
        const scale=13+rand()*15;
        for(let j=0;j<5;j++){
          const a=j*2*Math.PI/5;
          stroke(x+Math.cos(a)*scale*.65,y+Math.sin(a)*scale*.47,scale*.74,scale*.45,a,petal);
        }
        stroke(x,y,scale*.34,scale*.23,0,'#ffcf53');
      }
    }
    g.restore();
  }
  return atlas;
}

const meadowVertex=`
in vec2 a;
out vec2 atlasUV;
out vec3 tint;
out float distanceFog;
out float fade;
out vec2 groundXZ;
uint hash(uint v){
  v^=v>>16;v*=0x7feb352du;v^=v>>15;v*=0x846ca68bu;v^=v>>16;
  return v;
}
float rnd(uint i){return float(hash(i)&0x00ffffffu)/16777216.;}
void main(){
  int idx=gl_InstanceID;
  int kind=idx<4100?0:(idx<6450?1:2);
  int perRow=kind==0?41:(kind==1?25:28);
  int id=idx-(kind==0?0:kind==1?4100:6450);
  int row=id/perRow;
  vec2 cell=cells[kind];
  float len=kind==0?.56:(kind==1?1.48:3.35);
  int worldRow=int(cell.x)+row;
  if(movieLoop){
    int count=ivec3(${rowsPerLoop.join(',')})[kind];
    worldRow=worldRow%count;
    len=loopDistance/float(count);
  }
  uint seed=hash(uint(worldRow)*317u+uint(id%perRow)*7079u+uint(kind)*104729u);
  float z=(float(row)-cell.y+rnd(seed))*len;
  float side=rnd(seed+1u);
  float x=kind==0?(side-.5)*27.:kind==1?(side-.5)*66.:(side-.5)*217.;
  vec2 p=vec2(x+trail(z),z);
  float dist=length(vec2(p.x-cameraX,z));
  float clump=terrainNoise(p,2,.054).b;
  float density=terrainNoise(p,1,.021).r;
  float variant=rnd(seed+2u);
  float sizeRand=rnd(seed+3u);
  bool shortGrass=kind==0;
  float visibility=shortGrass?1.-smoothstep(34.,52.,dist):kind==1?1.-smoothstep(92.,135.,dist):1.-smoothstep(220.,300.,dist);
  if(!shortGrass){
    visibility*=smoothstep(kind==1?5.8:16.,kind==1?9.4:26.,abs(x));
    if(density<.29&&variant>.42)visibility=0.;
    if(kind==2&&abs(p.x-stream(z)*.76)<5.)visibility=0.;
  }
  if(z<.2||visibility<.005||abs(p.x-cameraX-z*heading)>z*3.9+10.){
    gl_Position=vec4(3.,3.,3.,1.);return;
  }
  float species=0.,ht=1.,width=1.;
  if(shortGrass){
    species=variant<.84-clump*.53?4.:variant<.83?5.:variant<.97?6.:7.;
    ht=(.18+.323*sizeRand)*(.82+clump*.66);
    width=ht*(1.45+.7*variant);
  }else if(kind==1){
    species=variant<.7?3.:variant<.85?0.:1.;
    ht=(.62+1.9*sizeRand)*(species==3.?.75:1.22);
    width=ht*(species==3.?1.68:1.05);
  }else{
    species=variant<.31?2.:variant<.77?1.:0.;
    ht=2.3+5.3*sizeRand;
    width=ht*(species==2.?.85:1.08);
  }
  float alt=terrain(p);
  float sx=a.x-.5, sy=a.y;
  float windPhase=movieLoop?clockTime*3.141592654:clockTime*3.;
  float sway=shortGrass?.085*sin(windPhase+float(seed%50u)):.012*breeze;
  vec3 point=relativePoint(p,alt);
  vec2 right=normalize(vec2(point.z,-point.x));
  point.xz+=right*width*(sx+sway*sy*sy);
  point.y+=ht*(sy-(shortGrass?.035:.09));
  groundXZ=point.xz+vec2(cameraX,0.)-vec2(.46,.48)*ht*sy;
  gl_Position=project(point);
  vec2 cellUV=vec2(mod(species,4.),floor(species/4.));
  atlasUV=(cellUV+mix(vec2(.006),vec2(.994),vec2(rnd(seed+4u)>.5?a.x:1.-a.x,1.-sy)))/vec2(4.,2.);
  tint=mix(vec3(.57,.77,.81),vec3(1.14,1.14,.96),density*.67+sizeRand*.33);
  if(shortGrass)tint=vec3(.93,1.,1.)*(.88+.18*sizeRand);
  distanceFog=1.-exp(-dist*.005);
  fade=visibility;
}
`;
const meadowFragment=`
in vec2 atlasUV;
in vec3 tint;
in float distanceFog;
in float fade;
in vec2 groundXZ;
out vec4 color;
void main(){
  vec4 pixel=texture(foliage,atlasUV);
  float alpha=pixel.a*fade;
  if(alpha<.12)discard;
  vec3 rgb=mix(pixel.rgb*tint*flierShade(groundXZ),vec3(.165,.368,.442),distanceFog);
  color=vec4(rgb,alpha);
}
`;
