import type { Lesson } from '../types';

export const firstRoll: Lesson = {
  id: 'first-roll',
  title: 'Your first roll: making points',
  teaches: ['make-point', 'blot', 'back-checker'],
  takeaway: 'First look for a new point. If there is none, prepare one, or run.',
  themes: ['opening', 'making points'],
  concept: {
    text: "Your first roll sets up the game. The best thing it can do is _make a point_: put two of your checkers together, so your opponent can't land there. A checker left alone is a _blot_, and it can be hit. So look for a roll that brings two checkers to the same place.",
    xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:00:0:0:0:0:10',
    highlight: [8, 6],
  },
  example: {
    xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:42:0:0:0:0:10',
    steps: [
      { caption: 'You start with 4-2. Can two checkers land on the same point?', highlight: [8, 6] },
      { caption: 'The 4 brings a checker from your 8 point to your 4 point.', move: '8/4', highlight: [4] },
      { caption: 'The 2 moves one from your 6 point to join it. You have made your 4 point.', move: '6/4', highlight: [4] },
      { caption: 'It stands in the way of their two _back checkers_, the ones that start deep in your home board and have the longest trip.', highlight: [4, 1] },
      { caption: 'You win about 54 games in 100 from here. The next best way to play 4-2 wins about 50.' },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:61:0:0:0:0:10',
      best: '13/7 8/7',
      why: 'The 6 and the 1 meet on your 7 point. Now you own your 8, 7 and 6 points side by side, and their back checkers will struggle to get past. You win about 53 games in 100, against 50 for the next best play.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:53:0:0:0:0:10',
      best: '8/3 6/3',
      why: 'The 5 and the 3 meet on your 3 point. It is deeper than you would like, but a home point is yours to keep, and 0 of 36 rolls hit you. You win about 52 games in 100; bringing a checker down and moving a back checker up wins 51.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:65:0:0:0:0:10',
      best: '24/18/13',
      why: 'A 6-5 makes no new point, but it does something else well: it brings one back checker all the way to your 13 point, where your others keep it safe. That is the hardest trip on the board, done in one roll, and well worth leaving the other one alone for now. You win about 53 games in 100, against 51 if you stop halfway.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:52:0:0:0:0:10',
      best: '13/8 24/22',
      why: 'No new point here, so prepare one: the 5 brings a fresh checker to your 8 point. With the 2, move a back checker up, or bring another down to your 11 point: both are fine. You win about 50 games in 100, against 49 for 13/8 6/4, where a hit in your home board costs you more steps, and 48 for 13/8/6.',
    },
  ],
};
