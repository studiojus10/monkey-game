import { branches as branchRules, departmentRules, research as researchRules, seniority as seniorityRules, typing } from './config';
import {
  addMonkey,
  availablePlays,
  buySection,
  buyTraining,
  canTrain,
  managerUpgradeCost,
  sectionPrice,
  trainingCost,
  upgradeManager,
  applyOfflineProgress,
  branchManager,
  buyFasterTyping,
  buyLevel,
  buySeniority,
  buyTypewriter,
  departmentGenres,
  getPlay,
  goalBlocker,
  goalDone,
  setGoal,
  hasStaffLevel,
  hireFor,
  hiringOpen,
  isTemp,
  isTypist,
  levelCap,
  levelCost,
  levelFactor,
  managerBlocker,
  monkeyGenre,
  postCost,
  posts,
  promoteBlocker,
  promoteMonkey,
  raiseOpen,
  seniorityCost,
  seniorityDue,
  skillCap,
  successorBlocker,
  takeBranchChair,
  typewriterCost,
  typingUpgradeCost,
  type Rng,
} from './logic';
import { departmentOf } from './plays';
import { branchKeys, createInitialState, type BranchRecord, type GameState } from './state';

/** The English alphabet, which every new branch keeps whole (Justin, 2026-12-04). */
const englishLetters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** The fields of the branch being played (see branchKeys). */
function ownFields(state: GameState): Partial<GameState> {
  return Object.fromEntries(branchKeys.map((k) => [k, state[k]])) as Partial<GameState>;
}

/** Runs `fn` with another branch's fields in place of the current branch's, then puts them back (the branch keeps what `fn` changed). */
export function withBranch<T>(state: GameState, branch: BranchRecord, fn: () => T): T {
  const mine = ownFields(state);
  Object.assign(state, branch.fields);
  try {
    return fn();
  } finally {
    branch.fields = ownFields(state);
    Object.assign(state, mine);
  }
}

/** Credits the next branch costs: creditCost, x costGrowth for each branch opened before. */
export function branchCost(state: GameState): number {
  return branchRules.creditCost * Math.pow(branchRules.costGrowth, state.branchesOpened);
}

/** The managers who could take over as regional manager when the current one leaves to open a new branch (see successorBlocker). */
export function successors(state: GameState): number[] {
  return state.monkeys.flatMap((_, i) => (successorBlocker(state, i) ? [] : [i]));
}

/** The texts a new branch could type (Justin, 2026-12-15: a branch is how to work on more than one text at once): any text no branch has as its goal, shortest first. */
export function branchTexts(state: GameState): string[] {
  const goals = new Set([state.goal, ...state.branches.map((b) => b.fields.goal ?? '')]);
  return availablePlays()
    .filter((p) => !goals.has(p.id))
    .sort((a, b) => a.lines.length - b.lines.length)
    .map((p) => p.id);
}

/**
 * Why a new branch can't be opened now ('' if it can, Justin 2026-12-15): the
 * regional manager must be in position, the Bank open, the credits there, and
 * a manager ready to take over the regional manager's chair.
 */
export function openBranchBlocker(state: GameState): string {
  if (!branchManager(state)) return 'this branch needs a regional manager first';
  if (!state.bankOpen) return 'the Bank is closed';
  if (state.credits < branchCost(state)) return 'not enough credits';
  if (successors(state).length === 0) return `no manager with ${branchRules.chair.managerLevels} upgrades to take over`;
  return '';
}

/** A name for the next branch: a placeholder from branches.names, numbered once the list runs out. */
function nextBranchName(state: GameState): string {
  const names = branchRules.names;
  const n = state.branchesOpened;
  return names[n % names.length] + (n >= names.length ? ` ${Math.floor(n / names.length) + 1}` : '');
}

/**
 * Opens a new branch (the prestige; Justin 2026-12-04, regional manager
 * 2026-12-15) and moves the player there. Manager `successor` takes over this
 * branch as its regional manager, and the regional manager leaves to open the
 * new branch, which it runs from then on. The branch left behind keeps
 * working under its new regional manager. The new one starts over (Justin,
 * 2026-12-15: nothing but companyKeys carries over, not even Words,
 * Sentences, Lines or texts) with a head start: its Typing Department's room
 * and its goal, `text` (free, one no branch is typing), one free Senior typist (so
 * hiring is open) as fast as a typist at its first seniority step, and the
 * whole English alphabet, and every department open to build (opensAll).
 */
export function openBranch(state: GameState, successor: number, text = branchTexts(state)[0], now = Date.now()): boolean {
  if (openBranchBlocker(state) || successorBlocker(state, successor) || !text || !branchTexts(state).includes(text)) return false;
  state.credits -= branchCost(state);
  const genre = departmentOf(getPlay(text)!.genre);
  const boss = branchManager(state)!;
  const heir = state.monkeys[successor];
  state.monkeys.splice(state.monkeys.indexOf(boss), 1);
  takeBranchChair(state, state.monkeys.indexOf(heir));
  state.branches.push({ name: state.branchName, fields: ownFields(state), ranUntil: now });
  const fresh = createInitialState(now);
  Object.assign(state, Object.fromEntries(branchKeys.map((k) => [k, fresh[k]])));
  state.clock = (state.branches[state.branches.length - 1].fields.clock as number) ?? 0; // the same time of day as the rest of the company
  state.branchName = nextBranchName(state);
  state.branchesOpened++;
  for (const r of state.office) if (r.kind === 'department' && r.department === '') r.department = genre;
  state.departments = [genre];
  state.owned = [text];
  state.completed = { [text]: [] };
  state.goal = text;
  // Every department opens from the start (Justin, 2026-12-15); each room costs more than the last, so they come one at a time.
  state.opensAll = true;
  state.accountingOpen = true;
  state.researched = researchRules.projects.filter((p) => p.opens).map((p) => p.id);
  state.monkeys.push(boss);
  state.branchWait = branchRules.actionSeconds;
  // Its first typist types at the speed of its first seniority step (Justin, 2026-12-15): Senior, its raises had and its skill maxed out.
  const raises = seniorityRules.raisesPer;
  addMonkey(state, { department: genre, seniority: 1, typewriter: raises, skill: (raises + 1) * typing.levelsPerTypewriter });
  for (const l of englishLetters) if (!state.letters.includes(l)) state.letters.push(l);
  return true;
}

/** Brings a background branch up to `now`: if a branch manager runs it, its monkeys work (as offline progress) and the branch manager acts; without one it waits. */
export function advanceBranch(state: GameState, branch: BranchRecord, now = Date.now(), rng: Rng = Math.random): void {
  const seconds = Math.max(0, (now - branch.ranUntil) / 1000);
  branch.ranUntil = now;
  if (seconds <= 0) return;
  const lastSaved = state.lastSaved;
  const away = state.stats.secondsAway;
  withBranch(state, branch, () => {
    if (!branchManager(state) || !state.branchAuto) return;
    state.lastSaved = now - seconds * 1000;
    applyOfflineProgress(state, now, rng);
    runBranchManager(state, seconds, rng);
    state.night = null; // nobody reads a background branch's night report
  });
  state.lastSaved = lastSaved;
  state.stats.secondsAway = away;
}

/** Catches up every background branch that hasn't for backgroundSeconds. */
export function advanceBranches(state: GameState, now = Date.now(), rng: Rng = Math.random): void {
  for (const b of state.branches) if (now - b.ranUntil >= branchRules.backgroundSeconds * 1000) advanceBranch(state, b, now, rng);
}

/** Moves the player to another branch: it catches up first, and the one left behind goes on in the background. */
export function switchBranch(state: GameState, index: number, now = Date.now(), rng: Rng = Math.random): boolean {
  const target = state.branches[index];
  if (!target) return false;
  advanceBranch(state, target, now, rng);
  const left: BranchRecord = { name: state.branchName, fields: ownFields(state), ranUntil: now };
  Object.assign(state, target.fields);
  state.branchName = target.name;
  state.branches[index] = left;
  return true;
}

/**
 * One action of the branch manager (Justin, 2026-12-04: "purchasing
 * upgrades, promoting and leveling up monkeys, hiring monkeys"), in this
 * order: a Senior typist into an empty manager's chair (free); a hire for an
 * open desk; else the cheapest of a typist's skill or raise, a seniority step
 * or a staff level (Bananas); else a manager's level or a training course
 * (Sentences); else a new text (Lines). It only spends its own branch's
 * currencies, and only on what costs at most `reserve` of one. Returns what
 * it did ('' for nothing).
 */
export function branchManagerAct(state: GameState): string {
  for (const g of departmentGenres(state)) {
    if (managerBlocker(state, g)) continue;
    const pick = state.monkeys
      .map((_, i) => i)
      .filter((i) => monkeyGenre(state, state.monkeys[i]) === g && !promoteBlocker(state, i))
      .sort((a, b) => state.monkeys[b].seniority - state.monkeys[a].seniority)[0];
    if (pick !== undefined && promoteMonkey(state, pick)) return 'promote';
  }
  if (goalDone(state)) {
    const next = state.owned.map((k) => k.split(':')[0]).find((id) => !goalBlocker(state, id) && !state.playsDone.includes(id));
    if (next && setGoal(state, next)) return 'goal';
  }
  const budget = state.currency * branchRules.reserve;
  if (hiringOpen(state)) {
    const open = posts(state, false)
      .filter((p) => !p.blocked && p.job === 'typing' && p.have < departmentRules.maxTypists)
      .sort((a, b) => postCost(state, a) - postCost(state, b))[0];
    if (open && postCost(state, open) <= budget && hireFor(state, open)) return 'hire';
  }
  const buys: { cost: number; buy: () => boolean; what: string }[] = [];
  state.monkeys.forEach((m, i) => {
    if (isTemp(m)) return;
    if (isTypist(m)) {
      if (m.skill < skillCap(m)) buys.push({ cost: typingUpgradeCost(m.skill), buy: () => buyFasterTyping(state, i), what: 'skill' });
      else if (raiseOpen(m)) buys.push({ cost: typewriterCost(m), buy: () => buyTypewriter(state, i), what: 'raise' });
    }
    if (hasStaffLevel(m)) {
      if (m.level < levelCap(m)) buys.push({ cost: levelCost(m), buy: () => buyLevel(state, i), what: 'level' });
      else if (raiseOpen(m)) buys.push({ cost: typewriterCost(m), buy: () => buyTypewriter(state, i), what: 'raise' });
    }
    if (seniorityDue(m)) buys.push({ cost: seniorityCost(m), buy: () => buySeniority(state, i), what: 'seniority' });
  });
  const best = buys.filter((b) => b.cost <= budget).sort((a, b) => a.cost - b.cost)[0];
  if (best) return best.buy() ? best.what : '';
  // Then the branch's own Sentences and Lines (Justin, 2026-12-15: by now the office runs without the player):
  // a manager's level or a typist's training course, else the cheapest new text for an open department.
  const sentenceBudget = state.sentences * branchRules.reserve;
  const sentenceBuys: { cost: number; buy: () => boolean; what: string }[] = [];
  state.monkeys.forEach((m, i) => {
    if (isTemp(m)) return;
    if (m.manager) sentenceBuys.push({ cost: managerUpgradeCost(state, m), buy: () => upgradeManager(state, i), what: 'manager level' });
    if (canTrain(state, i)) sentenceBuys.push({ cost: trainingCost(m.training), buy: () => buyTraining(state, i), what: 'training' });
  });
  const course = sentenceBuys.filter((b) => b.cost <= sentenceBudget).sort((a, b) => a.cost - b.cost)[0];
  if (course) return course.buy() ? course.what : '';
  if (!goalDone(state)) return ''; // a new text only once the goal is finished: it becomes the next goal
  const text = availablePlays()
    .filter((p) => !state.owned.includes(p.id))
    .map((p) => ({ id: p.id, cost: sectionPrice(state, p) }))
    .filter((t) => t.cost > 0 && t.cost <= state.lines * branchRules.reserve)
    .sort((a, b) => a.cost - b.cost)[0];
  return text && buySection(state, text.id) ? 'text' : '';
}

/** Lets the branch manager act for `seconds`: one action every actionSeconds, faster with its levels (levelFactor). */
export function runBranchManager(state: GameState, seconds: number, _rng: Rng = Math.random): number {
  const boss = branchManager(state);
  if (!boss || !state.branchAuto || seconds <= 0) return 0;
  state.branchWait -= seconds * levelFactor(boss);
  let acted = 0;
  for (let n = 0; state.branchWait <= 0 && n < 10_000; n++) {
    state.branchWait += branchRules.actionSeconds;
    if (branchManagerAct(state)) acted++;
  }
  if (state.branchWait <= 0) state.branchWait = branchRules.actionSeconds;
  return acted;
}
