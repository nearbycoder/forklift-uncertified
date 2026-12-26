// Explicit Wasm playthroughs. Run with node --test tests/routes.mjs after
// building web/shift.wasm. This file stays out of the fast *.test.mjs suite.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sites} from '../content/dispatch.mjs';
import {empty, settle, shiftOptions} from '../web/game/progress.mjs';
import {modes, phases} from '../web/game/simulation.mjs';
import {fleet, play} from './routes-driver.mjs';

const day = '2026-12-24';
const profile = () => ({...empty(), surprises:false});
const options = (mode, site = 0, operator = profile()) =>
  shiftOptions(operator, fleet, {mode, site}, day, 18);

// All coordinates are metres. Wait times use the simulation clock, so the
// moving fixtures have the same phase on slow and fast test machines.
function conveyor(d, s) {
  // Intercept while raising. The belt is too wide to drive straight across.
  d.until('belt interception', () => s.fz < 6.2, () => ({
    gas:.75, turn:s.time < .65 ? .35 : s.time < 1.2 ? -.08 : 0,
    rise:Math.max(-1, Math.min(1, (.253-s.lift)*11))
  }), 3);
  assert.ok(s.px > .35, 'Belt did not transport the pallet');
  d.raiseLoad(.58);
  d.go(s.px, 9, -1, {straight:true});
  d.lane(0, 16, -2.4, {stop:true});
  d.lane(8.55, 3.4, 2.2);
  d.lane(0, -3.5, 2, {lookahead:1.5});
  d.go(s.tx, s.tz, 1.6);
  d.drop();
}

function ferry(d, s) {
  // Meet the first barge as it turns around on the left. Wait for it to
  // move out of the way, then approach the right end of the receiving run.
  d.lane(-2.18, 16, -2.3, {stop:true});
  d.lift(.293);
  d.waitUntil(9.45 - (s.z-7.95)/2 - .42);
  d.until('ferry interception', () => s.z < 8.04, () => ({
    gas:d.gas(Math.min(2, Math.sqrt(Math.max(.18, 3*(s.z-7.88))))),
    turn:d.steer(-2.22, 6, 1.75)
  }), 8);
  d.hold(.02, {gas:.07});
  assert.ok(s.aligned && s.px < -2 && s.gap > .27, 'Missed the deep ferry pocket');
  d.raiseLoad(.58);
  d.go(s.px, 9, -1, {straight:true});
  d.waitUntil(14.2);
  d.go(0, 2, 2.6, {through:true});
  d.go(2.4, -5.74, 2.6);
  assert.ok(s.tx < 0);
  d.waitUntil(26.1);
  assert.ok(s.tx > 2);
  d.drop({moving:true});
}

function elevator(d, s, upper) {
  // Leave some pallet overhang so the mast clears the platform edge.
  d.go(0, s.pz+.36, 2, {straight:true});
  d.raiseLoad(upper ? 2.35 : .5);
  d.waitUntil(upper ? 10.1 : 14.6);
  d.go(0, s.tz + (upper ? .17 : .15), 2.6, {straight:true});
  assert.ok(Math.abs(s.ty - (upper ? 1.98 : .18)) < .01, 'Missed the elevator dwell');
  d.drop({moving:true});
}

function extract(d, s, distance = 2) {
  d.go(0, s.pz+distance, -1, {straight:true});
  assert.equal(s.engaged, 1, 'Load stayed on the shelf');
  d.lift(s.ty > 0 ? 1.06 : .45);
}

function contract(d, s) {
  const {site} = d.game.options;
  const spec = sites[site];
  assert.equal(s.cargo, spec.cargo);
  assert.equal(s.total, 1);
  assert.ok(s.maxLift >= Math.max(spec.pickup[1], spec.drop[1])+.25);
  if (site === 10) return conveyor(d, s);
  if (site === 14) return ferry(d, s);
  if (site === 17 || site === 22) return elevator(d, s, site === 17);

  d.pickup();
  let speed = 2.6;
  switch (site) {
    case 1: case 11: // Trailer and lower rack
      d.lift(s.ty+.30);
      break;
    case 2: case 6: case 7: // Extract before lowering and backing to Receiving
      extract(d, s);
      speed = -1.7;
      break;
    case 3: speed = 1.8; break; // Nudge the cartons without crushing them
    case 4: // Take the wide car around both barriers on the left
      d.lane(0, 15, -2.2, {stop:true});
      d.lane(-4.75, -1, 2.1);
      speed = 2.1;
      break;
    case 5: case 12: d.waitUntil(7.5); break; // Gate, including low gravity
    case 8:
      d.go(2, 0, 2.2, {through:true});
      speed = 2.2;
      break;
    case 9: case 13: // Cross traffic and alternating doors
      d.lift(s.ty+.30);
      d.waitUntil(site === 9 ? 5.5 : 8.75);
      speed = site === 9 ? 3 : 1.8;
      break;
    case 16: d.waitUntil(5.75); break;
    case 18:
      d.lane(-4.6, 1, 1.7);
      speed = 1.7;
      break;
    case 19: // Outside the robot's reach, then line up before the posts
      d.lift(1.06);
      d.lane(-9.85, 16, -2.2, {stop:true});
      d.lane(-9.85, .4, 2.2);
      d.lane(-8, -7.5, 2.2);
      speed = 2.2;
      break;
    case 21: // Keep the mirror low until both robots are behind the truck
      d.waitUntil(6.35);
      d.go(0, -4.5, 2.6, {straight:true});
      d.lift(6.6);
      speed = 1.2;
      break;
    case 23: // Free the cistern, reverse to the east aisle and time the gate
      extract(d, s, 2.6);
      d.lane(0, 9, -2);
      d.lane(8, 17, -2.1, {stop:true});
      d.waitUntil(27.6);
      d.lane(8, 6, 2.5);
      speed = 2.5;
      break;
  }
  d.go(s.tx, s.tz, speed, {straight:s.tx === 0});
  d.drop({withdrawAt:site === 16 || site === 18 ? 18.6 : 0});
}

function deliver(config, drive = contract) {
  return play(config, (d, s) => {
    drive(d, s);
    assert.equal(s.result, config.mode === modes.quiet ? 0 : 1);
    assert.equal(phases[s.phase], 'done');
    assert.ok(s.total > 0 && s.delivered === s.total && s.precision > 0);
    const events = d.notes.filter(n => n.kind === 7);
    const lifted = events.filter(n => n.code === 0).map(n => n.id);
    const unloaded = events.filter(n => n.code === 1 || n.code === 2).map(n => n.id);
    assert.equal(lifted.length, s.total + Number(config.mode === modes.team));
    assert.deepEqual(unloaded, lifted, 'Each lifted shipment must be delivered');
  });
}

test('Career unlocks all 24 contracts from a new operator profile', () => {
  const p = profile();
  assert.equal(sites.length, 24);
  for (const [site, spec] of sites.entries()) {
    const config = options(modes.career, site, p);
    assert.equal(config.site, site);
    assert.equal(config.vehicle, site === 21 ? 3 : 0, 'High bay needs the loaner');
    const s = deliver(config);
    const receipt = settle(p, {key:spec.name, options:config}, s, [], day);
    assert.equal(receipt.gross, 0);
    assert.equal(p.passed.length, site+1);
  }
  assert.equal(p.deliveries, 24);
  assert.ok(p.badges.includes(14), 'Missing the all-contracts badge');
});

for (const [site, spec] of sites.entries()) {
  test(`Precision ${site+1} · ${spec.name}`, () => {
    deliver(options(modes.precision, site));
  });
}

test('Unsticking a raised load returns it intact, ready for another pickup', () => {
  for (const site of [0, 2, 7, 21]) {
    play(options(modes.precision, site), (d, s) => {
      const start = [s.px, s.py, s.pz];
      d.pickup();
      if (site === 2 || site === 7) d.go(0, s.pz+3.95, -1, {straight:true});
      else {
        d.lift(1.5);
        d.go(0, s.pz+2.4, -1, {straight:true});
      }
      d.game.command('recover');
      d.hold(2);
      assert.ok(Math.hypot(s.px-start[0], s.py-start[1], s.pz-start[2]) < .05, sites[site].name);
      assert.equal(s.lifted+s.penalty+s.settle, 0);
      if (site === 21) d.pickup();
      else {
        contract(d, s);
        assert.equal(s.result, 1);
      }
    });
  }
});

test('The full load follows a gently tilted mast at 6.5 m', () => {
  for (const tilt of [-.12, .12]) {
    play(options(modes.precision, 21), (d, s) => {
      d.pickup();
      const mass = s.load;
      d.lift(6.5);
      d.hold(3.25, {tilt});
      assert.ok(Math.abs(s.tilt) > .13 && s.engaged && s.lifted);
      assert.equal(s.load, mass);
    });
  }
});

test('Switching trucks cannot stand in for withdrawing the forks', () => {
  play(options(modes.team), (d, s) => {
    d.pickup();
    d.go(0, 0, 2.4, {straight:true});
    d.lift(.093);
    assert.equal(phases[s.phase], 'withdraw');
    d.game.command('swap');
    d.hold(.55);
    assert.equal(s.driver, 1);
    assert.equal(s.relay+s.settle, 0);
    assert.equal(phases[s.phase], 'relay');
    d.game.command('swap');
    d.tick();
    d.drop();
    assert.equal(s.relay, 1);
    assert.equal(s.driver, 1);
  });
});

test('recovering around a teammate parked on the pickup keeps both trucks clear', () => {
  for (const command of ['recover','reissue']) {
    play(options(modes.team), (d, s) => {
      d.pickup();
      d.go(0, 0, 2.4, {straight:true});
      d.game.command('swap');
      d.hold(.25);
      d.lane(0, 14, -2.2, {stop:true});
      d.lane(0, 8, 1.5, {stop:true});
      d.game.command('swap');
      d.hold(.25);
      assert.ok(s.engaged && Math.hypot(s.ox, s.oz-8) < .05);
      d.game.command(command);
      d.game.clear();
      for (let i=0; i<150; i++) d.game.flat(1/90);
      assert.equal(s.penalty, command === 'recover' ? 0 : 150);
      assert.equal(s.gross, 0);
      assert.ok(Math.abs(s.px-s.ox) > 3 && Math.abs(s.px-s.x) < .05);
      assert.equal(phases[s.phase], 'approach');
      if (command === 'recover') d.pickup();
    });
  }
});

test('Team hands the original pallet to the second truck', () => {
  deliver(options(modes.team), (d, s) => {
    d.pickup();
    d.go(0, 0, 2.4, {straight:true});
    d.drop();
    assert.equal(s.driver, 1);
    assert.equal(s.relay, 1);
    assert.equal(s.delivered, 0, 'The handoff alone cannot complete the contract');
    assert.equal(s.lifted, 0);

    // Driver 1 is still in the pickup lane. Park that truck before reversing
    // driver 2 into line with the same pallet. No operator-swap command.
    d.until('parking the first truck', () => s.oz >= 13.5, () => ({otherGas:-.8}), 6);
    d.hold(1);
    d.lane(0, 10, -2.3, {stop:true});
    d.lane(0, 4, 2.3);
    d.pickup();
    d.go(0, -9, 2.5);
    d.drop();
    const events = d.notes.filter(n => n.kind === 7);
    assert.deepEqual(events.map(n => [n.driver,n.code]), [[0,0],[0,2],[1,0],[1,1]]);
    assert.equal(new Set(events.map(n => n.id)).size, 1);
  });
});

for (const mode of ['stack','rush','quiet']) {
  test(`${mode} delivers the complete manifest in order`, () => {
    deliver(options(modes[mode]), (d, s) => {
      assert.equal(s.total, mode === 'quiet' ? 3 : 2);
      d.pickup();
      d.go(s.tx, s.tz, 2.4, {straight:true});
      d.drop();
      for (let i=1; i<s.total; i++) {
        assert.equal(s.delivered, i);
        // Reverse clear of the next pallet before changing aisles.
        d.lane(0, 8.75, -2.3);
        d.lane(s.px, i === 2 ? 16 : 15.5, -2.3, {stop:true});
        d.lane(s.px, 11.4, 2.5);
        d.pickup();
        if (mode === 'stack') {
          assert.ok(s.ty > 1, 'Second target must be the top of the first load');
          d.lift(s.ty+.32);
        }
        d.go(s.tx, s.tz, 2.35);
        d.drop();
      }
      if (mode === 'rush') assert.ok(s.time < s.deadline);
    });
  });
}

for (const site of [0,12]) {
  test(`Tower extracts from ${site ? 4 : 3} layers without collapse`, () => {
    deliver(options(modes.tower, site), (d, s) => {
      assert.ok(Math.abs(s.py - (site ? 2.8 : 2.1)) < .01);
      d.pickup();
      extract(d, s, 2.25);
      d.go(s.tx, s.tz, -1.6, {straight:true});
      d.drop();
    });
  });
}

test('Million clears the barriers and withdraws after the gate reopens', () => {
  deliver(options(modes.million), (d, s) => {
    d.pickup();
    d.lane(0, 15, -2, {stop:true});
    d.lane(5.7, 1, 2.35);
    d.go(s.tx, s.tz, 2.35);
    d.drop({withdrawAt:26.3});
  });
});

test('Sports clears four checkpoints before knocking down the pins', () => {
  play(options(modes.sports), (d, s) => {
    for (let i=0; i<4; i++) {
      d.lane(s.tx, s.tz+.25, 2.35, {lookahead:1.45});
      assert.equal(s.checkpoint, i+1);
    }
    assert.equal(phases[s.phase], 'strike');
    d.lift(.8);
    d.lane(0, -15, 4);
    d.hold(1);
    assert.ok(s.result === 1 && s.pins >= 5 && s.time < s.deadline);
  });
});

test('Night finishes through a real power failure', () => {
  deliver(options(modes.night, 3, empty()), (d, s) => {
    d.pickup();
    d.go(s.tx, s.tz, 2.35);
    assert.equal(s.power, 0);
    assert.equal(s.interruption, 4);
    d.drop();
  });
});

test('Daily clears the gate and waits for the robot on a fixed UTC manifest', () => {
  deliver(options(modes.daily), (d, s) => {
    d.pickup();
    d.waitUntil(8.5);
    d.go(0, -2.58, 2.2, {straight:true});
    d.waitUntil(18.1);
    d.go(s.tx, s.tz, 2.6);
    d.drop();
    assert.ok(s.time < s.deadline);
  });
});

test('Destruction records real damage and finishes on the timer', () => {
  play(options(modes.destruction), (d, s) => {
    d.hold(2.9, {gas:1});
    assert.ok(s.gross > 0 && s.chaos > 0);
    assert.equal(s.result, 0);
    d.waitUntil(s.deadline+1);
    assert.ok(s.result === 1 && s.time >= 90);
  });
});

test('Sandbox can physically move and release a load without a contract', () => {
  play(options(modes.build), (d, s) => {
    d.go(0, 8.03, 1.2, {straight:true});
    d.lift(.48);
    assert.ok(s.load > 58);
    d.go(0, -5.75, 1.85);
    d.lift(.093);
    d.hold(2, {gas:-.4});
    assert.equal(s.load, 0);
    assert.equal(s.result, 0);
    const atBay = [];
    d.game.map((kind, x, z) => {
      if (Math.hypot(x,z+5.75) < .2) atBay.push(kind);
    });
    assert.deepEqual(atBay, [1,2], 'Skid and freight must remain together in the bay');
  });
});
