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
      { caption: '...and your 4 point is made. Three home points are closed, so the checker on the bar enters on only 27 of 36 rolls. The engine rates this +0.73, against +0.55 for 24/21 6/5.', move: '5/4', highlight: [6, 5, 4] },
    ],
  },
  quiz: [
    {
      kind: 'checker',
      xgid: 'XGID=aa---BD-C---eD---c-e----B-:0:0:1:42:0:0:0:0:10',
      best: '8/4 6/4',
      why: 'A third home point (the 4 point) lets the checker on the bar in on only 27 of 36 rolls, down from 32. It scores +0.78, against +0.58 for the quiet 24/20 13/11.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=aa---BD-C---eD---c-e----B-:0:0:1:53:0:0:0:0:10',
      best: '8/3 6/3',
      why: 'Making your 3 point closes another entry number, so only 27 of 36 rolls get in. It scores +0.75, against +0.60 for 13/5, which only builds.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=aa---BD-C---eD---c-e----B-:0:0:1:55:0:0:0:0:10',
      best: '8/3(2) 6/1* 6/1',
      why: 'Two 5s make your 3 point and the other two hit a second checker on your 1 point and cover it: two of theirs on the bar. It scores +1.04, against +0.90 for 13/8(2) with the same hit.',
    },
    {
      kind: 'checker',
      xgid: 'XGID=aa---BD-C---eD---c-e----B-:0:0:1:61:0:0:0:0:10',
      best: '13/7 8/7',
      why: 'Making your bar point puts 8, 7, 6 and 5 in a row, a wall in front of the checker that enters. It scores +0.76, against +0.56 for running 24/18.',
    },
  ],
};
