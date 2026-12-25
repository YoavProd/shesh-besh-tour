import type { Lesson } from '../types';

export const cubeTakePoint: Lesson = {
  id: 'cube-take-point',
  title: 'Take or pass?',
  teaches: ['take-point'],
  takeaway: 'Take if you can win at least 1 game in 4.',
  themes: ['cube', 'take-point', 'market-losers'],
  concept: {
    text: 'They double. Pass, and you lose 1 point for sure. Take, and you play for 2, with the cube on your side. You need to win about 1 game in 4 to take: that is your _take point_. In a race, you can take until you are about 12 steps behind for every 100 they need.',
    // You trail 88 to 80 and have been doubled.
    xgid: 'XGID=-ABABABBCA-----bbababaaba-:0:0:-1:D:0:0:0:0:10',
  },
  example: {
    xgid: 'XGID=-ABABABBCA-----bbababaaba-:0:0:-1:D:0:0:0:0:10',
    steps: [
      { caption: 'You need 88 steps to get home and they need 80. They offer you a double. Take or pass?' },
      { caption: 'Picture 4 games like this one. Pass them all and you lose 4 points. Take them all and win just one: you win 2, lose 6, and end up 4 down. It is the same!' },
      { caption: 'So 1 win in 4 is the line. Here you win about 25 games in 100, right on it. You also get the cube, and only you can use it next, so take.' },
      { caption: 'Why did they double now? If they had waited and rolled well, you would have passed, and they would have won just 1 point. They would have lost their market.' },
    ],
  },
  quiz: [
    {
      kind: 'cube',
      // You trail 86 to 80 and are doubled.
      xgid: 'XGID=-ABABABBCA----ab-abbababa-:0:0:-1:D:0:0:0:0:10',
      best: 'take',
      why: 'You are 6 steps behind, 86 to 80, and still win about 29 games in 100. That is more than the 25 you need, so take.',
    },
    {
      kind: 'cube',
      // You trail 96 to 80 and are doubled.
      xgid: 'XGID=-ABABABBCA----acaabaaabaa-:0:0:-1:D:0:0:0:0:10',
      best: 'pass',
      why: 'You are 16 steps behind, 96 to 80, and win only about 14 games in 100. That is far below the 25 you need. Pass, lose 1 point, and start a new game.',
    },
    {
      kind: 'cube',
      // You lead 70 to 77 and are on roll with a centred cube.
      xgid: 'XGID=-ABBBBBCA------aaabbabbba-:0:0:1:00:0:0:0:0:10',
      best: 'double',
      why: 'You lead 70 to 77 and win about 76 games in 100. They can still just take, but after one good roll of yours they would pass. Double now, before you lose your market.',
    },
    {
      kind: 'cube',
      // You lead 80 to 82 and are on roll with a centred cube.
      xgid: 'XGID=-ABABABBCA------cabbababa-:0:0:1:00:0:0:0:0:10',
      best: 'no double',
      why: 'You lead by only 2 steps, 80 to 82, and win about 64 games in 100. That is not enough yet. Keep the cube in the middle and wait.',
    },
  ],
};
