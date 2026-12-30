import assert from 'node:assert/strict';
import {after,before,test} from 'node:test';
import {start} from '../chrome.mjs';

const dist=!!process.env.DIST,origin=process.env.ORIGIN??null;
let app,page;
before(async()=>{app=await start({dist,origin,width:1366,height:800});page=app.page;await page.route('https://app.bloodhog.com/**',r=>r.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:''}));await page.goto(app.origin+'/');await page.waitForSelector('#gallery a')});
after(()=>app?.close());

test('the big button leads to the game and the source is one click away',async()=>{
  const cta=page.locator('.hero .primary');
  assert.equal(await cta.innerText().then(t=>t.toUpperCase()),"I'M PROBABLY QUALIFIED — PLAY NOW");
  assert.equal(await cta.getAttribute('href'),'play.html');
  assert.equal(await page.locator('.top a[href="https://github.com/nearbycoder/forklift-uncertified"]').count(),1);
});

test('the damage counter counts up',async()=>{
  const read=()=>page.locator('#total').innerText().then(t=>+t.replace(/\D/g,''));
  const a=await read();await page.waitForTimeout(3200);assert.ok(await read()>a);
  assert.equal(await page.locator('#claims li').count(),3);
});

test('the showroom renders real vehicles and changes them',async()=>{
  await page.locator('#fleet').scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('#stagenote').textContent==='',null,{timeout:60000});
  await page.click('#picker button:nth-child(11)');
  assert.equal(await page.locator('#model').innerText().then(t=>t.toLowerCase()),'exit interview');
  assert.equal(await page.locator('#drive').getAttribute('href'),'play.html?mode=9&vehicle=10');
});

test('replays, trailer and artwork all load',async()=>{
  const bad=await page.evaluate(async()=>{
    const urls=[...new Set([...document.querySelectorAll('img,source,video')].flatMap(e=>[e.getAttribute('src'),e.getAttribute('poster')]).filter(Boolean))];
    return (await Promise.all(urls.map(async u=>(await fetch(u,{method:'HEAD'})).ok?null:u))).filter(Boolean);
  });
  assert.deepEqual(bad,[]);
  for(let i=0;i<4;i++){await page.click(`[data-file="${i}"]`);await page.waitForFunction(()=>document.querySelector('#replay').readyState>=2,null,{timeout:15000})}
});

test('the exam always finds a reason to certify you',async()=>{
  await page.fill('#name','Pat Lett');
  for(let i=0;i<5;i++)await page.check(`input[name=q${i}][value="2"]`);
  await page.click('#quiz button[type=submit]');
  assert.match(await page.locator('#grade').innerText(),/274%/);
  const [d]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
  assert.equal(d.suggestedFilename(),'Certificate-ish-Pat-Lett.png');
});

test('nothing sticks out on a phone',async()=>{
  await page.setViewportSize({width:360,height:740});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360);
  const h1=await page.locator('.hero h1 em').evaluate(e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect().right});
  assert.ok(h1<=360,'Title ends at '+h1);
  assert.deepEqual(app.errors,[]);
});
