import type { Lesson } from '../types';

export const safePlays: Lesson = {
  id: 'safe-plays',
  title: 'Blots and safe plays',
  themes: ['blots', 'safe-play', 'shots'],
  concept: {
    text: 'A blot is a lone checker the opponent can hit. Before you move, count their shots. Prefer plays that join blots into points or tuck them out of reach, and leave a shot only when what you gain is worth the risk.',
    xgid: 'XGID=-a---aEACA--eC---aBcbb----:0:0:1:00:0:0:0:0:10',
    highlight: [9, 7],
  },
  example: {
    // You roll 6-5 with a back checker on 22 and a lone checker on 11.
    xgid: 'XGID=--a-BaC-C--AeE---b-db-A---:0:0:1:65:0:0:0:0:10',
    steps: [
      { caption: 'You have two blots: a back checker on your 22 point and a lone checker on your 11 point.', highlight: [22, 11] },
      { caption: 'You rolled 6-5. The 6 runs the back checker from 22 to 16.', move: '22/16', highlight: [16] },
      { caption: 'The 5 lands it on 11, on top of your other blot. Two checkers make a point, so no blot is left.', move: '16/11', highlight: [11] },
      { caption: 'The engine rates this +0.66, against +0.23 for the next best play (22/16 11/6).', highlight: [11] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-a---aEACA--eC---aBcbb----:0:0:1:35:0:0:0:0:10',
      best: '7/4 9/4',
      why: 'Both blots join on your 4 point: 7/4 9/4 makes a new point and leaves nothing to hit. It scores +0.23, against −0.17 for 9/6 7/2, which leaves a blot on your 2 point.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b--A-E-CA--eE---c-e------:0:0:1:63:0:0:0:0:10',
      best: '13/7/4',
      why: 'Their back checkers on your ace point hit a blot on your 9 point on only 4 of 36 rolls (2-2, 4-4, 6-2, 2-6), while a blot left on your 4 point would take 13. 13/7/4 scores +0.88 at 2-ply, and 9/3 6/3 scores +0.71 at 0-ply.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b--A-E-C-A-eE---c-e------:0:0:1:54:0:0:0:0:10',
      best: '13/8/4',
      why: '13/8/4 covers your 4 point and leaves only a 10 point blot, which their ace-point checkers hit on 4 of 36 rolls (6-3, 3-6, 5-4, 4-5). It scores +0.95 at 2-ply, against +0.74 for 10/5 8/4, which leaves a blot on 5 hit by 14 of 36 rolls.',
    },
  ],
};
