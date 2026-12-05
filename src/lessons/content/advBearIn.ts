import type { Lesson } from '../types';

export const advBearIn: Lesson = {
  id: 'adv-bear-in',
  title: 'Bearing in: fill gaps without stacking',
  track: 'advanced',
  themes: ['bear-in', 'bear-off', 'gaps'],
  concept: {
    text: 'When you bear in against an anchor, every blot is a target.\n\n- An anchor on your 2 point hits a lone checker on your 3 point with any 1: **11** of 36 rolls.\n- A blot on your 4 point is hit by any 2, and by 1-1 when your 3 point is open: **12** of 36.\n\nFill gaps with spares and spread them, so you do not stack the 6 and 5 points. Clear a back checker only when the spares cannot cover the holes.',
    xgid: 'XGID=--bAABEcDdcc-B------------:0:0:1:00:0:0:0:0:10',
    highlight: [3, 4],
  },
  example: {
    // You rolled 5-2 with lone checkers on your 3 and 4 points and spares on 8 and 6.
    // Their anchor on your 2 point hits any blot you leave on 3 or higher with the right number.
    xgid: 'XGID=--bAABDcDdcc-C------------:0:0:1:52:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 5-2. Your 3 and 4 points each hold a lone checker, and your 8 and 6 points have spares.', highlight: [3, 4, 8, 6] },
      { caption: 'The 5 moves a spare from the 8 point onto the 3 point, making that point. A blot on 4 is still open to 2s.', move: '8/3', highlight: [3] },
      { caption: 'The 2 moves a spare from the 6 point onto the 4 point, making it too. No blot is left, so 0 of the 36 rolls hit.', move: '6/4', highlight: [4] },
      { caption: 'Playing 13/8 6/4 instead leaves a blot on your 3 point, and 11 of 36 rolls (any 1) hit it.\n\nScore at 0-ply: **+1.21** (69.0% wins) for 8/3 6/4, against +0.94 (58.4% wins) for 13/8 6/4.', highlight: [3] },
      { caption: 'Crunching with 8/3 8/6 also leaves the 4 point lone, so 11 of 36 rolls (any 2) hit. It scores +0.87 at 0-ply.', highlight: [4] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=--bABBC-D---eC---d-d------:0:0:1:64:0:0:0:0:10',
      best: '13/7/3',
      why: 'Running one back checker from 13 to 3 with the 6-4 fills the gap on your 3 point and leaves no blot, so 0 of 36 rolls hit. The alternative 13/7 8/4 leaves a target for 20 of 36 rolls. Score at 2-ply: **+1.01** (82.1% wins) for the run, against +0.96 (76.1%) for 13/7 8/4.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=--b-ABDBD---eB---d-d------:0:0:1:51:0:0:0:0:10',
      best: '8/3 4/3',
      why: '8/3 4/3 drops a spare onto the empty 3 point and joins the lone 4 checker there, so no blot is left in reach and 0 of 36 rolls hit. The stacking alternative 8/3 6/5 piles a third checker on the 5 point and leaves a blot on the 4 point that 20 of 36 rolls hit. Score: **+1.00** at 2-ply for 8/3 4/3, against +0.96 for 6/1 8/7. The stacking play scores +0.93 at 0-ply.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=--bAABD-D-A-eB---d-d------:0:0:1:65:0:0:0:0:10',
      best: '10/4 8/3',
      why: '10/4 8/3 makes the 4 and 3 points with no blot left, so 0 of 36 rolls hit. The gamble 10/4 13/8 leaves a checker on the 13 point that 13 of 36 rolls hit. Score at 2-ply: **+1.02** for the safe play, against +0.98 for 10/4 6/1. At 0-ply the gamble is only +0.95, against +0.97 for the safe play.',
    },
  ],
};
