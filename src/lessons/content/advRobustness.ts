import type { Lesson } from '../types';

export const advRobustness: Lesson = {
  id: 'adv-robustness',
  title: 'Robustness: plays that hold up against any roll',
  track: 'advanced',
  themes: ['robustness', 'safety', 'shots'],
  concept: {
    text: 'A strong play is good against most of their rolls, not great against a few and awful against the rest. Before you move, count how many of their 36 rolls hurt you, and prefer the play that leaves fewer bad ones.',
    xgid: 'XGID=-BaB-BB-D----B-c-f-e----A-:0:0:1:00:0:0:0:0:10',
    highlight: [24, 8],
  },
  example: {
    xgid: 'XGID=-BBABaB--A-BbC---cbdb--a--:0:0:1:21:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 2-1. You could hit their blot on your 5 point, or play quietly.', highlight: [9, 5] },
      { caption: 'The 2 moves your loose checker from the 9 point to the 7 point.', move: '9/7', highlight: [7] },
      { caption: 'The 1 carries it on to the 6 point.', move: '7/6', highlight: [6] },
      { caption: 'They have no shot at you now. Hitting with 6/5*/3 looks bold but leaves 15 shots: it scores +0.57, against +0.94 for the safe play.', highlight: [6] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-BaB-BB-D----B-c-f-e----A-:0:0:1:23:0:0:0:0:10',
      best: '8/6 8/5',
      why: 'Playing safely in your board leaves them 22 hitting rolls at your back checker. Splitting to the 22 point raises that to 27, scoring +0.92 against +0.98.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-BBcBBCC----b--A-aabc-b-a-:0:0:1:31:0:0:0:0:10',
      best: '15/14/11',
      why: 'Moving your last outside checker 4 pips to the 11 point leaves them just 4 shots. 7/4 15/14 leaves it on the 14 point, open to 14 shots: +0.95 against +1.02.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-aB-B-CB--CAb-B---acdb-b--:0:0:1:64:0:0:0:0:10',
      best: '10/4 11/7',
      why: 'Covering the 4 point and tucking the 11 checker onto the 7 point leaves no shots at all. Breaking the 14 point leaves 6 shots and two blots: +0.29 against +0.44.',
    },
  ],
};
