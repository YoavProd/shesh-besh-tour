import type { Lesson } from '../types';

export const advTiming: Lesson = {
  id: 'adv-timing',
  title: "Timing: don't crunch your board",
  track: 'advanced',
  themes: ['timing', 'spares', 'home-board'],
  concept: {
    text: 'Timing is the number of pips you can play before you are forced to break a good point. While your back checkers are still back, the only pips you can spend freely come from spares outside your home board. Spend those first. Every checker you bury deep in your home board, a crunch, uses up timing you will need later, when you have no outside spares left and must break points. Keep the board intact and the timing comes back to you.',
    xgid: 'XGID=-b---AC-CB--eD---c-e----B-:0:0:1:00:0:0:0:0:10',
    highlight: [13, 8],
  },
  example: {
    xgid: 'XGID=-b---AC-CB--eD---c-e----B-:0:0:1:51:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 5-1 with the race nearly even: you have 165 pips, your opponent 167. The spares to use are the one on your 13 point and the one on your 6 point.', highlight: [13, 6] },
      { caption: 'The 5 runs the 13 point spare to the 8 point. It stays outside your home board, so the timing it carries is still yours to use later.', move: '13/8', highlight: [8] },
      { caption: 'The 1 brings the 6 point spare to the 5 point, making a home-board point with a checker you did not need for timing.', move: '6/5', highlight: [5] },
      { caption: 'The 2-ply equity is +0.43 (60.8% wins, 18.4% gammons). The crunch 8/3 6/5 scores +0.27 (56.4% wins): it buries a checker on your 3 point to save a few pips.', highlight: [3, 5] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-----AC-D----E-bbbb--Ba---:0:0:1:63:0:0:0:0:10',
      best: '13/7 8/5',
      why: 'You are 91 pips behind (162 to 71) with two checkers held on your opponent\'s 4 point, so your timing is the whole game. 13/7 8/5 spends only outside spares and scores -0.66 at 2-ply (41.2% wins), while the crunch 8/2 8/5 buries a checker on your 2 point and scores -0.81.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-----AC-DA---D-bbbb--Ba---:0:0:1:61:0:0:0:0:10',
      best: '13/7 6/5',
      why: 'You are 87 pips behind (158 to 71), so keep the outside checkers where they are. 13/7 6/5 makes your 5 point and scores -0.60 at 2-ply (42.0% wins). The rejected play 9/3 6/5 empties your 9 point and sends that lone checker to the 3 point for -0.67, losing 0.07 of equity.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-----AD-D----D-bbbb--Ba---:0:0:1:64:0:0:0:0:10',
      best: '13/7 8/4',
      why: 'At 84 pips behind (155 to 71), the bad play is the one that spends home-board checkers. 13/7 8/4 uses one 8 point spare to slot your 4 point and scores -0.59 at 2-ply (40.8% wins). The crunch 8/2 6/2 makes a deep 2 point and scores -0.73, while the quiet 13/7 13/9 still trails at -0.66.',
    },
  ],
};
