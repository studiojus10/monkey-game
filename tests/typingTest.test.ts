import { expect, test } from 'vitest';
import { autoTier, canPlayToday, clearPlayed, dayKey, emptyDailyRecord, markPlayed, nextReset, tierFor } from '../src/prototypes/daily';
import { typingTest, backspace, checkTime, isFinished, makePassage, press, startTest, testResult, typingTiers, wordPool } from '../src/prototypes/typingTest';
import { renderProto, type ProtoView } from '../src/prototypes/cli/typingTestScreen';

const plain = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');
const at = (y: number, mo: number, d: number, h: number) => new Date(y, mo - 1, d, h).getTime();

test('a day starts at 4 AM local time, so a late night counts as the day before', () => {
  expect(dayKey(at(2027, 1, 2, 3))).toBe('2027-01-01');
  expect(dayKey(at(2027, 1, 2, 5))).toBe('2027-01-02');
  expect(nextReset(at(2027, 1, 2, 3))).toBe(at(2027, 1, 2, 4));
  expect(nextReset(at(2027, 1, 2, 5))).toBe(at(2027, 1, 3, 4));
});

test('each game can be played once a day, on its own', () => {
  const r = emptyDailyRecord();
  const now = at(2027, 1, 1, 12);
  markPlayed(r, 'typing-test', now);
  expect(canPlayToday(r, 'typing-test', now)).toBe(false);
  expect(canPlayToday(r, 'hangman', now)).toBe(true);
  expect(canPlayToday(r, 'typing-test', at(2027, 1, 2, 4))).toBe(true);
  clearPlayed(r, 'typing-test');
  expect(canPlayToday(r, 'typing-test', now)).toBe(true);
});

test('a score reaches the best tier at or under it', () => {
  expect(tierFor(0, typingTiers).grade).toBe('D');
  expect(tierFor(69.9, typingTiers).grade).toBe('C');
  expect(tierFor(70, typingTiers).grade).toBe('B');
  expect(tierFor(500, typingTiers).grade).toBe('S+');
});

test('a monkey almost always gets a C, and exceedingly rarely better or worse', () => {
  const odds = typingTest.monkeyOdds;
  expect(autoTier(typingTiers, 'C', odds, () => 0.5).grade).toBe('C');
  expect(autoTier(typingTiers, 'C', odds, () => 0.005).grade).toBe('B');
  expect(autoTier(typingTiers, 'C', odds, () => 0.015).grade).toBe('D');
  expect(autoTier(typingTiers, 'C', odds, () => 0.0205).grade).toBe('A');
  // Two tiers down from C is past D: it stays D.
  expect(autoTier(typingTiers, 'C', odds, () => 0.0215).grade).toBe('D');
});

test('the word pool uses only dictionary words spelled with owned letters, common ones heaviest', () => {
  const pool = wordPool(['The cat sat on the mat, Hamlet.', 'the THE zebra'], new Set(['THE', 'CAT', 'SAT', 'ON', 'MAT', 'ZEBRA', 'HAMLET']), 'THEAMSNO');
  expect(pool.map((w) => w.word)).toEqual(['THE', 'SAT', 'ON', 'MAT']);
  const words = makePassage(pool, 50, () => 0);
  expect(words).toHaveLength(50);
  for (let i = 1; i < words.length; i++) expect(words[i]).not.toBe(words[i - 1]);
});

test('typing scores words per minute of right characters times accuracy', () => {
  const t = startTest(['HELLO', 'WORLD'], 60);
  expect(isFinished(t, 0)).toBe(false);
  for (const ch of 'hellp') press(t, ch, 0);
  backspace(t, 1);
  press(t, 'o', 1);
  // 30 seconds in: 5 right characters = 1 word in half a minute.
  const r = testResult(t, 30);
  expect(r.correct).toBe(5);
  expect(r.wpm).toBeCloseTo(2);
  expect(r.accuracy).toBeCloseTo(5 / 6);
  expect(r.score).toBeCloseTo(2 * (5 / 6) ** 2);
  checkTime(t, 61);
  expect(isFinished(t, 61)).toBe(true);
  press(t, ' ', 62);
  expect(t.typed).toBe('HELLO');
});

test('finishing the passage ends the test early', () => {
  const t = startTest(['AN'], 60);
  press(t, 'a', 0);
  press(t, 'n', 6);
  expect(isFinished(t, 6)).toBe(true);
  expect(testResult(t, 100).wpm).toBeCloseTo(2 / 5 / 0.1);
});

test('every screen draws in ASCII', () => {
  const v: ProtoView = { screen: 'menu', daily: emptyDailyRecord(), practice: false, letterSet: 0, poolSize: 100, best: 0 };
  const nowMs = Date.now();
  const now = nowMs / 1000;
  const screens = [renderProto(v, nowMs, 80)];
  expect(screens[0]).toContain('\x1b[1m[enter] start');
  const played = emptyDailyRecord();
  markPlayed(played, 'typing-test', Date.now());
  expect(renderProto({ ...v, daily: played }, nowMs, 80)).toContain('\x1b[2m[enter] start');
  v.test = startTest(['HELLO', 'WORLD']);
  press(v.test, 'h', now);
  for (const s of ['test', 'result', 'letters'] as const) screens.push(renderProto({ ...v, screen: s }, nowMs, 80));
  screens.push(renderProto({ ...v, screen: 'result', byMonkey: true, monkeyTier: typingTiers[1] }, nowMs, 80));
  expect(plain(screens[4])).toContain('a monkey took the test');
  for (const s of screens) expect([...plain(s)].filter((c) => c > '\x7f')).toEqual([]);
});
