// The Blood XR ABI occupies words 0…1023. game/shift/bridge.blood owns the
// extension. Views are refreshed by Experience whenever Wasm grows memory.
import * as a from '../host/abi.js';
import { Experience, compile } from '../host/core.js';

export const modes = Object.freeze({career:0,precision:1,destruction:2,stack:3,rush:4,tower:5,million:6,sports:7,night:8,build:9,quiet:10,team:11,daily:12});
export const commands = Object.freeze({pause:1, recover:2, reissue:3, lights:4, clean:5, finish:6, replay:7, live:8, play:9, seek:10, angle:11, rate:12, place:13, undo:14, event:15, swap:16, center:17, hold:18, assist:19, recent:20, deal:21, seat:22, dark:23, fit:24, hop:25});
export const phases = ['approach','raise','carry','deposit','withdraw','reissue','done','relay','checkpoint','strike','inspect'];
export const outcomes = ['working','delivered','expired','damage','collapse','left'];
export const objects = ['gone','pallet','shipment','rack','bollard','trailer','barrier','robot','conveyor','lift','ferry','gate','ball','pin','sign','inflatable','platform','desk'];
export const notices = ['','impact','dent','fracture','collapse','sweep','spill','delivery','complete','event','reset','blast','lost'];
export const controls = () => ({gas:0,turn:0,rise:0,tilt:0,extend:0,brake:false,fine:false,special:false,horn:false,boost:false});
export const view = () => ({yaw:0,pitch:0,height:0,depth:0,gain:1,cam:0,auto:true,vignette:true,markers:true,zoom:1,velocity:1,
  eye:[0,0,0],aim:[0,0,0],walk:[0,0,0],clock:0,mirror:true,arms:1,stature:1.72,turning:0,pace:1.8});
export const defaults = Object.freeze({mode:0,site:0,seed:18,vehicle:0,quality:1,limit:86,ruined:0,assistants:0,surprises:true,assist:true,
  layout:0,motor:0,oil:0,tyres:0,ballast:0,paint:0xffb719,wheels:0,dash:0,seat:0,decal:0,left:false,presentation:0,uniform:0,lesson:false});

export function launch(options = {}) {
  const o = {...defaults,...options};
  return { inputWords:4096, words:Uint32Array.of(2026,o.mode,o.site,o.seed,o.vehicle,o.quality,o.limit,o.ruined,o.assistants,
    +o.surprises,+o.assist,o.layout,o.motor,o.oil,o.tyres,o.ballast,o.paint,o.wheels,o.dash,o.seat,o.decal,+o.left,o.lesson?3:o.presentation,o.uniform) };
}

const names = `
time result deadline delivered total cargo phase targetHeight gap cross dist engaged inside backing aligned alignment
px py pz tx ty tz ax ay az x y z yaw speed lift tilt reach load steer lever pitch horn boost firing
lower upper precision chaos combo best racks broken swept eggs ruined bonus penalty interruption until paperwork checkpoint pins driver power
replaying still cursor frames saved angle replayCost price due fragments awake dropped items lights cam paused magnet drops relay signal
vehicle cleaning edits claims fault lifted maxLift settle fx fy fz ox oy oz last action tapeTime tapeRate compression damage rescue
lesson meter near cue deck anchorX anchorY anchorZ facing held
`.trim().split(/\s+/);
// The first block is full, so the rest follow the stock list.
const extras = 'foot seatUp seatBack arms fitted fitting carried heavy standX standY standZ standYaw'.split(' ');
// What the ears need: the head, the last thing a hand did, and what the room did.
const senses = 'earX earY earZ earI earJ earK earW cueX cueY cueZ knock social banks nerve recall saves'.split(' ');
const fields = Object.fromEntries(names.map((name,i)=>[name,1088+i]));

export const shiftModule = (progress) => compile(fetch(new URL('../shift.wasm',import.meta.url)),progress);

function writePlayer(b,k,p) {
  b[k]=p.gas; b[k+1]=p.turn; b[k+2]=p.rise; b[k+3]=p.tilt; b[k+4]=p.extend;
  b[k+5]=(+p.brake)|(+p.fine<<1)|(+p.special<<2)|(+p.horn<<3)|(+p.boost<<4);
}

function writeCommand(b,m) {
  b[1036]=commands[m.type]??0; b[1037]=m.value??0; b[1038]=m.id??0;
  b[1039]=m.x??0; b[1040]=m.y??0; b[1041]=m.z??0; b[1042]=m.yaw??0;
}

function writeView(b,v,pass) {
  b[1044]=v.yaw; b[1045]=v.pitch; b[1046]=v.height; b[1047]=v.depth;
  b[1048]=v.gain; b[1049]=v.cam;
  b[1051]=(+v.auto)|(+v.vignette<<1)|(+v.markers<<2)|(+v.mirror<<5);
  b[1054]=pass; b[1055]=v.zoom; b.set(v.eye,1056); b.set(v.aim,1059); b[1062]=v.clock;
  b.set(v.walk,1063); b[1066]=v.velocity;
  b[1067]=v.arms; b[1068]=v.stature; b[1069]=v.turning; b[1070]=v.pace;
}

const identity = Float32Array.of(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1);
function project(b,ratio,fov) {
  const y=1/Math.tan(fov*0.5), near=0.033, far=148;
  b.set(identity,16);
  b.fill(0,32,48);
  b[32]=y/ratio; b[37]=y; b[42]=-(far+near)/(far-near); b[43]=-1; b[46]=-2*far*near/(far-near);
}

function read(s, x) {
  const b=x.input;
  for (let i=0;i<names.length;i++) s[names[i]]=b[1088+i];
  for (let i=0;i<extras.length;i++) s[extras[i]]=b[4081+i];
  for (let i=0;i<senses.length;i++) s[senses[i]]=b[1072+i];
  s.gross=s.lower+s.upper*1e6;
  s.draws=x.out[a.OUT_DRAWS]; s.instances=x.out[a.OUT_INSTANCES]; s.bodies=x.out[a.OUT_BODIES];
  s.triangles=x.out[a.OUT_TRIANGLES]; s.entities=x.out[a.OUT_ENTITIES];
  s.notes.length=0;
  for (let i=0; i<b[1199]; i++) {
    const k=1200+i*10, id=b[k+1];
    s.notes.push({kind:b[k],id,x:b[k+2],y:b[k+3],z:b[k+4],speed:b[k+5],amount:b[k+6],
      combo:b[k+7],time:b[k+8],code:b[k+9],object:id<0?0:Math.abs(b[2081+id*5])});
  }
  return s;
}

export class Shift {
  constructor(module,options={}) {
    this.options={...defaults,...options};
    this.x=Experience.of(module,launch(this.options));
    this.players=[controls(),controls()];
    this.view=view();
    this.pending=[];
    this.state={notes:[],driver:0};
    this.seconds=0;
    this.ratio=16/9;
    this.device=a.DEVICE_DESKTOP;
    this.hz=90;
  }
  command(type,value=0,extra={}) {
    if(!Object.hasOwn(commands,type)) throw new TypeError('Unknown shift command '+type);
    if(type==='reissue'&&this.pending.some(c=>c.type===type))return;
    const last=this.pending.at(-1);
    if(type==='seek' && last?.type===type) last.value=value;
    else this.pending.push({...extra,type,value});
  }
  // A secondary camera consumes a read-only frame. It never dequeues actions,
  // steps the yard, advances the clock or re-publishes the previous invoice.
  flat(dt,pass=0) {
    const b=this.x.input, v=this.view;
    b.fill(0,0,a.IN_WORDS);
    b[a.IN_VIEW_COUNT]=1; b[a.IN_MODE]=a.MODE_FLAT; b[a.IN_DEVICE]=this.device;
    b[a.IN_REFRESH_HZ]=this.hz; b[a.IN_BLEND]=a.BLEND_OPAQUE; b[a.IN_BEAT]=a.NO_BEAT;
    b[a.IN_HEAD+6]=1;
    const ratio=pass===1?16/9:this.ratio;
    const fov=pass===1?1.15:v.cam===4?0.72:v.cam===5?0.91:v.cam===0?1.276:1.06;
    project(b,ratio,Math.min(1.89,Math.max(fov,2*Math.atan(Math.tan(fov*0.5)/ratio))));
    if(pass===3)b.fill(0,32,48);
    return this.tick(dt,pass);
  }
  tick(dt,pass=0) {
    const x=this.x, b=x.input;
    if(!pass) {
      this.seconds+=dt;
      writePlayer(b,1024,this.players[0]); writePlayer(b,1030,this.players[1]);
      if(this.pending.length) writeCommand(b,this.pending.shift()); else b[1036]=0;
    } else b[1036]=0;
    b[a.IN_TIME]=this.seconds; b[a.IN_DT]=pass?0:dt;
    writeView(b,this.view,pass);
    x.frame();
    if(pass)return this.state;
    const s=read(this.state,x);
    if(!this.checked) {
      this.checked=true;
      if(s.vehicle!==this.options.vehicle){this.options.loaner=true;this.options.vehicle=s.vehicle}
    }
    return s;
  }
  map(fn) {
    const b=this.x.input;
    for(let i=0;i<b[2080];i++) {
      const k=2081+i*5;
      if(b[k]>0) fn(b[k],b[k+1],b[k+2],b[k+3],b[k+4],i);
    }
  }
  clear() {
    this.players.forEach(p=>Object.assign(p,controls()));
    this.view.walk.fill(0);
  }
  free() {this.x.free()}
}
export { fields };
