// Shot list for tools/footage.mjs. Each drive goes through the same player
// inputs as a real shift. `shot` places the camera for trailer time t.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const quiet={markers:false,mirror:false,auto:false};
const follow=(dx,dy,dz,up=1.1)=>(t,s)=>({cam:5,eye:[clamp(s.x+dx,-12.9,12.9),dy,clamp(s.z+dz,-19,19)],aim:[s.x,up,s.z-.8]});
const fixed=(eye,aim)=>()=>({cam:5,eye,aim});
const wreck={mode:2,seed:18,quality:2,limit:200};

export const scenes={
  pickup:{options:{mode:0,site:0,quality:2,surprises:false},from:.3,length:5.4,shot:()=>({cam:0,mirror:true,pitch:.03}),
    drive(d,s){d.pickup();d.go(s.tx,s.tz,2.6,{straight:true})}},
  cake:{options:{mode:0,site:5,quality:2,surprises:false,paint:0xdc5ab2,wheels:1},from:7,length:4.4,shot:(t,s)=>({cam:5,eye:[1.2,1.15,-5.6],aim:[s.x,1.3,s.z-.8]}),
    drive(d,s){d.pickup();d.waitUntil(7.5);d.go(s.tx,s.tz,2.6,{straight:true})}},
  dominoes:{options:{...wreck,site:0,vehicle:0},from:.8,length:6.2,shot:t=>({cam:5,eye:[.5-t*.12,5.9,14.4-t*.9],aim:[0,1.4,-3-t*.6]}),
    drive(d){d.hold(8,{gas:1})}},
  ground:{options:{...wreck,site:20,vehicle:9,paint:0x4761d9},from:1.1,length:4.6,speed:.45,shot:fixed([-2.5,.8,-5.4],[.3,1.6,2]),
    drive(d){d.hold(5,{gas:1})}},
  cab:{options:{...wreck,site:11,vehicle:0},from:.7,length:4.2,shot:()=>({cam:0,mirror:true,pitch:.05}),
    drive(d){d.hold(7,{gas:1})}},
  rocket:{options:{...wreck,site:18,vehicle:10,paint:0xcd2036,decal:1},from:.35,length:4.2,speed:.6,shot:follow(-2.6,1.2,5.4,1.3),
    drive(d){for(let i=0;i<150;i++){Object.assign(d.game.players[0],{special:true});d.tick({gas:1})}}},
  pins:{options:{mode:7,site:7,quality:2,surprises:false,vehicle:0},from:-3.4,length:5,shot:fixed([4.6,2.2,-17.6],[-.2,1,-11.6]),
    drive(d,s){for(let i=0;i<4;i++)d.lane(s.tx,s.tz+.25,2.35,{lookahead:1.45});d.lift(.8);d.lane(0,-15,4);d.hold(1)}},
  tower:{options:{mode:5,site:12,quality:2,surprises:false,paint:0x149499,wheels:3},from:3.6,length:4.8,shot:(t,s)=>({cam:5,eye:[4.7,2.9,s.pz+1.2+t*.1],aim:[-.3,2.1,s.pz+.5]}),
    drive(d,s){d.pickup();d.go(0,s.pz+2.25,-1,{straight:true})}},
  night:{options:{mode:8,site:3,quality:2,surprises:false,vehicle:0},from:6,length:4.2,shot:(t,s)=>({...follow(-3.4,1.5,-5)(t,s)}),
    drive(d,s){d.game.command('event',0,{id:4});d.pickup();d.go(s.tx,s.tz,2.35)}},
  dinosaur:{options:{mode:0,site:18,quality:2,surprises:false,vehicle:0,paint:0x97c93a},from:6.5,length:4,shot:follow(3.6,1.6,-4.8),
    drive(d,s){d.pickup();d.lane(-4.6,1,1.7);d.go(s.tx,s.tz,1.7)}}
};
for(const s of Object.values(scenes))s.view=quiet;
