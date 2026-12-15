import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pointAt,canStand,views,duration,viewFragment,times} from './traverse.js';
test('Walk is continuous, clears the building and ends at the rim',()=>{
  let a=pointAt(0);
  for(let i=1;i<=duration*60;i++){
    const b=pointAt(i/60);
    assert.ok(canStand(b[0],b[1]),JSON.stringify({i,b}));
    assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])*60<1.4);
    assert.ok(Math.abs(a[2]-b[2])*60<.152);
    a=b;
  }
  assert.ok(a[0]<-60&&a[1]<0);
  assert.deepEqual(pointAt(1000),a);
});
test('Every shot can be opened in the walking app',()=>{
  for (const shot of Object.values(views)){
    assert.ok(canStand(...shot));
    assert.equal(viewFragment(shot).split(',').length,13);
  }
});

test('A position and its rounded postcard both clear the guardians and signs',()=>{
  for (const [x,z] of [[-15.2,2.1],[-4,-.2],[2.56,17.91],[-44,-8.19],[-16.5,-8.19],[5.25,36]])assert.ok(!canStand(x,z));
  for(const [x,z] of [[0,0],[-16.5,-6],[-44,-6],[7.6,30]])assert.ok(canStand(x,z));
  assert.equal(viewFragment([1.08,2,-1,.1,'cycle',0,false],313.9,20804),'#view=0,6687,0,0,3139,20804,-1000,100,0,0,0,11,20');
  const modes=Array.from(readFileSync(new URL('../page.html',import.meta.url),'utf8').match(/<select id="scene">([\s\S]+?)<\/select>/)[1].matchAll(/option value="([a-z]+)"/g),m=>m[1]);
  for (const [mode,t] of times)assert.equal(modes[+viewFragment([0,0,0,0,mode,t]).split(',')[3]],mode);
});
test('No drop at the final approach, and no step exceeds a comfortable rate of rise',()=>{
  const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
  const g=JSON.parse(read('../grids.json')).find(g=>g.file==='dem15.bin');
  const buf=readFileSync(new URL('../dem15.bin',import.meta.url));
  g.data=new Uint16Array(buf.buffer,buf.byteOffset,buf.byteLength/2);
  const {t,q,bed}=runInNewContext(['../../src/00_util.js','../trail.js','../shrine.js','../ground.js'].map(read).join('\n')+
    ';const t=makeTrail(route,[g]),q=t.at(t.end);({t,q,bed:trailGround(t,[shrineLot(q)]).bed})',{route:JSON.parse(read('../route.json')),g});
  let y;
  for(let i=0;i<=duration*30;i++){
    const [x,z]=pointAt(i/30),e=bed(q.x+x,q.z+z)-q.y;
    if(i<18*30)assert.ok(Math.abs(e)<.24);
    if(i>0)assert.ok(Math.abs(e-y)*30<.59);
    y=e;
  }
  assert.ok(y>8&&y<11);
  // The top terrace and the two arms of the final hairpin meet here.
  // A low trench used to hide the steps and shrine behind a bank.
  let last=-Infinity;
  for(let i=20;i>=0;i--){
    const p=t.pos(t.end-i),floor=bed(p.x,p.z)-q.y;
    assert.ok(floor > -1.1 && floor >= last-.08, JSON.stringify({ i, floor, last }));
    last=floor;
  }
});
