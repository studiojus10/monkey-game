import { afterEach, describe, expect, it } from 'vitest';
import { branches, departmentRules } from '../src/game/config';
import { advanceBranch, branchCost, branchManagerAct, openBranch, openBranchBlocker, runBranchManager, successors, switchBranch } from '../src/game/branches';
import { addRoom, branchChairBlocker, branchManager, branchPromoteBlocker, buyRoom, departmentGenres, isTypist, noteBranchChair, promoteToBranchManager, setPlays, canBuildLab, canBuildHR, canBuildMarketing, canBuildAccounting, canBuildCodebreaking, successorBlocker, tierName } from '../src/game/logic';
import { deserialize, serialize } from '../src/game/save';
import { createMonkey, type GameState } from '../src/game/state';
import { startedGame } from './start';
import { heirChoices, heirTitle } from '../src/cli/company';

/** A branch more or less maxed out: one full comedy department with a manager (3 upgrades), and the staff rooms. */
function maxedOffice(): GameState {
  const s = startedGame(0);
  s.letters = ['A', 'B'];
  s.departments = ['comedy'];
  s.monkeys[0].department = 'comedy';
  s.office[0].department = 'comedy';
  s.office[0].cells.push([0, 2], [1, 2], [2, 2], [0, 3], [1, 3], [2, 3]);
  for (let k = 1; k < departmentRules.maxTypists; k++) s.monkeys.push({ ...createMonkey(), department: 'comedy', number: k + 1 });
  s.sentences = 1e12;
  buyRoom(s, 'office', 'comedy');
  s.monkeys.push({ ...createMonkey(), department: 'comedy', manager: true, tier: 2, managerLevel: 3, number: 9 });
  for (const kind of ['lab', 'hr', 'marketing'] as const) addRoom(s, kind, '', 3, 3);
  return s;
}

describe('the branch manager', () => {
  it("opens its chair once the office is maxed out, and the Bank with it; a manager with upgrades takes it", () => {
    const s = maxedOffice();
    expect(branchChairBlocker(s)).toBe('needs an Accounting Department');
    addRoom(s, 'accounting', '', 3, 3);
    expect(departmentGenres(s)).toEqual(['comedy']);
    expect(branchChairBlocker(s)).toBe('');
    expect(s.bankOpen).toBe(false);
    noteBranchChair(s);
    expect(s.bankOpen).toBe(true);
    const boss = s.monkeys.length - 1;
    expect(branchPromoteBlocker(s, 0)).toBe('not a manager');
    s.monkeys[boss].managerLevel = 2;
    expect(branchPromoteBlocker(s, boss)).toBe('needs 3 manager upgrades');
    s.monkeys[boss].managerLevel = 3;
    expect(promoteToBranchManager(s, boss)).toBe(true);
    const m = s.monkeys[boss];
    expect(m).toMatchObject({ manager: false, department: branches.id, tier: 3, managerLevel: 0 });
    expect(isTypist(m)).toBe(false);
    expect(tierName(3)).toBe('Regional manager');
    expect(branchManager(s)).toBe(m);
    expect(branchChairBlocker(s)).toBe('has a regional manager');
  });

  it('acts on its own: a Senior typist into the empty chair, then upgrades with the Bananas it can spare', () => {
    const s = maxedOffice();
    addRoom(s, 'accounting', '', 3, 3);
    const boss = s.monkeys.length - 1;
    promoteToBranchManager(s, boss);
    s.monkeys[1].seniority = 1;
    expect(branchManagerAct(s)).toBe('promote');
    expect(s.monkeys[1].manager).toBe(true);
    s.currency = 1000;
    const skill = s.monkeys[0].skill;
    s.branchWait = 1;
    expect(runBranchManager(s, 1)).toBeGreaterThan(0);
    expect(s.monkeys.some((m, i) => i !== 1 && m.skill > 0) || s.monkeys[0].skill > skill).toBe(true);
    expect(s.currency).toBeGreaterThanOrEqual(0);
    s.branchAuto = false;
    s.branchWait = 0;
    expect(runBranchManager(s, 100)).toBe(0); // switched off
  });
});

describe('opening a new branch', () => {
  afterEach(() => setPlays([]));
  it('costs credits; the regional manager leaves to run it and a manager takes over; it starts with a fast Senior typist and the whole alphabet', () => {
    const s = maxedOffice();
    addRoom(s, 'accounting', '', 3, 3);
    expect(openBranchBlocker(s)).toBe('this branch needs a regional manager first');
    const boss = s.monkeys[s.monkeys.length - 1];
    promoteToBranchManager(s, s.monkeys.length - 1);
    expect(openBranchBlocker(s)).toBe('the Bank is closed');
    s.bankOpen = true;
    expect(openBranchBlocker(s)).toBe('not enough credits');
    s.credits = branchCost(s);
    expect(openBranchBlocker(s)).toBe('no manager with 3 upgrades to take over');
    // A Senior typist made manager, with the upgrades: the one who can take over.
    const heir = s.monkeys[2];
    Object.assign(heir, { manager: true, tier: 2, seniority: 1, managerLevel: 3 });
    expect(successors(s)).toEqual([2]);
    expect(heirChoices(s).map((c) => c.monkey)).toEqual([2]);
    expect(heirTitle(s)).toContain('leaves to open the new branch');
    expect(openBranchBlocker(s)).toBe('');
    s.currency = 5e9;
    s.words = 77;
    setPlays([{ id: 'hamlet', title: 'H', genre: 'tragedy', lines: [[1, 1, 'A', 'A.']] }, { id: 'midsummer', title: 'M', genre: 'comedy', lines: [[1, 1, 'A', 'A.']] }]);
    s.owned = ['hamlet', 'midsummer'];
    s.shelved = ['hamlet'];
    const old = s.monkeys.length;
    expect(openBranch(s, 0, 'midsummer', 1000)).toBe(false); // not a manager
    expect(openBranch(s, 2, 'midsummer', 1000)).toBe(true);
    expect(s.credits).toBe(0);
    expect(s.branchesOpened).toBe(1);
    expect(branchCost(s)).toBe(branches.creditCost * branches.costGrowth);
    expect(s.branchName).toBe(branches.names[0]);
    expect(s.branches.map((b) => b.name)).toEqual([branches.headOffice]);
    // The head office: one monkey fewer, run by the heir.
    const headMonkeys = s.branches[0].fields.monkeys!;
    expect(headMonkeys).toHaveLength(old - 1);
    expect(headMonkeys).not.toContain(boss);
    expect(headMonkeys.find((m) => m.department === branches.id)).toBe(heir);
    expect(heir).toMatchObject({ manager: false, tier: 3, managerLevel: 0 });
    expect(s.branches[0].fields.currency).toBe(5e9);
    // The new branch starts over (only the company's credits, Bank and achievements carry), run by the old regional manager.
    expect(s.currency).toBe(0);
    expect(s.words).toBe(0);
    expect(s.sentences).toBe(0);
    expect(s.branches[0].fields.words).toBe(77);
    expect(s.branches[0].fields.sentences).toBeGreaterThan(1e11);
    expect(s.bankOpen).toBe(true);
    expect(s.owned).toEqual(['midsummer']); // the text picked for it, its goal
    expect(s.goal).toBe('midsummer');
    expect(s.shelved).toEqual(['hamlet']); // every office's Library is one
    // Every department can be built from the start (Justin, 2026-12-15).
    expect(canBuildLab(s)).toBe(true);
    expect(canBuildHR(s)).toBe(true);
    expect(canBuildMarketing(s)).toBe(true);
    expect(canBuildAccounting(s)).toBe(true);
    expect(canBuildCodebreaking(s)).toBe(true);
    expect(s.letters).toHaveLength(26);
    expect(s.monkeys).toHaveLength(2);
    expect(branchManager(s)).toBe(boss);
    const typist = s.monkeys.find(isTypist)!;
    expect(typist).toMatchObject({ department: 'comedy', seniority: 1, tier: 1, typewriter: 5, skill: 30 });
    expect(s.office).toHaveLength(1);
    expect(s.office[0].department).toBe('comedy');
    // Back to the head office, and over again.
    s.currency = 12;
    expect(switchBranch(s, 0, 2000)).toBe(true);
    expect(s.branchName).toBe(branches.headOffice);
    expect(s.monkeys).toHaveLength(old - 1);
    expect(s.branches[0]).toMatchObject({ name: branches.names[0], ranUntil: 2000 });
    expect(s.branches[0].fields.currency).toBe(12);
    // A save keeps every branch.
    const back = deserialize(serialize(s));
    expect(back.branchName).toBe(branches.headOffice);
    expect(back.branches[0].name).toBe(branches.names[0]);
    expect(back.branches[0].fields.monkeys).toHaveLength(2);
    expect(back.branches[0].fields.currency).toBe(12);
    expect(back.monkeys).toHaveLength(old - 1);
  });

  it('a background branch works only under a branch manager; without one it waits', () => {
    const s = maxedOffice();
    addRoom(s, 'accounting', '', 3, 3);
    promoteToBranchManager(s, s.monkeys.length - 1);
    s.bankOpen = true;
    s.credits = branchCost(s);
    Object.assign(s.monkeys[2], { manager: true, tier: 2, seniority: 1, managerLevel: 3 });
    setPlays([{ id: 'c1', title: 'C1', genre: 'comedy', lines: [[1, 1, 'A', 'A.']] }]);
    expect(openBranchBlocker(s)).toBe('');
    expect(successorBlocker(s, 2)).toBe('');
    expect(openBranch(s, 2, undefined, 0)).toBe(true);
    const head = s.branches[0];
    head.fields.currency = 1000;
    advanceBranch(s, head, 60_000, () => 0.5);
    expect(head.ranUntil).toBe(60_000);
    expect(head.fields.currency).not.toBe(1000); // its branch manager spent some
    expect(s.monkeys).toHaveLength(2); // the branch being played is untouched
    head.fields.monkeys = head.fields.monkeys!.filter((m) => m.department !== branches.id);
    head.fields.currency = 1000;
    advanceBranch(s, head, 120_000, () => 0.5);
    expect(head.fields.currency).toBe(1000);
  });
});

describe("the regional manager's own branch's Sentences and Lines", () => {
  afterEach(() => setPlays([]));
  it('levels a manager with Sentences once nothing needs Bananas, then buys a text with Lines', () => {
    const s = maxedOffice();
    addRoom(s, 'accounting', '', 3, 3);
    promoteToBranchManager(s, s.monkeys.length - 1);
    s.monkeys[1].seniority = 1;
    branchManagerAct(s); // a Senior typist into the empty chair
    const boss = s.monkeys[1];
    s.currency = 0;
    s.sentences = 1e12;
    expect(branchManagerAct(s)).toMatch(/manager level|training/);
    s.sentences = 0;
    setPlays([{ id: 'c1', title: 'C1', genre: 'comedy', lines: [[1, 1, 'A', 'A.']] }, { id: 'c2', title: 'C2', genre: 'comedy', lines: [[1, 1, 'A', 'A.']] }]);
    s.owned = ['c1'];
    s.goal = 'c1';
    expect(branchManagerAct(s)).toBe(''); // the goal isn't finished: no new text yet
    s.playsDone = ['c1'];
    s.lines = 1000;
    expect(branchManagerAct(s)).toBe('text');
    expect(s.owned).toContain('c2');
    expect(branchManagerAct(s)).toBe('goal'); // and makes it the next goal
    expect(s.goal).toBe('c2');
    expect(boss.manager).toBe(true);
  });
});
