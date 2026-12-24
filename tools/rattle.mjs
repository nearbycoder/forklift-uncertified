// Two loops for a load that is about to leave, cut from effects that already
// exist: `clink` is moments from the tail of the breaking glass, `creak` is the
// first few milliseconds of the pallet knock, over and over, like a stick
// dragged along a fence. Everything wraps round, so both loop without a seam.
// Needs ffmpeg. Run it after tools/sound.mjs if art/sound ever changes.
import {execFileSync} from 'node:child_process';
const rate=48000;
const read=(name,filter)=>{
  const raw=execFileSync('ffmpeg',['-v','error','-i','art/sound/'+name+'.flac','-af',filter,'-f','f32le','-ar',String(rate),'-ac','1','-'],{maxBuffer:1e7});
  return new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
};
let seed=907;
const random=()=>(seed=seed*48271%2147483647)/2147483647;
/** Adds a slice of `x` to `out`, faster or slower, with a soft start and a dying end. */
function grain(out,x,from,at,{length,speed=1,gain=1}) {
  const n=Math.floor(length*rate/speed);
  for(let i=0;i<n;i++) {
    const p=from+i*speed,a=Math.floor(p),t=i/n;
    const y=(x[a]??0)+((x[a+1]??0)-(x[a]??0))*(p-a);
    out[(Math.floor(at)+i)%out.length]+=y*gain*Math.min(1,i/40)*(1-t)**2.2;
  }
}
function save(name,x,goal) {
  let peak=0,sum=0;
  for(const y of x){peak=Math.max(peak,Math.abs(y));sum+=y*y}
  const mul=Math.min(.75/peak,10**(goal/20)/Math.sqrt(sum/x.length));
  for(let i=0;i<x.length;i++)x[i]*=mul;
  execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar',String(rate),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-q:a','3','-map_metadata','-1','-write_xing','1','web/sfx/'+name+'.mp3'],{input:new Uint8Array(x.buffer,x.byteOffset,x.byteLength)});
  console.log(name,(x.length/rate).toFixed(2)+' s','peak '+(peak*mul).toFixed(2),'rms '+(20*Math.log10(mul*Math.sqrt(sum/x.length))).toFixed(1)+' dB');
}

// The loudest moments of the tail, each one piece of glass meeting another.
const glass=read('glass','highpass=f=1700');
const hop=480,moments=[];
for(let i=Math.floor(.75*rate);i<Math.floor(2.7*rate);i+=hop) {
  let now=0,before=0;
  for(let k=0;k<hop;k++){now+=glass[i+k]**2;before+=glass[i+k-hop]**2}
  moments.push({at:i-60,rise:now/(before+1e-7)*Math.sqrt(now),level:Math.sqrt(now/hop)});
}
const best=[];
for(const m of moments.sort((a,b)=>b.rise-a.rise))if(best.length<9&&best.every(b=>Math.abs(b.at-m.at)>.05*rate))best.push(m);
const clink=new Float32Array(Math.floor(2.35*rate));
for(let i=0;i<21;i++) {
  const m=best[i%best.length],at=(i+random()*.8)/21*clink.length;
  // Two glasses touch twice.
  for(const [later,soft] of [[0,1],[.045+.03*random(),.45]])
    grain(clink,glass,m.at,at+later*rate,{length:.13,speed:.86+.42*random(),gain:soft*(.45+.55*random())/Math.max(m.level,.004)});
}
save('clink',clink,-23);

const wood=read('wood','highpass=f=140,lowpass=f=3200');
const knock=Math.floor(.065*rate),creak=new Float32Array(Math.floor(2.9*rate));
for(const [start,long,low,high] of [[.05,.95,.052,.021],[1.45,.62,.030,.046],[2.25,.45,.040,.019]]) {
  for(let t=0;t<long;) {
    const k=t/long,step=low+(high-low)*k;
    grain(creak,wood,knock,(start+t)*rate,{length:.030,speed:.62+.30*k,gain:Math.sin(Math.PI*Math.min(1,k+.08))*(.7+.3*random())});
    t+=step*(.86+.28*random());
  }
}
for(const at of [.02,1.12,2.12])grain(creak,wood,knock,at*rate,{length:.22,speed:.7,gain:.75});
save('creak',creak,-23);
