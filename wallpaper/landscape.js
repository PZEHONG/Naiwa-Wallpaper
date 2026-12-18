'use strict';
// The offline movie travels 206 m at cruise speed plus 30.5 m in the dive.
const movieLoop = document.documentElement.hasAttribute('data-loop') ||
  new URLSearchParams(location.search).has('loop');
const loopSeconds = 10;
const loopDistance = 20.6 * loopSeconds + 30.5;
const rowLengths = [.56, 1.48, 3.35];
const rowsPerLoop = rowLengths.map(length => Math.round(loopDistance / length));
const waveNumber = 2 * Math.PI / loopDistance;
const globals = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D noiseMap, horizon, castShadow, foliage, paint;
uniform float aspect, travel, clockTime, bank, cameraPitch, heading, cameraX, cameraHeight, clearance;
uniform float rollBody, lift, drift, beat, wing, breeze, look, stride, cloudDrift, pitch, yaw;
uniform float roll, dive, glide, recovery;
uniform vec2 cells[3];
uniform vec2 scroll[9];
uniform vec2 phase[12];
const float focal=.87;
const float grade=.315;
const vec3 air=vec3(.48,.69,.823);
const bool movieLoop=${movieLoop};
const float loopDistance=${loopDistance.toFixed(6)};
mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float wave(int i,float z,float f){
  if(movieLoop) f=round(f*loopDistance/6.28318530718)*6.28318530718/loopDistance;
  return dot(phase[i],vec2(cos(z*f),sin(z*f)));
}
vec3 rotateView(vec3 p){
  p.xz=spin(heading)*p.xz;
  p.yz=spin(-cameraPitch)*p.yz;
  p.xy=spin(-bank)*p.xy;
  return p;
}
vec4 project(vec3 p){
  vec3 r=rotateView(p);
  return vec4(2.*focal*r.xy/vec2(aspect,1.),r.z*1.00013-.36,r.z);
}
vec2 unroll(vec2 uv){
  return spin(bank)*((uv-.5)*vec2(aspect,1.));
}
float sat(float a){return clamp(a,0.,1.);}
vec4 noiseAt(vec2 p){return textureLod(noiseMap,(p+.5)/256.,0.);}
vec4 terrainNoise(vec2 p,int i,float scale){
  if(!movieLoop) return noiseAt(p*scale+scroll[i]);
  // Blend noise samples in world space so the ground stays fixed as it passes.
  float z=mod(p.y+travel,loopDistance);
  float weight=smoothstep(.18,.88,z/loopDistance);
  return mix(noiseAt(vec2(p.x,z)*scale),
             noiseAt(vec2(p.x,z-loopDistance)*scale),weight);
}
vec2 paintUV(vec2 p,int i,float base,vec2 stretch){
  if(!movieLoop) return (p*base+scroll[i])*stretch;
  vec2 scale=base*stretch;
  scale.y=round(scale.y*loopDistance)/loopDistance;
  return (p+vec2(0.,travel))*scale;
}
float trail(float z){
  return 5.8*wave(0,z,.0207)+10.5*wave(1,z,.00911)+2.1*wave(2,z,.0381);
}
float crest(float z){
  return 1.7*wave(3,z,.0417)+3.1*wave(4,z,.01963)+.44*wave(5,z,.0837);
}
float stream(float z){
  return 133.+33.*wave(6,z,.00951)+16.*wave(7,z,.0264)+6.*wave(8,z,.0521);
}
float valleyLevel(float z){return -29.-6.*wave(9,z,.01077);}
float terrain(vec2 p){
  float z=p.y;
  float x=p.x-trail(z);
  float r=stream(z)*.76, valley=valleyLevel(z);
  vec4 large=terrainNoise(p,0,.00625);
  vec4 medium=terrainNoise(p,1,.021);
  vec4 ridge=terrainNoise(p,2,.054);
  float flank=smoothstep(2.,22.,abs(x));
  float meadow=crest(z)-.068*x+.32*(ridge.r-.5)+.53*(medium.b-.5);
  float rim=8.+6.*wave(10,z,.0355)+2.*wave(11,z,.081);
  float falloff=smoothstep(rim-8.,r*.65,x);
  float leftSlope=max(0.,-x-7.);
  float spur=leftSlope*(.12+.42*large.g)+flank*(medium.r-.51)*min(14.,.38*leftSlope);
  meadow+=spur+(.5-large.g)*3.1*flank+flank*(ridge.b-.5)*.84;
  float rock=(large.r-.46)*49.+(medium.g-.42)*12.+(ridge.g-.5)*2.4;
  float bed=valley+min(1.,abs(p.x-r)*.012)*rock;
  float farSide=max(0.,p.x-r-7.);
  float hills=farSide*(.23+large.b*.42)+smoothstep(0.,44.,farSide)*(14.*(medium.g-.5)+3.1*(ridge.g-.45));
  float ground=mix(meadow,bed,falloff)+hills;
  float cut=abs(p.x-r);
  ground=mix(valley-.32,ground,smoothstep(1.1,10.,cut));
  float ceiling=14.+large.r*32.+medium.g*7.+ridge.r*2.;
  ground=min(ground,mix(ceiling,14.,smoothstep(320.,880.,z)));
  return ground-grade*z;
}
vec3 relativePoint(vec2 xz,float altitude){
  return vec3(xz.x-cameraX,altitude-cameraHeight,xz.y);
}
// Project the moving silhouette across the ground and the individual blades of grass.
vec3 flierShade(vec2 xz){
  if(xz.y>12. || clearance>=12.)return vec3(1.);
  float altitude=max(0.,clearance-1.7);
  vec2 ground=xz-vec2(cameraX-1.35+drift*3.,5.15)+altitude*vec2(.12,.11);
  vec2 shadeUV=spin(-.20)*ground/3.46+.5;
  float penumbra=2.75+.29*altitude;
  float shade=textureLod(castShadow,shadeUV,penumbra).r;
  return mix(vec3(1.),vec3(.33,.48,.48),shade*(1.-smoothstep(3.8,12.,clearance)));
}
vec3 panorama(vec3 direction) {
  float az=atan(direction.x,direction.z);
  float elevation=atan(direction.y,max(.015,direction.z));
  float above=smoothstep(-.02,.27,elevation);
  vec2 st=vec2(.477+.497*az+.014*cloudDrift*above,.622-elevation*1.09);
  if(st.x>.92)st.x=.92+.075*(1.-exp(-13.333*(st.x-.92)));
  if(st.x<.08)st.x=.08-.075*(1.-exp(-13.333*(.08-st.x)));
  vec2 texCoord=vec2(st.x,clamp(st.y,.015,.992));
  vec3 sky=textureLod(horizon,texCoord,0.).rgb;
  vec3 blue=mix(vec3(.21,.55,.819),vec3(.092,.374,.675),sat(elevation));
  sky=mix(sky,blue,1.-smoothstep(.025,.24,st.y));
  sky=mix(sky,vec3(.158,.328,.405),smoothstep(.743,.963,st.y));
  float sun=pow(sat(dot(normalize(direction),normalize(vec3(-.35,.51,.9)))),14.);
  return sky+sun*vec3(.081,.064,.032);
}
`;

const quadVertex = `
in vec2 a;
out vec2 uv;
void main(){uv=a;gl_Position=vec4(a*2.-1.,.99998,1.);}
`;
const skyFragment = `
in vec2 uv;
out vec4 color;
void main(){
  vec2 plane=unroll(uv);
  vec3 d=vec3(plane,focal);
  d.yz=spin(cameraPitch)*d.yz;
  d.xz=spin(-heading)*d.xz;
  color=vec4(panorama(d),1.);
}
`;

const hillVertex = `
in vec2 a;
out vec3 position;
out vec3 land;
void main(){
  float z=.43*exp(a.y*8.22);
  float x=2.*a.x-1.;
  float spread=x*(1.53+pow(abs(x),6.)*5.60);
  vec2 p=vec2(cameraX+spread*(z+4.0)+z*heading,z);
  float alt=terrain(p);
  position=relativePoint(p,alt);
  land=vec3(p.x,z,alt+z*grade);
  gl_Position=project(position);
}
`;
const hillFragment = `
in vec3 position;
in vec3 land;
out vec4 color;
vec3 tintDistance(vec3 rgb,float dist){
  vec3 mist=mix(vec3(.132,.359,.431),vec3(.262,.509,.683),smoothstep(80.,725.,dist));
  mist=mix(mist,air,smoothstep(500.,1850.,dist)*.70);
  float haze=1.-exp(-dist*.0027);
  return mix(rgb,mist,haze);
}
void main(){
  vec2 p=land.xy;
  float z=p.y, dist=length(position);
  float x=p.x-trail(z);
  vec3 normal=normalize(cross(dFdx(position),dFdy(position)));
  if(normal.y<0.)normal=-normal;
  vec4 macro=terrainNoise(p,0,.00625);
  vec4 mid=terrainNoise(p,1,.021);
  vec4 low=terrainNoise(p,2,.054);
  vec4 fleck=texture(paint,paintUV(p,3,.053,vec2(1.55,.78)));
  vec4 blades=texture(paint,paintUV(p,4,.192,vec2(1.9,.61)));
  vec4 marble=texture(paint,paintUV(p,5,.008,vec2(1.)));
  float grain=.65*(fleck.r-.5)+.40*(blades.r-.5)+.88*(marble.g-.5);
  float ndl=dot(normal,normalize(vec3(.61,.78,-.13)));
  float skyShade=mid.b*.25+macro.r*.38+macro.a*.28+low.g*.09;
  float light=smoothstep(.34,.61,skyShade+grain*.17);
  float textureLight=(low.r-.5)*.117+(mid.a-.5)*.16+(marble.r-.5)*.16;
  float sun=ndl+.10*grain+textureLight;
  float slope=smoothstep(.42,.84,sun);
  float rich=sat(.63+grain*.55+textureLight*2.+.22*(low.g-.5));
  vec3 grass=mix(vec3(.245,.468,.212),vec3(.668,.824,.297),rich);
  grass+=vec3(.108,.097,.042)*smoothstep(.51,.67,fleck.g+.19*low.r-.09);
  grass+=vec3(.068,.060,.004)*(blades.g-.4);
  vec3 shadow=mix(vec3(.086,.267,.226),vec3(.286,.541,.213),rich);
  grass=mix(shadow,grass,(.51+.49*light)*(.55+.45*slope));
  grass+=vec3(.063,.054,.023)*smoothstep(.41,.64,low.b+marble.b*.48-.25);
  float forest=smoothstep(10.,28.,abs(x)+7.*(mid.r-.5)+grain*2.);
  float grove=smoothstep(.29,.64,mid.r+grain*.22+(marble.g-.5)*.36+.14*(macro.b-.5));
  float riverDist=abs(p.x-stream(z)*.76);
  float mountain=forest*smoothstep(5.,24.,riverDist);
  vec3 rockShade=mix(vec3(.046,.143,.183),vec3(.148,.315,.278),sat(.50+grain*.47+textureLight));
  vec3 rockLight=mix(vec3(.159,.350,.238),vec3(.397,.570,.253),sat(.43+grain*.75+textureLight));
  vec3 wood=mix(rockShade,rockLight,smoothstep(.32,.71,sun)*(.39+.61*light));
  wood+=vec3(.027,.038,.020)*(marble.r+fleck.b-1.);
  float rock=smoothstep(.17,.45,1.-normal.y+grain*.15);
  wood=mix(wood,vec3(.175,.264,.249)+.12*grain+.085*slope,.68*rock);
  float pasture=smoothstep(.48,.83,macro.a+marble.b*.22+grain*.16)*(1.-grove);
  wood=mix(wood,grass*.9,pasture*.67);
  vec3 rgb=mix(grass,wood,mountain);
  float shoreWidth=1.87+1.09*low.g;
  float aa=max(.03,.55*fwidth(riverDist));
  float water=1.-smoothstep(shoreWidth-aa,shoreWidth+aa,riverDist);
  float sand=1.-smoothstep(shoreWidth+.21-aa,shoreWidth+.32+aa,riverDist);
  vec3 river=mix(vec3(.227,.637,.677),vec3(.788,.915,.901),.45+.45*marble.g);
  rgb=mix(rgb,vec3(.77,.747,.465),sand*.83);
  rgb=mix(rgb,river,water);
  float path=abs(p.x-stream(z)*.76+7.5+mid.g*4.5+low.r);
  rgb=mix(rgb,vec3(.887,.797,.53),.69*(1.-smoothstep(.10,.38+aa,path)));
  rgb*=flierShade(p);
  vec2 ridges=vec2(.79+.152*sin(.008*p.x+.002*z+phase[6].x*.13),.833+.143*sin(land.z*.019+z*.00056+.35*mid.g));
  vec3 cliff=texture(horizon,ridges).rgb;
  rgb=mix(rgb,cliff*(.72+.55*slope),smoothstep(36.,225.,dist)*mountain*.52);
  rgb=tintDistance(rgb,dist);
  rgb=mix(rgb,panorama(position),smoothstep(178.,520.,dist));
  color=vec4(rgb,1.);
}
`;
