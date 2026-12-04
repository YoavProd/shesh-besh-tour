import { cubeTakePoint } from './content/cubeTakePoint';
import { openingReplies } from './content/openingReplies';
import type { Lesson } from './types';

/** Every lesson, in teaching order. Content is authored once and bundled: nothing to download, nothing locked. */
export const LESSONS: Lesson[] = [cubeTakePoint, openingReplies];

export const lessonById = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);
