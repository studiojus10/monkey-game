import { expect, test } from 'vitest';
import { advance, markOnline, lateFactor, covered, createDayNight, cycleShift, dayNight, finishMorning, hireMonkey, loadDayNight, needsMorning, nextOfficeHour, officeHour, officeRate, payRent, setAuto, setWakeHour, signPaychecks } from '../src/prototypes/dayNight';
import { renderDayNight, type DayNightView } from '../src/prototypes/cli/dayNightScreen';

const at = (d: number, h: number, m = 0) => new Date(2027, 0, d, h, m).getTime();
const fixed = () => 0; // every hire an early bird

test('the first monkey types around the clock: no downtime at night', () => {
  const s = createDayNight(at(4, 9), fixed);
  expect(officeRate(s, at(4, 9))).toBe(dayNight.baseRate);
  expect(officeRate(s, at(4, 23))).toBe(dayNight.baseRate);
  advance(s, at(5, 9));
  expect(s.bananas).toBeCloseTo(24 * 3600 * dayNight.baseRate);
  expect(s.report.day).toBeGreaterThan(0);
  expect(s.report.night).toBeGreaterThan(0);
});

test('shifts open with the second monkey; the default schedule covers both shifts', () => {
  const s = createDayNight(at(4, 9), fixed);
  s.bananas = 1e9;
  expect(cycleShift(s, 0)).toBe(false);
  expect(hireMonkey(s, () => 0.9)).toBe(true); // a night owl
  expect(s.monkeys.map((m) => m.shift)).toEqual(['day', 'night']);
  expect(covered(s.monkeys)).toBe(true);
  // Both on shift: early bird on days +25%, night owl on nights +25%, x2 while there.
  expect(officeRate(s, at(4, 10))).toBeCloseTo(2 * 1.25);
  expect(officeRate(s, at(4, 22))).toBeCloseTo(2 * 1.25);
});

test('a schedule can never leave a shift with nobody', () => {
  const s = createDayNight(at(4, 9), fixed);
  s.bananas = 1e9;
  hireMonkey(s, fixed);
  // Monkey 1 is on nights; moving it to 'any' is fine, then 'day' too (monkey 1 covers all)...
  expect(cycleShift(s, 1)).toBe(true);
  expect(s.monkeys[1].shift).toBe('any');
  expect(s.autoSchedule).toBe(false);
  // ...but with monkey 1 on days, monkey 0 can't also go to days.
  s.monkeys[1].shift = 'day';
  s.monkeys[0].shift = 'night';
  expect(cycleShift(s, 0)).toBe(true);
  expect(s.monkeys[0].shift).toBe('any');
  setAuto(s, true);
  expect(s.monkeys.map((m) => m.shift)).toEqual(['day', 'night']);
});

test('each new day adds a day of wages; missed days roll into one check; signing gives the payday boost', () => {
  const s = createDayNight(at(4, 9), fixed);
  expect(needsMorning(s)).toBe(false);
  advance(s, at(7, 9));
  expect(s.owedDays).toBe(3);
  expect(s.wagesOwed).toBe(3 * dayNight.wage);
  expect(needsMorning(s)).toBe(true);
  finishMorning(s);
  expect(needsMorning(s)).toBe(false);
  expect(s.report.day).toBe(0);
  const rate = officeRate(s, at(7, 10));
  expect(signPaychecks(s)).toBe(true);
  expect(s.owedDays).toBe(0);
  expect(officeRate(s, at(7, 10))).toBeCloseTo(rate * 1.1);
  expect(signPaychecks(s)).toBe(false);
});

test('rent is due every 7 days', () => {
  const s = createDayNight(at(4, 9), fixed);
  advance(s, at(10, 9));
  expect(s.rentOwed).toBe(0);
  advance(s, at(11, 9));
  expect(s.rentOwed).toBe(dayNight.rent);
  expect(payRent(s)).toBe(true);
  expect(s.rentOwed).toBe(0);
});

test('the player sets their morning and the office clock follows it', () => {
  const s = createDayNight(at(4, 9), fixed);
  setWakeHour(s, 14); // gets up at 2 PM
  expect(officeHour(s, at(4, 14))).toBe(8);
  expect(officeHour(s, at(4, 2))).toBe(20);
  expect(nextOfficeHour(s, at(4, 15), 8)).toBe(at(5, 14));
  setWakeHour(s, 8);
  const days = s.daysOpen;
  advance(s, at(4, 20));
  expect(s.daysOpen).toBe(days); // moving the morning back doesn't count the day twice
});

test('a broken save loads as a new office', () => {
  const s = loadDayNight({ bananas: 'lots', monkeys: [{ name: 1 }] }, at(4, 9));
  expect(s.bananas).toBe(0);
  expect(s.monkeys).toHaveLength(1);
  const back = loadDayNight(JSON.parse(JSON.stringify(createDayNight(at(4, 9)))), at(4, 9));
  expect(back.monkeys).toHaveLength(1);
});

test('every screen draws', () => {
  const s = createDayNight(at(4, 9), fixed);
  s.bananas = 1e9;
  hireMonkey(s, () => 0.9);
  advance(s, at(6, 9));
  const plain = (t: string) => t.replace(/\x1b\[[0-9;]*m/g, '');
  const view: DayNightView = { screen: 'office', state: s, speed: 1, ahead: 0, cursor: 0 };
  const office = plain(renderDayNight(view, at(6, 9)));
  expect(office).toContain('Office time: Wed Jan 6, 9:00 AM');
  expect(office).toContain('Paychecks: 2 days waiting');
  view.screen = 'morning';
  expect(plain(renderDayNight(view, at(6, 9)))).toContain('Good morning!');
  view.screen = 'wake';
  expect(plain(renderDayNight(view, at(6, 9)))).toContain('< 8 AM >');
  for (const screen of ['office', 'morning', 'wake'] as const) {
    view.screen = screen;
    expect(plain(renderDayNight(view, at(6, 9)))).toMatch(/^[\x20-\x7e\n]*$/);
  }
});

test('unsigned checks cost 1% a day, but only for days the game was open', () => {
  const s = createDayNight(at(4, 9), fixed);
  // Away for three days: checks pile up, no penalty.
  advance(s, at(7, 9));
  markOnline(s, at(7, 9));
  expect(s.owedDays).toBe(3);
  expect(s.lateDays).toBe(0);
  // Back, and leaves them unsigned through two days it's open.
  advance(s, at(8, 9));
  markOnline(s, at(8, 9));
  advance(s, at(9, 9));
  markOnline(s, at(9, 9));
  expect(s.lateDays).toBe(2);
  expect(lateFactor(s)).toBeCloseTo(0.98);
  expect(officeRate(s, at(9, 10))).toBeCloseTo(0.98);
  // Then away again for a week: no more late days.
  advance(s, at(16, 9));
  markOnline(s, at(16, 9));
  expect(s.lateDays).toBe(3); // the day it left on counts, the days away don't
  expect(signPaychecks(s)).toBe(true);
  expect(s.lateDays).toBe(0);
});
