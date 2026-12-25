import type { Lesson } from '../types';

export const advBearIn: Lesson = {
  id: 'adv-bear-in',
  title: 'Bearing in without leaving shots',
  teaches: ['bear-in', 'gap', 'stack'],
  takeaway: 'Send your spares to blots and gaps. Never pile them up.',
  themes: ['bear-in', 'bear-off', 'gaps'],
  concept: {
    text: "_Bearing in_ means bringing your checkers into your home board. If they still hold an anchor there, every blot is in danger.\n\n- Cover blots with spares.\n- Fill the _gaps_, the empty points between yours.\n- Don't _stack_ many checkers on one point.\n\nA blot one step in front of their anchor is hit by 11 of 36 rolls.",
    xgid: 'XGID=--bAABEcDdcc-B------------:0:0:1:00:0:0:0:0:10',
    highlight: [3, 4],
  },
  example: {
    // You rolled 5-2 with lone checkers on your 3 and 4 points and spares on 8 and 6.
    // Their anchor on your 2 point hits any blot you leave on 3 or higher with the right number.
    xgid: 'XGID=--bAABDcDdcc-C------------:0:0:1:52:0:0:0:0:10',
    steps: [
      { caption: 'They hold an anchor on your 2 point. You rolled 5-2. You have blots on your 3 and 4 points, and spares on your 8 and 6 points.', highlight: [3, 4, 8, 6] },
      { caption: 'The 5 brings a spare from your 8 point and covers the blot on your 3 point.', move: '8/3', highlight: [3] },
      { caption: 'The 2 brings a spare from your 6 point and covers your 4 point. No roll can hit you now.', move: '6/4', highlight: [4] },
      { caption: 'You win about 65 games in 100, and 53 of those are gammons. Playing 13/8 6/4 instead covers only your 4 point. That gives them 11 shots.', highlight: [3] },
      { caption: 'Covering only your 3 point, with 8/3 8/6, also gives them 11 shots. You win about 62 games in 100.', highlight: [4] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=--bABBC-D---eC---d-d------:0:0:1:64:0:0:0:0:10',
      best: '13/7/3',
      why: 'Use the whole roll on one checker: it runs from your midpoint to your 3 point and covers the blot there. No roll hits you. You win about 82 games in 100, against 76 for 13/7 8/4, which gives them 20 shots.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=--b-ABDBD---eB---d-d------:0:0:1:51:0:0:0:0:10',
      best: '8/3 4/3',
      why: 'Your blot on the 4 point is in danger. Move it to your 3 point and bring a spare from your 8 point to join it. No roll hits you, and you win about 79 games in 100. Stacking your 5 point instead (8/3 6/5) gives them 20 shots, and wins 74.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=--bAABD-D-A-eB---d-d------:0:0:1:65:0:0:0:0:10',
      best: '10/4 8/3',
      why: 'Both blots in your home board get a partner: 10/4 covers one and 8/3 covers the other. No roll hits you, and you win about 82 games in 100. Playing 10/4 13/8 instead leaves two blots and 13 shots, and wins 76.',
    },
  ],
};
