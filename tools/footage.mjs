// Film real gameplay. A shift is played headlessly, its inputs are logged,
// then the same inputs are replayed frame by frame through the renderer.
// Usage: node tools/footage.mjs [--draft] [scene...]
// Output: .local/footage/<scene>/ with JPEG frames and events.json.
import {mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {start} from '../tests/chrome.mjs';
import {play} from '../tests/routes-driver.mjs';
import {Shift} from '../web/game/simulation.mjs';
import {scenes} from './scenes.mjs';

const args=process.argv.slice(2),draft=args.includes('--draft');
const picks=args.filter(a=>!a.startsWith('--'));
const fps=30,[width,height]=draft?[640,360]:[1280,720];

function rehearse(scene) {
  const log=[],flat=Shift.prototype.flat;
  Shift.prototype.flat=function(dt,pass=0) {
    if(dt&&!pass)log.push({p:structuredClone(this.players[0]),c:structuredClone(this.pending[0]??null)});
    return flat.call(this,dt,pass);
  };
  try {
    play(scene.options,(d,s)=>{scene.drive(d,s);scene.total=s.time});
  } finally {Shift.prototype.flat=flat}
  return log;
}

const app=await start({width,height}),{page}=app;
try {
  await page.goto(app.origin+'/__fixture/index.html');
  await page.waitForFunction(()=>window.ready,null,{timeout:60000});
  for(const [name,scene] of Object.entries(scenes)) {
    if(picks.length&&!picks.includes(name))continue;
    const log=rehearse(scene),dir='.local/footage/'+name;
    rmSync(dir,{recursive:true,force:true});mkdirSync(dir,{recursive:true});
    const begin=Math.max(0,Math.round((scene.from<0?log.length/fps+scene.from:scene.from)*fps));
    const speed=scene.speed??1,frames=Math.round(scene.length*fps);
    await page.evaluate(([o,v])=>boot(o,v),[scene.options,scene.view]);
    // Run up to the first frame, then film. Slow motion uses the simulation's
    // own time scale, so no frame is interpolated.
    let state=await page.evaluate(run=>{
      for(const {p,c} of run){Object.assign(sim.players[0],p);if(c)sim.pending.push(c);sim.flat(1/30)}
      return {...sim.state,notes:[]};
    },log.slice(0,begin));
    const events=[],motion=[];let cursor=begin;
    for(let i=0;i<frames;i++) {
      const input=log[Math.min(log.length-1,Math.floor(cursor))];cursor+=speed;
      const view=scene.shot(i/fps,state);
      const r=await page.evaluate(([p,view,speed])=>{
        Object.assign(sim.players[0],p);Object.assign(sim.view,view,{velocity:speed});
        const s=display.run(sim,1/30,sim.seconds*1000);
        return {s:{...s,notes:s.notes.map(n=>({...n}))},jpg:document.querySelector('#scene').toDataURL('image/jpeg',.93).split(',')[1]};
      },[input.p,view,speed]);
      state=r.s;
      writeFileSync(dir+'/'+String(i).padStart(4,'0')+'.jpg',Buffer.from(r.jpg,'base64'));
      for(const n of state.notes)events.push({t:i/fps,kind:n.kind,code:n.code,speed:n.speed,amount:n.amount,x:n.x-state.x});
      motion.push([+state.speed.toFixed(2),+state.lever.toFixed(2),+!!state.firing,state.gross]);
    }
    writeFileSync(dir+'/events.json',JSON.stringify({fps,frames,speed,vehicle:scene.options.vehicle??0,gross:state.gross,events,motion}));
    console.log(name,frames+' frames','from '+(begin/fps).toFixed(1)+' of '+(log.length/fps).toFixed(1)+' s','$'+state.gross,events.length+' events');
  }
  if(app.errors.length)console.log(app.errors);
} finally {await app.close()}
