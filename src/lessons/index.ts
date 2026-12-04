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
import type { Lesson } from './types';

/** Every lesson, in teaching order. Content is authored once and bundled: nothing to download, nothing locked. */
export const LESSONS: Lesson[] = [cubeTakePoint, openingReplies, openingReplies2, safePlays, priming, blitz, racePipCount, bearOff, cubeDoubling, cubeRedouble];

export const lessonById = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);
