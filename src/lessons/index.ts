import { cubeTakePoint } from './content/cubeTakePoint';
import { openingReplies } from './content/openingReplies';
import { bearOff } from './content/bearOff';
import { blitz } from './content/blitz';
import { cubeDoubling } from './content/cubeDoubling';
import { cubeRedouble } from './content/cubeRedouble';
import { openingReplies2 } from './content/openingReplies2';
import { priming } from './content/priming';
import { racePipCount } from './content/racePipCount';
import { safePlays } from './content/safePlays';
import { advConnectivity } from './content/advConnectivity';
import { advNonCommitment } from './content/advNonCommitment';
import { advRobustness } from './content/advRobustness';
import { advReturnShots } from './content/advReturnShots';
import { advTiming } from './content/advTiming';
import { advBearIn } from './content/advBearIn';
import type { Lesson, LessonTrack } from './types';

export interface Arc {
  id: string;
  title: string;
  /** Where the ideas come from, shown under the arc's lessons. */
  credit?: string;
  lessons: Lesson[];
}

/**
 * The path: six arcs in teaching order, from first moves to thinking like a pro. Content is authored once and bundled:
 * nothing to download, nothing locked. Order follows the usual teaching spine (Magriel, Simborg, GammonLife): opening play,
 * counting, game plans, coming home, the cube, then advanced principles.
 */
export const ARCS: Arc[] = [
  { id: 'first-moves', title: 'First moves', lessons: [openingReplies, openingReplies2, safePlays] },
  { id: 'counting', title: 'Counting', lessons: [racePipCount] },
  { id: 'game-plans', title: 'Game plans', lessons: [priming, blitz] },
  { id: 'coming-home', title: 'Coming home', lessons: [advBearIn, bearOff] },
  { id: 'cube', title: 'The cube', lessons: [cubeDoubling, cubeTakePoint, cubeRedouble] },
  {
    id: 'pro',
    title: 'Thinking like a pro',
    credit:
      "Checker-play principles from Bill Robertie's Modern Backgammon (efficiency, connectivity, non-commitment, robustness), then ideas from Robin Clay's Backgammon Winning Strategies. The explanations and positions are our own, checked by GNU Backgammon.",
    lessons: [advConnectivity, advNonCommitment, advRobustness, advReturnShots, advTiming],
  },
];

/** Every lesson, in path order. */
export const LESSONS: Lesson[] = ARCS.flatMap((a) => a.lessons);

export const arcOf = (l: Lesson): Arc => ARCS.find((a) => a.lessons.includes(l))!;

export const trackOf = (l: Lesson): LessonTrack => l.track ?? 'basic';
export const lessonsIn = (track: LessonTrack): Lesson[] => LESSONS.filter((l) => trackOf(l) === track);

export const lessonById = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);
