import type { Lesson } from '../types';

export const blitz: Lesson = {
  id: 'blitz',
  title: 'The blitz: attack while they are on the bar',
  teaches: ['blitz', 'closed-board'],
  takeaway: 'While they are on the bar, hit again and make home points.',
  themes: ['blitz', 'attack', 'home-board'],
  concept: {
    text: 'When a checker of theirs is on the bar, nothing else of theirs can move until it comes in. That is your moment. Hit again if you can, and make points in your home board to keep them out. This is a _blitz_. Its dream ending is a _closed board_: all six home points yours, so nothing can come in.',
    xgid: 'XGID=aa---BD-C---eD---c-e----B-:0:0:1:00:0:0:0:0:10',
    highlight: [6, 5],
  },
  example: {
    // They have a checker on the bar; you roll 1-1.
    xgid: 'XGID=aa---BD-C---eD---c-e----B-:0:0:1:11:0:0:0:0:10',
    steps: [
      { caption: 'They have a checker on the bar, and you own your 6 and 5 points. You rolled 1-1, so you play four 1s.', highlight: [6, 5] },
      { caption: 'Move one checker from your 6 point to your 5 point...', move: '6/5', highlight: [5] },
      { caption: '...and on to your 4 point.', move: '5/4', highlight: [4] },
      { caption: 'Do the same with a second checker.', move: '6/5', highlight: [5] },
      { caption: "Now you own your 6, 5 and 4 points, and 9 of their 36 rolls can't come in at all. You win about 67 games in 100; other plays win 62 at most.", move: '5/4', highlight: [6, 5, 4] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=aba---E-C---eE---c-c----B-:0:0:1:64:0:0:0:0:10',
      best: '8/2* 6/2',
      why: "Hit on your 2 point and put two checkers there, so they can't hit back. You win about 58 games in 100, and 26 of those are gammons. A quiet play like 24/18 13/9 wins 56, with 21 gammons.",
    },
    {
      kind: 'checker',
      xgid: 'XGID=ab----EaC---eE---c-c----B-:0:0:1:64:0:0:0:0:10',
      best: '13/7* 13/9',
      why: 'They already have a checker on the bar, so hit a second one on your bar point. Bring a builder down too, ready to cover it. You win about 60 games in 100, 26 of them gammons, and only 2 of 36 rolls hit you back.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=ab----E-C---eE---cac----B-:0:0:1:63:0:0:0:0:10',
      best: '24/18* 13/10',
      why: 'Your back checker reaches their blot on your 18 point with the 6. That puts two of their checkers on the bar, so you have time to bring a builder down with the 3. You win about 59 games in 100, and just 3 of 36 rolls hit you.',
    },
  ],
};
