/**
 * Reading a photo of a board, on the phone. The photo never leaves the device: a small object detector (YOLOv5, 27 MB,
 * fetched on first use and cached) finds the checkers, the two halves of the board and the bar, and layout.ts turns that
 * into a BoardRead. See docs/scan-model.md for where the model comes from and how to improve it.
 */
import { BoardRead, startingRead } from './read';
import { CLASSES, SIZE, decode, nms, place } from './layout';

export type ScanResult = { ok: true; read: BoardRead } | { ok: false; error: string };

const MODEL = 'models/board.onnx';

type Ort = typeof import('onnxruntime-web/wasm');
let session: Promise<{ ort: Ort; s: import('onnxruntime-web').InferenceSession }> | null = null;

/** Load the runtime and the model once, the first time a photo is read. */
function load() {
  return (session ??= (async () => {
    const ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.wasmPaths = {
      mjs: new URL('../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs', import.meta.url).href,
      wasm: new URL('../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', import.meta.url).href,
    };
    ort.env.wasm.numThreads = 1; // threads need cross-origin isolation, which a static host doesn't give
    const s = await ort.InferenceSession.create(new URL(`${import.meta.env.BASE_URL}${MODEL}`, location.href).href, { executionProviders: ['wasm'] });
    return { ort, s };
  })().catch((e) => {
    session = null; // let the next photo try again
    throw e;
  }));
}

/** The photo drawn into the model's square (the long side fits, grey around it), as a 0 to 1 float tensor, and how that maps back. */
async function prepare(file: Blob) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(SIZE / bmp.width, SIZE / bmp.height);
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const padX = Math.floor((SIZE - w) / 2);
  const padY = Math.floor((SIZE - h) / 2);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = 'rgb(114,114,114)';
  g.fillRect(0, 0, SIZE, SIZE);
  g.drawImage(bmp, padX, padY, w, h);
  bmp.close();
  const px = g.getImageData(0, 0, SIZE, SIZE).data;
  const plane = SIZE * SIZE;
  const data = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    data[i] = px[i * 4] / 255;
    data[plane + i] = px[i * 4 + 1] / 255;
    data[2 * plane + i] = px[i * 4 + 2] / 255;
  }
  return { data, scale, padX, padY };
}

/** Read the board in the photo. Never throws: the screen shows `error` and offers to set the board up by hand. */
export async function readBoard(file: File): Promise<ScanResult> {
  // Development only: ?scan=demo skips the model and returns the starting position with a couple of checkers moved.
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('scan') === 'demo') {
    await new Promise((r) => setTimeout(r, 900));
    const r = startingRead();
    r.bottom[4] = 2;
    r.bottom[7] = 1;
    r.confidence = 'medium';
    r.note = 'Demo read: the model was not used.';
    return { ok: true, read: r };
  }
  try {
    const { data, scale, padX, padY } = await prepare(file);
    const { ort, s } = await load();
    const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', data, [1, 3, SIZE, SIZE]) });
    const rows = out[s.outputNames[0]].data as Float32Array;
    if (rows.length % (5 + CLASSES)) return { ok: false, error: "That model output wasn't what we expected." };
    return place(nms(decode(rows, scale, padX, padY)));
  } catch (e) {
    console.error('scan: reading the photo failed', e);
    return { ok: false, error: "Couldn't read that photo. Check your connection (the reader downloads once) or set the board up by hand." };
  }
}
