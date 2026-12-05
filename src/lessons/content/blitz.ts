import type { Lesson } from '../types';

export const blitz: Lesson = {
  id: 'blitz',
  title: 'The blitz: attack while they are on the bar',
  themes: ['blitz', 'attack', 'home-board'],
  concept: {
    text: 'When a checker of theirs is on the bar, attack. Make home-board points so it cannot enter, and hit a second checker if you can. With three points made they enter on only 27 of 36 rolls, and every extra point hurts more.',
    xgid: 'XGID=aa---BD-C---eD---c-e----B-:0:0:1:00:0:0:0:0:10',
    highlight: [6, 5],
  },
  example: {
    // They have a checker on the bar; you roll 1-1.
    xgid: 'XGID=aa---BD-C---eD---c-e----B-:0:0:1:11:0:0:0:0:10',
    steps: [
      { caption: 'They have a checker on the bar and you hold your 6 and 5 points. You rolled 1-1: four moves of 1.', highlight: [6, 5] },
      { caption: 'Shift a checker from the 6 point to the 5 point...', move: '6/5', highlight: [5] },
      { caption: '...and on to the 4 point.', move: '5/4', highlight: [4] },
      { caption: 'Do the same with a second checker...', move: '6/5', highlight: [5] },
      { caption: '...and your 4 point is made. The engine rates this full play +0.73 at 2-ply, the best 1-1 play here.', move: '5/4', highlight: [6, 5, 4] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=aba---E-C---eE---c-c----B-:0:0:1:64:0:0:0:0:10',
      best: '8/2* 6/2',
      why: 'Hit and cover in one play: 8/2* takes their blot off your 2 point and 6/2 makes the point. It scores +0.46 at 2-ply, against +0.32 for the quiet 24/18 13/9.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=ab----EaC---eE---c-c----B-:0:0:1:64:0:0:0:0:10',
      best: '13/7* 13/9',
      why: 'With one checker on the bar and two back on your ace point, attack: 13/7* hits their blot on your bar point and 13/9 brings a builder down. It scores +0.57 at 2-ply, and all four best 2-ply plays hit.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=ab----E-C---eE---cac----B-:0:0:1:63:0:0:0:0:10',
      best: '24/18* 13/10',
      why: 'Their blot on your 18 point is in reach of a back checker, so 24/18* hits it from far back and 13/10 keeps building. It scores +0.47 at 2-ply, against +0.42 for the hit-and-run 24/18*/15.',
    },
  ],
};
