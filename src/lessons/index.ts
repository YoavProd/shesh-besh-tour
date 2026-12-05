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

/** Every lesson, in teaching order. Content is authored once and bundled: nothing to download, nothing locked. */
export const LESSONS: Lesson[] = [cubeTakePoint, openingReplies, openingReplies2, safePlays, priming, blitz, racePipCount, bearOff, cubeDoubling, cubeRedouble,
  // Advanced: checker-play ideas from Bill Robertie's Modern Backgammon and Robin Clay's Backgammon Winning Strategies, taught in our own words and positions.
  advConnectivity, advNonCommitment, advRobustness, advReturnShots, advTiming, advBearIn];

export const trackOf = (l: Lesson): LessonTrack => l.track ?? 'basic';
export const lessonsIn = (track: LessonTrack): Lesson[] => LESSONS.filter((l) => trackOf(l) === track);

export const lessonById = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);
