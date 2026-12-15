// node fuji/babylon/smoke.cjs http://127.0.0.1:8281/ [output-directory] [--release] [--full]
const assert=require('node:assert/strict');
const path=require('node:path');
const {launch,open,sleep}=require('../../tools/mobile/cdp');
const release=process.argv.includes('--release');
const full=process.argv.includes('--full');
const outfile=process.argv[3]?.startsWith('--')?null:process.argv[3];
const base=new URL(process.argv[2]);
const address=new URL('summit/',base);
address.searchParams.set('test','1');
async function run(){
  const browser=await launch({port:9507,args:['--enable-unsafe-swiftshader']});
  const p=await open(browser);
  const state=()=>p.ev('study.state()');
  const snap=async name=>{
    if(!outfile)return;
    await sleep(470);await p.shot(path.join(outfile,name+'.png'));
  };
  const inside=async id=>p.ev('document.getElementById('+JSON.stringify(id)+').click()');
  const pressed=id=>p.ev('document.getElementById('+JSON.stringify(id)+').getAttribute("aria-pressed")==="true"');
  const load=async url=>{
    await p.go(url.href);
    await p.until('document.body.classList.contains("ready")||document.body.classList.contains("failed")',35000);
    assert.equal(await p.ev('document.body.classList.contains("ready")'),true);
    assert.equal(await p.ev('typeof window.study'),release?'undefined':'object');
    assert.equal(await p.ev('typeof window.snap'),release?'undefined':'function');
    assert.equal(await p.ev('document.querySelector("canvas").getContext("webgl2").getError()'),0);
    assert.ok(await p.ev('Number.isFinite(parseInt(document.querySelector("#height").textContent))'));
    if(!release){
      const meshes=await p.ev('app.scene.meshes.filter(m=>m.name==="lapilli").map(m=>[m.getTotalVertices(),m.getTotalIndices()])');
      assert.ok(meshes.length && meshes.every(([v,n])=>v>0&&v<n&&n%3===0));
    }
  };
  const goto=async id=>{await inside('menu');await inside('to-'+id);await sleep(230)};
  const locale=async lang=>p.ev('(()=>{const s=document.getElementById("lang");s.value="'+lang+'";s.dispatchEvent(new Event("change"))})()');
  try{
    await p.viewport(390,844,2,true);
    await load(address);
    assert.equal(await p.ev('document.documentElement.lang'),'ja');
    assert.ok(await p.ev('performance.getEntriesByType("resource").some(r=>r.name.endsWith("high-small.webp"))'));
    await snap('start');
    await p.tapOn('#play');
    await p.until('document.getElementById("play").getAttribute("aria-pressed")==="true"');
    await p.slide(1,230,423,106,468);
    await p.lift(1);
    assert.equal(await pressed('play'),true);
    if(!release)assert.equal((await state()).manual,true);
    await p.tapOn('#focus');
    if(!release)assert.equal((await state()).manual,false);
    await p.tapOn('#play');
    assert.equal(await pressed('play'),false);
    const pad=await p.rect('#stick');
    assert.ok(pad&&pad.w>60);
    await p.slide(2,pad.x,pad.y,pad.x+38,pad.y-17);
    await sleep(200);await p.lift(2);
    if(!release)assert.equal((await state()).roam,true);
    await p.tapOn('#menu');await locale('en');
    assert.equal(await p.ev('document.title'),'Mountain Hours · Fuji · Summit walk');
    await snap('options');
    await locale('zh');
    await inside('to-shop');
    await p.until('document.getElementById("place").textContent==="山顶商店"');
    if(!release)await p.until('study.state().audio.murmur>0.002',6000);
    await goto('snow');
    if(!release)await p.until('study.state().audio.murmur<.0007',6500);
    await goto('snow');await goto('rim');await goto('storm');
    assert.equal(await pressed('to-storm'),true);
    if(!release)assert.equal((await state()).weather.storm,1);
    await snap('rain');
    await goto('cycle');
    await sleep(550);
    await inside('menu');
    const jump=await p.ev('document.getElementById("standard").href');
    const bits=new URL(jump).hash.slice(6).split(',').map(Number);
    assert.equal(new URL(jump).origin,base.origin);
    assert.equal(new URL(jump).searchParams.get('lang'),'zh');
    const compare=await p.ev('document.getElementById("compare").href');
    assert.equal(compare,new URL('summit/compare/?lang=zh',base).href);
    assert.equal(bits[3],0);
    assert.ok(bits[4]>0&&bits[4]<500);
    assert.equal(bits[5],20804);
    assert.deepEqual(bits.slice(-2),[-520,-35]);
    await inside('back');
    await inside('sound');
    assert.equal(await pressed('sound'),false);
    await goto('night');
    assert.equal(await p.ev('document.getElementById("view").getContext("webgl2").getError()'),0);
    console.log('Touch, gaze, joystick, recenter, languages, seasons, shop, mute, weather and postcard OK');
    await p.viewport(1440,810,1,false);
    await p.ev('localStorage.setItem("fuji.scenery.2",JSON.stringify({muted:true}))');
    const wide=new URL(address);wide.searchParams.set('wide',1);
    await load(wide);
    assert.equal(await p.ev('document.documentElement.lang'),'zh');
    await inside('play');
    assert.equal(await pressed('sound'),false);
    await inside('sound');
    assert.equal(await pressed('sound'),true);
    if(!release&&!full){
      await p.until('study.state().steps?.count>0',7000);
      await p.ev('study.seek(74)');
    }
    if(full||!release){
      await p.until('document.body.classList.contains("quiet")',11000);
      await snap('walking');
      await p.until('document.getElementById("play").getAttribute("aria-pressed")==="false"',100000);
      assert.equal(await p.ev('document.getElementById("place").textContent'),'火山口');
      await snap('arrived');
      if(!release){
        const s=await state();
        assert.equal(s.walkTime,81);
        assert.ok(s.x< -60&&s.x> -62&&s.floor>8&&s.steps.count>0);
      }
    }
    await p.c.send('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW'});
    await sleep(360);
    await p.c.send('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW'});
    assert.equal(await pressed('play'),false);
    if(!release)assert.equal((await state()).roam,true);
    await inside('play');
    assert.equal(await pressed('play'),true);
    await goto('east');
    await snap('east');
    assert.equal(await p.ev('document.getElementById("view").getContext("webgl2").getError()'),0);
    assert.deepEqual(p.errors,[]);
    console.log('Desktop, sound preferences, keyboard, replay, sunrise, WebGL 2 OK',full?'(full walk)':'');
  }finally{p.close();browser.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1});
