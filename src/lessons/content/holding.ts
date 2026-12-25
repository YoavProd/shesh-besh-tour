import type { Lesson } from '../types';

export const holding: Lesson = {
  id: 'holding',
  title: 'Holding: wait on an anchor',
  teaches: ['holding-game'],
  takeaway: 'Behind? Hold your anchor, build at home, and wait for your chance.',
  themes: ['holding', 'anchor'],
  concept: {
    text: "Behind in the race, running won't help. So keep an anchor in their home board and wait. They still have to bring their last checkers past it, and may leave you a shot. This is a _holding game_. While you wait, make points in your own home board, so a hit really hurts.",
    // Your anchor on 20 and your midpoint; you trail 143 to 132.
    xgid: 'XGID=-----BE-C---dC--bcbdB-----:0:0:1:00:0:0:0:0:10',
    highlight: [20, 13],
  },
  example: {
    xgid: 'XGID=-a---AE-C---dD---cbeA---A-:0:0:1:41:0:0:0:0:10',
    steps: [
      { caption: 'You need 155 steps, they need 144, so you are behind. And your two back checkers stand alone, on your 24 and 20 points.', highlight: [24, 20] },
      { caption: 'You rolled 4-1. The 4 brings them together: an anchor on your 20 point.', move: '24/20', highlight: [20] },
      { caption: 'The 1 covers the blot on your 5 point, and the golden point is yours.', move: '6/5', highlight: [5] },
      { caption: 'No roll can hit you now. Your anchor waits, and your home board is growing.', highlight: [20, 5] },
      { caption: 'You win about 50 games in 100, even though you are behind. Run with 20/16 instead of making the anchor, and it drops to 45.' },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      // 138 to 102, one anchor (20).
      xgid: 'XGID=--B-ACBA-b--aB-B--cdBab-b-:0:0:1:42:0:0:0:0:10',
      best: '7/3 5/3',
      why: "You are 36 steps behind, so stay on your anchor and use the time to build. Make your 3 point: you then own four of the six points in your home board, and no roll hits you. You win about 39 games in 100; 7/3 6/4 breaks up your 6 point and wins 35, and running with 20/16/14 wins 32.",
    },
    {
      kind: 'checker',
      // 108 to 92, one anchor (21).
      xgid: 'XGID=-B-CCAB----b-B--b-bd-B-cb-:0:0:1:45:0:0:0:0:10',
      best: '13/9 13/8',
      why: "You are 16 steps behind, so your anchor stays and your midpoint moves. Bring both checkers down together: leave one there, as 13/9/4 does, and 12 of 36 rolls hit it. You win about 37 games in 100, against 32 if you split them or run with 21/17/12.",
    },
    {
      kind: 'checker',
      // 131 to 133: the race is even, and 3-3 puts you ahead.
      xgid: 'XGID=-A-BBBB-----dD--cc-e-B----:0:0:1:33:0:0:0:0:10',
      best: '21/18/15(2)',
      why: 'Waiting is not forever. You need 131 steps and they need 133, and 3-3 puts you 14 ahead, so this is the moment to leave: both back checkers go together, all the way to your 15 point. You win about 66 games in 100, against 56 if you stop on your 18 point.',
    },
  ],
};
