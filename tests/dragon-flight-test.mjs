import {JSDOM,VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
import {createDragon, rangeOf} from '../white-dragon-coo/figure.js';
const kit=await import(new URL('node_modules/cortico-world-desktop-pet/web/kit/body.js',pathToFileURL(resolve(process.argv[2])+sep)));
const area={W:1170,H:945,S:.72,floorY:925};
const dom=new JSDOM('<div></div>'),root=dom.window.document.querySelector('div');
const noises=[],events=[];
const body=await createDragon(null,{kit,host:{root,bounds:()=>area,emit:(name,e)=>events.push([name,e.walkId]),sound:name=>noises.push(name),start:{x:585,y:850,facing:1}},scheme:'roam',loadImage:async()=>{},asset:f=>f});
body.set({roam:'off'});
const part=id=>root.querySelector('[data-j="'+id+'"]');
const frames=n=>{for(let j=0;j<n;j++)body.step(1/60)};
const angle=id=>Number(part(id).getAttribute('transform').match(/rotate\(([-.0-9]+)/)[1]);
const r=rangeOf(area);
function checkFlight(id,xStart,xEnd,run,side,stop=false,shallow=false){
 body.place(xStart,1,850);
 frames(40);
 noises.length=0;
 const height=shallow?67:3;
 assert(body.move({to:'spot',params:{x:xEnd,y:height},run},id));
 const series=[],near=[],far=[],legs=new Set();
 let before=body.layout().y,last=0;
 for(let i=0;i<680;i++){
   body.step(1/60);
   const p=body.layout(),a=Number(part('body').dataset.flight);
   assert(Number.isFinite(a)&&Math.abs(a-last)<.25,'wing blend jumped');
   last=a;
   if(p.mode==='idle')break;
   if(stop&&i===83){body.stopWalk(id);break}
   assert(p.y<=before+1e-4,'climb changed direction');
   before=p.y;
   if(i<20||p.y-body.travelTarget().y<32)continue;
   assert(a>.99&&part('body').dataset.climb==='yes');
   assert.equal(part('quarter').getAttribute('display'),side&&!shallow?'inline':'none');
   assert.equal(part('profile').getAttribute('display'),shallow?'inline':'none');
   if(side&&!shallow){
     assert.equal(part('quarter').dataset.quarter,side);
     series.push(angle('q-left'));far.push(angle('q-right'));
     legs.add(part('q-sole0').getAttribute('transform')+part('q-sole1').getAttribute('transform'));
   }else if(side){
     assert.equal(part('profile').dataset.profile,side);
     series.push(angle('p-wing'));
     // Ankles stay tucked independently of the running clock.
     legs.add(part('p-boot0').getAttribute('transform')+part('p-boot1').getAttribute('transform'));
   }else{
     near.push(angle('flightWing0'));far.push(angle('flightWing1'));
     assert.equal(Number(part('wingSpan').getAttribute('opacity')),1);
     assert.equal(Number(part('folded').getAttribute('opacity')),0);
     series.push(angle('flightWing0'));
   }
 }
 const span=arr=>Math.max(...arr)-Math.min(...arr);
 assert(series.length>25&&span(series)>45,id+' insufficient wing motion');
 if(side&&!shallow)assert(span(far)>45,'foreshortened wing not animated');
 if(side)assert.equal(legs.size,1);
 else assert(span(near)>45&&span(far)>45);
 assert(!noises.some(n=>n==='step'||n==='skid'),'audible footsteps in flight');
 frames(35);
 assert.equal(Number(part('body').dataset.flight),0);
 assert.equal(part('profile').getAttribute('display'),'none');
 assert.equal(Number(part('wingSpan').getAttribute('opacity')),0);
 assert.equal(body.layout().mode,'idle');
 if(!stop){
   assert(Math.abs(body.layout().y-(r.y0+height*r.h/100))<2);
   assert.equal(events.filter(([kind,k])=>kind==='arrived'&&k===id).length,1);
 }
 console.log(id,series.length,'airborne samples, wing range',Math.round(span(series)),'deg');
}
checkFlight('straight',585,50,false,null);
checkFlight('up-left',975,5,true,'left');
checkFlight('up-right',164,94,true,'right');
checkFlight('shallow-up-left',975,5,true,'left',false,true);
checkFlight('shallow-up-right',164,94,true,'right',false,true);
checkFlight('interrupted',585,50,true,null,true);
body.place(250,1,750);frames(20);noises.length=0;
assert(body.walk(935,true,'flat'));
const feet=new Set();
for(let i=0;i<120;i++){body.step(1/60);assert.equal(Number(part('body').dataset.flight),0);if(i>40)feet.add(part('p-boot0').getAttribute('transform'))}
assert(feet.size>60&&noises.includes('step'));
body.dispose();assert(!root.firstChild);dom.window.close();
let tick,ms=0;
const errors=[],vc=new VirtualConsole();
vc.on('jsdomError',e=>errors.push(e));
const demo=new JSDOM(readFileSync(new URL('../demo/WhiteDragon-Walk.html',import.meta.url),'utf8'),{runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.requestAnimationFrame=f=>tick=f}});
const page=demo.window.document;
const play=(name,n)=>{page.querySelector('[data-try="'+name+'"]').click();for(let i=0;i<n;i++)tick(ms+=1000/60)};
play('run',37);assert.equal(page.querySelector('[data-profile]').getAttribute('opacity'),'1.000');
play('fly',37);assert.equal(page.querySelector('[data-flight]').dataset.flight,'1.000');
play('angle',37);assert.equal(page.querySelector('[data-quarter]').getAttribute('opacity'),'1.000');
assert.deepEqual(errors,[]);demo.window.close();
console.log('PASS flight, ground contact, interrupted landing, and demo controls');
