import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {sites,thresholds} from '../content/dispatch.mjs';
import {Desk} from '../web/game/desk.mjs';
import {decode,empty,nextSite,purchase,rankOf,repair,repairCost,ruinKey,saveKey,settle,shiftOptions,storage} from '../web/game/progress.mjs';

const fleet=JSON.parse(readFileSync(new URL('../content/fleet.json',import.meta.url)));
const day='2026-12-24';
const outcome=(x={})=>({result:1,time:60,gross:0,precision:500,chaos:0,best:0,racks:0,broken:0,swept:0,delivered:1,pins:0,saved:0,penalty:0,bonus:0,ruined:0,eggs:0,...x});
const session=(options={},key='a')=>({key,options:{mode:0,site:0,vehicle:0,quality:1,...options}});
const memory=(data={})=>({getItem:k=>data[k]??null,setItem(k,v){data[k]=v},data});

test('a clean career delivery pays, promotes and opens the next contract',()=>{
  const p=empty(),r=settle(p,session(),outcome(),[],day);
  assert.equal(r.gross,0);assert.ok(r.net>600);assert.equal(p.cash,350+r.net);
  assert.deepEqual(p.passed,[0]);assert.equal(nextSite(p),1);
  assert.ok(p.badges.includes(4),'No-damage medal');
  assert.ok(p.xp>=thresholds[1]&&rankOf(p)===1);
});

test('a shift is settled once, even after a reload',()=>{
  const p=empty(),s=session();
  settle(p,s,outcome(),[],day);const cash=p.cash;
  settle(p,s,outcome(),[],day);
  settle(decode(JSON.parse(JSON.stringify(p))),session(),outcome(),[],day);
  assert.equal(p.cash,cash);assert.equal(p.shifts,1);
});

test('damage is billed honestly, insurance only softens the pay slip',()=>{
  const bare=empty(),insured={...empty(),insurance:3},wreck=outcome({gross:2_700_000,racks:3});
  const a=settle(bare,session(),wreck,[],day),b=settle(insured,session(),wreck,[],day);
  assert.equal(a.gross,b.gross);assert.ok(b.deduction<a.deduction);assert.ok(a.net>=0&&b.net>a.net);
  assert.equal(bare.gross,2_700_000);
});

test('a long shift keeps late expensive claims and the printed total survives the history cap',()=>{
  const p=empty(),bills=Array.from({length:101},(_,i)=>({object:1,kind:2,time:i,amount:i===100?2700000:65,combo:1,code:0}));
  const gross=2700000+100*65;
  settle(p,session(),outcome({gross}),bills,day);
  const [r]=decode(JSON.parse(JSON.stringify(p))).history;
  assert.equal(r.bills.length,90);
  const table=Desk.prototype.bills.call({app:{catalog:[]}},r.bills,r.gross);
  assert.match(table,/\$2,700,000/);
  const costs=[...table.matchAll(/\$([\d,]+)/g)].map(([,v])=>Number(v.replaceAll(',','')));
  assert.equal(costs.reduce((a,b)=>a+b,0),gross);
});

test('practice modes never touch the career',()=>{
  for(const mode of [9,10]){const p=empty();settle(p,session({mode}),outcome({gross:900}),[],day);assert.deepEqual(p,empty())}
});

test('the daily shift pays once per UTC day and builds a streak',()=>{
  const p=empty(),run=(d,key)=>settle(p,session({mode:12},key),outcome(),[],d);
  assert.ok(run('2026-12-24','a').net>0);assert.equal(run('2026-12-24','b').net,0);
  run('2026-12-25','c');assert.equal(p.streak,2);
  run('2026-12-28','d');assert.equal(p.streak,1);
});

test('collapsed racks stay down until somebody pays',()=>{
  const p=empty();settle(p,session(),outcome({ruined:0b101}),[],day);
  assert.equal(shiftOptions(p,fleet,{mode:0,site:0},day,1).ruined,5);
  assert.equal(repairCost(5),170);
  assert.equal(repair(p,0,0),true);assert.equal(p.ruins[ruinKey(0,0,1)],undefined);
});

test('purchases respect rank, cash and ownership',()=>{
  const p={...empty(),cash:1e5};
  assert.equal(purchase(p,12,fleet),false,'Rank gate');
  p.xp=thresholds[8];assert.equal(purchase(p,12,fleet),true);
  const cash=p.cash;assert.equal(purchase(p,12,fleet),true);assert.equal(p.cash,cash,'Owned trucks are free to drive');
  for(let i=0;i<3;i++)assert.equal(purchase(p,'motor',fleet),true);
  assert.equal(purchase(p,'motor',fleet),false);
  assert.equal(purchase({...empty(),cash:10},'motor',fleet),false);
});

test('nobody is sent to a shelf their truck cannot reach',()=>{
  for(const mode of [0,1,5,8])for(let site=0;site<sites.length;site++) {
    const p=empty();p.passed=sites.map((_,i)=>i);
    const o=shiftOptions(p,fleet,{mode,site,vehicle:0},day,1);
    if([0,1].includes(mode))assert.ok(fleet[o.vehicle].height>=Math.max(sites[site].pickup[1],sites[site].drop[1])+.25);
  }
});

test('everybody gets the same daily manifest whatever they own',()=>{
  const rich={...empty(),motor:3,quality:2,limit:240,owned:[0,10],vehicle:10};
  const pick=o=>({...o,paint:0});
  assert.deepEqual(pick(shiftOptions(rich,fleet,{mode:12},day)),pick(shiftOptions(empty(),fleet,{mode:12},day)));
});

test('saves survive damage, nonsense and hostile values',()=>{
  const bad=decode({version:1,cash:-5,xp:'many',owned:[99,2,2],vehicle:7,paint:1e12,operator:'<img onerror=x>',gain:NaN,
    ruins:{'0-0-1':3,__proto__:{x:1},nope:4},workshop:[{value:99}],history:[{key:'k',mode:400,bills:[{amount:-3}]}],day:'tomorrow'});
  assert.equal(bad.cash,0);assert.equal(bad.xp,0);assert.deepEqual(bad.owned,[0,2]);assert.equal(bad.vehicle,0);
  assert.ok(!/[<>]/.test(bad.operator));assert.equal(bad.workshop.length,0);assert.deepEqual(bad.ruins,{'0-0-1':3});
  assert.ok(bad.history[0].mode<13&&bad.history[0].bills[0].amount===0);assert.equal(bad.day,'');
  assert.deepEqual(decode({version:2}),empty());

  const box=memory({[saveKey]:'{broken'}),store=storage(box);
  assert.deepEqual(store.read(),empty());assert.equal(store.write(empty()),true);
  assert.equal(box.data[saveKey+'.damaged'],'{broken','The unreadable save is kept');
  const full=storage({getItem:()=>null,setItem(){throw new Error('quota')}});
  assert.equal(full.write(empty()),false);
});

test('a save round-trips without loss',()=>{
  const p={...empty(),cash:77,operator:'Pat',workshop:[{value:1,id:4,x:1.5,y:0,z:-3,yaw:.5}]};
  settle(p,session(),outcome({gross:50}),[{kind:3,code:2,time:4,amount:50,combo:1,object:2}],day);
  assert.deepEqual(decode(JSON.parse(JSON.stringify(p))),p);
});
