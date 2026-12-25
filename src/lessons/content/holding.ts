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
      // Two anchors (21 and 23); 83 steps behind.
      xgid: 'XGID=--B-ACBB-A------b--bcBeBc-:0:0:1:42:0:0:0:0:10',
      best: '7/3 5/3',
      why: 'You are far behind, so keep both anchors and use the time to build. Your 3 point is one more home point they would have to get past after a hit. You win about 44 games in 100; running with 21/17/15 gives up an anchor, leaves 27 shots, and wins 32.',
    },
    {
      kind: 'checker',
      // Two anchors (20 and 22) against their home board; 91 steps behind.
      xgid: 'XGID=---BBBB------C--bb-cBbBbd-:0:0:1:46:0:0:0:0:10',
      best: '13/9 13/7',
      why: 'Four home points and two anchors: just what you want while you wait. Use your midpoint checkers for the roll, and nothing good breaks up. You win about 54 games in 100, against 45 if you break your 6 point and 39 if you run with a back checker.',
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
