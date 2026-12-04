import { branches as branchRules, departmentRules } from './config';
import {
  addMonkey,
  applyOfflineProgress,
  branchManager,
  buyFasterTyping,
  buyLevel,
  buySeniority,
  buyTypewriter,
  departmentGenres,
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
  typewriterCost,
  typingUpgradeCost,
  type Rng,
} from './logic';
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

/** Why a new branch can't be opened now ('' if it can): it takes a branch manager to run this one, the Bank, and the credits. */
export function openBranchBlocker(state: GameState): string {
  if (!branchManager(state)) return 'this branch needs a branch manager first';
  if (!state.bankOpen) return 'the Bank is closed';
  if (state.credits < branchCost(state)) return 'not enough credits';
  return '';
}

/** A name for the next branch: a placeholder from branches.names, numbered once the list runs out. */
function nextBranchName(state: GameState): string {
  const names = branchRules.names;
  const n = state.branchesOpened;
  return names[n % names.length] + (n >= names.length ? ` ${Math.floor(n / names.length) + 1}` : '');
}

/**
 * Opens a new branch (the prestige, Justin 2026-12-04) and moves the player
 * there. The branch left behind keeps working under its branch manager. The
 * new one starts from a fresh office with a head start: its first department's
 * room (the one the old branch opened first), one free Senior typist (so
 * hiring is open), and the company's whole English alphabet.
 */
export function openBranch(state: GameState, now = Date.now()): boolean {
  if (openBranchBlocker(state)) return false;
  state.credits -= branchCost(state);
  const genre = departmentGenres(state)[0];
  state.branches.push({ name: state.branchName, fields: ownFields(state), ranUntil: now });
  const fresh = createInitialState(now);
  Object.assign(state, Object.fromEntries(branchKeys.map((k) => [k, fresh[k]])));
  state.clock = (state.branches[state.branches.length - 1].fields.clock as number) ?? 0; // the same time of day as the rest of the company
  state.branchName = nextBranchName(state);
  state.branchesOpened++;
  if (genre) {
    for (const r of state.office) if (r.kind === 'department' && r.department === '') r.department = genre;
    state.departments = [genre];
  }
  addMonkey(state, { department: genre ?? '', seniority: 1 });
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
 * or a staff level. It only spends the branch's Bananas, and only on what
 * costs at most `reserve` of them. Returns what it did ('' for nothing).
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
  return best && best.buy() ? best.what : '';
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
