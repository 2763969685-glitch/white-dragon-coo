import {JSDOM} from 'jsdom';
import {pathToFileURL} from 'node:url';
import {resolve,sep} from 'node:path';
import {createDragon,rangeOf} from '../white-dragon-coo/figure.js';

const appArg=process.argv[2];
if(!appArg){
  console.error('Usage: node tests/dragon-quarter-test.mjs <app目录>');
  process.exit(2);
}

const kit=await import(new URL('node_modules/cortico-world-desktop-pet/web/kit/body.js',pathToFileURL(resolve(appArg)+sep)));
const STEP=1/60;
const area={W:1170,H:945,S:.72,floorY:925};
const dom=new JSDOM('<div></div>');
const root=dom.window.document.querySelector('div');
const body=await createDragon(null,{
  kit,
  host:{
    root,
    bounds:()=>area,
    emit:()=>{},
    sound:()=>{},
    start:{x:585,y:850,facing:1},
  },
  scheme:'roam',
  loadImage:async()=>{},
  asset:f=>f,
});
body.set({roam:'off'});

const frames=n=>{for(let j=0;j<n;j++)body.step(STEP)};
const results=[];
const r=rangeOf(area);
const pct=(x,y)=>({x:(x-r.x0)/r.w*100,y:(y-r.y0)/r.h*100});

function check(ok,message){
  if(!ok)throw new Error(message);
}

function opacityOf(el){
  const attr=el.getAttribute('opacity');
  if(attr!==null&&attr.trim()!=='')return Number(attr);
  const inline=el.style?.opacity;
  if(inline!==undefined&&inline!=='')return Number(inline);
  const computed=dom.window.getComputedStyle(el).opacity;
  return computed===''||computed===undefined?1:Number(computed);
}

function quarterState(tag){
  const els=[...root.querySelectorAll('[data-quarter]')];
  check(els.length>0,`${tag}: missing [data-quarter] element in rendered SVG`);
  let active=null,maxOpacity=-Infinity;
  for(const el of els){
    const value=el.getAttribute('data-quarter');
    const opacity=opacityOf(el);
    check(Number.isFinite(opacity),`${tag}: [data-quarter="${value}"] opacity is not finite (${el.getAttribute('opacity')})`);
    if(opacity>maxOpacity)maxOpacity=opacity;
    if(!active||opacity>active.opacity)active={value,opacity};
  }
  return {active,maxOpacity,count:els.length};
}

function flightState(tag){
  const els=[...root.querySelectorAll('[data-flight]')];
  check(els.length>0,`${tag}: missing [data-flight] element in rendered SVG`);
  const values=els.map(el=>Number(el.getAttribute('data-flight')));
  for(const value of values)check(Number.isFinite(value),`${tag}: [data-flight] is not finite (${value})`);
  return Math.max(...values);
}

function settleIdle(id,tag){
  const p=body.layout();
  if(p.mode==='walk'||p.mode==='run')body.stopWalk(id);
  frames(40);
  const after=body.layout();
  check(after.mode==='idle',`${tag}: body did not settle to idle (mode=${after.mode})`);
}

function resetAt(x,y,tag){
  const before=body.layout();
  check(before.mode==='idle',`${tag}: expected idle before placement (mode=${before.mode})`);
  body.place(x,1,y);
  frames(40);
  const p=body.layout();
  check(p.mode==='idle',`${tag}: expected idle after placement (mode=${p.mode})`);
  check(Math.hypot(p.x-x,p.y-y)<0.5,`${tag}: placement drifted to (${p.x.toFixed(2)}, ${p.y.toFixed(2)}) from (${x.toFixed(2)}, ${y.toFixed(2)})`);
  const q=quarterState(`${tag}:reset`);
  check(q.maxOpacity<.05,`${tag}: [data-quarter] should be hidden while idle, opacity=${q.maxOpacity.toFixed(3)}`);
}

function sampleFromPointFour(tag,onSample,maxFrames=720){
  const target=body.travelTarget();
  check(target&&Number.isFinite(target.x)&&Number.isFinite(target.y),`${tag}: travelTarget() is not finite`);
  let elapsed=0,samples=0,ended=false,within30=false,last=null;
  for(let i=0;i<maxFrames;i++){
    body.step(STEP);
    elapsed+=STEP;
    const p=body.layout();
    const remaining=Math.hypot(target.x-p.x,target.y-p.y);
    if(p.mode==='idle'){ended=true;break}
    if(elapsed<.4-1e-9)continue;
    if(remaining<=30){ended=true;within30=true;break}
    last={i,elapsed,p,remaining,target};
    onSample(last);
    samples++;
  }
  return {target,elapsed,samples,ended,within30,last};
}

const cx=(r.x0+r.x1)/2,cy=(r.y0+r.y1)/2,D=150;
const cases=[
  {name:'up-right',sx:cx-D,sy:cy+D,tx:cx+D,ty:cy-D,side:'right',climb:true},
  {name:'up-left',sx:cx+D,sy:cy+D,tx:cx-D,ty:cy-D,side:'left',climb:true},
  {name:'down-right',sx:cx-D,sy:cy-D,tx:cx+D,ty:cy+D,side:'right',climb:false},
  {name:'down-left',sx:cx+D,sy:cy-D,tx:cx-D,ty:cy+D,side:'left',climb:false},
];

function testDiagonal(c){
  const tag=`diagonal ${c.name}`;
  resetAt(c.sx,c.sy,tag);
  const id=`quarter-${c.name}`;
  const moved=body.move({to:'spot',params:pct(c.tx,c.ty),run:true},id);
  check(moved===true,`${tag}: move() returned ${moved}`);
  const target=body.travelTarget();
  const dx=target.x-c.sx,dy=target.y-c.sy;
  check(Math.abs(dx)>0&&Math.abs(dy)>0,`${tag}: path is not diagonal (dx=${dx}, dy=${dy})`);
  check(Math.abs(Math.abs(dx)-Math.abs(dy))<.5,`${tag}: horizontal/vertical distances differ (|dx|=${Math.abs(dx).toFixed(2)}, |dy|=${Math.abs(dy).toFixed(2)})`);
  const angle=Math.atan2(Math.abs(dy),Math.abs(dx))*180/Math.PI;
  check(Math.abs(angle-45)<.5,`${tag}: screen-pixel angle is ${angle.toFixed(2)}deg (expected ~45deg)`);
  check((dx>0?'right':'left')===c.side,`${tag}: expected horizontal side ${c.side}, dx=${dx.toFixed(2)}`);

  let minOpacity=Infinity,maxOpacity=-Infinity,minFlight=Infinity,samples=0;
  const res=sampleFromPointFour(tag,({i,elapsed})=>{
    const at=`${tag} @ frame ${i}, ${elapsed.toFixed(3)}s`;
    const q=quarterState(at);
    check(q.active.value===c.side,`${at}: expected data-quarter="${c.side}", got "${q.active.value}"`);
    check(q.active.opacity>.9,`${at}: [data-quarter="${c.side}"] opacity=${q.active.opacity.toFixed(3)} (expected > .9)`);
    minOpacity=Math.min(minOpacity,q.active.opacity);
    maxOpacity=Math.max(maxOpacity,q.active.opacity);
    if(c.climb){
      const f=flightState(at);
      check(f>.9,`${at}: [data-flight]=${f.toFixed(3)} on upward diagonal (expected > .9)`);
      minFlight=Math.min(minFlight,f);
    }
    samples++;
  },720);
  check(res.ended,`${tag}: path did not enter the final 30px or settle within ${Math.round(720*STEP)}s`);
  check(samples>=8,`${tag}: only ${samples} sampled frames between 0.4s and remaining<=30px`);
  settleIdle(id,tag);
  const endQ=quarterState(`${tag}:after`);
  check(endQ.maxOpacity<.05,`${tag}: [data-quarter] did not fade after arrival, opacity=${endQ.maxOpacity.toFixed(3)}`);

  const entry={case:tag,angleDeg:+angle.toFixed(2),samples,quarterMin:+minOpacity.toFixed(3),quarterMax:+maxOpacity.toFixed(3)};
  if(c.climb)entry.flightMin=+minFlight.toFixed(3);
  results.push(entry);
  console.log(`PASS ${tag}: angle ${angle.toFixed(2)}deg, ${samples} samples, quarter ${minOpacity.toFixed(3)}..${maxOpacity.toFixed(3)}`+(c.climb?`, flight >= ${minFlight.toFixed(3)}`:''));
}

function testStraight(){
  const tag='straight horizontal';
  const sx=cx-D,sy=cy,tx=cx+D,ty=cy;
  resetAt(sx,sy,tag);
  const id='quarter-straight';
  check(body.move({to:'spot',params:pct(tx,ty),run:true},id)===true,`${tag}: move() was rejected`);
  let maxOpacity=0,samples=0;
  const res=sampleFromPointFour(tag,({i,elapsed})=>{
    const at=`${tag} @ frame ${i}, ${elapsed.toFixed(3)}s`;
    const q=quarterState(at);
    maxOpacity=Math.max(maxOpacity,q.maxOpacity);
    check(q.maxOpacity<.05,`${at}: [data-quarter] opacity=${q.maxOpacity.toFixed(3)} (expected < .05)`);
    samples++;
  },720);
  check(res.ended,`${tag}: path did not enter the final 30px or settle in time`);
  check(samples>=8,`${tag}: only ${samples} sampled frames between 0.4s and remaining<=30px`);
  settleIdle(id,tag);
  results.push({case:tag,samples,quarterMax:+maxOpacity.toFixed(3)});
  console.log(`PASS ${tag}: ${samples} samples, quarter max ${maxOpacity.toFixed(3)}`);
}

function testPureAscent(){
  const tag='pure upward';
  const sx=cx,sy=cy+D,tx=cx,ty=cy-D;
  resetAt(sx,sy,tag);
  const id='quarter-up';
  check(body.move({to:'spot',params:pct(tx,ty),run:true},id)===true,`${tag}: move() was rejected`);
  let maxOpacity=0,samples=0;
  const res=sampleFromPointFour(tag,({i,elapsed})=>{
    const at=`${tag} @ frame ${i}, ${elapsed.toFixed(3)}s`;
    const q=quarterState(at);
    maxOpacity=Math.max(maxOpacity,q.maxOpacity);
    check(q.maxOpacity<.05,`${at}: [data-quarter] opacity=${q.maxOpacity.toFixed(3)} (expected < .05)`);
    samples++;
  },720);
  check(res.ended,`${tag}: path did not enter the final 30px or settle in time`);
  check(samples>=8,`${tag}: only ${samples} sampled frames between 0.4s and remaining<=30px`);
  settleIdle(id,tag);
  results.push({case:tag,samples,quarterMax:+maxOpacity.toFixed(3)});
  console.log(`PASS ${tag}: ${samples} samples, quarter max ${maxOpacity.toFixed(3)}`);
}

function testStopFade(){
  const tag='stop fade';
  const sx=cx-D,sy=cy+D,tx=cx+D,ty=cy-D;
  resetAt(sx,sy,tag);
  const id='quarter-stop';
  check(body.move({to:'spot',params:pct(tx,ty),run:true},id)===true,`${tag}: move() was rejected`);
  frames(36);
  const p=body.layout(),target=body.travelTarget();
  const remaining=Math.hypot(target.x-p.x,target.y-p.y);
  check(p.mode==='run'||p.mode==='walk',`${tag}: movement ended before stop (mode=${p.mode}, remaining=${remaining.toFixed(2)}px)`);
  check(remaining>40,`${tag}: too close to target before stop (remaining=${remaining.toFixed(2)}px)`);
  const before=quarterState(`${tag}:before stop`);
  check(before.active.value==='right',`${tag}: expected data-quarter="right" before stop, got "${before.active.value}"`);
  check(before.active.opacity>.9,`${tag}: quarter opacity=${before.active.opacity.toFixed(3)} before stop (expected > .9)`);

  body.stopWalk(id);
  check(body.layout().mode==='idle',`${tag}: stopWalk did not stop movement (mode=${body.layout().mode})`);
  for(let i=0;i<24;i++)body.step(STEP);
  let after=quarterState(`${tag}:0.4s after stop`);
  check(after.maxOpacity<.05,`${tag}: [data-quarter] opacity=${after.maxOpacity.toFixed(3)} 0.4s after stop (expected < .05)`);
  for(let i=0;i<6;i++){
    body.step(STEP);
    after=quarterState(`${tag}:after stop +${((24+i+1)*STEP).toFixed(3)}s`);
    check(after.maxOpacity<.05,`${tag}: [data-quarter] opacity=${after.maxOpacity.toFixed(3)} stayed visible after stop (expected < .05)`);
  }
  results.push({case:tag,beforeOpacity:+before.active.opacity.toFixed(3),afterOpacity:+after.maxOpacity.toFixed(3)});
  console.log(`PASS ${tag}: quarter ${before.active.opacity.toFixed(3)} -> ${after.maxOpacity.toFixed(3)} at 0.4s after stop`);
}

function testFrontToSideTransition(){
  const tag='front-to-side horizontal transition';
  const sx=cx-D,sy=cy,tx=cx+D,ty=cy;
  resetAt(sx,sy,tag);
  const id='quarter-transition';
  check(body.move({to:'spot',params:pct(tx,ty),run:true},id)===true,`${tag}: move() was rejected`);
  const target=body.travelTarget();
  let elapsed=0,peak={opacity:-1,value:null,elapsed:0,frame:-1},samples=0;
  for(let i=0;i<720;i++){
    body.step(STEP);
    elapsed+=STEP;
    const p=body.layout();
    const remaining=Math.hypot(target.x-p.x,target.y-p.y);
    if(p.mode==='idle')break;
    if(remaining<=30)break;
    const q=quarterState(`${tag} @ frame ${i}, ${elapsed.toFixed(3)}s`);
    if(q.maxOpacity>peak.opacity)peak={opacity:q.maxOpacity,value:q.active.value,elapsed,frame:i};
    samples++;
  }
  check(samples>0,`${tag}: no frames sampled while moving`);
  check(peak.opacity>.45,`${tag}: no intermediate frame with [data-quarter] opacity > .45 (peak ${peak.opacity.toFixed(3)} at ${peak.elapsed.toFixed(3)}s)`);
  check(peak.value==='right',`${tag}: mid-transition [data-quarter] expected "right", got "${peak.value}"`);
  settleIdle(id,tag);
  results.push({case:tag,samples,peakOpacity:+peak.opacity.toFixed(3),peakValue:peak.value,peakAt:+peak.elapsed.toFixed(3),peakFrame:peak.frame});
  console.log(`PASS ${tag}: peak [data-quarter] opacity ${peak.opacity.toFixed(3)} (${peak.value}) at ${peak.elapsed.toFixed(3)}s frame ${peak.frame}`);
}

try{
  for(const c of cases)testDiagonal(c);
  testStraight();
  testPureAscent();
  testStopFade();
  testFrontToSideTransition();
  console.log('PASS dragon-quarter-test');
  console.log(JSON.stringify({area,range:r,results},null,2));
}catch(err){
  console.error('FAIL dragon-quarter-test:',err?.stack||err);
  process.exitCode=1;
}finally{
  body.dispose();
  dom.window.close();
}
