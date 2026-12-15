import {JSDOM,VirtualConsole} from 'jsdom';
import {pathToFileURL} from 'node:url';
import {createDragon,destinations,rangeOf} from '../white-dragon-coo/figure.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const kit=await import(new URL('node_modules/cortico-world-desktop-pet/web/kit/body.js',pathToFileURL(process.argv[2]+'/')));
const root=new JSDOM('<div></div>').window.document.querySelector('div');
const events=[];
let area={W:1280,H:820,S:.65,floorY:788};
const bounds=()=>area;
const options={kit,host:{root,bounds,emit:(type,v)=>events.push([type,v]),start:{x:670,y:525,enter:'drop'},sound(){}},asset:id=>id,loadImage:async f=>assert(fs.existsSync('white-dragon-coo/'+f))};
const b=await createDragon(null,options);b.set({roam:'free'});
const current=()=>b.layout(),dist=(a,c)=>Math.hypot(a.x-c.x,a.y-c.y);
const step=(secs,cb=()=>{})=>{
 for(let i=0;i<Math.round(secs*30);i++){
  b.step(1/60,false);b.step(1/60,true);
  const l=current();
  assert(l.x>=0&&l.x<=area.W&&l.y>=0&&l.y<=area.floorY);
  assert(l.hit.every(h=>Number.isFinite(h.x)&&Number.isFinite(h.y)));
  assert(l.box.x>=-1&&l.box.y>=-1&&l.box.x+l.box.w<=area.W+1&&l.box.y+l.box.h<=area.floorY+1);
  cb(l,i);
 }
};
const g=()=>root.querySelector('[data-motion]');
for(const style of ['roam','rim','comet']){
 b.setScheme(style);
 const gaits=new Set(),acts=new Set(),r=rangeOf(area);
 let wasAtEdge=false,seen=new Set();
 step(style==='roam'?67:50, l=>{
   const m=g().getAttribute('data-gait');
   if(m)gaits.add(m);else acts.add(g().dataset.motion);
   if(style!=='rim'||!m)return;
   const dx=Math.min(Math.abs(l.x-r.x0),Math.abs(l.x-r.x1))/r.w,dy=Math.min(Math.abs(l.y-r.y0),Math.abs(l.y-r.y1))/r.h;
   if(wasAtEdge)assert(Math.min(dx,dy)<.08,'route left the perimeter');
   if(Math.min(dx,dy)<.034)wasAtEdge=true;
   if(dx<.04)seen.add(l.x<area.W/2?'left':'right');
   if(dy<.04)seen.add(l.y<area.H/2?'top':'bottom');
 });
 console.log(style,[...gaits],[...acts],Array.from(seen));
 if(style==='roam')for(const id of ['walk','run','glide','skip','tiptoe'])assert(gaits.has(id),id);
 if(style==='comet')assert(gaits.has('chase')&&acts.has('catch'));
 if(style==='rim')assert.equal(seen.size,4);
}
b.setScheme('roam');step(1.25);
for(const name of ['still','listening','thinking','status','dialogOpen']){
 b.set({[name]:name==='status'?'work':true});let was=current();step(3);assert(dist(was,current())<.01,name);
 b.set({[name]:name==='status'?null:false});step(2.1);assert(dist(was,current())>15,name);
}
b.set({hold:4});const pos=current();step(3.9);assert(dist(pos,current())<.01);step(.9);assert(dist(pos,current())>10);
area={W:840,H:611,floorY:590,S:.7};b.resize();step(1.5);
const start=current().hit[0];b.pointer('down',{...start,t:10});b.pointer('move',{x:362,y:250,t:100});step(.2);assert.equal(current().mode,'drag');b.pointer('move',{x:362,y:250,t:410});b.pointer('up',{x:362,y:250,t:480});step(1.6);
const released=current();assert(released.y<area.floorY-35);
b.set({roam:'off'});step(4);assert(dist(released,current())<.01);
for(const name of Object.keys(destinations)){
 const id='goal-'+name;
 assert(b.move({to:name,run:true,params:{x:18,y:76}},id));
 const dest=b.travelTarget();
 step(5);
 assert(dist(dest,current())<2.2);
 assert.equal(events.filter(([k,v])=>k==='arrived'&&v.walkId===id).length,1,id);
}
assert(!events.some(([k,v])=>['arrived','interrupted'].includes(k)&&v.walkId===0));
assert(b.do('sleep'));step(2);b.set({roam:'free'});step(3);assert.equal(current().mode,'sleep');assert(b.do('stand'));step(6);assert.notEqual(current().mode,'sleep');
b.dispose();assert.equal(root.childNodes.length,0);
console.log('Window state, hold, drag placement, resize, eight targets, sleep and wake OK.');
const errs=[],vc=new VirtualConsole();vc.on('jsdomError',err=>errs.push(err));
let tick=null,now=0;
const demo=new JSDOM(fs.readFileSync('demo/WhiteDragon-Walk.html','utf8'),{virtualConsole:vc,runScripts:'dangerously',beforeParse(w){w.requestAnimationFrame=f=>tick=f}});
const doc=demo.window.document,lake=doc.getElementById('lake'),pet=doc.getElementById('pet');
const play=(id)=>doc.querySelector('[data-play="'+id+'"]').click();
const frames=n=>{for(let j=0;j<n;j++)tick(now+=33)};
lake.getBoundingClientRect=()=>({x:0,y:0,left:0,top:0,width:800,height:432});
const click=(el,x,y,detail=1)=>el.dispatchEvent(new demo.window.MouseEvent('click',{clientX:x,clientY:y,detail,bubbles:true}));
for(const [id,want] of [['roam','walk'],['comet','chase'],['rim','walk'],['stay','snooze']]){
 play(id);frames(12);assert.equal(lake.dataset.gait,want);
}
const position=()=>pet.getAttribute('transform').split(')')[0];const before=position();frames(65);assert.equal(position(),before);
click(lake,120,291);frames(10);assert.equal(lake.dataset.gait,'walk');assert.notEqual(position(),before);
click(lake,650,286,2);frames(7);assert.equal(lake.dataset.gait,'run');
click(pet,545,80);frames(2);assert.equal(lake.dataset.gait,'pat');
assert.deepEqual(errs,[]);
console.log('Interactive demonstration controls, rest, click and double click OK.');
demo.window.close();
