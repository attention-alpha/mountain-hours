import {createSummit} from './renderer.js';
import {conditions,mountainSound,hutAmbience,clamp,damp} from 'fuji';
import {views,times,duration,canStand,pointAt,viewFragment} from './traverse.js';
import {$,get,title,locale,applyLocale} from './i18n.js';

locale();
// A browser that can't finish loading the study can still open its start
// position in the standard hike without losing the chosen language.
const requested=location.hash.slice(1);
const firstView=Object.hasOwn(views,requested)?requested:'hall';
$('exit').href+=viewFragment(views[firstView]);
function report(e){
  console.error(e);
  document.body.className='failed';
  $('status').textContent=get('error');
  $('exit').hidden=false;
  $('load').querySelector('i').hidden=true;
}
async function start(){
  const canvas=$('view'),modal=$('settings'),stick=$('stick');
  const app=await createSummit(canvas);
  const {engine,scene,land}=app;
  const slow=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const keys=new Set();
  let view=firstView;
  let [x,z,yaw,pitch,mode,progress,snow=false]=views[view];
  let auto=false,walkTime=0,roam=view!=='hall',clock=110,dayStart=0,quietAfter=Infinity;
  let lookX=yaw,lookY=pitch,manual=false,drag=null,pad=null,px=0,py=0,forced=true;
  let floor=land.floor(x,z),travelled=0,nextStep=.52,side=1,sound=null,enabled=false,silent=false;
  let paused=false,lock=null,requesting=false,previous=0,lastDraw=-1,lastLabel='',lastPoint='';
  let weather,ground=floor,stepLevel=.39;
  // Honour the full hike's preferences without modifying the saved journey.
  try{
    silent=JSON.parse(localStorage.getItem('fuji.scenery.2'))?.muted===true;
    const saved=localStorage.getItem('fuji.steps');
    if(['0','35','65','100'].includes(saved))stepLevel=Number(saved)*.006;
  }catch{}
  const stamp=()=>mode==='cycle'?clock-dayStart:clock;
  const skySeed=()=>mode==='cycle'?20804:20802;
  const buttons=[];
  const pathMode=()=>!auto&&(roam||walkTime>=duration);
  const timeSlot=()=>times.findIndex(([name])=>name===mode);
  const place=()=>z>19?'shop':x< -50?'rim':x< -12?'ridge':'hall';
  const label=(el,text)=>{if(el.textContent!==text)el.textContent=text};
  const bounds=()=>Math.max(innerWidth/innerHeight<1?.004:.002,1.97/innerHeight);
  const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const position=()=>[x,z,angle(yaw),pitch,mode,progress,snow];
  function updateActions(){
    const k=auto?'stop':pathMode()?'again':walkTime>0?'resume':'start';
    label($('play').querySelector('span'),get(k));
    $('play').querySelector('use').setAttribute('href',auto?'#pause':'#start');
    $('play').setAttribute('aria-pressed',String(auto));
    $('sound').querySelector('use').setAttribute('href',enabled?'#speaker':'#mute');
    $('sound').setAttribute('aria-pressed',String(enabled));
    title('sound',enabled?'mute':'sound');
    $('route').hidden=!auto;
    for(const [button,text,active] of buttons){
      label(button,get(text));button.setAttribute('aria-pressed',String(active()));
    }
    forced=true;
  }
  function resetInput(){
    keys.clear();drag=pad=null;px=py=0;stick.firstElementChild.style.transform='';
  }
  function wake(){
    document.body.classList.remove('quiet');
    quietAfter=performance.now()+((!auto&&walkTime===0&&!roam)?12000:4800);
    forced=true;
  }
  function enableAudio(){
    if(!window.AudioContext||silent||enabled)return;
    if(!sound){
      sound=mountainSound(fetch('../steps.wav').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null),async()=> (await fetch("../hut.mp3")).arrayBuffer());
      sound.volume(stepLevel);
    }
    sound.unlock();enabled=true;updateActions();
  }
  const shouldStayAwake=()=>!document.hidden&&!modal.open&&!paused&&(auto||mode==='cycle');
  async function wakeLock(){
    if(!shouldStayAwake()){
      const current=lock;lock=null;
      if(current)await current.release().catch(()=>{});
      return;
    }
    if(lock||requesting||!navigator.wakeLock)return;
    requesting=true;
    try{
      const token=await navigator.wakeLock.request('screen');
      if(!shouldStayAwake())await token.release();
      else{
        lock=token;
        token.addEventListener('release',()=>{if(lock===token)lock=null;});
      }
    }catch{}finally{requesting=false;}
  }
  $('sound').onclick=()=>{
    silent=enabled;
    if(enabled){enabled=false;sound.suspend();updateActions()}else enableAudio();
    wake();
  };
  function jump(name,changeLight=false){
    const shot=views[name];view=name;
    [x,z,yaw,pitch]=shot;
    lookX=yaw;lookY=pitch;
    if(changeLight){mode=shot[4];progress=shot[5];snow=!!shot[6];clock=110;dayStart=0}
    floor=ground=land.floor(x,z);
    walkTime=travelled=0;nextStep=.52;roam=name!=='hall';
    auto=manual=false;resetInput();wake();updateActions();wakeLock();
  }
  function toggle(){
    if(modal.open)return;
    if(!auto){
      if(pathMode())jump('hall');
      enableAudio();
    }
    auto=!auto;
    resetInput();updateActions();wake();wakeLock();
  }
  $('play').onclick=toggle;
  $('focus').onclick=()=>{
    manual=false;
    if(roam){
      const target=views[view]??(x< -49?views.edge:views.ridge);
      lookX=target[2];lookY=target[3];
    }
    wake();
  };
  function setTime(n){
    [mode,progress]=times[n];
    if(mode==='cycle')dayStart=clock;
    wake();updateActions();wakeLock();
  }
  $('light').onclick=()=>setTime((timeSlot()+1)%times.length);
  $('menu').onclick=()=>{
    resetInput();modal.showModal();wakeLock();wake();updateActions();
    updateLinks();
  };
  $('back').onclick=()=>modal.close();
  modal.addEventListener('close',()=>{resetInput();wake();wakeLock()});
  $('lang').onchange=()=>{
    try{localStorage.setItem('fuji.lang',$('lang').value)}catch{}
    applyLocale();updateActions();
    updateLinks();
  };
  function updateLinks(){
    const lang=$('lang').value;
    $('compare').href='./compare/?lang='+lang;
    $('standard').href='../?lang='+lang+viewFragment(position(),stamp(),skySeed());
  }
  function option(group,text,action,active){
    const button=document.createElement('button');
    button.id='to-'+text;
    button.onclick=()=>{action();modal.close()};
    $(group).append(button);
    buttons.push([button,text,active]);
  }
  for(const name of ['hall','ridge','rim','over','east','shop']){
    option('spots',name,()=>jump(name,name==='east'),()=>view===name&&!auto);
  }
  times.forEach(([name],n)=>option('lighting',name,()=>setTime(n),()=>mode===name));
  option('lighting','snow',()=>{snow=!snow;updateActions()},()=>snow);
  addEventListener('hashchange',()=>{
    const name=location.hash.slice(1);if(Object.hasOwn(views,name))jump(name,true);
  });
  addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!modal.open)wake()});
  canvas.onpointerdown=e=>{
    if(drag!==null||modal.open)return;
    wake();drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const r=bounds();
    lookX-=(e.clientX-drag.x)*r;lookY=clamp(lookY+(e.clientY-drag.y)*r,-1.44,1.44);
    drag.x=e.clientX;drag.y=e.clientY;manual=true;wake();
  };
  canvas.onlostpointercapture=()=>{drag=null};
  stick.onpointerdown=e=>{
    if(pad!==null)return;
    wake();enableAudio();pad=e.pointerId;stick.setPointerCapture(pad);stick.onpointermove(e);
  };
  stick.onpointermove=e=>{
    if(e.pointerId!==pad)return;
    const q=stick.getBoundingClientRect();
    const a=e.clientX-q.left-q.width/2,b=e.clientY-q.top-q.height/2;
    const r=Math.max(Math.hypot(a,b),q.width*.335);
    px=a/r;py=-b/r;
    stick.firstElementChild.style.transform='translate('+px*28+'px,'+-py*28+'px)';
    wake();
  };
  stick.onlostpointercapture=()=>{pad=null;px=py=0;stick.firstElementChild.style.transform=''};
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||modal.open||e.target.tagName==='SELECT')return;
    if(e.code==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
    if(!['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyC','KeyM','Space'].includes(e.code))return;
    e.preventDefault();if(e.repeat)return;
    wake();
    if(e.code==='Space')toggle();
    else if(e.code==='KeyC')$('focus').click();
    else if(e.code==='KeyM')$('menu').click();
    else{keys.add(e.code);enableAudio()}
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',resetInput);
  addEventListener('resize',wake);
  addEventListener('focusin',wake);
  document.addEventListener('visibilitychange',()=>{
    resetInput();previous=0;wakeLock();
    if(document.hidden){sound?.suspend();}
    else{if(enabled)sound?.unlock();forced=true;}
  });
  function advance(dt){
    const X=x,Z=z;
    const key=k=>Number(keys.has(k));
    const dx=px+key('KeyD')-key('KeyA'),dz=py+key('KeyW')-key('KeyS')+key('ArrowUp')-key('ArrowDown');
    if(key('ArrowLeft')||key('ArrowRight')){
      manual=true;lookX+=dt*(key('ArrowRight')-key('ArrowLeft'));wake();
    }
    if(Math.hypot(dx,dz)>.081){
      if(!roam||auto){roam=true;view='manual';auto=false;updateActions();wakeLock()}
      wake();
      const distance=1.63*dt/Math.max(1,Math.hypot(dx,dz));
      const u=x+distance*(Math.sin(yaw)*dz+Math.cos(yaw)*dx);
      const v=z+distance*(-Math.cos(yaw)*dz+Math.sin(yaw)*dx);
      if(canStand(u,z))x=u;if(canStand(x,v))z=v;
    }
    if(auto){
      walkTime=Math.min(duration,walkTime+dt);
      const p=pointAt(walkTime);
      x=p[0];z=p[1];
      if(!manual){lookX=p[2];lookY=p[3]}
      $('route').firstElementChild.style.width=100*walkTime/duration+'%';
      if(walkTime>=duration){auto=false;view='rim';updateActions();wake();wakeLock()}
    }else if(!manual&&!roam){
      [, , lookX,lookY]=pointAt(walkTime);
    }
    const length=Math.hypot(x-X,z-Z);
    travelled+=length;
    if(enabled&&travelled>nextStep&&length>0){
      sound.step(snow?'snow':x<-21&&x>-41&&Math.abs(z+6.3)<1.4?'wood':x< -51?'rock':'gravel',side);
      side*=-1;
    }
    if(travelled>=nextStep)nextStep=travelled+.654+.031*Math.sin(travelled*4.38);
    const rate=manual?18:3.9,cap=manual?4.15:.556;
    yaw+=clamp(angle(lookX-yaw)*(1-Math.exp(-dt*rate)),-cap*dt,cap*dt);
    pitch=damp(pitch,lookY,rate,dt);
    if(length>0)ground=land.floor(x,z);
    floor=damp(floor,ground,auto?6.6:11,dt);
  }
  function paint(){
    weather=conditions(mode,snow,progress,stamp(),false,skySeed());
    const bob=slow?0:.009*Math.sin(travelled*9.58);
    const eye=[x,floor+1.64+bob,z];
    app.draw(eye,yaw,pitch,weather);
    if(enabled){
      const q=land.q;
      const nearby=hutAmbience(land.t,[q.x+x,q.y+eye[1],q.z+z],[Math.cos(yaw),0,Math.sin(yaw)],weather);
      sound.tick(weather,clock,.92,!modal.open,nearby);
    }
    const here=get(place());
    if(here!==lastPoint){lastPoint=here;label($('place'),here)}
    label($('height'),Math.round(land.q.y+floor).toLocaleString('en'));
    if(lastLabel!==weather.label){lastLabel=weather.label;label($('hour'),lastLabel)}
    forced=false;
  }
  function tick(){
    if(document.hidden||paused)return;
    const now=performance.now();
    const dt=previous?Math.min(.125,(now-previous)/1000):0;
    previous=now;
    if(!modal.open){
      clock+=dt;
      advance(dt);
      if(now>quietAfter&&!keys.size&&pad===null&&!drag&&!document.querySelector(':focus-visible'))document.body.classList.add('quiet');
    }
    const active=auto||drag||pad!==null||keys.size||Math.abs(angle(lookX-yaw))+Math.abs(lookY-pitch)>.00036;
    if(forced||now-lastDraw>=(modal.open?500:active?0:weather.storm>.09?40:100)){lastDraw=now;paint()}
  }
  // Do not expose a blank canvas while Chrome compiles the GLSL programs.
  paint();
  await scene.whenReadyAsync();
  for(let i=0;i<3;i++){await new Promise(requestAnimationFrame);paint()}
  updateActions();wake();
  document.body.className='ready';
  engine.runRenderLoop(tick);
  if (__TEST__ && new URLSearchParams(location.search).has('test')){
    window.app=app;
    window.study={
      state:()=>({x,z,yaw,pitch,mode,snow,auto,clock,walkTime,roam,manual,floor,enabled,steps:sound?.status().steps,audio:sound?.status(),weather,view}),
      // Reproducible, fixed-time walkthrough for frame-by-frame captures.
      frame:index=>{
        if(index===0){
          paused=true;jump('hall',true);auto=true;side=1;
        } else {
          for(let i=0;i<2;i++){clock+=1/60;advance(1/60)}
        }
        paint();
      },
      seek:t=>{if(auto){walkTime=clamp(t,0,duration);advance(0);floor=ground=land.floor(x,z);paint()}},
    };
    window.snap=id=>{
      paused=true;
      if(typeof id==='string')jump(id,true);
      else{
        [x,z,yaw,pitch]=pointAt(id);
        [mode,progress,snow]=['sunrise',.51,false];floor=land.floor(x,z);clock=110+id;
      }
      travelled=0;
      paint();
    };
  }
}
start().catch(report);
