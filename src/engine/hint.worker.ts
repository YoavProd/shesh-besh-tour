/// <reference lib="webworker" />
// Runs GNU Backgammon's 2-ply search off the main thread so the board never freezes.
import { cubeDecision, evaluate, loadNets, playEquity, playRanked, rankPlays, toGBoard } from './gnubg';
import { assembleAlts } from '../review';
import { positionKey } from './board';
import { engineBestAfter } from './luckEngine';
import { logLuck } from '../luck';

self.onmessage = (e: MessageEvent) => {
  const m = e.data;
  if (m.nets) return loadNets(m.nets);
  try {
    const result = m.luck
      ? logLuck(m.luck, engineBestAfter)
      : m.botLoss
      ? (() => {
          // The bot's play rated like yours (2-ply loss against the best); null for a forced play, which PR skips.
          if (rankPlays(m.pos, m.player, m.dice, m.cubeOwner, 0).length <= 1) return null;
          const best = rankPlays(m.pos, m.player, m.dice, m.cubeOwner, 2)[0];
          const same = positionKey(best.play.result) === positionKey(m.botLoss);
          return Math.max(0, best.equity - (same ? best.equity : playEquity(m.pos, m.player, m.dice, m.cubeOwner, m.botLoss)));
        })()
      : m.probs
      ? Array.from(evaluate(toGBoard(m.pos, m.player)))
      : m.win
      ? evaluate(toGBoard(m.pos, m.player))[0]
      : m.cube
      ? cubeDecision(m.pos, m.player, m.cubeOwner)
      : m.top
      ? (() => {
          // Top plays without a played one: use the 0-ply leader as the "played" play, the 2-ply list puts the real best first.
          const top0 = rankPlays(m.pos, m.player, m.dice, m.cubeOwner, 0);
          return assembleAlts(
            rankPlays(m.pos, m.player, m.dice, m.cubeOwner, 2).slice(0, 5),
            top0,
            playRanked(m.pos, m.player, m.dice, m.cubeOwner, top0[0].play.result),
            (r) => playRanked(m.pos, m.player, m.dice, m.cubeOwner, r.play.result),
          );
        })()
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
