import type { Lesson } from '../types';

export const safePlays: Lesson = {
  id: 'safe-plays',
  title: 'Blots and safe plays',
  teaches: ['shot', 'cover'],
  takeaway: 'Count the rolls that hit you before you finish your move.',
  themes: ['blots', 'safe-play', 'shots'],
  concept: {
    text: 'Before you move, ask what can hit you. Two dice give 36 possible rolls, and each roll that hits you is a _shot_. Fewer shots means a safer play. Two good habits: bring two blots together, or _cover_ a blot with a second checker. Leave a shot only when you get something good for it.',
    xgid: 'XGID=-a---aEACA--eC---aBcbb----:0:0:1:00:0:0:0:0:10',
    highlight: [9, 7],
  },
  example: {
    // You roll 6-5 with a back checker on 22 and a lone checker on 11.
    xgid: 'XGID=--a-BaC-C--AeE---b-db-A---:0:0:1:65:0:0:0:0:10',
    steps: [
      { caption: 'You have two blots: one on your 22 point and one on your 11 point.', highlight: [22, 11] },
      { caption: 'You rolled 6-5. That adds up to 11, exactly the distance between them. Start with the 6.', move: '22/16', highlight: [16] },
      { caption: 'The 5 lands on your other blot. Two blots have become one safe point.', move: '16/11', highlight: [11] },
      { caption: 'No roll can hit you now, and you win about 70 games in 100. Stop halfway and play the 5 elsewhere (22/16 11/6), and they have 16 shots: you win only 58.', highlight: [11] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-a---aEACA--eC---aBcbb----:0:0:1:35:0:0:0:0:10',
      best: '7/4 9/4',
      why: 'Your two blots meet on your 4 point, so 0 of 36 rolls hit you. That wins about 57 games in 100. Playing 9/6 7/2 leaves a blot on your 2 point with 11 shots, and wins 46.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b--A-E-CA--eE---c-e------:0:0:1:63:0:0:0:0:10',
      best: '13/7/4',
      why: 'Cover the blot on your 4 point. The one on your 9 point stays alone, but only 4 of 36 rolls hit it. You win about 75 games in 100, against 68 if you make your 3 point and leave them 13 shots.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b--A-E-C-A-eE---c-e------:0:0:1:54:0:0:0:0:10',
      best: '13/8/4',
      why: 'Cover the blot on your 4 point, this time from far away. Your other blot, on your 10 point, is hard to reach: just 4 shots. You win about 74 games in 100, against 69 for 10/5 8/4, which gives them 14 shots.',
    },
  ],
};
