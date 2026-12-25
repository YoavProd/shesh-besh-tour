import type { Lesson } from '../types';

export const advConnectivity: Lesson = {
  id: 'adv-connectivity',
  title: 'Stay connected: keep your checkers together',
  teaches: ['connectivity'],
  takeaway: 'Never leave one checker far behind the rest.',
  themes: ['connectivity', 'stragglers', 'back checkers', 'shots'],
  concept: {
    text: 'Checkers within six steps of each other are _connected_: one number on the dice can bring them together. A checker left far behind has nobody to help it.\n\n- Bring your last checkers along with the rest.\n- If you must leave a blot, leave it near friends.\n- Compare plays by their shots, out of 36.\n\nHere, the checker on your 24 point is 11 steps from the next one. It is on its own.',
    xgid: 'XGID=-ab-BCC-B--AbC---c-bc-b-A-:0:0:1:00:0:0:0:0:10',
    highlight: [24, 13],
  },
  example: {
    xgid: 'XGID=-a-a--EBC---dC---cAdb---A-:0:0:1:36:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 6-3. Your two back checkers are apart, on your 24 and 18 points.', highlight: [24, 18] },
      { caption: 'The 6 brings them together. On your 18 point they are safe, and only 5 steps from your midpoint.', move: '24/18', highlight: [18] },
      { caption: 'The 3 brings a builder down to your 10 point. It is your only blot, and 8 of 36 rolls hit it.', move: '13/10', highlight: [10] },
      { caption: 'You win about 57 games in 100. Hitting on your 3 point instead of moving the builder gives them 19 shots, and you win 55.', highlight: [18, 13] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-D---eE---c-e--A---:0:0:1:54:0:0:0:0:10',
      best: '22/18/13',
      why: 'Your last checker runs from your 22 point to your midpoint and joins the others. No roll hits you, and you win about 65 games in 100. Leaving it behind to bring two builders down (13/8 13/9) gives them 31 shots, and wins 57.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-D---eD---c-e--A-A-:0:0:1:64:0:0:0:0:10',
      best: '24/18 22/18',
      why: 'Your two back checkers meet on your 18 point, so 0 of 36 rolls hit you. That wins about 58 games in 100. Making your 2 point leaves both of them alone, with 31 shots, and wins 53.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-D---eE---c-eA-----:0:0:1:64:0:0:0:0:10',
      best: '20/14/10',
      why: 'One checker is far behind, on your 20 point. Run it all the way to your 10 point, close to the others: only 5 of 36 rolls hit it, and you win about 67 games in 100. Stopping halfway (20/14 13/9) leaves two blots and 14 shots, and wins 62.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----D-D---eD---cBe-A----:0:0:1:66:0:0:0:0:10',
      best: '21/15/9 13/7(2)',
      why: 'Two 6s bring your last checker to your 9 point, and two more make your bar point. Only 5 of 36 rolls hit you, and you win about 67 games in 100. Stacking four checkers on your bar point leaves the last one alone with 25 shots, and wins 63.',
    },
  ],
};
