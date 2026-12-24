// Build a reference trace using the same Wasm host as the web game. No DOM, GPU
// or audio device. Each case starts with a fresh game and a clean save.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { closeSync, openSync, readFileSync, writeFileSync, writeSync } from 'node:fs';
import { endianness } from 'node:os';
import * as a from '../web/host/abi.js';
import { compile, Experience } from '../web/host/core.js';

assert.equal(endianness(), 'LE');
const shiftWords = 4096; // game/shift/bridge.blood appends controls and telemetry.
// The optional tail of bxr_boot's config, in game/shift/entry.blood order.
const launch = {
  inputWords: shiftWords,
  words: [
    2026, 0, 1, 42, 0, 1, 86, 0, // sentinel, mode, site, seed, vehicle, quality, limit, damage
    0, 1, 1, 0, 0, 0, 0, 0,      // assistants, surprises, assist, layout and four tuning slots
    0x4cb9eb, 1, 2, 0, 1, 0, 0, 2, // paint, wheels, dash, seat, decal, left, presentation, uniform
  ],
};
const contract = readFileSync(new URL('../engine/abi/abi.blood', import.meta.url), 'utf8');
let header = `#pragma once\n#define SHIFT_WORDS ${shiftWords}u\n`;
header += `#define SHIFT_CONFIG_WORDS ${a.CFG_WORDS + launch.words.length}u\n`;
for (const [, name, type, value] of contract.matchAll(/^pub const (\w+): (u32|u64|f32) = (-?[\d.]+)\r?$/gm)) {
  assert.equal(a[name], Number(value), `Stale web ABI constant ${name}`);
  header += `#define ${name} ${value}${type === 'f32' ? 'f' : 'u'}\n`;
}
writeFileSync('abi.h', header);

// Room-space positions at the default seat and initial head height. Turn the
// tilted wheel with the left hand and pull the lift lever with the right.
function gripAt(n, side) {
  const pull = Math.sin(Math.PI * Math.min(1, Math.max(0, (n - 20) / 80))) ** 2;
  if (side) return [0.395, 0.73, -0.37 + 0.085 * pull];
  const angle = 0.95 * pull;
  const z = -0.205 * Math.sin(angle);
  return [-0.205 * Math.cos(angle), 0.85 - z * Math.sin(0.65), -0.52 + z * Math.cos(0.65)];
}

// Exercise a change of source, including the WebXR-order joint array and a
// thumb/index pinch. These are synthetic poses, not tracker recordings.
function handSample(input, hand, [x, y, z], sign, pinch) {
  input[hand + a.HAND_KIND] = a.HAND_TRACKED_HAND;
  input[hand + a.HAND_TRACKED] |= a.TRACKED_JOINTS;
  input[hand + a.HAND_TRIGGER] = Number(pinch);
  input[hand + a.HAND_BUTTONS] = pinch ? a.BTN_TRIGGER : 0;
  const joint = (id, dx, dy, dz) => input.set(
    [x + sign * dx, y + dy, z - dz, 0, 0, 0, 1, 0.008], hand + a.HAND_JOINTS + id * a.JOINT_STRIDE,
  );
  joint(0, 0, 0, 0);
  for (let k = 1; k <= 4; ++k) joint(k, (pinch ? -0.007 : -0.016) * k, -0.004 * k, 0.026 * k);
  for (let finger = 0; finger < 4; ++finger) {
    for (let k = 1; k <= 5; ++k) {
      const bent = pinch && finger === 0;
      joint(5 * finger + k + 4, -0.03 + 0.02 * finger, bent ? -0.002 * k : 0, (bent ? 0.021 : 0.032) * k);
    }
  }
}

// Synthetic seated stereo input. The view is the inverse of the eye's room
// pose. The 64 mm eye separation rotates with the head. Use GL depth [-1,1].
function sample(n, device, hz, size) {
  const input = new Float32Array(size);
  const t = n / hz;
  input[a.IN_TIME] = t;
  input[a.IN_DT] = 1 / hz;
  input[a.IN_MODE] = a.MODE_VR;
  input[a.IN_VIEW_COUNT] = 2;
  input[a.IN_REFRESH_HZ] = hz;
  input[a.IN_DEVICE] = device;
  input[a.IN_BLEND] = a.BLEND_OPAQUE;
  input[a.IN_BEAT] = a.NO_BEAT;
  if (size === shiftWords) {
    // Match the stock controls' defaults for seat gain, flags, zoom and speed.
    input[1048] = 1;
    input[1051] = 36;
    input[1055] = 1;
    input[1062] = t;
    input[1066] = 1;
  }
  const yaw = 0.58 * Math.sin(2.7 * t);
  const c = Math.cos(yaw), s = Math.sin(yaw), height = 1.25 + 0.03 * Math.sin(t * 4);
  input.set([0, height, 0, 0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], a.IN_HEAD);
  for (let side = 0; side < 2; ++side) {
    const sign = side ? 1 : -1;
    const eye = a.IN_VIEWS + side * a.VIEW_STRIDE;
    input.set([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, -sign * 0.032, -height, 0, 1], eye);
    const near = 0.05, far = 200;
    input.set([1, 0, 0, 0, 0, 1, 0, 0, sign * 0.04, 0, -(far + near) / (far - near),
      -1, 0, 0, -2 * far * near / (far - near), 0], eye + 16);
    if (n >= 140 && n < 155) continue; // Lose both sources, then recover.
    const hand = a.IN_HANDS + side * a.HAND_STRIDE;
    input[hand + a.HAND_KIND] = a.HAND_CONTROLLER;
    input[hand + a.HAND_TRACKED] = a.TRACKED_GRIP | a.TRACKED_AIM;
    const gripPosition = gripAt(n, side), last = gripAt(n - 1, side);
    const pose = [...gripPosition, 0, 0, 0, 1];
    input.set(pose, hand + a.HAND_GRIP);
    input.set(pose, hand + a.HAND_AIM);
    input.set(gripPosition.map((p, i) => (p - last[i]) * hz), hand + a.HAND_LINEAR_VEL);
    if (device === a.DEVICE_ANDROID_XR && n >= 100 && n < 140) {
      handSample(input, hand, pose, sign, n >= 110 && n < 130);
      continue;
    }
    input[hand + a.HAND_STICK_X] = 0.65 * Math.sin(t * 3 + side);
    input[hand + a.HAND_STICK_Y] = n < 80 ? -0.8 : 0.6;
    const trigger = n >= 20 && n < 100, grip = n >= 85 && n < 130;
    input[hand + a.HAND_TRIGGER] = Number(trigger);
    input[hand + a.HAND_SQUEEZE] = Number(grip);
    input[hand + a.HAND_BUTTONS] = (trigger ? a.BTN_TRIGGER : 0) | (grip ? a.BTN_SQUEEZE : 0)
      | (n === 8 && side ? a.BTN_PRIMARY : 0)
      | (side && (n === 160 || n === 170) ? a.BTN_SECONDARY : 0);
  }
  return input;
}

const wasmBytes = readFileSync('shift.wasm');
const wasmSha256 = createHash('sha256').update(wasmBytes).digest('hex');
const wasm = await compile(wasmBytes);
const frames = 180;
const profiles = {};
const labels = (prefix, test) => Object.keys(a).filter(
  (key) => key.startsWith(prefix) && key !== 'EVENT_STRIDE' && test(a[key]),
);
for (const [name, device, hz] of [['quest', a.DEVICE_QUEST, 90], ['android-xr', a.DEVICE_ANDROID_XR, 72]]) {
  const options = device === a.DEVICE_ANDROID_XR ? launch : null;
  const x = Experience.of(wasm, options);
  assert.equal(x.size.input, options?.inputWords ?? a.IN_WORDS);
  const configWords = a.CFG_WORDS + (options?.words.length ?? 0);
  assert.equal(x.booted.words.length, configWords);
  const shaders = new Set(), textures = new Set(), eventKinds = new Set();
  const peak = { instances: 0, draws: 0, triangles: 0 };
  const haptics = { left: 0, right: 0 };
  let pausedFrames = 0;
  let flags = 0;
  const fd = openSync(`${name}.bin`, 'w');
  const write = (data) => {
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    for (let at = 0; at < bytes.length;) {
      const n = writeSync(fd, bytes, at);
      assert(n > 0, 'Short trace write');
      at += n;
    }
  };
  const words = (...values) => write(Uint32Array.from(values));
  // Store exactly the uploads requested by Experience.sync, including revisions
  // of dynamic meshes. replay.c reads each record before calling the same export.
  const renderer = {
    setMesh(id, vertices, indices) {
      words(1, id, vertices.length / a.VERTEX_STRIDE, indices.length);
      write(vertices);
      write(indices);
    },
    streamMesh(id, vertices, size, indices, count) {
      renderer.setMesh(id, vertices.subarray(0, size), indices.subarray(0, count));
    },
    setMaterials(table, count) {
      words(2, count);
      write(table.subarray(0, count * a.MATERIAL_STRIDE));
      for (let i = 0; i < count * a.MATERIAL_STRIDE; i += a.MATERIAL_STRIDE) {
        shaders.add(table[i + a.MAT_SHADE]);
        flags |= table[i + a.MAT_FLAGS];
        if (table[i + a.MAT_TEXTURE]) textures.add(table[i + a.MAT_TEXTURE]);
      }
    },
  };
  try {
    words(0x33525546, frames, x.size.input, configWords); // FUR3
    if (options) words(...options.words);
    write(x.booted.words);
    for (let n = 0; n < frames; ++n) {
      const input = sample(n, device, hz, x.size.input);
      write(input);
      x.input.set(input);
      x.frame();
      const instances = x.out[a.OUT_INSTANCES], draws = x.out[a.OUT_DRAWS], events = x.out[a.OUT_EVENTS];
      assert(instances * a.INSTANCE_STRIDE <= x.inst.length && draws * a.DRAW_STRIDE <= x.draws.length
        && events * a.EVENT_STRIDE <= x.events.length, `Invalid counts on frame ${n}`);
      peak.instances = Math.max(peak.instances, instances);
      peak.draws = Math.max(peak.draws, draws);
      peak.triangles = Math.max(peak.triangles, x.out[a.OUT_TRIANGLES]);
      for (let i = 0; i < events; ++i) {
        const event = i * a.EVENT_STRIDE;
        const kind = x.events[event + a.EV_KIND];
        eventKinds.add(kind);
        if (kind === a.EVENT_HAPTIC) {
          const side = x.events[event + 1];
          assert(side <= 1, 'Invalid haptic channel');
          haptics[side ? 'right' : 'left']++;
        }
      }
      if (options) pausedFrames += Number(x.input[1088 + 75] === 1);
      write(x.out);
      write(x.inst.subarray(0, instances * a.INSTANCE_STRIDE));
      write(x.draws.subarray(0, draws * a.DRAW_STRIDE));
      write(x.events.subarray(0, events * a.EVENT_STRIDE));
      write(x.env);
      write(x.input.subarray(a.IN_HEAD, a.IN_HEAD + 7));
      write(x.input.subarray(a.IN_VIEWS, a.IN_VIEWS + 2 * a.VIEW_STRIDE));
      write(x.input.subarray(a.IN_WORDS));
      x.sync(renderer);
      words(0);
    }
    const meshes = x.out[a.OUT_MESH_COUNT], materials = x.out[a.OUT_MATERIAL_COUNT];
    assert(peak.instances > 0 && meshes > 0 && materials > 0, 'Empty scene');
    profiles[name] = {
      frames, simulatedHz: hz, configWords, inputWords: x.size.input, peak, meshes, materials,
      shaders: labels('SHADE_', (id) => shaders.has(id)),
      flags: labels('MATF_', (bit) => flags & bit),
      textures: [...textures].sort((left, right) => left - right),
      events: labels('EVENT_', (id) => eventKinds.has(id)),
      haptics, pausedFrames: options ? pausedFrames : null,
    };
    console.log(`Wasm ${name} · ${frames} frames · peak ${peak.instances} instances · ${meshes} meshes`);
  } finally {
    closeSync(fd);
    x.free();
  }
}
writeFileSync('abi-report.json', JSON.stringify({ abi: a.VERSION, wasmSha256, profiles }, null, 2) + '\n');
