import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buyRoom, chooseFirstLetter, slotCost, typeLetter } from '../src/game/logic';
import { connectedRooms } from '../src/game/layout';
import { deserialize, serialize } from '../src/game/save';
import { createInitialState, createMonkey } from '../src/game/state';
import { startedGame } from './start';

describe('save/load', () => {
  it('round-trips state', () => {
    const s = startedGame(123);
    chooseFirstLetter(s, 'i');
    typeLetter(s, 0, () => 0);
    s.monkeys[0].progress = 0.5;
    s.monkeys[0].name = 'Bubbles';
    expect(deserialize(serialize(s))).toEqual(s);
  });

  it('keeps hats, their dye and the inventory; old wardrobes and accessory hats become hats', () => {
    const s = startedGame(0);
    s.monkeys[0].hat = 'crown';
    s.monkeys[0].hatColor = 'cyan';
    s.stored.hats = { tophat: 1, 'cap:red': 2 };
    s.stats.dyes = 2;
    expect(deserialize(serialize(s))).toEqual(s);
    const raw = JSON.parse(serialize(s));
    raw.state.stored.hats['cap:plaid'] = 1; // no such dye
    raw.version = 3; // a save from before the inventory: monkeys kept wardrobes
    raw.state.monkeys[0] = { ...raw.state.monkeys[0], hats: ['tophat', 'crown', 'halo'] };
    const back = deserialize(JSON.stringify(raw));
    expect(back.stored.hats).toEqual({ tophat: 2, 'cap:red': 2, halo: 1 });
    raw.state.monkeys[0] = { ...raw.state.monkeys[0], hats: undefined, hat: undefined, hatColor: 'plaid', accessories: ['glasses', 'cap'] };
    const m = deserialize(JSON.stringify(raw)).monkeys[0];
    expect(m.hat).toBe('cap'); // glasses aren't a hat any more
    expect(m.hatColor).toBe('');
  });

  it('falls back to a fresh state on missing or corrupt saves', () => {
    expect(deserialize(null, 5)).toEqual(createInitialState(5));
    expect(deserialize('not json', 5)).toEqual(createInitialState(5));
  });

  it('starts fresh from a save of the old placeholder game', () => {
    const old = JSON.stringify({ version: 1, state: { currency: 500, generators: { worker: 3 } } });
    expect(deserialize(old, 5)).toEqual(createInitialState(5));
  });

  it('loads a version 2 save as owning its whole play, with pins kept', () => {
    const old = JSON.stringify({ version: 2, state: { currency: 7, play: 'hamlet', pinned: [3, 9], letters: ['I'] } });
    const s = deserialize(old, 5);
    expect(s.owned).toEqual(['hamlet']);
    expect(s.pinned).toEqual([
      { play: 'hamlet', index: 3 },
      { play: 'hamlet', index: 9 },
    ]);
    expect(s.currency).toBe(7);
  });

  it('gives an old save one Word per different word it has spelled', () => {
    const s = startedGame(0);
    s.stats.words = { CAT: 3, DOG: 1 };
    const raw = JSON.parse(serialize(s));
    delete raw.state.words;
    expect(deserialize(JSON.stringify(raw)).words).toBe(2);
  });

  it('gives every monkey of an old save its shared typing level, with the typewriter it needs', () => {
    const s = startedGame(0);
    s.monkeys.push(createMonkey());
    const raw = JSON.parse(serialize(s));
    raw.state.typingLevel = 23;
    for (const m of raw.state.monkeys) {
      delete m.skill;
      delete m.typewriter;
    }
    const loaded = deserialize(JSON.stringify(raw));
    expect(loaded.monkeys.map((m) => [m.skill, m.typewriter])).toEqual([[23, 4], [23, 4]]);
  });

  it('fills in missing fields', () => {
    const s = deserialize(JSON.stringify({ version: 3, state: { currency: 7, letters: ['I', 'bad'] } }), 5);
    expect(s.currency).toBe(7);
    expect(s.letters).toEqual(['I']);
    expect(s.monkeys).toEqual(startedGame(5).monkeys.map((m) => ({ ...m, performer: '' }))); // picked when it starts work
    expect(s.lastSaved).toBe(5);
  });
});

describe('office space in saves', () => {
  it('keeps rooms, squares, furniture and options, and gives saves from before rooms an office', () => {
    const s = startedGame(0);
    s.office.push({ id: 'r2', kind: 'break', department: '', cells: [[0, 0], [1, 0]] });
    s.squaresBought = 3;
    s.settings.autoPlaceFurniture = false;
    s.furniture.push({ kind: 'plant', room: 'r2', x: 0, y: 0 }, { kind: 'nonsense', room: 'r2', x: 1, y: 0 });
    const back = deserialize(serialize(s));
    expect(back.office).toEqual(s.office);
    expect(back.squaresBought).toBe(3);
    expect(back.settings.autoPlaceFurniture).toBe(false);
    expect(back.settings.lightBackground).toBe(false);
    expect(back.settings.homeDepartment).toBe('');
    expect(back.furniture).toEqual([{ kind: 'desk', room: 'r1', x: 0, y: 0 }, { kind: 'plant', room: 'r2', x: 0, y: 0 }]);
    const old = JSON.parse(serialize(s));
    delete old.state.office;
    delete old.state.settings;
    old.state.monkeys = Array.from({ length: 7 }, () => createMonkey());
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.office).toHaveLength(1);
    expect(loaded.furniture.filter((f) => f.kind === 'desk')).toHaveLength(7);
    expect(loaded.settings.autoPlaceFurniture).toBe(true);
    expect(loaded.settings.lightBackground).toBe(false);
    expect(loaded.settings.homeDepartment).toBe('');
  });

  it('keeps hallways, doors and per-department hiring, and lays out saves from before hallways', () => {
    const s = startedGame(0);
    s.currency = s.sentences = 1e12;
    buyRoom(s, 'break');
    s.monkeysBought = { comedy: 3 };
    s.folios = 2;
    s.folioPages = 1234;
    s.furniture[0].turned = true;
    const back = deserialize(serialize(s));
    expect(back.furniture[0].turned).toBe(true);
    expect(back.halls).toEqual(s.halls);
    expect(back.doors).toEqual(s.doors);
    expect(back.monkeysBought).toEqual({ comedy: 3 });
    expect([back.folios, back.folioPages]).toEqual([2, 1234]);
    const before = JSON.parse(serialize(s));
    delete before.state.folioBoost;
    expect(deserialize(JSON.stringify(before)).folioBoost).toBeCloseTo(1 + 1234 * 0.001); // a save from before Folios multiplied: all its pages in one
    const old = JSON.parse(serialize(s));
    delete old.state.halls;
    delete old.state.doors;
    old.state.office[1].cells = [[0, 0], [1, 0], [0, 1], [1, 1]]; // every room on its own grid, as before
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.office[1].cells.some(([x, y]) => x === 0 && y === 0)).toBe(false);
    expect(connectedRooms(loaded).has(loaded.office[1].id)).toBe(true);
  });
});

describe('combo upgrades in old saves', () => {
  it("turns an old save's combo cap raises into every monkey's training", () => {
    const old = JSON.parse(serialize(startedGame(0)));
    old.version = 3;
    for (const m of old.state.monkeys) delete m.training;
    old.state.comboCapLevel = 3;
    expect(deserialize(JSON.stringify(old)).monkeys.map((m) => m.training)).toEqual([3]);
  });

  it("gives every monkey, in every branch, the old company-wide starting combo as its training", () => {
    const old = JSON.parse(serialize(startedGame(0)));
    old.version = 11;
    for (const m of old.state.monkeys) delete m.training;
    old.state.comboStartLevel = 4;
    old.state.branches = [{ name: 'Other', fields: { monkeys: [{ ...old.state.monkeys[0] }] }, ranUntil: 0 }];
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.monkeys.every((m) => m.training === 4)).toBe(true);
    expect('comboStartLevel' in loaded).toBe(false);
    expect(loaded.branches[0].fields.monkeys?.map((m) => m.training)).toEqual([4]);
  });
});

describe('texts replaced by public-domain editions', () => {
  it("moves an old save's progress in De generatione and De natura deorum onto the new lines", () => {
    const lines = (id: string) => (JSON.parse(readFileSync(`data/plays/${id}.json`, 'utf8')) as { lines: [number, number][] }).lines;
    const gen = lines('generatione');
    const sceneLines = (all: [number, number][], key: string) => all.flatMap((l, i) => (`${l[0]}.${l[1]}` === key ? [i] : []));
    const old = JSON.parse(serialize(startedGame(0)));
    old.version = 4;
    // The old De generatione: chapter 1.1 was lines 0-107 and 1.9 (Prantl's, with Bekker's 1.10) lines 1300-1482.
    old.state.owned = ['hamlet:1.1', 'generatione:1.1', 'generatione:1.9', 'natura:1.16', 'natura:1'];
    old.state.scenesDone = ['generatione:1.1', 'natura:1.16'];
    old.state.completed = { generatione: Array.from({ length: 108 }, (_, i) => i), hamlet: [3] };
    old.state.pinned = [{ play: 'generatione', index: 107 }, { play: 'hamlet', index: 9 }];
    const s = deserialize(JSON.stringify(old));
    expect(s.completed.generatione).toEqual(sceneLines(gen, '1.1')); // the whole first chapter, as many lines as it has now
    expect(s.completed.hamlet).toEqual([3]);
    expect(s.pinned).toEqual([{ play: 'generatione', index: sceneLines(gen, '1.1').at(-1) }, { play: 'hamlet', index: 9 }]);
    expect(s.owned).toEqual(['hamlet', 'natura', 'generatione']); // texts are owned whole since save version 7
    expect(s.scenesDone).toEqual(['generatione:1.1']); // natura 1.16 now needs 1.17's lines too
  });
});

describe('versions', () => {
  it('writes the game version into saves, and migrates saves one version at a time', async () => {
    const { GAME_VERSION } = await import('../src/version');
    const { SAVE_VERSION, migrations, saveVersions } = await import('../src/game/save');
    const pkg = JSON.parse((await import('node:fs')).readFileSync('package.json', 'utf8'));
    expect(pkg.version).toBe(GAME_VERSION);
    const raw = serialize(startedGame(0));
    expect(saveVersions(raw)).toEqual({ version: SAVE_VERSION, gameVersion: GAME_VERSION });
    expect(saveVersions('{"version":3,"state":{}}')).toEqual({ version: 3, gameVersion: '' }); // from before game versions
    expect(saveVersions('nonsense')).toBeNull();
    // Every format since 2 has a way up to now.
    for (let v = 3; v < SAVE_VERSION; v++) expect(migrations[v]).toBeTypeOf('function');
    const newer = JSON.parse(raw);
    newer.version = SAVE_VERSION + 1;
    newer.state.currency = 42;
    expect(deserialize(JSON.stringify(newer)).currency).toBe(42); // a newer save still loads as well as it can
  });
});


describe('migrations', () => {
  it('10 -> 11: promotions become seniority, managers tier 2 and everyone else tier 1', () => {
    const s = startedGame(0);
    const raw = JSON.parse(serialize(s));
    raw.version = 10;
    const m = { ...raw.state.monkeys[0] };
    delete m.seniority;
    delete m.tier;
    raw.state.monkeys = [{ ...m, promotions: 2 }, { ...m, manager: true, promotions: 0 }];
    const back = deserialize(JSON.stringify(raw));
    expect(back.monkeys.map((x) => [x.seniority, x.tier])).toEqual([[2, 1], [0, 2]]);
    expect('promotions' in back.monkeys[0]).toBe(false);
  });

  it("5 -> 6: a manager's two upgrades become one, at the higher level", async () => {
    const s = startedGame(0);
    const raw = JSON.parse(serialize(s));
    raw.version = 5;
    raw.state.monkeys = [{ ...raw.state.monkeys[0], managerLevel: 1, managerSpeedLevel: 3 }, { ...raw.state.monkeys[0], managerLevel: 2 }];
    const back = deserialize(JSON.stringify(raw));
    expect(back.monkeys.map((m) => m.managerLevel)).toEqual([3, 2]);
    expect('managerSpeedLevel' in back.monkeys[0]).toBe(false);
  });

  it('6 -> 7: a text owned in acts or scenes is owned whole', () => {
    const s = startedGame(0);
    const raw = JSON.parse(serialize(s));
    raw.version = 6;
    raw.state.owned = ['macbeth:1.2', 'macbeth:2', 'midsummer', 'richard3:3'];
    expect(deserialize(JSON.stringify(raw)).owned).toEqual(['macbeth', 'midsummer', 'richard3']);
  });

  it('6 -> 7: a staff department already built has its research done', () => {
    const s = startedGame(0);
    const raw = JSON.parse(serialize(s));
    raw.version = 6;
    raw.state.office.push({ ...raw.state.office[0], id: 'x', kind: 'hr' });
    raw.state.researched = ['chairs'];
    expect(deserialize(JSON.stringify(raw)).researched).toEqual(['chairs', 'dept-hr']);
  });

  it('7 -> 8: squares past the size a room came in count as bought, up to the squares bought', () => {
    const s = startedGame(0);
    const raw = JSON.parse(serialize(s));
    raw.version = 7;
    raw.state.office[0].cells.push([2, 0], [2, 1], [3, 0]);
    raw.state.office.push({ id: 'r9', kind: 'break', department: '', cells: [[0, 5], [1, 5], [2, 5], [0, 6], [1, 6], [2, 6], [3, 6]] });
    raw.state.squaresBought = 3;
    for (const r of raw.state.office) delete r.bought;
    const back = deserialize(JSON.stringify(raw));
    expect(back.office[0].bought).toBe(3);
    expect(back.office.find((r) => r.id === 'r9')?.bought).toBeUndefined(); // no squares bought left for it
    expect(back.freeHires).toEqual([raw.state.office[0].department]); // departments built already had their free monkey
  });

  it("8 -> 9: word slots stay with a department's manager; without one they go and their Lines come back", () => {
    const s = startedGame(0);
    s.departments = ['comedy', 'tragedy'];
    const raw = JSON.parse(serialize(s));
    raw.version = 8;
    raw.state.monkeys = [{ ...raw.state.monkeys[0], department: 'comedy', manager: true }, { ...raw.state.monkeys[0], department: 'tragedy' }];
    raw.state.slots = [
      { department: 'comedy', position: 1, word: 'AY', on: true },
      { department: 'tragedy', position: 1, word: 'NO', on: true },
      { department: 'tragedy', position: 2, word: 'MY', on: true },
    ];
    raw.state.lines = 5;
    const back = deserialize(JSON.stringify(raw));
    expect(back.slots.map((x) => x.department)).toEqual(['comedy']);
    expect(back.lines).toBe(5 + slotCost(0) + slotCost(1));
  });
});
