import { describe, expect, it } from 'vitest';
import { branches, departmentRules } from '../src/game/config';
import { advanceBranch, branchCost, branchManagerAct, openBranch, openBranchBlocker, runBranchManager, switchBranch } from '../src/game/branches';
import { addRoom, branchChairBlocker, branchManager, branchPromoteBlocker, buyRoom, departmentGenres, isTypist, noteBranchChair, promoteToBranchManager, tierName } from '../src/game/logic';
import { deserialize, serialize } from '../src/game/save';
import { createMonkey, type GameState } from '../src/game/state';
import { startedGame } from './start';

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
    expect(tierName(3)).toBe('Branch manager');
    expect(branchManager(s)).toBe(m);
    expect(branchChairBlocker(s)).toBe('has a branch manager');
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
  it('costs credits, keeps the old branch, and starts fresh with a Senior typist and the whole alphabet', () => {
    const s = maxedOffice();
    addRoom(s, 'accounting', '', 3, 3);
    expect(openBranchBlocker(s)).toBe('this branch needs a branch manager first');
    promoteToBranchManager(s, s.monkeys.length - 1);
    expect(openBranchBlocker(s)).toBe('the Bank is closed');
    s.bankOpen = true;
    expect(openBranchBlocker(s)).toBe('not enough credits');
    s.credits = branchCost(s);
    s.currency = 5e9;
    s.words = 77;
    const old = s.monkeys.length;
    expect(openBranch(s, 1000)).toBe(true);
    expect(s.credits).toBe(0);
    expect(s.branchesOpened).toBe(1);
    expect(branchCost(s)).toBe(branches.creditCost * branches.costGrowth);
    expect(s.branchName).toBe(branches.names[0]);
    expect(s.branches.map((b) => b.name)).toEqual([branches.headOffice]);
    expect(s.branches[0].fields.monkeys).toHaveLength(old);
    expect(s.branches[0].fields.currency).toBe(5e9);
    // The new branch: its own Bananas and office, the company's Words and letters.
    expect(s.currency).toBe(0);
    expect(s.words).toBe(77);
    expect(s.letters).toHaveLength(26);
    expect(s.monkeys).toHaveLength(1);
    expect(s.monkeys[0]).toMatchObject({ department: 'comedy', seniority: 1, tier: 1 });
    expect(s.office).toHaveLength(1);
    expect(s.office[0].department).toBe('comedy');
    // Back to the head office, and over again.
    s.currency = 12;
    expect(switchBranch(s, 0, 2000)).toBe(true);
    expect(s.branchName).toBe(branches.headOffice);
    expect(s.monkeys).toHaveLength(old);
    expect(s.branches[0]).toMatchObject({ name: branches.names[0], ranUntil: 2000 });
    expect(s.branches[0].fields.currency).toBe(12);
    // A save keeps every branch.
    const back = deserialize(serialize(s));
    expect(back.branchName).toBe(branches.headOffice);
    expect(back.branches[0].name).toBe(branches.names[0]);
    expect(back.branches[0].fields.monkeys).toHaveLength(1);
    expect(back.branches[0].fields.currency).toBe(12);
    expect(back.monkeys).toHaveLength(old);
  });

  it('a background branch works only under a branch manager; without one it waits', () => {
    const s = maxedOffice();
    addRoom(s, 'accounting', '', 3, 3);
    promoteToBranchManager(s, s.monkeys.length - 1);
    s.bankOpen = true;
    s.credits = branchCost(s);
    openBranch(s, 0);
    const head = s.branches[0];
    head.fields.currency = 1000;
    advanceBranch(s, head, 60_000, () => 0.5);
    expect(head.ranUntil).toBe(60_000);
    expect(head.fields.currency).not.toBe(1000); // its branch manager spent some
    expect(s.monkeys).toHaveLength(1); // the branch being played is untouched
    head.fields.monkeys = head.fields.monkeys!.filter((m) => m.department !== branches.id);
    head.fields.currency = 1000;
    advanceBranch(s, head, 120_000, () => 0.5);
    expect(head.fields.currency).toBe(1000);
  });
});
