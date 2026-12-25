import type { Lesson } from '../types';

export const advNonCommitment: Lesson = {
  id: 'adv-non-commitment',
  title: 'Keep your options open',
  teaches: ['flexibility'],
  takeaway: 'When you are not sure, keep two plans alive.',
  themes: ['non-commitment', 'splitting', 'flexibility'],
  concept: {
    text: "Early in the game you can't know which plan will work. So stay _flexible_, and keep more than one alive.\n\n- Split back checkers can still anchor or run.\n- A builder that helps with three points beats a checker stuck on one.\n- When two plays look close, pick the one that gives you more good rolls next turn.",
    xgid: 'XGID=-b----EAD---eC---b-d--b-B-:0:0:1:00:0:0:0:0:10',
    highlight: [24, 8],
  },
  example: {
    xgid: 'XGID=-b--A-C-Db--dE---d-c----B-:0:0:1:52:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 5-2. The 2 is easy: it covers the blot on your 4 point. But which checker should play the 5?', highlight: [13, 8, 3] },
      { caption: 'Bring one from your midpoint to your 8 point. From there it can help you make your 7, 5, 3 or 2 point later.', move: '13/8', highlight: [8] },
      { caption: 'The 2 covers the blot, and your 4 point is made.', move: '6/4', highlight: [4] },
      { caption: 'No roll hits you, and you win about 53 games in 100. Playing the 5 as 8/3 leaves a blot deep in your board, where it has little left to do. That gives them 12 shots, and wins 50.', highlight: [8, 4] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-b--A-C-Cb--dF---c-d----B-:0:0:1:62:0:0:0:0:10',
      best: '24/18 6/4',
      why: 'The 2 covers your 4 point. With the 6, split your back checkers: they can still anchor or run, and all your builders stay in place. You win about 52 games in 100, against 51 for bringing a blot to your bar point. Many rolls can hit your back checkers, but they have come so little way that a hit costs you little.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----E-CA--eD---b-dbA--A-:0:0:1:32:0:0:0:0:10',
      best: '24/21 13/11',
      why: 'The 3 brings your back checkers together: an anchor on your 21 point. The 2 puts a builder on your 11 point, so more rolls make a new point next turn. You win about 49 games in 100. Adding a sixth checker to your 6 point builds nothing, and wins 46.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-b----C-Db--dF---c-d----B-:0:0:1:41:0:0:0:0:10',
      best: '24/20 24/23',
      why: 'Move both back checkers up, to different points. Next turn you can anchor on either one, or run. Many rolls can hit them, but checkers that far back have little to lose. You win about 48 games in 100, against 47 if you put a lone checker on your 4 point and tie yourself to one plan.',
    },
  ],
};
