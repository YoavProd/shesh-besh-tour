import type { Lesson } from '../types';

export const cubeDoubling: Lesson = {
  id: 'cube-doubling',
  title: 'When to double',
  themes: ['cube', 'doubling', 'market-losers'],
  concept: {
    text: 'Double when you are a strong favourite and the position is volatile: a good roll would win your market. Quiet positions need about 70% to win; wild ones, like a blitz, can double sooner. Too strong? Play on for the gammon.',
    xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:00:0:0:0:0:10',
  },
  example: {
    // Two of their checkers are on the bar; the cube is in the middle.
    xgid: 'XGID=b----BD-C---eD---c-e----B-:0:0:1:00:0:0:0:0:10',
    steps: [
      { caption: 'You hold two home points and two of their checkers are on the bar. The cube is in the middle. Double, or wait?' },
      { caption: 'The engine says you win about 68% of games, with extra gammon chances, and the position can swing fast.' },
      { caption: 'They can still take: they win about 32%, above the 25% take point. So a double is not a pass-out yet.' },
      { caption: 'Why not wait? A good roll next turn closes more points, and they would have to pass: that roll is a market loser. Doubling now is worth +0.98 as a take, against +0.86 for waiting.' },
    ],
  },
  quiz: [
    {
      kind: 'cube',
      // The opening position.
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:00:0:0:0:0:10',
      best: 'no double',
      why: 'An even game (52% to win) is nowhere near the double zone. Keeping the cube is worth +0.11, while a double as a take is worth −0.17.',
    },
    {
      kind: 'cube',
      // Four home points made and a checker on the bar.
      xgid: 'XGID=aa--ABD-B---eD---c-e----B-:0:0:1:00:0:0:0:0:10',
      best: 'double',
      why: 'With a strong attack and a checker on the bar you win about 66%, and the game swings fast: a good roll would lose your market. A double is worth +0.90 as a take, against +0.81 for waiting.',
    },
    {
      kind: 'cube',
      // A quiet holding position.
      xgid: 'XGID=-a--ABBBB---eDa--c-e----B-:0:0:1:00:0:0:0:0:10',
      best: 'no double',
      why: 'A quiet 61% lead is not enough: not much can change next turn, so keep the cube. Waiting is worth +0.48, doubling only +0.39.',
    },
    {
      kind: 'cube',
      // A crushing attack.
      xgid: 'XGID=aa-ABBC-B---eC---c-e----B-:0:0:1:00:0:0:0:0:10',
      best: 'no double',
      why: 'At 75% with many gammons you are too good to double: playing on is worth +1.09, but a double only wins 1.00 if they pass.',
    },
  ],
};
