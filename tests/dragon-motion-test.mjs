import {JSDOM,VirtualConsole} from 'jsdom';
import fs from 'node:fs';
import {createDragon,programs,segment,durations,motionRig} from '../white-dragon-coo/figure.js';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const kit=await import(new URL('node_modules/cortico-world-desktop-pet/web/kit/body.js',pathToFileURL(process.argv[2]+'/')));
let tick;const errors=[],vc=new VirtualConsole();
vc.on('jsdomError',e=>errors.push(e));
const browser=new JSDOM(fs.readFileSync('demo/WhiteDragon.html','utf8'),{runScripts:'dangerously',virtualConsole:vc,beforeParse(win){win.requestAnimationFrame=f=>tick=f}});
const doc=browser.window.document,$=id=>doc.getElementById(id);
let ts=0;
const steps=n=>{for(let i=0;i<n;i++)tick(ts+=50)};
const click=id=>doc.querySelector('[data-id="'+id+'"]').click();
const active=()=>$('dragon').dataset.motion;
assert.equal(active(),'greet');
steps(10);$('transport').click();
const paused=$('dragon').innerHTML;steps(12);assert.equal(paused,$('dragon').innerHTML);
$('transport').click();$('next').click();steps(3);assert.equal(active(),'tea');
$('stage').dispatchEvent(new browser.window.MouseEvent('click'));steps(4);assert.equal(active(),'pat');
steps(66);assert.equal(active(),'tea');
for(const [id,series] of Object.entries(programs)){
 click(id);$('track').value=0;$('track').oninput();const seen=[];
 for(let i=0;i<Math.floor(durations[id]*20);i++){steps(1);if(seen.at(-1)!==active())seen.push(active())}
 assert.deepEqual(seen,series,id);
}
$('single').click();const singles=Array.from(doc.querySelectorAll('nav button'),b=>b.dataset.id);
for(const id of singles){click(id);steps(12);assert.equal(active(),id);$('track').value=940;$('track').oninput();steps(11);assert.equal(active(),'idle')}
$('chains').click();click('study');steps(3);$('idle').click();steps(5);assert.equal(active(),'idle');assert.equal(errors.length,0);browser.window.close();
console.log('UI validated',Object.keys(programs).length,'routines,',singles.length,'individual controls, pause, seek, interrupt and resume.');
const root=new JSDOM('<div></div>').window.document.querySelector('div');
let events=[];
const options={kit,host:{root,bounds:()=>({W:900,H:900,floorY:850,S:1}),start:{x:450},sound(){},emit:(k,v)=>events.push([k,v])},scheme:'flow',asset:id=>id,loadImage:async p=>assert(fs.existsSync('white-dragon-coo/'+p))};
const body=await createDragon(null,options);body.set({roam:'off'});
const frame=()=>root.querySelector('[data-motion]')?.dataset.motion;
const play=sec=>{for(let i=0;i<Math.round(sec*30);i++)body.step(1/30)};
const names=()=>{let out=[];return {out,add:()=>{if(out.at(-1)!==frame())out.push(frame())}}};
const all=names();for(let i=0;i<30*34;i++){body.step(1/30);all.add()}
console.log('Automatic idle',all.out);
assert.deepEqual(all.out.slice(0,9),['idle','rub','stretch','greet','idle','search','read','build','cheer']);
body.setScheme('quiet');play(12);assert.equal(frame(),'idle');
body.setScheme('classic');play(.1);assert.equal(root.querySelector('[data-pose]').dataset.pose,'idle');
assert(body.do('tea'));play(1.2);assert.equal(root.querySelector('[data-pose]').dataset.pose,'drink');
body.setScheme('quiet');play(.1);assert.equal(frame(),'tea');
assert(body.do('build'));play(1.23);
const progress=()=>Number(root.querySelector('[data-j=progress]').getAttribute('width'));
const width=progress();assert(width>0);assert(body.do('build'));play(.033);assert(progress()>=width);
assert(body.do('sleep'));play(1.25);assert.equal(frame(),'snooze');assert(body.do('stand'));play(.18);assert.equal(frame(),'stretch');play(2.4);
for(const [x,y,part,want] of [[125,74,'head','pat'],[209,186,'wing','flap'],[121,161,'body','heart']]){
  const pt=body.toStage(x,y);body.pointer('down',{...pt,t:101});play(.033);body.pointer('up',{...pt,t:170});play(.05);
  assert.equal(events.filter(([e])=>e==='touch').at(-1)[1].part,part);
  assert.equal(frame(),want);play(4.4);assert.equal(frame(),'idle');
}
assert(body.do('parade'));const sequence=names();
for(let i=0;i<Math.floor(durations.parade*30);i++){body.step(1/30);sequence.add()}
assert.deepEqual(sequence.out,programs.parade);
body.dispose();assert(!root.firstChild);
console.log('Kit autoplay, modes, sleep, touch, repeated same action and full native parade OK');
const rig=motionRig({idle:'idle.webp','idle-blink':'idle-blink.webp'});
const g=root.ownerDocument.createElementNS('http://www.w3.org/2000/svg','g');let t=0,prev,cnt=0;
let max={w:0,dy:0,x:0,r:0};
for(const id of ['pat','tea','flap','peek','starlight','heart','soar','build','snooze','wave','tea','catch','parade']){
  for(let i=0;i<Math.floor(60*durations[id]*(id==='parade'?1:.51));i++){
    rig.draw(g,{}, {mode:'idle',face:'neutral',direct:segment(id,i/60),t:(t+=1/60),facing:1});
    const cur=rig.snapshot();
    if(prev){
      for(const k of Object.keys(max))max[k]=Math.max(max[k],Math.abs(cur[k]-prev[k]));
      for(const k in cur)assert(Number.isFinite(cur[k]));
    }
    prev=cur;cnt++;
  }
}
assert(max.x<=14.01&&max.dy<4&&max.w<3&&max.r<1);
console.log('Continuity',cnt,'frames at 60 Hz. Largest increments',max);
