// Cut the filmed scenes into the trailer and the website's replay loops.
// Needs ffmpeg. Run node tools/footage.mjs first.
import {spawn,spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {start} from '../tests/chrome.mjs';

const fps=30,W=1280,H=720,rate=48000,out='web/media/';
const reel=name=>({name,dir:'.local/footage/'+name+'/',...JSON.parse(readFileSync('.local/footage/'+name+'/events.json','utf8'))});
// [scene, first second, length, caption, small print]
const cut=[
  ['card',0,2.2,'Liability Logistics presents','A mandatory training film'],
  ['pickup',.6,4.2,'Day one','Antique glassware / $2,700,000'],
  ['cake',1.3,3,'Handle with care'],
  ['dinosaur',.7,2.8,'Trust your training'],
  ['tower',.4,3.2,'There was no training'],
  ['cab',0,3.6,''],
  ['dominoes',.9,4.6,''],
  ['ground',.7,3.6,''],
  ['rocket',.2,3.6,''],
  ['pins',1.4,3,'Please remain professional'],
  ['night',.3,2.6,'Other shifts are available'],
  ['card',0,4.4,'Forklift Uncertified','Zero certification. Unlimited liability.']
];

const ffmpeg=(args,input)=>{
  const r=spawnSync('ffmpeg',['-y','-loglevel','error',...args],{input,maxBuffer:1<<28});
  if(r.status)throw new Error(r.stderr?.toString()||'ffmpeg failed');
  return r.stdout;
};

// --- Sound: only the effects that ship with the game ----------------------
const clips={};
const clip=name=>clips[name]??=(b=>new Float32Array(b.buffer,b.byteOffset,b.length>>2))(ffmpeg(['-i','web/sfx/'+name+'.mp3','-f','f32le','-ac','1','-ar',String(rate),'-']));
const total=cut.reduce((n,c)=>n+c[2],0),mix=[new Float32Array(total*rate+rate),new Float32Array(total*rate+rate)];
function add(name,at,gain,pitch=1,pan=0) {
  const s=clip(name),from=Math.round(at*rate),l=gain*Math.cos((pan+1)*Math.PI/4)*1.4,r=gain*Math.sin((pan+1)*Math.PI/4)*1.4;
  for(let i=0;i<(s.length-2)/pitch;i++) {
    const k=i*pitch,j=k|0,v=s[j]+(s[j+1]-s[j])*(k-j);
    if(from+i>=mix[0].length)break;
    mix[0][from+i]+=v*l;mix[1][from+i]+=v*r;
  }
}
function engine(shot,at,first,frames) {
  const s=clip([1,3,6,7,11].includes(shot.vehicle)?'motor2':'motor'),p=clip('pump');
  let phase=0,lift=0,gain=0,hydro=0;
  for(let i=0;i<frames/fps*rate;i++) {
    const m=shot.motion[Math.min(shot.motion.length-1,first+Math.floor(i/rate*fps))],work=Math.min(1,Math.abs(m[0])*.22);
    phase+=(.81+work*.63)*Math.max(.46,shot.speed);lift+=1;
    gain+=((.15+work*.16)-gain)*.0006;hydro+=(Math.min(1,Math.abs(m[1]))*.3-hydro)*.0006;
    const edge=Math.min(1,i/900,(frames/fps*rate-i)/900);
    const v=(s[(phase|0)%s.length]*gain+p[lift%p.length]*hydro)*edge,k=Math.round(at*rate)+i;
    mix[0][k]+=v;mix[1][k]+=v;
  }
}
const cargo=JSON.parse(readFileSync('content/cargo.json','utf8'));
let at=0;const shots=cut.map(([name,from,length,title,small],index)=>{
  const s={name,at,first:Math.round(from*fps),frames:Math.round(length*fps),title,small,index};
  if(name==='card'){add('rack',at+.05,.55,.8);if(index)add('duck',at+1.9,.8)}
  else {
    const shot=s.shot=reel(name);
    if(s.first+s.frames>shot.frames)throw new Error(name+' is '+(shot.frames/fps)+' s long');
    engine(shot,at,s.first,s.frames);
    const busy={};
    for(const e of shot.events) {
      const t=e.t-from;if(t<0||t>=length)continue;
      const pitch=(.92+.03*(e.code%6))*Math.max(.55,shot.speed),pan=Math.max(-1,Math.min(1,e.x/5));
      const hit=(n,g)=>{if(t-(busy[n]??-1)>.07){busy[n]=t;add(n,at+t,g,pitch,pan)}};
      const material=cargo[e.code]?.material;
      if(e.kind===1)hit('wood',Math.min(.5,e.speed*.1));
      else if(e.kind===2)hit('wood',.4);
      else if(e.kind===3)hit(e.code===14?'spill':material===1||material===2?'glass':'wood',.7);
      else if(e.kind===4)hit('rack',.8);
      else if(e.kind===6){hit('glass',.4);hit('spill',.7)}
      else if(e.kind===7)hit(e.code?'bell':'wood',.5);
    }
    if(shot.motion.some(m=>m[2]))add('jet',at,.8,.9);
    if(name==='pins')add('horn',at+.2,.5);
  }
  at+=length;return s;
});
const pcm=new Float32Array(total*rate*2);
for(let i=0;i<pcm.length/2;i++)for(const c of [0,1])pcm[i*2+c]=Math.tanh(mix[c][i]*.92);
mkdirSync('.local/footage',{recursive:true});mkdirSync(out+'clips',{recursive:true});
writeFileSync('.local/footage/mix.f32',Buffer.from(pcm.buffer));

// --- Picture --------------------------------------------------------------
const app=await start({width:W,height:H}),{page}=app;
const encoder=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-framerate',String(fps),'-i','-',
  '-f','f32le','-ar',String(rate),'-ac','2','-i','.local/footage/mix.f32','-c:v','libx264','-preset','slow','-crf','27','-pix_fmt','yuv420p',
  '-c:a','aac','-b:a','128k','-shortest','-movflags','+faststart',out+'trailer.mp4'],{stdio:['pipe','inherit','inherit']});
const finished=new Promise((ok,fail)=>encoder.on('close',c=>c?fail(new Error('Encoder stopped')):ok()));
try {
  await page.goto(app.origin+'/__fixture/index.html');
  await page.waitForFunction(()=>window.ready);
  await page.evaluate(async()=>{
    const css=document.createElement('link');css.rel='stylesheet';css.href='/base.css';document.head.append(css);
    await new Promise(ok=>css.onload=ok);
    await Promise.all(['400 20px Anton','italic 900 20px Barlow','500 20px Plex'].map(f=>document.fonts.load(f)));
    window.logo=new Image();logo.src='/brand.svg';await logo.decode();
    const c=document.createElement('canvas');c.width=1280;c.height=720;window.b=c.getContext('2d');
    window.compose=async({jpg,title,small,t,left,gross,card,last})=>{
      const ease=x=>1-(1-Math.min(1,Math.max(0,x)))**3;
      if(card) {
        b.fillStyle='#17191b';b.fillRect(0,0,1280,720);
        const roll=t*40%48;
        for(const y of [0,696]){b.save();b.beginPath();b.rect(0,y,1280,24);b.clip();b.fillStyle='#ffc524';b.fillRect(0,y,1280,24);b.fillStyle='#17191b';
          for(let x=-60+roll;x<1320;x+=48){b.beginPath();b.moveTo(x,y+24);b.lineTo(x+20,y);b.lineTo(x+44,y);b.lineTo(x+24,y+24);b.fill()}b.restore()}
        b.textAlign='center';
        if(last) {
          b.globalAlpha=ease(t*3);b.drawImage(logo,565,96,150,116);b.globalAlpha=1;
          b.fillStyle='#fff';b.font='400 150px Anton';b.fillText('FORKLIFT',640,360+30*(1-ease(t*4)));
          if(t>.3){b.fillStyle='#ff4457';b.font='italic 900 158px Barlow';b.fillText('UNCERTIFIED',640,492)}
          if(t>1){b.fillStyle='#ffc524';b.font='500 27px Plex';b.fillText(small.toUpperCase(),640,560)}
          if(t>1.7){b.fillStyle='#fff';b.font='500 22px Plex';b.fillText('Free in your browser. Desktop, mobile and VR.',640,612)}
        } else {
          b.fillStyle='#fff';b.font='400 78px Anton';b.globalAlpha=ease(t*3);b.fillText(title.toUpperCase(),640,370);b.globalAlpha=1;
          if(t>.6){b.fillStyle='#ffc524';b.font='500 26px Plex';b.fillText(small.toUpperCase(),640,428)}
        }
      } else {
        b.drawImage(await createImageBitmap(await(await fetch('data:image/jpeg;base64,'+jpg)).blob()),0,0);
        if(title) {
          const k=ease(t*4);b.save();b.beginPath();b.rect(0,0,1280*k,720);b.clip();
          b.textAlign='left';b.font='400 66px Anton';const w=b.measureText(title.toUpperCase()).width;
          b.fillStyle='#ffc524';b.fillRect(56,560,w+48,96);b.fillStyle='#17191b';b.fillText(title.toUpperCase(),80,633);
          if(small){b.font='500 21px Plex';const v=b.measureText(small.toUpperCase()).width;b.fillStyle='#17191b';b.fillRect(56,522,v+40,38);b.fillStyle='#fff';b.fillText(small.toUpperCase(),76,548)}
          b.restore();
        }
        if(gross>0) {
          b.textAlign='right';b.fillStyle='#17191be6';b.fillRect(884,36,360,118);b.fillStyle='#eb2e43';b.fillRect(1236,36,8,118);
          b.fillStyle='#fff';b.font='500 19px Plex';b.fillText('PROPERTY DAMAGE',1216,68);
          b.fillStyle='#ffc524';b.font='400 58px Anton';b.fillText('$'+Math.round(gross).toLocaleString('en-US'),1216,134);
        }
      }
      if(last&&left<.4){b.globalAlpha=1-left/.4;b.fillStyle='#000';b.fillRect(0,0,1280,720);b.globalAlpha=1}
      return b.canvas.toDataURL('image/jpeg',.94).split(',')[1];
    };
  });
  let money=0;
  for(const s of shots) {
    const base=money;
    for(let i=0;i<s.frames;i++) {
      const n=s.first+i,card=s.name==='card';
      if(!card){const g=s.shot.motion[n][3];if(g>0)money=base+g}
      const frame=await page.evaluate(o=>compose(o),{jpg:card?null:readFileSync(s.shot.dir+String(n).padStart(4,'0')+'.jpg').toString('base64'),
        title:s.title,small:s.small,t:i/fps,left:(s.frames-i)/fps,gross:card||s.title?0:money,card,last:card&&s.index>0});
      if(!encoder.stdin.write(Buffer.from(frame,'base64')))await new Promise(ok=>encoder.stdin.once('drain',ok));
    }
    process.stdout.write(s.name+' ');
  }
  encoder.stdin.end();await finished;
  if(app.errors.length)console.log(app.errors);
} finally {await app.close()}

// --- Loops for the website ------------------------------------------------
for(const name of ['dominoes','ground','rocket','cab']) {
  const src='.local/footage/'+name+'/%04d.jpg';
  if(!existsSync(src.replace('%04d','0000')))continue;
  ffmpeg(['-framerate',String(fps),'-i',src,'-vf','scale=960:-2','-c:v','libx264','-preset','slow','-crf','26','-pix_fmt','yuv420p','-an','-movflags','+faststart',out+'clips/'+name+'.mp4']);
}
ffmpeg(['-ss','25.4','-i',out+'trailer.mp4','-frames:v','1','-c:v','libwebp','-quality','80',out+'trailer.webp']);
ffmpeg(['-i',out+'cover.webp','-vf','scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630','-q:v','3',out+'cover.jpg']);
console.log('\n'+total.toFixed(1)+' s, $'+Math.round(shots.at(-3).shot.gross).toLocaleString('en-US'));
