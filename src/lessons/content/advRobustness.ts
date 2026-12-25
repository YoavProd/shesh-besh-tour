import type { Lesson } from '../types';

export const advRobustness: Lesson = {
  id: 'adv-robustness',
  title: 'A shot is a price, not a stop sign',
  teaches: ['robustness'],
  takeaway: 'Count the shots, then ask what you get for them.',
  themes: ['robustness', 'safety', 'shots'],
  concept: {
    text: 'The safest play is not always the best one. Before you rule out a risk, ask three questions:\n\n- How many of the 36 rolls hit me?\n- What do I lose if one does?\n- What do I give up by playing safe?\n\nA _robust_ position has good points and stays strong even after a bad roll. It is often worth a few shots to get one.',
    xgid: 'XGID=-BaB-BB-D----B-c-f-e----A-:0:0:1:00:0:0:0:0:10',
    highlight: [24, 8],
  },
  example: {
    xgid: 'XGID=-b--B-CAC---eD---c-cb---B-:0:0:1:53:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 5-3. The checker on your bar point is alone, and their two back checkers are aiming at it.', highlight: [7] },
      { caption: 'The 5 brings a spare from your 8 point to your 3 point.', move: '8/3', highlight: [3] },
      { caption: 'The 3 joins it from your 6 point. You have a new home point, and the blot on your bar point stays where it is.', move: '6/3', highlight: [3, 7] },
      { caption: 'They have 15 shots, and you still win about 48 games in 100. The safe play, 13/8 7/4, leaves no shots but makes no new point, and wins 46.', highlight: [3, 7] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-b--BABAC---eD---c-cb---B-:0:0:1:42:0:0:0:0:10',
      best: '13/9 7/5',
      why: 'Two plays cover your 5 point. The better one also brings a builder to your 9 point, for a price of only 2 shots. You win about 56 games in 100, against 55 for 8/4 7/5, which leaves none.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b-AB-BAC---eD---c-cb---B-:0:0:1:51:0:0:0:0:10',
      best: '8/3 8/7',
      why: 'Cover two blots at once: your 3 point and your bar point. With your 4 and 6 points, that makes four points in front of their back checkers, for a price of 4 shots at the checker left on your 8 point. You win about 54 games in 100, against 51 for the safe 8/3 7/6.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b--C-BAC---eD---c-cb---B-:0:0:1:51:0:0:0:0:10',
      best: '13/8/7',
      why: 'This time the safe play is also the strong one. Cover your bar point from your midpoint: no shots, and three points in a row. You win about 51 games in 100. Making your 3 point instead gives them 15 shots, and wins 48.',
    },
  ],
};
