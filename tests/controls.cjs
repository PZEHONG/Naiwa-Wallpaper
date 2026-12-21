'use strict';
const assert=require('node:assert/strict');
const {Pilot,stunt}=require('../wallpaper/controls.js');
const p=new Pilot();
for(const t of [0,1,5,10,12,20,86400]){
  const idle=stunt(t-p.started);
  assert.equal(idle.folded+idle.laugh+idle.dive+idle.heat,0);
  assert(Object.values(idle).every(Number.isFinite));
  assert.equal(p.step(t,.016),false);
}
p.move(.3,.2,0,0);
p.move(.3,.9,120,.12);
assert.equal(p.pointer,null);
p.follow=true;
p.move(.3,.2,500,0);
p.move(.3,.8,1000,.5);
assert.equal(p.started,-Infinity);
for(let i=0;i<90;i++)p.step(i/60,1/60);
assert(Math.abs(p.x+.2)<.001&&Math.abs(p.y-.3)<.001);
p.move(.5,.1,2000,2);
p.move(.52,.7,2200,2.2);
assert.equal(p.started,2.2);
assert.equal(p.dive(2.3),false);
let plays=0;
for(let i=0;i<360;i++){
  const age=i/60,pose=stunt(age);
  if(p.step(p.started+age,1/60))plays++;
  assert(Object.values(pose).every(Number.isFinite));
  assert(pose.press>=0&&pose.press<=1);
  if(age>1&&age<3)assert.equal(pose.folded,1);
  if(age>=5.2)assert.equal(pose.laugh+pose.dive+pose.heat+pose.glide+pose.recovery,0);
}
assert.equal(plays,1);
p.paused=true;
assert.equal(p.dive(10),false);
p.paused=false;
p.muted=true;
assert(p.dive(10));
assert.equal(p.step(11,.016),false);
assert.equal(stunt(1).folded,1);
console.log('PASS idle, steering, downward flick, cooldown, one-shot audio, mute, pause and recovery');
