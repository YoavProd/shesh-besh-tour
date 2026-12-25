import type { Lesson } from '../types';

export const pickAPlan: Lesson = {
  id: 'pick-a-plan',
  title: 'Picking your plan',
  teaches: [],
  takeaway: 'Attack their blots or trap their back checkers. Otherwise: ahead, run; behind, hold.',
  themes: ['game plan', 'race'],
  concept: {
    text: 'Ask four questions, in this order:\n\n- **Do they have blots in your home board?** Attack.\n- **Are their back checkers stuck behind your points?** Build a prime.\n- **Are you ahead in the race?** Run home.\n- **Are you behind?** Hold an anchor and wait.\n\nAsk again every turn. One roll can change the plan.',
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
      why: "You lead the race, but both their back checkers stand alone in your home board, so attack first. Hit on your 4 point with two checkers, and you own three home points in a row. You win about 70 games in 100, and 32 of those are gammons; hitting loose with 13/9 6/4* wins 60.",
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b--BBC-C---dC---d-e----B-:0:0:1:61:0:0:0:0:10',
      best: '13/7 8/7',
      why: "You lead the race here too, but their back checkers are stuck on your 1 point, so build the wall first. Your bar point fills the hole: five points in a row, from 8 down to 4. You win about 75 games in 100, against 65 for the safe 13/7/6.",
    },
    {
      kind: 'checker',
      xgid: 'XGID=---BABB-B-Ab-C--b--dcBbb--:0:0:1:13:0:0:0:0:10',
      best: '8/7/4',
      why: "You need 139 steps and they need 95, so hold. Keep your anchor on the 21 point and build at home: a second checker on your 4 point gives you four points in a row, from 6 down to 3. You win about 32 games in 100, against 22 if you break the anchor with 8/7 21/18.",
    },
    {
      kind: 'checker',
      xgid: 'XGID=-B--ABC-C---fB--a-bdbB----:0:0:1:44:0:0:0:0:10',
      best: '21/17/13(2)',
      why: 'You lead 126 to 135 and rolled 4-4, so run. Both back checkers reach your midpoint together, and the hard part is over. You win about 83 games in 100, against 71 if you stop on your 17 point and make your 4 point.',
    },
  ],
};
