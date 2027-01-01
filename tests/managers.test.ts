import { describe, expect, it } from 'vitest';
import { hats, hr, managerDesk, managers, monkeyStats, research, staffLevels, traits } from '../src/game/config';
import {
  buyFurniture,
  buyRoom,
  deskOf,
  departmentRoom,
  giveTraits,
  hidesManagerBook,
  hireManager,
  managerBlocker,
  managerCost,
  managerOf,
  monkeySpeed,
  officeOf,
  officelessDepartments,
  pointsMultiplier,
  managerChairOpen,
  noteManagerChairs,
  promoteBlocker,
  canSwapManager,
  swapManager,
  tierBlocker,
  tierName,
  promoteMonkey,
  demoteManager,
  demotePosts,
  fireMonkey,
  postOf,
  readManagerBook,
  roomDesks,
  tick,
  traitBonus,
  traitMood,
} from '../src/game/logic';
import { doorBetween, loungeOf } from '../src/game/layout';
import { deserialize, serialize } from '../src/game/save';
import { createMonkey, type GameState } from '../src/game/state';
import { startedGame } from './start';
import { sellEverything } from './unlocks';

sellEverything();

/** One comedy department with `typists` typing monkeys, each at its desk, and plenty of bananas. */
function department(typists: number): GameState {
  const s = startedGame(0);
  s.letters = ['I'];
  s.departments = ['comedy'];
  s.monkeys[0].department = 'comedy';
  const room = departmentRoom(s, 'comedy')!;
  room.cells.push([0, 2], [1, 2], [2, 2], [0, 3], [1, 3], [2, 3]);
  s.monkeys[0].seniority = 1; // Senior: ready to be promoted to manager (tiers)
  while (s.monkeys.length < typists) {
    s.monkeys.push({ ...createMonkey(), department: 'comedy', seniority: 1 });
    const [x, y] = room.cells.find(([cx, cy]) => !s.furniture.some((f) => f.room === room.id && f.x === cx && f.y === cy))!;
    s.furniture.push({ kind: 'desk', room: room.id, x, y });
  }
  s.currency = s.sentences = 1e15;
  return s;
}

describe("managers' offices", () => {
  it('are bought for a department with a room, beside it with a door between, with a manager\'s desk', () => {
    const s = department(1);
    expect(officelessDepartments(s)).toEqual(['comedy']);
    expect(buyRoom(s, 'office')).toBe(false); // which department's?
    expect(buyRoom(s, 'office', 'comedy')).toBe(true);
    const office = officeOf(s, 'comedy')!;
    expect(office.kind).toBe('office');
    expect(doorBetween(s, office, departmentRoom(s, 'comedy')!)).toBe(true);
    expect(s.furniture.filter((f) => f.room === office.id).map((f) => f.kind)).toEqual([managerDesk.id]); // a safe is bought separately
    expect(buyRoom(s, 'office', 'comedy')).toBe(false); // one each
    expect(officelessDepartments(s)).toEqual([]);
    expect(loungeOf(s, departmentRoom(s, 'comedy'))).toBeUndefined(); // an office is no break room
  });

  it("sell spare manager's desks, which only stand in offices", () => {
    const s = department(1);
    expect(buyFurniture(s, managerDesk.id)).toBe(false); // no office yet
    buyRoom(s, 'office', 'comedy');
    s.furniture = s.furniture.filter((f) => f.kind !== managerDesk.id);
    expect(buyFurniture(s, managerDesk.id)).toBe(true);
    expect(s.furniture[s.furniture.length - 1].room).toBe(officeOf(s, 'comedy')!.id);
  });
});

describe('promoting a monkey to manager', () => {
  it('needs what a hire needs; it moves to the manager\'s desk for free', () => {
    const s = department(managers.minDepartmentMonkeys - 1);
    expect(promoteBlocker(s, 0)).toBe('office needed');
    buyRoom(s, 'office', 'comedy');
    expect(promoteBlocker(s, 0)).toBe('1 more monkey needed');
    expect(promoteMonkey(s, 0)).toBe(false);
    const s2 = department(managers.minDepartmentMonkeys + 1);
    buyRoom(s2, 'office', 'comedy');
    s2.monkeys[1].tempLeft = 100;
    expect(promoteBlocker(s2, 1)).toBe("temps can't be promoted");
    const room = departmentRoom(s2, 'comedy')!;
    const desks = roomDesks(s2, room).length;
    const money = s2.currency;
    expect(promoteMonkey(s2, 0)).toBe(true);
    expect(s2.currency).toBe(money);
    expect(managerOf(s2, 'comedy')).toBe(s2.monkeys[0]);
    expect(s2.furniture[deskOf(s2, 0)!]).toMatchObject({ kind: managerDesk.id, room: officeOf(s2, 'comedy')!.id });
    expect(roomDesks(s2, room)).toHaveLength(desks - 1); // its typing desk is free for a new hire
    expect(new Set(s2.monkeys.map((_, i) => deskOf(s2, i))).size).toBe(s2.monkeys.length);
    expect(promoteBlocker(s2, 2)).toBe('has a manager');
  });

  it('needs a Senior monkey (tier 2 asks for seniority), and a manager keeps its tier when it steps down', () => {
    const s = department(managers.minDepartmentMonkeys + 1);
    buyRoom(s, 'office', 'comedy');
    for (const m of s.monkeys) m.seniority = 0;
    expect(s.monkeys[0].tier).toBe(1);
    expect(promoteBlocker(s, 0)).toBe('needs to be Senior first');
    expect(promoteMonkey(s, 0)).toBe(false);
    s.monkeys[0].seniority = 1;
    expect(promoteMonkey(s, 0)).toBe(true);
    expect(s.monkeys[0].tier).toBe(2);
    expect(canSwapManager(s, 1)).toBe(false); // not Senior either
    s.monkeys[1].seniority = 1;
    expect(swapManager(s, 1)).toBe(true);
    expect(s.monkeys[0]).toMatchObject({ manager: false, tier: 2 }); // stepped down, still tier 2
    expect(tierBlocker(s.monkeys[0], 2)).toBe('');
    s.monkeys[0].seniority = 0;
    expect(canSwapManager(s, 0)).toBe(true); // it can come back without qualifying again
    expect(tierName(2)).toBe('Manager');
  });
});

describe('demoting a manager', () => {
  it('sends it to a department with an open seat, without its manager upgrades, and its chair stays open', () => {
    const s = department(managers.minDepartmentMonkeys);
    buyRoom(s, 'office', 'comedy');
    expect(promoteMonkey(s, 0)).toBe(true);
    const boss = s.monkeys[0];
    boss.managerLevel = 3;
    boss.sentenceStreak = 2;
    expect(demoteManager(s, 1, 'comedy')).toBe(false); // not a manager
    expect(demotePosts(s, 0).map((p) => p.id)).toContain('comedy'); // back to its own typists
    expect(demoteManager(s, 0, 'comedy')).toBe(true);
    expect(boss).toMatchObject({ manager: false, managerLevel: 0, sentenceStreak: 0, target: null });
    expect(postOf(s, boss)).toBe('comedy');
    expect(managerOf(s, 'comedy')).toBeUndefined();
    expect(s.furniture[deskOf(s, 0)!]).toMatchObject({ kind: 'desk', room: departmentRoom(s, 'comedy')!.id });
    expect(new Set(s.monkeys.map((_, i) => deskOf(s, i))).size).toBe(s.monkeys.length);
    expect(promoteBlocker(s, 1)).toBe(''); // a better-suited monkey can take the chair
    expect(promoteMonkey(s, 1)).toBe(true);
  });

  it('has nowhere to go when every department is full, so it can only be fired', () => {
    const s = department(managers.minDepartmentMonkeys);
    buyRoom(s, 'office', 'comedy');
    expect(promoteMonkey(s, 0)).toBe(true);
    const room = departmentRoom(s, 'comedy')!;
    room.cells.push([3, 2], [3, 3], [4, 2], [4, 3]);
    while (demotePosts(s, 0).length > 0) {
      s.monkeys.push({ ...createMonkey(), department: 'comedy' });
      const [x, y] = room.cells.find(([cx, cy]) => !s.furniture.some((f) => f.room === room.id && f.x === cx && f.y === cy))!;
      s.furniture.push({ kind: 'desk', room: room.id, x, y });
    }
    expect(demoteManager(s, 0, 'comedy')).toBe(false); // full
    expect(fireMonkey(s, 0)).toBe(true);
    expect(managerOf(s, 'comedy')).toBeUndefined();
  });
});

describe("a manager's chair", () => {
  it('opens for good once the department has had enough typists, so one of them can be promoted', () => {
    const s = department(managers.minDepartmentMonkeys);
    buyRoom(s, 'office', 'comedy');
    expect(managerChairOpen(s, 'comedy')).toBe(true);
    expect(promoteBlocker(s, 0)).toBe(''); // 3 typists: one can become their manager
    noteManagerChairs(s);
    s.monkeys.splice(1);
    expect(managerBlocker(s, 'comedy')).toBe(''); // still open with fewer typists
    expect(promoteMonkey(s, 0)).toBe(true);
    const saved = deserialize(serialize(s));
    expect(saved.managerChairs).toEqual(['comedy']);
  });
});

describe('hiring a manager', () => {
  it('needs an office with a door and a desk, and enough typing monkeys; the manager sits in the office', () => {
    const s = department(managers.minDepartmentMonkeys - 1);
    expect(managerBlocker(s, 'comedy')).toBe('office needed');
    buyRoom(s, 'office', 'comedy');
    expect(managerBlocker(s, 'comedy')).toBe('1 more monkey needed');
    expect(hireManager(s, 'comedy')).toBe(false);
    const s2 = department(managers.minDepartmentMonkeys);
    buyRoom(s2, 'office', 'comedy');
    const office = officeOf(s2, 'comedy')!;
    const doors = s2.doors;
    s2.doors = [];
    expect(managerBlocker(s2, 'comedy')).toBe('door needed');
    s2.doors = doors;
    expect(managerBlocker(s2, 'comedy')).toBe('');
    const cost = managerCost(s2, 'comedy');
    const desks = roomDesks(s2, departmentRoom(s2, 'comedy')!).length;
    s2.currency = cost;
    expect(hireManager(s2, 'comedy')).toBe(true);
    expect(s2.currency).toBe(0);
    const boss = s2.monkeys.length - 1;
    expect(managerOf(s2, 'comedy')).toBe(s2.monkeys[boss]);
    expect(s2.furniture[deskOf(s2, boss)!]).toMatchObject({ kind: managerDesk.id, room: office.id });
    expect(roomDesks(s2, departmentRoom(s2, 'comedy')!)).toHaveLength(desks); // no desk taken from the typists
    expect(new Set(s2.monkeys.map((_, i) => deskOf(s2, i))).size).toBe(s2.monkeys.length); // one each
    expect(managerBlocker(s2, 'comedy')).toBe('has a manager');
  });
});

describe("the manager's book", () => {
  it("hides in a manager's desk until read", () => {
    const s = department(1);
    buyRoom(s, 'office', 'comedy');
    const i = s.furniture.findIndex((f) => f.kind === managerDesk.id);
    expect(hidesManagerBook(s, 0)).toBe(false); // a plain desk
    expect(hidesManagerBook(s, i)).toBe(true);
    expect(readManagerBook(s, i)).toBe(true);
    expect(s.managerBook).toBe(true);
    expect(hidesManagerBook(s, i)).toBe(false);
    expect(readManagerBook(s, i)).toBe(false);
  });
});

describe('traits', () => {
  const as = (s: GameState, i: number, trait: string) => {
    s.monkeys[i].trait = trait;
    return s.monkeys[i];
  };

  it('are given at random to every monkey without one, and kept', () => {
    const s = department(3);
    giveTraits(s, () => 0.99);
    expect(s.monkeys.map((m) => m.trait)).toEqual(Array(3).fill(traits[traits.length - 1].id));
    s.monkeys[1].trait = 'nightowl';
    s.monkeys.push(createMonkey());
    tick(s, 1, () => 0);
    expect(s.monkeys.map((m) => m.trait)).toEqual([traits[traits.length - 1].id, 'nightowl', traits[traits.length - 1].id, traits[0].id]);
  });

  it('work whether or not the book has been read', () => {
    const s = department(1);
    const base = monkeySpeed(s, s.monkeys[0]);
    as(s, 0, 'perfectionist');
    expect(s.managerBook).toBe(false);
    expect(monkeySpeed(s, s.monkeys[0])).toBeCloseTo(base * 0.9);
    expect(pointsMultiplier(s, s.monkeys[0])).toBeCloseTo(pointsMultiplier(s) * 1.2);
  });

  it('night owls and early birds go by the game clock', () => {
    const s = department(2);
    const owl = as(s, 0, 'nightowl');
    const bird = as(s, 1, 'earlybird');
    s.clock = 23 * 60;
    expect(traitBonus(s, owl, 'speed')).toBeCloseTo(0.15);
    expect(traitBonus(s, bird, 'speed')).toBeCloseTo(-0.05);
    s.clock = 7 * 1440 + 9 * 60;
    expect(traitBonus(s, owl, 'speed')).toBeCloseTo(-0.05);
    expect(traitBonus(s, bird, 'speed')).toBeCloseTo(0.1);
  });

  it('social monkeys like company and loners don\'t', () => {
    const s = department(3);
    expect(traitBonus(s, as(s, 0, 'social'), 'speed')).toBeCloseTo(0.06);
    expect(traitBonus(s, as(s, 1, 'loner'), 'speed')).toBeCloseTo(0.15);
    const crowd = department(8);
    expect(traitBonus(crowd, as(crowd, 0, 'social'), 'speed')).toBeCloseTo(0.15); // capped
    expect(traitBonus(crowd, as(crowd, 1, 'loner'), 'speed')).toBeCloseTo(-0.05);
  });

  it('green thumbs, bookworms and couch potatoes want their furniture', () => {
    const s = department(1);
    const m = as(s, 0, 'greenthumb');
    expect(traitMood(s, m)).toBe(0);
    s.furniture.push({ kind: 'plant', room: 'r1', x: 2, y: 3 });
    expect(traitBonus(s, m, 'speed')).toBeCloseTo(0.1);
    as(s, 0, 'bookworm');
    expect(traitBonus(s, m, 'pay')).toBe(0);
    s.furniture.push({ kind: 'bookshelf', room: 'r1', x: 1, y: 3 });
    expect(traitBonus(s, m, 'pay')).toBeCloseTo(0.1);
    as(s, 0, 'couchpotato');
    buyRoom(s, 'break');
    expect(traitBonus(s, m, 'rest')).toBe(0);
    expect(buyFurniture(s, 'couch', 'break')).toBe(true);
    expect(traitBonus(s, m, 'rest')).toBeCloseTo(0.3);
  });

  it('claustrophobic monkeys want a window by their desk', () => {
    const s = department(1);
    const m = as(s, 0, 'claustrophobic');
    const { x, y } = s.furniture[deskOf(s, 0)!];
    s.windows = [{ x, y, side: 'n' }];
    expect(traitMood(s, m)).toBe(1);
    s.windows = [];
    s.doors = [];
    expect(traitMood(s, m)).toBe(-1);
    s.doors = [{ x: x + 1, y: y + 1, side: 'e' }];
    expect(traitMood(s, m)).toBe(0);
  });
});

describe('traits and offices in saves', () => {
  it('keep traits, offices and the book; unknown traits are dropped', () => {
    const s = department(2);
    buyRoom(s, 'office', 'comedy');
    s.monkeys[0].trait = 'loner';
    s.monkeys[1].trait = 'nonsense';
    s.managerBook = true;
    const back = deserialize(serialize(s));
    expect(back.monkeys.map((m) => m.trait)).toEqual(['loner', '']);
    expect(back.managerBook).toBe(true);
    expect(officeOf(back, 'comedy')?.kind).toBe('office');
    expect(deserialize(serialize(startedGame(0))).managerBook).toBe(false);
  });
});

describe('R&D', () => {
  it('opens with the first manager, needs a lab and researchers, and researches in real time, faster with more researchers', async () => {
    const { research } = await import('../src/game/config');
    const L = await import('../src/game/logic');
    const s = department(4);
    expect(L.canBuildLab(s)).toBe(false);
    expect(buyRoom(s, 'lab')).toBe(false);
    s.monkeys.push({ ...createMonkey(), department: 'comedy', manager: true });
    expect(L.researcherBlocker(s)).toBe('lab needed');
    expect(L.roomCost(s, 'lab')).toBe(L.roomCost(s) * research.labCostFactor);
    const hirePrice = L.researcherCost(s);
    expect(buyRoom(s, 'lab', undefined, undefined, () => 0.5)).toBe(true); // building the lab opens R&D
    expect(s.researchOpen).toBe(true);
    expect(L.researchers(s)).toHaveLength(0);
    expect(s.applicants).toHaveLength(3); // with a free researcher, picked from three
    expect(deserialize(serialize(s)).applicants).toEqual(s.applicants); // still waiting after a reload
    const pick = s.applicants[1];
    expect(L.takeApplicant(s, 1)).toBe(true);
    expect(s.applicants).toEqual([]);
    expect(L.researchers(s)).toHaveLength(1);
    expect(s.monkeys[L.researchers(s)[0]].stats).toEqual(pick.stats);
    expect(L.deskOf(s, L.researchers(s)[0])).toBeDefined();
    expect(L.researcherCost(s)).toBeGreaterThan(hirePrice); // a hire, paid for with the room
    expect(buyRoom(s, 'lab')).toBe(false); // one lab
    expect(L.hireResearcher(s)).toBe(true);
    const r = L.researchers(s);
    expect(r).toHaveLength(2);
    for (const i of r) s.monkeys[i].trait = 'none';
    expect(L.isTypist(s.monkeys[r[0]])).toBe(false);
    expect(L.monkeyGenre(s, s.monkeys[r[0]])).toBeUndefined();
    const p = research.projects.find((q) => q.id === 'chairs')!;
    expect(L.startResearch(s, p.id)).toBe(true);
    expect(L.researchTeam(s, p.id)).toHaveLength(1); // the team it needs, no more
    const snacks = research.projects.find((q) => q.id === 'snacks')!;
    expect(L.researchBlocker(s, snacks)).toBe(`needs a level ${snacks.level} researcher`);
    expect(L.startResearch(s, 'snacks')).toBe(false);
    expect(L.addResearcher(s, p.id)).toBe(true); // the free one joins
    expect(L.researchSecondsLeft(s, p.id)).toBeCloseTo((p.hours * 3600) / 2);
    L.advanceResearch(s, (p.hours * 3600) / 2);
    expect(s.researched).toEqual([p.id]);
    expect(s.researching).toEqual({});
    expect(r.every((i) => s.monkeys[i].project === '')).toBe(true); // the team is free again
    expect(L.researchBonus(s, 'drain')).toBeCloseTo(p.drain!);
    const back = deserialize(serialize(s));
    expect(back.researched).toEqual([p.id]);
    expect(back.researchOpen).toBe(true);
    expect(L.researchers(back)).toHaveLength(2);
    // A level opens harder research; projects run side by side, each with its own team.
    s.currency = 1e15;
    expect(L.buyLevel(s, r[0])).toBe(true);
    expect(s.monkeys[r[0]].level).toBe(1);
    expect(L.startResearch(s, 'snacks')).toBe(true);
    expect(L.researchTeam(s, 'snacks')).toEqual([r[0]]);
    expect(L.startResearch(s, 'spelling')).toBe(false); // level 2
    expect(L.researchRate(s, 'snacks')).toBeCloseTo(1 + staffLevels.perLevel);
    // No researchers, no progress.
    s.monkeys = s.monkeys.filter((m) => !L.isResearcher(m));
    L.advanceResearch(s, 3600);
    expect(s.researching.snacks).toBe(0);
    expect(L.researchSecondsLeft(s, 'snacks')).toBe(Infinity);
  });

  it('caps levels at each raise, and every 5 raises a promotion: a title, a bonus, and the next raises', async () => {
    const L = await import('../src/game/logic');
    const { seniority, typing } = await import('../src/game/config');
    const s = startedGame(0);
    s.currency = 1e30;
    s.letters = ['I'];
    s.monkeys.push({ ...createMonkey(), department: research.id });
    const i = s.monkeys.length - 1;
    const m = s.monkeys[i];
    for (let k = 0; k < typing.levelsPerTypewriter; k++) expect(L.buyLevel(s, i)).toBe(true);
    expect(L.buyLevel(s, i)).toBe(false); // needs a raise
    expect(L.buyTypewriter(s, i)).toBe(true);
    expect(L.levelCap(m)).toBe(2 * typing.levelsPerTypewriter);
    expect(L.buyLevel(s, i)).toBe(true);
    expect(L.buySeniority(s, i)).toBe(false); // not enough raises
    for (let k = 1; k < seniority.raisesPer; k++) expect(L.buyTypewriter(s, i)).toBe(true);
    expect(L.buyTypewriter(s, i)).toBe(false); // the next raise waits for a promotion
    expect(L.jobTitle(m)).toBe('Researcher');
    const before = L.levelFactor(m);
    expect(L.buySeniority(s, i)).toBe(true);
    expect(L.jobTitle(m)).toBe('Senior Researcher');
    expect(L.levelFactor(m)).toBeCloseTo(before * (1 + seniority.staffBonus));
    expect(L.buyTypewriter(s, i)).toBe(true);
    // Typists too: a promotion makes them type faster.
    s.monkeys[0].typewriter = seniority.raisesPer;
    s.monkeys[0].stats = { ...s.monkeys[0].stats, speed: 100 }; // already at max: the step's +10 speed adds nothing here
    const speed = L.monkeySpeed(s, s.monkeys[0]);
    expect(L.buySeniority(s, 0)).toBe(true);
    expect(L.jobTitle(s.monkeys[0])).toBe('Senior Typist');
    expect(L.monkeySpeed(s, s.monkeys[0])).toBeCloseTo(speed * (1 + seniority.typingBonus));
  });

  it('migrates the one project under way to its researchers', () => {
    const s = startedGame(0);
    s.monkeys.push({ ...createMonkey(), department: research.id });
    const old = JSON.parse(serialize(s));
    old.version = 9;
    old.state.researching = 'chairs';
    old.state.researchProgress = 100;
    for (const m of old.state.monkeys) delete m.project;
    const back = deserialize(JSON.stringify(old));
    expect(back.researching).toEqual({ chairs: 100 });
    expect(back.monkeys[back.monkeys.length - 1].project).toBe('chairs');
  });
});

describe('HR', () => {
  it('opens with an office after the first manager; HR monkeys make typists happier and new monkeys cheaper', async () => {
    const { hr } = await import('../src/game/config');
    const L = await import('../src/game/logic');
    const s = department(managers.minDepartmentMonkeys);
    expect(L.canBuildHR(s)).toBe(false); // no manager yet
    expect(buyRoom(s, 'hr')).toBe(false);
    buyRoom(s, 'office', 'comedy');
    expect(hireManager(s, 'comedy')).toBe(true);
    expect(L.hrBlocker(s)).toBe('Monkey Resources Department needed');
    const happy = L.happiness(s, 'comedy');
    s.researched.push('dept-hr'); // R&D opens it
    expect(buyRoom(s, 'hr')).toBe(true);
    expect(buyRoom(s, 'hr')).toBe(false); // one HR Department
    expect(L.hireHR(s)).toBe(true); // a Recruiter
    expect(L.hireHR(s, undefined, 'negotiator')).toBe(true);
    const staff = L.hrStaff(s);
    expect(staff.map((i) => L.hrRole(s.monkeys[i]))).toEqual(['recruiter', 'negotiator']);
    expect(staff).toHaveLength(2);
    expect(L.isTypist(s.monkeys[staff[0]])).toBe(false);
    expect(L.monkeyGenre(s, s.monkeys[staff[0]])).toBeUndefined();
    expect(s.furniture[deskOf(s, staff[1])!].room).toBe(L.hrRoom(s)!.id);
    expect(L.happiness(s, 'comedy')).toBeCloseTo(happy + 2 * hr.happierEach);
    expect(L.nextMonkeyCost(s, 'comedy')).toBe(Math.ceil(L.monkeyCost(L.hiresSoFar(s)) * (1 - hr.discountEach))); // only the Negotiator talks prices down; the HR hires count too
    expect(L.hrPayCut(s)).toBeCloseTo(hr.payCutEach);
    s.currency = 1e15;
    expect(L.buyLevel(s, staff[1])).toBe(true); // a level makes it a better Negotiator
    expect(L.hrPayCut(s)).toBeCloseTo(hr.payCutEach * 1.1);
    expect(L.buyLevel(s, staff[0])).toBe(true); // and the Recruiter's candidates better
    expect(L.recruiting(s).stat).toBeCloseTo(hr.statPerLevel);
    // Changing roles keeps the desk.
    const desk = deskOf(s, staff[0]);
    expect(L.moveMonkeyTo(s, staff[0], 'hr:negotiator')).toBe(true);
    expect(L.hrRole(s.monkeys[staff[0]])).toBe('negotiator');
    expect(deskOf(s, staff[0])).toBe(desk);
    expect(L.statsShown(s)).toBe(false); // no Recruiter, no stats
    while (L.hrStaff(s).length < hr.maxStaff && L.hireHR(s));
    expect(L.hrBlocker(s)).toMatch(/MR full|desk needed/);
    const back = deserialize(serialize(s));
    expect(L.hrStaff(back)).toHaveLength(L.hrStaff(s).length);
    expect(L.hrRoom(back)?.kind).toBe('hr');
  });
});

describe('hidden stats and job feelings', () => {
  it('are picked when a monkey joins, change what it does, and survive saves', async () => {
    const { monkeyStats } = await import('../src/game/config');
    const L = await import('../src/game/logic');
    const s = department(1);
    const m = s.monkeys[0];
    m.trait = 'none';
    let r = 0.5;
    giveTraits(s, () => ((r += 0.618) % 1));
    const ids = monkeyStats.stats.map((st) => st.id);
    expect(Object.keys(m.stats).sort()).toEqual([...ids].sort());
    expect(Object.values(m.stats).every((v) => v >= monkeyStats.min && v <= monkeyStats.max)).toBe(true);
    expect(Math.abs(Object.values(m.stats).reduce((a, b) => a + b, 0) - monkeyStats.total)).toBeLessThanOrEqual(ids.length);
    m.jobs = {};
    giveTraits(s, () => 0); // the first feeling for every job; stats already picked stay
    expect(Object.values(m.jobs)).toEqual(Array(monkeyStats.jobs.length).fill(monkeyStats.feelings[0].id));
    expect(L.jobOf(m)).toBe('typing');
    const loves = monkeyStats.feelings[0].bonus;
    m.stats = { speed: 90, stamina: 50, focus: 60, wits: 50, charm: 50, luck: 50 };
    const base = monkeySpeed(s, { ...m, stats: {}, jobs: {} }); // all stats in the middle
    // Typing works by speed (x2) and focus: (1.2 x 2 + 1.05) / 3.
    expect(L.jobFit(m)).toBeCloseTo((1.2 * 2 + 1.05) / 3);
    expect(monkeySpeed(s, m)).toBeCloseTo(base * L.jobFit(m) * (1 + loves));
    m.jobs.typing = 'detests';
    expect(L.jobBonus(m)).toBe(-0.4);
    const back = deserialize(serialize(s)).monkeys[0];
    expect(back).toMatchObject({ stats: m.stats, jobs: m.jobs });
    expect(deserialize(serialize({ ...s, monkeys: [{ ...m, stats: { speed: 700, focus: 40 }, jobs: { typing: 'nonsense' } }] })).monkeys[0]).toMatchObject({ stats: { focus: 40 }, jobs: {} }); // the rest picked again
  });

  it('roll prodigies, grow with seniority, and fit each job by its own stats', async () => {
    const { monkeyStats } = await import('../src/game/config');
    const L = await import('../src/game/logic');
    const prodigy = L.rollStats(() => 0); // under prodigyChance: the first stat at max
    expect(prodigy.speed).toBe(monkeyStats.max);
    expect(Object.values(prodigy).every((v) => v >= monkeyStats.min)).toBe(true);
    const s = department(1);
    const m = s.monkeys[0];
    m.stats = { speed: 50, stamina: 50, focus: 50, wits: 90, charm: 20, luck: 50 };
    expect(L.statsUsed(m)).toEqual(['speed', 'focus']);
    expect(L.jobFit(m)).toBeCloseTo(1);
    m.manager = true; // managing: wits x2, charm
    expect(L.statsUsed(m)).toEqual(['wits', 'charm']);
    expect(L.jobFit(m)).toBeCloseTo((1.2 * 2 + 0.85) / 3);
    m.manager = false;
    m.typewriter = 99; // raises enough for seniority
    expect(L.seniorityDue(m)).toBe(true);
    s.currency = L.seniorityCost(m);
    expect(L.buySeniority(s, 0)).toBe(true); // a typist grows its job's main stat, speed
    expect(m.stats.speed).toBe(50 + monkeyStats.perSeniority);
    expect(m.stats.charm).toBe(20);
    m.stats.speed = 95;
    s.currency = L.seniorityCost(m);
    if (L.seniorityDue(m)) {
      expect(L.buySeniority(s, 0)).toBe(true); // up to max
      expect(m.stats.speed).toBe(monkeyStats.max);
    }
    // Stamina sets how long energy lasts, whatever the job.
    const tired = L.energyRates(s, { ...m, stats: { ...m.stats, stamina: 10 } }).drainSeconds;
    expect(L.energyRates(s, { ...m, stats: { ...m.stats, stamina: 90 } }).drainSeconds).toBeCloseTo(tired * (1.2 / 0.8));
  });

  it('carry speed and stamina over from saves before six stats', async () => {
    const { SAVE_VERSION } = await import('../src/game/save');
    const s = department(1);
    const raw = JSON.parse(serialize(s));
    raw.version = 14;
    const old = raw.state.monkeys[0];
    delete old.stats;
    old.speedStat = 1.2;
    old.stamina = 0.8;
    raw.state.temps = [{ ...old, trait: 'motivator', speedStat: 1.4, stamina: 1.0, tempLeft: 100, jobs: { typing: 'loves' } }];
    const back = deserialize(JSON.stringify(raw));
    expect(SAVE_VERSION).toBe(15);
    expect(back.monkeys[0].stats).toEqual({ speed: 100, stamina: 10 });
    expect(back.temps[0].stats).toMatchObject({ speed: 100, stamina: 55, focus: 50 });
    giveTraits(back, () => 0.5);
    expect(back.monkeys[0].stats).toMatchObject({ speed: 100, stamina: 10 });
    expect(Object.keys(back.monkeys[0].stats)).toHaveLength(6);
  });
});

describe('hidden stats show', () => {
  it("scale a manager's bonus and show once an HR Department is built", async () => {
    const L = await import('../src/game/logic');
    const s = department(managers.minDepartmentMonkeys);
    buyRoom(s, 'office', 'comedy');
    hireManager(s, 'comedy');
    const boss = L.managerOf(s, 'comedy')!;
    boss.managerLevel = 1;
    boss.jobs = { managing: 'good' };
    expect(L.managerMultiplier(s, s.monkeys[0])).toBeCloseTo((1 + managers.bonusPerLevel) * 1.1);
    expect(L.statsShown(s)).toBe(false);
    s.researched.push('dept-hr'); // R&D opens it
    buyRoom(s, 'hr');
    expect(L.statsShown(s)).toBe(false); // nobody in HR yet
    expect(L.candidateStatsSeen(s)).toBe(0);
    expect(L.hireHR(s)).toBe(true);
    expect(L.statsShown(s)).toBe(true);
    expect(L.candidateStatsSeen(s)).toBe(hr.statsSeen); // more with the Recruiters' levels
  });
});

describe('traits that rub off on a room', () => {
  it("change every other monkey's happiness or speed in the same room, capped", async () => {
    const L = await import('../src/game/logic');
    const { traitRules } = await import('../src/game/config');
    const s = department(3);
    for (const m of s.monkeys) Object.assign(m, { trait: 'none', stats: {}, jobs: {} });
    const happy = L.monkeyHappiness(s, s.monkeys[1]);
    const speed = monkeySpeed(s, s.monkeys[1]);
    s.monkeys[0].trait = 'cheerleader';
    expect(L.monkeyHappiness(s, s.monkeys[1])).toBeCloseTo(happy + 0.05);
    expect(L.monkeyHappiness(s, s.monkeys[0])).toBeCloseTo(happy); // not itself
    s.monkeys[0].trait = 'slacker';
    expect(monkeySpeed(s, s.monkeys[1])).toBeCloseTo(speed * 0.95);
    expect(monkeySpeed(s, s.monkeys[0])).toBeCloseTo(speed * 1.1);
    s.monkeys[2].trait = 'motivator';
    expect(monkeySpeed(s, s.monkeys[1])).toBeCloseTo(speed); // -5% and +5%
    for (let k = 0; k < 15; k++) s.monkeys.push({ ...createMonkey(), department: 'comedy', trait: 'grump' });
    expect(L.roomEffect(s, s.monkeys[1], 'happiness')).toBe(-traitRules.maxRoomEffect);
  });
});

describe('hiring through HR', () => {
  it('draws candidates once there is an HR Department, prices them by their stats, and hires them as they are', async () => {
    const { hr } = await import('../src/game/config');
    const L = await import('../src/game/logic');
    const s = department(managers.minDepartmentMonkeys);
    L.drawCandidates(s, 1, () => 0.5);
    expect(s.candidates).toEqual([]); // no HR Department yet
    buyRoom(s, 'office', 'comedy');
    expect(promoteMonkey(s, 0)).toBe(true); // a manager, and a typing seat free
    s.researched.push('dept-hr'); // R&D opens it
    buyRoom(s, 'hr');
    L.drawCandidates(s, 1, () => 0.5);
    expect(s.candidates).toEqual([]); // nobody in HR yet
    expect(L.hrHappiness(s)).toBe(0);
    expect(L.hrDiscount(s)).toBe(0);
    expect(L.hireHR(s)).toBe(true);
    s.candidates = [];
    let r = 0;
    L.drawCandidates(s, 1, () => ((r += 0.37) % 1));
    expect(s.candidates).toHaveLength(hr.candidatesBase + 1); // one more for the HR monkey
    expect(s.candidatesIn).toBe(hr.refreshHours * 3600);
    const top = { speed: 90, stamina: 90, focus: 90, wits: 50, charm: 50, luck: 50 };
    const bottom = { speed: 10, stamina: 10, focus: 10, wits: 50, charm: 50, luck: 50 };
    const best = { trait: 'loner', stats: top, jobs: { typing: 'loves', managing: 'fine', hr: 'fine', research: 'fine' }, tempLeft: 0 };
    const worst = { ...best, stats: bottom, jobs: { ...best.jobs, typing: 'detests' } };
    expect(L.candidateFactor(best, 'typing')).toBeCloseTo((1.2 * 1.2) ** 2);
    expect(L.candidateFactor(worst, 'typing')).toBeCloseTo((0.8 * 0.6) ** 2);
    s.candidates = [best, worst];
    const base = L.nextMonkeyCost(s, 'comedy');
    s.currency = Math.ceil(base * L.candidateFactor(best, 'typing'));
    expect(L.buyMonkey(s, 'comedy', 0)).toBe(true);
    expect(s.currency).toBe(0);
    expect(s.monkeys[s.monkeys.length - 1]).toMatchObject({ stats: top, department: 'comedy' });
    expect(s.candidates).toEqual([worst]); // taken off the list
    expect(deserialize(serialize(s)).candidates).toEqual([worst]);
    L.drawCandidates(s, hr.refreshHours * 3600, () => 0.5); // a new list after refreshHours
    expect(s.candidates).toHaveLength(hr.candidatesBase + 1);
  });
});

describe('storing, selling and firing', () => {
  it('puts furniture away for free reuse, sells it for half, and keeps desks', async () => {
    const L = await import('../src/game/logic');
    const { furnitureKinds, sellBack } = await import('../src/game/config');
    const s = department(1);
    const plant = furnitureKinds.find((k) => k.id === 'plant')!;
    expect(buyFurniture(s, 'plant')).toBe(true);
    const at = s.furniture.length - 1;
    expect(L.canRemoveFurniture(s, 0)).toBe(false); // a desk
    expect(L.storeFurniture(s, 0)).toBe(false);
    const price = L.furnitureCost(s, 'plant');
    expect(L.storeFurniture(s, at)).toBe(true);
    expect(s.stored.furniture).toEqual({ plant: 1 });
    expect(L.furnitureCost(s, 'plant')).toBe(price); // storing doesn't make the next one cheaper
    const money = s.sentences;
    expect(L.placeStoredFurniture(s, 'plant')).toBe(true); // out of the inventory, free
    expect(s.sentences).toBe(money);
    expect(s.stored.furniture).toEqual({});
    expect(L.placeStoredFurniture(s, 'plant')).toBe(false); // none left
    expect(L.furnitureOwned(s, 'plant')).toBe(1);
    expect(L.sellFurniture(s, s.furniture.length - 1)).toBe(true);
    expect(s.sentences).toBe(money + Math.floor(plant.cost * sellBack));
    expect(deserialize(serialize({ ...s, stored: { furniture: { plant: 2, nonsense: 1 }, hats: { crown: 1 } } })).stored).toEqual({ furniture: { plant: 2 }, hats: { crown: 1 } });
  });

  it("sells a monkey's hat, and fires monkeys (never the last typist), keeping their hats in the inventory", async () => {
    const L = await import('../src/game/logic');
    const { hats, sellBack } = await import('../src/game/config');
    const s = department(2);
    s.sentences = 1e9;
    const cap = hats[0];
    expect(L.wearHat(s, 1, cap.id)).toBe(true);
    const sentences = s.sentences;
    expect(L.sellHat(s, 1)).toBe(true);
    expect(s.monkeys[1]).toMatchObject({ hat: '', hatColor: '' });
    expect(s.sentences).toBe(sentences + Math.floor(cap.cost * sellBack));
    L.wearHat(s, 1, cap.id);
    expect(L.fireMonkey(s, 1)).toBe(true);
    expect(s.monkeys).toHaveLength(1);
    expect(s.stored.hats).toEqual({ [cap.id]: 1 });
    expect(L.fireBlocker(s, 0)).toBe('your last typing monkey');
    expect(L.fireMonkey(s, 0)).toBe(false);
    const before = s.sentences;
    expect(L.wearHat(s, 0, cap.id, cap.id)).toBe(true); // out of the inventory, free
    expect(s.sentences).toBe(before);
    expect(s.stored.hats).toEqual({});
  });
});

describe('M-numbers', () => {
  it('stay with a monkey for good, even when others leave', async () => {
    const L = await import('../src/game/logic');
    const s = department(3);
    s.monkeys.forEach((m, i) => ((m.number = i + 1), (m.name = '')));
    L.fireMonkey(s, 1);
    expect([0, 1].map((i) => L.monkeyName(s, i))).toEqual(['M-1', 'M-3']);
    L.addMonkey(s, { department: 'comedy', name: '' });
    expect(L.monkeyName(s, 2)).toBe('M-4');
    const back = deserialize(serialize(s));
    expect(back.monkeys.map((m) => m.number)).toEqual([1, 3, 4]);
  });
});

describe('monkey names', () => {
  it('every monkey gets a famous monkey name of its own, and can still be renamed', async () => {
    const L = await import('../src/game/logic');
    const { monkeyNames } = await import('../src/game/config');
    const s = department(3);
    for (let i = 0; i < 60; i++) L.addMonkey(s, { department: 'comedy' });
    const names = s.monkeys.slice(3).map((m) => m.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names.every((n) => n.length > 0 && n.length <= 12)).toBe(true);
    const { monkeyParodies } = await import('../src/game/state');
    const known = new Set([...monkeyNames, ...monkeyParodies()]);
    expect(names.every((n) => known.has(n))).toBe(true);
    expect(names.some((n) => monkeyNames.includes(n))).toBe(true);
    expect(names.some((n) => !monkeyNames.includes(n))).toBe(true); // some parodies too
    expect(s.stats.renamed).toBe(0);
    expect(L.renameMonkey(s, 3, 'Bob')).toBe(true);
    expect(L.monkeyName(s, 3)).toBe('Bob');
    expect(s.stats.renamed).toBe(1);
  });
});

describe('parody names', () => {
  it('swap the sounds before each first vowel, keeping words with no vowel', async () => {
    const { parodyOf, monkeyParodies } = await import('../src/game/state');
    const { monkeyNames } = await import('../src/game/config');
    expect(parodyOf('King Kong', 'B')).toBe('Bing Bong');
    expect(parodyOf('Abu', 'B')).toBe('Babu');
    expect(parodyOf('Mr Teeny', 'Sp')).toBe('Mr Speeny');
    expect(parodyOf('Chim-Chim', 'Fl')).toBe('Flim-Flim');
    expect(monkeyParodies().some((n) => monkeyNames.includes(n))).toBe(false);
  });
});

describe('old saves', () => {
  it('give unnamed monkeys a famous name, and an empty rename gives one back', async () => {
    const L = await import('../src/game/logic');
    const s = department(3);
    s.monkeys.forEach((m) => (m.name = ''));
    const back = deserialize(serialize(s));
    expect(back.monkeys.every((m) => m.name)).toBe(true);
    expect(new Set(back.monkeys.map((m) => m.name)).size).toBe(3);
    expect(L.renameMonkey(back, 0, '')).toBe(true);
    expect(back.monkeys[0].name).not.toBe('');
    expect(back.stats.renamed).toBe(0);
  });
});

describe('temps', () => {
  it('come in their own HR list with better stats, priced by what they should make, cannot be upgraded, and leave when their time is up', async () => {
    const L = await import('../src/game/logic');
    const s = department(managers.minDepartmentMonkeys);
    s.currency = s.sentences = 1e15;
    s.lines = 1e9;
    buyRoom(s, 'office', 'comedy');
    expect(promoteMonkey(s, 0)).toBe(true); // a manager, and a typing seat free
    s.researched.push('dept-hr'); // R&D opens it
    buyRoom(s, 'hr');
    L.hireHR(s);
    L.drawCandidates(s, 1, () => 0);
    expect(s.candidates.every((c) => c.tempLeft === 0)).toBe(true); // candidates are for good
    expect(s.temps).toHaveLength(hr.tempsOffered);
    expect(s.temps.every((c) => c.tempLeft === hr.tempHours * 3600)).toBe(true);
    const c = s.temps[0];
    expect(Object.values(c.stats).reduce((a, b) => a + b, 0)).toBeGreaterThan(monkeyStats.total);
    expect(hr.tempTraits).toContain(c.trait);
    expect(Object.values(c.jobs).every((f) => hr.tempFeelings.includes(f))).toBe(true);
    // Priced at tempShare of what it should make at the office's recent rate.
    s.bananaRate = 1e6;
    const earns = L.tempEarnings(s, 0);
    expect(earns).toBeGreaterThan(0);
    expect(L.tempPrice(s, 0)).toBe(Math.max(hr.tempMinPrice, Math.ceil(earns * hr.tempShare * (1 - L.hrDiscount(s)))));
    expect(L.tempPrice(s, 0)).toBeLessThan(earns / 2); // a clear win
    const hirePrice = L.nextMonkeyCost(s);
    const money = s.currency;
    const price = L.tempPrice(s, 0);
    // A temp sits in the Temp Annex (Justin, 2027-01-01), built once there's a Monkey Resources room.
    expect(L.tempBlocker(s)).toBe(`${hr.annexName} needed`);
    expect(L.hireTemp(s, 0, 'comedy')).toBe(false);
    const typists = L.departmentTypists(s, 'comedy');
    expect(L.canBuildAnnex(s)).toBe(true);
    const sentences = s.sentences;
    expect(buyRoom(s, 'annex')).toBe(true);
    s.sentences = sentences;
    expect(L.roomDesks(s, L.annexRoom(s)!)).toHaveLength(hr.annexDesks);
    expect(L.hireTemp(s, 0, 'comedy')).toBe(true);
    expect(s.currency).toBe(money - price);
    expect(L.nextMonkeyCost(s)).toBe(hirePrice); // not a hire
    expect(s.temps).toHaveLength(hr.tempsOffered - 1);
    const i = s.monkeys.length - 1;
    const temp = s.monkeys[i];
    expect(L.isTemp(temp)).toBe(true);
    expect(L.departmentTypists(s, 'comedy')).toBe(typists); // not in a Typing seat
    expect(L.workRoom(s, temp)).toBe(L.annexRoom(s));
    expect(s.furniture[L.deskOf(s, i)!].room).toBe(L.annexRoom(s)!.id);
    expect(L.tempBlocker(s)).toBe('no free desk');
    expect(L.hireTemp(s, 0, 'comedy')).toBe(false);
    // Another desk, for Sentences.
    const deskCost = L.annexDeskCost(s);
    expect(deskCost).toBe(hr.annexDeskCost);
    expect(L.buyAnnexDesk(s)).toBe(true);
    expect(s.sentences).toBe(sentences - deskCost);
    expect(L.annexDeskCost(s)).toBe(hr.annexDeskCost * hr.annexDeskGrowth);
    expect(L.tempBlocker(s)).toBe('');
    expect(L.buyFasterTyping(s, i)).toBe(false);
    expect(L.buyTypewriter(s, i)).toBe(false);
    temp.hat = hats[0].id;
    const count = s.monkeys.length;
    const desks = s.furniture.filter((f) => f.kind === 'desk').length;
    const seats = s.monkeys.slice(0, i).map((_, k) => s.furniture[L.deskOf(s, k)!]);
    expect(L.endTemps(s, hr.tempHours * 3600 - 1)).toEqual([]);
    expect(L.endTemps(s, 1)).toEqual([temp.name]);
    expect(s.monkeys).toHaveLength(count - 1);
    expect(s.furniture.filter((f) => f.kind === 'desk')).toHaveLength(desks); // its annex desk stays for the next temp
    expect(s.monkeys.map((_, k) => s.furniture[L.deskOf(s, k)!])).toEqual(seats);
    expect(s.stored.hats[hats[0].id]).toBe(1);
    const back = deserialize(serialize(s));
    expect(back.temps).toEqual(s.temps);
    expect(back.bananaRate).toBe(1e6);
  });

  it('never leave the office without a typing monkey: the last permanent one cannot be fired', async () => {
    const L = await import('../src/game/logic');
    const s = department(2);
    s.monkeys[1].tempLeft = 100;
    expect(L.fireBlocker(s, 0)).toBe('your last typing monkey');
    expect(L.fireBlocker(s, 1)).toBe('');
  });
});

describe('Marketing', () => {
  it('opens with the first Folio published; each marketer markets one published play, one more per promotion', async () => {
    const { marketing, research, seniority } = await import('../src/game/config');
    const L = await import('../src/game/logic');
    const { setPlays } = L;
    setPlays([
      { id: 'mk', title: 'Mk', genre: 'comedy', lines: [[1, 1, 'A', 'I am'], [1, 1, 'B', 'I'], [1, 2, 'A', 'Am I']] },
      { id: 'mk2', title: 'Mk2', genre: 'comedy', lines: [[1, 1, 'A', 'I']] },
    ]);
    const s = department(managers.minDepartmentMonkeys);
    s.letters = ['I'];
    expect(L.canBuildMarketing(s)).toBe(false);
    expect(L.projectsLeft(s).some((p) => p.needs === 'marketing')).toBe(false); // tactics hidden
    expect(L.publishFolio(s, 'mk')).toBe(false); // not finished
    s.playsDone = ['mk', 'mk2'];
    expect(L.publishFolio(s, 'mk')).toBe(true); // no reset
    expect(L.publishFolio(s, 'mk')).toBe(false); // once
    expect(s.folios).toBe(1);
    expect(L.canBuildMarketing(s)).toBe(true);
    expect(L.marketingBlocker(s)).toBe('Marketing Department needed');
    expect(buyRoom(s, 'marketing')).toBe(true);
    expect(L.projectsLeft(s).some((p) => p.needs === 'marketing')).toBe(true);
    expect(L.royalties(s)).toBe(0); // nobody in Marketing yet
    expect(L.hireMarketer(s)).toBe(true);
    const i = L.marketers(s)[0];
    Object.assign(s.monkeys[i], { jobs: { ...s.monkeys[i].jobs, marketing: 'fine' }, trait: 'bookworm' });
    expect(L.isTypist(s.monkeys[i])).toBe(false);
    expect(s.furniture[deskOf(s, i)!].room).toBe(L.marketingRoom(s)!.id);
    L.assignMarketing(s);
    expect(s.monkeys[i].markets).toEqual(['mk']);
    const per = 3 * marketing.perLine;
    expect(L.royalties(s)).toBeCloseTo(per);
    // A second Folio waits for a marketer with room: a promotion gives one.
    expect(L.publishFolio(s, 'mk2')).toBe(true);
    expect(s.monkeys[i].markets).toEqual(['mk']);
    expect(L.unmarketed(s)).toEqual(['mk2']);
    s.monkeys[i].typewriter = seniority.raisesPer;
    s.currency = 1e30;
    expect(L.buySeniority(s, i)).toBe(true);
    L.assignMarketing(s);
    expect(s.monkeys[i].markets).toEqual(['mk', 'mk2']);
    const both = 4 * marketing.perLine;
    expect(L.royalties(s)).toBeCloseTo(both);
    s.researched = research.projects.filter((p) => p.marketing).map((p) => p.id);
    const boost = research.projects.reduce((n, p) => n + (p.marketing ?? 0), 0);
    expect(L.royalties(s)).toBeCloseTo(both * (1 + boost));
    s.currency = 0;
    const before = s.currency;
    L.tick(s, 10, () => 0.99);
    expect(s.currency - before).toBeGreaterThanOrEqual(both * (1 + boost) * 10 - 1);
    expect(L.checkAchievements(s)).toEqual([]); // already counted by tick
    expect(s.achievements).toContain('first-marketing');
    const back = deserialize(serialize(s));
    expect(L.marketers(back)).toHaveLength(1);
    expect(back.monkeys[i].markets).toEqual(['mk', 'mk2']);
    expect(back.published).toEqual(['mk', 'mk2']);
    expect(L.marketingRoom(back)?.kind).toBe('marketing');
  });
});
