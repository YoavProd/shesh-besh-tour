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
      xgid: 'XGID=-a---CD-CaA-eB---bBbbb----:0:0:1:26:0:0:0:0:10',
      best: '6/4 10/4',
      why: 'Your lone checker on 10 plus a spare from the 6 make your 4 point, with no blots left. It scores +0.70, against +0.28 for 10/2, which leaves a blot on your 2 point.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-a--a-E-C---dFAa---db--b--:0:0:1:45:0:0:0:0:10',
      best: '13/9 14/9',
      why: 'Bring the lone checker on 14 down and cover it from the 13 point: 13/9 14/9 makes your 9 point and leaves no blot. It scores +0.23, against −0.20 for 14/10 13/8, which leaves a blot on 10.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-aaa--E-C--AbD---d-bbBb---:0:0:1:63:0:0:0:0:10',
      best: '11/5 8/5',
      why: 'Use the lone checker on 11 and a spare from 8 to make your 5 point: nothing is left to hit, and it scores +0.17. Running 11/2* hits loose and scores −0.27.',
    },
  ],
};
