import type { Lesson } from '../types';

export const advReturnShots: Lesson = {
  id: 'adv-return-shots',
  title: 'Loose hits and return shots',
  teaches: ['return-shot'],
  takeaway: 'Hit loose when they lose a lot and you risk a little.',
  themes: ['hitting', 'return-shots', 'blots'],
  concept: {
    text: 'Hit loose, and they may get a _return shot_: a roll that comes in from the bar and hits you straight back. Is the hit worth it?\n\n- **What they lose:** a checker hit on your bar point loses 7 steps. On your 2 point, only 2.\n- **What you risk:** count their return shots, out of 36.\n- **The bonus:** a hit can bring you a gammon.\n\nIf you can hit and cover in one move, do that.',
    xgid: 'XGID=-b---aC-D---eF---c-d----B-:0:0:1:00:0:0:0:0:10',
    highlight: [5],
  },
  example: {
    xgid: 'XGID=-bBBBBBa----fC-----f----B-:0:0:1:61:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 6-1. You own your 2, 3, 4, 5 and 6 points, and their blot is on your bar point.', highlight: [7, 2, 3, 4, 5, 6] },
      { caption: "Hit it with the 6. They can only come in with a 1, and 25 of their 36 rolls don't have one.", move: '13/7*', highlight: [7] },
      { caption: 'Use the 1 to split your back checkers.', move: '24/23', highlight: [23] },
      { caption: 'Just 6 of 36 rolls hit you back. You win about 81 games in 100, and 52 of those are gammons. Without the hit you win 80, but only 42 are gammons.', highlight: [7, 23] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-b---aE-C---eE---c-d----B-:0:0:1:31:0:0:0:0:10',
      best: '8/5* 6/5',
      why: 'Hit on your golden point with two checkers, and there is nothing to hit back: 0 return shots. You win about 60 games in 100. Hitting loose with 24/21 6/5* leaves them 25 shots, and wins 53.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-ba---D-D---eE---c-d----B-:0:0:1:41:0:0:0:0:10',
      best: '24/20 24/23',
      why: 'You could hit on your 2 point, but their checker would lose only 2 steps, and yours would be alone and deep in your board. Move your back checkers up instead. You win about 53 games in 100, against 50 for the hit.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b--BaC-C---eE---c-d----B-:0:0:1:53:0:0:0:0:10',
      best: '13/8/5*',
      why: 'Hit loose here: it knocks their checker off your golden point. They get 20 return shots, so you win about 58 games in 100, no more than with a quiet play. But 21 of those are gammons, against 16.',
    },
  ],
};
