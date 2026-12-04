import type { Lesson } from '../types';

export const advNonCommitment: Lesson = {
  id: 'adv-non-commitment',
  title: 'Non-commitment: keep your options open',
  track: 'advanced',
  themes: ['non-commitment', 'splitting', 'flexibility'],
  concept: {
    text: 'Early in a game, you rarely know which plan will work best. A play that keeps several plans alive, such as splitting your back checkers or adding a builder, often beats one that bets everything on a single plan, even when it looks riskier.',
    xgid: 'XGID=-b----EAD---eC---b-d--b-B-:0:0:1:00:0:0:0:0:10',
    highlight: [24, 8],
  },
  example: {
    xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:54:0:0:0:0:10',
    steps: [
      { caption: 'Your first roll is 5-4. You could run one back checker 9 pips, or bring two checkers down from the midpoint.', highlight: [24, 13] },
      { caption: 'The 5 brings a builder from the midpoint to your 8 point.', move: '13/8', highlight: [8] },
      { caption: 'The 4 splits a back checker to the 20 point.', move: '24/20', highlight: [20] },
      { caption: 'You now have builders for your board and a split for an anchor or an escape, so both plans stay open. It scores +0.04, against +0.00 for running 24/15.', highlight: [20, 8] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-b----EAD---eC---b-d--b-B-:0:0:1:36:0:0:0:0:10',
      best: '24/21 13/7',
      why: 'The 6 makes your bar point and the 3 splits your back checkers, so you can anchor or escape later. Slotting with 8/5 bets everything on covering it next turn: +0.04 against +0.13.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-CA--eD---b-dbA--A-:0:0:1:32:0:0:0:0:10',
      best: '24/21 13/11',
      why: 'Making the 21 anchor and adding a builder on the 11 point keeps many ways to make new points next turn. 24/21 8/6 puts a sixth checker on the 6 point, where it builds nothing: −0.10 against 0.00.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b---BD-B---cE-aaabcb---B-:0:0:1:15:0:0:0:0:10',
      best: '24/23 13/8',
      why: 'Splitting to the 23 point gives your back checkers more ways to anchor or escape before their board gets stronger. 6/5 13/8 is safe today but leaves both stuck: −0.40 against −0.28.',
    },
  ],
};
