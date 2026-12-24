import {usd} from './progress.mjs';
import {buffer} from './display.mjs';
import {safeFilename} from '../ui.mjs';

export function download(blob,filename){
  const link=document.createElement('a'),url=URL.createObjectURL(blob);
  link.href=url;link.download=filename;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
const format=()=>['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(t=>globalThis.MediaRecorder?.isTypeSupported(t));

export class Evidence {
  constructor(canvas,sound,notify) {
    this.canvas=canvas;this.sound=sound;this.notify=notify;
    this.capable=!!canvas.captureStream&&!!format();
  }
  still(){this.photo=true}
  name(type){
    return safeFilename('Forklift-Uncertified-'+new Date().toISOString().slice(0,19)) + '.'+type;
  }
  surface(){
    const scale=Math.min(1,1920/this.canvas.width,1080/this.canvas.height);
    this.ctx=buffer(2*Math.round(this.canvas.width*scale/2),2*Math.round(this.canvas.height*scale/2));
    return this.ctx.canvas;
  }
  record(sim,onStop){
    if(this.active){this.stop();return}
    if(!this.capable){this.notify('Video recording is unavailable in this browser. Use the camera button instead.');return}
    const surface=this.surface(),type=format(),chunks=[];
    const stream=surface.captureStream(30);
    const track=this.sound.capture?.stream.getAudioTracks()[0];
    if(track)stream.addTrack(track.clone());
    let rec;
    try{rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:7_800_000})}
    catch {for(const t of stream.getTracks())t.stop();this.notify('This browser could not start the video encoder.');return}
    rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
    rec.onstop=()=>{
      for(const t of stream.getTracks())t.stop();
      const blob=new Blob(chunks,{type:rec.mimeType});
      this.active=false;this.recorder=null;
      if(blob.size>128){download(blob,this.name(type.includes('mp4')?'mp4':'webm'));this.notify('Incident clip saved')}
      else this.notify('No frames were recorded. Try a screenshot.');
      onStop?.();
    };
    rec.onerror=()=>this.stop();
    this.recorder=rec;
    sim.command('seek',0);
    if(sim.state.still)sim.command('play');
    this.active=true;this.recording=false;this.frames=0;
    this.notify('Capturing replay · Tap the red camera to stop');
  }
  stop(){
    if(!this.recorder)return;
    if(this.recorder.state==='inactive'&&!this.recording)this.recorder.start();
    if(this.recorder.state!=='inactive')this.recorder.stop();
    this.active=false;
  }
  // Called synchronously after drawFlat. WebGL may discard pixels as soon as
  // the animation frame returns, so a UI click can only queue a capture.
  frame(s) {
    if(!this.photo&&!this.active)return;
    if(this.photo&&!this.active)this.surface();
    const b=this.ctx,w=b.canvas.width,h=b.canvas.height;
    b.drawImage(this.canvas,0,0,w,h);
    const r=Math.max(.43,Math.min(w/1320,h/790));
    b.save();b.scale(r,r);
    const W=w/r,H=h/r;
    b.fillStyle='#12161be8';b.fillRect(0,H-82,W,82);
    b.fillStyle='#ffc531';b.fillRect(0,H-82,10,82);
    b.font='400 37px Anton, sans-serif';b.fillText('FORKLIFT  UNCERTIFIED',32,H-27);
    b.textAlign='right';b.font='500 15px Plex, monospace';b.fillStyle='#f5f1e6';
    b.fillText('PROPERTY DAMAGE',W-34,H-54);
    b.font='400 34px Anton, sans-serif';b.fillText(usd(s.replaying?s.replayCost:s.gross),W-33,H-12);
    b.textAlign='left';b.fillStyle='#cf203b';b.fillRect(24,24,216,34);
    b.fillStyle='#fff';b.font='500 16px Plex, monospace';
    b.fillText((s.replaying?'REPLAY':'CAM 01')+'   '+s.tapeTime.toFixed(2)+' SEC',36,47);
    b.restore();
    if(this.photo) {
      this.photo=false;
      b.canvas.toBlob(blob=>{if(blob)download(blob,this.name('png'))},'image/png');
    }
    if(this.active){
      if(!this.recording&&!s.still){
        this.recorder.start(500);this.recording=true;
      }
      if(this.recording)this.frames++;
      if(!s.replaying||s.still&&this.recording||this.frames>5400)this.stop();
    }
  }
}
