import type { Lesson } from '../types';

export const priming: Lesson = {
  id: 'priming',
  title: 'Priming: building a wall',
  themes: ['priming', 'points', 'blocking'],
  concept: {
    text: 'A prime is six made points in a row: checkers behind it cannot escape. Even four or five in a row make escaping hard. Make points next to each other, and trap or hit the checkers stuck behind your wall.',
    xgid: 'XGID=--a-BBB-CA--cC---bbc--bBb-:0:0:1:00:0:0:0:0:10',
    highlight: [8, 6, 5, 4],
  },
  example: {
    // The opening 3-1 from the starting position.
    xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:31:0:0:0:0:10',
    steps: [
      { caption: 'The classic start: you hold your 8 and 6 points. A roll of 3-1 can add your 5 point right next to the 6 point.', highlight: [8, 6] },
      { caption: 'The 3 brings a checker from the 8 point to the 5 point.', move: '8/5', highlight: [5] },
      { caption: 'The 1 brings another from the 6 point. Two checkers make your 5 point.', move: '6/5', highlight: [5] },
      { caption: 'You now hold the 6 and 5 points side by side. Each point you add next to them narrows the way out for their back checkers. The engine rates 8/5 6/5 at +0.22, against −0.01 for 13/10 24/23.', highlight: [6, 5] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-a-a-BDaC--AbC---c-bBcb---:0:0:1:16:0:0:0:0:10',
      best: '8/7* 13/7',
      why: 'Hitting on your 7 point and covering it puts 8, 7, 6 and 5 in a row: a four-point wall that also sends a checker back. It scores +0.80, against +0.53 for 13/7*/6.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=---b-aECD--AbB---a-bbbab--:0:0:1:61:0:0:0:0:10',
      best: '11/5* 6/5',
      why: 'Making your 5 point on top of their blot gives you 8, 7, 6 and 5 in a row and hits. It scores +0.85, against +0.20 for just running 11/4.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=--a-BBB-CA--cC---bbc--bBb-:0:0:1:12:0:0:0:0:10',
      best: '8/7 9/7',
      why: 'Making your 7 point completes five points in a row, from 8 down to 4. It scores +0.62, against +0.27 for 8/7 13/11, which leaves the wall one point short.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=---b--ECC---dC---babb--Ab-:0:0:1:65:0:0:0:0:10',
      best: '13/7 23/18*',
      why: 'Their checker on your 18 point must pass your 6, 7 and 8 points, so hit it from your 23 point. The 6 adds a spare to your 7 point: 13/7 23/18* scores +0.40 at 2-ply, while 7/1 23/18*, which sends a wall checker home to your 1 point, is +0.17 at 0-ply.',
    },
  ],
};
