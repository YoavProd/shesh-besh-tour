import type { Lesson } from '../types';

export const pickAPlan: Lesson = {
  id: 'pick-a-plan',
  title: 'Picking your plan',
  teaches: [],
  takeaway: 'Ahead, run. Behind, hold. Blots at home, attack. Checkers stuck, build a wall.',
  themes: ['game plan', 'race'],
  concept: {
    text: 'Four plans, and the board tells you which one to play:\n\n- **You lead the race:** run home.\n- **They have blots in your home board:** attack.\n- **Their back checkers are stuck behind your points:** build a prime.\n- **You are behind:** hold an anchor and wait.\n\nLook again every turn. One roll can change the plan.',
    xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:00:0:0:0:0:10',
    highlight: [],
  },
  example: {
    xgid: 'XGID=--B-B-D-A-a-eD---c-dbB----:0:0:1:55:0:0:0:0:10',
    steps: [
      { caption: 'You both need 138 steps, and you rolled 5-5. Which plan fits?' },
      { caption: 'Your roll is worth 20 steps, so it puts you well ahead. They have no checkers in your home board to attack or to trap. The plan: run.', highlight: [21] },
      { caption: 'Your two back checkers are the only ones that still have to escape. Move the first one halfway...', move: '21/16', highlight: [16] },
      { caption: '...and on to your 11 point.', move: '16/11', highlight: [11] },
      { caption: 'Now the second one.', move: '21/16', highlight: [16] },
      { caption: 'They travel as a pair, so no roll hits them.', move: '16/11', highlight: [11] },
      { caption: 'You win about 77 games in 100. Stay on your anchor and move your other checkers instead, and you win 55.' },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-a--aCD-C---eC---c-e----B-:0:0:1:42:0:0:0:0:10',
      best: '8/4* 6/4',
      why: 'Both their back checkers stand alone in your home board, so attack. Hit on your 4 point with two checkers, and you own three home points in a row. You win about 70 games in 100, and 32 of those are gammons; hitting loose with 13/9 6/4* wins 60.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b--BBC-C---dC---d-e----B-:0:0:1:61:0:0:0:0:10',
      best: '13/7 8/7',
      why: 'Their back checkers are on your 1 point, and you have points in front of them, so build the wall. Your bar point fills the hole: five points in a row, from 8 down to 4. You win about 75 games in 100, against 65 for the safe 13/7/6.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-----AEAA----Cba-c-cBbBbb-:0:0:1:21:0:0:0:0:10',
      best: '6/4 6/5',
      why: 'You need 173 steps and they need 88, so hold. Keep both anchors, and use this small roll to build at home: your golden point is made, and your 4 point is started. You win about 44 games in 100, against 19 if you break an anchor with 20/18 6/5.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-B--ABC-C---fB--a-bdbB----:0:0:1:44:0:0:0:0:10',
      best: '21/17/13(2)',
      why: 'You lead 126 to 135 and rolled 4-4, so run. Both back checkers reach your midpoint together, and the hard part is over. You win about 83 games in 100, against 71 if you stop on your 17 point and make your 4 point.',
    },
  ],
};
