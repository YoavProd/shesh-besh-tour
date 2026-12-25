import type { Lesson } from '../types';

export const openingReplies: Lesson = {
  id: 'opening-replies',
  title: 'Replying to the opening roll',
  teaches: ['blot', 'back-checker', 'make-point', 'bar-point', 'golden-point', 'loose-hit'],
  takeaway: 'Hit and make a point if you can. If not, do one of them.',
  themes: ['opening', 'hitting', 'replies'],
  concept: {
    text: "A checker alone on its point is a _blot_. Hit it and it goes to the bar and starts its trip again. The best replies hit and also _make a point_: two of your checkers land together, so nothing can hit you back. When you can't do both, look for a good hit, or a useful point.",
    // They opened 4-5 (24/20 13/8): the blot sits on your 5 point.
    xgid: 'XGID=-a---aE-C---dE---d-e----B-:0:0:1:00:0:0:0:0:10',
    highlight: [5],
  },
  example: {
    // They opened 6-3 (24/18 13/10); you roll 6-1.
    xgid: 'XGID=-a----EaC---dE-a-c-e----B-:0:0:1:61:0:0:0:0:10',
    steps: [
      { caption: 'They opened with 6-3 and moved one of their _back checkers_, the two that start in your home board, to your 7 point. That spot, right next to the bar, is called your _bar point_. Their checker is alone there: a blot.', highlight: [7] },
      { caption: 'You rolled 6-1. Look for a way to hit the blot and bring a second checker along.', highlight: [7] },
      { caption: 'Play the 6 from your 13 point. It hits, and their checker goes to the bar.', move: '13/7*', highlight: [7] },
      { caption: 'Play the 1 from your 8 point. Now two of your checkers stand together, so nothing can hit them.', move: '8/7', highlight: [7] },
      { caption: 'You win about 53 games in 100 from here. Hit with the 6 but play the 1 somewhere else, and it drops to 49: they can hit you back.', highlight: [7] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      // They opened 4-5 (24/20 13/8); you roll 3-1.
      xgid: 'XGID=-a---aE-C---dE---d-e----B-:0:0:1:13:0:0:0:0:10',
      best: '6/5* 8/5',
      why: 'Your 5 point is the best one to own early on, so players call it the _golden point_. Here you hit a checker on it and put two of yours there, so 0 of 36 rolls hit you back. You win about 56 games in 100; no other play gets past 48.',
    },
    {
      kind: 'checker',
      // They opened 6-2 (24/18 13/11); you roll 6-3.
      xgid: 'XGID=-a----EaC---dEa--c-e----B-:0:0:1:63:0:0:0:0:10',
      best: '13/7* 24/21',
      why: 'No second checker can join you on the bar point this turn, but hit anyway. That is called _hitting loose_: your checker is alone, so they may hit it back. You still win about 50 games in 100, and the best play without a hit wins 45.',
    },
    {
      kind: 'checker',
      // They opened 2-1 (24/23 13/11); you roll 4-2.
      xgid: 'XGID=-aa---E-C---dEa--c-e----B-:0:0:1:24:0:0:0:0:10',
      best: '6/4 8/4',
      why: 'You can hit on your 2 point, but your checker ends up too deep: so close to the end that it can do little for you. Make your 4 point instead: two checkers there are safe, and they block the way out for their back checkers. You win about 50 games in 100, against 47 for the hit.',
    },
    {
      kind: 'checker',
      // They opened 4-5 (24/20 13/8); you roll 5-1.
      xgid: 'XGID=-a---aE-C---dE---d-e----B-:0:0:1:15:0:0:0:0:10',
      best: '6/5* 13/8',
      why: "You can't put two checkers on your golden point this turn, but hitting loose there is still right. It stops them from making that point themselves. You win about 48 games in 100, against 45 if you leave their checker alone.",
    },
  ],
};
