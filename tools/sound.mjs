// Cut web/sfx/*.mp3 from the full-length sources in art/sound. Loops are
// crossfaded to be sample-exact, then encoded to gapless MP3 for Web Audio.
// Each row: start and end in seconds, loop crossfade in seconds, loudness in dB.
// Needs ffmpeg. Prompts and settings are described in docs/sound.md.
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync} from 'node:fs';
mkdirSync('web/sfx',{recursive:true});
const plan={
 motor:[4.63,6.89,.27,-21],
 motor2:[.16,4.91,.24,-21],
 pump:[.91,4.42,.25,-22],
 reverse:[.001,1.999,0,-22],
 room:[.3,9.8,.41,-24],
 wood:[.065,.92,0,-23],
 glass:[.024,3.14,0,-18],
 spill:[.02,2.26,0,-19],
 horn:[.025,.74,0,-21],
 rack:[.019,4.12,0,-18],
 bell:[0,.79,0,-23],
 duck:[0,1.45,0,-21],
 airhorn:[.219,1.32,0,-21],
 bike:[.072,1.56,0,-22],
 switch:[.214,.70,0,-23],
 jet:[0,3.28,0,-21],
 electric:[.24,4.78,.3,-23]
};
for(const [name,[from,to,fade,goal]] of Object.entries(plan)){
 const file='art/sound/'+name+'.flac';
 if(!existsSync(file))throw new Error('Missing '+file);
 const raw=execFileSync('ffmpeg',['-v','error','-i',file,'-f','f32le','-ar','48000','-ac','1','-'],{maxBuffer:1e7});
 const a=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4).slice(Math.round(from*48000),Math.round(to*48000));
 const back=Math.round(fade*48000);
 const x=a.slice(back);
 if(back) {
   for(let i=0;i<back;i++){
      const t=i/(back-1);
      x[x.length-back+i]=x[x.length-back+i]*Math.sqrt(1-t)+a[i]*Math.sqrt(t);
   }
 } else {
   for(let i=0;i<96;i++)x[i]*=i/96;
   for(let i=0;i<1200;i++)x[x.length-i-1]*=i/1200;
 }
 let peak=0,sum=0;
 for(const y of x){peak=Math.max(peak,Math.abs(y));sum+=y*y}
 const mul=Math.min(.772/peak,10**(goal/20)/Math.sqrt(sum/x.length));
 for(let i=0;i<x.length;i++)x[i]*=mul;
 execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar','48000','-ac','1','-i','pipe:0','-c:a','libmp3lame','-q:a','3','-map_metadata','-1','-write_xing','1','web/sfx/'+name+'.mp3'],{input:new Uint8Array(x.buffer,x.byteOffset,x.byteLength)});
 console.log(name, 'gain dB', (20*Math.log10(mul)).toFixed(1), 'duration',x.length/48000);
}
