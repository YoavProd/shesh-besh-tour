import type { Lesson } from '../types';

export const advConnectivity: Lesson = {
  id: 'adv-connectivity',
  title: 'Connectivity: keep your army together',
  track: 'advanced',
  themes: ['connectivity', 'stragglers', 'back checkers'],
  concept: {
    text: 'Checkers within about six pips of each other can cover and rescue one another. A straggler far behind the rest has no friends to land on. When you can, close the gap between your back checkers and the rest of your army.',
    xgid: 'XGID=-ab-BCC-B--AbC---c-bc-b-A-:0:0:1:00:0:0:0:0:10',
    highlight: [24, 13],
  },
  example: {
    xgid: 'XGID=-a-a--EBC---dC---cAdb---A-:0:0:1:36:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 6-3. Your back checkers are split: one on the 24 point, one already on their bar point, the 18.', highlight: [24, 18] },
      { caption: 'The 6 joins the back checker to its partner, making an anchor on the 18 point.', move: '24/18', highlight: [18] },
      { caption: 'The 3 brings a builder down from the midpoint.', move: '13/10', highlight: [10] },
      { caption: 'The anchor sits five pips from your midpoint, a short hop home. This leaves 8 shots and scores +0.25; hitting with 6/3* leaves 19 shots and scores +0.18.', highlight: [18, 13] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-ab-BCC-B--AbC---c-bc-b-A-:0:0:1:35:0:0:0:0:10',
      best: '24/21/16',
      why: 'Your last back checker jumps to the 16 point, three pips from your midpoint, and now leaves 14 shots. Making the 8 point instead strands it on the 24 point, facing 34 shots: +0.64 against +0.74.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-Ba-B-B-B-ABcC-a-cbe--A---:0:0:1:62:0:0:0:0:10',
      best: '22/16/14',
      why: 'The straggler on the 22 point runs to the 14 point, right next to your midpoint, leaving 13 shots. Hitting with 8/2* keeps it stranded and leaves 19 shots: +0.37 against +0.48.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-aB-B-CB--AAbB---Bbcdba---:0:0:1:33:0:0:0:0:10',
      best: '17/14/11(2)',
      why: 'Both anchor checkers move 6 pips to make your 11 point, joining the rest of your army with just 2 shots left. Hitting deep with 7/4/1* leaves the anchor out on its own: +0.29 against +0.39.',
    },
  ],
};
