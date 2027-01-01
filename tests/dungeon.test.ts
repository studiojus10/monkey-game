import { expect, test } from 'vitest';
import { setLexicon } from '../src/game/grammar';
import { Dictionary } from '../src/game/words';
import { advance, approaches, autoApproach, canPlayRoom, finishRun, keptLoot, createDungeon, dungeon, estimateSuccess, holdItem, leaveRun, loadDungeon, madLib, moveMonkey, roomChance, runLength, setClass, startRun, statsOf, takeRoom, toggleTeam, typingRate, type DungeonState } from '../src/prototypes/dungeon';
import { officeActions, renderDungeon, runChoices, type DungeonView } from '../src/prototypes/cli/dungeonScreen';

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
  expect(setClass(s, typist, 'mage')).toBe(false);
  expect(moveMonkey(s, typist)).toBe(true);
  expect(setClass(s, typist, 'mage')).toBe(true);
  expect(s.monkeys[typist].class).toBe('mage');
});

test("a class changes a monkey's stats everywhere, typing included, and stays when it moves back", () => {
  const s = createDungeon(0, fixed(0.3));
  const i = s.monkeys.findIndex((m) => m.department === 'expeditions');
  const m = s.monkeys[i];
  const before = typingRate(m);
  setClass(s, i, 'rogue'); // +20 speed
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

test('gear comes from the stash and goes back to it', () => {
  const s = withTeam();
  const i = s.monkeys.findIndex((m) => m.onTeam);
  expect(holdItem(s, i, 1)).toBe(true);
  expect(s.monkeys[i].gear?.kind).toBe('dagger');
  expect(holdItem(s, i, 0)).toBe(true);
  expect(s.monkeys[i].gear?.kind).toBe('wand');
  expect(holdItem(s, i, -1)).toBe(true);
  expect(s.monkeys[i].gear).toBeNull();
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

test('a team on its own takes its rooms as the clock passes; the loot comes home only when the time is up', () => {
  const s = withTeam();
  expect(startRun(s, 0, 'auto', 0, fixed(0.01))).toBe(true);
  const end = runLength(s.run!.offer);
  advance(s, end - 1, null, fixed(0.01));
  expect(s.run!.at).toBe(dungeon.offers[0].rooms - 1);
  expect(s.materials).toEqual({});
  advance(s, end, null, fixed(0.01));
  expect(s.run).toBeNull();
  expect(s.reports[0].success).toBe(true);
  expect(s.reports[0].chosen).toBe(0);
  expect(Object.values(s.materials).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  expect(s.offers).toHaveLength(3);
});

test('a team that turns back keeps part of its loot, more the further it got', () => {
  const s = withTeam();
  startRun(s, 2, 'auto', 0, fixed(0.99));
  advance(s, runLength(s.run!.offer), null, fixed(0.99));
  expect(s.reports[0].success).toBe(false);
  expect(s.reports[0].reached).toBe(dungeon.health + 1);
  expect(s.stash).toHaveLength(4);
  // the share grows with the rooms got through
  const run = { offer: { offer: 2, rooms: Array(7).fill('trap') }, reached: 2, loot: { items: [], materials: { Scrap: 100 }, cosmetics: [] } } as never;
  const far = { ...(run as object), reached: 6 } as never;
  expect(keptLoot(run).materials.Scrap).toBeLessThan(keptLoot(far).materials.Scrap);
  expect(keptLoot(far).materials.Scrap).toBeLessThan(100);
});

test('a team that turns back can lose everything', () => {
  const fail = (totalRoll: number) => {
    const s = withTeam();
    startRun(s, 0, 'auto', 0);
    s.run!.wounds = dungeon.health + 1;
    s.run!.reached = 3;
    s.run!.loot.materials = { Scrap: 100 };
    finishRun(s, 0, fixed(totalRoll));
    return s;
  };
  expect(fail(0.01).reports[0].total).toBe(true);
  expect(fail(0.01).materials).toEqual({});
  expect(fail(0.99).reports[0].total).toBe(false);
  expect(fail(0.99).materials.Scrap).toBeGreaterThan(0);
});

test('a player along never sees how a room went until the team is home', () => {
  const s = withTeam();
  startRun(s, 1, 'play', 0, fixed(0.99)); // every roll fails
  while (canPlayRoom(s)) takeRoom(s, approaches(s, s.run!.team, s.run!.offer.rooms[s.run!.at])[0], 0, fixed(0.99));
  expect(s.run!.shown).toHaveLength(1 + dungeon.offers[1].rooms);
  expect(s.run!.shown.join(' ')).not.toContain('wound');
  const v: DungeonView = { screen: 'run', state: s, cursor: 0, offerCursor: 0, runCursor: 0, reportAt: 0, speed: 1 };
  expect(renderDungeon(v, 0)).not.toMatch(/wound/i);
  advance(s, runLength(s.run!.offer), null, fixed(0.99));
  expect(s.reports[0].log.join(' ')).toContain('wound');
});

test('joining a run: every room is played at once, then the rest of its time is a timer', () => {
  const s = withTeam();
  startRun(s, 1, 'play', 0, fixed(0.01));
  advance(s, 2 * dungeon.minutesPerRoom * MIN, null, fixed(0.01)); // the team never moves on without the player
  expect(s.run!.at).toBe(0);
  for (let k = 0; canPlayRoom(s); k++) expect(takeRoom(s, approaches(s, s.run!.team, s.run!.offer.rooms[s.run!.at])[0], k * 1000, fixed(0.01))).toBe(true);
  expect(s.run!.at).toBe(dungeon.offers[1].rooms);
  expect(s.materials).toEqual({});
  advance(s, runLength(s.run!.offer), null, fixed(0.01));
  expect(s.run).toBeNull();
  expect(s.reports[0].chosen).toBe(dungeon.offers[1].rooms);
  expect(s.reports[0].success).toBe(true);
});

test('leaving a joined run hands the rooms left to the team', () => {
  const s = withTeam();
  startRun(s, 1, 'play', 0, fixed(0.01));
  takeRoom(s, approaches(s, s.run!.team, s.run!.offer.rooms[0]).at(-1)!, 0, fixed(0.01)); // carefully: no loot
  expect(s.run!.loot.items).toHaveLength(0);
  expect(leaveRun(s, 0)).toBe(true);
  expect(canPlayRoom(s)).toBe(false);
  advance(s, runLength(s.run!.offer), null, fixed(0.01));
  expect(s.reports[0].chosen).toBe(1);
  expect(s.reports[0].rooms).toBe(dungeon.offers[1].rooms);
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
  const v: DungeonView = { screen: 'office', state: s, cursor: 0, offerCursor: 0, runCursor: 0, reportAt: 0, speed: 1 };
  expect(officeActions(v).map((a) => a.id)).toContain('run');
  expect(runChoices(s).length).toBeGreaterThan(1);
  const popup = { id: 'x', title: 'A popup', rows: ['One', 'Two'], cursor: 1 };
  for (const screen of ['office', 'board', 'run', 'reports', 'stash'] as const) {
    expect(renderDungeon({ ...v, screen, popup }, 0)).toContain('A popup');
    const text = renderDungeon({ ...v, screen }, dungeon.minutesPerRoom * MIN).replace(/\x1b\[[0-9;]*m/g, '');
    expect([...text].filter((c) => c > '\x7f')).toEqual([]);
  }
  expect(renderDungeon({ ...v, screen: 'run' }, dungeon.minutesPerRoom * MIN)).toContain('How do they take it?');
});
