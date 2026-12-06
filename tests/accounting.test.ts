import { describe, expect, it } from 'vitest';
import { accounting, accountingTraits, bank } from '../src/game/config';
import { dutyOpen, earnInterest, interestRaiseCost, interestRate, raiseInterest, signCheck, accountingRoom, assignClerk, buyRoom, canBuildAccounting, clerks, clerkDiscount, deskOf, giveDuties, hireFor, posts, workRoom, clerkFor, isClerk, isTypist, jobOf, openDuties, runAccounting, traitOf } from '../src/game/logic';
import { boughtFor, buyFromBank, creditsFor, sellToBank } from '../src/game/bank';
import { deserialize, serialize } from '../src/game/save';
import { createMonkey } from '../src/game/state';
import { startedGame } from './start';

/** A game with Accounting open and two monkeys: a typist (0) and one to make a clerk (1). */
function withAccounting() {
  const s = startedGame();
  s.monkeys.push({ ...createMonkey(), number: 2, performer: 'none' });
  s.accountingOpen = true;
  return s;
}

describe('Accounting (opened by an R&D project)', () => {
  it('starts closed, and nothing can be assigned while closed', () => {
    const s = startedGame();
    expect(s.accountingOpen).toBe(false);
    expect(openDuties(s)).toEqual([]);
    expect(assignClerk(s, 0, 'payroll', () => 0.5)).toBe(false);
    expect(runAccounting(s)).toBe(0);
  });

  it('opens when R&D finishes its project, a step after Monkey Resources', async () => {
    const { research } = await import('../src/game/config');
    const { advanceResearch, projectsLeft } = await import('../src/game/logic');
    const s = startedGame();
    const p = research.projects.find((q) => q.opens === 'accounting')!;
    expect(p.after).toBe('dept-hr');
    expect(projectsLeft(s)).not.toContain(p);
    s.researched.push('dept-hr');
    expect(projectsLeft(s)).toContain(p);
    s.researching[p.id] = p.hours * 3600; // all its hours done
    advanceResearch(s, 0.001);
    expect(s.accountingOpen).toBe(true);
    expect(canBuildAccounting(s)).toBe(true);
  });

  it('one clerk per duty: the clerk leaves typing for Accounting', () => {
    const s = withAccounting();
    expect(openDuties(s)).toEqual(['payroll', 'billing']); // no power bill yet, and the Banker waits for the Bank
    expect(assignClerk(s, 1, 'banking', () => 0.5)).toBe(false);
    s.bankOpen = true;
    expect(openDuties(s)).toEqual(['payroll', 'billing', 'banking']);
    expect(assignClerk(s, 1, 'payroll', () => 0.5)).toBe(true);
    const m = s.monkeys[1];
    expect(isClerk(m) && !isTypist(m)).toBe(true);
    expect(jobOf(m)).toBe('accounting');
    expect(m.jobs.accounting).toBe('fine');
    expect(clerkFor(s, 'payroll')).toBe(m);
    expect(assignClerk(s, 0, 'payroll', () => 0.5)).toBe(false);
    expect(openDuties(s)).not.toContain('payroll');
  });

  it('the payroll clerk signs due paychecks, with its discount', () => {
    const s = withAccounting();
    assignClerk(s, 1, 'payroll', () => 0.5);
    s.monkeys[1].trait = 'pennypincher';
    expect(traitOf(s.monkeys[1])?.name).toBe('Penny pincher');
    expect(clerkDiscount(s.monkeys[1])).toBeCloseTo(0.1);
    Object.assign(s.monkeys[0], { owed: 100, owedSince: 0 });
    s.currency = 1000;
    expect(runAccounting(s)).toBe(1);
    expect(s.monkeys[0].owed).toBe(0);
    expect(s.currency).toBeCloseTo(910);
  });

  it('the rent clerk pays the rent; a duty-only trait only counts on its duty', () => {
    const s = withAccounting();
    assignClerk(s, 1, 'billing', () => 0.5);
    s.monkeys[1].trait = 'haggler';
    s.monkeys[1].jobs.accounting = 'loves';
    expect(clerkDiscount(s.monkeys[1])).toBeCloseTo(0.2 + accounting.feelingDiscount * 0.2);
    s.monkeys[1].duty = 'payroll';
    expect(clerkDiscount(s.monkeys[1])).toBeCloseTo(accounting.feelingDiscount * 0.2);
    s.monkeys[1].duty = 'billing';
    Object.assign(s.rent, { owed: 100, owedSince: 0 });
    s.currency = 50;
    expect(runAccounting(s)).toBe(0); // not the Bananas yet
    s.currency = 1000;
    expect(runAccounting(s)).toBe(1);
    expect(s.rent.owed).toBe(0);
    expect(s.currency).toBeCloseTo(1000 - 100 * (1 - 0.3));
  });

  it('gets its own room and hires like the other staff departments: one clerk per duty', () => {
    const s = startedGame(0);
    s.sentences = s.currency = 1e15;
    s.monkeys[0].seniority = 1; // hiring opens with the first seniority step
    expect(canBuildAccounting(s)).toBe(false); // closed until R&D finishes its project
    expect(buyRoom(s, 'accounting')).toBe(false);
    expect(posts(s).some((p) => p.id === accounting.id)).toBe(false);
    s.accountingOpen = true;
    expect(canBuildAccounting(s)).toBe(true);
    expect(buyRoom(s, 'accounting', undefined, undefined, () => 0)).toBe(true);
    expect(canBuildAccounting(s)).toBe(false);
    s.applicants = [];
    const post = () => posts(s).find((p) => p.id === accounting.id)!;
    expect(post().max).toBe(2); // payroll and rent: power and banking wait
    for (const d of accounting.duties.filter((d) => dutyOpen(s, d.id))) {
      expect(hireFor(s, post())).toBe(true);
      const i = s.monkeys.length - 1;
      expect(s.monkeys[i].duty).toBe(d.id);
      expect(accountingTraits.some((t) => t.id === s.monkeys[i].trait)).toBe(true);
      expect(workRoom(s, s.monkeys[i])).toBe(accountingRoom(s));
      expect(deskOf(s, i)).toBeDefined();
    }
    expect(post().blocked).toBe('full');
    expect(hireFor(s, post())).toBe(false);
    expect(clerks(s)).toHaveLength(2); // payroll and rent
  });

  it('a clerk moved in without a duty gets the first free one', () => {
    const s = withAccounting();
    assignClerk(s, 1, 'payroll', () => 0.5);
    s.monkeys.push({ ...createMonkey(), number: 3, performer: 'none', department: accounting.id, duty: 'payroll' });
    giveDuties(s, () => 0.5);
    expect(s.monkeys[2].duty).toBe('billing');
    expect(s.monkeys[2].jobs.accounting).toBe('fine');
  });

  it('a clerk and its duty survive a save', () => {
    const s = withAccounting();
    assignClerk(s, 1, 'billing', () => 0.5);
    s.monkeys[1].trait = 'haggler';
    const back = deserialize(serialize(s));
    expect(back.accountingOpen).toBe(true);
    expect(back.monkeys[1].duty).toBe('billing');
    expect(back.monkeys[1].trait).toBe('haggler');
    expect(back.monkeys[1].jobs.accounting).toBe('fine');
  });
});

describe('Bank (prepared, not reachable yet)', () => {
  it('refuses every trade while closed', () => {
    const s = startedGame();
    s.currency = 1e9;
    expect(s.bankOpen).toBe(false);
    expect(sellToBank(s, 'bananas', 1e6)).toBe(false);
    expect(s.credits).toBe(0);
  });

  it('converts any currency into credits, and buys back at a loss', () => {
    const s = startedGame();
    s.bankOpen = true;
    s.currency = 2 * bank.rates.bananas;
    s.lines = 10;
    expect(sellToBank(s, 'bananas', 2 * bank.rates.bananas)).toBe(true);
    expect(sellToBank(s, 'lines', 3)).toBe(true);
    expect(sellToBank(s, 'lines', 100)).toBe(false);
    expect(s.credits).toBeCloseTo(2 + creditsFor('lines', 3));
    expect(s.lines).toBe(7);
    // Round trip loses: a credit buys back only buyBack of what made it.
    expect(boughtFor('bananas', 1)).toBeLessThan(bank.rates.bananas);
    expect(buyFromBank(s, 'bananas', 1)).toBe(true);
    expect(s.currency).toBeCloseTo(bank.rates.bananas * bank.buyBack);
    // Whole units only for Words, Sentences and Lines; only what they take is spent.
    const before = s.credits;
    expect(buyFromBank(s, 'words', 0.001)).toBe(false);
    expect(buyFromBank(s, 'words', 1)).toBe(true);
    expect(s.words).toBe(Math.floor(bank.rates.words * bank.buyBack));
    expect(s.credits).toBeCloseTo(before - 1);
    expect(deserialize(serialize(s)).credits).toBeCloseTo(s.credits);
  });

  it('pays a little interest on credits, compounding by the game day', () => {
    const s = startedGame();
    s.credits = 100;
    earnInterest(s, 1440);
    expect(s.credits).toBe(100); // closed
    s.bankOpen = true;
    earnInterest(s, 1440);
    expect(s.credits).toBeCloseTo(100 * (1 + bank.interestPerDay));
  });

  it('the Banker banks a share of every paycheck and can raise the interest', () => {
    const s = withAccounting();
    s.bankOpen = true;
    assignClerk(s, 1, 'banking', () => 0.5);
    s.monkeys[1].trait = '';
    Object.assign(s.monkeys[0], { owed: 100, owedSince: 0 });
    s.currency = 1000;
    expect(signCheck(s, 0)).toBe(true);
    expect(s.currency).toBeCloseTo(1000 - 100 - 100 * bank.depositShare);
    expect(s.credits).toBeCloseTo((100 * bank.depositShare) / bank.rates.bananas);
    expect(interestRate(s)).toBeCloseTo(bank.interestPerDay);
    s.credits = 100;
    const cost = interestRaiseCost(s);
    expect(raiseInterest(s)).toBe(true);
    expect(s.credits).toBeCloseTo(100 - cost);
    expect(interestRate(s)).toBeCloseTo(bank.interestPerDay * (1 + bank.interestLevels.perLevel));
    s.monkeys[1].department = ''; // no Banker: the base rate, and no raises
    expect(interestRate(s)).toBeCloseTo(bank.interestPerDay);
    expect(raiseInterest(s)).toBe(false);
  });
});
