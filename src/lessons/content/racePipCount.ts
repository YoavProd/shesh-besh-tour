import type { Lesson } from '../types';

export const racePipCount: Lesson = {
  id: 'race-pip-count',
  title: 'Racing and the pip count',
  themes: ['race', 'pip-count', 'cube'],
  concept: {
    text: 'Pip count: add up every checker’s distance from home (a checker on your 6 point counts 6). The lower count leads the race. As a rule of thumb, double at about an 8% lead and take until the deficit passes about 12%.',
    xgid: 'XGID=-BBBCCC------------bcccbb-:0:0:1:00:0:0:0:0:10',
    highlight: [6, 5, 4, 3, 2, 1],
  },
  example: {
    xgid: 'XGID=-BBBCCC------------bcccbb-:0:0:1:00:0:0:0:0:10',
    steps: [
      { caption: 'Count your pips: each checker is worth its point number. Three checkers on the 6 point are 18.', highlight: [6] },
      { caption: 'Add the rest: 15 + 12 + 6 + 4 + 2, and with the 18 you have 57.', highlight: [5, 4, 3, 2, 1] },
      { caption: 'Your opponent counts 54 the same way. You are 3 pips behind, but you are on roll, which is worth about 4 pips. It is nearly even.' },
      { caption: 'Nearly even means no double: the engine gives you 56% to win, well short of what a double needs (the rule of thumb waits for an 8% lead).' },
    ],
  },
  quiz: [
    {
      kind: 'cube',
      // You lead 90 to 92.
      xgid: 'XGID=-ABAABABAABA-aaaaababaaba-:0:0:1:00:0:0:0:0:10',
      best: 'no double',
      why: 'A 2-pip lead is about 2%: you win 63%, far short of the 8% lead a double needs. Waiting is worth +0.39, doubling only +0.29.',
    },
    {
      kind: 'cube',
      // You lead 90 to 100.
      xgid: 'XGID=-ABAABABAABAaa-baabaaabaa-:0:0:1:00:0:0:0:0:10',
      best: 'double',
      why: 'A 10-pip lead is 11%: you win about 78% and they can still take, so double now. It is worth +0.95 as a take, against +0.84 for waiting.',
    },
    {
      kind: 'cube',
      // You trail 95 to 89 and are doubled.
      xgid: 'XGID=-AC-CAAAA-ABAab-abaaac-c--:0:0:-1:D:0:0:0:0:10',
      best: 'take',
      why: 'You trail 95 to 89, a 6% deficit, and still win about 30%, so the rule of thumb says take. Taking costs 0.61 on average; passing costs a sure 1.00.',
    },
    {
      kind: 'cube',
      // You trail 100 to 88 and are doubled.
      xgid: 'XGID=-BABABAB-A-ABaac-aba-cab--:0:0:-1:D:0:0:0:0:10',
      best: 'pass',
      why: 'You trail 100 to 88, a 12% deficit, and win only about 21%. Taking loses 1.04 points on average; passing loses 1.',
    },
  ],
};
