import { JSDOM } from 'jsdom';
import assert from 'node:assert/strict';
import { motionRig, durations } from '../white-dragon-coo/figure.js';

const dom = new JSDOM('<svg xmlns="http://www.w3.org/2000/svg"><g/></svg>');
const g = dom.window.document.querySelector('g');
const player = motionRig(Object.fromEntries(['idle','idle-blink','quarter','profile'].map(k=>[k,k+'.webp'])));
let t = 0;
const joint = name => g.querySelector('[data-j="'+name+'"]');
const transform = name => joint(name).getAttribute('transform').match(/-?\d+(?:\.\d+)?/g).map(Number);
const draw = (name,p,travel=null,facing=1,face='neutral') => player.draw(g,{},{
  t:t+=1/60,mode:travel?'walk':'idle',direct:{name,p},face,facing,look:[0,0],travel
});
const expectHand = (i,kind) => {
  const hands = joint('hand'+i).querySelectorAll('[data-j^="h-"][display="inline"] > [data-palm]');
  assert.equal(hands.length,1);
  assert.equal(hands[0].getAttribute('data-palm'),kind);
  const side={open:'palm',back:'back',point:'back',grip:'grip',curl:'edge'}[kind];
  assert.equal(hands[0].getAttribute('data-surface'),side);
};
for (const [name,left,right] of [['idle','back','back'],['greet','open','back'],['tea','grip','grip'],['peek','back','back']]) {
  for (let j=0;j<45;j++) draw(name,.35);
  expectHand(0,left);
  expectHand(1,right);
  if (name==='greet'||name==='peek') {
    const u=transform('hand0').at(-2);
    assert.equal(Math.sign(u),name==='peek'?-1:1,'raised thumb faces the wrong way');
  }
}
for(let i=0;i<45;i++)draw('idle',0,null,1,'thinking');
expectHand(0,'curl');
expectHand(1,'back');
assert(transform('hand0')[1]+90<transform('hand1')[1]);
const tip=[],base=[];
for(let i=0;i<180;i++){
  draw('idle',0);
  tip.push(transform('tail-tip')[0]);
  base.push(transform('tail')[0]);
}
const range=a=>Math.max(...a)-Math.min(...a);
assert(range(tip)>2&&range(base)>1.5&&range(tip.map((x,i)=>x-base[i]))>.9,'tail tip should follow the root independently');
assert(Math.abs(transform('shoe0')[1]-transform('shoe1')[1])<.1,'uneven resting heels');
// Project the index fingertip of the point gesture through its actual SVG transform.
let keys=0;
for (const facing of [1,-1]) {
  const contacts = [0,0], presses = [0,0];
  const last = [false,false];
  for(let j=0;j<60*durations.build;j++) {
    const p=j/(60*durations.build);
    draw('build',p,null,facing);
    if(p<.24||p>.63) continue;
    const [cx,cy,sx,sy] = transform('term');
    assert.equal(Math.sign(sx),facing);
    for(let i=0;i<2;i++) {
      expectHand(i,'point');
      const [x,y,angle,,,u,v]=transform('hand'+i);
      const a=angle*Math.PI/180,dx=(i?-1:1)*11.5*u,dy=-18.9*v;
      const fx=x+Math.cos(a)*dx-Math.sin(a)*dy,fy=y+Math.sin(a)*dx+Math.cos(a)*dy;
      const [kx,ky] = transform('keyTap'+i);
      assert(Math.abs(fx-cx)<79*sy && fy<=cy+56*sy,'finger outside keyboard');
      assert(Math.abs(fx-kx)<8 && Math.abs(ky-cy-47*sy)<.5,'highlight misses key');
      assert(+joint('keyCuff'+i).getAttribute('opacity')>.94);
      const down = Math.abs(fy-ky)<3.1;
      if(down) contacts[i]++;
      if(down&&!last[i])presses[i]++;
      last[i]=down;
      keys++;
    }
  }
  assert(contacts.every(n=>n>20&&n<115),'hand never touches or never lifts '+contacts);
  assert(presses.every(n=>n>=3),'no alternating strokes '+presses);
}
// Compare the boot and cuff positions at each phase, including the crossing step.
let phases=0,minDistance=Infinity;
for(const gait of ['walk','run']) for(const sign of [-1,1]) {
  const travel={dx:sign*Math.SQRT1_2,dy:Math.SQRT1_2,climb:false,fly:0,gait,strength:1,phase:0};
  for(let i=0;i<32;i++)draw('idle',0,travel,sign);
  const strokes=[];
  for(let i=0;i<96;i++) {
    travel.phase=i*Math.PI/48;
    draw('idle',0,travel,sign);
    assert(+joint('quarter').getAttribute('opacity')>.99);
    const [ax,ay]=transform('q-sole0'), [bx,by]=transform('q-sole1');
    const gap=Math.hypot(ax-bx,ay-by);
    minDistance=Math.min(minDistance,gap);
    assert(gap>59,'diagonal boots collapse at phase '+i+' / '+gap);
    const [,dy,tilt]=transform('quarter');
    for(const foot of [0,1]){
      const [x,y,pitch,,,scale]=transform('q-sole'+foot);
      const a=pitch*Math.PI/180,b=tilt*Math.PI/180;
      for (const [u,v] of [[-27,62],[3,64],[77,52],[111,41]]) {
        const sx=-21+.5*(x+scale*(u*Math.cos(a)-v*Math.sin(a)));
        const sy=19+.5*(y+scale*(u*Math.sin(a)+v*Math.cos(a)));
        const bottom=dy+606+(sx-307)*Math.sin(b)+(sy-606)*Math.cos(b);
        assert(bottom<=640.5,'sole under ground at '+gait+' '+i+' / '+bottom);
      }
    }
    if(i===24||i===72)strokes.push({ax,ay,bx,by,arm:transform('q-arm')[0],far:transform('q-far')[0]});
    phases++;
  }
  const [a,b]=strokes;
  assert(a.ax>b.ax+90&&a.bx<b.bx-90&&a.ay>a.by+68,'diagonal stride or depth missing');
  // Increasing q-arm angle swings the near sleeve behind the torso. The far sleeve advances.
  assert(a.arm>b.arm+25&&a.far>b.far+50,'incorrect opposing arm swing');
}
console.log('PASS hands and diagonal walk', {keys,phases,minAnkleDistance:minDistance.toFixed(1)});
player.dispose();
dom.window.close();
