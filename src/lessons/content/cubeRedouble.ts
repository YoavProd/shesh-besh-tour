import type { Lesson } from '../types';

export const cubeRedouble: Lesson = {
  id: 'cube-redouble',
  title: 'Owning the cube',
  teaches: ['own-cube', 'redouble'],
  takeaway: 'The cube is worth keeping. Redouble a little later than you double.',
  themes: ['cube', 'redouble', 'cube-ownership'],
  concept: {
    text: 'Take a double and the cube moves to your side. Now you _own the cube_: only you can double next. When you do, it is a _redouble_, and the game goes from 2 points to 4. But then the cube moves to their side. So hold on to it a little longer than you would before a first double.',
    // You own the cube on 2 and lead 80 to 88.
    xgid: 'XGID=-ABABABBCA-----bbababaaba-:1:1:1:00:0:0:0:0:10',
  },
  example: {
    xgid: 'XGID=-ABABABBCA-----bbababaaba-:1:1:1:00:0:0:0:0:10',
    steps: [
      { caption: 'They doubled earlier and you took. The cube says 2 and sits on your side, so only you can use it.' },
      { caption: 'Now you lead the race, 80 to 88, and win about 75 games in 100.' },
      { caption: 'Redouble to 4. They win about 1 game in 4, just enough to take, and you play for twice as much with the better chances.' },
      { caption: "With a smaller lead you would wait. While you own the cube they can't double you, so give it up only for a good reason." },
    ],
  },
  quiz: [
    {
      kind: 'cube',
      // You own the cube on 2 and lead 98 to 111.
      xgid: 'XGID=-A-BCAAB-AAABbc-b-aac-ba--:1:1:1:00:0:0:0:0:10',
      best: 'double',
      why: 'You lead 98 to 111 and win about 80 games in 100, so redouble. They win only 20 in 100, less than the 1 in 4 they need, and should pass.',
    },
    {
      kind: 'cube',
      // You own the cube on 2 and lead 70 to 72.
      xgid: 'XGID=-ABBBBBCA--------adbabbba-:1:1:1:00:0:0:0:0:10',
      best: 'no double',
      why: "You lead by just 2 steps, 70 to 72, and win about 69 games in 100. That is good, but not enough to hand over the cube. Wait: they can't double you while you own it.",
    },
    {
      kind: 'cube',
      // They own the cube on 2, redouble to 4; you trail 76 to 70.
      xgid: 'XGID=-ABBBBBCA------a-bbbabbba-:1:-1:-1:D:0:0:0:0:10',
      best: 'take',
      why: 'You are 6 steps behind, 76 to 70, but still win about 26 games in 100. That is just over 1 in 4. Take, and the cube is yours at 4.',
    },
    {
      kind: 'cube',
      // They own the cube on 2, redouble to 4; you trail 94 to 83.
      xgid: 'XGID=-CBAA-AACA-AA-ca--d-abbb--:1:-1:-1:D:0:0:0:0:10',
      best: 'take',
      why: 'You are 11 steps behind, 94 to 83, and win about 23 games in 100. That looks too few, but the cube comes to your side, and using it later makes up for the missing wins. Take.',
    },
  ],
};
