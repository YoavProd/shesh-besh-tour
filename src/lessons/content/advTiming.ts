import type { Lesson } from '../types';

export const advTiming: Lesson = {
  id: 'adv-timing',
  title: "Timing: don't crunch your board",
  track: 'advanced',
  themes: ['timing', 'spares', 'home-board'],
  concept: {
    text: 'Timing is the number of pips you can play before you are forced to break a good point.\n\n- While your back checkers are still back, you can spend freely only the pips of spares outside your home board. Spend those first.\n- Every checker buried deep in your home board (a **crunch**) uses up timing you will need later, when no outside spares are left.\n\nKeep your board intact and your timing lasts longer.',
    xgid: 'XGID=-b---AC-CB--eD---c-e----B-:0:0:1:00:0:0:0:0:10',
    highlight: [13, 8],
  },
  example: {
    xgid: 'XGID=-b---AC-CB--eD---c-e----B-:0:0:1:51:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 5-1 and the race is nearly even: you have 165 pips, your opponent 167. Your spares are one on the 13 point and one on the 6 point.', highlight: [13, 6] },
      { caption: 'The 5 runs the 13 point spare to the 8 point. It stays outside your home board, so the timing it carries is still yours to use later.', move: '13/8', highlight: [8] },
      { caption: 'The 1 brings the 6 point spare to the 5 point, making a home-board point with a checker you did not need for timing.', move: '6/5', highlight: [5] },
      { caption: 'Score at 2-ply: **+0.43** (60.8% wins, 18.4% gammons) for this play.\n\nThe crunch 8/3 6/5 scores +0.27 (56.4% wins): it buries a checker on your 3 point to save a few pips.', highlight: [3, 5] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-----AC-D----E-bbbb--Ba---:0:0:1:63:0:0:0:0:10',
      best: '13/7 8/5',
      why: 'You are 91 pips behind (162 to 71) with two checkers held on your opponent\'s 4 point, so your timing is the whole game. 13/7 8/5 spends only outside spares. The crunch 8/2 8/5 buries a checker on your 2 point. Score at 2-ply: **-0.66** (41.2% wins) for 13/7 8/5, against -0.81 for the crunch.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-----AC-DA---D-bbbb--Ba---:0:0:1:61:0:0:0:0:10',
      best: '13/7 6/5',
      why: 'You are 87 pips behind (158 to 71), so keep the outside checkers where they are. 13/7 6/5 makes your 5 point. The rejected 9/3 6/5 empties your 9 point and sends that lone checker to the 3 point. Score at 2-ply: **-0.60** (42.0% wins) for 13/7 6/5, against -0.67 for 9/3 6/5.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-----AD-D----D-bbbb--Ba---:0:0:1:64:0:0:0:0:10',
      best: '13/7 8/4',
      why: 'You are 84 pips behind (155 to 71), so the bad play is the one that spends home-board checkers. 13/7 8/4 uses one 8 point spare to slot your 4 point. The crunch 8/2 6/2 makes a deep 2 point, and the quiet 13/7 13/9 still trails. Score at 2-ply: **-0.59** (40.8% wins) for 13/7 8/4, against -0.73 for the crunch and -0.66 for 13/7 13/9.',
    },
  ],
};
