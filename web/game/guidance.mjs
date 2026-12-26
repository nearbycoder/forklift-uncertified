import {modes,sites} from '../../content/dispatch.mjs';
import {count} from './progress.mjs';
const metres=x=>Math.max(0,x).toFixed(2)+' m';
export const cameraNames=['Driver seat','Chase view','Overhead','On foot','Showroom','Cinema'];
export const angles=['Incident orbit','Forkside','Overhead','Driver seat'];
const hint=(key,main,detail)=>({key,main,detail});
// Match the three lights on each mast rail. A steep tilt can be corrected
// while stationary, well before the load starts sliding.
export function loadRisk(s){
  if(s.result||s.paused||s.replaying||s.foot||s.cam===3||s.phase===5)return 0;
  return s.nerve>.62?3:s.nerve>.44?2:s.nerve>.24?1:0;
}
function tilted(s){return Math.abs(s.tilt)>.14&&Math.abs(s.speed)<.7}
export function warnDriver(s){const risk=loadRisk(s);return risk===3||risk>0&&tilted(s)}
function tiltKey(style,p2,high){
  return style==='vr'?'':style==='touch'?(high?'TILT ←':'TILT →'):p2?(high?'L':'J'):(high?'F':'R');
}
// Short landscape screens have no keycap or numeric tilt gauge.
function level(style,high){
  if(style==='touch')return 'Slide LIFT / TILT '+(high?'left':'right')+' to level the forks';
  if(style==='vr')return (high?'Push':'Pull')+' the red lever gently';
  return 'Ease the mast toward 0°';
}

export function advice(s,o,style='keyboard'){
  const precise=o.mode===1,aim=metres(s.targetHeight);
  const height=s.targetHeight-s.lift;
  const delta=Math.abs(s.cross);
  const p2=s.driver===1&&style==='second';
  const controls=p2?['↑','↓','I','K','← →']:style==='touch'?['↑','↓','LIFT ↑','LIFT ↓','← →']:style==='vr'?['','','','','']:['W','S','E','Q','A D'];
  const [gas,back,up,down,turn]=controls;
  if(s.cam===3)return hint('V','Inspect the floor','Walk around the load · Switch view to drive');
  if(s.phase===5)return style==='vr'?hint('','Pull the red cord','Dispatch sends another. $150, off your pay.'):hint('RESET','Request a replacement','Dispatch can reissue this load for 150 credits');
  if(warnDriver(s)){
    if(tilted(s)){
      const high=s.tilt>0;
      return hint(tiltKey(style,p2,high),'Steady the load',level(style,high)+(style==='touch'?'.':' before driving.'));
    }
    return hint('','Easy. Easy.',Math.abs(s.steer)>.18?'Ease off the turn and slow down gently.':'Ease off the drive. Let the load settle.');
  }
  if(s.paperwork)return hint('H','Sign the paperwork','One horn blast counts as a signature');
  if(o.mode===2)return hint(gas,'Aim for the rack posts',s.best?'Best chain ×'+s.best:'Chain impacts within 2.3 seconds');
  if(o.mode===9)return hint('K','Build your warehouse',s.edits+' additions · Open the builder to place objects');
  if(s.phase===8)return hint(gas,'Gate '+Math.min(4,s.checkpoint+1)+' of 4',s.dist.toFixed(1)+' m · Drive through the gold marker');
  if(s.phase===9)return hint(gas,'Go bowling',s.pins+' of 5 pins knocked over');
  if(s.phase===7){
    if(style==='vr')return hint('',s.relay?'Hand off the shipment':'Clear the pallet','Turn the key off and punch Switch truck');
    const action=style==='touch'?'Tap Switch truck':style==='second'?'Operator '+(2-s.driver):'Switch trucks';
    return hint(style==='keyboard'?'N':'',s.relay?'Hand off the shipment':'Clear the pallet',action+' · '+(s.relay?'Take the second leg':'Back the other forks clear'));
  }
  if(s.phase===6||s.phase===10)return hint('','Shipment accepted','All requested merchandise accounted for');
  if(s.phase===4)return hint(back,'Back the forks clear',s.settle>0?'Checking stability…':'Reverse at least 1.3 m from the pallet');
  if(s.phase===3)return hint(down,'Lower into the gold bay','Fork height '+metres(s.lift)+' → '+aim);
  if(s.phase===1)return hint(up,'Lift the pallet','Raise both runners clear · Target '+aim);
  if(s.phase===0){
    // A level carriage can still put a tilted tine through the deck.
    // The tips are 1.36 m from the mast, with under 6 cm to spare.
    if(Math.abs(s.tilt)>.04&&s.dist<5){
      const high=s.tilt>0;
      return hint(tiltKey(style,p2,high),'Level the forks',level(style,high)+' · Tips '+(high?'point up':'point down'));
    }
    if(Math.abs(height)>.05 && s.dist<5)return hint(height>0?up:down,'Match the fork pockets',metres(s.lift)+' → '+aim+' · Ease in level');
    if(s.alignment<=.963&&s.dist<3.4)return hint(turn,'Square up to the pallet','Approach either end of the two open slots');
    if(s.gap<-.48)return hint(back,'Line up behind the pallet','Reverse and approach the two slots');
    if(delta>=.194)return hint(turn,'Line up with the blue pallet',delta.toFixed(1)+' m to your '+(s.cross>0?'right':'left')+' · Ease in slowly');
    return hint(gas,'Drive into the blue pallet',s.dist.toFixed(1)+' m · Keep both forks in the openings');
  }
  if(s.backing)return hint(back,'Reverse clear of the rack','Keep the forks near '+aim+' until clear');
  if(s.dist<4.3&&height>.08)return hint(up,'Clear the loading edge','Raise the forks to '+aim);
  if(s.lift>s.targetHeight+.67&&s.dist>2.5)return hint(down,'Lower to travel height','Aim for '+aim+' · Keep the load balanced');
  if(s.gap<-.4&&delta<.8)return hint(back,'Reverse to the gold bay',s.dist.toFixed(1)+' m · Lower once inside');
  if(delta>(precise?.27:.63)&&s.dist>1.05)return hint(turn,'Steer to the gold bay',delta.toFixed(1)+' m to your '+(s.cross>0?'right':'left')+' · Check the floor map');
  return hint(gas,'Carry to the gold bay',s.dist.toFixed(1)+' m · Brake gently, then lower');
}

export function jobName(o,s,catalog) {
  if(o.mode===2)return 'Unplanned demolition';
  if(o.mode===7)return 'Industrial bowling';
  if(o.mode===9)return 'Warehouse builder';
  if(o.mode===10&&!s.total)return 'Quiet shift';
  if(o.mode===11)return 'Operator '+(s.driver+1)+' · '+(s.relay?'Deliver':'Handoff');
  if(s.phase===6&&o.mode===10)return 'Overtime approved';
  const id=s.interruption===5?(s.cargo+13)%catalog.length:s.cargo;
  return catalog[id]?.name??sites[o.site].job;
}
// The shipment's fracture speed, in m/s. Use the same flag on the ticket and the radio.
export const fragile=spec=>spec?.fragility<=2;
export function orderLine(o,s,catalog) {
  if(o.mode===2)return count(s.chaos)+' chaos points · ×'+s.best+' best chain';
  if(o.mode===7)return Math.min(s.checkpoint,4)+' gates cleared · '+s.pins+' pins down';
  if(o.mode===9)return s.items+' objects · '+count(s.fragments)+' fragments in pool';
  const spec=catalog[s.cargo];
  if(!spec)return modes[o.mode].name;
  const label=s.total>1?Math.min(s.total,1+s.delivered)+' of '+s.total:fragile(spec)?'FRAGILE':'';
  return count(spec.mass)+' kg  /  $'+count(spec.cost)+(label?'  /  '+label:'');
}
