import type { Lesson } from '../types';

export const advTiming: Lesson = {
  id: 'adv-timing',
  title: 'Timing: keep your board from falling apart',
  teaches: ['timing', 'crunch'],
  takeaway: 'Spend your outside checkers first, and your home points last.',
  themes: ['timing', 'spares', 'home-board'],
  concept: {
    text: "You have to play every roll. If your back checkers are waiting for a shot, other checkers must do the moving. _Timing_ is how long you can keep that up before you break a good point.\n\n- Move the checkers outside your home board first.\n- Don't bury checkers on your lowest points.\n\nRun out of time and your board will _crunch_: your best points break up, one by one.",
    xgid: 'XGID=-b---AC-CB--eD---c-e----B-:0:0:1:00:0:0:0:0:10',
    highlight: [13, 8],
  },
  example: {
    xgid: 'XGID=-b---AC-CB--eD---c-e----B-:0:0:1:51:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 5-1 and the race is close: you need 165 steps, they need 167. Which checkers can you afford to move?', highlight: [13, 6] },
      { caption: 'Play the 5 from your midpoint to your 8 point. That checker is still outside your home board, so you can use it again later.', move: '13/8', highlight: [8] },
      { caption: 'Play the 1 with a spare from your 6 point. It covers your 5 point, and the golden point is yours.', move: '6/5', highlight: [5] },
      { caption: 'You win about 61 games in 100. Playing the 5 as 8/3 instead buries a checker deep in your board, and wins 56.', highlight: [3, 5] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-----AC-D----E-bbbb--Ba---:0:0:1:63:0:0:0:0:10',
      best: '13/7 8/5',
      why: 'You need 162 steps and they need 71, so you are waiting for a shot from your anchor. Until it comes, play with your outside checkers and cover your golden point. You win about 41 games in 100. Burying a checker on your 2 point (8/2 8/5) wins 39.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-----AC-DA---D-bbbb--Ba---:0:0:1:61:0:0:0:0:10',
      best: '13/7 6/5',
      why: 'Behind 158 to 71, you hold your anchor and build your board while you wait. 13/7 6/5 covers your golden point and keeps your other checkers outside. You win about 42 games in 100, against 41 if you send one deep with 9/3.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-----AD-D----D-bbbb--Ba---:0:0:1:64:0:0:0:0:10',
      best: '13/7 8/4',
      why: 'Behind 155 to 71, you need useful moves while you wait. Bring two checkers to your bar point and your 4 point, where they can help make new points. You win about 41 games in 100. Making your 2 point puts two checkers out of play, and wins 38.',
    },
  ],
};
