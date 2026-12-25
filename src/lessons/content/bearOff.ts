import type { Lesson } from '../types';

export const bearOff: Lesson = {
  id: 'bear-off-safe',
  title: 'Bearing off against an anchor',
  teaches: ['clear-point'],
  takeaway: 'Clear from the back, two at a time. Safe first, fast second.',
  themes: ['bear-off', 'safe-play', 'blots'],
  concept: {
    text: 'They still hold a point in your home board, so one blot can cost you the game. The safe way is to start from the back. _Clear a point_ by moving its last two checkers together: first your 6 point, then your 5, and so on. Even numbers help, because an odd checker gets left alone.',
    xgid: 'XGID=-bBCCBB-----b---abbea-----:0:0:1:00:0:0:0:0:10',
    highlight: [6],
  },
  example: {
    // You roll 6-1 with two checkers on your 6 point; they hold your 1 point.
    xgid: 'XGID=-bCCCCB-----a--d-c-e------:0:0:1:16:0:0:0:0:10',
    steps: [
      { caption: 'They hold your 1 point, and you have two checkers left on your 6 point. You rolled 6-1.', highlight: [1] },
      { caption: 'Use the 6 to bear one of them off.', move: '6/off', highlight: [6] },
      { caption: 'Use the 1 to move the other down to your 5 point. Your 6 point is empty, and nobody is alone.', move: '6/5', highlight: [6, 5] },
      { caption: 'No roll can hit you, and you win about 85 games in 100. Play the 1 with any other checker and you leave a blot on your 6 point: 11 shots, and 78 wins at most.', highlight: [6] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-bBDBCB-----a-a-bb-eb-----:0:0:1:26:0:0:0:0:10',
      best: '6/4 6/off',
      why: 'Clear your 6 point: one checker goes off and the other joins your 4 point. No roll hits you, and you win about 85 games in 100. Playing the 2 as 5/3 leaves a blot on your 6 point with 11 shots, and wins 71.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-bBCCBB-----b---abbea-----:0:0:1:61:0:0:0:0:10',
      best: '6/off 6/5',
      why: 'One checker goes off, the other steps down to your 5 point, and your 6 point is empty. You win about 84 games in 100. Playing the 1 as 3/2 leaves a blot and 11 shots, and wins 73.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-bCCCBB-----bba--b-cb-a---:0:0:1:52:0:0:0:0:10',
      best: '5/off 5/3',
      why: "A 5-2 can't empty your 6 point, so empty your 5 point: one checker goes off, the other drops to your 3 point. No roll hits you, and you win about 83 games in 100. Bearing off two checkers leaves a blot and 11 shots, and wins 71.",
    },
    {
      kind: 'checker',
      xgid: 'XGID=-bDBB-B-----b-----ecb-a---:0:0:1:43:0:0:0:0:10',
      best: '6/2 6/3',
      why: 'Nothing has to come off this turn. Bring both checkers down from your 6 point and nobody is alone: you win about 85 games in 100. Bearing one off with the 4 instead leaves two blots and 22 shots, and wins 59.',
    },
  ],
};
