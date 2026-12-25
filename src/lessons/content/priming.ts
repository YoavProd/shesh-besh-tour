import type { Lesson } from '../types';

export const priming: Lesson = {
  id: 'priming',
  title: 'Priming: build a wall',
  teaches: ['prime', 'spare'],
  takeaway: 'Build your points side by side. A wall beats scattered points.',
  themes: ['priming', 'points', 'blocking'],
  concept: {
    text: "Points next to each other make a wall, called a _prime_. Four or five in a row are very hard to get over, and six in a row can't be jumped by any roll. So build your points side by side, in front of their back checkers, and keep those checkers stuck behind them.",
    xgid: 'XGID=--a-BBB-CA--cC---bbc--bBb-:0:0:1:00:0:0:0:0:10',
    highlight: [8, 6, 5, 4],
  },
  example: {
    // The opening 3-1 from the starting position.
    xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:31:0:0:0:0:10',
    steps: [
      { caption: 'This is the start of the game, and you rolled 3-1. You own your 8 and 6 points. Which new point would help them most?', highlight: [8, 6] },
      { caption: 'The 3 goes from your 8 point to your 5 point.', move: '8/5', highlight: [5] },
      { caption: 'The 1 comes from your 6 point and joins it. You have made your golden point.', move: '6/5', highlight: [5] },
      { caption: 'Your 8, 6 and 5 points now stand in the way of their two back checkers. You win about 55 games in 100; quieter plays win about 50.', highlight: [6, 5] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-a-a-BDaC--AbC---c-bBcb---:0:0:1:16:0:0:0:0:10',
      best: '8/7* 13/7',
      why: 'Hit on your bar point and cover it in the same move. Now your 8, 7, 6 and 5 points form a wall of four, with one more of their checkers stuck behind it. You win about 71 games in 100, against 63 for hitting and moving on to your 6 point.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=---b-aECD--AbB---a-bbbab--:0:0:1:61:0:0:0:0:10',
      best: '11/5* 6/5',
      why: 'Hit on your golden point and put two checkers there. That gives you four points in a row, from 8 down to 5, with their checker on the bar. You win about 77 games in 100; walking by with 11/4 wins 59.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=--a-BBB-CA--cC---bbc--bBb-:0:0:1:12:0:0:0:0:10',
      best: '8/7 9/7',
      why: 'You own your 4, 5, 6 and 8 points, with one hole on your bar point. Fill it and you have five in a row. You win about 68 games in 100, against 59 if only one checker goes there.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=---b--ECC---dC---babb--Ab-:0:0:1:65:0:0:0:0:10',
      best: '13/7 23/18*',
      why: 'Hit their blot and it has to start again behind your wall of three. Use the 6 to add a _spare_, an extra checker, to your bar point. Play it from inside the wall instead (7/1), and you drop from about 63 wins in 100 to 57.',
    },
  ],
};
