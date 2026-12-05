import type { Lesson } from '../types';

export const advNonCommitment: Lesson = {
  id: 'adv-non-commitment',
  title: 'Non-commitment: keep your options open',
  track: 'advanced',
  themes: ['non-commitment', 'splitting', 'flexibility'],
  concept: {
    text: 'Early on you rarely know which plan will work, so the strongest play often keeps **several plans alive**.\n\n- A split back checker keeps two ways to anchor or escape.\n- A builder that aims at many points beats one aimed at a single point.\n- A waiting move can leave more good rolls next turn than a commitment.\n\nCompare candidate plays by equity first, then count how many rolls next turn still work for you.',
    xgid: 'XGID=-b----EAD---eC---b-d--b-B-:0:0:1:00:0:0:0:0:10',
    highlight: [24, 8],
  },
  example: {
    xgid: 'XGID=-b--A-C-Db--dE---d-c----B-:0:0:1:52:0:0:0:0:10',
    steps: [
      { caption: 'Your roll is 5-2. The 5 can bring a checker from the 13 point to the 8 point, or send one from the 8 point to the 3 point. The 2 plays 6/4 either way.', highlight: [13, 8, 3] },
      { caption: '13/8 keeps the checker outside as a builder aimed at the 7, 5, 3 and 2 points. It avoids leaving a lone checker deep on the 3 point.', move: '13/8', highlight: [8] },
      { caption: 'The 2 moves a spare from the 6 point to the 4 point, making the 4 point with the checker already there.', move: '6/4', highlight: [4] },
      { caption: 'After this play, 20 of 36 rolls make a new point next turn.\n\nScore at 2-ply: **+0.17** (53.5% wins) for 13/8 6/4, against +0.05 for 8/3 6/4, which also leaves a blot that 12 of 36 rolls hit.', highlight: [8, 4] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-b--A-C-Cb--dF---c-d----B-:0:0:1:62:0:0:0:0:10',
      best: '24/18 6/4',
      why: 'Moving a back checker keeps all six midpoint checkers as builders, and 6/4 makes the 4 point. The alternative 13/7 6/4 leaves a blot on the 7 point. Score at 2-ply: **+0.10** (52.4% wins) for 24/18 6/4, against +0.05 (50.7%).',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-CA--eD---b-dbA--A-:0:0:1:32:0:0:0:0:10',
      best: '24/21 13/11',
      why: 'Making the 21 anchor and adding a builder on the 11 point keeps many ways to make new points next turn. The alternative 24/21 8/6 puts a sixth checker on the 6 point, where it builds nothing. Score at 2-ply: **0.00** (48.8% wins), against -0.10 (46.3%).',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----C-Db--dF---c-d----B-:0:0:1:41:0:0:0:0:10',
      best: '24/20 24/23',
      why: 'Spreading both back checkers to the 20 and 23 points keeps two ways to anchor or escape while you wait. The alternative 8/4 24/23 slots the 4 point, which 14 of 36 rolls hit. Score at 2-ply: **-0.06** (48.5% wins), against -0.14 (46.5%).',
    },
  ],
};
