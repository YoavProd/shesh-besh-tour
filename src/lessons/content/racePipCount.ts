import type { Lesson } from '../types';

export const racePipCount: Lesson = {
  id: 'race-pip-count',
  title: 'The pip count: who is ahead?',
  teaches: ['pip-count', 'race', 'contact'],
  takeaway: 'Ahead in the race? Run home. Behind? Stay back and wait for a shot.',
  themes: ['race', 'pip-count'],
  concept: {
    text: 'Your _pip count_ is the number of steps you need to bring every checker off. A checker on your 6 point needs 6, one on your 5 point needs 5. Add them all up. The lower count leads the _race_. The leader wants to run home; the player behind wants to wait and hit.',
    xgid: 'XGID=-BBBCCC------------bcccbb-:0:0:1:00:0:0:0:0:10',
    highlight: [6, 5, 4, 3, 2, 1],
  },
  example: {
    xgid: 'XGID=-BBBCCC------------bcccbb-:0:0:1:00:0:0:0:0:10',
    steps: [
      { caption: 'Count your side. Three checkers on your 6 point need 6 steps each: 18 in all.', highlight: [6] },
      { caption: 'Three on your 5 point add 15, and three on your 4 point add 12. That makes 45.', highlight: [5, 4] },
      { caption: 'Two each on your 3, 2 and 1 points add 6, 4 and 2. Your pip count is 57.', highlight: [3, 2, 1] },
      { caption: 'They need 54, so you are 3 behind. But it is your turn to roll, and that is worth about 4 steps.' },
      { caption: 'So the race is close to even, and you are a little ahead: you win about 56 games in 100.' },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      // You trail 105 to 103 before the roll, and lead 94 to 103 after it.
      xgid: 'XGID=----CCE-B---b---Bc-ecb----:0:0:1:65:0:0:0:0:10',
      best: '16/10 16/11',
      why: 'You need 105 steps and they need 103, so this roll puts you 9 ahead. Run both back checkers past theirs, and there is no more _contact_: nobody can be hit. You win about 60 games in 100, against 55 if you leave them behind.',
    },
    {
      kind: 'checker',
      // You trail 138 to 101.
      xgid: 'XGID=-----CD-C---bC---cBdcc----:0:0:1:43:0:0:0:0:10',
      best: '8/4 6/3',
      why: 'You need 138 steps and they need 101, so you will not win by running. Keep your two back checkers on your 18 point to wait for a shot, and start filling your empty home points: if you do hit, it will be harder for them to come in. You win about 25 games in 100; moving a back checker wins 17 at most.',
    },
    {
      kind: 'checker',
      // 64 to 66, one checker still outside.
      xgid: 'XGID=--CBCCCA-----------ddcbb--:0:0:1:51:0:0:0:0:10',
      best: '7/6 5/off',
      why: 'You can only bear off once every checker is home. The 1 is enough to bring the last one in, so the 5 bears one off right away. You win about 58 games in 100, a little more than with any other play.',
    },
    {
      kind: 'checker',
      // 65 to 71, one checker still outside.
      xgid: 'XGID=--CBCCC-A---------addcba--:0:0:1:62:0:0:0:0:10',
      best: '8/2/off',
      why: 'The 6 brings your last checker home, and the 2 bears it off. In a race, one checker off is better than tidying up inside. You win about 73 games in 100, against 69 for the next best play.',
    },
  ],
};
