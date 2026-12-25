import type { Lesson } from '../types';

export const openingReplies2: Lesson = {
  id: 'opening-replies-2',
  title: 'Replying with doubles and long hits',
  teaches: ['anchor', 'midpoint', 'builder', 'split'],
  takeaway: 'Doubles do two jobs at once. Find both before you move.',
  themes: ['opening', 'doubles', 'replies'],
  concept: {
    text: "Doubles give you four moves, so use them to do two good things at once. One favourite is an _anchor_: two of your checkers together in their home board. It can't be hit, and it gives you a safe place to land. Without doubles, see if a back checker can run far enough to hit.",
    // They opened 3-1 (6/5 8/5, making their 5 point). Your two back checkers are the anchor in the text.
    xgid: 'XGID=-b----E-C---eE---b-db---B-:0:0:1:00:0:0:0:0:10',
    highlight: [24],
  },
  example: {
    // They opened 5-3 (6/3 8/3) and made their 3 point; you roll 4-4.
    xgid: 'XGID=-b----E-C---eE---b-d--b-B-:0:0:1:44:0:0:0:0:10',
    steps: [
      { caption: 'They opened with 5-3 and made their 3 point. There is no blot to hit. You rolled 4-4, so you play four 4s.' },
      { caption: 'Start with your back checkers. The first one moves up to your 20 point.', move: '24/20', highlight: [20] },
      { caption: 'The second one joins it, and you have an anchor. Nothing can hit it, and you can always land there from the bar.', move: '24/20', highlight: [20] },
      { caption: 'Now bring two checkers down from your 13 point, called the _midpoint_.', move: '13/9', highlight: [9] },
      { caption: 'On your 9 point they become _builders_: checkers close enough to help you make a new point next turn.', move: '13/9', highlight: [9] },
      { caption: 'You win about 58 games in 100 from here. Using the last two 4s to make your 4 point instead leaves a blot on your 8 point, and wins 54.', highlight: [20, 9] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      // They opened 2-1 (24/23 13/11); you roll 6-4.
      xgid: 'XGID=-aa---E-C---dEa--c-e----B-:0:0:1:64:0:0:0:0:10',
      best: '24/18/14*',
      why: 'Your back checker can run 10 steps and hit their blot on your 14 point. That sends them back and gets one of your last two checkers moving. You win about 55 games in 100; hitting on your 2 point instead wins 51.',
    },
    {
      kind: 'checker',
      // They opened 5-2 (24/22 13/8); you roll 3-3.
      xgid: 'XGID=-a-a--E-C---dE---d-e----B-:0:0:1:33:0:0:0:0:10',
      best: '8/5(2) 6/3* 6/3',
      why: 'Four 3s do two jobs. Two checkers make your golden point, and two more hit their blot on your 3 point and stay there together. You win about 60 games in 100, and 23 of those are gammons.',
    },
    {
      kind: 'checker',
      // They opened 4-1 (24/23 13/9); you roll 5-3.
      xgid: 'XGID=-aa---E-C---dE--ac-e----B-:0:0:1:53:0:0:0:0:10',
      best: '24/21/16*',
      why: 'Run 8 steps with one back checker and you hit their blot on your 16 point. This does _split_ your back checkers, so each stands alone, but their hit checker must come in from the bar first. You win about 55 games in 100; staying home to make your 3 point wins 48.',
    },
    {
      kind: 'checker',
      // They opened 3-1 (6/5 8/5); you roll 4-4.
      xgid: 'XGID=-b----E-C---eE---b-db---B-:0:0:1:44:0:0:0:0:10',
      best: '13/9/5(2)',
      why: 'They already own their golden point, so make yours: bring two checkers all the way from the midpoint. You win about 49 games in 100. Making your 9 and 2 points instead wins 47.',
    },
  ],
};
