import type { Lesson } from '../types';

export const cubeTakePoint: Lesson = {
  id: 'cube-take-point',
  title: 'The take point and market losers',
  themes: ['cube', 'take-point', 'market-losers'],
  concept: {
    text: 'A double puts the cube on 2. Pass and you lose 1 point; take and you play for 2, which breaks even at about 25% wins: the take point. Double while they can still take; wait until they would pass and you lose your market.',
    // You trail 88 to 80 and have been doubled.
    xgid: 'XGID=-ABABABBCA-----bbababaaba-:0:0:-1:D:0:0:0:0:10',
  },
  example: {
    xgid: 'XGID=-ABABABBCA-----bbababaaba-:0:0:-1:D:0:0:0:0:10',
    steps: [
      { caption: 'You have 88 pips to go (the total distance to bring every checker home) against their 80, and they offer a double. Take or pass?' },
      { caption: 'Pass and you lose 1 point. Take and the cube is 2: win 25% of the time and you break even, since 0.25 × 2 − 0.75 × 2 = −1, the same as passing.' },
      { caption: 'Here the engine says you win about 25%. That sits right on the take point, and owning the cube makes it a take: −0.85 on average, against −1 for passing.' },
      { caption: 'Now their side. If they had waited and rolled well, you would have had to pass and they would win just 1 point. A roll that does that is a market loser, so they double before it can happen.' },
    ],
  },
  quiz: [
    {
      kind: 'cube',
      // You trail 86 to 80 and are doubled.
      xgid: 'XGID=-ABABABBCA----ab-abbababa-:0:0:-1:D:0:0:0:0:10',
      best: 'take',
      why: 'You still win about 29% of the time, comfortably above the 25% take point. Taking costs −0.66 on average; passing costs a sure −1.',
    },
    {
      kind: 'cube',
      // You trail 96 to 80 and are doubled.
      xgid: 'XGID=-ABABABBCA----acaabaaabaa-:0:0:-1:D:0:0:0:0:10',
      best: 'pass',
      why: 'You win only about 14%, far under the 25% you need. Taking loses 1.36 points on average, passing loses 1.00.',
    },
    {
      kind: 'cube',
      // You lead 70 to 77 and are on roll with a centred cube.
      xgid: 'XGID=-ABBBBBCA------aaabbabbba-:0:0:1:00:0:0:0:0:10',
      best: 'double',
      why: 'At about 76% wins they can still take, but a good roll for you would push them past the point where they must pass. Doubling now is worth +0.87 as a take, against +0.79 for waiting.',
    },
    {
      kind: 'cube',
      // You lead 80 to 82 and are on roll with a centred cube.
      xgid: 'XGID=-ABABABBCA------cabbababa-:0:0:1:00:0:0:0:0:10',
      best: 'no double',
      why: 'A 2-pip lead wins about 64% of the time, too little to lose your market on. Waiting is worth +0.41, while doubling is only +0.32.',
    },
  ],
};
