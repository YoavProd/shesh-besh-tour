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
      // You own the cube on 2 and lead 98 to 111.
      xgid: 'XGID=-A-BCAAB-AAABbc-b-aac-ba--:1:1:1:00:0:0:0:0:10',
      best: 'double',
      why: 'You own the cube on 2 and lead 98 to 111, about 80% to win, so redouble: +1.05 as a take, against +0.91 for waiting.',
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
      // They own the cube on 2, redouble to 4; you trail 94 to 83.
      xgid: 'XGID=-CBAA-AACA-AA-ca--d-abbb--:1:-1:-1:D:0:0:0:0:10',
      best: 'take',
      why: 'They own the cube on 2 and redouble to 4, while you trail 94 to 83 and win about 23%. Taking hands you the cube, which lowers the take point below 25%: taking costs 0.92, passing costs 1.00.',
    },
  ],
};
