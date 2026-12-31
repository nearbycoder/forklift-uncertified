// One fixed sun map shared by the desktop views. It covers room zero, or the smaller showroom
// stage when the world has no room. None of its resources are needed by the headset.
import * as abi from '../abi.js';
import { BLOCK_SHADOW, KEY_BLEND, KEY_CUT, KEY_MORPH, KEY_ROUND, KEY_TUBE, shadeOf } from './shaders.js';

const INSTANCE = abi.INSTANCE_STRIDE;
const SAVED = ['input', 'out', 'env', 'draws', 'events'];

// A world may give us a second, uncropped list of instances. A secondary Blood view writes into
// the same buffers as the player, so preserve the main pass, even if Wasm grows its memory.
function saveFrame(x) {
  const copy = { inst: new Float32Array(x.inst.length) };
  for (const name of SAVED) copy[name] = new x[name].constructor(x[name].length);
  return copy;
}

// Local dimensions distinguish the solid uprights (whose origin is on the ground) from the
// little holes painted on them. Cache by index array, which Mesh replaces on each upload.
function dimensions(position) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < position.length; i += 3) {
    x0 = Math.min(x0, position[i]);     x1 = Math.max(x1, position[i]);
    y0 = Math.min(y0, position[i + 1]); y1 = Math.max(y1, position[i + 1]);
    z0 = Math.min(z0, position[i + 2]); z1 = Math.max(z1, position[i + 2]);
  }
  return [x1 - x0, y1 - y0, z1 - z0];
}

// World Y span of a rotated box. A long pipe on the roof can have a very large *local* Y,
// while the centre of a shipment at full lift can rise above the truss clearance.
function verticalSpan(inst, i, dx, dy, dz) {
  const at = i + abi.INST_ROT;
  const x = inst[at], y = inst[at + 1], z = inst[at + 2], w = inst[at + 3];
  return Math.abs(2 * (x * y + z * w)) * dx + Math.abs(1 - 2 * (x * x + z * z)) * dy
    + Math.abs(2 * (y * z - x * w)) * dz;
}

export class ShadowMap {
  #bounds = new WeakMap();
  #saved = null;
  #params = new Float32Array(12);
  #source = null;
  #time = -1;
  #width = 0;
  #height = 0;

  constructor(gl) {
    this.gl = gl;
    this.limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.matrix = gl.createBuffer();
    this.fbo = gl.createFramebuffer();
    this.depth = null;
  }

  free() {
    const { gl } = this;
    gl.deleteFramebuffer(this.fbo);
    gl.deleteTexture(this.depth);
    gl.deleteBuffer(this.matrix);
  }

  #allocate(width, height) {
    if (width === this.#width && height === this.#height) return true;
    const { gl } = this;
    gl.deleteTexture(this.depth);
    this.depth = gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.#width = width;
    this.#height = height;
    return complete;
  }

  prepare(x, size, renderer, all) {
    const { env } = x;
    const room = abi.ENV_ROOMS, sun = abi.ENV_SUN_DIR;
    const hall = env[room + 4] > 0 && env[room + 6] > 0;
    this.cx = hall ? env[room] : 0;
    this.cz = hall ? env[room + 2] : 0;
    this.hx = hall ? env[room + 4] : 4.5;
    this.hz = hall ? env[room + 6] : 4.5;
    this.floor = hall ? env[room + 1] - env[room + 5] : 0;
    // Let light enter under the roof and trusses. The floor already has their skylights baked in.
    this.ceiling = hall ? env[room + 1] + env[room + 5] - 2.2 : 7.8;
    // Include the projection of both the ceiling and the floor. Fitting just the footprint would
    // cut shadows off halfway up the last rack or the wall behind it.
    const sx = env[sun] / env[sun + 1], sz = env[sun + 2] / env[sun + 1];
    const height = hall ? env[room + 5] * 2 : 0;
    const dx = this.hx * 2 + Math.abs(sx) * height + 1;
    const dz = this.hz * 2 + Math.abs(sz) * height + 1;
    const resolution = Math.min(size, this.limit, hall ? Infinity : 1536);
    const scale = resolution / Math.max(dx, dz);
    if (!this.#allocate(Math.round(dx * scale), Math.round(dz * scale))) return false;

    const p = this.#params;
    p[0] = this.cx - (this.floor + height * 0.5) * sx;
    p[1] = this.cz - (this.floor + height * 0.5) * sz;
    p[2] = 1 / dx;
    p[3] = 1 / dz;
    p[4] = sx;
    p[5] = sz;
    p[6] = this.ceiling + 3;
    p[7] = 1 / (p[6] - this.floor + 1);
    p[8] = 1 / this.#width;
    p[9] = 1 / this.#height;
    p[10] = 0.0015 * p[7];
    p[11] = Math.min(1, 0.22 + 0.5 * env[abi.ENV_SUN_COLOR]);

    if (!this.inst || this.inst.length !== x.inst.length) this.inst = new Float32Array(x.inst.length);
    if (!this.draws || this.draws.length !== x.draws.length) this.draws = new Uint32Array(x.draws.length);
    if (all && x.out[abi.OUT_CULLED] > 0) {
      const saved = this.#saved ??= saveFrame(x);
      const used = x.out[abi.OUT_INSTANCES] * INSTANCE;
      for (const name of SAVED) saved[name].set(x[name]);
      saved.inst.set(x.inst.subarray(0, used));
      try {
        all();
        this.#pack(x, renderer);
      } finally {
        for (const name of SAVED) x[name].set(saved[name]);
        x.inst.set(saved.inst.subarray(0, used));
      }
    } else this.#pack(x, renderer);
    this.#source = x;
    this.#time = x.input[abi.IN_TIME];
    return true;
  }

  // Reuse each mesh's normal VAO. Keep one draw per batch, dropping screens, markings, glass,
  // distant scenery behind the walls and details too small to make a stable silhouette.
  #pack(x, { meshes, keys, flags }) {
    const { draws, inst, out } = x;
    let total = 0, groups = 0;
    for (let d = 0; d < out[abi.OUT_DRAWS] * abi.DRAW_STRIDE; d += abi.DRAW_STRIDE) {
      const material = draws[d + abi.DRAW_MATERIAL], key = keys[material];
      if (shadeOf(key) !== abi.SHADE_LIT || key & (KEY_BLEND | KEY_CUT | KEY_MORPH | KEY_TUBE)
          || flags[material] & abi.MATF_NO_DEPTH_WRITE) continue;
      const id = draws[d + abi.DRAW_MESH], mesh = meshes[id];
      if (!mesh?.position || !mesh.count) continue;
      let box = this.#bounds.get(mesh.index);
      if (!box) this.#bounds.set(mesh.index, box = dimensions(mesh.position));
      if (!box[0] || !box[1] || !box[2]) continue;
      const first = draws[d + abi.DRAW_FIRST] * INSTANCE;
      const end = first + draws[d + abi.DRAW_COUNT] * INSTANCE;
      const start = total;
      for (let i = first; i < end; i += INSTANCE) {
        const y = inst[i + 1];
        if (y < this.floor - 0.01 || Math.abs(inst[i] - this.cx) > this.hx - 0.22
            || Math.abs(inst[i + 2] - this.cz) > this.hz - 0.22) continue;
        const s = i + abi.INST_SCALE;
        const dx = Math.abs(inst[s]) * box[0], dy = Math.abs(inst[s + 1]) * box[1], dz = Math.abs(inst[s + 2]) * box[2];
        if (dx * dy + dy * dz + dz * dx < 0.007 || Math.max(dx, dy, dz) < 0.084) continue;
        if (y > this.ceiling && y - verticalSpan(inst, i, dx, dy, dz) * 0.5 > this.ceiling) continue;
        const at = total * INSTANCE;
        for (let k = 0; k < abi.INST_PARAM; k++) this.inst[at + k] = inst[i + k];
        this.inst[at + abi.INST_PARAM] = key & KEY_ROUND ? inst[i + abi.INST_PARAM] : 0;
        total++;
      }
      if (start === total) continue;
      this.draws[groups++] = id;
      this.draws[groups++] = start;
      this.draws[groups++] = total - start;
    }
    this.instances = total;
    this.groups = groups;
  }

  begin(program) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.#width, this.#height);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    gl.depthRange(0, 1);
    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.8, 2);
    gl.useProgram(program);
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.matrix);
    gl.bufferData(gl.UNIFORM_BUFFER, this.#params, gl.DYNAMIC_DRAW);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, BLOCK_SHADOW, this.matrix);
  }

  end() {
    const { gl } = this;
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  matches(x) {
    return this.#source === x && this.#time === x.input[abi.IN_TIME];
  }

  bind() {
    const { gl } = this;
    gl.bindBufferBase(gl.UNIFORM_BUFFER, BLOCK_SHADOW, this.matrix);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.activeTexture(gl.TEXTURE0);
  }
}
