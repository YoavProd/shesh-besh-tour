import type { Lesson } from '../types';

export const advRobustness: Lesson = {
  id: 'adv-robustness',
  title: 'Robustness: a shot is a cost, not a verdict',
  track: 'advanced',
  themes: ['robustness', 'safety', 'shots'],
  concept: {
    text: 'Counting shots is where the analysis **starts**, not where it ends.\n\n- Count the rolls that hit you, out of 36.\n- Ask what a hit would cost you.\n- Ask what the safe play gives up.\n\nA play that leaves a few shots can still win, because it makes a point or keeps a useful builder. The engine scores the whole picture, so compare equity, not shot counts alone.',
    xgid: 'XGID=-BaB-BB-D----B-c-f-e----A-:0:0:1:00:0:0:0:0:10',
    highlight: [24, 8],
  },
  example: {
    xgid: 'XGID=-b--B-CAC---eD---c-cb---B-:0:0:1:53:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 5-3. Your only blot is the lone checker on your 7 point. Their two back checkers on your 1 point can hit it.', highlight: [7] },
      { caption: 'The 5 moves a spare from the 8 point to the 3 point, where it sits alone for now.', move: '8/3', highlight: [3] },
      { caption: 'The 3 brings a checker from the 6 point to the 3 point, making it. The blot on the 7 point stays where it is.', move: '6/3', highlight: [3, 7] },
      { caption: 'Their hits: 15 of 36 rolls hit the 7 point.\n\nScore at 2-ply: **-0.055** (47.9% wins, 15.6% gammons) for this play.\n\nThe safe 13/8 7/4 leaves 0 of 36, but scores -0.142 (45.8% wins, 14.5% gammons) and never makes the 3 point.', highlight: [3, 7] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-b--BABAC---eD---c-cb---B-:0:0:1:42:0:0:0:0:10',
      best: '13/9 7/5',
      why: 'Both plays make your 5 point. 13/9 7/5 leaves the 9 point checker exposed to 2 of 36 rolls, while 8/4 7/5 stacks a checker on your 4 point and leaves none. Score at 2-ply: **+0.288** (56.4% wins) for 13/9 7/5, against +0.218 (54.7%).',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b-AB-BAC---eD---c-cb---B-:0:0:1:51:0:0:0:0:10',
      best: '8/3 8/7',
      why: '8/3 8/7 makes your 3 and 7 points, which block their two back checkers on your 1 point. It leaves 4 of 36 rolls hitting the blot on 8. The safe 8/3 7/6 leaves no shot but gives up the 7 point. Score at 2-ply: **+0.185** (53.7% wins) for 8/3 8/7, against +0.071 (50.7%).',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b--C-BAC---eD---c-cb---B-:0:0:1:51:0:0:0:0:10',
      best: '13/8/7',
      why: '13/8/7 makes your 7 point with no blot left, so 0 of 36 rolls hit. 8/3 4/3 makes the 3 point but leaves the 7 point blot exposed to 15 of 36 rolls. Score at 2-ply: **+0.057** (51.0% wins) for the safe play, against -0.055 (47.9%).',
    },
  ],
};
