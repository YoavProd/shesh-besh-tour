import type { Lesson } from '../types';

export const cubeRedouble: Lesson = {
  id: 'cube-redouble',
  title: 'Owning the cube: redoubles',
  themes: ['cube', 'redouble', 'cube-ownership'],
  concept: {
    text: 'Whoever takes a double owns the cube, and only they can redouble. Owning it is valuable, so redouble a little later than you would double. For the taker, owning the cube also makes taking a bit easier.',
    // You own the cube on 2 and lead 80 to 88.
    xgid: 'XGID=-ABABABBCA-----bbababaaba-:1:1:1:00:0:0:0:0:10',
  },
  example: {
    xgid: 'XGID=-ABABABBCA-----bbababaaba-:1:1:1:00:0:0:0:0:10',
    steps: [
      { caption: 'You doubled earlier and they took. The cube is on 2 and sits on your side: only you can redouble.' },
      { caption: 'Now you lead 80 to 88 and are on roll: about 75% to win in a race.' },
      { caption: 'A redouble to 4 is right, and they can still take. Redoubling is worth +0.85 as a take, against +0.80 for waiting.' },
      { caption: 'Because you own the cube, you could also wait without fear: they cannot double you. That is why you redouble a little later than a first double.' },
    ],
  },
  quiz: [
    {
      kind: 'cube',
      // You own the cube on 2 and lead 90 to 100.
      xgid: 'XGID=-ABAABABAABAaa-baabaaabaa-:1:1:1:00:0:0:0:0:10',
      best: 'double',
      why: 'A 10-pip lead in a 90-pip race is about 78% for you, and they can still take, so redouble: +0.95 as a take, against +0.86 for waiting.',
    },
    {
      kind: 'cube',
      // You own the cube on 2 and lead 70 to 72.
      xgid: 'XGID=-ABBBBBCA--------adbabbba-:1:1:1:00:0:0:0:0:10',
      best: 'no double',
      why: 'A 2-pip lead (70 to 72) is only 69%, and you hold the cube, so there is no hurry. Waiting is worth +0.62, redoubling only +0.55.',
    },
    {
      kind: 'cube',
      // They own the cube on 2, redouble to 4; you trail 76 to 70.
      xgid: 'XGID=-ABBBBBCA------a-bbbabbba-:1:-1:-1:D:0:0:0:0:10',
      best: 'take',
      why: 'You trail 76 to 70 but still win about 26%, just above the take point, and you will own the cube. Taking costs 0.80; passing costs 1.00.',
    },
    {
      kind: 'cube',
      // They own the cube on 2, redouble to 4; you trail 92 to 80.
      xgid: 'XGID=-ABABABBCA---aaaaababaaba-:1:-1:-1:D:0:0:0:0:10',
      best: 'pass',
      why: 'You trail 92 to 80, a 15% deficit, and win only about 19%. Taking costs 1.13 points on average; passing costs 1.00.',
    },
  ],
};
