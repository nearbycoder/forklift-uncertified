// Where sounds are heard from, and the hall they are heard in.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {echo,onTruck,turn} from '../web/game/sound.mjs';

const near=(a,b,e=1e-6)=>a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<e,`${a} is not ${b}`));

test('a head that turns left hears what was ahead on its right',()=>{
  const q=[0,Math.SQRT1_2,0,Math.SQRT1_2];
  near(turn(q,[0,0,-1]),[-1,0,0]);
  near(turn(q,[1,0,0]),[0,0,-1]);
  near(turn([0,0,0,1],[.2,.3,.4]),[.2,.3,.4]);
});

test('the engine stays behind the driver whichever way the truck faces',()=>{
  const spot=[0,.55,.95],behind=yaw=>{
    const s={x:4,y:0,z:-7,yaw},p=onTruck(s,spot),ahead=turn([0,Math.sin(yaw/2),0,Math.cos(yaw/2)],[0,0,-1]);
    return (p[0]-s.x)*ahead[0]+(p[2]-s.z)*ahead[2];
  };
  for(const yaw of [0,.7,Math.PI/2,-2.4])assert.ok(Math.abs(behind(yaw)+.95)<1e-6);
});

test('the echo is two different ears, arrives after the sound and dies away',()=>{
  const rate=24000,[left,right]=echo(rate),part=(x,a,b)=>{let sum=0;for(let i=a*rate|0;i<b*rate;i++)sum+=x[i]*x[i];return Math.sqrt(sum/((b-a)*rate))};
  assert.equal(left.length,right.length);
  assert.ok(left.every(Number.isFinite)&&right.every(Number.isFinite));
  assert.ok(left.some((x,i)=>x!==right[i]));
  assert.equal(part(left,0,.004),0,'Nothing comes back before the nearest wall does');
  assert.ok(part(left,.05,.3)>4*part(left,.9,1.2));
  assert.ok(part(left,1.5,1.7)<.002,'It ends without a click');
  assert.deepEqual(echo(rate)[0],left,'Every visit hears the same hall');
});
