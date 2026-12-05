import type { Lesson } from '../types';

export const advConnectivity: Lesson = {
  id: 'adv-connectivity',
  title: 'Connectivity: keep your army together',
  track: 'advanced',
  themes: ['connectivity', 'stragglers', 'back checkers', 'shots'],
  concept: {
    text: 'Connectivity decides how many rolls the opponent has to hit you. Checkers within six pips of each other can cover and rescue one another.\n\n- A blot near the rest of your army is hit far less often than a lone straggler.\n- Count the shots out of 36 before you choose.\n\nA lone checker on your 22 point faces **27** rolls. Brought home to the midpoint, it faces **none**.',
    xgid: 'XGID=-ab-BCC-B--AbC---c-bc-b-A-:0:0:1:00:0:0:0:0:10',
    highlight: [24, 13],
  },
  example: {
    xgid: 'XGID=-a-a--EBC---dC---cAdb---A-:0:0:1:36:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 6-3. Your back checkers are split: one on your 24 point and one on your 18 point, the opponent\'s bar point.', highlight: [24, 18] },
      { caption: 'The 6 joins the back checker to its partner, making an anchor on the 18 point and leaving nothing on the 24 point.', move: '24/18', highlight: [18] },
      { caption: 'The 3 brings a builder down from the midpoint to the 10 point. The only blot left is on the 10 point, and 8 of the 36 rolls hit it.', move: '13/10', highlight: [10] },
      { caption: 'Score at 2-ply: **+0.25** for 24/18 13/10.\n\nHitting with 6/3* 24/18 leaves a blot on the 3 point that 19 of 36 rolls can hit. It scores +0.18.', highlight: [18, 13] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-D---eE---c-e--A---:0:0:1:54:0:0:0:0:10',
      best: '22/18/13',
      why: 'Running the lone checker from 22 through 18 to the midpoint leaves no blot, so 0 of 36 rolls hit. The split 13/8 13/9 leaves blots on 9 and 22 that 31 of 36 rolls hit. Score at 2-ply: **+0.497** (65.4% wins) for the run, against +0.270 (56.8%) for the split.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-D---eD---c-e--A-A-:0:0:1:64:0:0:0:0:10',
      best: '24/18 22/18',
      why: 'Both back checkers land together on the 18 point, so 0 of 36 rolls hit. The point-making alternative 8/2 6/2 leaves back blots on 22 and 24 that 31 rolls hit. Score at 2-ply: **+0.305** (58.1% wins) for the anchor, against +0.153 for the 2 point.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-D---eE---c-eA-----:0:0:1:64:0:0:0:0:10',
      best: '20/14/10',
      why: 'The straggler on 20 runs all 10 pips to the 10 point, leaving one blot that only 5 of 36 rolls hit. Splitting with 20/14 13/9 leaves blots on 9 and 14 that 14 of 36 rolls hit. Score at 2-ply: **+0.631** for the full run, against +0.454 for the split.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----D-D---eD---cBe-A----:0:0:1:66:0:0:0:0:10',
      best: '21/15/9 13/7(2)',
      why: 'The 21 checker runs to 9 with two 6s, leaving a single blot on 9 that just 5 of 36 rolls hit. Using all four 6s for 13/7(4) strands the 21 checker alone, and 25 of 36 rolls hit it. Score at 2-ply: **+0.690** (66.7% wins) for the run, against +0.529 for 13/7(4).',
    },
  ],
};
