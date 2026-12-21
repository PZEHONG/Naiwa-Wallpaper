'use strict';

// Coordinates are normalized to the primary screen. Only a deliberate downward
// flick in follow mode triggers the stunt. Ordinary steering is silent.
class Pilot {
  constructor(){
    this.follow=false;
    this.muted=false;
    this.paused=false;
    this.x=this.y=this.vx=this.vy=this.weight=0;
    this.pointer=null;
    this.history=[];
    this.started=-Infinity;
    this.soundPlayed=false;
    this.distance=0;
  }
  dive(t){
    if(this.paused||t-this.started<5.2)return false;
    this.started=t;
    this.soundPlayed=false;
    this.history.length=0;
    return true;
  }
  move(x,y,now,t){
    if(this.paused||!this.follow)return;
    this.pointer={x,y};
    this.history=this.history.filter(p=>now-p.now<=320);
    if(this.history.some(p=>y-p.y>.31&&Math.abs(x-p.x)<.28))this.dive(t);
    this.history.push({x,y,now});
  }
  step(t,dt){
    const age=t-this.started;
    const trigger=!this.soundPlayed&&age>=.65&&age<3.65;
    if(trigger)this.soundPlayed=true;
    const target=this.follow&&this.pointer;
    this.weight+=((target?1:0)-this.weight)*(1-Math.exp(-5*dt));
    // Critically damped pursuit, integrated analytically for slow GPUs.
    for(const axis of ['x','y']){
      const dest=target?target[axis]-.5:0;
      const k=target?8:3.8, decay=Math.exp(-k*dt);
      const delta=this[axis]-dest, v='v'+axis;
      const impulse=this[v]+k*delta;
      this[axis]=dest+(delta+impulse*dt)*decay;
      this[v]=(this[v]-k*impulse*dt)*decay;
    }
    this.distance+=dt*13*bell(age,.38,2.9,4.25);
    return trigger&&!this.muted;
  }
}
function smooth(x){
  x=Math.min(1,Math.max(0,x));
  return x*x*(3-2*x);
}
function bell(t,start,peak,end){
  return smooth((t-start)/(peak-start))*(1-smooth((t-peak)/(end-peak)));
}
function stunt(age){
  age=Math.min(5.2,age);
  const face=smooth((age-.15)/.68), turnBack=smooth((age-3.49)/.8);
  const laugh=face-turnBack;
  // Syllable peaks in the bundled clip, in seconds on the action timeline.
  const beats=[.76,1.01,1.19,1.33,1.52,1.67,1.89,2.08,2.26,2.47,2.68,2.89,3.02];
  let pulse=0;
  for(const peak of beats)pulse=Math.max(pulse,bell(age,peak-.09,peak,peak+.145));
  return {
    laugh, press:laugh*(.18+.77*pulse), folded:age>=.49&&age<3.89?1:0,
    roll:Math.PI*(face+turnBack), dive:bell(age,.46,2.85,4.33),
    glide:bell(age,0,.78,3.78), recovery:bell(age,3.4,4.16,5.2),
    heat:bell(age,.05,.52,1.05)+bell(age,3.44,4.04,5.1),
    bob:laugh*(pulse-.5)
  };
}
if(typeof module!=='undefined')module.exports={Pilot,stunt};
