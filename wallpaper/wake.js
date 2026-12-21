'use strict';

// Sample the previous hand and foot positions, in units of the viewport height.
// Release each particle into the slipstream instead of rotating it with the mesh.
function jointOnScreen(d, joint) {
  const side=(joint&1)?1:-1, hand=joint<2;
  let x=side*(hand?2.79:.65),y=hand?2.94:.125,z=hand?.17:.08;
  function turn(a,b,r){return [Math.cos(r)*a-Math.sin(r)*b,Math.sin(r)*a+Math.cos(r)*b]}
  if(hand&&d.folded){
    x=.56*side;y=2.69;z=1.32-.08*d.press;
  }else if(hand){
    const sweep=side*(.100+.054*d.wing-.49*d.dive+.043*d.beat+.09*d.recovery);
    const rise=side*(.025+.081*d.beat-.18*d.dive)+.068*d.stride;
    x-=side*.97; y-=3.25;
    [x,y]=turn(x,y,sweep); [x,z]=turn(x,z,rise);
    x+=side*.97; y+=3.25;
  }else{
    const kick=side*(-.275+.13*d.stride)+.063*d.beat-.06+d.folded*(.29*side+.36*d.bob);
    [y,z]=turn(y-1.26,z,kick);
    [x,y]=turn(x-.64*side,y-.09,side*(.041+.058*d.wing));
    x+=.64*side;y+=1.35;
  }
  y-=2.527;
  [x,z]=turn(x,z,d.bodyTwist);
  [y,z]=turn(y,z,d.bodyLean);
  [x,y]=turn(x,y,d.bodyTilt-.91*d.bank);
  const s=d.bodyScale/(1-.055*z);
  return [d.center[0]+s*x,d.center[1]+s*y];
}

const sweepFragment=`
uniform sampler2D frameColor;
in vec2 uv;
out vec4 color;
void main(){
  vec2 p=unroll(uv);
  float nearGround=smoothstep(.01,.48,-p.y+.042-.034*p.x);
  float stretch=nearGround*(.060+.049*dive)*(1.-.68*glide);
  vec2 delta=(uv-vec2(.49+.115*heading,.54))*(stretch+.012*dive);
  vec3 result=texture(frameColor,uv).rgb;
  if(dot(delta,delta)>.0000004){
    float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
    vec3 sum=vec3(0.);
    for(int j=0;j<12;j++){
      float k=(float(j)-5.5+offset)/12.;
      sum+=texture(frameColor,uv+delta*k).rgb;
    }
    result=mix(result,sum/12.,.86+.10*dive);
  }
  color=vec4(result,1.);
}
`;

const wakeCommon=`
uniform vec2 tracks[152];
uniform float heat;
vec2 trail(int id,float t) {
  float s=clamp(t,0.,1.)*37.;
  int i=min(36,int(s))+id*38;
  return mix(tracks[i],tracks[i+1],fract(s)*(s<37.?1.:0.)+step(37.,s));
}
float hash1(float a) {return fract(sin(a*73.37+41.73)*16343.123);}
`;

const fireVertex=wakeCommon+`
in vec2 a;
out vec2 coord;
out float opacity;
void main(){
  int id=gl_InstanceID%4;
  float age=a.y;
  float seed=float(gl_InstanceID);
  float t=age*(id<2?.87:.63);
  vec2 p=trail(id,t);
  vec2 v=normalize(trail(id,t+.004)-trail(id,t-.004)+vec2(1e-6));
  vec2 r=vec2(-v.y,v.x);
  float distanceToCore=2.*a.x-1.;
  float fade=1.-age;
  float spinOff=sin(t*25.+seed*2.71-clockTime*7.4)*.0045*age;
  float w=(id<2?.025:.019)*(.16+.84*fade)*(.67+.33*heat);
  p+=r*(distanceToCore*w+spinOff);
  coord=vec2(distanceToCore,age);
  opacity=(id<2?1.:.82)*heat*pow(fade,1.37);
  gl_Position=vec4(2.*p/vec2(aspect,1.),0.,1.);
}
`;
const fireFragment=`
in vec2 coord;
in float opacity;
out vec4 color;
void main(){
  float r=abs(coord.x);
  float core=exp(-r*r*235.);
  float halo=exp(-r*r*4.8);
  vec3 rgb=vec3(1.,.279,.023)*halo*.59+vec3(1.06,.85,.307)*core;
  color=vec4(rgb*opacity,(.35*halo+.54*core)*opacity);
}
`;
const emberVertex=wakeCommon+`
in vec2 a;
out vec2 coord;
out float opacity;
out float cold;
void main(){
  int id=gl_InstanceID%4;
  float i=float(gl_InstanceID)+.71;
  float k=hash1(i),h=hash1(i+3.7),q=hash1(i+8.2),b=hash1(i+4.5);
  float t=fract(clockTime*(1.02+.43*h)+k);
  float age=t*(.39+.60*b);
  vec2 p=trail(id,age);
  float swirl=6.283185*h+t*1.9;
  p+=vec2(cos(swirl),sin(swirl))*(.016+.229*age)*(.19+.81*q);
  p.y-=.09*age*age;
  vec2 d=normalize(vec2(-.91+.42*h,-.37-.59*b)+.36*vec2(cos(swirl),sin(swirl)));
  vec2 n=vec2(-d.y,d.x);
  vec2 c=a*2.-1.;
  float size=(.0015+.0042*pow(k,3.))*(1.-.52*t);
  float speed=.002+.022*b*b;
  p+=d*c.x*speed+n*c.y*size;
  coord=c;
  cold=age*.78+.18*h;
  opacity=heat*(.58+.42*q)*smoothstep(.0,.05,t)*(1.-smoothstep(.31,1.,t));
  gl_Position=vec4(2.*p/vec2(aspect,1.),0.,1.);
}
`;
const emberFragment=`
in vec2 coord;
in float opacity;
in float cold;
out vec4 color;
void main(){
  float d=dot(coord,coord);
  float core=exp(-d*7.);
  float halo=exp(-d*2.9);
  vec3 rgb=mix(vec3(1.65,1.12,.39),vec3(1.2,.25,.031),cold);
  color=vec4((rgb*core+vec3(.85,.145,.005)*halo*.62)*opacity,(.64*core+.23*halo)*opacity);
}
`;
function createWake(gl,pipeline,flat){
  const blur=pipeline(quadVertex,sweepFragment);
  const tails=pipeline(fireVertex,fireFragment);
  const sparks=pipeline(emberVertex,emberFragment);
  const tape=grid(1,74),tracks=new Float32Array(304);
  // Record actual input-driven poses. Re-evaluating the flight path would
  // incorrectly apply today's pointer position to every older spark.
  const history=[];
  const surface=gl.createTexture();
  gl.activeTexture(gl.TEXTURE6);
  gl.bindTexture(gl.TEXTURE_2D,surface);
  for(const edge of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,edge,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  return {
    resize(){
      history.length=0;
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D,surface);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,canvas.width,canvas.height,0,gl.RGB,gl.UNSIGNED_BYTE,null);
    },
    render(t,data){
      gl.disable(gl.DEPTH_TEST);
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D,surface);
      gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,canvas.width,canvas.height);
      blur(data,flat);
      if(history.length&&history[0].time>=t)history.shift();
      history.unshift({time:t,joints:[0,1,2,3].map(id=>jointOnScreen(data,id))});
      while(history.length>2&&history[history.length-2].time<t-.83)history.pop();
      if(data.heat>.001){
        let index=0;
        for(let j=0;j<38;j++){
          const a=j/37,time=t-a*.83;
          while(index+1<history.length&&history[index+1].time>time)index++;
          const current=history[index],last=history[index+1]||current;
          const f=last===current?0:(current.time-time)/(current.time-last.time);
          for(let id=0;id<4;id++){
            const [x0,y0]=current.joints[id], [x1,y1]=last.joints[id];
            const x=x0+(x1-x0)*f,y=y0+(y1-y0)*f;
            const k=2*(id*38+j);
            tracks[k]=x-a*(.55+.32*data.dive);
            tracks[k+1]=y-a*(.44+.13*data.dive)-.073*a*a;
          }
        }
        data.tracks=tracks;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        tails(data,tape,4);
        sparks(data,flat,344);
        gl.disable(gl.BLEND);
      }
      gl.enable(gl.DEPTH_TEST);
    }
  };
}
