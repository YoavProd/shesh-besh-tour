import type { Lesson } from '../types';

export const shots: Lesson = {
  id: 'shots',
  title: 'Shots: how many rolls hit you?',
  teaches: ['direct-shot', 'indirect-shot'],
  takeaway: "Can't be safe? Leave your blot seven or more steps away.",
  themes: ['shots', 'safety'],
  concept: {
    text: 'Count the steps from their checker to your blot.\n\n- **Six or fewer** is a _direct shot_: one number on either die hits. At least 11 of 36 rolls do.\n- **Seven or more** is an _indirect shot_: they need both dice together. At most 6 of 36 rolls do.\n\nSo a blot far away is much safer.',
    // Your blot on 9: their two checkers on your 1 point are 8 steps away.
    xgid: 'XGID=-b--BCE-DA--d----d-e------:0:0:1:00:0:0:0:0:10',
    highlight: [9, 1],
  },
  example: {
    xgid: 'XGID=-b--BCE-C---dB---d-e------:0:0:1:54:0:0:0:0:10',
    steps: [
      { caption: 'You rolled 5-4. Your two checkers on the midpoint want to come home, but one of them will end up alone. Where is it safest?', highlight: [13] },
      { caption: 'The 5 is easy: one checker joins your 8 point.', move: '13/8', highlight: [8] },
      { caption: 'Leave the other one behind, and it stands one step in front of their checkers on your 12 point. That is a direct shot: 12 of 36 rolls hit it.', highlight: [13, 12] },
      { caption: 'So bring it to your 9 point with the 4.', move: '13/9', highlight: [9] },
      { caption: 'Now only their checkers on your 1 point can hit it, from 8 steps away. That is an indirect shot.', highlight: [9, 1] },
      { caption: 'Your own points block most of the ways to get there, so just 2 of 36 rolls hit: 6-2 and 2-6. You win about 81 games in 100, against 75 if you leave the direct shot.', highlight: [9] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=-b-B--D-B---dF--A-bcbb----:0:0:1:34:0:0:0:0:10',
      best: '16/13/9',
      why: 'Your blot on the 16 point is 4 steps in front of four of their checkers. Bring it to your 9 point instead: now they need an indirect shot from 8 steps away, just 5 of 36 rolls. You win about 57 games in 100; leaving it there with 13/10/6 gives them 14 shots, and wins 49.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=--b--CB-C-B-cC---bbdB-b---:0:0:1:64:0:0:0:0:10',
      best: '10/4 8/4',
      why: 'Make your 4 point. It leaves one blot, on your 10 point, but it is 8 steps from their checkers and only 2 of 36 rolls hit it. You win about 68 games in 100; 13/7/3 puts a blot one step in front of them, a direct shot for 11 rolls, and wins 61.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=-BBb--BBC--A-C--a-bdcab---:0:0:1:43:0:0:0:0:10',
      best: '13/9/6',
      why: 'The blot on your 11 point is 8 steps from their checkers, so leave it: only 2 of 36 rolls hit. Move a checker from your midpoint to safety instead. You win about 64 games in 100; 11/7 13/10 leaves an indirect shot too, but for 4 rolls, and wins 61, while 11/7/4 leaves a direct shot and wins 52.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=--CbBBD-----B---cB-bbbaba-:0:0:1:65:0:0:0:0:10',
      best: '17/11 17/12',
      why: "Move both checkers off your 17 point: the one alone on your 11 point is an indirect shot, 5 of 36 rolls. You win about 66 games in 100. Playing 12/6/1 leaves one shot fewer, but it buries a checker on your 1 point and wins 60; 17/11/6 leaves a direct shot for 11 rolls, and wins 56.",
    },
  ],
};
