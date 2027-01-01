import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fanMail, hr, managers, marketing, research, staffManagers } from '../src/game/config';
import * as L from '../src/game/logic';
import { setLexicon } from '../src/game/grammar';
import { deserialize, serialize, SAVE_VERSION } from '../src/game/save';
import { createMonkey, type GameState } from '../src/game/state';
import { startedGame } from './start';

setLexicon(readFileSync(new URL('../data/lexicon.txt', import.meta.url), 'utf8').split('\n'));

/** A game with a comedy department, a manager (so R&D can open), lots of money, and `kind`'s room built. */
function withRoom(kind: 'lab' | 'hr' | 'marketing' | 'codebreaking'): GameState {
  const s = startedGame(0);
  s.letters = ['I'];
  s.departments = ['comedy'];
  s.monkeys[0].department = 'comedy';
  s.monkeys.push({ ...createMonkey(), department: 'comedy', manager: true, tier: 2 });
  s.currency = s.sentences = 1e15;
  s.researched.push('dept-hr', 'dept-codebreaking');
  if (kind === 'codebreaking') s.safes.comedy = { level: 0, combo: '12345', tries: 0, open: false, held: '' };
  if (kind === 'marketing') s.published = ['p'];
  expect(L.buyRoom(s, kind, undefined, undefined, () => 0.5)).toBe(true);
  s.applicants = [];
  return s;
}

/** Hires `n` workers into a staff department, each Senior so one can be promoted. */
function hire(s: GameState, n: number, fn: (s: GameState) => boolean): number[] {
  const before = new Set(s.monkeys.map((_, i) => i));
  for (let k = 0; k < n; k++) expect(fn(s)).toBe(true);
  const added = s.monkeys.flatMap((_, i) => (before.has(i) ? [] : [i]));
  for (const i of added) Object.assign(s.monkeys[i], { seniority: 1, trait: 'none', jobs: { ...s.monkeys[i].jobs, research: 'fine', hr: 'fine', marketing: 'fine', codebreaking: 'fine', managing: 'fine' } });
  return added;
}

describe('typing managers (Justin, 2026-12-04)', () => {
  it('get word slots with their Manager level: one at level 1, then every slotEvery levels', () => {
    expect([0, 1, 2, 3, 4, 7].map(L.slotsAtLevel)).toEqual([0, 1, 1, 1, 2, 3]);
  });

  it('tire through the day, and their bonus and slot changes fade with their energy', () => {
    const s = startedGame(0);
    s.letters = ['I'];
    s.departments = ['comedy'];
    const boss = { ...createMonkey(), department: 'comedy', manager: true, tier: 2, managerLevel: 4, trait: 'none', jobs: { managing: 'fine' } };
    s.monkeys.push(boss);
    const typist = s.monkeys[0];
    typist.department = 'comedy';
    const rested = L.managerMultiplier(s, typist);
    const quick = L.slotDelay(s, boss);
    boss.energy = 0;
    expect(L.managerFade(boss)).toBe(managers.tiredBonus);
    expect(L.managerMultiplier(s, typist)).toBeLessThan(rested);
    expect(L.managerMultiplier(s, typist)).toBeCloseTo(1 + managers.bonusPerLevel * 4 * managers.tiredBonus);
    expect(L.slotDelay(s, boss)).toBeGreaterThan(quick);
    boss.energy = 1;
    s.clock = 9 * 60; // 9am: the day starts
    L.tick(s, 20, () => 0.5); // an hour of the game's day
    expect(s.monkeys[1].energy).toBeLessThan(1);
  });
});

describe('staff managers (Justin, 2026-12-04)', () => {
  it('come up from a staff department\'s own Senior workers, keep their desk and upgrade with Sentences', () => {
    const s = withRoom('lab');
    expect(research.maxResearchers).toBe(2);
    const team = hire(s, 2, L.hireResearcher);
    expect(L.staffChairBlocker(s, research.id)).toBe('');
    const i = team[0];
    s.monkeys[team[1]].seniority = 0;
    expect(L.promoteBlocker(s, team[1])).toBe('needs to be Senior first');
    const desk = L.deskOf(s, i);
    expect(L.promoteMonkey(s, i)).toBe(true);
    expect(s.monkeys[i].manager && s.monkeys[i].tier === 2).toBe(true);
    expect(L.staffManager(s, research.id)).toBe(s.monkeys[i]);
    expect(L.deskOf(s, i)).toBe(desk);
    expect(L.researchers(s)).toEqual(team.slice(1)); // workers only
    expect(L.managerOf(s, 'comedy')).toBe(s.monkeys[1]); // the typing manager is still its own
    const [extra] = hire(s, 1, L.hireResearcher); // 2 workers and the manager
    expect(L.researcherBlocker(s)).toBe('lab full');
    // Its Manager level speeds every researcher, and every slotEvery levels holds one more project in the queue.
    const rate = L.researchRate(s);
    expect(L.queueSize(s)).toBe(1);
    for (let k = 0; k < managers.slotEvery; k++) expect(L.upgradeManager(s, i)).toBe(true);
    expect(L.queueSize(s)).toBe(2);
    expect(L.researchRate(s)).toBeCloseTo(rate * (1 + staffManagers.perLevel.research * managers.slotEvery));
    // Swapping keeps everyone in the lab; the old manager loses its levels.
    expect(L.canSwapManager(s, extra)).toBe(true);
    expect(L.swapManager(s, extra)).toBe(true);
    expect(s.monkeys[i].manager).toBe(false);
    expect(s.monkeys[i].managerLevel).toBe(0);
    expect(L.staffManager(s, research.id)).toBe(s.monkeys[extra]);
  });

  it("R&D counts research points, and its manager starts queued projects as teams come free", () => {
    const s = withRoom('lab');
    const team = hire(s, 2, L.hireResearcher);
    const p = research.projects.find((q) => !q.level && !q.team && !q.after && !q.needs && !q.opens)!;
    expect(L.researchPoints(p)).toBe(p.hours * research.pointsPerHour);
    expect(L.queueBlocker(s, p.id)).toBe('needs a R&D manager');
    L.promoteMonkey(s, team[0]);
    const q = research.projects.filter((x) => !x.level && !x.team && !x.after && !x.needs && !x.opens && x.id !== p.id)[0];
    s.currency = 0; // nothing can start yet
    expect(L.toggleQueued(s, p.id)).toBe(true);
    expect(L.toggleQueued(s, q.id)).toBe(false); // queue full at level 0
    s.clock = 10 * 60; // the manager is at work
    s.currency = 1e15;
    L.runResearchQueue(s);
    expect(p.id in s.researching).toBe(true);
    expect(s.researchQueue).toEqual([]);
    L.advanceResearch(s, 3600);
    expect(L.researchPointsDone(s, p.id)).toBeCloseTo(L.researchPointsPerHour(s, p.id));
  });

  it("Monkey Resources' manager shortlists a candidate and adds candidates and happiness with its levels", () => {
    const s = withRoom('hr');
    const team = hire(s, 2, (x) => L.hireHR(x));
    L.drawCandidates(s, 1e9, () => 0.3);
    expect(L.managerPick(s, () => 1)).toBe(-1); // no manager yet
    const count = L.candidateCount(s);
    const happy = L.hrHappiness(s);
    expect(L.promoteMonkey(s, team[0])).toBe(true);
    expect(L.hrHappiness(s)).toBeCloseTo(happy - hr.happierEach); // it no longer counts as a worker...
    for (let k = 0; k < managers.slotEvery; k++) L.upgradeManager(s, team[0]);
    expect(L.hrHappiness(s)).toBeGreaterThan(happy - hr.happierEach); // ...but its levels add more
    expect(L.candidateCount(s)).toBe(count); // one Recruiter fewer, one candidate more
    const pick = L.managerPick(s, () => 1);
    expect(pick).toBeGreaterThanOrEqual(0);
  });

  it('Marketing earns credits; its manager markets plays itself, and a Correspondent answers fan mail', () => {
    L.setPlays([{ id: 'p', title: 'P', genre: 'comedy', lines: [[1, 1, 'A', 'I am'], [1, 1, 'B', 'I']] }]);
    try {
      const s = withRoom('marketing');
      const team = hire(s, 2, (x) => L.hireMarketer(x));
      L.assignMarketing(s);
      const credits = s.credits;
      const bananas = s.currency;
      L.tick(s, 10, () => 0.5);
      expect(s.credits).toBeGreaterThan(credits);
      expect(s.currency).toBeGreaterThanOrEqual(bananas - 1e-6 * bananas); // royalties are no longer Bananas
      expect(L.promoteMonkey(s, team[0])).toBe(true);
      expect(L.playsFor(s.monkeys[team[0]], s)).toBe(0);
      for (let k = 0; k < managers.slotEvery; k++) L.upgradeManager(s, team[0]);
      expect(L.playsFor(s.monkeys[team[0]], s)).toBe(1);
      const [other] = hire(s, 1, (x) => L.hireMarketer(x)); // 2 marketers and the manager
      // A Correspondent: one at a time, by moving a marketer to the role.
      expect(L.moveMonkeyTo(s, team[1], `${marketing.id}:correspondent`)).toBe(true);
      expect(L.marketingInRole(s, 'correspondent')).toEqual([team[1]]);
      expect(L.moveMonkeyTo(s, other, `${marketing.id}:correspondent`)).toBe(false);
      expect(L.playsFor(s.monkeys[team[1]], s)).toBe(0);
      // Fan mail: the manager picks a letter, and the reply fills from the typists' words.
      s.recentWords = ['CAT', 'RUN', 'RED', 'SLOWLY'];
      L.writeFanMail(s, 1, () => 0.5);
      expect(s.fanMail.letter).not.toBeNull();
      expect(s.fanMail.wait).toBe(fanMail.replyEverySeconds);
      const blanks = L.blanksOf(s.fanMail.letter!.template).length;
      L.writeFanMail(s, fanMail.secondsPerBlank * (blanks + 1) * 2, () => 0.5);
      expect(s.fanMail.letter).toBeNull();
      expect(s.fanMail.replies).toHaveLength(1);
      expect(s.fanMail.replies[0].text).not.toContain('____');
      expect(s.fanMail.replies[0].text).toMatch(/cat|run|red|slowly/);
      expect(deserialize(serialize(s)).fanMail.replies).toEqual(s.fanMail.replies);
      // No new letters for a real day.
      L.writeFanMail(s, 3600, () => 0.5);
      expect(s.fanMail.pile).toEqual([]);
    } finally {
      L.setPlays([]);
    }
  });

  it('a pile of fan mail waits for the player to pick one when Marketing has no manager', () => {
    const s = withRoom('marketing');
    const [c] = hire(s, 1, (x) => L.hireMarketer(x, undefined, 'correspondent'));
    expect(s.monkeys[c].duty).toBe('correspondent');
    L.writeFanMail(s, 1, () => 0.5);
    expect(s.fanMail.pile).toHaveLength(fanMail.pileSize);
    expect(s.fanMail.letter).toBeNull();
    expect(L.answerFanLetter(s, 2)).toBe(true);
    expect(s.fanMail.pile).toEqual([]);
    expect(L.fanReplyText(s.fanMail.letter!)).toContain('____');
  });

  it("Codebreaking's manager works out a lock's first characters and picks what cracks soonest", () => {
    const s = withRoom('codebreaking');
    const team = hire(s, 2, L.hireCodebreaker);
    expect(L.combinationsLeft(s, 0)).toBe(L.lockCombinations(0));
    L.promoteMonkey(s, team[0]);
    for (let k = 0; k < 2 * managers.slotEvery; k++) L.upgradeManager(s, team[0]);
    expect(L.knownCharacters(s, 0)).toBe(2);
    expect(L.combinationsLeft(s, 0)).toBe(L.lockCombinations(0) / 100);
    s.safes.tragedy = { level: 3, combo: 'ABC12', tries: 0, open: false, held: '' };
    s.codebreakFocus = 'tragedy';
    expect(L.nextCodebreakFocus(s)).toBe('comedy'); // the easier lock first
  });
});

describe('Accounting (Justin, 2026-12-05)', () => {
  it('has one Billing clerk for rent and power', async () => {
    const { accounting } = await import('../src/game/config');
    expect(accounting.duties.map((d) => d.id)).toEqual(['payroll', 'billing', 'banking']);
  });
});

describe('saves from before Manager levels (format 11)', () => {
  it("give a manager the level its slots call for, and turn rent and power clerks into one Billing clerk", () => {
    const s = startedGame(0);
    s.departments = ['comedy'];
    s.monkeys.push({ ...createMonkey(), department: 'comedy', manager: true, tier: 2, managerLevel: 1 });
    s.monkeys.push({ ...createMonkey(), department: 'accounting', duty: 'rent' }, { ...createMonkey(), department: 'accounting', duty: 'power' });
    s.slots = [1, 2, 3].map((position) => ({ department: 'comedy', position, word: '', on: true }));
    const raw = JSON.parse(serialize(s));
    raw.version = 11;
    const back = deserialize(JSON.stringify(raw));
    expect(SAVE_VERSION).toBeGreaterThan(11);
    expect(back.monkeys[1].managerLevel).toBe(1 + 2 * managers.slotEvery);
    expect(L.slotsAtLevel(back.monkeys[1].managerLevel)).toBe(3);
    expect(back.monkeys[2].duty).toBe('billing');
    expect(back.monkeys[3].duty).not.toBe('billing');
  });
});
