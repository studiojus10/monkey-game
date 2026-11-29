import { describe, expect, it } from 'vitest';
import { monkeyStats } from '../src/game/config';
import { applyOfflineProgress, setPlays, setWordList, tick } from '../src/game/logic';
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

  it('gives a manager time to steer a second line during offline typing', () => {
    setWordList(['CATS', 'DOGS', 'BIRD', 'FISH', 'SWAN', 'BEAR']);
    setPlays([{
      id: 'probe',
      title: 'Probe',
      genre: 'comedy',
      lines: [
        [1, 1, 'A', 'Cats dogs bird.'],
        [1, 1, 'B', 'Fish swan bear.'],
        [1, 1, 'C', 'Never.'],
      ],
    }]);
    try {
      const s = startedGame(0);
      s.departments = ['comedy'];
      s.owned = ['probe'];
      s.letters = [...new Set('CATSDOGSBIRDFISHSWANBEARX')];
      Object.assign(s.monkeys[0], plain);
      s.monkeys.push({ ...createMonkey(), ...plain, number: 2, manager: true });
      s.slots = [1, 2, 3].map((position) => ({ department: 'comedy', position, word: '', on: false }));
      const raw = serialize(s);
      const live = deserialize(raw, 0);
      const resumed = deserialize(raw, 0);
      const pickX = () => 0.999;
      for (let i = 0; i < 210 * 4; i++) tick(live, 0.25, pickX);
      applyOfflineProgress(resumed, 210 * 1000, pickX);
      expect(live.completed.probe).toEqual([1, 0]);
      expect(resumed.completed.probe).toEqual(live.completed.probe);
      expect(resumed.lines).toBe(2);
      expect(resumed.stats.linesTyped).toBeGreaterThanOrEqual(2);
    } finally {
      setPlays([]);
      setWordList([]);
    }
  });
});
