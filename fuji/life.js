// Scenery only. A few small parties follow the actual switchbacks, with
// staggered starts. They never enter the summit room or affect its headcount.
function trailParties(t) {
  const count=t.sand?18:42;
  const spacing=t.end/count,rand=RNG(t.sand?512:1942);
  const people=[];
  for(let j=0;j<count;j++){
    const start=(j+rand()*.59)*spacing;
    const group=rand()<.41?1:rand()<.79?2:3;
    for(let i=0;i<group;i++){
      people.push({id:Math.floor(rand()*4).toString(16)+'-'+j+'-'+i,start:start-i*4.13,phase:rand()*6.28,side:j%3===0?-1:1});
    }
  }
  return function nearby(eye,right,bed,w){
    const top=t.at(t.end);
    const bodies=[],lamps=[];
    const speed=t.sand?.936:.461;
    const elapsed=speed*w.seconds;
    for(const g of people){
      const i=(t.end+g.start+elapsed)%t.end;
      if(i<62||i>t.end-49)continue;
      const p=t.pos(i);
      if(Math.abs(p.x-eye[0])>340||Math.abs(p.z-eye[2])>340)continue;
      if(w.night<.065&&(Math.abs(p.x-eye[0])>73||Math.abs(p.z-eye[2])>73))continue;
      const a=t.pos(Math.max(0,i-1.8)),b=t.pos(Math.min(t.end,i+1.8));
      const heading=Math.atan2(b.x-a.x,a.z-b.z);
      const u=Math.sin(heading),v=Math.cos(heading);
      const offset=g.side*(Math.min(.784,p.w*.572)+.074*Math.cos(i*.262));
      const x=p.x+offset*v,z=p.z+offset*u;
      const horizontal=Math.hypot(x-eye[0],z-eye[2]);
      if(horizontal<.61||horizontal>337)continue;
      const y=horizontal<56?bed(x,z):p.y;
      const d=Math.hypot(horizontal,y+1.63-eye[1]);
      const stride=i*6.37+g.phase;
      if(d<71) bodies.push({...g,x:x-top.x,z:z-top.z,heading,stride,speed:.736,rest:0,action:'',range:d,hiking:true});
      if(w.night>.06) {
        const facing=(u*(eye[0]-x)-v*(eye[2]-z))/d;
        const glow=smooth(.61,1.32,horizontal)*(.21+.79*smooth(-.74,.69,facing))*(1-smooth(191,337,d))*(1-.76*w.storm);
        lamps.push(x+u*.216,y+1.633+.024*Math.cos(2*stride),z-v*.216,glow);
      }
    }
    bodies.sort((a,b)=>a.range-b.range);
    bodies.length=Math.min(bodies.length,9);
    return {bodies,lamps};
  };
}
// The distance envelope is independent of walking speed. The same local
// source remains on the correct side when turning your head at the counter.
function hutAmbience(t,eye,right,w){
  if(t.sand || w.winter)return null;
  let best=0,pan=0;
  function listen(x,y,z){
    const dx=x-eye[0],dz=z-eye[2],dy=y+1.2-eye[1];
    const d=Math.hypot(dx,dy*1.38,dz);
    const gain=1-smooth(1.3,17,d);
    if(gain>best){
      best=gain;
      pan=clamp((dx*right[0]+dz*right[2])/Math.max(2,d),-.77,.77);
    }
  }
  for(const h of t.huts){
    if(h.p.i<100||h.d<2.5||h.d>40||h.p.i===t.end)continue;
    if(Math.abs(h.x-eye[0])<24&&Math.abs(h.z-eye[2])<24)listen(h.x,h.p.y,h.z);
  }
  const q=t.at(t.end);
  listen(q.x-1,q.y,q.z+30);
  return best?{gain:best*(1-.51*w.night)*(1-.58*w.storm),pan}:null;
}
