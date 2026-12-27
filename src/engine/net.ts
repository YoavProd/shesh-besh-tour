/** The net evaluator: WebAssembly SIMD (net.wat) where the device has it, plain JavaScript otherwise. */
import wasm from './net.wasm';

export type Outputs = [number, number, number, number, number]; // win, win g, win bg, lose g, lose bg

export interface Net {
  nIn: number;
  nHid: number;
  betaH: number;
  betaO: number;
  hw: Float32Array; // [input][hidden]
  ow: Float32Array; // [output][hidden]
  ht: Float32Array;
  ot: Float32Array;
  /** Byte addresses of hw, ht, ow, ot in the WebAssembly memory. */
  at?: [number, number, number, number];
}

const OUT_AT = 1024;
const INPUT_AT = 1088;
const WEIGHTS_AT = 4096;

/** e[k] = exp(k/10) / 10 */
const E = Array.from({ length: 101 }, (_, k) => Math.exp(k / 10) / 10);

interface Kernel {
  memory: WebAssembly.Memory;
  run(nIn: number, nHid: number, hw: number, ht: number, ow: number, ot: number, betaH: number, betaO: number): void;
}

const bytes = Uint8Array.from(atob(wasm), (c) => c.charCodeAt(0));
let simd: Kernel | null = null;
/** Network inputs: encoders write here, then call `runNet`. A view of the WebAssembly memory when it is in use. */
export let input = new Float32Array(250);
let out = new Float32Array(8);

/** Copy the weights into the kernel. `wantSimd: false` forces the JavaScript path (tests). */
export function setupKernel(nets: Net[], wantSimd = true) {
  simd = null;
  input = new Float32Array(250);
  out = new Float32Array(8);
  if (!wantSimd || typeof WebAssembly === 'undefined' || !WebAssembly.validate(bytes)) return;
  // Synchronous compile is fine: this is a tiny module, and the engine runs in a worker.
  const k = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports as unknown as Kernel;
  const size = nets.reduce((n, x) => n + 4 * (x.hw.length + x.ht.length + x.ow.length + x.ot.length + 16), WEIGHTS_AT);
  k.memory.grow(Math.ceil(size / 65536));
  const f = new Float32Array(k.memory.buffer);
  f.set(E);
  let p = WEIGHTS_AT / 4;
  const put = (a: Float32Array) => {
    f.set(a, p);
    const at = p * 4;
    p += Math.ceil(a.length / 4) * 4;
    return at;
  };
  for (const n of nets) n.at = [put(n.hw), put(n.ht), put(n.ow), put(n.ot)];
  input = new Float32Array(k.memory.buffer, INPUT_AT, 250);
  out = new Float32Array(k.memory.buffer, OUT_AT, 8);
  simd = k;
}

export const usingSimd = () => simd !== null;

/** gnubg's piecewise-linear approximation of 1 / (1 + e^x). */
function sigmoid(x: number): number {
  const ax = Math.abs(x);
  let r = 1 / 19931.370438230298;
  if (ax < 10) {
    const x1 = 10 * ax;
    const i = Math.trunc(x1);
    r = 1 / (1 + E[i] * (10 - i + x1));
  }
  return x < 0 ? 1 - r : r;
}

const hidden = new Float32Array(128);

/** Run `net` on the current `input`. */
export function runNet(net: Net): Outputs {
  const { nHid, nIn, hw, ow, ht, ot, betaH, betaO, at } = net;
  if (simd) {
    simd.run(nIn, nHid, at![0], at![1], at![2], at![3], betaH, betaO);
    return [out[0], out[1], out[2], out[3], out[4]];
  }
  const ar = hidden;
  ar.set(ht);
  for (let i = 0; i < nIn; i++) {
    const v = input[i];
    if (v === 0) continue;
    const base = i * nHid;
    for (let j = 0; j < nHid; j++) ar[j] += hw[base + j] * v;
  }
  for (let j = 0; j < nHid; j++) ar[j] = sigmoid(-betaH * ar[j]);
  const res: Outputs = [0, 0, 0, 0, 0];
  for (let o = 0; o < 5; o++) {
    let r = ot[o];
    for (let j = 0; j < nHid; j++) r += ar[j] * ow[o * nHid + j];
    res[o] = sigmoid(-betaO * r);
  }
  return res;
}
