import type { Lesson } from '../types';

export const cubeDoubling: Lesson = {
  id: 'cube-doubling',
  title: 'When to double',
  teaches: ['cube', 'double', 'take', 'pass', 'market'],
  takeaway: 'Double when you lead and one good roll would make them pass.',
  themes: ['cube', 'doubling', 'market-losers'],
  concept: {
    text: 'The _cube_ shows what the game is worth. Before you roll, you may _double_: offer to play for twice as much. They _take_ and play on, or _pass_ and lose the old amount. Double when you are clearly ahead and one good roll would make them pass. In a race, lead by about 8 steps for every 100 you need.',
    xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:00:0:0:0:0:10',
  },
  example: {
    // Two of their checkers are on the bar; the cube is in the middle.
    xgid: 'XGID=b----BD-C---eD---c-e----B-:0:0:1:00:0:0:0:0:10',
    steps: [
      { caption: 'Two of their checkers are on the bar, and you own two home points. The cube is in the middle, so either of you may double. Should you?' },
      { caption: 'You win about 68 games in 100 from here, and 32 of those are gammons.' },
      { caption: 'They would still take. They win about 32 games in 100, and playing on for 2 points costs them slightly less than giving up 1.' },
      { caption: "But don't wait. After one good roll of yours they would pass, and you would win just 1 point. That is called _losing your market_, so double now." },
    ],
  },
  quiz: [
    {
      kind: 'cube',
      // The opening position.
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:00:0:0:0:0:10',
      best: 'no double',
      why: 'This is the start of the game, and it is almost even: you win about 52 games in 100. If you double and they take, only they can double next. Wait until you are clearly ahead.',
    },
    {
      kind: 'cube',
      // Four home points made and a checker on the bar.
      xgid: 'XGID=aa--ABD-B---eD---c-e----B-:0:0:1:00:0:0:0:0:10',
      best: 'double',
      why: 'They are on the bar and your attack is rolling: you win about 66 games in 100, and 30 of those are gammons. One more good roll and they would pass, so double while they can still take.',
    },
    {
      kind: 'cube',
      // A position full of contact, about 68% to win.
      xgid: 'XGID=ab--ABC-C---eD---c-d----B-:0:0:1:00:0:0:0:0:10',
      best: 'double',
      why: 'You win about 68 games in 100, and 30 of those are gammons. Three of their checkers are stuck back, one of them on the bar, and that just tips it: they should pass, and you collect the point. If they take, you do even better.',
    },
    {
      kind: 'cube',
      // A crushing attack.
      xgid: 'XGID=aa-ABBC-B---eC---c-e----B-:0:0:1:00:0:0:0:0:10',
      best: 'no double',
      why: 'You win about 75 games in 100, and 44 of those are gammons. If you double, they pass and you win 1 point. Play on instead: a gammon pays 2, so you are too good to double.',
    },
  ],
};
