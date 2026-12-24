import { chromium } from 'playwright-core';
import {existsSync} from 'node:fs';
import {serve} from '../tools/serve.mjs';
const chrome = process.env.CHROME_BIN ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser',
].find(p=>existsSync(p));

export async function start({width=1400,height=850,dist=false,origin=null,mobile=false}={}) {
  const server=origin?null:await serve({fixture:true,dist});
  const url=origin??server.origin;
  let browser;
  try {
    browser=await chromium.launch({executablePath:chrome,headless:true,args:[
      '--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage',
      ...(process.env.SOFTWARE_GL?['--use-angle=swiftshader']:[])
    ]});
    const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
    // A machine without a graphics chip spends its whole day drawing, and the game
    // falls behind the hands that play it. So draw a frame every two seconds and run them all.
    if(process.env.SOFTWARE_GL)await page.addInitScript(()=>{
      let frame=-1,drawn=-1e9,on=true;
      for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) {
        const draw=WebGL2RenderingContext.prototype[k];
        WebGL2RenderingContext.prototype[k]=function(...a){
          const now=document.timeline.currentTime;
          if(now!==frame){frame=now;on=now-drawn>2000;if(on)drawn=now}
          if(on)draw.apply(this,a);
        };
      }
    });
    const errors=[];
    page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    page.on('console',entry=>{
      const text=entry.text();
      if(entry.type()==='error'||/GL_INVALID/.test(text)) {console.error(text);errors.push(text)}
    });
    return {page,browser,origin:url,errors,async close(){await browser.close();server?.close()}};
  } catch(e){await browser?.close();server?.close();throw e}
}
