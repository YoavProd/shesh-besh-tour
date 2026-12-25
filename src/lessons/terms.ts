import type { Lesson } from './types';

export interface Term {
  key: string;
  /** Every way the word shows up in lesson copy; the first is the one shown on its own. */
  forms: string[];
  /** What it means, for someone who knows the rules but not the lingo. */
  plain: string;
}

/**
 * The lingo. A lesson may only use these words if it, or a lesson before it on the path, teaches them (lessons.test.ts).
 * Words that belong to the rules (point, checker, bar, hit, home board, bearing off, doubles, gammon) are not listed.
 */
export const TERMS: Term[] = [
  { key: 'blot', forms: ['blot', 'blots'], plain: 'A checker alone on its point, so it can be hit.' },
  { key: 'back-checker', forms: ['back checker', 'back checkers'], plain: "One of the two checkers that start in the other side's home board, with the longest way to go." },
  { key: 'make-point', forms: ['make a point', 'makes a point', 'made a point', 'making a point'], plain: 'Put two or more of your checkers on a point, so your opponent cannot land there.' },
  { key: 'loose-hit', forms: ['hit loose', 'hits loose', 'hitting loose', 'loose hit', 'loose hits', 'loose'], plain: 'Hit with a single checker that stays there alone and can be hit back.' },
  { key: 'bar-point', forms: ['bar point'], plain: 'Your 7 point, right next to the bar.' },
  { key: 'golden-point', forms: ['golden point'], plain: 'Your 5 point, the best one to own early on.' },
  { key: 'anchor', forms: ['anchor', 'anchors', 'anchored', 'anchoring'], plain: "Two of your checkers together in your opponent's home board, where they cannot be hit." },
  { key: 'split', forms: ['split', 'splits', 'splitting'], plain: 'Separate your two back checkers.' },
  { key: 'builder', forms: ['builder', 'builders'], plain: 'A checker placed nearby, ready to help you make a new point.' },
  { key: 'midpoint', forms: ['midpoint'], plain: 'Your 13 point, where five of your checkers start.' },
  { key: 'shot', forms: ['shot', 'shots'], plain: 'A roll that hits a checker. There are 36 rolls, so we count shots out of 36.' },
  { key: 'direct-shot', forms: ['direct shot', 'direct shots'], plain: 'A blot six steps away or fewer: one number on either die can hit it.' },
  { key: 'indirect-shot', forms: ['indirect shot', 'indirect shots'], plain: 'A blot seven steps away or more: it takes both dice together to hit it.' },
  { key: 'cover', forms: ['cover', 'covers', 'covered', 'covering'], plain: 'Put a second checker on a lone one, so it is safe.' },
  { key: 'pip-count', forms: ['pip count', 'pip counts'], plain: 'The total number of steps a player still needs to bring every checker off.' },
  { key: 'race', forms: ['race', 'races', 'racing'], plain: 'Who gets home first, once you count the steps left.' },
  { key: 'contact', forms: ['contact'], plain: 'The two sides still have to get past each other, so hits are possible.' },
  { key: 'prime', forms: ['prime', 'primes', 'priming'], plain: 'Several of your points in a row, forming a wall. Six in a row cannot be jumped.' },
  { key: 'holding-game', forms: ['holding game', 'holding games'], plain: 'Waiting on an anchor while you are behind, ready to hit a late blot.' },
  { key: 'spare', forms: ['spare', 'spares'], plain: 'An extra checker on a point that already has two.' },
  { key: 'blitz', forms: ['blitz', 'blitzes', 'blitzing'], plain: 'An all-out attack: keep hitting and closing your home board while they are on the bar.' },
  { key: 'closed-board', forms: ['closed board', 'closed boards'], plain: 'All six of your home points made, so a checker on the bar cannot come in.' },
  { key: 'bear-in', forms: ['bear in', 'bears in', 'bearing in'], plain: 'Bring your last checkers into your home board, ready to take them off.' },
  { key: 'gap', forms: ['gap', 'gaps'], plain: 'An empty point between points you hold.' },
  { key: 'stack', forms: ['stack', 'stacks', 'stacked', 'stacking'], plain: 'Too many checkers piled on one point.' },
  { key: 'clear-point', forms: ['clear a point', 'clear the point', 'clear points', 'clearing a point', 'clearing points'], plain: 'Move every checker off a point together, leaving none behind.' },
  { key: 'cube', forms: ['cube'], plain: 'The doubling cube: it shows how many points the game is worth.' },
  { key: 'double', forms: ['double', 'doubled', 'doubling'], plain: 'Offer to play on for twice the points.' },
  { key: 'take', forms: ['take', 'takes', 'took', 'taking'], plain: 'Accept a double and play on for twice the points.' },
  { key: 'pass', forms: ['pass', 'passes', 'passed', 'passing'], plain: 'Refuse a double and lose the game at its current value.' },
  { key: 'market', forms: ['lose your market', 'lost your market', 'losing your market', 'market'], plain: 'You lose your market when you get so far ahead that a double is no longer accepted.' },
  { key: 'take-point', forms: ['take point'], plain: 'The fewest wins you need to accept a double: about 1 game in 4.' },
  { key: 'redouble', forms: ['redouble', 'redoubles', 'redoubled', 'redoubling'], plain: 'Double again, once the cube is on your side.' },
  { key: 'own-cube', forms: ['own the cube', 'owns the cube', 'owning the cube', 'owned the cube'], plain: 'The cube is on your side, so only you can double next.' },
  { key: 'connectivity', forms: ['connected', 'connectivity', 'disconnected'], plain: 'Your checkers are close enough to help each other: within six steps.' },
  { key: 'flexibility', forms: ['flexible', 'flexibility'], plain: 'Keeping more than one good plan open.' },
  { key: 'robustness', forms: ['robust', 'robustness'], plain: 'A position that stays good even after a bad roll.' },
  { key: 'return-shot', forms: ['return shot', 'return shots'], plain: 'A roll that comes in from the bar and hits you straight back.' },
  { key: 'timing', forms: ['timing'], plain: 'How long you can keep moving before you have to break up a good position.' },
  { key: 'crunch', forms: ['crunch', 'crunches', 'crunched', 'crunching'], plain: 'Your home board falls apart because you ran out of other moves.' },
];

export const termByKey = (key: string): Term | undefined => TERMS.find((t) => t.key === key);

// Moves ("13/7*", "bar/22", "8/5(2)") and dice ("6-1") are not words.
const NOT_WORDS = /(?:bar|\d{1,2})(?:\/(?:\d{1,2}|off|bar)\*?)+(?:\(\d\))?|\b[1-6]-[1-6]\b/g;
const MATCHERS = TERMS.map((t) => ({ key: t.key, re: new RegExp(`\\b(?:${t.forms.join('|')})\\b`, 'i') }));

/** The glossary words a text uses, as keys. */
export function termsIn(text: string): string[] {
  const t = text.replace(NOT_WORDS, ' ').replace(/[_*]/g, '');
  return MATCHERS.filter((m) => m.re.test(t)).map((m) => m.key);
}

/** Everything a lesson says, in reading order. */
export const copyOf = (l: Lesson): string[] => [l.title, l.concept.text, ...l.example.steps.map((s) => s.caption), ...l.quiz.map((q) => q.why), l.takeaway];
