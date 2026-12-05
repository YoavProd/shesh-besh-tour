import type { Lesson } from '../types';

export const openingReplies2: Lesson = {
  id: 'opening-replies-2',
  title: 'Opening replies: doubles and running hits',
  themes: ['opening', 'doubles', 'replies'],
  concept: {
    text: 'Doubles are the best opening replies: use them to make points. Without one, ask what their blots let you hit, and run a back checker only when the hit pays. 4-4 and 3-3 can anchor, make your 5 point or hit.',
    // They opened 3-1 (6/5 8/5, making their 5 point); the empty point on your 5 is the prize.
    xgid: 'XGID=-b----E-C---eE---b-db---B-:0:0:1:00:0:0:0:0:10',
    highlight: [5],
  },
  example: {
    // They opened 5-3 (6/3 8/3) and made their 3 point; you roll 4-4.
    xgid: 'XGID=-b----E-C---eE---b-d--b-B-:0:0:1:44:0:0:0:0:10',
    steps: [
      { caption: 'Your opponent opened 5-3 and made their 3 point. There is no blot to hit. You rolled 4-4: four moves of 4.' },
      { caption: 'Two 4s take both back checkers up to your 20 point. A pair there is an anchor: it cannot be hit, and it is a safe base.', move: '24/20', highlight: [20] },
      { caption: 'The second back checker joins it. Your 20 point is made.', move: '24/20', highlight: [20] },
      { caption: 'The other two 4s bring builders down from your 13 point to your 9 point.', move: '13/9', highlight: [9] },
      { caption: 'Two checkers on the 9 point aim at your 5 and 7 points for the next turn.', move: '13/9', highlight: [9] },
      { caption: 'The engine rates this +0.34, against +0.22 for the version that plays 8/4 twice instead.', highlight: [20, 9] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      // They opened 2-1 (24/23 13/11); you roll 6-4.
      xgid: 'XGID=-aa---E-C---dEa--c-e----B-:0:0:1:64:0:0:0:0:10',
      best: '24/18/14*',
      why: 'Their lone checker on your 14 point is in reach of a running play: 24/14* hits it and gets your back checker out in one move. It scores +0.18, against +0.06 for the best play that stays back.',
    },
    {
      kind: 'checker',
      // They opened 5-2 (24/22 13/8); you roll 3-3.
      xgid: 'XGID=-a-a--E-C---dE---d-e----B-:0:0:1:33:0:0:0:0:10',
      best: '8/5(2) 6/3* 6/3',
      why: 'Four 3s do double duty: 8/5(2) makes your 5 point, and 6/3*(2) hits their blot on your 3 point and covers it. It scores +0.49, against +0.38 for building on the 10 point instead.',
    },
    {
      kind: 'checker',
      // They opened 4-1 (24/23 13/9); you roll 5-3.
      xgid: 'XGID=-aa---E-C---dE--ac-e----B-:0:0:1:53:0:0:0:0:10',
      best: '24/21/16*',
      why: 'Your back checker runs 8 pips, 3 then 5, to hit their blot on your 16 point. At 2-ply it scores +0.19, while the best play that stays back, 8/3 6/3, is −0.07 at 0-ply.',
    },
    {
      kind: 'checker',
      // They opened 3-1 (6/5 8/5); you roll 4-4.
      xgid: 'XGID=-b----E-C---eE---b-db---B-:0:0:1:44:0:0:0:0:10',
      best: '13/9/5(2)',
      why: 'Their 5 point is made but yours is open: two checkers from the 13 point run 13/5 and make your 5 point, the best point on the board. It scores −0.02, against −0.13 for 13/9(2) 6/2(2).',
    },
  ],
};
