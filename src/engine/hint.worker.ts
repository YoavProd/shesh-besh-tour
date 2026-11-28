/// <reference lib="webworker" />
// Runs GNU Backgammon's 2-ply search off the main thread so the board never freezes.
import { cubeDecision, loadNets, playEquity, playRanked, rankPlays } from './gnubg';
import { assembleAlts } from '../review';

self.onmessage = (e: MessageEvent) => {
  const m = e.data;
  if (m.nets) return loadNets(m.nets);
  try {
    const result = m.cube
      ? cubeDecision(m.pos, m.player, m.cubeOwner)
      : m.alts
      ? assembleAlts(
          rankPlays(m.pos, m.player, m.dice, m.cubeOwner, 2).slice(0, 5),
          rankPlays(m.pos, m.player, m.dice, m.cubeOwner, 0),
          playRanked(m.pos, m.player, m.dice, m.cubeOwner, m.alts),
          (r) => playRanked(m.pos, m.player, m.dice, m.cubeOwner, r.play.result),
        )
      : m.played
      ? playEquity(m.pos, m.player, m.dice, m.cubeOwner, m.played)
      : rankPlays(m.pos, m.player, m.dice, m.cubeOwner, 2)[0];
    postMessage({ id: m.id, result });
  } catch (err) {
    postMessage({ id: m.id, error: String(err) });
  }
};
