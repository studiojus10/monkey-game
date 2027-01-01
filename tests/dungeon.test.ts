import { expect, test } from 'vitest';
import { setLexicon } from '../src/game/grammar';
import { Dictionary } from '../src/game/words';
import { advance, approaches, autoApproach, createDungeon, cycleClass, cycleGear, dungeon, estimateSuccess, loadDungeon, madLib, moveMonkey, roomChance, setRunMode, startRun, statsOf, takeRoom, toggleTeam, typingRate, type DungeonState } from '../src/prototypes/dungeon';
import { renderDungeon, type DungeonView } from '../src/prototypes/cli/dungeonScreen';

const fixed = (x: number) => () => x;
const MIN = 60_000;

function withTeam(classesIn: (string | null)[] = ['mage', 'rogue', 'janitor']): DungeonState {
  const s = createDungeon(0, fixed(0.3));
  const adv = s.monkeys.map((m, i) => (m.department === 'expeditions' ? i : -1)).filter((i) => i >= 0);
  adv.forEach((i, k) => {
    s.monkeys[i].class = classesIn[k] ?? null;
    if (s.monkeys[i].class) toggleTeam(s, i);
  });
  return s;
}

test('monkeys start with no class; classes are given only in the Expeditions Department', () => {
  const s = createDungeon(0, fixed(0.3));
  expect(s.monkeys.every((m) => m.class === null)).toBe(true);
  const typist = s.monkeys.findIndex((m) => m.department === 'typing');
  expect(cycleClass(s, typist)).toBe(false);
  expect(moveMonkey(s, typist)).toBe(true);
  expect(cycleClass(s, typist)).toBe(true);
  expect(s.monkeys[typist].class).toBe('mage');
});

test("a class changes a monkey's stats everywhere, typing included, and stays when it moves back", () => {
  const s = createDungeon(0, fixed(0.3));
  const i = s.monkeys.findIndex((m) => m.department === 'expeditions');
  const m = s.monkeys[i];
  const before = typingRate(m);
  cycleClass(s, i); // mage
  cycleClass(s, i); // rogue: +20 speed
  expect(m.class).toBe('rogue');
  expect(statsOf(m).speed).toBe(m.stats.speed + 20);
  expect(typingRate(m)).toBeGreaterThan(before);
  moveMonkey(s, i);
  expect(m.department).toBe('typing');
  expect(m.class).toBe('rogue');
});

test('a team needs classes and holds at most teamSize', () => {
  const s = withTeam(['mage', null, null]);
  const bare = s.monkeys.findIndex((m) => m.department === 'expeditions' && !m.class);
  expect(toggleTeam(s, bare)).toBe(false);
  const typist = s.monkeys.findIndex((m) => m.department === 'typing');
  moveMonkey(s, typist);
  s.monkeys[typist].class = 'rogue';
  expect(toggleTeam(s, typist)).toBe(true);
});

test('gear cycles through the stash and back to empty-handed', () => {
  const s = withTeam();
  const i = s.monkeys.findIndex((m) => m.onTeam);
  const seen: string[] = [];
  for (let k = 0; k < 5; k++) {
    cycleGear(s, i);
    seen.push(s.monkeys[i].gear?.kind ?? 'none');
  }
  expect(seen).toEqual(['wand', 'dagger', 'calculator', 'mop', 'none']);
  expect(s.stash).toHaveLength(4);
});

test('a skill that counters a danger beats pushing through; gear of its own kind helps', () => {
  const s = withTeam();
  const team = s.monkeys.map((m, i) => (m.onTeam ? i : -1)).filter((i) => i >= 0);
  const run = { offer: s.offers[1], team };
  const [skill, push] = approaches(s, team, 'curse');
  expect(skill.kind).toBe('skill');
  expect(roomChance(s, run, 'curse', skill)).toBeGreaterThan(roomChance(s, run, 'curse', push));
  const mage = s.monkeys[team[0]];
  const bare = roomChance(s, run, 'curse', skill);
  mage.gear = { kind: 'wand', rarity: 'rare', name: 'Rare Wand' };
  expect(roomChance(s, run, 'curse', skill)).toBeGreaterThan(bare);
  expect(autoApproach(s, team, 'toll').kind).toBe('push'); // nobody audits
});

test('harder expeditions are less likely to succeed', () => {
  const s = withTeam();
  const team = s.monkeys.map((m, i) => (m.onTeam ? i : -1)).filter((i) => i >= 0);
  const rooms = ['curse', 'trap', 'slime', 'beast', 'dust', 'toll', 'ledger'];
  const est = [0, 1, 2].map((o) => estimateSuccess(s, { offer: o, rooms: rooms.slice(0, dungeon.offers[o].rooms) }, team));
  expect(est[0]).toBeGreaterThan(est[1]);
  expect(est[1]).toBeGreaterThan(est[2]);
});

test('an automatic run takes its rooms as the clock passes and ends with a report and loot', () => {
  const s = withTeam();
  expect(startRun(s, 0, 'auto', 0, fixed(0.01))).toBe(true);
  advance(s, dungeon.offers[0].rooms * dungeon.minutesPerRoom * MIN, null, fixed(0.01));
  expect(s.run).toBeNull();
  expect(s.reports[0].success).toBe(true);
  expect(Object.values(s.materials).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  expect(s.offers).toHaveLength(3);
});

test('a failed run brings nothing home', () => {
  const s = withTeam();
  startRun(s, 2, 'auto', 0, fixed(0.99));
  advance(s, 10 * dungeon.minutesPerRoom * MIN, null, fixed(0.99));
  expect(s.reports[0].success).toBe(false);
  expect(s.materials).toEqual({});
  expect(s.stash).toHaveLength(4);
});

test('playing along, the team waits at each room for a choice; [t] hands it back', () => {
  const s = withTeam();
  startRun(s, 1, 'play', 0, fixed(0.01));
  advance(s, 5 * dungeon.minutesPerRoom * MIN, null, fixed(0.01));
  expect(s.run!.waiting).toBe(true);
  expect(s.run!.at).toBe(0);
  const d = s.run!.offer.rooms[0];
  expect(takeRoom(s, approaches(s, s.run!.team, d).at(-1)!, 5 * dungeon.minutesPerRoom * MIN, fixed(0.01))).toBe(true); // carefully
  expect(s.run!.at).toBe(1);
  expect(s.run!.loot.items).toHaveLength(0);
  setRunMode(s, 'auto', 5 * dungeon.minutesPerRoom * MIN);
  advance(s, 20 * dungeon.minutesPerRoom * MIN, null, fixed(0.01));
  expect(s.run).toBeNull();
  expect(s.reports[0].chosen).toBe(1);
});

test('the story is a mad lib of the newest typed words by part of speech', () => {
  setLexicon(['CAT N', 'DOG N', 'RUNS V', 'BIG J', 'FAST R']);
  expect(madLib('A {J} {N} {V} {R} past the {N}, {who}.', ['DOG', 'CAT', 'BIG', 'RUNS', 'FAST'], { who: 'Koko' })).toBe('A big cat runs fast past the dog, Koko.');
  expect(madLib('{N} and {N} and {N}', ['CAT'], {})).toBe('Cat and ____ and ____');
});

test('typists type real words for the story', () => {
  const s = createDungeon(0, fixed(0.3));
  const dict = new Dictionary(['CAT', 'ACT'], 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  let k = 0;
  const letters = 'CAT';
  // pick() takes floor(rng * 26): feed C, A, T in turn
  const rng = () => ('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(letters[k++ % 3]) + 0.5) / 26;
  s.monkeys.forEach((m) => (m.department = 'expeditions'));
  s.monkeys[0].department = 'typing';
  s.monkeys[0].stats.speed = 50;
  advance(s, 10_000, dict, rng);
  expect(s.typed.length).toBeGreaterThan(0);
  expect(s.typed.every((w) => w === 'CAT')).toBe(true);
});

test('a save loads back; a broken one starts fresh', () => {
  const s = withTeam();
  const back = loadDungeon(JSON.parse(JSON.stringify(s)), 0);
  expect(back.monkeys.map((m) => m.class)).toEqual(s.monkeys.map((m) => m.class));
  expect(loadDungeon('nonsense', 0).monkeys).toHaveLength(dungeon.startTypists + dungeon.startAdventurers);
});

test('every screen draws, in ASCII', () => {
  const s = withTeam();
  startRun(s, 1, 'play', 0, fixed(0.01));
  advance(s, dungeon.minutesPerRoom * MIN, null);
  const v: DungeonView = { screen: 'office', state: s, cursor: 0, offerCursor: 0, reportAt: 0, speed: 1 };
  for (const screen of ['office', 'board', 'run', 'reports', 'stash'] as const) {
    const text = renderDungeon({ ...v, screen }, dungeon.minutesPerRoom * MIN).replace(/\x1b\[[0-9;]*m/g, '');
    expect([...text].filter((c) => c > '\x7f')).toEqual([]);
  }
  expect(renderDungeon({ ...v, screen: 'run' }, dungeon.minutesPerRoom * MIN)).toContain('How do they take it?');
});
