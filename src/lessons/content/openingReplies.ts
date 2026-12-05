import type { Lesson } from '../types';

export const openingReplies: Lesson = {
  id: 'opening-replies',
  title: 'Replying to the opening roll',
  themes: ['opening', 'hitting', 'replies'],
  concept: {
    text: "When your opponent leaves a lone checker (a blot) in your home area, hitting it sends it to the bar and costs them time. Best of all is a hit that also makes a point with two checkers: they can't hit you back.",
    // They opened 4-5 (24/20 13/8): the blot sits on your 5 point.
    xgid: 'XGID=-a---aE-C---dE---d-e----B-:0:0:1:00:0:0:0:0:10',
    highlight: [5],
  },
  example: {
    // They opened 6-3 (24/18 13/10); you roll 6-1.
    xgid: 'XGID=-a----EaC---dE-a-c-e----B-:0:0:1:61:0:0:0:0:10',
    steps: [
      { caption: 'Your opponent opened 6-3 and ran a back checker up to your 7 point, the bar point. Alone there, it is a blot.', highlight: [7] },
      { caption: 'You rolled 6-1. Can you hit it and make the point on top of it?', highlight: [7] },
      { caption: 'The 6 hits from your 13 point. Their checker goes to the bar.', move: '13/7*', highlight: [7] },
      { caption: 'The 1 brings a second checker to the same point. Two checkers make a point, so you cannot be hit there.', move: '8/7', highlight: [7] },
      { caption: 'You own your bar point and they must roll to get back in. The engine rates this +0.12, against −0.05 for the next best play.', highlight: [7] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      // They opened 4-5 (24/20 13/8); you roll 3-1.
      xgid: 'XGID=-a---aE-C---dE---d-e----B-:0:0:1:13:0:0:0:0:10',
      best: '6/5* 8/5',
      why: 'The 1 hits on your 5 point and the 3 covers it, so you take their checker, own the best point on the board and leave no blot. The engine rates it +0.27 for you.',
    },
    {
      kind: 'checker',
      // They opened 6-2 (24/18 13/11); you roll 6-3.
      xgid: 'XGID=-a----EaC---dEa--c-e----B-:0:0:1:63:0:0:0:0:10',
      best: '13/7* 24/21',
      why: 'Nothing makes a point with the 3, so hit loose on your bar point and split your back checkers. At 2-ply, 13/7* 24/21 scores 0.00, against −0.05 for 13/7* 13/10.',
    },
    {
      kind: 'checker',
      // They opened 2-1 (24/23 13/11); you roll 4-2.
      xgid: 'XGID=-aa---E-C---dEa--c-e----B-:0:0:1:24:0:0:0:0:10',
      best: '6/4 8/4',
      why: 'There is no good hit, so build instead: 6/4 8/4 makes your 4 point, a second wall in front of their back checkers. It scores +0.02, while the other plays lose about 0.13.',
    },
    {
      kind: 'checker',
      // They opened 4-5 (24/20 13/8); you roll 5-1.
      xgid: 'XGID=-a---aE-C---dE---d-e----B-:0:0:1:15:0:0:0:0:10',
      best: '6/5* 13/8',
      why: 'You cannot make the point this time, but a loose hit on your 5 point still wins: it takes their checker off the best spot on the board. It scores −0.08, while ignoring it (24/23 13/8) scores −0.20.',
    },
  ],
};
