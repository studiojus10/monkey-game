import { describe, expect, it } from 'vitest';
import { monkeyStats } from '../src/game/config';
import { applyOfflineProgress } from '../src/game/logic';
import { deserialize, serialize } from '../src/game/save';
import { createMonkey } from '../src/game/state';
import { startedGame } from './start';

const plain = {
  trait: 'bookworm', // no effect without a bookshelf
  speedStat: 1,
  stamina: 1,
  jobs: Object.fromEntries(monkeyStats.jobs.map(({ id }) => [id, 'fine'])),
};
const rng = () => 0;

function tempSave(skill: number, ...remainingShifts: number[]) {
  const s = startedGame(0);
  s.letters = ['I'];
  Object.assign(s.monkeys[0], plain, { skill });
  for (const [i, tempLeft] of remainingShifts.entries()) {
    s.monkeys.push({ ...createMonkey(), ...plain, number: i + 2, tempLeft });
  }
  return deserialize(serialize(s), 0);
}

describe('offline progress', () => {
  it.each([20, 9])('credits a temp for its last 9 seconds during a %i-second absence', (seconds) => {
    const withTemp = tempSave(0, 9);
    const permanentOnly = tempSave(0);
    applyOfflineProgress(withTemp, seconds * 1000, rng);
    applyOfflineProgress(permanentOnly, seconds * 1000, rng);
    expect(withTemp.stats.letters.I - permanentOnly.stats.letters.I).toBe(4);
    expect(withTemp.monkeys.map((m) => m.number)).toEqual([1]);
  });

  it('counts estimated offline time toward temp contracts exactly once', () => {
    const s = tempSave(20, 5000, 7000);
    applyOfflineProgress(s, 6000 * 1000, rng);
    expect(s.stats.secondsTyping).toBeLessThan(5000);
    expect(s.monkeys.map((m) => m.number)).toEqual([1, 3]);
    expect(s.monkeys[1].tempLeft).toBeCloseTo(1000);
  });

  it('stops a temp researcher at the end of its shift during capped catch-up', () => {
    const s = tempSave(30, 3600);
    Object.assign(s.office[0], { kind: 'lab', department: 'research' });
    s.furniture = [{ kind: 'desk', room: s.office[0].id, x: 0, y: 0 }];
    s.monkeys[1].department = 'research';
    s.researching = 'ribbons';
    applyOfflineProgress(s, 28_800 * 1000, rng);
    expect(s.stats.secondsTyping).toBeLessThan(3600);
    expect(s.monkeys.map((m) => m.number)).toEqual([1]);
    expect(s.researchProgress).toBeCloseTo(3600);
  });

  it("does not extrapolate a temp typist's words or Bananas beyond the simulated shift", () => {
    const typing = tempSave(30, 9);
    const resting = tempSave(30, 9);
    Object.assign(resting.monkeys[1], { energy: 0, resting: true });
    const typingEarned = applyOfflineProgress(typing, 6000 * 1000, rng);
    const restingEarned = applyOfflineProgress(resting, 6000 * 1000, rng);
    expect(typing.stats.secondsTyping).toBeLessThan(6000);
    expect(typing.stats.letters.I - resting.stats.letters.I).toBe(4);
    expect(typing.wordsTyped - resting.wordsTyped).toBe(4);
    expect(typingEarned - restingEarned).toBeCloseTo(4);
    expect(resting.wordsTyped).toBeGreaterThan(resting.stats.letters.I);
  });

  it('does not extrapolate royalties earned by a temp marketer', () => {
    const save = (department: string) => {
      const s = tempSave(30, 9);
      Object.assign(s.office[0], { kind: 'marketing', department: 'marketing' });
      s.furniture = [{ kind: 'desk', room: s.office[0].id, x: 0, y: 0 }];
      s.monkeys[1].department = department;
      s.folioPages = 1;
      return s;
    };
    const withMarketing = applyOfflineProgress(save('marketing'), 6000 * 1000, rng);
    const withoutMarketing = applyOfflineProgress(save('research'), 6000 * 1000, rng);
    expect(withMarketing - withoutMarketing).toBeCloseTo(900); // 1 page pays 100 Bananas/sec for 9 seconds
  });

  it('leaves temps and progress untouched with zero time away', () => {
    const s = tempSave(0, 9);
    const before = structuredClone(s);
    expect(applyOfflineProgress(s, 0, rng)).toBe(0);
    expect(s).toEqual(before);
  });

});
