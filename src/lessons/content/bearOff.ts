import type { Lesson } from '../types';

export const bearOff: Lesson = {
  id: 'bear-off-safe',
  title: 'Bearing off against an anchor',
  themes: ['bear-off', 'safe-play', 'blots'],
  concept: {
    text: 'When they still hold a point in your home board, a lone checker you leave can be hit as you bear off. Clear points from the back (the 6 point first), keep an even number on each point, and avoid leaving blots.',
    xgid: 'XGID=-bBCCBB-----b---abbea-----:0:0:1:00:0:0:0:0:10',
    highlight: [6],
  },
  example: {
    // You roll 6-1 with two checkers on your 6 point; they hold your 1 point.
    xgid: 'XGID=-bCCCCB-----a--d-c-e------:0:0:1:16:0:0:0:0:10',
    steps: [
      { caption: 'They hold your 1 point. A checker you leave alone where one of their rolls can hit it may cost you the game.', highlight: [1] },
      { caption: 'You rolled 6-1. First the 6: bear a checker off from the 6 point.', move: '6/off', highlight: [6] },
      { caption: 'Then the 1 moves the other 6-point checker down to the 5 point. The 6 point is clear, with no blot left behind.', move: '6/5', highlight: [6, 5] },
      { caption: 'The engine rates this +1.52, against +1.29 for 5/4 6/off, which leaves a lone checker on the 6 point.', highlight: [6] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-bBDBCB-----a-a-bb-eb-----:0:0:1:26:0:0:0:0:10',
      best: '6/4 6/off',
      why: 'Clear the 6 point: one checker goes off and the other drops to the 4 point, leaving no blot. It scores +1.46, against +1.01 for 5/3 6/off, which leaves a lone checker on the 6 point.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-bBCCBB-----b---abbea-----:0:0:1:61:0:0:0:0:10',
      best: '6/off 6/5',
      why: 'Take the 6 point off completely: one checker goes off and the other steps to the 5 point. It scores +1.51, against +1.18 for 6/off 3/2, which strands a checker on the 6 point.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-bCCCBB-----bba--b-cb-a---:0:0:1:52:0:0:0:0:10',
      best: '5/off 5/3',
      why: 'Both checkers on the 5 point leave together, one off and one to the 3 point, so no blot remains. It scores +1.46, against +1.12 for 5/off 2/off, which leaves a lone checker on the 5 point.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-bDBB-B-----b-----ecb-a---:0:0:1:43:0:0:0:0:10',
      best: '6/2 6/3',
      why: 'Move both 6-point checkers inside: 6/2 6/3 clears the 6 point and leaves no blot. It scores +1.53, while 4/off 6/3 leaves two blots and scores only +0.61.',
    },
  ],
};
