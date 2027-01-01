/**
 * The daily typing test (Justin's notebook, 2026-12-29): a typing speed and
 * spelling test of about a minute, once a day, using only the letters the
 * player owns. A better score gives a better reward: a temporary speed boost
 * for the Typing Department and a discount on the next letter. Pure logic.
 */
import type { RewardTier } from './daily';

export const TYPING_TEST_ID = 'typing-test';

/** Balance data for the prototype: all placeholders. */
export const typingTest = {
  seconds: 60,
  /** Words in a passage: more than anyone types in the time. */
  passageWords: 250,
  minWordLength: 2,
  maxWordLength: 8,
  /** The fewest different words a passage needs; with fewer owned letters the test can't run. */
  minPool: 12,
  /** Only the most common words make a passage, so it reads like everyday typing, not CARCANET. */
  maxPool: 300,
  /** The grade a monkey gets on a day the player doesn't play, and the rare days it does better or worse. */
  monkeyGrade: 'C',
  monkeyOdds: [
    { shift: 1, chance: 0.01 },
    { shift: -1, chance: 0.01 },
    { shift: 2, chance: 0.001 },
    { shift: -2, chance: 0.001 },
  ],
  /** Letter sets to try, standing in for what a player owns at different points. */
  letterSets: [
    { name: 'Whole alphabet', letters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
    { name: 'Early game (8 letters)', letters: 'AEHINOST' },
    { name: 'Mid game (14 letters)', letters: 'ADEGHILMNORSTU' },
    { name: 'Late game (21 letters)', letters: 'ABCDEFGHIKLMNOPRSTUWY' },
  ],
};

export interface TypingReward {
  /** Typing Department speed, as a fraction (0.1 = +10%). */
  speed: number;
  /** How long the speed boost lasts, in hours. */
  hours: number;
  /** Off the next letter's price, as a fraction. */
  letterDiscount: number;
}

/**
 * Score = words per minute x accuracy squared, so mistakes cost a lot.
 * Justin, 2027-01-01: "much much harder"; an everyday typist (40 wpm, 95%)
 * scores about 36, a D. Rewards are placeholders.
 */
export const typingTiers: RewardTier<TypingReward>[] = [
  { min: 0, grade: 'D', reward: { speed: 0.05, hours: 2, letterDiscount: 0.05 } },
  { min: 45, grade: 'C', reward: { speed: 0.1, hours: 4, letterDiscount: 0.1 } },
  { min: 70, grade: 'B', reward: { speed: 0.15, hours: 6, letterDiscount: 0.15 } },
  { min: 95, grade: 'A', reward: { speed: 0.2, hours: 8, letterDiscount: 0.2 } },
  { min: 120, grade: 'S', reward: { speed: 0.25, hours: 12, letterDiscount: 0.25 } },
  { min: 150, grade: 'S+', reward: { speed: 0.3, hours: 16, letterDiscount: 0.3 } },
];

/** A word the test can use, and how often it turns up in the texts. */
export interface PoolWord {
  word: string;
  weight: number;
}

/**
 * The words a test can use: words from `texts` that are in the dictionary
 * (so no names), spelled only with `letters`, weighted by how often they
 * appear, so common words come up most.
 */
export function wordPool(texts: string[], dictionary: Set<string>, letters: string): PoolWord[] {
  const owned = new Set(letters.toUpperCase());
  const counts = new Map<string, number>();
  for (const text of texts) {
    for (const raw of text.toUpperCase().split(/[^A-Z]+/)) {
      if (raw.length < typingTest.minWordLength || raw.length > typingTest.maxWordLength) continue;
      if (![...raw].every((ch) => owned.has(ch))) continue;
      if (!dictionary.has(raw)) continue;
      counts.set(raw, (counts.get(raw) ?? 0) + 1);
    }
  }
  // Square root of the count: common words come up often, but not only THE and AND.
  return [...counts]
    .map(([word, n]) => ({ word, weight: Math.sqrt(n) }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, typingTest.maxPool);
}

/** A passage of `count` words drawn from the pool, never the same word twice in a row. */
export function makePassage(pool: PoolWord[], count: number, rng: () => number = Math.random): string[] {
  if (pool.length === 0) return [];
  const total = pool.reduce((s, w) => s + w.weight, 0);
  const out: string[] = [];
  while (out.length < count) {
    let r = rng() * total;
    let i = pool.length - 1;
    for (let j = 0; j < pool.length; j++) {
      r -= pool[j].weight;
      if (r < 0) {
        i = j;
        break;
      }
    }
    // The same word twice in a row: take the next one instead.
    if (pool.length > 1 && pool[i].word === out[out.length - 1]) i = (i + 1) % pool.length;
    out.push(pool[i].word);
  }
  return out;
}

/** A test in progress. Times are in seconds from any fixed point. */
export interface TypingTest {
  passage: string;
  typed: string;
  /** Every wrong key press, even ones fixed with backspace. */
  mistakes: number;
  presses: number;
  seconds: number;
  startedAt?: number;
  finishedAt?: number;
}

export function startTest(words: string[], seconds = typingTest.seconds): TypingTest {
  return { passage: words.join(' '), typed: '', mistakes: 0, presses: 0, seconds };
}

/** Seconds left (the clock starts on the first key). */
export function timeLeft(test: TypingTest, now: number): number {
  if (test.startedAt === undefined) return test.seconds;
  return Math.max(0, test.seconds - ((test.finishedAt ?? now) - test.startedAt));
}

export const isFinished = (test: TypingTest, now: number) => test.finishedAt !== undefined || timeLeft(test, now) <= 0;

/** Stops the test once time runs out. */
export function checkTime(test: TypingTest, now: number): void {
  if (test.finishedAt === undefined && test.startedAt !== undefined && timeLeft(test, now) <= 0) test.finishedAt = test.startedAt + test.seconds;
}

/** Types one character (any case). */
export function press(test: TypingTest, ch: string, now: number): void {
  checkTime(test, now);
  if (test.finishedAt !== undefined) return;
  test.startedAt ??= now;
  const c = ch.toUpperCase();
  if (test.typed.length >= test.passage.length) return;
  test.presses++;
  if (c !== test.passage[test.typed.length]) test.mistakes++;
  test.typed += c;
  if (test.typed.length >= test.passage.length) test.finishedAt = now;
}

export function backspace(test: TypingTest, now: number): void {
  checkTime(test, now);
  if (test.finishedAt !== undefined) return;
  test.typed = test.typed.slice(0, -1);
}

export interface TypingResult {
  wpm: number;
  /** Right key presses out of all presses, 0-1. */
  accuracy: number;
  /** Characters right where they stand now. */
  correct: number;
  score: number;
}

/** Words per minute count only characters typed right (5 characters = a word); the score is that times accuracy squared. */
export function testResult(test: TypingTest, now: number): TypingResult {
  let correct = 0;
  for (let i = 0; i < test.typed.length; i++) if (test.typed[i] === test.passage[i]) correct++;
  const elapsed = test.startedAt === undefined ? 0 : test.seconds - timeLeft(test, now);
  const wpm = elapsed > 0 ? correct / 5 / (elapsed / 60) : 0;
  const accuracy = test.presses > 0 ? (test.presses - test.mistakes) / test.presses : 0;
  return { wpm, accuracy, correct, score: wpm * accuracy * accuracy };
}
