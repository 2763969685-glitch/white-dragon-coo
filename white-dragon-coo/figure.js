// GPT 白龙娘 · CrossPet (lokicorvus), concept by ZipZipPipe.
// Coopanion adaptation and animation. See CREDITS.md and LICENSE.md (CC BY-NC-SA 4.0).
const actions = {
  pat: ['pat', 2.8, 'love'], tea: ['drink', 4.2, 'neutral'], read: ['reading', 5, 'neutral'],
  paint: ['drawing', 4, 'neutral'], search: ['searching', 3.5, 'neutral'], build: ['writing', 4.2, 'neutral'],
  stretch: ['stretch', 2.8, 'neutral'], hum: ['hum', 3.8, 'neutral'], greet: ['greet_morning', 3, 'neutral']
};
const faces = {
  happy:'happy', love:'hum', shy:'pat', surprised:'surprised', angry:'redhot', sad:'coaxed', sleepy:'yawn',
  thinking:'thinking', smug:'proud', pout:'puffed', worried:'oops', determined:'running', flustered:'idle-3',
  scared:'surprised', excited:'happy', cry:'coaxed-2', confused:'asking', dragged:'surprised', bowing:'idle-2',
  listening:'listening', sleep:'sleeping', dizzy:'dizzy', waking:'stretch', content:'compact'
};
const images = [...new Set(['idle','idle-blink','bye',...Object.values(faces),...Object.values(actions).map(row=>row[0])])];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const {sin,cos,PI}=Math;
const tr=(x,y)=>`translate(${x.toFixed(3)} ${y.toFixed(3)})`;
const rot=(a,x,y)=>`rotate(${a.toFixed(2)} ${x} ${y})`;
const xml=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
let serial=0;
function poseFor(m){
  const a=m.gesture?.kind;
  if(m.mode==='drag'||m.mode==='dizzy')return faces[m.face]||'surprised';
  if(m.mode==='sleep')return 'sleeping';
  if(a==='flap')return 'idle';
  if(a==='wave')return 'bye';
  if(a==='bow')return 'idle-2';
  if(actions[a])return actions[a][0];
  if(m.mode==='sit')return m.drowse>.72?'sleeping':'compact';
  if(m.mode==='dance')return 'happy';
  if(m.mode==='run'||m.mode==='walk')return 'idle';
  return faces[m.face]||'idle';
}

// Paths follow the original 569 x 640 idle cel. Each joint rotates about its attachment.
// The eyelids are from the artist's matching blink cel. No synthetic irises or facial features.
const parts = {
  left:'M-5 385L60 377L82 367L96 362Q115 353 106 370Q108 395 131 394L131 405Q105 422 106 439Q83 419 65 454L50 460H-5Z',
  right:'M447 370Q438 351 462 362Q495 376 532 403L578 425V451L557 446Q524 425 509 422Q498 421 490 441Q464 410 449 439Q449 425 428 403L428 391Q445 387 447 370Z',
  tuft:'M217 10L262 -8L319 2L307 42L263 34L252 51L235 58L219 48Z',
  shoe0:'M209 577L230 576L260 584L266 604L273 650H193L199 610L209 609Z',
  shoe1:'M278 599L298 601Q319 612 342 612L352 650H275Z',
  eye0:'M164 242H248V259L258 303L235 312H181L165 291Z',
  eye1:'M302 241L369 242L374 284L355 311L300 309L292 269Z'
};
export function rig(urls){
  const ns='dw'+(++serial)+'-', ref=n=>'#'+ns+n;
  const use=(n,other='')=>`<use href="${ref(n)}" ${other}/>`;
  const clip=n=>`clip-path="url(${ref('c-'+n)})"`;
  const layers=['left','right','tuft','shoe0','shoe1'];
  const cuts={
    left:'M-5 385L60 377L82 369L103 363Q95 383 125 400Q104 422 105 436Q82 419 65 454L50 460H-5Z',
    right:'M449 367Q484 374 532 404L578 425V451L557 446Q524 425 509 421Q498 420 490 438Q464 409 451 435Q451 425 431 402Q450 389 449 367Z',
    tuft:'M217 10L262 -8L319 2L307 42L263 34L251 47L234 53L219 48Z',
    shoe0:'M210 583L230 582L260 589L266 604L273 650H193L199 610L209 609Z',
    shoe1:'M278 602L298 604Q319 614 342 613L352 650H275Z'
  };
  let group=null,nodes={},last='',since=0;
  const set=(id,k,v)=>{const e=nodes[id];if(e.getAttribute(k)!==String(v))e.setAttribute(k,v)};
  const move=(id,v)=>set(id,'transform',v);
  const show=(id,yes)=>set(id,'display',yes?'inline':'none');
  function mount(g){
    group=g;
    const sprite=(id,url,x,y,w,h)=>`<image id="${ns+id}" href="${xml(url)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax meet"/>`;
    g.innerHTML=`<defs>
      ${sprite('open',urls.idle,0,0,569,640)}
      ${sprite('blink',urls['idle-blink'],0,0,569,640)}
      ${Object.entries(parts).map(([id,d])=>`<clipPath id="${ns}c-${id}"><path d="${d}"/></clipPath>`).join('')}
      ${[0,1,2,3].map(j=>`<clipPath id="${ns}c-core${j}"><path clip-rule="evenodd" d="M-20 -20H590V660H-20Z ${cuts.tuft} ${j&1?cuts.left+cuts.right:''} ${j&2?cuts.shoe0+cuts.shoe1:''}"/></clipPath>`).join('')}
      ${Object.entries(urls).filter(([id])=>!['idle','idle-blink'].includes(id)).map(([id,url])=>sprite('s-'+id,url,3,0,250,256)).join('')}
      <path id="${ns}star" d="M0 -9Q1 -1 7 0Q1 1 0 9Q-1 1 -7 0Q-1 -1 0 -9Z" fill="#d7eaff" stroke="#9594e6" stroke-width="1.1"/>
    </defs>
    <g data-el="actor">
      <g transform="translate(14.2 0) scale(.4)" data-el="base">
        <g data-el="behind">
          <path fill="#d7ceef" stroke="#766d8b" stroke-width="1.1" d="M66 455Q71 424 101 377L126 392L122 441Q83 431 66 455Z"/>
          <path fill="#ede6f9" stroke="#867b98" stroke-width="1.2" d="M438 432L439 387Q488 366 525 432L484 449Z"/>
          <path fill="#f8f4fc" stroke="#cec2e3" stroke-width="1.1" d="M440 444Q443 387 488 396Q507 401 523 430L517 439L487 444Z"/>
          <path fill="none" stroke="#d4c8e4" stroke-width="1.4" d="M457 413Q477 406 486 421Q493 402 508 411M486 421L490 440"/>
        </g>
        ${layers.map(n=>`<g data-el="${n}">${use('open',clip(n))}</g>`).join('')}
        ${use('open','data-el="core"')}
        ${[0,1].map(i=>use('blink',clip('eye'+i)+` data-el="lid${i}"`)).join('')}
      </g>
      <use data-el="alt"/>
      <g data-el="terminal">
        <rect x="-27" y="-14" width="54" height="28" rx="8" fill="#1b2850" stroke="#bddeff" stroke-width="1.5"/>
        <path d="M-20 -5H-10 M-15 -5V5 M-6 -5H-1Q3 -5 3 -2.5T-1 0H-4 M-1 0Q4 0 4 2.5T0 5H-6" stroke="#e5f0ff" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
        <path data-el="prompt" stroke="#87caff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <g data-el="steam" stroke="#ae9bd8" stroke-linecap="round" stroke-width="1.4" fill="none">
        <path d="M0 0q-3 -4 0 -7t0 -7"/><path d="M6 -1q-3 -3 0 -6t0 -5"/>
      </g>
      <g data-el="glints">${[0,1,2].map(i=>use('star',`data-el="glint${i}"`)).join('')}</g>
    </g>`;
    nodes={};for(const el of g.querySelectorAll('[data-el]'))nodes[el.dataset.el]=el;
    last='';
  }
  return {
    extent:[3,0,253,256],hits:[[123,78,71],[124,155,66],[124,211,44],[204,205,37],[52,182,29]],
    anchors:{gaze:[121,111],tear:[146,122],tears:[[101,121],[146,121]],z:[186,38],hearts:[77,173,22],bubble:[126,2],head:[123,10]},
    colors:{z:'#a299df'},
    draw(g,face,m){
      if(g!==group)mount(g);
      const t=m.t,kind=m.gesture?.kind,k=m.gesture?.k||0;
      const pose=poseFor(m),rest=pose==='idle',walking=m.mode==='walk'||m.mode==='run';
      if(last!==pose){
        if(last)since=t;
        last=pose;
        show('base',rest); show('alt',!rest);
        if(!rest)set('alt','href',ref('s-'+pose));
        g.setAttribute('data-pose',pose);
      }
      const age=t-since, pulse=since&&age<.29?sin(age/.29*PI):0;
      const gaze=(m.look||[0,0])[0],step=walking?clamp(m.low,-6,6):0;
      const sway=kind==='wave'?4.8*sin(k*PI*6)*sin(PI*k):pose==='hum'?3*sin(t*4):pose==='pat'?1.65*sin(t*5):0;
      const bow=kind==='pat'?3*sin(PI*k)**2:0;
      const lift=kind==='flap'?2.7*sin(k*PI):0;
      move('actor',tr(0,.55*step-2.4*pulse-lift+bow)+' '+rot(sway+(rest?gaze*.24:0),128,253));
      if(rest){
        const flap=kind==='flap'?sin(PI*k)**.65:0;
        const spread=kind==='flap'||m.mode==='air';
        const flutter=flap*(5+7*sin(PI*8*k))+(m.mode==='air'?2.5*sin(t*21):0);
        const a=spread?flutter:0;
        set('core','clip-path','url('+ref('c-core'+(Number(spread)+2*Number(walking)))+')');
        for(const id of ['behind','left','right'])show(id,spread);
        move('left',rot(a,106,387)); move('right',rot(-a,448,385));
        move('tuft',rot(2.5*sin(t*2.35-.5)+.31*(m.swing||0)+gaze*.58,243,52));
        const blink=Math.max(m.blink||0,m.eyeClose||0)>.43||m.face==='squeeze';
        for(let i=0;i<2;i++){
          show('shoe'+i,walking);
          show('lid'+i,blink||(i===0&&m.face==='wink'));
          const leg=m.legs[i],stride=walking?leg[2]-leg[0]:0,rise=walking?clamp(241-leg[3],0,15):0;
          move('shoe'+i,tr(.22*stride,-.89*rise)+' '+rot(-.65*stride,i?307:229,i?603:578));
        }
      }
      show('terminal',pose==='writing');
      if(pose==='writing'){
        const scale=.01+.99*ease(k/.12)*ease((1-k)/.12);
        move('terminal',tr(208,148+1.8*sin(4*t))+` scale(${m.facing<0?-scale:scale} ${scale})`);
        set('prompt','d',k>.68?'M11 0l4 4 7 -9':k% .24>.125?'M11 -4l4 4 -4 4 M17 5h5':'M11 -4l4 4 -4 4');
        set('prompt','stroke',k>.68?'#99f5e7':'#87caff');
      }
      show('steam',pose==='drink');
      if(pose==='drink'){
        const h=(age*.85)%1;
        move('steam',tr(116+1.3*sin(t*4),112-h*8));
        set('steam','opacity',.68*sin(h*PI));
      }
      const glitter=['happy','proud','pat','drawing','bye'].includes(pose);
      show('glints',glitter);
      if(glitter)for(const [i,x,y] of [[0,41,86],[1,218,69],[2,226,83]]){
        const q=(age*.78+i*.34)%1;
        move('glint'+i,tr(x,y-q*13)+` scale(${.1+sin(PI*q)*(i===2?.53:.92)})`);
        set('glint'+i,'opacity',sin(PI*q));
      }
    },
    dispose(){group=null;nodes={}}
  }
}
// All motion coordinates are in the original 569 x 640 drawing.
// Hand targets, eye/face weights and joint angles are sampled in seconds, never in frame counts.
const durations={wave:1.6,pat:3.3,flap:1.4,tea:5.6,build:5.2,paint:4.9,read:5.5,search:4.3,stretch:3.3,hum:4.2,
  greet:3.6,heart:3.9,starlight:5.1,soar:4.6,peek:3.8,doze:5.2,cheer:3.4,rub:3.4,bow:1.6,snooze:5.6,groove:4.6,catch:4.6};
const programs={
  morning:['rub','stretch','greet'],study:['search','read','build','cheer'],atelier:['peek','paint','heart'],
  teatime:['tea','hum','doze'],dream:['rub','doze','snooze'],sky:['starlight','soar','catch','bow'],
  concert:['greet','groove','heart','bow'],parade:['greet','tea','build','cheer','starlight','soar','catch','heart','read','doze','stretch','groove','bow']
};
const overlap=.46;
const sumTime=ids=>+(ids.reduce((sum,id)=>sum+durations[id],0)-overlap*(ids.length-1)).toFixed(2);
for(const [id,ids] of Object.entries(programs))durations[id]=sumTime(ids);
const newWords={
  heart:['比心','Make a heart','双手合拢，送出一颗粉色爱心'],starlight:['星光','Conjure a star','双手托起星星，看它飞向头顶'],
  soar:['飞一圈','Flutter and land','蓄力展翅，小幅飞行后落地'],peek:['捉迷藏','Peekaboo','用双手遮住眼睛，再探头偷看'],
  doze:['打盹','Nod off','眼皮渐沉，点两下头后惊醒'],cheer:['庆祝','Celebrate','握拳欢呼两次，撒出星屑'],
  rub:['揉眼睛','Rub sleepy eyes','轻揉眼角再睁开眼睛'],snooze:['小憩','Rest for a moment','歪着头合手小憩，再慢慢醒来'],
  groove:['摇摆舞','Dance to a beat','交替抬手迈步，跟着音符左右摆动'],catch:['接星星','Catch a star','看星星落下，伸手接住它再捧到胸前'],
  morning:['起床啦','Good morning routine','揉眼、伸懒腰，再挥手说早安'],study:['专注工作','Study session','查找线索、翻书、敲代码，完成后庆祝'],
  atelier:['画一颗心','Paint and share','从指缝偷看，画一颗心，再双手送出'],
  teatime:['午后时光','Tea break','喝茶，轻哼一段旋律，然后打个盹'],dream:['晚安曲','Bedtime routine','揉眼睛，打盹，再合手睡一会儿'],
  sky:['星空旅行','Star flight','放飞星光，展翅飞行，接住星星后鞠个躬'],concert:['小小舞台','Tiny concert','招手、跳舞、比心，最后鞠躬谢幕'],
  parade:['连续演出','Continuous performance','连续演示不同动作，自然衔接，最后鞠躬']
};
for(const [id,d] of Object.entries(durations)){
  if(actions[id])actions[id][1]=d;
  if(newWords[id])actions[id]=['idle',d,'neutral'];
}
const mix=(a,b,f)=>a+(b-a)*f;
const sat=x=>clamp(x,0,1);
const smooth=(v,a,b)=>ease((v-a)/(b-a));
const span=(x,a,b,c,d)=>smooth(x,a,b)*(1-smooth(x,c,d));
const bump=(x,c,w)=>Math.abs(x-c)>w?0:.5+.5*cos((x-c)*PI/w);
const basePose=()=>({x:179,y:431,u:374,v:429,r:0,nod:0,sway:0,dy:0,w:0,tuft:0,blush:0,smile:0,mouth:0,
  close:0,wink:0,angry:0,frown:0,liftL:0,liftR:0,stepL:0,stepR:0,focus:0,trail:0,follow:0});
function segment(id,seconds){
  let names=programs[id]||[id],time=Math.max(0,seconds);
  for(const [i,name] of names.entries()){
    const d=durations[name]||3;
    const next=names[i+1],cross=time-d+overlap;
    if(time<d){
      if(next&&cross>0)return {name,p:time/d,next,weight:smooth(cross,0,overlap),nextP:cross/durations[next]};
      return {name,p:time/d};
    }
    time-=d-(next?overlap:0);
  }
  return {name:'idle',p:0,sec:0};
}
function choreograph(id,p,t,hold=false){
  const s=basePose(),D=durations[id]||3,beat=p*2*PI;
  const a=hold?1:span(p,0,Math.min(.19,.59/D),1-Math.min(.2,.63/D),1);
  const hands=(x,y,u,v,h=a)=>{s.x=mix(179,x,h);s.y=mix(431,y,h);s.u=mix(374,u,h);s.v=mix(429,v,h)};
  const sign=sin(beat),wig=sin(beat*3);
  let fx='',q=0;
  switch(id){
    case 'greet':case 'wave':{
      const h=span(p,.015,.22,.78,1),turn=sin((p-.22)*PI*(id==='wave'?7:10));
      hands(148-29*turn,319+13*turn*turn,350,407,h);s.r=h*(-3+1.6*turn);s.sway=h*(-1.8+.9*turn);
      s.smile=h;s.wink=bump(p,.41,.13);s.mouth=.78*h;s.blush=.6*h;s.liftR=9*h;fx='shine';q=h;break;
    }
    case 'pat':case 'heart':{
      const heart=id==='heart',h=span(p,.045,.27,.73,.99),kiss=bump(p,.55,.14);
      hands(heart?247:211,heart?391-21*kiss:333+4*wig,heart?292:328,heart?391-21*kiss:333-4*wig,h);
      s.nod=a*(heart?4:10+3*wig);s.r=a*(heart?-4:4.6*sin(beat*1.55));s.sway=-1.4*a;
      s.blush=a;s.smile=h;s.close=heart?0:span(p,.13,.25,.69,.83);s.wink=heart?bump(p,.55,.17):0;
      s.mouth=heart?.8*kiss:.25*h;s.w=h*3;fx='heart';q=span(p,.19,.33,.8,.98);break;
    }
    case 'tea':{
      const lift=span(p,.12,.32,.69,.88),sip=bump(p,.395,.089)+bump(p,.625,.093);
      const y=437-85*lift+5*sin(beat*2)-9*sip;
      hands(224,y+14,311,y+14,a);s.nod=lift*(5+5*sip);s.r=2.1*lift;s.blush=.58*lift;
      s.close=span(p,.265,.32,.66,.73);s.smile=bump(p,.825,.135);s.mouth=.65*bump(p,.81,.055);
      fx='cup';q=span(p,.015,.135,.85,.995);break;
    }
    case 'build':{
      const type=span(p,.15,.22,.64,.72),ok=span(p,.68,.77,.85,.97),tap=sin(beat*9);
      // Keyboard runs from y=443 to 467. Alternating fingertips land on the key row at y=453.
      const row=438+1.25*sin(beat*18);
      hands(217+5*cos(beat*2),row-7.5*Math.max(0,tap)*type-51*ok,
            323+5*sin(beat*2),row+7.5*Math.min(0,tap)*type-53*ok,a);
      s.nod=type*(6+1.9*cos(beat*9))-2*ok;s.r=a*(-2+2*sin(beat*2));s.focus=type;
      s.smile=ok;s.close=.98*bump(p,.795,.079);s.blush=.6*ok;s.dy=-13*ok;
      fx='terminal';q=span(p,.01,.16,.81,.98);break;
    }
    case 'read':{
      const turn=bump(p,.335,.12)+bump(p,.69,.12);
      hands(187,434-9*turn,348-55*turn,430-28*turn,a);
      s.nod=7*a;s.r=a*(-2+2.65*sin(beat*2.5));s.focus=.42*a;s.smile=.21*a;fx='book';q=span(p,.005,.14,.86,1);break;
    }
    case 'paint':{
      const r=sat((p-.19)/.56),point=heartPoint(r);
      hands(190+point[0]*.81,431+point[1]*.79,355,433,a);
      s.r=a*(1+3*cos(2*PI*r));s.nod=4*a;s.smile=smooth(p,.65,.81)*a;s.wink=bump(p,.83,.09);
      fx='canvas';q=span(p,.005,.14,.85,1);break;
    }
    case 'search':{
      const sweep=sin(beat*1.5);
      hands(183+27*sweep,355+9*cos(beat*3),338,414,a);
      s.sway=3.5*sweep*a;s.r=-4*sweep*a;s.nod=3.5*a;s.mouth=.6*bump(p,.75,.106);s.smile=smooth(p,.71,.79)*a;
      fx='lens';q=span(p,.02,.165,.84,1);break;
    }
    case 'soar':case 'flap':{
      const rise=span(p,.105,.34,.66,.89),wind=sin(beat*(id==='soar'?7:3)),crouch=bump(p,.1,.103)+bump(p,.889,.08);
      hands(127-13*wind,372+29*wind,411+13*wind,372+29*wind,rise);
      s.w=a*(6+14*wind);s.dy=id==='soar'?(-43*rise-6*rise*cos(beat*3)+6*crouch):-5*rise;
      s.sway=a*3.2*sin(beat*1.4);s.r=-s.sway;s.nod=7*crouch;s.close=.93*crouch;s.smile=rise;s.mouth=.6*rise;
      s.liftR=rise*(11+4*sign);s.liftL=rise*(9-4*sign);s.tuft=a*8*wind;fx='trail';q=rise;break;
    }
    case 'starlight':case 'catch':{
      const cast=id==='starlight',f=cast?span(p,.32,.59,.73,.93):span(p,.07,.26,.42,.72);
      const x=cast?-72*f:64*f;
      hands(230+x,404-73*f,305+x,405-62*f,a);
      s.w=a*(3+8*f);s.r=cast?-5*f:5*f;s.nod=a*(5-8*f);s.mouth=.79*f;
      s.sway=cast?-2*f:2*f;s.smile=a;s.blush=.68*a;s.close=cast?bump(p,.242,.094):bump(p,.7,.1);
      fx=cast?'cast':'catch';q=span(p,cast?.12:.01,cast?.28:.13,.78,.99);break;
    }
    case 'peek':case 'rub':{
      const hide=id==='peek',wave=sin(beat*5),out=hide?span(p,.44,.58,.65,.76):.5+.5*wave;
      hands((hide?213:191)-41*out,(hide?293:315)+11*out,hide?324+10*out:354,hide?294:417,a);
      s.close=hide?span(p,.18,.24,.4,.5)+bump(p,.75,.091):span(p,.04,.18,.57,.8);
      s.r=a*(hide?(-5+9*out):(-4+.9*wave));s.sway=hide?3.4*a*(out-1):0;s.nod=6*a;s.blush=a*.8;s.smile=out*a;
      if(hide){fx='shine';q=out*a}break;
    }
    case 'cheer':case 'stretch':{
      const cheer=id==='cheer',h=cheer?bump(p,.29,.17)+bump(p,.67,.18):span(p,.15,.36,.67,.88);
      hands(216-67*h,399-91*h,328+65*h,397-89*h,a);
      s.w=a*12*h;s.r=(cheer?3:-4)*a*sign;s.sway=s.r*.76;s.dy=-17*h*a;s.tuft=6*a*wig;
      s.smile=cheer?a:.52*h;s.mouth=h*.86;s.close=h;s.blush=.6*h;fx='shine';q=h;break;
    }
    case 'hum':case 'groove':{
      const dance=id==='groove',b=sin(beat*(dance?4:2)),bounce=Math.abs(b);
      hands(dance?166-33*b:247,dance?390+66*b:396+6*b,dance?373-31*b:288,dance?390-66*b:396+6*b,a);
      s.sway=a*b*(dance?4.1:2.4);s.r=-a*b*3.9;s.smile=a;s.close=a*(dance?.18+.82*bounce:1);s.mouth=a*(.3+.57*bounce);s.blush=.52*a;
      s.w=6*a*bounce;s.dy=-a*bounce*(dance?12:3);s.liftL=dance?16*a*Math.max(0,b):0;s.liftR=dance?16*a*Math.max(0,-b):0;
      fx='notes';q=a;break;
    }
    case 'doze':case 'snooze':{
      const nap=id==='snooze',h=nap?a:span(p,.06,.22,.76,.84),fall=nap?1:.5-.5*cos(beat*2.45),wake=nap?0:bump(p,.848,.085);
      hands(nap?197:237,nap?349:425,nap?234:291,nap?360:425,h);
      s.r=-(nap?6:2+3*fall)*h+3*wake;s.nod=h*(6+7*fall)-2*wake;s.sway=-2.5*h;s.close=nap?h:h*(.45+.75*fall);
      s.dy=3*h-8*wake;s.tuft=10*wake;s.mouth=.53*wake;s.blush=.35*h;fx='sleep';q=h;break;
    }
    case 'bow':s.nod=11*a;s.r=2*a;s.close=a;s.smile=.65*a;hands(244,421,286,421);break;
  }
  return {s,fx,q};
}
// This parametric curve is shared by the paint brush and the ink stroke.
function heartPoint(p){
  const r=2*PI*p;
  return [44*sin(r)**3,-2.6*(13*cos(r)-5*cos(2*r)-2*cos(3*r)-cos(4*r))];
}

// Feet move in stage pixels. A normalized destination survives a resize or a scale change.
const travelStyles=['roam','rim','comet'];
const destinations={
  northwest:['左上角','Upper left',.03,.055],northeast:['右上角','Upper right',.97,.055],
  southwest:['左下角','Lower left',.03,.95],southeast:['右下角','Lower right',.97,.95],
  north:['上方','Top',.5,.04],south:['下方','Bottom',.5,.96],middle:['正中央','Middle',.5,.5],
  spot:['指定位置','Position',.5,.5]
};
function rangeOf(b){
  const {W,floorY,S}=b,pad=12+7*S;
  const x0=Math.min(W/2,Math.max(b.minX??0,125*S+8)+pad);
  const x1=Math.max(W/2,Math.min(b.maxX??W,W-125*S-8)-pad);
  const floor=Math.max(0,Math.min(b.maxY??floorY,floorY));
  const y0=Math.min(floor,Math.max(b.minY??0,256*S+8)+Math.min(30*S,.08*floor));
  const y1=Math.max(y0,floor-6*S);
  return {x0,x1,y0,y1,w:x1-x0,h:y1-y0};
}
function percent(v,fallback){return Number.isFinite(v)?sat(v/100):fallback}
function targetPoint(b,x,y){
  const {x0,y0,w,h}=rangeOf(b);
  return {x:x0+w*sat(x),y:y0+h*sat(y)};
}
const travelMoves=Object.fromEntries(Object.entries(destinations).map(([id,[,,x,y]])=>[id,(params,b)=>targetPoint(b,
  id==='spot'?percent(params.x,x):x,id==='spot'?percent(params.y,y):y)]));
const routeMood={
  roam:['walk','run','skip','glide','walk','tiptoe','run','glide','skip','walk'],
  rim:['walk','tiptoe','walk','run','walk','skip','walk','tiptoe'],
  comet:['chase','glide','chase','skip','chase','glide']
};
const visits={
  roam:['wave','peek','search','heart','tea','hum','cheer','read','greet','paint'],
  rim:['idle','read','wave','idle','tea','pat','idle','hum'],
  comet:['catch','starlight','cheer','peek','heart','soar']
};
// Keep the path local in calm mode. Rim walks reach a corner before changing edges.
function itinerary(style,i,here,b,calm=false,random=Math.random){
  const {x0,y0,w,h}=rangeOf(b);
  const norm=(v,origin,n)=>n>1?sat((v-origin)/n):.5;
  const x=norm(here.x,x0,w),y=norm(here.y,y0,h);
  const farX=x<.5?1:0,farY=y<.5?1:0;
  let u=.5,v=.5;
  const jitter=(scale)=>scale*(random()-.5);
  if(style==='rim'){
    const corners=[[.014,.982],[.986,.982],[.986,.024],[.014,.024]];
    const distances=corners.map(([a,z])=>Math.hypot((a-x)*w,(z-y)*h));
    const closest=distances.indexOf(Math.min(...distances));
    const onX=x<.065||x>.935,onY=y<.065||y>.935;
    if(!onX&&!onY){
      const xDist=Math.min(x,1-x)*w,yDist=Math.min(y,1-y)*h;
      if(xDist<yDist){u=x<.5?.014:.986;v=y}
      else{u=x;v=y<.5?.024:.982}
    }else if(onX&&onY){
      [u,v]=corners[(closest+1)%4];
    }else if(onX){u=x<.5?.014:.986;v=x<.5?.982:.024}
    else{u=y<.5?.014:.986;v=y<.5?.024:.982}
  }else{
    const ends=style==='comet'?[[.11,.22],[.61,.83],[.9,.14],[.37,.56],[.84,.86],[.18,.71]]:
      [[.18,.7],[.82,.21],[.92,.84],[.3,.13],[.08,.49],[.52,.89],[.87,.47],[.42,.28],[.12,.87],[.67,.61]];
    [u,v]=ends[i%ends.length];u+=jitter(.14);v+=jitter(.16);
    if(i===0){u=farX?.81:.19;v=farY?.7:.3}
  }
  if(Math.hypot((u-x)*w,(v-y)*h)<Math.min(100*b.S,.16*Math.hypot(w,h))){
    if(w>=h){u=farX?.98:.02;v=style==='rim'?(y<.5?.024:.982):v}
    else {v=farY?.98:.02;u=style==='rim'?(x<.5?.014:.986):u}
  }
  if(calm&&style!=='rim'){u=mix(x,u,.44);v=mix(y,v,.44)}
  const goal=targetPoint(b,u,v);
  const mood=routeMood[style],stop=visits[style];
  return travelTo(here,goal,b,calm?'walk':mood[i%mood.length],stop[i%stop.length],style==='comet');
}
function travelTo(here,goal,b,gait,after='idle',star=false){
  const r=rangeOf(b),dx=goal.x-here.x,dy=goal.y-here.y,d=Math.hypot(dx,dy);
  const run=['run','chase','glide'].includes(gait);
  const base=({tiptoe:85,walk:135,run:305,skip:166,glide:248,chase:337})[gait];
  return {gait,after,star,run,d,goal,dx:dx/(d||1),dy:dy/(d||1),
    speed:Math.max(base*clamp(b.S,.63,1.85),d/(run?5.6:8.6)),
    params:{x:100*sat((goal.x-r.x0)/(r.w||1)),y:100*sat((goal.y-r.y0)/(r.h||1))}};
}
function travelRate(leg,t,d){
  const cruise=leg.speed;
  // Ease in, then brake from the remaining distance. The last few pixels always settle.
  return Math.min(cruise*smooth(t,0,leg.run?.36:.32),Math.sqrt(2*cruise*3.8*d)+7);
}
function walkingCycle(){
  let phase=0,speed=0;
  return (leg,dist,remaining,dt,S)=>{
    const v=dist/Math.max(dt,.001),scale=clamp(S,.25,3);
    speed=mix(speed,v,1-Math.exp(-14*dt));
    // Measure travel in the direction of the planted sole, accounting for foreshortening.
    const diagonal=1-smooth(Math.abs(leg.dx),.84,.98);
    const pitch=leg.gait==='tiptoe'?54:leg.run?110-13*diagonal:76-10*diagonal;
    phase=(phase+2*PI*Math.min(dt*(leg.run?2.65:1.85),dist/(pitch*scale)))%(2*PI);
    const strength=sat(speed/Math.min(leg.speed*.7,96*scale))*smooth(remaining,0,22*scale);
    const progress=sat(1-remaining/(leg.d||1));
    // Screen y decreases on ascent, including a diagonal trip and native move() orders.
    // Keep flight independent of the randomly chosen gait and of the footstep clock.
    const climb=leg.dy < -0.0001;
    const sail=!climb&&(leg.gait==='glide'||leg.dy>.76);
    const fly=climb||sail?smooth(remaining,0,Math.min(18*scale,(leg.d||Infinity)*.25)):0;
    return {phase,strength,dx:leg.dx,dy:leg.dy,gait:leg.gait,star:leg.star,progress,climb,fly};
  };
}
// Animate opposite hands and feet with stabilized head and minimal torso sway.
function gaitPose(s,a,t){
  const {phase:r,strength:h,gait,fly,dx,dy}=a;
  const run=gait==='run'||gait==='chase',skip=gait==='skip',tip=gait==='tiptoe';
  const stride=(run?26:tip?12:18)*h*(1-fly),lift=(run?17:tip?9:12)*h;
  const across=.4+.6*Math.abs(dx),swing=sin(r),bounce=1-Math.abs(cos(r));
  s.stepL=stride*swing*across;s.stepR=-s.stepL;
  s.liftL=lift*Math.max(0,cos(r))*(1-fly)+fly*13;
  s.liftR=lift*Math.max(0,-cos(r))*(1-fly)+fly*18;
  const arc=skip?6.5*Math.max(0,sin(r))**1.55:0;
  s.dy-=h*(arc+bounce*(run?3.4:tip?1.2:1.9))*(1-fly)+fly*13;
  const arm=(run?15:tip?7:10.5)*h*(1-fly);
  s.x-=arm*swing+fly*38;s.u+=arm*swing+fly*36;
  s.y-=arm*(.85+.55*cos(r))+fly*48;s.v-=arm*(.85-.55*cos(r))+fly*48;
  if(tip){s.x+=24*h;s.u-=24*h;s.y-=h*14;s.v-=h*14}
  s.sway+=h*(swing*(run?.46:.28)*(1-fly)+.22*dy);
  s.r+=h*(.22*sin(r-.65)*(1-fly)-.65*dy);
  s.nod+=h*(.75*dy+.38*cos(2*r)*(1-fly));
  s.tuft+=h*(2.4*cos(r-.45)+2.2*dy);
  s.w+=h*((run?3.8:1.6)+1.8*sin(r*2-.7))*(1-fly);
  s.smile=.6*h;s.mouth=(run?.42:0)*bounce*h;s.blush=.24*h;
  s.trail=h*(run?.72:.45)*sin(r-.45);
  s.follow=+a.star*h;
}

// Local wrist at (0,12), four rounded fingertips along a shallow arc, thumb on the radial side.
// Fold seams end near the knuckles. At desktop scale the silhouette carries the gesture.
const palmShapes={
 // Upper contour is the outside of the little finger. These hands show knuckles, not palm lines.
 back:[
  'M-9 11Q-15 8 -16 1L-16 -6C-16 -10 -12 -12 -9 -8C-8.6 -14 -3.3 -15 -1.3 -11C0 -16.8 5 -16 6.7 -10.9C8.3 -15.5 14.1 -14 14.7 -9.5L14.8 -3Q18.1 -4.4 19.3 -1.7C20.5 3 14.8 8.4 9 11.5Q.5 13.6 -9 11Z',
  'M-9 -8l.4 3.7M-1.3 -11l.2 4.1M6.7 -10.9l.1 4.3M14.8 -3l-.5 2.2',
  'M-5 -10l.2 1.2M2.5 -12l.1 1.3M10.5 -10.6l.1 1.2'
 ],
 knuckle:[
  'M-9 11Q-15 10 -16 3L-16 -5Q-15 -11 -9 -8C-8.5 -13 -3 -14 -.6 -10.5Q4 -16 8 -10Q15 -12 16 -5L15.8 -.5Q19 .5 18.6 4Q17 8 10 10.5Q1 14 -9 11Z',
  'M-9 -8l.3 3M-.6 -10.5l.3 3.3M8 -10l.2 3.9M15.8 -.5l-1.3 3',
  'M-6 4Q-.8 6 5 3'
 ],
 // Three-quarter view of fingers folded toward the cheek. The thumb lies on the far side.
 curl:[
  'M-9 12C-11 7 -13 2 -12 -5Q-11 -10 -7 -12Q-3 -15 1 -14C6 -17 13 -12 12 -8Q16 -4.5 12 -1Q14 3 9 5Q11 9 7 12Q-1 16 -9 12Z',
  'M1 -14Q8 -13 12 -8M4 -7Q10 -5 12 -1M3 -1Q8 .1 9 5',
  'M-9 -3Q-8 -8 -5 -9'
 ],
 soft:[
  'M-9 11C-14 9 -17 5 -17 -1Q-17 -10 -13 -10Q-10.7 -10 -9.5 -7.7C-9.4 -15 -3.1 -16 -1.4 -10.4C-.7 -17.5 6.2 -17.7 6.9 -10C9 -16 15.2 -14.4 15 -7L14.6 -3C19 -5 22.1 -.7 19.1 3.6Q15.7 9.3 9.4 11.7Q-.5 15 -9 11Z',
  'M-9.5 -7.7l.2 3M-1.4 -10.4l.1 3.6M6.9 -10l-.2 3.4M14.6 -3Q12.4 -1 12 1',
  'M-10 5Q-7 8 -3.8 8.2'
 ],
 open:[
  'M-9 12C-14 9 -16 6 -17 .5L-19 -6Q-20 -10.2 -16.3 -11Q-13.7 -11.6 -10.3 -6.8L-11 -13C-11.8 -18.1 -4.6 -19.2 -3.6 -13.4L-2.4 -9.8L-2.2 -16.6C-2 -22 5.4 -21.9 5.5 -16.3L5.3 -9.6L7.3 -14.2C9.3 -19.9 16.4 -17.4 14.7 -11.7L12.8 -3Q19.4 -9 21.5 -4.3C23.3 .4 16.1 7 11.4 10.8Q1.8 16.3 -9 12Z',
  'M-10.3 -6.8l1 2.6M-2.4 -9.8l.2 3.5M5.3 -9.6L5 -6M12.8 -3Q8.5 -.6 8.2 3.6',
  'M-8.3 -13.6l.7 2.5M.7 -16l-.1 2.8M10.6 -13l-.7 2'
 ],
 point:[
  'M-10 10Q-15 7 -16 1C-17 -8 -12.4 -12 -8.6 -8C-8.6 -12.4 -3.1 -14.8 -.8 -10.6C.3 -14.6 5.6 -15 7 -11L7.5 -14.7C8.3 -21.1 16.3 -20 15.6 -13.6L14.6 -4.4C19.3 -6.3 22 .1 18.2 4.7C12.5 12.2 2.5 15.7 -10 10Z',
  'M-8.6 -8L-8 -4.1M-.8 -10.6L-.6 -5.3M7 -11L6.5 -5M14.6 -4.4Q12 -2.8 11 1.6',
  'M-11 3.4Q-9 6 -5.5 6.6M11 -14.7l-.3 2'
 ],
 grip:[
  'M-11 10Q-17 6 -16.5 -2C-16 -9 -13 -12.3 -9 -10.6Q-5.6 -15.1 -.6 -12.5Q4 -15.6 8 -11.8C12.5 -13 16 -10 16 -4.8C19 .3 15.6 8.1 9.8 10.8Q-.3 16.8 -11 10Z',
  'M-9 -10.6Q-10 -8 -9.2 -5.3M-.6 -12.5Q-1.6 -9.7 -.6 -6.7M8 -11.8Q7 -10.4 7.1 -8.4',
  'M-12 1.4Q-11.5 4.8 -7.8 6.6',
  'M12.5 6C18 4 20 -2 16.3 -5.4C13.2 -8.6 7.6 -5.6 4.7 -2.6C1.9 .6 4.4 4.8 8 3.7L11 2.5'
 ]
};
function palm(ns,kind){
 const side=({back:'back',knuckle:'back',point:'back',curl:'edge',grip:'grip'})[kind]||'palm';
 const dorsal=side==='back';
 const [contour,crease,shine,thumb]=palmShapes[kind];
 return `<g data-palm="${kind}" data-surface="${side}" stroke-linecap="round" stroke-linejoin="round">
    <path d="${contour}" stroke="#68515e" stroke-width="1.95" fill="url(#${ns}skin)"/>
    ${dorsal?'<path d="M-9 4Q-6 7 2 7" stroke="#fffefa" stroke-width="2" opacity=".73" fill="none"/>':side==='palm'?'<path d="M-8 1Q-2 -2 3 .5M-6 5Q-2 6 1 5" stroke="#dda39e" stroke-width="1.25" fill="none"/><ellipse cx="-3" cy="2" rx="8" ry="5" fill="#ffb6b1" opacity=".18"/>':''}
    <path d="${crease}" fill="none" stroke="#ad7981" stroke-width="1.35"/>
    ${thumb?`<path d="${thumb}" fill="url(#${ns}skin)" stroke="#835c66" stroke-width="1.65"/>`:''}
    <path d="${shine}" stroke="#fffef9" stroke-width="1.65" opacity=".93" fill="none"/>
 </g>`;
}
function movingHand(ns,view,near){
 // The sleeve overlaps the wrist. In profile a relaxed fist leads and the trailing fingers curl inward.
 const tf=near?'translate(-26 13) rotate(58) scale(1.95 -2.01)':'translate(21 -16) rotate(53) scale(-2.12 2.08)';
 return `<g data-j="${view}-hand-${near?'near':'far'}"><g transform="${tf}">${palm(ns,near?'back':'grip')}</g></g>`;
}

// A side cel has its own pivot points in a 1254 x 1254 drawing. All joints face right.
// The Coopanion stage owns the final reflection, including the position of the wing.
images.push('profile');
function profileSVG(urls,ns){
  const cut=(name,d)=>`<clipPath id="${ns}p-${name}"><path d="${d}" clip-rule="evenodd"/></clipPath>`;
  const cel=(id)=>`<use href="#${ns}side-cel" clip-path="url(#${ns}p-${id})"/>`;
  const arm='M764 707Q839 761 756 807Q721 821 706 832L634 946Q599 965 559 941L538 899Q487 930 474 881Q464 842 498 839Q483 800 513 793L590 784Q602 779 623 758L660 750Q676 734 696 735Q710 712 730 722Z';
  // Sleeve-only clip stops cleanly at the embroidered cuff opening so our detailed 5-finger hand replaces the old round blob.
  const sleeve='M764 707Q839 761 756 807Q721 821 706 832L634 946Q599 965 559 941L548 914Q542 885 529 858Q516 834 503 821Q490 800 513 793L590 784Q602 779 623 758L660 750Q676 734 696 735Q710 712 730 722Z';
  const far='M908 843L922 775L937 735Q966 691 983 694L993 669H1080V933H969L931 882Z';
  const farSleeve='M908 843L922 775L937 735Q960 712 980 732L1026 792L1042 933H969L931 882Z';
  const wing='M272 772Q345 667 499 628Q572 609 572 644Q519 692 669 738L647 765L613 781Q595 796 549 797Q490 738 423 816Q431 742 367 747Q314 748 272 783Z';
  const tail='M45 875L154 847L234 917Q279 930 313 957L369 951Q381 974 404 973Q365 1009 433 1041L397 1065Q390 1090 427 1109L286 1145L39 1011Z';
  const body='M-10 -10H1264V654L1052 659L961 660L908 709L905 730L921 778L906 855L954 890L1056 1019L1036 1128L889 1110L865 1071Q846 1064 797 1106L811 1140L761 1152L675 1129L632 1119L660 1094Q588 1120 543 1090L525 1091L499 1110L416 1115L355 1086L329 1028L333 971L312 963L275 936L242 932L183 857L22 883L-10 831Z';
  const nearHand=movingHand(ns,'p',true),farHand=movingHand(ns,'p',false);
  const leg=i=>`<g data-j="p-leg${i}" stroke-linejoin="round" stroke-linecap="round">
     <path data-j="p-limb${i}" fill="url(#${ns}${i?'stocking':'locks'})" stroke="#594968" stroke-width="4.4"/>
     <g data-j="p-boot${i}">${cel('boot')}</g></g>`;
  return `<defs>
    <image id="${ns}side-cel" width="1254" height="1254" href="${xml(urls.profile||urls.idle)}"/>
    ${cut('tail',tail)}${cut('arm',arm)}${cut('sleeve',sleeve)}${cut('wing',wing)}
    ${cut('boot','M846 1175L868 1179L890 1173Q915 1145 932 1158L950 1153L1012 1174V1254H844Z')}
    ${cut('far',far)}${cut('far-sleeve',farSleeve)}
    ${cut('whole',body)}
    ${cut('core','M0 0H1254V1254H0Z '+arm.replace('M764 707','M764 709'))}
    ${cut('covered','M0 0H1254V1254H0Z '+wing)}
    ${cut('skirt','M0 0H1254V1254H0Z '+tail)}
    <linearGradient id="${ns}stocking" x1="0" y1="0" x2="0.24" y2="1"><stop stop-color="#afa2cc"/><stop offset=".5" stop-color="#e9e0f7"/><stop offset="1" stop-color="#fffaff"/></linearGradient>
    <linearGradient id="${ns}locks" x1="0" y1="1" x2=".4" y2="0"><stop stop-color="#bdaed9"/><stop offset=".65" stop-color="#e5def5"/><stop offset="1" stop-color="#fcf9ff"/></linearGradient>
  </defs>
  <g data-j="profile" data-profile="right" opacity="0" display="none">
    <g transform="translate(-27 19) scale(.5)">
      ${articulatedTail(ns,'p-tail',cel('tail'))}
      <g data-j="p-far">${farHand}${cel('far-sleeve')}</g>
      ${leg(0)}${leg(1)}
      <g data-j="p-upper">
        <path d="M263 771C326 686 445 629 543 610L572 600Q540 670 692 711L766 682L810 758L734 835L562 926L493 897Q427 911 372 899Q349 888 313 874C408 879 414 823 433 797L402 764Q350 736 263 771Z" fill="url(#${ns}locks)"/>
        <path d="M298 773Q437 691 529 700Q514 820 405 841Q525 803 590 722Q598 818 499 864Q608 841 631 780L677 753L753 707" fill="#cdbfe5" stroke="#ad9eca" stroke-width="3"/>
        <path d="M453 882Q544 901 656 799L713 767Q757 761 778 729L798 785Q745 846 667 881L596 959L503 937Q481 937 453 882Z" fill="url(#${ns}silk)" stroke="#897aa2" stroke-width="3.4"/>
        <path d="M520 913Q651 873 705 812Q649 876 636 898L587 940Z" fill="#d7caed"/>
        <g clip-path="url(#${ns}p-core)"><g clip-path="url(#${ns}p-covered)"><g clip-path="url(#${ns}p-skirt)">${cel('whole')}</g></g></g>
        <g data-j="p-wing">${cel('wing')}</g>
        <g data-j="p-arm">${nearHand}${cel('sleeve')}</g>
        <g data-j="p-blink" opacity="0">
          <path d="M872 487Q954 428 1018 491L1015 531L1002 568L938 558L905 540Z" fill="#ffefe9"/>
          <path d="M889 489Q947 539 1008 504Q954 557 889 489Z" fill="#59475f" stroke="#493a53" stroke-width="4" stroke-linejoin="round"/>
        </g>
      </g>
    </g>
  </g>`;
}
// Bend the knee between the hip and the planted ankle. The boot has its own roll at toe-off.
function sideStep(i,phase,reach,lift,air,impact,move,shape){
  const p=phase+i*PI,back=cos(p),stride=-Math.asin(.96*sin(p))/Math.asin(.96);
  const swing=Math.max(0,-back),heel=Math.max(0,back);
  const hx=754+(i?18:-18),hy=980;
  const ax=hx+stride*reach*(1-air)-air*(i?75:147);
  const ay=(i?1175:1154)-swing*swing*lift*(1-air)-air*(i?30:74)+impact*heel*(1-air);
  const kx=mix(hx,ax,.51)+20+44*swing*reach/165+air*31,ky=mix(hy,ay,.54)-swing*15;
  const q=(x,y)=>xy(x,y);
  shape('p-limb'+i,`M${q(hx-49,hy)}Q${q(kx-64,ky-17)} ${q(ax-39,ay+9)}L${q(ax+34,ay+16)}Q${q(kx+52,ky+4)} ${q(hx+41,hy)}Z`);
  const toeOff=smooth(-stride,.22,.95)*(1-.46*heel),roll=smooth(stride,.29,.94);
  const pitch=air*(i?21:34)+(1-air)*(toeOff*23+swing*11-roll*10)*reach/142;
  move('p-boot'+i,tr(ax,ay)+rot(pitch,0,0)+zoom(i?.96:.91)+tr(-884,-1175));
}
// The power stroke of each beat precedes the lift of the body. Flight never advances the leg cycle.
function locomotion(){
  let air=0,beat=0,yaw=0,heading=0,phase=0,power=0,running=0,climbing=0;
  return (m,dt,s,{set,op,move,shape})=>{
    const a=m.travel,ascending=!!a?.climb;
    const approach=(v,target,seconds)=>v+clamp(target-v,-dt/seconds,dt/seconds);
    // Five headings, in 45 degree increments. Hysteresis keeps a shallow diagonal
    // from flickering between cels at a sector boundary or on the last subpixel.
    if(!a)heading=0;
    else if(Math.hypot(a.dx,a.dy)>.01){
      const angle=Math.atan2(Math.abs(a.dx),Math.abs(a.dy))*180/PI;
      const last=Math.abs(heading);
      const turn=angle<(last===0?25:20)?0:angle>(last===2?65:70)?2:1;
      heading=turn*Math.sign(a.dx);
    }
    yaw=approach(yaw,heading,.079);
    climbing=approach(climbing,+ascending,.16);
    if(air===0&&a?.fly)beat=.16;
    air=approach(air,a?.fly||0,a?.fly>.25?.145:.19);
    const k=ease(air),angle=Math.abs(yaw);
    const front=1-smooth(angle,.18,.76),profile=smooth(angle,1.24,1.82);
    const quarter=sat(1-front-profile);
    beat=(beat+dt*2*PI*(1.18+1.12*climbing))%(2*PI);
    const stroke=sin(beat+.18*sin(beat)),sweep=k*(12+29*stroke);
    const rise=k*(3.5*cos(beat-.28)-1.5);
    const face=m.facing??1;
    const direction=yaw<0?'left':'right';
    set('profile','data-profile',direction);
    set('quarter','data-quarter',direction);
    // Keep the outgoing cel facing its original direction until it turns through front.
    move('turn',face*yaw<0?'translate(569 0) scale(-1 1)':'translate(0 0)');
    set('body','data-flight',k.toFixed(3));
    set('body','data-climb',ascending?'yes':'no');
    // Counter the host's card-thin turn without introducing a second mirror.
    const compensate=1/Math.max(.22,Math.abs(face));
    move('body',tr(128,0)+' scale('+compensate.toFixed(4)+' 1) translate(-113.8 0) scale(.4)');
    op('front',front);op('profile',profile);op('quarter',quarter);
    set('profile','display',profile>0?'inline':'none');
    set('quarter','display',quarter>0?'inline':'none');
    set('front','display',front>0?'inline':'none');
    if(a)phase=a.phase;
    power=approach(power,a?.strength||0,.085);
    running=approach(running,+(a?.gait==='run'||a?.gait==='chase'),.125);
    if(quarter>0)quarterPose(a,phase,power,running,k,climbing,beat,stroke,rise,m.blink,{move,op,shape});
    if(profile>0){
      const stride=sin(phase),spring=1-Math.abs(cos(phase));
      const active=power*(1-k);
      // Grounded foot-pivot posture eliminates side-to-side wobble and foot-sliding during walk/run.
      const tilt=(running*1.85+.45+.24*cos(phase*2))*active-climbing*k*4.8;
      const reach=power*(a?.gait==='tiptoe'?52:92+running*42);
      const bounce=(1.9+running*2.9)*spring*active;
      const lift=power*(38+running*34);
      const dip=a?.gait==='skip'?Math.max(0,stride)**1.35*4.6*active:0;
      move('profile',tr(0,-bounce-dip-11*k+rise)+rot(tilt,350,607));
      move('p-upper',rot(.18*cos(phase*2)*active,758,1000));
      sideStep(0,phase,reach,lift,k,bounce,move,shape);
      sideStep(1,phase,reach,lift,k,bounce,move,shape);
      const pump=stride*active;
      move('p-arm',rot(-24+23*pump+24*k,769,731));
      move('p-far',tr(-34*(1-pump)*(1-k),0)+rot(12+8*pump-15*k,889,775));
      move('p-hand-near',tr(540,860)+rot(-6*pump-10*k,0,0)+' scale(.88)');
      move('p-hand-far',tr(998,756)+rot(5*pump+12*k,0,0)+' scale(.86)');
      op('p-blink',smooth(m.blink||0,.23,.72));
      move('p-wing',rot(1.5+2.6*cos(phase*2-.8)*active+k*(17+36*stroke),649,749));
    }
    return {sweep,rise,k,stroke,power,running,phase,beat};
  };
}

// Three-quarter view. Both eyes are visible and the far wing is foreshortened.
images.push('quarter');
function quarterSVG(urls,ns){
  const id=key=>ns+'q-'+key;
  const crop=key=>'url(#'+id(key)+')';
  const limb=key=>`<use href="#${id('source')}" clip-path="${crop(key)}"/>`;
  const layer=key=>`<g data-j="q-${key}">${limb(key)}</g>`;
  const clip=(key,path)=>`<clipPath id="${id(key)}"><path d="${path}" clip-rule="evenodd"/></clipPath>`;
  const outer='M-8 -8H1260V594L998 600L949 609L906 644L889 657L892 695L881 721L855 729L847 800L865 873L920 919L1029 1084L802 1084L787 1031Q763 1033 734 1056L699 1065L712 1110L568 1105L607 1046Q557 1058 505 1045L477 1083L406 1091L277 1071L242 973L142 862L41 797L-8 805Z';
  const pieces={
    left:'M191 758Q228 667 428 607Q479 591 488 615L476 631Q488 678 597 696L600 726Q555 722 549 748Q509 735 467 771Q409 713 357 796Q340 728 281 725Q234 717 198 765Z',
    right:'M889 660Q943 654 948 618Q957 593 1018 620Q1116 652 1155 758L1113 733Q1044 702 1040 774Q1012 741 994 739C997 687 948 664 917 698L888 717L856 725Q902 701 889 660Z',
    tail:'M16 873L52 823L147 815Q153 873 216 916L253 936L317 950L328 940Q336 955 360 953C298 1001 373 996 383 1024Q322 1056 396 1082L355 1130H157L32 977Z',
    arm:'M647 680Q712 687 687 745Q665 766 632 786L611 805Q571 901 541 921Q514 935 463 888Q414 914 405 858Q408 824 437 822Q420 783 451 782Q515 774 549 748Q553 724 591 721Q620 729 647 680Z',
    far:'M836 734Q851 718 881 729L920 696Q963 670 986 704Q1012 750 942 776C961 861 920 921 864 874L861 823L831 785Z',
    boot:'M748 1161L785 1167Q822 1127 843 1145L878 1141L925 1205L889 1255H749Z'
  };
  // Sleeve-only clips stop right at the embroidered cuff opening so crisp 5-finger chibi hands emerge cleanly.
  const armSleeve='M647 680Q712 687 687 745Q665 766 632 786L611 805Q571 901 541 921Q514 935 480 894Q466 864 452 838Q436 816 435 796Q438 782 451 782Q515 774 549 748Q553 724 591 721Q620 729 647 680Z';
  const farSleeve='M836 734Q851 718 881 729L906 724Q932 750 946 782C961 861 920 921 864 874L861 823L831 785Z';
  const nearHand=movingHand(ns,'q',true),farHand=movingHand(ns,'q',false);
  const keep=['left','right','tail','arm','far'];
  const leg=i=>`<g stroke-linejoin="round"><path data-j="q-leg${i}" fill="url(#${ns}${i?'locks':'stocking'})" stroke="#514363" stroke-width="4"/><g data-j="q-sole${i}">${limb('boot')}</g></g>`;
  return `<defs>
    <image id="${id('source')}" width="1254" height="1254" href="${xml(urls.quarter||urls.idle)}"/>
    ${clip('whole',outer)}${Object.entries(pieces).map(([name,d])=>clip(name,d)).join('')}
    ${clip('arm-sleeve',armSleeve)}${clip('far-sleeve',farSleeve)}
    ${keep.map(key=>clip('without-'+key,'M-10 -10H1270V1270H-10Z '+pieces[key])).join('')}
  </defs>
  <g data-j="quarter" data-quarter="right" opacity="0" display="none">
    <g transform="translate(-21 19) scale(.5)">
      ${articulatedTail(ns,'q-tail',limb('tail'))}<g data-j="q-right">
        <path d="M875 697Q931 644 972 649Q1006 671 1022 750Q968 719 907 756L875 747Z" fill="url(#${ns}feather)" stroke="#786b9e" stroke-width="3"/>
        ${limb('right')}
      </g>
      ${leg(1)}${leg(0)}
      <g data-j="q-coat">
        <path d="M185 742Q310 608 484 581L590 633L667 772L568 868L426 864Q378 916 312 892Q400 847 358 772Q287 699 185 742Z" fill="url(#${ns}locks)"/>
        <path d="M235 712Q387 721 463 643Q433 779 336 804Q479 775 535 689Q520 809 418 841Q561 834 607 718" fill="#d7cbec" stroke="#b6a6d3" stroke-width="3"/>
        <path d="M394 852Q524 859 603 745L669 682L702 792Q574 917 428 932Q466 915 478 885Q433 897 394 852Z" fill="url(#${ns}locks)" stroke="#89769f" stroke-width="3"/>
        <path d="M442 871Q551 852 617 772Q568 858 468 883M483 909Q526 879 555 864Q539 887 483 909" fill="#c9b8e0"/>
        <path d="M802 656C913 658 916 703 952 754Q998 812 938 851Q941 881 887 887L802 832Z" fill="url(#${ns}locks)" stroke="#756389" stroke-width="3.2"/>
        <path d="M923 740Q966 809 918 856Q976 826 955 781Z" fill="#cdbfe5"/>
        <g data-j="q-far">
          <path d="M762 735Q788 690 851 728L901 746L869 823Q805 816 762 735Z" fill="url(#${ns}silk)" stroke="#6a587c" stroke-width="3.6"/>
          <path d="M804 771Q820 740 849 737Q827 750 822 794" fill="#d4c6e8"/>
          ${farHand}${limb('far-sleeve')}
        </g>
        <path d="M797 777Q864 777 868 852L889 885L834 871L802 856Z" fill="url(#${ns}silk)" stroke="#6f5d80" stroke-width="3.2"/>
        ${keep.reduce((inside,key)=>`<g clip-path="${crop('without-'+key)}">${inside}</g>`,limb('whole'))}
        ${layer('left')}
        <g data-j="q-arm">${nearHand}${limb('arm-sleeve')}</g>
        <g data-j="q-blink" opacity="0">
          <path d="M685 478L731 457L777 434L837 455L845 526L826 550L753 540L703 509Z M912 473L946 454L951 480L936 529L918 537L908 521Z" fill="#ffefe9"/>
          <path d="M704 478Q761 541 834 491Q766 563 704 478Z M911 488Q920 503 939 477Q922 516 911 488Z" stroke="#493a55" fill="#604d68" stroke-width="4" stroke-linejoin="round"/>
        </g>
      </g>
    </g>
  </g>`;
}
function quarterPose(a,phase,power,run,fly,climb,beat,stroke,rise,blink,{move,op,shape}){
  const ground=power*(1-fly),swing=sin(phase)*ground;
  const bob=(1-Math.abs(cos(phase)))*(1.8+run*2.7)*ground;
  const hop=a?.gait==='skip'?Math.max(0,swing)**1.35*4.5:0;
  // Pivot around planted feet center (307, 606) for smooth, wobble-free diagonal walking.
  const tilt=(run*1.4+.35+.2*cos(phase*2))*ground-fly*climb*3.2;
  move('quarter',tr(0,-bob-hop-11*fly+rise)+rot(tilt,307,606));
  move('q-coat',rot(.28*swing,652,989));
  // In three-quarter view the step also advances toward the viewer. The two soles
  // follow separate tracks so the rear boot passes behind, never through the near boot.
  const stride=(a?.gait==='tiptoe'?32:55+run*12)*ground;
  const depth=(a?.gait==='tiptoe'?18:29+run*5)*ground;
  for(let i=0;i<2;i++){
    const p=phase+(i?PI:0),swingFoot=Math.max(0,cos(p));
    const lead=Math.asin(.92*sin(p))/Math.asin(.92);
    const hx=i?722:569,ax=(i?736:588)+stride*lead-fly*(i?40:65);
    const lift=swingFoot*swingFoot*(44+run*32)*ground;
    // The toe rolls up at contact. Leave room for the back of the heel at the stage floor.
    const heelRoom=(11+5*run)*ground*Math.max(0,lead)**2;
    const ay=1176-(i?48:19)*ground+lead*depth-lift+2*bob-heelRoom-fly*(i?56:76);
    const knee=mix(hx,ax,.46)+8+lift*.64,ky=1070-lift*.35;
    shape('q-leg'+i,`M${xy(hx-45,978)}Q${xy(knee-43,ky-22)} ${xy(knee-43,ky)}L${xy(ax-36,ay+9)}L${xy(ax+37,ay+12)}Q${xy(knee+43,ky+15)} ${xy(knee+42,ky)}L${xy(hx+42,978)}Z`);
    const pitch=fly*(i?17:31)+ground*(swingFoot*12-8*lead);
    move('q-sole'+i,tr(ax,ay)+rot(pitch,0,0)+zoom(i?.84:.91)+tr(-790,-1175));
  }
  move('q-arm',rot(-39+(20+4*run)*swing+45*fly,651,710));
  move('q-far',tr((16+34*swing)*(1-fly),0)+rot(33-(25+4*run)*swing-39*fly,847,748));
  move('q-hand-near',tr(472,852)+rot(-6*swing-9*fly,0,0)+' scale(.88)');
  move('q-hand-far',tr(924,752)+rot(5*swing+11*fly,0,0)+' scale(.86)');
  const flap=2.6*cos(phase*2-.62)*ground+fly*(12+32*stroke);
  move('q-left',rot(flap,578,718));
  move('q-right',rot(-flap*.93,892,702));
  op('q-blink',smooth(blink||0,.3,.78));
}

// Two overlapping sections keep the scales continuous where the tip curls away from the root.
function articulatedTail(ns,key,art,front=false){
 const a=ns+key+'-root',b=ns+key+'-end';
 const root=front?'M350 390H605V546H350Z':'M209 725H560V1200H209Z';
 const tip=front?'M350 532H605V670H350Z':'M-30 725H227V1200H-30Z';
 return `<defs><clipPath id="${a}"><path d="${root}"/></clipPath><clipPath id="${b}"><path d="${tip}"/></clipPath></defs>
  <g data-j="${key}"><g clip-path="url(#${a})">${art}</g>
    <g data-j="${key}-tip"><g clip-path="url(#${b})">${art}</g></g>
  </g>`;
}
// Separate drawing layers for joints that stay live during each routine.
function dragonSVG(urls,ns){
 const href=id=>'#'+ns+id;
 const paint=id=>'url('+href(id)+')';
 const sprite=(id,src)=>`<image id="${ns+id}" width="569" height="640" href="${xml(src)}"/>`;
 const crop=(name,d)=>`<clipPath id="${ns+name}"><path d="${d}" clip-rule="evenodd"/></clipPath>`;
 const use=(id,clip='')=>`<use href="${href(id)}" ${clip?'clip-path="'+paint(clip)+'"':''}/>`;
 const group=(name,content)=>`<g data-j="${name}">${content}</g>`;
 const top='M-10 -10H590V302L493 302L432 296L424 327L395 339L370 322L354 310C345 348 198 356 185 310L147 320L100 318L93 302H-10Z';
 const middle='M-9 286H101L118 282L142 298L178 307Q189 304 199 316Q270 343 347 310L364 303L392 308L417 274L447 267L474 276L494 283L579 285V658H-9Z';
 const tail='M451 438Q467 411 491 439Q500 416 517 424L539 430L573 457V649H385L388 598Q441 608 464 559L478 546Q460 493 424 468Q442 466 451 438Z';
 const cropTail='M452 441Q467 415 491 442Q501 420 521 427L539 432L571 457V647H387L390 599Q443 610 466 560L481 546Q462 491 427 467Q444 466 452 441Z';
 const eye=(i)=>group('lid'+i,use('shut','eye'+i));
 const joint=(n,id)=>group(n,use('still',id));
 const gradient=(name,colors)=>`<linearGradient id="${ns+name}" x1="0" y1="0" x2=".24" y2="1">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
 const sparkle='M0 -19Q2 -3 14 0Q2 3 0 19Q-2 3 -14 0Q-2 -3 0 -19Z';
 const heart='M0 15C-5 11 -24 -3 -15 -12Q-7 -20 0 -10Q7 -20 15 -12C24 -3 5 11 0 15Z';
 const cuff=i=>group('arm'+i,`<path data-j="sleeve${i}" fill="url(#${ns}silk)" stroke="#675b79" stroke-width="2.2"/>
   <path data-j="seam${i}" fill="none" stroke="#b7adcf" stroke-width="2.15" stroke-linecap="round"/>
   <g data-j="cuff${i}"><path d="M-21 9Q-26 6 -23 -1Q-26 -10 -18 -16Q-10 -20 -5 -18Q0 -22 7 -18Q21 -17 22 -8Q26 0 20 9Q0 22 -21 9Z" fill="url(#${ns}silk)" stroke="#776889" stroke-width="1.7"/>
   <path d="M-18 -10Q-11 -2 -13 5M-7 -15L-6 -9M14 -11Q9 -6 12 3" fill="none" stroke="#d1c9e2" stroke-width="2.4"/>
   <path d="M-19 -11Q-6 -21 19 -13M-12 -19Q-2 -24 12 -19" fill="none" stroke="#a99bc4" stroke-width="1.7"/>
   <path d="M-5 -18L0 -25L5 -18L0 -13Z" fill="#d8d2f7" stroke="#797092" stroke-width="1.6"/></g>`);
 const hand=i=>group('hand'+i,'<g transform="'+(i?'scale(-1 1)':'translate(0 0)')+'">'+
  Object.keys(palmShapes).map(kind=>group('h-'+kind+i,palm(ns,kind))).join('')+'</g>');
 // Seamless borderless inner-sleeve cover conceals the baked round blobs in idle.webp without leaving any outline ring.
 const restCover=i=>group('restCover'+i,`<g transform="${i?'translate(547 -1) scale(-1 1)':''}">
   <path d="M149 424Q153 410 177 412Q198 411 199 430L194 442Q190 454 176 454Q157 455 151 439Z" fill="url(#${ns}silk)"/>
   <path d="M151 432C151 414 195 414 197 430Q196 449 175 450Q154 448 151 432Z" fill="url(#${ns}cuffShade)" stroke="#87779f" stroke-width="1.6"/>
   <path d="M153 419Q168 410 190 416" fill="none" stroke="#b5a8cd" stroke-width="1.8" stroke-linecap="round"/>
 </g>`);
 const aStar='M0 -13Q1.6 -2 10 0Q1.6 2 0 13Q-1.6 2 -10 0Q-1.6 -2 0 -13Z';
 const aPetal='M0 -10Q7 -4 4 7Q0 12 -4 7Q-7 -4 0 -10Z';
 return `<defs>
  ${sprite('still',urls.idle)}${sprite('shut',urls['idle-blink'])}
  ${Object.entries(parts).map(([name,d])=>crop(name,d)).join('')}
  ${crop('head',top+'M217 10L262 -8L319 2L307 42L263 34L251 47L234 53L219 48Z')}
  ${crop('tail',tail)}
  ${crop('dress',middle+'M-5 385L60 377L82 369L103 363Q95 383 125 400Q104 422 105 436Q82 419 65 454L50 460H-5Z M449 367Q484 374 532 404L578 425V451L557 446Q524 425 509 421Q498 420 490 438Q464 409 451 435Q451 425 431 402Q450 389 449 367Z '+cropTail+'M210 583L230 582L260 589L266 604L273 650H193L199 610L209 609Z M278 602L298 604Q319 614 342 613L352 650H275Z')}
  ${gradient('silk',['#ffffff','#fbf8ff','#e6def5','#c1b4dd'])}
  ${gradient('feather',['#f3ecff','#dcd3fa','#bba9df','#a193cb'])}
  ${gradient('skin',['#fffaf5','#fff3ec','#f7ded7'])}
  ${gradient('ice',['#f2fcff','#85d5fc','#9d95ed'])}
  ${gradient('love',['#fff1fa','#ffb5d9','#de7fb8'])}
  ${gradient('screen',['#34345d','#202343'])}
  <radialGradient id="${ns}cuffShade" cx=".48" cy=".42" r=".6"><stop offset="0" stop-color="#c9bee3"/><stop offset=".68" stop-color="#dad1ee"/><stop offset="1" stop-color="#ede7f9"/></radialGradient>
  <radialGradient id="${ns}glow"><stop stop-color="#a4dfff" stop-opacity=".85"/><stop offset="1" stop-color="#aca7ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="${ns}auraHalo"><stop offset="0" stop-color="#d5efff" stop-opacity=".44"/><stop offset=".54" stop-color="#c2b8ff" stop-opacity=".22"/><stop offset="1" stop-color="#9fb8ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="${ns}orbGlow"><stop offset="0" stop-color="#ffffff" stop-opacity=".98"/><stop offset=".45" stop-color="#98dcff" stop-opacity=".82"/><stop offset="1" stop-color="#b5a6ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="${ns}rose"><stop stop-color="#ff96a6" stop-opacity=".84"/><stop offset="1" stop-color="#fc9ea9" stop-opacity="0"/></radialGradient>
  <linearGradient id="${ns}windL" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".85"/><stop offset=".5" stop-color="#9cdbff" stop-opacity=".75"/><stop offset="1" stop-color="#b8b0ff" stop-opacity="0"/></linearGradient>
  <linearGradient id="${ns}windR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".85"/><stop offset=".5" stop-color="#b6c6ff" stop-opacity=".75"/><stop offset="1" stop-color="#9cdbff" stop-opacity="0"/></linearGradient>
  <path id="${ns}spark" d="${sparkle}" fill="url(#${ns}ice)" stroke="#fafcff" stroke-width="1.7"/>
  <path id="${ns}aStarIce" d="${aStar}" fill="#effaff" stroke="#7bc0ff" stroke-width="1.45"/>
  <path id="${ns}aStarLilac" d="${aStar}" fill="#faf6ff" stroke="#a796f2" stroke-width="1.45"/>
  <path id="${ns}aPetal" d="${aPetal}" fill="#f2f9ff" stroke="#99aef0" stroke-width="1.35"/>
  <path id="${ns}hearty" d="${heart}" fill="url(#${ns}love)" stroke="#fff4fb" stroke-width="2.6"/>
  <path id="${ns}tone" d="M-9 1V-22L14 -27V-4C15 7 0 10 1 1C2 -3 6 -5 10 -5V-17L-5 -14V2C-5 12 -21 16 -20 7Q-20 1 -9 1Z" fill="#96b5fa" stroke="#f7f3ff" stroke-width="1.8"/>
 </defs>
 <g data-j="body" transform="translate(14.2 0) scale(.4)">
 <g data-j="auraBack">
   <ellipse data-j="auraBloom" cx="284" cy="340" rx="262" ry="252" fill="url(#${ns}auraHalo)" opacity=".55"/>
   <g data-j="auraRingA" fill="none" stroke="#96d4ff" stroke-width="2.3" stroke-linecap="round" opacity=".38">
     <path d="M90 222A228 214 0 0 1 464 202" stroke-dasharray="16 14 4 14"/>
     <path d="M482 448A228 214 0 0 1 100 474" stroke-dasharray="12 16 3 14"/>
   </g>
   <g data-j="auraRingB" fill="none" stroke="#c3b6ff" stroke-width="1.9" stroke-linecap="round" opacity=".34">
     <path d="M62 365A224 205 0 0 1 155 154" stroke-dasharray="8 12"/>
     <path d="M418 158A224 205 0 0 1 510 356" stroke-dasharray="8 12"/>
   </g>
   <g data-j="auraGround" opacity="0">
     <ellipse cx="284" cy="616" rx="126" ry="18" fill="none" stroke="#8fd6ff" stroke-width="2.6" stroke-dasharray="18 10" opacity=".78"/>
     <ellipse cx="284" cy="616" rx="86" ry="11" fill="none" stroke="#cfc3ff" stroke-width="1.9" opacity=".68"/>
   </g>
   <g data-j="auraWind" opacity="0" fill="none" stroke-linecap="round">
     <g data-j="auraWind0">
       <path d="M118 398Q42 384 -10 426" stroke="url(#${ns}windL)" stroke-width="5.2"/>
       <path d="M98 440Q36 446 -6 478" stroke="url(#${ns}windL)" stroke-width="3.2"/>
       <path d="M132 356Q64 334 12 364" stroke="url(#${ns}windL)" stroke-width="2.6"/>
     </g>
     <g data-j="auraWind1">
       <path d="M452 398Q528 384 580 426" stroke="url(#${ns}windR)" stroke-width="5.2"/>
       <path d="M472 440Q534 446 576 478" stroke="url(#${ns}windR)" stroke-width="3.2"/>
       <path d="M438 356Q506 334 558 364" stroke="url(#${ns}windR)" stroke-width="2.6"/>
     </g>
   </g>
   ${[0,1,2,3].map(i=>group('aStar'+i,use(i%2?'aStarLilac':'aStarIce'))).join('')}
   ${[0,1,2].map(i=>group('aPetal'+i,use('aPetal'))).join('')}
   ${[0,1,2].map(i=>group('aOrb'+i,`<rect x="-8" y="-8" width="16" height="16" fill="url(#${ns}orbGlow)"/>`)).join('')}
 </g>
 <g data-j="turn">
 ${profileSVG(urls,ns)}
 ${quarterSVG(urls,ns)}
 </g>
 <g data-j="torso">
   <g data-j="front">
   ${articulatedTail(ns,'tail',use('still','tail'),true)}

   <path fill="#ddd4f3" stroke="#857a9e" stroke-width="1.5" d="M66 455Q71 424 101 377L126 392L122 441Q83 431 66 455Z"/>
   <path fill="#eee5f9" stroke="#867b98" stroke-width="1.4" d="M438 432L439 387Q488 366 525 432L484 449Z"/>
   <path fill="#f8f4fc" stroke="#cec2e3" stroke-width="1.5" d="M418 493Q442 384 485 396Q507 401 523 430L517 439L487 444L459 526Z"/>
   <g data-j="folded">${joint('left','left')}${joint('right','right')}</g>
   ${joint('shoe0','shoe0')}
   <g data-j="shoe1"><g transform="translate(546 0) scale(-1 1)">${use('still','shoe0')}</g></g>
   ${use('still','dress')}
   <g data-j="wingSpan" opacity="0">
    ${[0,1].map(i=>`<g data-j="flightWing${i}"><path fill="url(#${ns}silk)" stroke="#574872" stroke-width="3" stroke-linejoin="round" d="M52 16Q27 -16 15 -45Q11 -61 2 -55C-66 -40 -122 -11 -167 54Q-113 22 -81 72Q-53 34 -13 60Q13 34 50 54Q60 38 52 16Z"/><path fill="url(#${ns}feather)" stroke="#9386b5" stroke-width="2.2" d="M46 23Q25 -8 7 -42Q-76 -17 -153 44Q-106 23 -80 69Q-48 33 -13 57Q16 31 51 51Q55 35 46 23Z"/><path d="M-81 69Q-47 9 6 -43L-13 57M51 51Q51 8 6 -43" fill="none" stroke="#aa9cc8" stroke-width="7"/><path d="M-81 69Q-47 9 6 -43L-13 57M51 51Q51 8 6 -43" fill="none" stroke="#fcfaff" stroke-width="3.6"/></g>`).join('')}
   </g>
   <g data-j="head">
     ${joint('tuft','tuft')}${use('still','head')}
     ${eye(0)}${eye(1)}
     <g data-j="brows" fill="none" stroke-width="3.3" stroke="#64526b" stroke-linecap="round">
       <path d="M192 238Q211 242 229 251M310 250Q328 241 346 236"/>
     </g>
     <g data-j="blush" fill="url(#${ns}rose)"><ellipse cx="214" cy="308" rx="25" ry="12"/><ellipse cx="328" cy="306" rx="25" ry="12"/></g>
     <path data-j="lip" stroke-linecap="round" fill="#ec9a9b" stroke="#a15d69" stroke-width="2"/>
   </g>
   ${restCover(0)}${restCover(1)}
   ${[0,1].map(i=>group('patch'+i,`<g transform="${i?'translate(553 -2) scale(-1 1)':''}">
     <path d="M155 421Q172 405 198 404Q208 413 199 432Q196 445 187 461L155 465Z" fill="#c0b3da"/>
     <path d="M148 429Q146 408 174 410Q187 400 205 391Q205 416 198 434Q186 454 173 449Q156 447 151 464Q146 453 149 435Z" fill="url(#${ns}silk)" stroke="#786990" stroke-width="1.75"/>
     <path d="M150 433Q176 408 187 412L174 435Q183 425 199 417Q193 438 180 442C168 444 159 442 153 451Z" fill="#e7dff5"/>
     <path d="M152 436Q177 427 183 412M156 443Q172 435 184 440M185 446Q195 442 197 430" stroke="#b0a3c8" stroke-width="1.7" fill="none"/>
    </g>`)).join('')}
   ${cuff(0)}${cuff(1)}
   <g data-j="props">
     <g data-f="cup">
       <g data-j="mug">
         <path d="M35 -20Q71 -24 54 -1Q48 9 34 8" fill="none" stroke="#716b9a" stroke-width="11"/><path d="M35 -20Q71 -24 54 -1Q48 9 34 8" fill="none" stroke="#eef4ff" stroke-width="7"/>
         <path d="M-43 -30Q-43 21 -24 26H22Q43 20 43 -30Z" fill="url(#${ns}ice)" stroke="#615578" stroke-width="3"/>
         <ellipse cy="-30" rx="43" ry="10" stroke="#766e97" stroke-width="2.6" fill="#feffff"/><ellipse cy="-28" rx="36" ry="6.7" fill="#ca8c69"/>
         <path d="M-37 -13Q0 -1 37 -13" stroke="white" fill="none" stroke-width="3"/><path d="M0 -12l4 10 9 1 -8 6 2 10 -7 -5 -9 5 2 -10 -7 -6 10 -1Z" fill="white"/>
         ${[0,1,2].map(i=>`<path data-j="steam${i}" d="M0 0q-8 -10 0 -20t0 -19" fill="none" stroke="#b9acd9" stroke-linecap="round" stroke-width="3.6"/>`).join('')}
       </g>
     </g>
     <g data-f="terminal">
       <g data-j="term">
         <rect x="-92" y="-66" width="184" height="106" rx="15" fill="url(#${ns}screen)" stroke="#7673aa" stroke-width="4"/>
         <path d="M-88 -42H88" stroke="#8581af" stroke-width="2"/>
         <circle cx="-73" cy="-54" r="4" fill="#f3acc4"/><circle cx="-60" cy="-54" r="4" fill="#ffdf9f"/><circle cx="-47" cy="-54" r="4" fill="#93e0d2"/>
         <path d="M-43 -24H-11 M-27 -24V6 M0 -24H14Q27 -24 27 -16T16 -9H7 M16 -9Q30 -9 30 0T14 8H0" fill="none" stroke="#f2f4ff" stroke-linecap="round" stroke-width="6.5"/>
         <path data-j="cmd" fill="none" stroke="#a3dbff" stroke-linecap="round" stroke-linejoin="round" stroke-width="5"/>
         <rect x="-70" y="19" rx="4" width="140" height="7" fill="#4f5379"/><rect data-j="progress" x="-70" y="19" width="0" height="7" rx="4" fill="#a4ebdf"/>
         <path d="M-90 37H90L110 54Q111 61 96 61H-95Q-111 60 -110 54Z" fill="url(#${ns}silk)" stroke="#645c88" stroke-width="2.8"/>
         <path d="M-79 47H79" stroke="#7d81b2" stroke-width="6" stroke-dasharray="9 3"/>
       </g>
       ${[0,1].map(i=>`<rect data-j="keyTap${i}" x="-4.7" y="-3.3" width="9.4" height="6.6" rx="1.6" fill="#6ed7ff"/>
         <g data-j="keyCuff${i}" stroke-linejoin="round" stroke-linecap="round">
           <path d="M-53 -17Q-34 -26 -11 -14Q-4 -7 -9 9Q-34 15 -50 4" fill="url(#${ns}silk)" stroke="#746586" stroke-width="1.9"/>
           <path d="M-24 -16Q-29 -4 -22 10M-18 -14Q-23 -4 -16 9M-45 -14Q-39 -15 -33 -12" fill="none" stroke="#b7a7d2" stroke-width="2"/>
         </g>`).join('')}
     </g>
     <g data-f="book">
       <g data-j="pages">
        <path d="M-86 -40Q-50 -52 0 -33Q48 -52 86 -40V44Q46 36 0 55Q-40 37 -86 44Z" stroke="#4d4773" stroke-width="4" fill="#8b8ec9"/>
        <path d="M-80 -48Q-36 -55 0 -34Q37 -54 80 -48V31Q34 27 0 46Q-36 27 -80 31Z" stroke="#796c98" stroke-width="2.5" fill="#fffaf3"/>
        <path d="M0 -34V45" stroke="#9586ac" stroke-width="2"/>
        ${[0,1,2,3].map(i=>`<path d="M-65 ${-30+i*13}q25 -1 50 8 M15 ${-22+i*13}q25 -9 50 -8" fill="none" stroke="#c2b7d5" stroke-width="3"/>`).join('')}
        <path data-j="page" fill="url(#${ns}silk)" stroke="#a69aba" stroke-width="2"/>
        <path d="M48 31V57L57 49L64 57V30" fill="#99baf8" stroke="#70659c" stroke-width="2"/>
       </g>
     </g>
     <g data-f="canvas">
       <g data-j="board">
        <rect x="-76" y="-55" width="152" height="115" rx="12" fill="#fffafa" stroke="#8578a2" stroke-width="5"/>
        <rect x="-24" y="-63" width="48" height="14" rx="6" fill="#a7bde8" stroke="#8077a5" stroke-width="2"/>
        <path data-j="ink" stroke="#bd80b1" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       </g>
       <path data-j="brush" stroke="#514865" stroke-linecap="round" stroke-width="9"/>
       <path data-j="wood" stroke="#b9e1ff" stroke-linecap="round" stroke-width="5"/>
       <path data-j="tip" d="M-11 12Q-18 4 4 -5Q2 17 -11 12Z" fill="#e491bb" stroke="#785888" stroke-width="2"/>
     </g>
     <g data-f="lens">
       <g data-j="lens"><path d="M-14 32L-30 69" stroke="#594a70" stroke-width="17" stroke-linecap="round"/>
       <path d="M-14 32L-30 69" stroke="#bdc7f4" stroke-width="11" stroke-linecap="round"/>
       <circle r="46" stroke="#685c82" stroke-width="11" fill="#b9e5ff" fill-opacity=".24"/><circle r="46" stroke="#f0ebff" stroke-width="5" fill="none"/>
       <path d="M-32 -10Q-27 -28 -9 -32" stroke="white" stroke-width="6" stroke-linecap="round" fill="none"/></g>
     </g>
   </g>
   ${hand(0)}${hand(1)}
   </g>
   <g data-j="effects">
     <g data-j="comet" opacity="0">
       <circle r="57" fill="url(#${ns}glow)"/>
       <path d="M-39 0q-16 -5 -38 2M-43 10q-21 0 -36 9" stroke="#cbe7ff" opacity=".82" stroke-width="4" fill="none" stroke-linecap="round"/>
       <path d="M0 -32L10 -11L32 -6L16 9L20 31L0 19L-20 31L-16 9L-32 -6L-10 -11Z" fill="url(#${ns}ice)" stroke="#fff" stroke-width="4.5" stroke-linejoin="round"/>
       <path d="M-7 -2v6M7 -2v6" fill="none" stroke="#44558e" stroke-width="4.2" stroke-linecap="round"/>
     </g>
     <g data-f="star"><g data-j="star"><circle r="85" fill="url(#${ns}glow)"/><path d="M0 -39L11 -13L40 -10L19 10L25 37L0 23L-25 37L-19 10L-40 -10L-11 -13Z" fill="url(#${ns}ice)" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M-13 -4L-4 -6L0 -17" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/></g></g>
     ${['hearty','spark','tone'].map(id=>`<g data-f="${id}">${Array.from({length:id==='spark'?8:3},(_,i)=>group(id+i,use(id))).join('')}</g>`).join('')}
     <g data-f="sleep">${[0,1,2].map(i=>`<path data-j="z${i}" d="M-8 -9H8L-8 9H8" stroke="#8886cf" stroke-linecap="round" stroke-linejoin="round" stroke-width="5" fill="none"/>`).join('')}</g>
   </g>
 </g>
 <g data-j="auraFront">
   ${[4,5,6,7].map(i=>group('aStar'+i,use(i%2?'aStarIce':'aStarLilac'))).join('')}
   ${[3,4,5].map(i=>group('aPetal'+i,use('aPetal'))).join('')}
   ${[3,4,5].map(i=>group('aOrb'+i,`<rect x="-7" y="-7" width="14" height="14" fill="url(#${ns}orbGlow)"/>`)).join('')}
 </g>
 </g>`;
}

const f2=x=>Math.round(x*100)/100;
const xy=(x,y)=>f2(x)+' '+f2(y);
const zoom=(s)=>' scale('+Math.max(.001,s).toFixed(3)+')';
function motionRig(urls){
  const travelPose=locomotion();
  const ns='sora'+(++serial)+'-';
  let group=null,node={},items={},time=-1,state=basePose(),memo={},age=0,last='';
  const attr=(el,k,v)=>{if(el.getAttribute(k)!==String(v))el.setAttribute(k,v)};
  const set=(id,k,v)=>attr(node[id],k,v);
  const move=(id,tf)=>set(id,'transform',tf);
  const op=(id,v)=>set(id,'opacity',sat(v).toFixed(3));
  const shape=(id,d)=>set(id,'d',d);
  const pop=(id,x,y,a,s=1)=>move(id,tr(x,y)+rot(a,0,0)+zoom(s));
  const show=(id,yes)=>set(id,'display',yes?'inline':'none');
  function mount(g){
    group=g;g.innerHTML=dragonSVG(urls,ns);
    node={};items={};
    for(const el of g.querySelectorAll('[data-j]'))node[el.dataset.j]=el;
    for(const el of g.querySelectorAll('[data-f]'))items[el.dataset.f]=el;
    for(const el of Object.values(items))attr(el,'display','none');
  }
  const handKinds=Object.keys(palmShapes);
  const wrists=[{},{}];
  function handStyle(i,act,m,t){
    const dir=i?-1:1;
    const rest={kind:'back',ang:dir*6,down:true};
    const fist={kind:'knuckle',ang:-dir*12,down:false};
    if(m.mode==='air')return {kind:'open',ang:-dir*58,down:false};
    if(m.mode==='drag')return {kind:'back',ang:dir*22,down:true};
    if(m.mode==='walk'||m.mode==='run')return m.travel?.fly>.45?{kind:'back',ang:dir*46,down:true}:{kind:'knuckle',ang:dir*16,down:true};
    switch(act){
      case 'wave':case 'greet':return i?rest:{kind:'open',ang:-16+10*sin(t*13),down:false};
      case 'soar':case 'flap':return {kind:'back',ang:dir*59,down:true};
      case 'starlight':case 'catch':return {kind:'soft',ang:dir*52,down:false};
      case 'peek':return {kind:'back',ang:dir*16,down:false};
      case 'build':return {kind:'point',ang:-dir*10,down:true};
      case 'read':return i?{kind:'point',ang:26,down:true}:{kind:'grip',ang:74,down:false,thumbUp:true};
      case 'tea':return {kind:'grip',ang:dir*82,down:false,thumbUp:true};
      case 'paint':return i?rest:{kind:'grip',ang:46,down:false,thumbUp:true};
      case 'search':return i?rest:{kind:'knuckle',ang:-18,down:false};
      case 'cheer':case 'groove':return fist;
      case 'stretch':return {kind:'open',ang:-dir*24,down:false};
      case 'heart':return {kind:'soft',ang:dir*54,down:false};
      case 'pat':return {kind:'back',ang:dir*12,down:false};
      case 'rub':return i?rest:{kind:'curl',ang:24,down:false};
      case 'snooze':case 'doze':case 'bow':case 'hum':return {kind:'back',ang:dir*60,down:false};
    }
    if(act==='idle'){
      if(m.face==='thinking')return i?{kind:'back',ang:14,down:true}:{kind:'curl',ang:10,down:false};
      if(m.face==='listening'&&i)return {kind:'open',ang:14,down:false};
      if(m.face==='confused'&&i)return {kind:'soft',ang:-62,down:false};
      if(['angry','pout','determined'].includes(m.face))return {kind:'knuckle',ang:dir*14,down:true};
    }
    return rest;
  }
  function sleeve(i,x,y,act,m,t){
    const sx=i?346:203,sy=i?391:392,sign=i?1:-1;
    const rx=i?374:179,ry=i?429:431;
    const dx=x-sx,dy=y-sy,len=Math.max(1,Math.hypot(dx,dy));
    const flex=sat(Math.hypot(x-rx,y-ry)/25);
    const ex=mix(sx,x,.42)+sign*(16+19*sat((400-y)/70)),ey=mix(sy,y,.45)+17;
    const ax=x-ex,ay=y-ey,d=Math.max(1,Math.hypot(ax,ay));
    const nx=-ay/d,ny=ax/d;
    const bx=ex-sx,by=ey-sy,b=Math.max(1,Math.hypot(bx,by)),px=-by/b,py=bx/b;
    const ux=x+nx*19,uy=y+ny*19,vx=x-nx*19,vy=y-ny*19;
    const start=xy(sx+px*14,sy+py*14),end=xy(sx-px*14,sy-py*14);
    shape('sleeve'+i,`M${start}Q${xy(ex+px*20+nx*10,ey+py*20+ny*10)} ${xy(ux,uy)}L${xy(vx,vy)}Q${xy(ex-px*20-nx*10,ey-py*20-ny*10)} ${end}Q${xy(sx-bx/b*14,sy-by/b*14)} ${start}Z`);
    shape('seam'+i,`M${xy(sx+px*9,sy+py*9)}Q${xy(ex+px*10+nx*5,ey+py*10+ny*5)} ${xy(x+nx*8,y+ny*8)}`);
    const off=clamp(len*.17,7,15);
    const cuffAng=Math.atan2(ay,ax)*180/PI-90;
    pop('cuff'+i,x-ax/d*off,y-ay/d*off,cuffAng,1);
    op('patch'+i,sat(flex*3.1));op('arm'+i,sat(flex*1.35));
    op('restCover'+i,1-sat(flex*2.8));
    const hx=mix(i?373:174,x,sat(flex*1.6)),hy=mix(i?440:441,y,sat(flex*1.6));
    const rest={kind:'back',ang:i?-6:6,down:true};
    const posture=flex<.25&&act!=='idle'?rest:handStyle(i,act,m,t);
    const wristState=wrists[i];
    const key=posture.kind+Number(posture.down)+Number(!!posture.thumbUp);
    if(wristState.key!==key){
      wristState.key=key;
      wristState.from=wristState.current;
      wristState.start=t;
    }
    const twist=wristState.from?sat((t-wristState.start)/.118):1;
    const {kind,ang,down,thumbUp}=wristState.current=twist<.5?wristState.from:posture;
    const swayRest=(i?-7:7)+1.2*sin(t*2.1+i*1.6);
    const blend=sat(flex*1.45+(act!=='idle'?.6:0));
    const finalAng=down?mix(swayRest,ang,blend):ang;
    // Right and left hands have opposite thumb placement. Raising a dorsal hand reverses its radial edge.
    const dorsal=['back','knuckle','point'].includes(kind);
    const reverse=thumbUp||(dorsal&&!down);
    const syHand=down?-1:1;
    // The relaxed hand rotates about the lip of its sleeve. The active hand follows its target.
    const wrist=down?12*(1-sat(flex*1.6)):0;
    const sc=mix(.99,kind==='point'?.92:1,blend);
    const across=sc*(1-.34*sin(PI*twist)**2);
    for(const k of handKinds)show('h-'+k+i,k===kind);
    move('hand'+i,tr(hx,hy-wrist)+rot(finalAng,0,0)+(wrist?tr(0,wrist):'')+` scale(${f2(reverse?-across:across)} ${f2(sc*syHand)})`);
    op('hand'+i,1);
  }
  // Ambient & reactive 360-degree magical starlight/feather aura surrounding White Dragon across all 5 views.
  const starAnchors=[
    [68,142,20,16,.72,0],[504,132,22,15,.68,1.1],[34,344,18,22,.85,2.2],[538,348,19,20,.78,3.4],
    [72,534,24,14,.82,4.3],[506,522,22,16,.76,5.1],[284,48,26,10,.64,2.8],[44,238,14,18,.9,1.7]
  ];
  const petalAnchors=[
    [94,274,16,32,.46,0],[478,264,18,30,.42,1.9],[114,478,20,28,.5,3.7],
    [474,468,18,30,.48,5.0],[48,430,15,26,.54,2.6],[524,228,16,28,.44,4.2]
  ];
  const orbAnchors=[
    [136,118,16,12,.58,.4],[444,114,15,13,.62,2.1],[38,494,14,16,.7,3.5],
    [532,482,16,14,.66,4.8],[144,578,18,10,.55,1.3],[432,572,18,10,.6,2.9]
  ];
  let windTime=0,tailRoot=0,tailTip=0,frontCurl=0;
  function followTail(t,dt,travel,s,swing){
    const {power,phase,k,beat,running}=travel;
    const drive=(1-k)*power*(3.6+1.8*running)*sin(phase-.25);
    const float=k*(6+4.2*sin(beat-.86));
    const want=drive+float+1.5*sin(1.68*t)-swing*.055;
    tailRoot+=clamp(want-tailRoot,-9,9)*(1-Math.exp(-13*dt));
    tailTip+=(tailRoot-tailTip)*(1-Math.exp(-7*dt));
    const wave=clamp(.92*tailTip+1.15*sin(t*1.56-1.2)+1.4*k,-5,6.5);
    const frontRoot=clamp(1.55*sin(1.68*t)+s.sway*.28+.06*swing+1.9*s.trail+1.8*k,-3,4);
    frontCurl+=(frontRoot-frontCurl)*(1-Math.exp(-5.8*dt));
    move('tail',rot(frontRoot,464,443));
    move('tail-tip',rot(2.4+frontCurl*1.65+.7*sin(t*1.7-1.4),519,539));
    move('q-tail',rot(tailRoot,368,1017));
    move('q-tail-tip',rot(wave,218,1001));
    move('p-tail',rot(tailRoot,405,1015));
    move('p-tail-tip',rot(wave,218,995));
  }
  function drawAura(t,s,act,m,travel,dt){
    const k=travel.k||0,power=travel.power||0,run=travel.running||0;
    windTime+=k*dt;
    const sleep=act==='snooze'||act==='doze'||m.mode==='sleep';
    const lively=act!=='idle'&&!sleep?1:0;
    const boost=sleep?.38:.68+.32*Math.max(k,lively,power*.55);
    const drift=clamp((m.swing||0)*.85,-18,18);
    const breath=.5+.5*sin(t*1.85);
    op('auraBloom',(sleep?.24:.44+.14*breath+.24*k+.14*lively));
    move('auraRingA',rot(t*9.5,284,355));
    move('auraRingB',rot(-t*7.2,284,355));
    op('auraRingA',(sleep?.14:.26+.12*breath+.34*k+.18*lively));
    op('auraRingB',(sleep?.12:.22+.1*breath+.32*k+.16*lively));
    const groundAmp=sat(k*.95+power*(.32+.28*run));
    op('auraGround',groundAmp);
    if(groundAmp>.01){
      const pulse=1+.06*sin(t*(k>.1?9:5.5));
      move('auraGround',tr(284,616+k*8)+` scale(${f2(pulse*(.88+.2*k))} ${f2(pulse)}) `+tr(-284,-616));
    }
    const windAmp=sat(k*1.1+power*run*.25);
    op('auraWind',windAmp);
    if(windAmp>.01){
      const wWave=sin(t*11);
      move('auraWind0',tr(-6*k-5*wWave,4*wWave));
      move('auraWind1',tr(6*k+5*wWave,-4*wWave));
    }
    for(let i=0;i<starAnchors.length;i++){
      const [bx,by,rx,ry,sp,ph]=starAnchors[i];
      const ang=(t+.55*windTime)*sp+ph;
      const x=clamp(bx+rx*cos(ang)+drift*(.5+.2*(i%3)),-16,584);
      const y=clamp(by+ry*sin(ang*1.15)-12*k*sin(ang),14,624);
      const tw=.42+.58*(.5+.5*sin(t*(2.4+i*.23)+ph*2));
      pop('aStar'+i,x,y,18*sin(ang*.8),(.48+.54*tw)*(sleep?.75:1+.16*k));
      op('aStar'+i,boost*(.34+.64*tw));
    }
    for(let i=0;i<petalAnchors.length;i++){
      const [bx,by,rx,ry,sp,ph]=petalAnchors[i];
      const u=((t+.5*windTime)*sp+ph*.159)%1;
      const x=clamp(bx+rx*sin(u*2*PI+ph)+drift*1.1,-14,582);
      const y=clamp(by+ry*(.5-u)-14*k*u,20,620);
      const env=sin(PI*u);
      pop('aPetal'+i,x,y,35*sin(u*2*PI+ph)+drift*.9,.55+.45*env);
      op('aPetal'+i,boost*env*.78);
    }
    for(let i=0;i<orbAnchors.length;i++){
      const [bx,by,rx,ry,sp,ph]=orbAnchors[i];
      const ang=t*sp+ph;
      const x=clamp(bx+rx*sin(ang)+drift*.6,-12,580);
      const y=clamp(by+ry*cos(ang*1.3),18,622);
      const tw=.5+.5*sin(t*2.1+ph*1.7);
      move('aOrb'+i,tr(x,y)+zoom(.65+.5*tw));
      op('aOrb'+i,boost*(.26+.54*tw));
    }
  }
  function pose(id,p,m,holding){
    let {s,fx,q}=choreograph(id,p,m.t,holding);
    const walk=m.mode==='walk'||m.mode==='run';
    if(walk&&m.travel)gaitPose(s,m.travel,m.t);
    else if(walk||m.mode==='dance'){
      for(const [i,leg] of m.legs.entries()){
        const side=i?'R':'L';
        s['step'+side]=leg[2]-leg[0];s['lift'+side]+=clamp(241-leg[3],0,15);
      }
      s.dy+=clamp(m.low,-8,7)*(walk?.4:1.1);
      if(walk){s.x+=s.stepR*.5;s.u+=s.stepL*.5;s.w+=2*sin(m.t*9);s.y-=s.liftR*.5;s.v-=s.liftL*.5}
    }
    if(m.mode==='air'&&id!=='flap'){s.w+=8+6*sin(m.t*16);s.y-=26;s.v-=26}
    if(m.mode==='drag'){s.mouth=.85;s.y+=16;s.v+=16;s.r=-3;s.w=-6}
    if(m.mode==='sit'){s.nod+=5;s.dy+=5;s.r-=3;s.close=Math.max(s.close,m.drowse||0);s.x=242;s.u=296;s.y=s.v=418}
    if(id==='idle'){
      switch(m.face){
        case 'listening': s.r=-5;s.nod=3;s.u=385;s.v=336;break;
        case 'thinking':s.x=186;s.y=321+1.8*sin(m.t*2);s.u=379;s.v=459;s.r=-3.4;s.nod=5;break;
        case 'wink':s.wink=1;s.smile=1;break;
        case 'bowing':case 'flustered':s.blush=1;s.nod=7;s.x=243;s.u=287;break;
        case 'angry':case 'pout':s.blush=.85;s.angry=1;s.frown=1;s.r=-2;s.w=8;s.nod=6;break;
        case 'cry':case 'sad':case 'scared':case 'worried':s.frown=1;s.close=m.face==='cry'?1:0;s.r=-4;s.nod=9;s.x=245;s.u=287;break;
        case 'determined':s.angry=.67;s.focus=.7;s.nod=5;break;
        case 'smug':s.w=14;s.smile=1;s.r=4;s.x=236;s.u=299;s.y=s.v=402;break;
        case 'dizzy':s.close=1;s.r=4*sin(5*m.t);s.mouth=.75;break;
        case 'squeeze':s.close=1;break;
        case 'confused':s.r=5;s.mouth=.35;s.u=402;s.v=370;break;
        case 'surprised':s.mouth=.92;s.w=6;s.y=s.v=395;break;
      }
    }
    s.r+=(m.look?.[0]||0)*.31;s.nod+=.5*(m.look?.[1]||0);
    s.blush=Math.max(s.blush,(m.blush||0)*.7);
    if(m.talk)s.mouth=Math.max(s.mouth,m.talk*(.52+.42*sin(23*m.t)));
    return {s,fx,q};
  }
  function resolve(m,dt){
    if(m.direct)return m.direct;
    const a=m.gesture?.kind;
    if(m.mode==='sleep')return {name:'snooze',p:.52,hold:true};
    if(m.mode==='drag'||m.face==='listening'||m.mode==='dizzy')return {name:'idle',p:0};
    if(durations[a])return segment(a,m.gesture.k*durations[a]);
    if(m.mode==='dance')return {name:'groove',p:sat(m.modeT/3.2)};
    if(m.mode==='wake')return {name:'stretch',p:.47+.53*sat(m.modeT/1.05)};
    if(m.mode==='air'||m.mode==='run'||m.mode==='walk'||m.mode==='sit')return {name:'idle',p:0};
    const code={love:'heart',shy:'pat',happy:'cheer',excited:'cheer',sleepy:'doze'}[m.face];
    if(m.face!==last){last=m.face;age=0}else age+=dt;
    if(code){
      const p=sat(age/(m.face==='sleepy'?4.4:3.2));
      return {name:code,p};
    }
    return {name:'idle',p:0};
  }
  function drawFX(fx,p,q,s,t,dt,facing){
    const star=fx==='cast'||fx==='catch',field={heart:'hearty',shine:'spark',trail:'spark',notes:'tone'}[fx]||fx;
    const desired=star?['star','spark']:[field];
    const handX=(s.x+s.u)/2,handY=(s.y+s.v)/2;
    const lift=1-Math.exp(-dt*14);
    for(const [id,el] of Object.entries(items)){
      const a=memo[id]??={value:0,p:0,fx:'',x:0,y:0};
      const active=desired.includes(id)&&q>.0001;
      a.value=mix(a.value,active?q:0,lift);
      if(a.value<.003){attr(el,'display','none');continue}
      attr(el,'display','inline');attr(el,'opacity',sat(1.25*a.value).toFixed(3));
      if(active){a.p=p;a.fx=fx;a.x=handX;a.y=handY}
      const k=a.p,v=sat(a.value),b=2*PI*k;
      if(id==='cup'){
        const sip=bump(k,.395,.089)+bump(k,.625,.093);
        pop('mug',a.x,a.y-11+22*(1-v),3*sin(b)-7*sip,.55+.45*v);
        for(let i=0;i<3;i++){
          const u=(t*1.04+i/3)%1;
          pop('steam'+i,-20+i*19+4*sin(t*4+i),-37-33*u,4*sin(t*5+i),.55+.45*u);
          op('steam'+i,sin(PI*u)*.8);
        }
      }else if(id==='terminal'){
        const ok=smooth(k,.67,.75);
        const scale=.75+.25*v;
        const ty=406+45*(1-v)+1.25*sin(b*18);
        move('term',tr(270,ty)+' scale('+xy(facing<0?-scale:scale,scale)+')');
        // These cuffs wrap around the sides of the laptop, in front of the bezel.
        for(let i=0;i<2;i++){
          const x=i?s.u:s.x,y=i?s.v:s.y,side=i?-1:1;
          const reach=span(k,.09,.19,.63,.71)*v;
          move('keyCuff'+i,tr(x,y)+' scale('+side+' 1)');
          op('keyCuff'+i,reach);
          const tipX=x+side*13.4,tipY=y+14.9;
          const axis=facing<0?-scale:scale;
          const keyX=270+axis*(-74.5+12*Math.round(((tipX-270)/axis+74.5)/12));
          move('keyTap'+i,tr(keyX,ty+47*scale));
          op('keyTap'+i,reach*smooth(tipY-ty,42,46));
        }
        shape('cmd',ok>.45?'M45 -8l8 8 16 -20':k%.109>.045?'M44 -16l9 8 -9 8M56 3h10':'M44 -16l9 8 -9 8');
        set('cmd','stroke',ok>.45?'#8ff6ce':'#a1e2ff');
        set('progress','width',f2(140*smooth(k,.13,.69)));
      }else if(id==='book'){
        pop('pages',268,422+31*(1-v),1.5*sin(b*2),.58+.42*v);
        const u=sat((k-(k<.51?.22:.57))/.23),x=77*cos(PI*u),y=32*sin(PI*u);
        shape('page',`M0 -34Q${xy(x*.6,-56-y)} ${xy(x,-48-y)}v78Q${xy(x*.6,27-y)} 0 46Z`);
        op('page',sat(10*sin(u*PI)));
      }else if(id==='canvas'){
        const r=sat((k-.19)/.56),pos=heartPoint(r),dy=40*(1-v);
        const x=265+pos[0],y=414+pos[1]+dy;
        pop('board',265,414+dy,0,1);
        shape('ink',Array.from({length:61},(_,j)=>(j?'L':'M')+xy(...heartPoint(r*j/60))).join(''));
        for(const name of ['brush','wood'])shape(name,'M'+xy(s.x-17,s.y+7)+'L'+xy(x-6,y+6));
        move('tip',tr(x,y));
      }else if(id==='lens'){
        pop('lens',s.x+30,s.y-65+24*(1-v),5*sin(b*1.5),.75+.25*v);
      }else if(id==='star'){
        const cast=a.fx==='cast',h=cast?smooth(k,.49,.91):1-smooth(k,.07,.42);
        const x=mix(a.x,cast?464:444,h)+(cast?-100:56)*sin(h*PI);
        const y=mix(a.y-43,cast?64:55,h)-108*sin(h*PI);
        pop('star',x,y,cast?h*170:-h*150,v*(.98+.09*sin(t*7)));
      }else if(id==='spark'){
        for(let i=0;i<8;i++){
          const u=(k*2+i*.161)%1,side=i%2?1:-1;
          const high=a.fx==='trail'?495:299;
          pop('spark'+i,280+side*(161+76*u+15*sin(i*27)),high-(i%4)*39-106*u,90*u,(.55+.44*sin(i*3))*sin(PI*u));
          op('spark'+i,sin(u*PI));
        }
      }else if(id==='hearty'){
        for(let i=0;i<3;i++){
          const u=sat((k-.19-.062*i)/.64);
          const middle=i===0;
          const x=middle?mix(269,456,smooth(u,.34,.84)):i===1?119-43*u:401+65*u;
          const y=middle?367-260*smooth(u,.33,.95):304-154*u;
          pop('hearty'+i,x,y,12*sin(b+i),sin(u*PI)*(middle?1.75:.94));op('hearty'+i,sat(4*sin(PI*u)));
        }
      }else if(id==='tone'||id==='sleep'){
        for(let i=0;i<3;i++){
          const u=(k*2+i/3)%1,n=id==='tone'?'tone'+i:'z'+i;
          const x=id==='tone'&&i%2?104-43*u:425+73*u;
          pop(n,x,252-139*u,12*sin(b+i),.77+.67*u);op(n,sin(u*PI));
        }
      }
    }
  }
  return {
    draw(g,face,m){
      if(group!==g)mount(g);
      const t=m.t,dt=time<0?1/60:clamp(t-time,0,.066);time=t;
      const {name,p,hold,next,weight,nextP}=resolve(m,dt),target=pose(name,p,{...m,blush:face?.blush},hold);
      let phase=p;
      if(next){
        const after=pose(next,nextP,m,false);
        for(const k of Object.keys(target.s))target.s[k]=mix(target.s[k],after.s[k],weight);
        if(weight>=.5){target.fx=after.fx;target.q=after.q*weight;phase=nextP}
        else target.q*=1-weight;
      }
      const s=state;
      for(const k of Object.keys(s)){
        const rate=k==='w'?23:k==='close'||k==='wink'?24:k==='r'||k==='sway'?12:17;
        const maxRate=k==='w'?162:k==='dy'?230:k==='r'?40:840;
        const d=(target.s[k]-s[k])*(1-Math.exp(-rate*dt));
        s[k]+=clamp(d,-dt*maxRate,dt*maxRate);
      }
      const activeMotion=next&&weight>=.5?next:name;
      attr(g,'data-motion',activeMotion);
      const breath=sin(2.32*t),swing=m.swing||0;
      const travel=travelPose(m,dt,s,{op,set,move,shape});
      const {sweep,rise,k,stroke}=travel;
      const wing=s.w+1.65*sin(t*2.32-.3)-.04*swing;
      move('torso',tr(0,s.dy+rise)+rot(s.sway,273,620));
      move('head',tr(.3*s.r,s.nod+1.15*breath)+rot(s.r+.34*sin(t*1.9),270,329));
      move('tuft',rot(3.7*sin(2.32*t-.52)+.27*swing+.68*s.r+s.tuft,243,52));
      followTail(t,dt,travel,s,swing);
      move('left',rot(wing+sweep,106,387));move('right',rot(-wing-sweep,448,385));
      op('folded',1-k);op('wingSpan',k);
      for(let i=0;i<2;i++){
        const arc=wing*.28+sweep;
        const reach=.74+.26*k-.07*k*stroke*stroke;
        move('flightWing'+i,tr(i?435:130,389)+' scale('+(i?-1:1)+' 1)'+rot(arc,53,26)+' scale('+xy(reach,1-.16*stroke*k)+')');
      }
      for(let i=0;i<2;i++){
        const side=i?'R':'L';
        const stride=s['step'+side],lift=s['lift'+side];
        const foot=i?311:235,out=i?1:-1;
        const roll=clamp(-.31*stride+out*(3+.33*lift),-14,14);
        const settle=clamp(-s.dy,-4,4)*(1-k)*(1-smooth(lift,1,7))*(m.mode==='walk'||m.mode==='run'?1:0);
        move('shoe'+i,tr(.5*stride+out*3,settle-.95*lift-2)+rot(roll,foot,589));
        const close=Math.max(s.close,(i===0?s.wink:0),m.blink||0);
        op('lid'+i,smooth(close,.21,.74));
      }
      op('blush',s.blush*.87);op('brows',s.angry);
      const width=2+6*Math.max(s.smile,s.mouth,s.frown),y=318;
      const up=4.8*(s.smile-s.frown);
      shape('lip','M'+xy(269-width,y)+'Q'+xy(269,y+up)+' '+xy(269+width,y)+'Q'+xy(269,y+up+13*s.mouth)+' '+xy(269-width,y)+'Z');
      op('lip',Math.max(s.smile,s.mouth,s.frown));
      sleeve(0,s.x,s.y,activeMotion,m,t);sleeve(1,s.u,s.v,activeMotion,m,t);
      if(s.follow>.001)pop('comet',541+21*sin(4*t),230+39*cos(4.7*t),9*sin(5*t),s.follow);
      op('comet',s.follow);
      drawFX(target.fx,phase,target.q,s,t,dt,m.facing);
      drawAura(t,s,activeMotion,m,travel,dt);
    },
    snapshot:()=>({...state}),
    dispose(){group=null;node={};items={};memo={}}
  };
}

// Keep the original illustration set as an optional scheme. The same motion player powers the preview and the native body.
export async function createDragon(base,{kit,host,asset,loadImage,scheme}){
  const urls=Object.fromEntries(images.map(id=>[id,asset(id+'.webp')]));
  await Promise.all(Object.values(urls).map(url=>loadImage(url)));
  const classic=rig(urls),motion=motionRig(urls);
  let style=scheme||'roam',body,live=null,blocked=false,cancel=false,requested='',held=0;
  const walking=()=>travelStyles.includes(style);
  let pref='free',leg=null,order=0,lastPoint=null,lastDraw=0,holdUntil=0,calmAt=.85;
  const cadence=walkingCycle();
  const inMotion=mode=>mode==='walk'||mode==='run';
  let airStep=false;
  function flying(){
    if(!body)return false;
    const here=body.layout();
    if(!inMotion(here.mode))return false;
    if(leg)return leg.dy<-.0001||leg.gait==='glide'||leg.dy>.76;
    const to=body.travelTarget(),dy=to.y-here.y;
    return dy<0||dy>.76*Math.hypot(to.x-here.x,dy);
  }
  let nextAt=2.3,started=0,idx=0,auto='',clock=0,idle=0;
  const cycle=['morning','study','sky','teatime','atelier','concert','dream'];
  const flags={listening:false,thinking:false,still:false,dialogOpen:false,status:false};
  function reset(delay=6){auto='';idle=0;nextAt=clock+delay}
  function retire(delay=1.35){
    // Only the autonomous leg owns the private zero id. Leave host orders alone.
    if(leg)stop(0);
    leg=null;lastPoint=null;calmAt=clock+delay;
    reset(delay);
  }
  function choose(id){
    if(id===style)return;
    retire(.6);style=id||'roam';order=0;
    setting({roam:walking()?'off':pref,...(style==='flow'?{hold:2.4}:{})});
  }
  function depart(cur){
    const b=host.bounds();
    if(!b.W||!b.H||!b.S)return;
    const trip=itinerary(style,order++,cur,b,pref==='calm');
    if(trip.d<3){calmAt=clock+2;return}
    if(move({to:'spot',params:trip.params,run:trip.run},0)){
      leg=trip;lastPoint=cur;lastDraw=clock;
    }else calmAt=clock+1;
  }
  const figure={
    ...classic,
    get particles(){return !airStep&&!flying()},
    outline:[3,-3,253,256],
    groupTilt(mode,tilt,lean){return inMotion(mode)?tilt*.1+lean*.06:tilt+lean},
    setScheme:choose,
    draw(g,face,m){
      const legacy=style==='classic'&&!inMotion(m.mode)&&(!m.gesture||!newWords[m.gesture.kind]);
      const current=legacy?classic:motion;
      if(current!==live){
        live?.dispose();live=current;g.textContent='';g.removeAttribute('data-motion');g.removeAttribute('data-pose');
      }
      if(legacy)return classic.draw(g,face,m);
      const frame={...m};
      if(inMotion(m.mode)){
        const now=layout(),target=body.travelTarget(),b=host.bounds();
        const dx=target.x-now.x,dy=target.y-now.y;
        const before=lastPoint??now;
        const moving=leg||{gait:m.mode,run:m.mode==='run',speed:m.mode==='run'?250:78,dx:dx/(Math.hypot(dx,dy)||1),dy:dy/(Math.hypot(dx,dy)||1),star:false};
        frame.travel=cadence(moving,Math.hypot(now.x-before.x,now.y-before.y),Math.hypot(dx,dy),clamp(clock-lastDraw,.001,.15),b.S);
        g.setAttribute('data-gait',moving.gait);
        lastPoint=now;lastDraw=clock;
      }else{
        lastPoint=null;
        if(g.hasAttribute('data-gait'))g.removeAttribute('data-gait');
      }
      if(cancel)frame.gesture=null;
      if(!m.gesture)cancel=false;
      if(auto){
        if(m.mode!=='idle'||m.face!=='neutral'||frame.gesture||blocked||m.status||m.talk>.12)reset();
        else frame.direct=segment(auto,clock-started);
      }
      motion.draw(g,face,frame);
    },
    poke({x,y}){
      const head=y<134,wing=!head&&(x<67||x>188);
      body.do(head?'pat':wing?'flap':style==='classic'?'happy':'heart');
      return {part:head?'head':wing?'wing':'body'};
    },
    dispose(){classic.dispose();motion.dispose()}
  };
  const words=Object.fromEntries(Object.entries(actions).map(([id,[,seconds,face]])=>[id,{motion:{seconds,face:style==='classic'?face:'neutral'}}]));
  const stage={root:host.root,start:host.start,bounds:host.bounds,emit:host.emit,
    sound(name,...args){if((name==='step'||name==='skid')&&(airStep||flying()))return;host.sound?.(name,...args)}};
  body=kit.createBody(stage,{figure,words,ground:'free',moves:travelMoves,roam:walking()?'off':pref,
    travelSpeed:({elapsed,remaining})=>leg?travelRate(leg,elapsed,remaining):undefined});
  const step=body.step,doWord=body.do,setting=body.set,pointer=body.pointer;
  const {move,walk,layout,stopWalk:stop,resize,place,drop}=body;
  body.layout=()=>{const cur=layout();if(auto)cur.moving=true;return cur};
  for(const [name,fn] of Object.entries({move,walk,place,drop})){
    body[name]=(...args)=>{
      retire(2.5);cancel=true;held=0;requested='';
      return fn(...args);
    };
  }
  body.resize=(...args)=>{if(leg)retire(.45);return resize(...args)};
  if(style==='flow')setting({hold:3.4});
  body.step=(dt,draw=true)=>{
    clock+=dt;
    if(held>0)held=Math.max(0,held-dt);
    if(walking()){
      if(auto&&clock-started>=durations[auto])reset(.7);
      if(leg&&!inMotion(layout().mode))retire();
      const ready=Math.max(calmAt,holdUntil);
      if(!leg&&!auto&&!blocked&&held<=0&&draw&&pref!=='off'&&clock>=ready){
        const cur=layout();
        if(cur.mode==='idle'&&(!cur.moving||cancel)&&!cur.busy&&!cur.pressing)depart(cur);
      }
    }else if(style==='flow'&&!blocked&&held<=0&&draw){
      if(auto&&clock-started>=durations[auto])reset(4.2);
      if(!auto&&clock>=nextAt){
        const cur=body.layout();
        if(cur.mode==='idle'&&!cur.moving&&!cur.busy&&!cur.pressing){
          idle+=dt;
          if(idle>.25){
            auto=cycle[idx++%cycle.length];started=clock;
            setting({hold:durations[auto]+.12});
          }
        }else idle=0;
      }
    }
    // The kit emits its last step after moving to the goal. Sample before that move.
    airStep=flying();
    step(dt,draw);
    if(leg){
      const now=layout();
      if(!inMotion(now.mode)){
        const done=now.mode==='idle'&&Math.hypot(leg.goal.x-now.x,leg.goal.y-now.y)<3;
        const visit=leg.after;
        leg=null;lastPoint=null;
        auto=done&&visit!=='idle'?visit:'';
        started=clock;calmAt=clock+(durations[auto]||0)+(pref==='calm'?11:style==='comet'?.64:1.25);
      }
    }
  };
  body.set=opts=>{
    const was=blocked,oldPref=pref;
    if(opts.roam)pref=opts.roam;
    for(const k of Object.keys(flags))if(k in opts)flags[k]=!!opts[k];
    blocked=Object.values(flags).some(Boolean);
    if(opts.hold>0)holdUntil=Math.max(holdUntil,clock+opts.hold);
    if(walking()){
      if(was!==blocked||oldPref!==pref||opts.hold>0)retire(pref==='calm'?4.5:1.25);
    }else if(blocked||opts.hold>0)reset(Math.max(4.2,Number(opts.hold)||0));
    setting(opts.roam&&walking()?{...opts,roam:'off'}:opts);
  };
  body.do=id=>{
    if(id===requested&&held>.03&&durations[id])return true;
    if(walking())retire(3.5);
    if(actions[id]&&['sleep','sit'].includes(body.layout().mode))doWord('stand');
    const ok=doWord(id);
    if(ok){
      reset(4.5);requested=id;held=durations[id]||0;
      cancel=!(actions[id]||['wave','flap','bow','nod','shake','spin','shiver'].includes(id));
      if(held)setting({hold:held+.08});
    }
    return ok;
  };
  body.pointer=(type,p)=>{
    if(type==='down')retire(4.5);
    pointer(type,p);
    if(type==='move'&&body.layout().mode==='drag'){cancel=true;requested='';held=0}
  };
  return body;
}
export {images,actions,newWords,durations,programs,segment,motionRig,destinations,itinerary,walkingCycle,travelTo,travelRate,rangeOf};
