/// <reference lib="webworker" />
// Runs GNU Backgammon's 2-ply search off the main thread so the board never freezes.
// See pool.ts for how several of these share one search.
import { loadNets } from './gnubg';
import { work } from './pool';

self.onmessage = (e: MessageEvent) => {
  const m = e.data;
  if (m.nets) return loadNets(m.nets);
  postMessage(work(m));
};
