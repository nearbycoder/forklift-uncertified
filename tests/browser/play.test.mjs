// A new employee's first day, through the real page and a real keyboard.
import assert from 'node:assert/strict';
import {after,before,test} from 'node:test';
import {start} from '../chrome.mjs';

const dist=!!process.env.DIST,origin=process.env.ORIGIN??null;
let app,page;
const s=()=>page.evaluate(()=>({...shiftDesk.sim.state,notes:0}));
const ready=()=>page.waitForFunction(()=>window.shiftDesk?.desk?.visible&&!shiftDesk.busy,null,{timeout:90000});
const hold=async(key,done,timeout=20000)=>{await page.keyboard.down(key);try{await page.waitForFunction(done,null,{timeout,polling:16})}finally{await page.keyboard.up(key)}};

before(async()=>{app=await start({dist,origin,width:1280,height:720});page=app.page;await page.goto(app.origin+'/play.html');await ready()});
after(()=>app?.close());

test('the first contract can be delivered with W, E, Q and S',{timeout:120000},async()=>{
  await page.click('[data-do=start]');
  await page.waitForFunction(()=>shiftDesk.live&&!shiftDesk.desk.visible);
  await page.evaluate(()=>shiftDesk.sound.loaded);
  await hold('KeyW',()=>{const q=shiftDesk.sim.state;return q.aligned&&q.gap<.12||q.phase===1});
  await page.waitForTimeout(500);
  await hold('KeyE',()=>shiftDesk.sim.state.lift>.38);
  assert.equal((await s()).lifted,1);
  await hold('KeyW',()=>{const q=shiftDesk.sim.state;return q.inside&&q.pz<q.tz+.2});
  await page.waitForTimeout(700);
  await hold('KeyQ',()=>shiftDesk.sim.state.lift<.095);
  await hold('KeyS',()=>shiftDesk.sim.state.result===1);
  await page.waitForFunction(()=>shiftDesk.session.receipt&&shiftDesk.desk.tab==='receipt',null,{timeout:15000});
  const r=await page.evaluate(()=>shiftDesk.session.receipt);
  assert.equal(r.result,1);assert.equal(r.delivered,1);assert.ok(r.net>0);
  const cues=await page.evaluate(()=>({radio:[...shiftDesk.sound.radio.used],effects:[...shiftDesk.sound.latest.keys()]}));
  assert.deepEqual(cues.radio,['lift','fragile','clean']);
  for(const key of ['forks','secured','bell'])assert.ok(cues.effects.includes(key),'Missing '+key);
  assert.equal(await page.locator('[data-do=next]').count(),1);
});

test('the career survives a reload',async()=>{
  const cash=await page.evaluate(()=>shiftDesk.profile.cash);
  await page.reload();await ready();
  assert.deepEqual(await page.evaluate(()=>[shiftDesk.profile.cash,shiftDesk.profile.passed,shiftDesk.selection.site]),[cash,[0],1]);
});

test('the second contract saves the trailer delivery and its pay exactly once',{timeout:120000},async()=>{
  const cash=await page.evaluate(()=>shiftDesk.profile.cash);
  await page.click('[data-do=start]');
  await page.waitForFunction(()=>shiftDesk.live&&!shiftDesk.desk.visible&&shiftDesk.sim.options.site===1);
  await hold('KeyW',()=>shiftDesk.sim.state.phase===1);
  await hold('KeyE',()=>{const q=shiftDesk.sim.state;return q.lift>q.ty+.25});
  const load=await s();
  assert.ok(load.lifted&&load.engaged&&load.load>58&&load.ty>0);
  await hold('KeyW',()=>{const q=shiftDesk.sim.state;return q.inside&&q.pz<q.tz+.2});
  await page.waitForFunction(()=>Math.abs(shiftDesk.sim.state.speed)<.05);
  await hold('KeyQ',()=>shiftDesk.sim.state.phase===4);
  await hold('KeyS',()=>shiftDesk.sim.state.result===1);
  await page.waitForFunction(()=>shiftDesk.session.receipt&&shiftDesk.desk.tab==='receipt');
  const r=await page.evaluate(()=>shiftDesk.session.receipt);
  assert.equal(r.delivered,1);assert.equal(r.gross,0);assert.ok(r.net>0);
  await page.reload();await ready();
  assert.deepEqual(await page.evaluate(()=>[shiftDesk.profile.cash,shiftDesk.profile.passed,shiftDesk.profile.deliveries,shiftDesk.selection.site]),
    [cash+r.net,[0,1],2,2]);
});

test('destruction files claims, replays them and bills the shift',{timeout:60000},async()=>{
  await page.click('[data-do=mode][data-mode="2"]');await page.click('[data-do=start]');
  await page.waitForFunction(()=>shiftDesk.live&&shiftDesk.sim.options.mode===2);
  await hold('KeyW',()=>shiftDesk.sim.state.gross>1e5||shiftDesk.sim.state.replaying);
  await page.waitForFunction(()=>shiftDesk.sim.state.saved>0,null,{timeout:15000});
  await page.evaluate(()=>{const g=shiftDesk;if(!g.sim.state.replaying)g.act('replay')});
  await page.waitForFunction(()=>shiftDesk.sim.state.replaying);
  assert.ok(await page.evaluate(()=>!shiftDesk.sound.track&&!shiftDesk.sound.speech&&!shiftDesk.sound.radio.caption));
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!shiftDesk.sim.state.replaying);
  await page.keyboard.press('Escape');await page.waitForFunction(()=>shiftDesk.desk.visible);
  await page.click('[data-tab=claims]');
  assert.ok(await page.locator('.form tbody tr').count()>0);
  await page.evaluate(()=>shiftDesk.finish());
  await page.waitForFunction(()=>shiftDesk.session.receipt&&shiftDesk.desk.visible,null,{timeout:30000});
  assert.ok((await page.evaluate(()=>shiftDesk.session.receipt.gross))>1e5);
});

test('screenshots, report cards and certificates are real images',async()=>{
  const saved=async click=>{const [d]=await Promise.all([page.waitForEvent('download'),click()]);return d.suggestedFilename()};
  assert.equal(await saved(()=>page.click('[data-do=card]')),'forklift-uncertified-report.png');
  await page.click('[data-do=tab][data-tab=company]');
  assert.match(await saved(()=>page.click('[data-do=certificate]')),/^Certificate-ish.*\.png$/);
  assert.equal(await saved(()=>page.click('[data-do=export]')),'forklift-uncertified-record.json');
});

test('every desk screen fits and stays keyboard reachable',async()=>{
  for(const tab of ['garage','company','settings','training','shifts']) {
    await page.click(`[data-do=tab][data-tab=${tab}]`);await page.waitForTimeout(120);
    const wide=await page.evaluate(()=>{const e=document.querySelector('.sheet');return e.scrollWidth-e.clientWidth});
    assert.ok(wide<=1,tab+' overflows by '+wide);
    const names=await page.evaluate(()=>[...document.querySelectorAll('#desk button,#desk a,#desk select,#desk input')].filter(e=>e.offsetParent&&!(e.textContent.trim()||e.ariaLabel||e.title||e.labels?.length)).length);
    assert.equal(names,0,tab+' has unnamed controls');
  }
});

test('the builder places a piece and remembers it',async()=>{
  await page.evaluate(()=>shiftDesk.leave());await page.waitForFunction(()=>shiftDesk.desk.tab==='shifts'&&!shiftDesk.busy);
  await page.click('[data-do=mode][data-mode="9"]');await page.click('[data-do=start]');
  await page.waitForFunction(()=>shiftDesk.live);await page.evaluate(()=>shiftDesk.act('build'));
  await page.click('[data-do=part][data-value="2"]');
  await page.locator('#plan').click({position:{x:120,y:180}});
  await page.click('[data-do=place]');
  await page.waitForFunction(()=>shiftDesk.profile.workshop.length===1);
  await page.reload();await ready();
  assert.equal(await page.evaluate(()=>shiftDesk.profile.workshop.length),1);
  assert.deepEqual(app.errors,[]);
});

test('a phone gets sticks, and they drive',{timeout:90000},async()=>{
  const phone=await start({dist,origin,width:844,height:390,mobile:true});
  try {
    const p=phone.page;await p.goto(phone.origin+'/play.html?mode=10');
    await p.waitForFunction(()=>window.shiftDesk?.desk?.visible&&!shiftDesk.busy,null,{timeout:60000});
    await p.locator('[data-do=start]').scrollIntoViewIfNeeded();await p.tap('[data-do=start]');
    await p.waitForFunction(()=>shiftDesk.live&&shiftDesk.hud.touch);
    await p.evaluate(()=>shiftDesk.sound.loaded);
    const box=await p.locator('[data-stick=drive]').boundingBox();
    const cdp=await p.context().newCDPSession(p),touch=(type,dy=0)=>cdp.send('Input.dispatchTouchEvent',{
      type,touchPoints:type==='touchEnd'?[]:[{x:box.x+box.width/2,y:box.y+box.height/2+dy}]
    });
    await touch('touchStart');
    try {
      await touch('touchMove',-45);
      // Slow frames cap the physics step. Hold for 900 ms on the shift clock.
      const [z,time]=await p.evaluate(()=>[shiftDesk.sim.state.z,shiftDesk.sim.state.time]);
      await p.waitForFunction(t=>shiftDesk.sim.state.time>=t+.9,time,{timeout:15000});
      const distance=z-(await p.evaluate(()=>shiftDesk.sim.state.z));
      assert.ok(distance>.3,'The truck moved forward '+distance+' m');
    } finally {await touch('touchEnd')}
    await p.waitForFunction(()=>shiftDesk.sim.players[0].gas===0&&Math.abs(shiftDesk.sim.state.speed)<.05,null,{timeout:15000});
    assert.ok(await p.evaluate(()=>!shiftDesk.sound.track&&!shiftDesk.sound.speech&&shiftDesk.sound.loops.has('motor')));
    assert.deepEqual(phone.errors,[]);
  } finally {await phone.close()}
});

test('a phone tilt warning stays actionable without the keycap and clears on recovery',{timeout:90000},async()=>{
  const phone=await start({dist,origin,width:844,height:390,mobile:true}),p=phone.page;
  try {
    await p.goto(phone.origin+'/play.html');
    await p.waitForFunction(()=>window.shiftDesk?.desk?.visible&&!shiftDesk.busy,null,{timeout:60000});
    await p.tap('[data-do=start]');await p.waitForFunction(()=>shiftDesk.live&&shiftDesk.hud.touch);
    await p.evaluate(()=>shiftDesk.sound.loaded);
    const cdp=await p.context().newCDPSession(p);
    async function push(stick,dx,dy,stop){
      const b=await p.locator('[data-stick='+stick+']').boundingBox();
      const touch=(type,x=0,y=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:
        [{x:b.x+b.width*(.5+.42*x),y:b.y+b.height*(.5+.42*y)}]});
      await touch('touchStart');await touch('touchMove',dx,dy);
      try {await p.waitForFunction(stop)} finally {await touch('touchEnd')}
    }
    await push('drive',0,-1,()=>shiftDesk.sim.state.phase===1);
    await p.waitForFunction(()=>!document.querySelector('#dispatch-caption').hidden);
    assert.equal(await p.innerText('#spoken'),'Forks in. Lift slowly.');
    await push('lift',0,-1,()=>shiftDesk.sim.state.lift>.49);
    await push('lift',1,0,()=>shiftDesk.sim.state.tilt>.18);
    assert.ok(await p.evaluate(()=>shiftDesk.sound.loops.has('tilt')));
    await p.waitForFunction(()=>document.querySelector('#directive').dataset.risk==='1');
    assert.equal(await p.isVisible('#directive .move-key'),false);
    for(const [width,height] of [[844,390],[390,844],[568,320]]){
      await p.setViewportSize({width,height});
      assert.match(await p.innerText('#directive'),/LIFT \/ TILT left/);
      assert.ok(await p.locator('#directive').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    }
    await push('lift',-1,0,()=>shiftDesk.sim.state.tilt<.045);
    await p.waitForFunction(()=>document.querySelector('#directive').dataset.risk==='0');
    assert.match(await p.innerText('#directive'),/Carry to the gold bay/);
    assert.deepEqual(await p.evaluate(()=>[shiftDesk.sim.state.engaged,shiftDesk.sim.state.gross]),[1,0]);
    assert.deepEqual(phone.errors,[]);
  } finally {await phone.close()}
});

test('co-op on a phone can switch trucks with the default split-screen preference',{timeout:90000},async()=>{
  const phone=await start({dist,origin,width:844,height:390,mobile:true});
  try {
    const p=phone.page;
    await p.goto(phone.origin+'/play.html?mode=11');
    await p.waitForFunction(()=>window.shiftDesk?.desk?.visible&&!shiftDesk.busy,null,{timeout:60000});
    await p.tap('[data-do=start]');
    await p.waitForFunction(()=>shiftDesk.live&&shiftDesk.hud.touch);
    assert.equal(await p.evaluate(()=>shiftDesk.profile.split),true);
    assert.equal(await p.isVisible('#split'),false);
    for(const driver of [1,0]){
      await p.tap('[data-action=swap]');
      await p.waitForFunction(i=>shiftDesk.sim.state.driver===i,driver);
    }
    assert.deepEqual(phone.errors,[]);
  } finally {await phone.close()}
});

test('orientation teaches the keys one at a time and certifies the driver',{timeout:120000},async()=>{
  const fresh=await start({dist,origin,width:1280,height:720}),q=fresh.page;
  try {
    await q.goto(fresh.origin+'/play.html');await q.waitForFunction(()=>window.shiftDesk?.desk?.visible&&!shiftDesk.busy,null,{timeout:90000});
    await q.click('[data-do=lesson]');await q.waitForFunction(()=>shiftDesk.live&&shiftDesk.sim.options.lesson);
    const reach=n=>q.waitForFunction(n=>shiftDesk.sim.state.lesson>=n,n,{timeout:15000}).catch(async()=>{throw Error('Stuck on step '+await q.evaluate(()=>shiftDesk.sim.state.lesson)+' before '+n)});
    const on=async(key,done)=>{await q.keyboard.down(key);try{await q.waitForFunction(done,null,{timeout:20000,polling:16})}finally{await q.keyboard.up(key)}};
    await reach(4);await q.waitForFunction(()=>document.querySelector('.move-key').textContent==='1/11');
    assert.doesNotMatch(await q.innerText('#task-info'),/FRAGILE/);
    await on('KeyH',()=>shiftDesk.sim.state.lesson>4||shiftDesk.sim.state.meter>=1);await reach(5);
    await on('KeyA',()=>shiftDesk.sim.state.meter>=.5);await on('KeyD',()=>shiftDesk.sim.state.lesson>5||shiftDesk.sim.state.meter>=1);await reach(6);
    await on('KeyW',()=>shiftDesk.sim.state.z<9.8);await reach(7);await q.waitForTimeout(900);
    await on('KeyS',()=>shiftDesk.sim.state.z>12.3);await reach(8);await q.waitForTimeout(900);
    await on('KeyE',()=>shiftDesk.sim.state.lesson>8||shiftDesk.sim.state.meter>=1);await reach(9);
    await on('KeyQ',()=>shiftDesk.sim.state.lesson>9||shiftDesk.sim.state.meter>=1);await reach(10);await q.waitForTimeout(900);
    await on('KeyW',()=>shiftDesk.sim.state.lesson>10||shiftDesk.sim.state.meter>=1);await reach(11);
    await q.waitForFunction(()=>!document.querySelector('#dispatch-caption').hidden&&shiftDesk.sound.track&&shiftDesk.sound.speech?.name==='lift');
    assert.equal(await q.innerText('#spoken'),'Forks in. Lift slowly.');
    await on('KeyE',()=>shiftDesk.sim.state.lift>.42);await reach(12);await q.waitForTimeout(900);
    await on('KeyW',()=>shiftDesk.sim.state.inside);await reach(13);
    await on('KeyQ',()=>shiftDesk.sim.state.lesson>13||shiftDesk.sim.state.meter>=1);await reach(14);
    await on('KeyS',()=>shiftDesk.sim.state.delivered>0);
    await q.waitForFunction(()=>shiftDesk.desk.visible&&shiftDesk.desk.tab==='graduate',null,{timeout:20000});
    assert.equal(await q.evaluate(()=>shiftDesk.profile.trained),true);
    assert.deepEqual(await q.evaluate(()=>[...shiftDesk.sound.radio.used]),['lift','clean']);
    assert.deepEqual(fresh.errors,[]);
    if(process.env.SHOT)await q.screenshot({path:process.env.SHOT});
  } finally {await fresh.close()}
});
