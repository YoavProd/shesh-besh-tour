/// <reference lib="webworker" />
// Runs GNU Backgammon's 2-ply search off the main thread so the board never freezes.
import { loadNets, rankPlays } from './gnubg';

self.onmessage = (e: MessageEvent) => {
  const m = e.data;
  if (m.nets) return loadNets(m.nets);
  try {
    postMessage({ id: m.id, best: rankPlays(m.pos, m.player, m.dice, m.cubeOwner, 2)[0] });
  } catch (err) {
    postMessage({ id: m.id, error: String(err) });
  }
};
