import type { Lesson } from '../types';

export const advReturnShots: Lesson = {
  id: 'adv-return-shots',
  title: 'Loose hits and return shots',
  track: 'advanced',
  themes: ['hitting', 'return-shots', 'blots'],
  concept: {
    text: 'A loose hit leaves a blot, so weigh what it risks against what it gains.\n\n- **Risk:** how many of the 36 rolls enter and hit back.\n- **Gain:** a checker on your point number p loses p pips when sent back.\n- A hit on a deep point gains little, so many return hits make it wrong.\n- A hit that wins gammons or costs them a lot can still be right.\n\nCompare it with the quiet play and with pointing on the blot.',
    xgid: 'XGID=-b---aC-D---eF---c-d----B-:0:0:1:00:0:0:0:0:10',
    highlight: [5],
  },
  example: {
    xgid: 'XGID=-bBBBBBa----fC-----f----B-:0:0:1:61:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 6-1. Your points from the 2 to the 6 are all made, so a checker entering from the bar can only land on your 1 point. Their blot sits on your 7 point, which costs them 7 pips if hit.', highlight: [7, 2, 3, 4, 5, 6] },
      { caption: 'The 6 hits the blot: 13/7* sends it back, so they must enter from the bar before anything else moves.', move: '13/7*', highlight: [7] },
      { caption: 'The 1 plays 24/23 to keep the back checkers split. Only a 1 can enter, and a 1 then a 6 is the only way back, so just 2 of the 36 rolls return the hit.', move: '24/23', highlight: [23] },
      { caption: 'Score at 0-ply: **+1.346** for 13/7* 24/23, against +1.182 for the quiet 24/18 24/23.\n\nAt 2-ply the hit wins 80.7% of games, with 52.4% gammons.', highlight: [7, 23] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-b---aE-C---eE---c-d----B-:0:0:1:31:0:0:0:0:10',
      best: '8/5* 6/5',
      why: 'Pointing on the blot with 8/5* 6/5 leaves no blot at all, so their entering checker has nothing to hit. The loose 24/21 6/5* leaves a blot on your 5 point that 21 of 36 rolls hit. Score: **+0.465** at 2-ply (60.1% wins, 21.9% gammons) for the point. The loose hit scores only +0.161 at 0-ply.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-ba---D-D---eE---c-d----B-:0:0:1:41:0:0:0:0:10',
      best: '24/20 24/23',
      why: 'Hitting loose with 6/2* leaves a blot on your 2 point that 18 of 36 rolls hit back, and it sends back a checker that loses only 2 pips. The quiet play is better. Score at 2-ply: **+0.125** for 24/20 24/23, against +0.023 for 6/2* 24/23.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b--BaC-C---eE---c-d----B-:0:0:1:53:0:0:0:0:10',
      best: '13/8/5*',
      why: '13/8/5* hits the checker on your 5 point, which costs them 5 pips, and leaves 20 of 36 return hits on your blot. The hit still wins, because gammons rise from 15.6% to 20.6% while the win rate stays near 58%. Score at 2-ply: **+0.429** for the hit, against +0.338 for 24/21/16.',
    },
  ],
};
