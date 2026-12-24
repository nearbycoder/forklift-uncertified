// Photograph every warehouse with the real renderer.
// Usage: node tools/stills.mjs [site...]
import {mkdirSync,writeFileSync} from 'node:fs';
import {start} from '../tests/chrome.mjs';

mkdirSync('web/media/sites',{recursive:true});
const app=await start({width:1280,height:720}),{page}=app;
try {
  await page.route('**/media/sites/*',r=>r.fulfill({status:204}));
  await page.goto(app.origin+'/play.html');
  await page.waitForFunction(()=>window.shiftDesk?.desk?.visible,null,{timeout:90000});
  await page.addStyleTag({content:'#desk,#hud,#flash{display:none!important}'});
  const picks=process.argv.slice(2).map(Number);
  for(let site=0;site<24;site++) {
    if(picks.length&&!picks.includes(site))continue;
    await page.evaluate(async site=>{
      const g=shiftDesk;g.profile.markers=false;g.profile.scale=1;
      await g.load({mode:1,site,vehicle:0},77);
      g.applyProfile();
      Object.assign(g.sim.view,{cam:1,yaw:{2:.62,6:-.6,7:.6,23:-.6}[site]??[.62,-.6,2.6,-2.55][site%4],pitch:.06,zoom:1.12});
      g.canvas.width=1280;
    },site);
    await page.waitForTimeout(900);
    const shot=await page.locator('#yard').screenshot({type:'png'});
    const webp=await page.evaluate(async data=>{
      const image=await createImageBitmap(await(await fetch('data:image/png;base64,'+data)).blob());
      const c=document.createElement('canvas');c.width=960;c.height=540;
      const b=c.getContext('2d');b.imageSmoothingQuality='high';b.drawImage(image,0,0,960,540);
      return c.toDataURL('image/webp',.78).split(',')[1];
    },shot.toString('base64'));
    writeFileSync('web/media/sites/'+String(site).padStart(2,'0')+'.webp',Buffer.from(webp,'base64'));
    process.stdout.write('.');
  }
  // The driver's seat, for the website.
  if(!picks.length||picks.includes(24)) {
    await page.setViewportSize({width:1280,height:960});
    await page.evaluate(async()=>{const g=shiftDesk;g.profile.markers=false;g.profile.mirror=true;await g.load({mode:1,site:0,vehicle:0},77);g.applyProfile();Object.assign(g.sim.view,{cam:0,yaw:0,pitch:.03,zoom:1});g.desk.visible=false;g.desk.root.hidden=true;g.driver.active=false});
    await page.waitForTimeout(900);
    const shot=await page.locator('#yard').screenshot({type:'png'});
    const webp=await page.evaluate(async data=>{const image=await createImageBitmap(await(await fetch('data:image/png;base64,'+data)).blob());const c=document.createElement('canvas');c.width=1280;c.height=960;c.getContext('2d').drawImage(image,0,0,1280,960);return c.toDataURL('image/webp',.8).split(',')[1]},shot.toString('base64'));
    writeFileSync('web/media/cab.webp',Buffer.from(webp,'base64'));
  }
  console.log(app.errors.length?app.errors:' ok');
} finally {await app.close()}
