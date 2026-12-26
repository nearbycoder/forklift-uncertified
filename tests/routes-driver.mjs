// A feedback controller for the opt-in route tests. All motion goes through
// the same player inputs and fixed-step Blood simulation as a desktop shift.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Shift, modes, outcomes, phases} from '../web/game/simulation.mjs';

const wasm = await WebAssembly.compile(readFileSync(new URL('../web/shift.wasm', import.meta.url)));
export const fleet = JSON.parse(readFileSync(new URL('../content/fleet.json', import.meta.url)));
const hz = 30; // Three 90 Hz physics steps per control sample.
const clamp = x => Math.max(-1, Math.min(1, x));
const point = (...coords) => coords.map(x => x.toFixed(2)).join(', ');

export function play(options, drive) {
  const game = new Shift(wasm, options);
  try {
    if (options.mode === modes.destruction) game.view.auto = false;
    const truck = new Driver(game);
    try {
      drive(truck, truck.s);
      return truck.s;
    } catch (error) {
      const s = truck.s;
      error.message += `\n${s.time.toFixed(2)} s, ${outcomes[s.result]}, ${phases[s.phase]}, truck (${point(s.x,s.z)})`
        + `, forks (${point(s.fx,s.fy,s.fz)}), pallet (${point(s.px,s.py,s.pz)}), bay (${point(s.tx,s.ty,s.tz)})`;
      throw error;
    }
  } finally {
    game.free();
  }
}

class Driver {
  constructor(game) {
    this.game = game;
    this.s = game.flat(0);
    this.notes = [];
  }

  tick({gas = 0, turn = 0, rise = 0, tilt = 0, otherGas = 0} = {}) {
    const {game, s} = this;
    const {driver} = s;
    Object.assign(game.players[driver], {gas, turn, rise, tilt});
    Object.assign(game.players[1-driver], {gas:otherGas, turn:0, rise:0, tilt:0});
    game.flat(1/hz);
    for (const note of s.notes) this.notes.push({...note, driver});
    if (game.options.mode !== modes.destruction) {
      assert.equal(s.gross, 0, 'Unexpected damage claim');
      assert.notEqual(phases[s.phase], 'reissue', 'Lost the shipment');
      assert.equal(s.rescue, 0);
    }
    assert.ok(s.result === 0 || s.result === 1, outcomes[s.result]);
  }

  hold(seconds, input) {
    const frames = Math.round(seconds*hz);
    for (let i=0; i<frames && !this.s.result; i++) this.tick(input);
  }

  waitUntil(time) { this.hold(time - this.s.time); }

  until(label, done, drive, seconds = 22) {
    for (let i=0; i<seconds*hz; i++) {
      if (done() || this.s.result) return;
      this.tick(drive());
    }
    assert.ok(done(), 'Timed out during ' + label);
  }

  // Convert desired travel speed (m/s) to a pedal fraction. Assist, braking,
  // traction and the actual speed of a loaded truck remain the game's job.
  gas(speed) {
    return clamp(speed / fleet[this.s.vehicle].top / (speed < 0 ? .73 : 1));
  }

  lift(y) {
    const s = this.s;
    this.until('lift to ' + y, () => Math.abs(y-s.lift) < .017 && Math.abs(s.lever) < .12,
      () => ({rise:clamp(6*(y-s.lift) - .3*s.lever)}), 10);
    this.hold(.22);
    assert.ok(Math.abs(y-s.lift) < .055, 'Lift missed the requested height');
  }

  // Rear steering pivots the load about the front axle. Aim a circular arc
  // through the waypoint from that axle, with a minimum lookahead near a stop.
  steer(x, z, lookahead = 1.5) {
    const s = this.s, a = Math.sin(s.yaw), b = Math.cos(s.yaw);
    const dx = x-s.x+.72*a, dz = z-s.z+.72*b;
    const d = Math.max(lookahead, Math.hypot(dx,dz));
    return clamp(Math.atan2(2*1.42*(dx*b-dz*a), d*d) * (1+.084*Math.abs(s.speed)) / fleet[s.vehicle].turn);
  }

  // Approach with the pallet (or empty forks). Release the accelerator early
  // for heavy cargo. Assist can also stop the truck before it reaches the mark.
  go(x, z, speed, {straight = false, through = false} = {}) {
    const s = this.s, dir = Math.sign(speed), start = s.time;
    const gap = () => {
      const dx = (s.lifted ? s.px : s.fx) - x, dz = (s.lifted ? s.pz : s.fz) - z;
      return dir * (dz*Math.cos(s.yaw) + dx*Math.sin(s.yaw));
    };
    const arrived = () => gap() < .07 || (!through && gap() < .65 && Math.abs(s.speed) < .015 && s.time-start > .45);
    this.until('approach to ' + point(x,z), arrived, () => {
      const v = through ? Math.abs(speed) : Math.min(Math.abs(speed), Math.sqrt(Math.max(.13, 2.2*gap())));
      return {gas:this.gas(dir*v), turn:straight ? 0 : this.steer(x,z)};
    });
    if (!through) this.hold(.58);
  }

  // Change aisles while reversing or driving forward. Here the reference is
  // the chassis, so a following pickup can start with the truck facing square.
  lane(x, z, speed, {stop = false, lookahead = 2.2} = {}) {
    const s = this.s, dir = Math.sign(speed);
    const gap = () => dir*(s.z-z);
    this.until('lane to ' + point(x,z), () => gap() < .09, () => {
      const axle = s.x-.72*Math.sin(s.yaw);
      const yaw = -dir*Math.atan2(x-axle, lookahead);
      const turn = clamp((s.yaw-yaw)*dir*1.55 / fleet[s.vehicle].turn);
      const v = stop ? Math.min(Math.abs(speed), Math.sqrt(Math.max(.10, 2.4*gap()))) : Math.abs(speed);
      return {gas:this.gas(dir*v), turn};
    });
    if (stop) this.hold(.6);
  }

  pickup() {
    const s = this.s, base = s.py;
    if (base > .03) this.lift(base+.093);
    this.go(s.px, s.pz, 3, {straight:true});
    assert.equal(s.aligned, 1, 'Forks missed the pallet slots');
    this.raiseLoad(Math.max(base+.30, .42));
  }

  raiseLoad(y) {
    const s = this.s, base = s.py;
    this.lift(y);
    assert.ok(s.engaged && s.lifted && s.load > 58 && s.py > base+.055, 'Failed to lift both skid and freight');
  }

  drop({withdrawAt = 0, moving = false} = {}) {
    const s = this.s, {delivered, driver} = s;
    assert.equal(s.inside, 1, 'Pallet is outside the target footprint');
    if (moving) {
      this.until('match moving deck', () => s.lift < s.ty+.135, () => ({rise:-1}), 1.5);
      this.hold(.1);
    } else this.lift(s.ty+.093);
    assert.ok(!s.engaged && Math.abs(s.py-s.ty) < .048, 'Pallet did not settle on its support');
    this.waitUntil(withdrawAt);
    // Stop short of the gate or robot behind the truck. Coasting clears the
    // final few centimetres and the game must still certify the delivery.
    this.until('withdraw', () => Math.hypot(s.fx-s.px, s.fz-s.pz) > 1.25,
      () => ({gas:this.gas(moving ? -1.8 : -1.4)}), 4);
    this.until('delivery confirmation', () => s.delivered > delivered || s.driver !== driver, () => ({}), 1.5);
  }
}
