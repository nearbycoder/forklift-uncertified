import {ranks,thresholds,medals,sites,modes} from '../../content/dispatch.mjs';
import {shipments,vehicles} from '../../content/sizes.mjs';
import {objects} from './simulation.mjs';

export const saveKey='liability.logistics.operator.v1';
const cap=(n,max,min=0)=>Math.max(min,Math.min(max,Number.isFinite(n)?n:min));
const natural=(n,max=1e13)=>Math.floor(cap(n,max));
const unique=(list,length)=>Array.isArray(list)?[...new Set(list.filter(n=>Number.isInteger(n)&&n>=0&&n<length))]:[];
const clean=(s,fallback='')=>typeof s==='string'?s.trim().replace(/[\x00-\x1f<>&]/g,'').slice(0,40)||fallback:fallback;
export const usd=n=>'$'+Math.round(n??0).toLocaleString('en-US');
export const count=n=>Math.round(n??0).toLocaleString('en-US');
export const utcDay=(d=new Date())=>d.toISOString().slice(0,10);
export const dayIndex=d=>Math.floor(new Date(d+'T00:00:00Z').getTime()/86400000);
export const seedFor=d=>Math.imul(dayIndex(d),0x9e3779b1)>>>0;
export const rankOf=p=>Math.max(0,thresholds.findLastIndex(n=>p.xp>=n));
export const jobTitle=p=>ranks[rankOf(p)];
export const nextSite=p=>{
  const n=sites.findIndex((_,i)=>!p.passed.includes(i));
  return n<0?sites.length-1:n;
};
export const tiers=[
  ['motor','More motor','Adds 6.5% top speed and 9% acceleration per level. The receipt says “printer toner.”',480],
  ['oil','Hydraulic pressure','Raises the carriage faster. The label on the can just says “up.”',450],
  ['tyres','Traction package','Extra grip for tight corners and small indoor lakes.',420],
  ['ballast','Counterweight','More capacity for cargo and poor judgment.',560],
  ['insurance','Claims coverage','Shrinks the deduction on your pay slip. The gross damage counter remains painfully honest.',750],
  ['assistants','Cleanup crew','Automated sweepers collect debris after a short period of reflection.',620]
].map(([key,name,line,price])=>({key,name,line,price}));
export const cover=[0,.40,.72,.94];
export const priceFor=(p,t)=>t.price*(p[t.key]+1);
export const decalPaints=[0xffb719,0xcd2036,0x149499,0x4761d9,0xf8efda,0x282b36,0xdc5ab2,0x97c93a];
export const defaults={
  operator:'New Hire',company:'Liability Logistics',xp:0,cash:350,gross:0,precision:0,chaos:0,deliveries:0,shifts:0,
  vehicle:0,paint:0xffb719,wheels:0,dash:0,seat:0,decal:0,uniform:0,horn:0,
  motor:0,oil:0,tyres:0,ballast:0,insurance:0,assistants:0,
  quality:1,limit:86,gain:1,height:0,depth:0,arms:1,stature:1.72,turning:0,pace:1.8,scale:1,volume:.76,
  effects:1,voice:.9,music:.7,
  left:false,auto:true,markers:true,mirror:true,vignette:true,assist:true,surprises:true,
  captions:true,split:true,hints:true,trained:false,stats:false,touch:false,muted:false,
  day:'',streak:0,dailyBest:0,layout:0,highwater:0,logo:0
};

export function empty() {
  return {...defaults,version:1,owned:[0],passed:[],badges:[],ruins:{},history:[],workshop:[],best:{}};
}
const trimKeys=['wheels','dash','seat','decal','uniform','horn','logo'];
const mapKeys=['ruins','best'];
const finiteKeys={quality:[0,2],limit:[0,240],gain:[.25,2],height:[-.25,.25],depth:[-.20,.20],arms:[1,1.5],stature:[1.2,2.1],turning:[0,2],pace:[.8,3],scale:[.56,1.32],volume:[0,1],effects:[0,1],voice:[0,1],music:[0,1]};
export function decode(raw) {
  const p=empty();
  if(!raw||raw.version!==1)return p;
  for(const key of Object.keys(defaults)){
    const v=raw[key];
    if(v===undefined)continue;
    if(typeof defaults[key]==='boolean')p[key]=typeof v==='boolean'?v:defaults[key];
    else if(typeof defaults[key]==='number') {
      const limits=finiteKeys[key];
      p[key]=limits?cap(v,limits[1],limits[0]):natural(v);
    }
  }
  p.operator=clean(raw.operator,defaults.operator);
  p.company=clean(raw.company,defaults.company);
  if(/^\d{4}-\d{2}-\d{2}$/.test(raw.day??'')&&Number.isFinite(dayIndex(raw.day)))p.day=raw.day;
  p.owned=[...new Set([0,...unique(raw.owned,vehicles)])];
  if(!p.owned.includes(p.vehicle))p.vehicle=0;
  p.passed=unique(raw.passed,sites.length);
  p.badges=unique(raw.badges,medals.length);
  p.paint=natural(p.paint,0xffffff);
  for(const k of trimKeys)p[k]=natural(p[k],k==='uniform'?4:3);
  for(const t of tiers)p[t.key]=natural(p[t.key],3);
  p.quality=Math.round(p.quality);
  p.turning=Math.round(p.turning);
  p.layout=natural(p.layout,2);
  p.limit=Math.round(p.limit);
  for(const k of mapKeys) {
    for(const [key,value] of Object.entries(raw[k]??{}).slice(0,1024)) {
      if(/^\d{1,3}(-\d{1,3}){0,2}$/.test(key))p[k][key]=natural(value,k==='ruins'?0xffffff:1e10);
    }
  }
  if(Array.isArray(raw.workshop))p.workshop=raw.workshop.filter(x=>
    x&&Number.isInteger(x.value)&&x.value>=0&&x.value<10&&Number.isInteger(x.id)&&x.id>=0&&x.id<shipments&&
    [x.x,x.z,x.y,x.yaw].every(Number.isFinite)&&Math.abs(x.x)<=12.2&&Math.abs(x.z)<=17.5&&x.y>=0&&x.y<=7
  ).slice(0,90).map(({value,id,x,y,z,yaw})=>({value,id,x,y,z,yaw}));
  if(Array.isArray(raw.history))p.history=raw.history.filter(x=>x&&typeof x.key==='string').slice(0,32).map(sanitizeReport);
  return p;
}

const receiptFields=['mode','site','vehicle','result','seconds','gross','precision','chaos','best','racks','broken','swept','delivered','pins','salary','bonus','deduction','net','experience','coverage','recovery','streak','shots','costliest'];
function sanitizeReport(r) {
  const cleanReport={key:clean(r.key),day:clean(r.day),summary:clean(r.summary),newBadges:unique(r.newBadges,medals.length),bills:[]};
  for(const key of receiptFields) cleanReport[key]=natural(r[key]);
  cleanReport.mode%=modes.length;cleanReport.site%=sites.length;cleanReport.vehicle%=vehicles;cleanReport.result%=6;
  if(Array.isArray(r.bills))cleanReport.bills=r.bills.slice(0,90).map(b=>({
    kind:natural(b?.kind,12),amount:natural(b?.amount),code:natural(b?.code,shipments-1),time:cap(b?.time,1e7),combo:natural(b?.combo,64),object:natural(b?.object,17)
  }));
  return cleanReport;
}

export function storage(target) {
  let persistent=true;
  let local=target, invalid=false;
  try {local??=globalThis.localStorage} catch {persistent=false}
  function read(){
    try {
      const found=local?.getItem(saveKey);
      return found?decode(JSON.parse(found)):empty();
    } catch {invalid=true;persistent=false;return empty()}
  }
  function write(p) {
    try {
      if(!local)return persistent=false;
      if(invalid){const raw=local.getItem(saveKey);if(raw)local.setItem(saveKey+'.damaged',raw);invalid=false}
      local.setItem(saveKey,JSON.stringify(p));
      return persistent=true;
    } catch {return persistent=false}
  }
  return {read,write,get persistent(){return persistent}};
}

export function purchase(p,what,fleet) {
  const item=tiers.find(v=>v.key===what);
  if(item){
    const cost=priceFor(p,item);
    if(p[what]>=3||p.cash<cost)return false;
    p.cash-=cost;p[what]++;
    return true;
  }
  if(!Number.isInteger(what)||!fleet[what])return false;
  if(!p.owned.includes(what)){
    const spec=fleet[what];
    if(spec.rank>rankOf(p)||!Number.isInteger(spec.price)||spec.price<0||p.cash<spec.price)return false;
    p.cash-=spec.price;p.owned.push(what);
  }
  p.vehicle=what;
  return true;
}

export const ruinKey=(mode,site,quality)=>[mode,site,quality].join('-');
export function repair(p,mode,site,quality=p.quality) {
  const id=ruinKey(mode,site,quality);
  const cost=repairCost(p.ruins[id]);
  if(cost===0||p.cash<cost)return false;
  p.cash-=cost;delete p.ruins[id];
  return true;
}
export const repairCost=bits=>[...((bits??0)>>>0).toString(2)].filter(c=>c==='1').length*85;

// Practice modes lend the whole fleet. A career order whose bay is above
// the operator’s current reach comes with a loaner, so a save cannot deadlock.
export function requiredHeight(mode,site) {
  const spec=sites[site];
  if([0,1,8].includes(mode)){
    let top=Math.max(spec.pickup[1],spec.drop[1]);
    if(spec.mechanic==='elevator') top+=spec.fixtures.find(a=>a[0]==='lift')?.[4]??0;
    return Math.max(.4,top+.25);
  }
  return mode===5?(site>11?3.1:2.4):mode===3?1.65:.4;
}
export function shiftOptions(p,fleet,selection,day=utcDay(),seed=Math.floor(Math.random()*4294967295)) {
  // Orientation is the same for everybody: one truck, one box, no surprises.
  if(selection.lesson)return {mode:10,site:0,seed:18,vehicle:0,quality:p.quality,limit:p.limit,surprises:false,assist:true,ruined:0,layout:0,paint:p.paint,left:p.left,uniform:p.uniform,lesson:true,day};
  const mode=natural(selection.mode,12),daily=mode===12;
  const site=daily?seedFor(day)%sites.length:Math.min(natural(selection.site,sites.length-1),mode===0?nextSite(p):sites.length-1);
  let vehicle=natural(selection.vehicle??p.vehicle,fleet.length-1);
  if(mode===0&&!p.owned.includes(vehicle))vehicle=p.vehicle;
  const loaner=fleet[vehicle].height<requiredHeight(mode,site);
  if(loaner)vehicle=3;
  if(daily)vehicle=0;
  const quality=daily?1:p.quality;
  const options={mode,site,seed:daily?seedFor(day):seed,vehicle,quality,
    limit:daily?86:p.limit,surprises:daily?true:p.surprises,assist:daily?true:p.assist,
    ruined:[0,8].includes(mode)?p.ruins[ruinKey(mode,site,quality)]??0:0,
    layout:mode===9?p.layout:0,paint:p.paint,left:p.left,loaner,day};
  for(const k of trimKeys)options[k]=p[k];
  for(const t of tiers)options[t.key]=daily?0:p[t.key];
  return options;
}

export function addBills(ledger,s) {
  for(const n of s.notes){
    if(n.amount>0&&n.combo>0){
      const {kind,code,time,amount,combo,object}=n;
      if(ledger.length<2048)ledger.push({kind,code,time,amount,combo,object});
    }
  }
}
export function billLabel(b,catalog) {
  if(b.kind===4)return 'Shelving and its right to remain upright';
  if(b.object===1)return 'Pallet, formerly load-bearing';
  if(b.object===3)return 'Bent shelving';
  if(b.object===2||b.kind===12)return catalog[b.code]?.name??'Merchandise';
  if(!b.object)return 'Warehouse repairs';
  return (objects[b.object]??'Facility')+' repair';
}
export function review(r) {
  if(r.best>=8)return 'One impact, eight follow-up meetings. The board has requested the video.';
  if(r.gross>=2700000)return 'The museum called. Apparently “priceless” was an estimate.';
  if(r.racks)return 'Your new open-plan warehouse was not in this quarter’s budget.';
  if(r.result===1 && !r.gross)return 'No damage to report. Accounting is checking whether the counter was plugged in.';
  if(r.result===2)return 'The truck left on time. Its contents have asked to take a later truck.';
  if(r.result===4)return 'The good news is that you found the load-bearing pallet.';
  if(r.swept>=20)return 'Thank you for cleaning up. Please stop creating overtime for yourself.';
  if(r.delivered)return 'The shipment arrived in approximately the requested number of pieces.';
  return 'Thank you for your time. Please return all keys, including the one in the ceiling.';
}
export function titleOf(r){
  if(r.best>=8)return 'Chain reaction specialist';
  if(r.gross>=1000000)return 'Seven-figure incident';
  if(r.racks)return 'Unscheduled renovation';
  if(r.result===1)return r.gross?'Signed for, reluctantly':'Immaculate delivery';
  if(r.result===2)return 'Driver left without you';
  if(r.result===3)return 'Contract voided';
  if(r.result===4)return 'Gravity won';
  return 'Shift closed';
}

export function settle(p,session,s,bills=[],date=utcDay()) {
  if(session.receipt)return session.receipt;
  if(!s.result&&!session.leaving)return null;
  const existing=p.history.find(r=>r.key===session.key);
  if(existing)return session.receipt=existing;
  const {mode,site,vehicle,quality}=session.options;
  const result=s.result||5, success=result===1;
  const practice=mode===9||mode===10;
  const finished=success||s.delivered>0;
  const wreck=mode===2;
  const eligible=!practice&&(finished||wreck&&s.time>=12&&s.chaos>0);
  const first=mode===0&&success&&!p.passed.includes(site);
  const dailyOnce=mode===12&&success&&p.day!==date;
  const paid=eligible&&(mode!==12||dailyOnce);
  const salary=paid?Math.round(235+site*12+s.delivered*155+Math.min(680,wreck?s.chaos/300:s.precision*.41)):0;
  const bonus=paid?natural(s.bonus)+(first?430:0)+(dailyOnce?560:0)+(success&&!s.gross?160:0):0;
  const coverage=cover[p.insurance];
  const amount=salary+bonus;
  const deduction=wreck?0:Math.min(amount,Math.round(Math.min(1780,Math.sqrt(s.gross)*.56)*(1-coverage)));
  const net=Math.max(0,amount-deduction-s.penalty);
  const experience=paid?Math.round(42+(first?210:0)+(success?63:0)+(dailyOnce?175:0)+Math.min(90,(wreck?s.chaos*.001:s.precision*.085))):0;
  const costliest=Math.max(0,...bills.map(n=>n.amount));
  const savedBills=bills.length>90?bills.toSorted((a,b)=>b.amount-a.amount).slice(0,90):bills.slice();
  const r={key:session.key,day:date,mode,site,vehicle,result,seconds:Math.round(s.time),gross:s.gross,precision:s.precision,chaos:s.chaos,
    best:s.best,racks:s.racks,broken:s.broken,swept:s.swept,delivered:s.delivered,pins:s.pins,salary,bonus,deduction,net,experience,
    coverage:Math.round(coverage*100),recovery:s.penalty,shots:s.saved,costliest,bills:savedBills,newBadges:[]};
  if(first)p.passed.push(site);
  if(!practice){
    p.shifts++;p.xp+=experience;p.cash+=net;p.gross+=s.gross;p.chaos+=s.chaos;p.precision+=s.precision;
    p.deliveries+=s.delivered;p.highwater=Math.max(p.highwater,s.gross);
    const metric=wreck?s.chaos:mode===7?s.precision+s.pins*100:s.precision;
    const key=mode+'-'+site;
    p.best[key]=Math.max(p.best[key]||0,metric);
    if(mode===0||mode===8)p.ruins[ruinKey(mode,site,quality)]=s.ruined;
    if(dailyOnce){
      p.streak=p.day && dayIndex(date)-dayIndex(p.day)===1?p.streak+1:1;
      p.day=date;p.dailyBest=0;
    }
    if(mode===12&&success)p.dailyBest=Math.max(p.dailyBest,s.precision);
    const criteria=[s.gross>0,costliest>=40000,vehicle===10&&s.time>=2,s.best>=5,
      success&&s.delivered&&!s.gross,s.racks>0,s.gross>=1e6,s.eggs>0,success&&mode===1,s.swept>=20,
      success&&mode===12,success&&mode===11,success&&mode===5,success&&mode===4,p.passed.length===sites.length,rankOf(p)===8];
    for(let i=0;i<criteria.length;i++)if(criteria[i]&&!p.badges.includes(i)){p.badges.push(i);r.newBadges.push(i)}
  }
  r.streak=p.streak;
  r.summary=titleOf(r);
  if(!practice){p.history.unshift(r);p.history.length=Math.min(p.history.length,32)}
  return session.receipt=r;
}
