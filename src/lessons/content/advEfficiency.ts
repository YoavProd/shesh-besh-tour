import type { Lesson } from '../types';

export const advEfficiency: Lesson = {
  id: 'adv-efficiency',
  title: 'Efficiency: put every checker to work',
  track: 'advanced',
  themes: ['efficiency', 'builders', 'stacking'],
  concept: {
    text: 'A checker earns its keep by doing a job: holding a point, aiming at a point you want, or blocking. Checkers stacked on one point, or buried deep in your board, do nothing. Good plays move idle checkers into useful places.',
    xgid: 'XGID=-aa--BD-B---bF-A-caea--a--:0:0:1:00:0:0:0:0:10',
    highlight: [13, 6],
  },
  example: {
    xgid: 'XGID=-aa---E-C---bF-A-eae------:0:0:1:31:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 3-1. Six checkers sit on your midpoint and five on your 6 point: lots of checkers, few jobs.', highlight: [13, 6] },
      { caption: 'The 3 moves a spare from your 8 point to the 5 point.', move: '8/5', highlight: [5] },
      { caption: 'The 1 moves a spare from the 6 point to join it.', move: '6/5', highlight: [5] },
      { caption: 'Two spares now make your 5 point, the best point on the board. It scores +0.42, against +0.16 for tidying up the straggler with 15/11.', highlight: [6, 5] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-aa--BD-BAA--E---caea--ab-:0:0:1:35:0:0:0:0:10',
      best: '13/10 13/8',
      why: 'Two spares come off your crowded midpoint and become builders for the points you still need. Hitting loose with 6/1* buries a checker on your 1 point and leaves 15 shots, scoring +0.47 against +0.74.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-aa--BD-B---bF-A-caea--a--:0:0:1:36:0:0:0:0:10',
      best: '13/10 15/9',
      why: 'Builders on the 10 and 9 points aim at your empty 7, 4 and 3 points, worth the 11 shots they leave. The totally safe 15/9/6 puts a fifth checker on the 6 point, where it does nothing: +0.38 against +0.66.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-a-B--D-BAA-bDa--f-e----A-:0:0:1:54:0:0:0:0:10',
      best: '10/5 9/5',
      why: 'Your two outfield builders make the 5 point in one move, so both checkers now do a job. Bringing more checkers down with 13/8 13/9 scores +0.36, against +0.54 for making the point.',
    },
  ],
};
