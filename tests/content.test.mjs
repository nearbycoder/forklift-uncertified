import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {test} from 'node:test';
import {disruptions,medals,modes,ranks,sites,staff,thresholds} from '../content/dispatch.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const cargo=JSON.parse(read('content/cargo.json')),fleet=JSON.parse(read('content/fleet.json'));

test('the catalog is as large as the brochure says',()=>{
  assert.ok(cargo.length>=288);assert.ok(fleet.length>=13);assert.ok(sites.length>=24);
  assert.equal(modes.length,13);assert.equal(staff.length,8);assert.equal(disruptions.length,12);
  assert.equal(ranks.length,9);assert.equal(thresholds.length,9);assert.equal(medals.length,16);
  assert.equal(new Set(cargo.map(c=>c.name)).size,cargo.length,'Every shipment has its own name');
});

test('cargo has sane physical values',()=>{
  for(const c of cargo) {
    assert.ok(c.mass>0&&c.mass<=3400,c.name);assert.ok(c.cost>0,c.name);assert.ok(c.description,c.name);
    for(const k of ['width','height','depth'])assert.ok(c[k]>.1&&c[k]<2.6,c.name+' '+k);
  }
});

test('contracts point at real cargo, staff, artwork and floor',()=>{
  const names=new Set();
  sites.forEach((s,i)=>{
    names.add(s.name);
    assert.ok(cargo[s.cargo]&&staff[s.staff],s.name);
    for(const [x,y,z] of [s.pickup,s.drop])assert.ok(Math.abs(x)<=12&&Math.abs(z)<=17.5&&y>=0&&y<=6.5,s.name);
    assert.ok(existsSync(new URL(`../web/media/sites/${String(i).padStart(2,'0')}.webp`,import.meta.url)),s.name);
  });
  assert.equal(names.size,sites.length);
  staff.forEach((_,i)=>assert.ok(existsSync(new URL(`../web/staff/${i}.svg`,import.meta.url))));
});

test('promotions get harder and trucks get pricier',()=>{
  thresholds.reduce((a,b)=>(assert.ok(b>a),b));
  assert.equal(fleet[0].price,0);for(const v of fleet)assert.ok(v.rank<9&&v.capacity>0&&v.top>0,v.name);
});
