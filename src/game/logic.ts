import {
  combo,
  training,
  letterGifts,
  pangram,
  hireLetterGift,
  extraWords,
  lineRewards,
  sentenceRules,
  letterShop,
  lineWidth,
  maxOfflineLetters,
  maxSimulatedLettersPerSecond,
  maxMonkeyNameLength,
  monkeyNames,
  opening,
  shopReveals,
  maxPinnedLines,
  milestones,
  scriptShop,
  departmentRules,
  sonnetRewards,
  managers,
  staffManagers,
  fanMail as fanMailRules,
  maxOfflineSeconds,
  monkeyShop,
  office as officeRules,
  energy as energyRules,
  hats,
  hatColors,
  dye,
  desk,
  furnitureKinds,
  furniturePricing,
  startingLetters,
  typewriterKeys,
  wordSlots,
  typing,
  petting,
  lately,
  achievements,
  type Achievement,
  fengShui,
  managerDesk,
  managerOffice,
  managerBook,
  traits,
  accounting as accountingRules,
  staffLevels,
  seniority as seniorityRules,
  branches as branchRules,
  tiers,
  accountingTraits,
  traitRules,
  workday,
  payroll as payrollRules,
  rent as rentRules,
  type Trait,
  research,
  type ResearchProject,
  hr,
  marketing,
  codebreaking,
  codeMessages as codeMessageRules,
  foreignLetterGifts,
  records,
  library,
  safe,
  safes,
  translation,
  enigma,
  monkeyStats,
  coinFlip,
  sellBack,
  type Hat,
  type Unlock,
  bank as bankRules,
  tips as tipRules,
} from './config';
import { sellToBank } from './bank';
import { allGenres, buildPlay, departmentOf, genres, greekLetters, isForeign, playGenres, type Genre, type Play, type PlayData, type Scene } from './plays';
import { createMonkey, emptyWeek, type PayrollEvent, monkeyNameFor, rectangle, type Candidate, type FanSender, type Furniture, type GameState, type Room, type MonkeyState, type SafeState, type TelegramState, type Pin, type Segment, type WordSlot } from './state';
import { Dictionary, readLetter, wordPoints, type ReadEvent } from './words';
import { addWindow, autoConnect, connectedRooms, doorBetween, doorToTouching, loungeOf, moveRoom, placeRoom, roomCanUse, roomFits, tidyDoors, touchingRooms, type Square } from './layout';
import { chiHappiness, roomChi, spaceFactor, squareRank, varietyBonus } from './fengshui';
import { encipher, randomKey } from './enigma';
import { canBe, minSentenceWords, sentencesIn } from './grammar';

/** Random number source in [0, 1); injectable so tests are deterministic. */
export type Rng = () => number;

let wordList: readonly string[] = extraWords;
let cached = new Map<string, { key: string; dict: Dictionary; letters: Snapshot; owned: Snapshot }>();

/**
 * Sets the words that can score. The front end loads the word list and hands
 * it over here, so the game logic never touches the file system.
 */
export function setWordList(list: readonly string[]): void {
  wordList = [...list, ...extraWords];
  cached.clear();
}

const plays = new Map<string, Play>();
const vocabulary = new Map<string, string[]>(); // each foreign language's text words, for its letters' prices and achievements
let longestLine = 0;
let scriptLetters = new Set<string>(); // every line of every text, as its letters: Records skips sentences that are lines

/** Registers the plays whose scenes can be bought; the front end loads them. */
export function setPlays(list: readonly PlayData[]): void {
  plays.clear();
  // Foreign texts come after the plays, so the script opens on a play.
  const foreign = (d: PlayData) => Number(isForeign(d.genre));
  for (const data of [...list].sort((a, b) => foreign(a) - foreign(b))) plays.set(data.id, buildPlay(data));
  longestLine = Math.max(0, ...[...plays.values()].map((p) => p.longestLine));
  vocabulary.clear();
  for (const lang of Object.keys(codebreaking.order)) vocabulary.set(lang, [...new Set([...plays.values()].filter((p) => p.genre === lang).flatMap((p) => p.lines.flatMap((l) => l.words)))]);
  scriptLetters = new Set([...plays.values()].flatMap((p) => p.lines.map((l) => l.letters)));
  cached.clear();
  ownedCache.clear();
}

export function availablePlays(): Play[] {
  return [...plays.values()];
}

export function getPlay(id: string): Play | undefined {
  return plays.get(id);
}

/** Whether the player owns a scene, directly or through its act or play. */
export function ownsScene(state: GameState, play: string, sc: Scene): boolean {
  return (
    state.owned.includes(play) || state.owned.includes(`${play}:${sc.act}`) || state.owned.includes(`${play}:${sc.key}`)
  );
}

/** The scene a line belongs to. */
export function sceneOf(play: Play, index: number): Scene | undefined {
  const l = play.lines[index];
  return l && play.scenes.find((sc) => sc.act === l.act && sc.scene === l.scene);
}

export function ownsLine(state: GameState, play: Play, index: number): boolean {
  const sc = sceneOf(play, index);
  return !!sc && ownsScene(state, play.id, sc);
}

/**
 * Genres with a department, in the order opened. (An old save that owns a
 * play but opened no department counts that play's genre.)
 */
export function departmentGenres(state: GameState): Genre[] {
  // Called for nearly every letter typed, so it's remembered until departments or the script change.
  const memo = genreMemo.get(state);
  if (memo && unchanged(memo.departments, state.departments) && unchanged(memo.owned, state.owned)) return memo.list.slice();
  // One Typing Department per branch (Justin, 2026-12-15): its id is the genre it opened with, whatever its goal's genre.
  const list = state.departments.filter((g): g is Genre => allGenres.includes(g as Genre)).slice(0, 1);
  if (list.length === 0) {
    const g = plays.get(state.goal || (state.owned[0] ?? '').split(':')[0])?.genre;
    if (g) list.push(departmentOf(g));
  }
  genreMemo.set(state, { departments: snapshot(state.departments), owned: snapshot(state.owned), list });
  return list.slice();
}

/**
 * An array as it was: these lists only ever grow by push or get replaced
 * whole, so the same array at the same length holds the same items.
 */
type Snapshot = { array: readonly string[]; length: number };
const snapshot = (array: readonly string[]): Snapshot => ({ array, length: array.length });
const unchanged = (s: Snapshot, array: readonly string[]) => s.array === array && s.length === array.length;
const genreMemo = new WeakMap<GameState, { departments: Snapshot; owned: Snapshot; list: Genre[] }>();

/** Genres that have at least one play. */
export function genresWithPlays(): Genre[] {
  return genres.filter((g) => availablePlays().some((p) => p.genre === g));
}

/** How many more departments you may open now: one at the start, more as your monkeys grow. */
export function departmentPicks(state: GameState): number {
  const open = departmentGenres(state).length;
  const locked = genresWithPlays().filter((g) => !departmentGenres(state).includes(g)).length;
  const total = state.monkeys.length + state.unassignedMonkeys;
  const earned = departmentRules.monkeysToOpen.filter((n, i) => i === 0 || total >= n).length;
  return Math.max(0, Math.min(locked, earned - open));
}

/** Monkeys needed to open the next department, or 0 if none is left to open. */
export function nextDepartmentAt(state: GameState): number {
  const open = departmentGenres(state).length;
  if (open >= genresWithPlays().length) return 0;
  return departmentRules.monkeysToOpen[open] ?? 0;
}

/** Genres you could open a department for next: the play genres first, the Sonnets last. */
export function departmentChoices(state: GameState): Genre[] {
  if (departmentGenres(state).length > 0) return []; // one Typing Department per branch (Justin, 2026-12-15)
  const unopened = genresWithPlays().filter((g) => !departmentGenres(state).includes(g));
  const plays = unopened.filter((g) => playGenres.includes(g));
  return plays.length > 0 ? plays : unopened;
}

/** Opens a department for a genre, if you've earned one. */
export function openDepartment(state: GameState, genre: string): boolean {
  const g = departmentChoices(state).find((x) => x === genre);
  if (!g || departmentPicks(state) === 0) return false;
  // The first department takes the room you start in.
  if (departmentGenres(state).length === 0) for (const r of state.office) if (r.kind === 'department' && r.department === '') r.department = g;
  state.departments.push(g);
  return true;
}

/** Whether a monkey works in R&D. */
export function isResearcher(m: MonkeyState): boolean {
  return m.department === research.id;
}

/** Whether a monkey works in HR. */
export function isHR(m: MonkeyState): boolean {
  return m.department === hr.id;
}

/** Whether a monkey works in Marketing. */
export function isMarketer(m: MonkeyState): boolean {
  return m.department === marketing.id;
}

/** Whether a monkey works outside the play departments (R&D, HR or Marketing). */
export function isStaff(m: MonkeyState): boolean {
  return isResearcher(m) || isHR(m) || isMarketer(m) || isCodebreaker(m) || isRecorder(m) || isClerk(m) || isBranchManager(m);
}

/** Whether a monkey is its branch's branch manager (tier 3, see branches in config.ts): it has no desk and runs the branch. */
export function isBranchManager(m: MonkeyState): boolean {
  return m.department === branchRules.id;
}

/** Whether a monkey can gain staff levels (see staffLevels): staff of R&D, HR, Marketing, Codebreaking or Accounting, and the branch manager (more actions). Records is out for now. */
export function hasStaffLevel(m: MonkeyState): boolean {
  return isStaff(m) && !isRecorder(m) && !m.manager && !isTemp(m);
}

/** The highest level a staff monkey's raises allow, as a typist's skill (see skillCap). */
export function levelCap(m: MonkeyState): number {
  return (m.typewriter + 1) * typing.levelsPerTypewriter;
}

/** Bananas for a staff monkey's next level. */
export function levelCost(m: MonkeyState): number {
  return Math.ceil(staffLevels.baseCost * Math.pow(staffLevels.costGrowth, m.level));
}

/** Whether a monkey can get another raise before its next seniority step (seniority.raisesPer raises each). */
export function raiseOpen(m: MonkeyState): boolean {
  return m.typewriter < (m.seniority + 1) * seniorityRules.raisesPer;
}

/** Whether a monkey has had the raises for its next seniority step (managers and temps get none). */
export function seniorityDue(m: MonkeyState): boolean {
  return !m.manager && !isTemp(m) && !raiseOpen(m);
}

/** Bananas for a monkey's next seniority step. */
export function seniorityCost(m: MonkeyState): number {
  return Math.ceil(seniorityRules.baseCost * Math.pow(seniorityRules.costGrowth, m.seniority));
}

/** How much better a staff monkey is at its job: perLevel per level, and staffBonus per seniority step (a marketer's seniority markets more plays instead). */
export function levelFactor(m: MonkeyState): number {
  return (1 + staffLevels.perLevel * m.level) * (isMarketer(m) || isClerk(m) ? 1 : 1 + seniorityRules.staffBonus * m.seniority);
}

/** A monkey's title: its rank (one per seniority step) and its job (Senior Typist, Lead Researcher, Head Recruiter...). */
export function jobTitle(m: MonkeyState): string {
  if (m.manager) return 'Manager';
  if (isBranchManager(m)) return 'Regional manager';
  const job = isResearcher(m) ? 'Researcher' : isHR(m) ? (hr.roles.find((r) => r.id === hrRole(m))?.name ?? 'Recruiter') : isMarketer(m) ? 'Marketer' : isCodebreaker(m) ? 'Codebreaker' : isClerk(m) ? (accountingRules.duties.find((d) => d.id === m.duty)?.name ?? 'Clerk') : isRecorder(m) ? 'Records clerk' : 'Typist';
  const rank = seniorityRules.ranks[Math.min(m.seniority, seniorityRules.ranks.length - 1)];
  return rank ? `${rank} ${job.charAt(0).toLowerCase() === job.charAt(0) ? job : job.charAt(0).toLowerCase() + job.slice(1)}`.replace(/^(\w+) (\w)/, (_, r: string, c: string) => `${r} ${c.toUpperCase()}`) : job;
}

/** A tier's name (see tiers in config.ts): Staff, Manager. */
export function tierName(tier: number): string {
  return tiers[Math.min(Math.max(tier, 1), tiers.length) - 1].name;
}

/**
 * Why a monkey can't be promoted to `tier` ('' if it can, Justin 2026-12-04):
 * it's there already, or it has the seniority the tier asks for.
 */
export function tierBlocker(m: MonkeyState, tier: number): string {
  if (m.tier >= tier) return '';
  const need = tiers[tier - 1]?.seniority ?? Infinity;
  if (m.seniority >= need) return '';
  const rank = seniorityRules.ranks[Math.min(need, seniorityRules.ranks.length - 1)];
  return `needs to be ${rank} first`;
}

/** Buys staff monkey `index` its next level, up to its raises' cap. */
export function buyLevel(state: GameState, index: number): boolean {
  const m = state.monkeys[index];
  if (!m || !hasStaffLevel(m) || m.level >= levelCap(m) || state.currency < levelCost(m)) return false;
  state.currency -= levelCost(m);
  m.level++;
  return true;
}

/** Gives monkey `index` its next seniority step once it has the raises (Justin, 2026-12-03): a new title, a bonus, room for the next raises, and perSeniority more of its job's main stat (up to monkeyStats.max). */
export function buySeniority(state: GameState, index: number): boolean {
  const m = state.monkeys[index];
  if (!m || !seniorityDue(m) || state.currency < seniorityCost(m)) return false;
  const hiringOpenBefore = hiringOpen(state);
  state.currency -= seniorityCost(m);
  m.seniority++;
  // Each step grows the stat its job leans on most (Justin, 2026-12-15: "the monkey gains a stat depending on the position").
  const grow = statsUsed(m)[0];
  m.stats = { ...m.stats, [grow]: Math.min(monkeyStats.max, statOf(m, grow) + monkeyStats.perSeniority) };
  if (!hiringOpenBefore) announce(state, 'A senior monkey! Word gets around: you can hire monkeys now.');
  return true;
}

/**
 * Hiring for Bananas opens with the first seniority step (Justin, 2026-12-03):
 * the first monkey has to earn one before a second can be hired. Games that
 * already have more than one monkey keep hiring.
 */
export function hiringOpen(state: GameState): boolean {
  return state.monkeys.length > 1 || state.monkeys.some((m) => m.seniority > 0);
}

/** Whether a monkey works in Accounting (see accounting in config.ts). */
export function isClerk(m: MonkeyState): boolean {
  return m.department === accountingRules.id;
}

/** Whether a monkey works in Records. */
export function isRecorder(m: MonkeyState): boolean {
  return m.department === records.id;
}

/** Whether a monkey works in Codebreaking. */
export function isCodebreaker(m: MonkeyState): boolean {
  return m.department === codebreaking.id;
}

/** Whether a monkey types: not a manager, not in R&D or HR. */
export function isTypist(m: MonkeyState): boolean {
  return !m.manager && !isStaff(m);
}

/** The genre a monkey works in (none for R&D or HR). */
export function monkeyGenre(state: GameState, m: MonkeyState): Genre | undefined {
  if (isStaff(m)) return undefined;
  const open = departmentGenres(state);
  return open.find((g) => g === m.department) ?? open[0];
}

/** Moves a monkey to the next open department, round the list. R&D and HR monkeys stay put. */
export function moveMonkey(state: GameState, index: number): boolean {
  const m = state.monkeys[index];
  const open = departmentGenres(state);
  if (!m || open.length < 2 || isStaff(m)) return false;
  // The next department round the list that has room.
  const at = open.indexOf(monkeyGenre(state, m)!);
  const next = [...open.slice(at + 1), ...open.slice(0, at)].find(
    (g) => departmentTypists(state, g) < departmentRules.maxTypists && hasDeskSpace(state, g),
  );
  if (!next) return false;
  // Its desk moves with it (a manager's desk stays in its office).
  removeDesk(state, index);
  if (m.manager) {
    // A manager moving departments goes back to typing there.
    m.manager = false;
    if (m.target) unpin(state, m.target);
    m.target = null;
  }
  m.department = next;
  seatAtNewDesk(state, index, departmentRoom(state, next));
  return true;
}

/**
 * The Shakespeare department waiting for its free first scene: the first open
 * one (comedies, histories or tragedies) that owns no script in its genre yet.
 * Every new one gets a pick, like the first (Justin, 2026-10-19).
 */
export function starterGenre(state: GameState): Genre | undefined {
  const ownedGenres = new Set(state.owned.map((o) => plays.get(o.split(':')[0])?.genre));
  return departmentGenres(state).find((g) => playGenres.includes(g) && !ownedGenres.has(g) && availablePlays().some((p) => p.genre === g));
}

/** The free plays offered for a new Shakespeare department: the shortest plays in its genre (see starterGenre). */
export function starterPlays(state: GameState): Play[] {
  const genre = starterGenre(state);
  return availablePlays()
    .filter((p) => genre === p.genre)
    .sort((a, b) => a.lines.length - b.lines.length || a.id.localeCompare(b.id))
    .slice(0, scriptShop.starterPlays);
}

/** Takes a new department's free starter play. Only allowed once per department, before it owns any script. */
export function chooseStarterPlay(state: GameState, play: string): boolean {
  if (!starterPlays(state).some((p) => p.id === play)) return false;
  state.owned.push(play);
  state.completed[play] ??= [];
  return true;
}

/** Lines for a whole text: linesPerLine for each line in it not owned yet (old saves may own some scenes). 0 if it's all owned. */
export function sectionPrice(state: GameState, play: Play): number {
  const unowned = play.scenes.filter((sc) => !ownsScene(state, play.id, sc)).reduce((n, sc) => n + sc.lines.length, 0);
  return Math.ceil(unowned * scriptShop.linesPerLine);
}

/**
 * Buys a whole text with Lines: plays, the sonnets and foreign texts sell
 * only whole (Justin, 2026-10-19: "just have texts unlock in entirety").
 */
export function buySection(state: GameState, playId: string): boolean {
  const play = plays.get(playId);
  if (!play || state.owned.length === 0) return false; // any text: the one Typing Department types whichever is its goal
  const price = sectionPrice(state, play);
  if (price === 0 || state.lines < price) return false;
  state.lines -= price;
  // Drop the parts old saves bought, now covered.
  state.owned = state.owned.filter((k) => !k.startsWith(`${playId}:`));
  state.owned.push(playId);
  state.completed[playId] ??= [];
  return true;
}

/** Lines written and total in one scene. */
export function sceneProgress(state: GameState, play: Play, sc: Scene): [number, number] {
  const done = new Set(state.completed[play.id] ?? []);
  return [sc.lines.filter((i) => done.has(i)).length, sc.lines.length];
}

/** Lines written and total across everything owned. */
export function ownedProgress(state: GameState): [number, number] {
  let written = 0;
  let total = 0;
  for (const play of plays.values()) {
    for (const sc of play.scenes) {
      if (!ownsScene(state, play.id, sc)) continue;
      const [w, t] = sceneProgress(state, play, sc);
      written += w;
      total += t;
    }
  }
  return [written, total];
}

/** Points a monkey earns are multiplied by this; finished scenes raise it, and so does its department's happiness. */
export function pointsMultiplier(state: GameState, m?: MonkeyState): number {
  return (1 + state.pointsBonus) * (1 + happiness(state, m && monkeyGenre(state, m))) * folioMultiplier(state) * (m ? 1 + traitBonus(state, m, 'pay') : 1) * (1 + researchBonus(state, 'points')) * (1 + libraryBonus(state));
}

/** Points are multiplied by this for good: every Folio published (before publishing was taken out, 2026-12-02) multiplied it by 1 + its pages x bonusPerPage. */
export function folioMultiplier(state: GameState): number {
  return state.folioBoost;
}

/** Typing speed is multiplied by this; finished acts raise it. */
export function speedMultiplier(state: GameState): number {
  return 1 + state.speedBonus + researchBonus(state, 'speed');
}

/** Letters per second for a monkey, from its typing skill and act bonuses. */
export function monkeySpeed(state: GameState, m: MonkeyState, skill = m.skill): number {
  return lettersPerSecond(skill) * (1 + seniorityRules.typingBonus * m.seniority) * speedMultiplier(state) * (1 + wearing(m, 'speed')) * (1 + traitBonus(state, m, 'speed')) * workFactor(m) * (1 + roomEffect(state, m, 'speed')) * performerFactor(m) * (1 + mood(state, m));
}

/** The game clock's minute of the day (0-1439), see workday. */
export function minuteOfDay(clock: number): number {
  return ((Math.floor(clock) % 1440) + 1440) % 1440;
}

/** Whether it's day by the game's clock (see traitRules). */
function isDay(state: GameState): boolean {
  const hour = minuteOfDay(state.clock) / 60;
  return hour >= traitRules.dayStart && hour < traitRules.nightStart;
}

/** The game clock as "Monday 9:05", with the week (1 = the first). */
export function clockText(clock: number): { day: string; time: string; week: number } {
  const days = Math.floor(clock / 1440);
  const m = minuteOfDay(clock);
  return { day: workday.days[days % 7], time: `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, week: Math.floor(days / 7) + 1 };
}

export type ShiftPhase = { kind: 'work' | 'break' | 'home'; name: string; minutesLeft: number };

/** Where a monkey on `shift` is at `clock`: at work, on a break (or lunch), or home; and game minutes until that changes. */
export function shiftPhase(shift: string, clock: number): ShiftPhase {
  const start = (workday.shifts.find((x) => x.id === shift) ?? workday.shifts[0]).start;
  const rel = (((clock - start) % 1440) + 1440) % 1440;
  if (rel >= workday.shiftMinutes) return { kind: 'home', name: 'Home', minutesLeft: 1440 - rel };
  for (const b of workday.breaks) {
    if (rel < b.at) return { kind: 'work', name: 'Working', minutesLeft: b.at - rel };
    if (rel < b.at + b.minutes) return { kind: 'break', name: b.name, minutesLeft: b.at + b.minutes - rel };
  }
  return { kind: 'work', name: 'Working', minutesLeft: workday.shiftMinutes - rel };
}

/** Where a typist is at `clock`: its shift's phase, or home sick until its sickness ends. */
function phaseAt(m: MonkeyState, clock: number): ShiftPhase {
  if (m.event === 'sick' && clock < m.eventUntil) return { kind: 'home', name: 'Sick', minutesLeft: m.eventUntil - clock };
  return shiftPhase(m.shift, clock);
}

/** Where a monkey is right now (see shiftPhase); managers and staff are always at work. */
export function monkeyPhase(state: GameState, m: MonkeyState): ShiftPhase {
  if (m.manager) return shiftPhase('day', state.clock); // managers keep the day shift's hours and breaks (Justin, 2026-12-02)
  return isTypist(m) ? phaseAt(m, state.clock) : { kind: 'work', name: 'Working', minutesLeft: Infinity };
}

/** A hidden overachiever types faster, an underperformer slower (see payroll). */
export function performerFactor(m: MonkeyState): number {
  return m.performer === 'over' ? payrollRules.performers.over : m.performer === 'under' ? payrollRules.performers.under : 1;
}

/** How a monkey's week is going (0.1 = types 10% faster): a party or drama, and a late paycheck. */
export function mood(state: GameState, m: MonkeyState): number {
  const event = state.clock < m.eventUntil ? (m.event === 'drama' ? payrollRules.dramaMood : m.event === 'party' ? payrollRules.partyMood : 0) : 0;
  return event + (paycheckLate(state, m) ? payrollRules.lateMood : 0);
}

/** Whether a monkey's paycheck has waited past the grace time (time offline never counts). */
export function paycheckLate(state: GameState, m: MonkeyState): boolean {
  return m.owed > 0 && m.owedSince >= 0 && state.clock - m.owedSince > payrollRules.graceMinutes;
}

/** A monkey's share of what it earns, paid each week: more for each raise. */
export function payShare(m: MonkeyState): number {
  return (payrollRules.baseShare + payrollRules.perRaise * m.typewriter) * (1 - m.payCut);
}

/** Monkeys with a paycheck to sign, by index. */
export function unpaid(state: GameState): number[] {
  return state.monkeys.flatMap((m, i) => (m.owed > 0 ? [i] : []));
}

/**
 * Signs monkey `index`'s paycheck, paying it in Bananas. False if there's none or not enough Bananas.
 * `discount` (an Accounting clerk's, see clerkDiscount) pays that share less (or more, below 0).
 */
export function signCheck(state: GameState, index: number, discount = 0): boolean {
  const m = state.monkeys[index];
  const price = m ? m.owed * (1 - discount) : 0;
  if (!m || m.owed <= 0 || state.currency < price) return false;
  state.currency -= price;
  state.stats.paid += price;
  deposit(state, price);
  if (state.rent.firstPaidAt < 0) state.rent.firstPaidAt = state.clock;
  m.owed = 0;
  m.owedSince = -1;
  return true;
}

/** Signs every paycheck there are Bananas for, oldest first. Returns how many were signed. */
export function signAll(state: GameState): number {
  const order = unpaid(state).sort((a, b) => state.monkeys[a].owedSince - state.monkeys[b].owedSince);
  return order.filter((i) => signCheck(state, i)).length;
}

/** Rent's share of a month's Bananas: more for a bigger office, up to rent.maxShare. */
export function rentShare(state: GameState): number {
  const squares = state.office.reduce((n, r) => n + r.cells.length, 0);
  return Math.min(rentRules.maxShare, rentRules.baseShare + rentRules.perSquare * squares);
}

/** Pays the rent owed. False if none is owed or there aren't the Bananas. `discount`: as signCheck's. */
export function payRent(state: GameState, discount = 0): boolean {
  const price = state.rent.owed * (1 - discount);
  if (state.rent.owed <= 0 || state.currency < price) return false;
  state.currency -= price;
  state.stats.paid += price;
  state.rent.owed = 0;
  state.rent.owedSince = -1;
  state.rent.warned = 0;
  return true;
}

/** Whether the landlord has turned the lights off: rent unpaid a whole month (time offline never counts). */
export function lightsOff(state: GameState): boolean {
  return state.rent.owed > 0 && state.rent.owedSince >= 0 && state.clock - state.rent.owedSince >= minutesPerMonth();
}

const minutesPerPeriod = () => payrollRules.periodWeeks * 7 * 1440;
const minutesPerMonth = () => rentRules.monthWeeks * 7 * 1440;

/**
 * Moves the game clock on: paychecks and the report at the end of each pay
 * period, rent at the end of each month once it's due, and the landlord's
 * package a week after the first paycheck is signed.
 */
function advanceClock(state: GameState, minutes: number, rng: Rng): void {
  const before = state.clock;
  state.clock += minutes;
  const period = Math.floor(state.clock / minutesPerPeriod());
  if (period > Math.floor(before / minutesPerPeriod())) endWeek(state, period * minutesPerPeriod(), rng);
  const month = Math.floor(state.clock / minutesPerMonth());
  if (month > Math.floor(before / minutesPerMonth())) {
    if (state.rent.due && state.rent.earned > 0) {
      state.rent.owed += state.rent.earned * rentShare(state);
      if (state.rent.owedSince < 0) state.rent.owedSince = excused ? Infinity : month * minutesPerMonth();
    }
    state.rent.earned = 0;
  }
  // Late rent: two warnings, then the lights go off.
  if (state.rent.owed > 0 && state.rent.owedSince >= 0 && state.rent.owedSince !== Infinity) {
    const late = (state.clock - state.rent.owedSince) / minutesPerMonth();
    while (state.rent.warned < rentRules.warnings.length && late >= rentRules.warnings[state.rent.warned]) announce(state, rentRules.warningText[state.rent.warned++]);
    if (late >= 1 && state.rent.warned === rentRules.warnings.length) {
      state.rent.warned++;
      announce(state, rentRules.lightsOffText);
    }
  }
  if (!state.rent.due && state.rent.firstPaidAt >= 0 && state.clock >= state.rent.firstPaidAt + rentRules.letterAfterMinutes) {
    state.rent.due = true;
    state.rent.letter = true;
    announce(state, rentRules.knock);
    // The package also holds a housewarming gift, in the inventory: the player is shown how to place it.
    state.stored.furniture[rentRules.gift] = (state.stored.furniture[rentRules.gift] ?? 0) + 1;
  }
  runAccounting(state);
  earnInterest(state, minutes);
}

/** The Accounting clerk doing a duty (an accounting.duties id), if any. */
export function clerkFor(state: GameState, duty: string): MonkeyState | undefined {
  return state.monkeys.find((m) => isClerk(m) && m.duty === duty);
}

/** The Banker at work, if Accounting and the Bank are both open (see bank in config.ts). */
export function banker(state: GameState): MonkeyState | undefined {
  return state.accountingOpen && state.bankOpen ? clerkFor(state, 'banking') : undefined;
}

/** The Banker's deposit with a paycheck of `paid` Bananas: bank.depositShare of it into credits, if there are the Bananas left. */
function deposit(state: GameState, paid: number): void {
  if (!banker(state)) return;
  const amount = Math.min(state.currency, paid * bankRules.depositShare);
  if (amount > 0) sellToBank(state, 'bananas', amount);
}

/** The bank's interest a game day (0.0005 = 0.05%): its base, raised by the Banker's levels and by how good a Banker it is. */
export function interestRate(state: GameState): number {
  const b = banker(state);
  if (!b) return bankRules.interestPerDay;
  return bankRules.interestPerDay * (1 + bankRules.interestLevels.perLevel * state.interestLevel) * (1 + Math.max(0, clerkDiscount(b)));
}

/** Credits for the next interest raise. */
export function interestRaiseCost(state: GameState): number {
  return bankRules.interestLevels.cost * Math.pow(bankRules.interestLevels.costGrowth, state.interestLevel);
}

/** Buys an interest raise with credits: needs a Banker at work. */
export function raiseInterest(state: GameState): boolean {
  const cost = interestRaiseCost(state);
  if (!banker(state) || state.credits < cost) return false;
  state.credits -= cost;
  state.interestLevel++;
  return true;
}

/** Interest on the credits in the bank over `minutes` of game time, compounding (offline too). */
export function earnInterest(state: GameState, minutes: number): void {
  if (!state.bankOpen || state.credits <= 0 || minutes <= 0) return;
  state.credits *= Math.pow(1 + interestRate(state), minutes / 1440);
}

/** Accounting's room, if built. */
export function accountingRoom(state: GameState): Room | undefined {
  return state.office.find((r) => r.kind === 'accounting');
}

/** Accounting clerks, by index. */
export function clerks(state: GameState): number[] {
  return state.monkeys.flatMap((m, i) => (isClerk(m) ? [i] : []));
}

/** Whether Accounting's room can be built on the office map: Accounting is open and there's no room for it yet. */
export function canBuildAccounting(state: GameState): boolean {
  return state.accountingOpen && !accountingRoom(state);
}

/** Bananas for the next clerk (before HR's discount on a candidate): the one hire price, as every staff department's. */
export function clerkCost(state: GameState): number {
  return nextMonkeyCost(state);
}

/**
 * Hires a clerk into Accounting's room, with a desk, for the first duty with
 * nobody on it (one clerk per duty, so at most accounting.duties of them). A
 * clerk draws an accounting trait (accountingTraits) instead of its usual one.
 */
export function hireClerk(state: GameState, from?: number, rng: Rng = Math.random): boolean {
  const room = accountingRoom(state);
  const cost = hirePrice(state, clerkCost(state), accountingRules.id, from);
  const duty = openDuties(state)[0];
  if (!room || !duty || freeSquares(state, room).length === 0 || state.currency < cost) return false;
  state.currency -= cost;
  state.monkeysBought[accountingRules.id] = (state.monkeysBought[accountingRules.id] ?? 0) + 1;
  addMonkey(state, { ...takeCandidate(state, from), department: accountingRules.id, trait: drawAccountingTrait(rng) });
  assignClerk(state, state.monkeys.length - 1, duty, rng);
  const square = bestSquares(state, room, true)[0];
  state.furniture.push({ kind: desk.id, room: room.id, x: square[0], y: square[1] });
  return true;
}

/**
 * Gives every clerk without a duty of its own (one moved or brought in as a
 * new room's free monkey, or whose duty another clerk took first) the first
 * free duty, in the order they joined.
 */
export function giveDuties(state: GameState, rng: Rng = Math.random): void {
  const taken = new Set<string>();
  for (const i of clerks(state)) {
    const m = state.monkeys[i];
    if (m.duty && !taken.has(m.duty) && accountingRules.duties.some((d) => d.id === m.duty)) taken.add(m.duty);
    else {
      m.duty = accountingRules.duties.find((d) => !taken.has(d.id))?.id ?? '';
      if (m.duty) {
        taken.add(m.duty);
        assignClerk(state, i, m.duty, rng);
      }
    }
  }
}

/** Whether a duty can be taken now: the Banker waits for the Bank (Justin, 2026-12-04: Accounting opens before the Bank). */
export function dutyOpen(state: GameState, duty: string): boolean {
  return duty === 'banking' ? state.bankOpen : true;
}

/** Duties with no clerk yet, while Accounting is open. */
export function openDuties(state: GameState): string[] {
  return state.accountingOpen ? accountingRules.duties.filter((d) => dutyOpen(state, d.id) && !clerkFor(state, d.id)).map((d) => d.id) : [];
}

/**
 * Makes monkey `index` the clerk for `duty`: it moves to Accounting (its desk
 * is the hiring code's job, once Accounting has a room). Its feeling about
 * accounting is picked now if it has none. False if Accounting isn't open,
 * the duty is unknown or taken, or the monkey is a manager or a temp.
 * Nothing calls this yet: Accounting has no unlock (see accounting in config.ts).
 */
export function assignClerk(state: GameState, index: number, duty: string, rng: Rng): boolean {
  const m = state.monkeys[index];
  if (!state.accountingOpen || !m || m.manager || isTemp(m) || !accountingRules.duties.some((d) => d.id === duty) || !dutyOpen(state, duty)) return false;
  if (clerkFor(state, duty) && clerkFor(state, duty) !== m) return false;
  m.department = accountingRules.id;
  m.duty = duty;
  if (!m.jobs[accountingRules.id]) {
    let r = rng();
    const f = monkeyStats.feelings.find((x) => (r -= x.weight) < 0) ?? monkeyStats.feelings[monkeyStats.feelings.length - 1];
    m.jobs = { ...m.jobs, [accountingRules.id]: f.id };
  }
  return true;
}

/** An accounting trait for a new clerk, at random (see accountingTraits). */
export function drawAccountingTrait(rng: Rng): string {
  return accountingTraits[Math.min(accountingTraits.length - 1, Math.floor(rng() * accountingTraits.length))].id;
}

/**
 * The share a clerk saves on its duty's bills (0.1 = pays 10% less; below 0
 * pays more): its accounting trait's discount on that duty plus its feeling
 * about accounting, within accounting.maxDiscount either way.
 */
export function clerkDiscount(m: MonkeyState): number {
  const t = accountingTraits.find((x) => x.id === m.trait);
  const trait = t && (!t.duties || t.duties.includes(m.duty)) ? (t.discount ?? 0) : 0;
  const d = trait + accountingRules.feelingDiscount * (jobFeeling(m, accountingRules.id).bonus + jobFit(m) - 1) + staffLevels.clerkPerLevel * m.level + seniorityRules.clerkBonus * m.seniority;
  return Math.max(-accountingRules.maxDiscount, Math.min(accountingRules.maxDiscount, d));
}

/**
 * Accounting at work: each clerk pays its duty's bill as soon as it is due,
 * when there are the Bananas (paychecks oldest first). Runs as the clock
 * moves on; does nothing while Accounting is closed. Returns how many bills were paid.
 */
export function runAccounting(state: GameState): number {
  if (!state.accountingOpen) return 0;
  giveDuties(state);
  let paid = 0;
  const payroll = clerkFor(state, 'payroll');
  if (payroll) {
    const d = clerkDiscount(payroll);
    const order = unpaid(state).sort((a, b) => state.monkeys[a].owedSince - state.monkeys[b].owedSince);
    paid += order.filter((i) => signCheck(state, i, d)).length;
  }
  // Billing pays the rent and the power bill (Justin, 2026-12-05: one position); no power bill yet.
  const billing = clerkFor(state, 'billing');
  if (billing && state.rent.owed > 0 && payRent(state, clerkDiscount(billing))) paid++;
  // 'banking': deposits with each paycheck (see deposit).
  return paid;
}

let atNight = false; // while a night passes (see passNight)
let excused = false; // while offline progress runs: checks that come due wait without counting

const minutesPerWeek = 7 * 1440;

/**
 * Ends the game week at clock `at`: every monkey's pay is added to its check,
 * its week becomes last week's (the report), and the next week's events are drawn.
 */
export function endWeek(state: GameState, at: number, rng: Rng): void {
  const team = state.monkeys.filter((m) => !isTemp(m));
  const typists = team.filter(isTypist);
  const typistPay = typists.reduce((n, m) => n + m.week.earned * payShare(m), 0) / Math.max(1, typists.length);
  for (const m of team) {
    const pay = isTypist(m) ? m.week.earned * payShare(m) : typistPay;
    if (pay > 0) {
      m.owed += pay;
      if (m.owedSince < 0) m.owedSince = excused ? Infinity : at;
    }
  }
  for (const m of state.monkeys) {
    m.lastWeek = m.week;
    m.week = emptyWeek();
    if (m.eventUntil <= at) m.event = '';
  }
  state.payroll = { week: Math.floor(at / minutesPerWeek), events: drawEvents(state, at, rng), seen: false };
}

/** The coming week's events (see payroll), with their effects on the monkeys; returns them for the report. */
function drawEvents(state: GameState, at: number, rng: Rng): PayrollEvent[] {
  const news: PayrollEvent[] = [];
  const nameOf = (m: MonkeyState) => monkeyName(state, state.monkeys.indexOf(m));
  const typists = state.monkeys.filter((m) => isTypist(m) && !m.event);
  for (const m of typists) {
    if (rng() >= payrollRules.sickChance) continue;
    const [lo, hi] = payrollRules.sickDays;
    const days = lo + Math.floor(rng() * (hi - lo + 1));
    m.event = 'sick';
    m.eventUntil = at + days * 1440;
    news.push({ kind: 'sick', names: [nameOf(m)], genre: monkeyGenre(state, m) ?? '', until: m.eventUntil });
  }
  for (const g of departmentGenres(state)) {
    const team = state.monkeys.filter((m) => isTypist(m) && !m.event && monkeyGenre(state, m) === g);
    if (team.length >= 2 && rng() < payrollRules.dramaChance) {
      const a = team[Math.floor(rng() * team.length)];
      const others = team.filter((m) => m !== a);
      const b = others[Math.floor(rng() * others.length)];
      for (const m of [a, b]) {
        m.event = 'drama';
        m.eventUntil = at + minutesPerWeek;
      }
      news.push({ kind: 'drama', names: [nameOf(a), nameOf(b)], genre: g, until: at + minutesPerWeek });
    } else if (team.length > 0 && rng() < payrollRules.partyChance) {
      for (const m of team) {
        m.event = 'party';
        m.eventUntil = at + minutesPerWeek;
      }
      news.push({ kind: 'party', names: team.map(nameOf), genre: g, until: at + minutesPerWeek });
    }
  }
  return news;
}

/** A monkey's week next to its department's: "typed 40% more than the department's average", or ''. */
export function weekNote(state: GameState, m: MonkeyState): string {
  if (!isTypist(m) || m.lastWeek.letters <= 0) return '';
  const team = state.monkeys.filter((x) => isTypist(x) && monkeyGenre(state, x) === monkeyGenre(state, m) && x.lastWeek.letters > 0);
  if (team.length < 2) return '';
  const average = team.reduce((n, x) => n + x.lastWeek.letters, 0) / team.length;
  const ratio = m.lastWeek.letters / average - 1;
  return Math.abs(ratio) < 0.25 ? '' : `typed ${Math.round(Math.abs(ratio) * 100)}% ${ratio > 0 ? 'more' : 'less'} than its department's average`;
}

/** Whether the night shift is open: it is once there's a manager (Justin, 2026-12-02). */
export function nightShiftOpen(state: GameState): boolean {
  return state.monkeys.some((m) => m.manager) || state.monkeys.some((m) => m.shift === 'night');
}

/** Moves typist `index` to the other shift. False if it isn't a typist or the night shift isn't open. */
export function switchShift(state: GameState, index: number): boolean {
  const m = state.monkeys[index];
  if (!m || !isTypist(m) || !nightShiftOpen(state)) return false;
  m.shift = m.shift === 'night' ? 'day' : 'night';
  m.refreshed = 0;
  return true;
}

/** The refreshed boost a monkey gets after a break: its room's and lounge's comforts (restBoost) x refreshPerRest. */
export function refreshBoost(state: GameState, m: MonkeyState): number {
  return restBoost(state, monkeyGenre(state, m)) * workday.refreshPerRest;
}

/** A monkey's trait, if it has been given one. */
export function traitOf(m: MonkeyState): Trait | undefined {
  return traits.find((t) => t.id === m.trait) ?? accountingTraits.find((t) => t.id === m.trait);
}

/** A random trait from the usual draw, leaving out `not`. */
function pickTrait(rng: Rng, not: string[] = []): string {
  const list = traits.filter((t) => !not.includes(t.id));
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))].id;
}

/** Gives every monkey without a trait a random one, and without hidden stats random ones. They work from then on, seen or not. */
export function giveTraits(state: GameState, rng: Rng): void {
  for (const m of state.monkeys) {
    if (!m.trait) m.trait = traits[Math.min(traits.length - 1, Math.floor(rng() * traits.length))].id;
    if (monkeyStats.stats.some((st) => !m.stats[st.id])) m.stats = { ...rollStats(rng), ...m.stats };
    for (const j of monkeyStats.jobs) {
      if (m.jobs[j.id]) continue;
      let r = rng();
      const f = monkeyStats.feelings.find((x) => (r -= x.weight) < 0) ?? monkeyStats.feelings[monkeyStats.feelings.length - 1];
      m.jobs = { ...m.jobs, [j.id]: f.id };
    }
    if (!m.performer) {
      const r = rng();
      m.performer = r < payrollRules.performers.chance ? 'over' : r < 2 * payrollRules.performers.chance ? 'under' : 'none';
    }
  }
}

/** The jobs a monkey can feel about that are in the game: Records is out for now (records.playable). */
export function jobsInGame(): typeof monkeyStats.jobs {
  return monkeyStats.jobs.filter((j) => j.id !== records.id || records.playable);
}

/** The job a monkey does: managing, research, hr or typing (a monkeyStats.jobs id). */
export function jobOf(m: MonkeyState): string {
  return m.manager || isBranchManager(m) ? 'managing' : isResearcher(m) ? 'research' : isHR(m) ? 'hr' : isMarketer(m) ? 'marketing' : isCodebreaker(m) ? 'codebreaking' : isRecorder(m) ? 'records' : isClerk(m) ? 'accounting' : 'typing';
}

/** How a monkey feels about a job (fine until its stats are picked). */
export function jobFeeling(m: MonkeyState, job: string): (typeof monkeyStats.feelings)[number] {
  return monkeyStats.feelings.find((f) => f.id === m.jobs[job]) ?? monkeyStats.feelings.find((f) => f.id === 'fine')!;
}

/** What a monkey's feeling about the job it does adds (0.2 = +20%), seen or not. */
export function jobBonus(m: MonkeyState): number {
  return jobFeeling(m, jobOf(m)).bonus;
}

/** A monkey's (or candidate's) stat, 1-100 (monkeyStats.middle until its stats are picked). */
export function statOf(m: { stats: Record<string, number> }, id: string): number {
  return m.stats[id] ?? monkeyStats.middle;
}

/** What a stat does (Justin, 2026-12-15): 1 + perPoint x (stat - middle), so 90 = 1.2 and 20 = 0.85. */
export function statFactor(m: { stats: Record<string, number> }, id: string): number {
  return 1 + monkeyStats.perPoint * (statOf(m, id) - monkeyStats.middle);
}

/** The weighted average of a recipe's stat factors (monkeyStats.recipes): 1 for an all-middle monkey. */
export function recipeFactor(m: { stats: Record<string, number> }, recipe: Record<string, number>): number {
  const parts = Object.entries(recipe);
  const weight = parts.reduce((n, [, w]) => n + w, 0);
  return weight > 0 ? parts.reduce((n, [id, w]) => n + statFactor(m, id) * w, 0) / weight : 1;
}

/** Which monkeyStats.recipes a monkey works by: its job's, or its role's in Monkey Resources, Marketing and Accounting. */
export function statRecipe(m: MonkeyState): string {
  const job = jobOf(m);
  if (job === 'hr') return hrRole(m);
  if (job === 'marketing' && m.duty === 'correspondent') return 'correspondent';
  if (job === 'accounting' && m.duty === 'banking') return 'banker';
  return job;
}

/** The stats a monkey's work uses, most important first. */
export function statsUsed(m: MonkeyState): string[] {
  return Object.entries(monkeyStats.recipes[statRecipe(m)] ?? monkeyStats.recipes.typing).sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** How a monkey's stats suit the job it does (1 = average; 0.8 to 1.25 from stats alone). */
export function jobFit(m: MonkeyState): number {
  return recipeFactor(m, monkeyStats.recipes[statRecipe(m)] ?? monkeyStats.recipes.typing);
}

/** Everything a monkey brings to its job: its stats (jobFit) times its feeling about it. Every job's output is multiplied by this. */
export function workFactor(m: MonkeyState): number {
  return (1 + jobBonus(m)) * jobFit(m);
}

/**
 * A new set of stats (Justin, 2026-12-15): `total` points over the six, each
 * from monkeyStats.min to max, so nobody is good at everything; a prodigy
 * (prodigyChance) has one stat at max.
 */
export function rollStats(rng: Rng, total = monkeyStats.total): Record<string, number> {
  const { min, max } = monkeyStats;
  const ids = monkeyStats.stats.map((st) => st.id);
  const stats: Record<string, number> = Object.fromEntries(ids.map((id) => [id, min]));
  let open = ids;
  if (rng() < monkeyStats.prodigyChance) {
    const star = ids[Math.min(ids.length - 1, Math.floor(rng() * ids.length))];
    stats[star] = max;
    open = ids.filter((id) => id !== star);
  }
  let left = Math.max(0, total - ids.reduce((n, id) => n + stats[id], 0));
  const weights = Object.fromEntries(open.map((id) => [id, 0.2 + rng()]));
  // Hand out what's left by weight; a stat at max passes its share on to the others.
  while (left >= 1 && open.length > 0) {
    const sum = open.reduce((n, id) => n + weights[id], 0);
    let given = 0;
    for (const id of open) {
      const add = Math.min(max - stats[id], Math.floor((left * weights[id]) / sum));
      stats[id] += add;
      given += add;
    }
    left -= given;
    open = open.filter((id) => stats[id] < max);
    if (given === 0) {
      for (const id of open.slice(0, left)) stats[id]++;
      break;
    }
  }
  return stats;
}

/** Whether the hidden stats show: while HR is at work (hrAtWork). */
export function statsShown(state: GameState): boolean {
  return hrAtWork(state);
}

/** Whether candidates' traits show: with the manager's book read, or a Recruiter at work (Justin, 2026-12-03). */
export function traitsShown(state: GameState): boolean {
  return state.managerBook || hrAtWork(state);
}

/**
 * Whether HR's Recruiters are at work: at least one at a desk it can reach,
 * so there are candidates to pick from, with their stats and traits.
 * Justin, 2026-11-27: no department works without monkeys in it, built or
 * not, so an empty HR Department shows no stats and no candidates.
 */
export function hrAtWork(state: GameState): boolean {
  return hrWorking(state, 'recruiter') > 0;
}

/** The room a monkey works in: a manager's office, else its department's room. */
export function workRoom(state: GameState, m: MonkeyState): Room | undefined {
  if (isBranchManager(m)) return undefined;
  if (isResearcher(m)) return labRoom(state);
  if (isHR(m)) return hrRoom(state);
  if (isMarketer(m)) return marketingRoom(state);
  if (isCodebreaker(m)) return codebreakingRoom(state);
  if (isRecorder(m)) return recordsRoom(state);
  if (isClerk(m)) return accountingRoom(state);
  const genre = monkeyGenre(state, m);
  if (isTemp(m)) return annexRoom(state) ?? departmentRoom(state, genre);
  return (m.manager ? officeOf(state, genre) : undefined) ?? departmentRoom(state, genre);
}

/**
 * How a monkey's trait is going, from 1 (its condition is good: full bonus) to
 * -1 (bad: its penalty); 0 is neither. Social goes up by the monkey in its room.
 */
export function traitMood(state: GameState, m: MonkeyState): number {
  const room = workRoom(state, m);
  const inRoom = (kinds: string[]) => !!room && state.furniture.some((f) => f.room === room.id && kinds.includes(f.kind));
  const typists = room?.kind === 'department' ? departmentTypists(state, monkeyGenre(state, m)) : room?.kind === 'lab' ? researchers(state).length : room?.kind === 'hr' ? hrStaff(state).length : room?.kind === 'marketing' ? marketers(state).length : room?.kind === 'codebreaking' ? codebreakers(state).length : room?.kind === 'records' ? recorders(state).length : room?.kind === 'accounting' ? clerks(state).length : 1;
  switch (m.trait) {
    case 'claustrophobic': {
      const index = state.monkeys.indexOf(m);
      const seat = index >= 0 ? deskOf(state, index) : undefined;
      if (seat === undefined) return 0;
      const { x, y } = state.furniture[seat];
      const within = (n: number) => (d: { x: number; y: number }) => Math.abs(d.x - x) + Math.abs(d.y - y) <= n;
      if (state.windows.some(within(1))) return 1;
      return state.doors.some(within(traitRules.claustrophobicReach)) || state.windows.some(within(traitRules.claustrophobicReach)) ? 0 : -1;
    }
    case 'nightowl':
      return isDay(state) ? -1 : 1;
    case 'earlybird':
      return isDay(state) ? 1 : -1;
    case 'social': {
      const most = traitOf(m)?.speed?.[0] ?? 0;
      return most > 0 ? Math.min(1, (traitRules.socialPerMonkey * Math.max(0, typists - 1)) / most) : 0;
    }
    case 'loner':
      return typists <= traitRules.lonerFew ? 1 : typists >= traitRules.lonerCrowd ? -1 : 0;
    case 'greenthumb':
      return inRoom(traitRules.greenthumbPlants) ? 1 : 0;
    case 'bookworm':
      return inRoom(traitRules.bookwormBooks) ? 1 : 0;
    case 'couchpotato': {
      const lounge = loungeOf(state, departmentRoom(state, monkeyGenre(state, m)));
      return !!lounge && state.furniture.some((f) => f.room === lounge.id && traitRules.couchpotatoSeats.includes(f.kind)) ? 1 : 0;
    }
    case 'perfectionist':
    case 'slacker':
      return 1;
    default:
      return 0;
  }
}

/** What a monkey's trait does to one thing right now (0.1 = +10%): see traits in config.ts. */
export function traitBonus(state: GameState, m: MonkeyState, effect: 'speed' | 'pay' | 'rest'): number {
  const [good, bad] = traitOf(m)?.[effect] ?? [0, 0];
  if (good === 0 && bad === 0) return 0;
  const mood = traitMood(state, m);
  return mood >= 0 ? good * mood : bad * -mood;
}

/** The other monkeys who work in the same room as a monkey. */
export function roomMates(state: GameState, m: MonkeyState): MonkeyState[] {
  const room = workRoom(state, m);
  return room ? state.monkeys.filter((o) => o !== m && workRoom(state, o) === room) : [];
}

/** What the traits of a monkey's room-mates do to it (0.05 = +5%), up to traitRules.maxRoomEffect either way. */
export function roomEffect(state: GameState, m: MonkeyState, effect: 'happiness' | 'speed'): number {
  const n = roomMates(state, m).reduce((sum, o) => sum + (traitOf(o)?.room?.[effect] ?? 0), 0);
  return Math.max(-traitRules.maxRoomEffect, Math.min(traitRules.maxRoomEffect, n));
}

/** What a monkey's hat gives it for one effect. */
export function wearing(m: MonkeyState, effect: 'points' | 'speed' | 'drain' | 'rest' | 'combo'): number {
  return hats.find((h) => h.id === m.hat)?.[effect] ?? 0;
}

/**
 * The player's inventory keeps hats by kind and dye: 'tophat', or
 * 'tophat:red' for a dyed one (Justin, 2026-10-16: no wardrobes, one
 * inventory for furniture and hats).
 */
export function hatKey(id: string, color = ''): string {
  return color ? `${id}:${color}` : id;
}

export function splitHatKey(key: string): { id: string; color: string } {
  const [id, color = ''] = key.split(':');
  return { id, color };
}

/** How many hats of a kind the player has: worn and in the inventory. */
export function hatsOwned(state: GameState, id: string): number {
  return (
    state.monkeys.filter((m) => m.hat === id).length +
    Object.entries(state.stored.hats).reduce((n, [key, k]) => n + (splitHatKey(key).id === id ? k : 0), 0)
  );
}

/** A hat of this kind in the inventory (undyed first), or undefined. */
export function storedHat(state: GameState, id: string): string | undefined {
  return state.stored.hats[id] ? id : Object.keys(state.stored.hats).find((key) => splitHatKey(key).id === id);
}

/** Whether the scenes, acts and texts an Unlock asks for are finished (no Unlock: always). */
export function unlocked(state: GameState, u?: Unlock): boolean {
  return !u || (state.scenesDone.length >= (u.scenes ?? 0) && state.actsDone.length >= (u.acts ?? 0) && state.playsDone.length >= (u.texts ?? 0));
}

/** What an Unlock still needs, as "finish 2 more scenes and 1 more act", or '' when it's met. */
export function unlockNeeds(state: GameState, u?: Unlock): string {
  if (!u) return '';
  const left = (need: number | undefined, have: number, word: string) => {
    const n = (need ?? 0) - have;
    return n > 0 ? `${n} more ${word}${n === 1 ? '' : 's'}` : '';
  };
  const parts = [left(u.scenes, state.scenesDone.length, 'scene'), left(u.acts, state.actsDone.length, 'act'), left(u.texts, state.playsDone.length, 'whole text')].filter(Boolean);
  return parts.length ? `finish ${parts.join(' and ')}` : '';
}

/** Hats sold now: the rest unlock as scenes, acts and texts are finished. */
export function hatsForSale(state: GameState): Hat[] {
  return hats.filter((h) => unlocked(state, h.unlock));
}

/** Sentences for the next hat of a kind: each costs costGrowth times the last, counting every one owned. */
export function hatCost(state: GameState, id: string): number {
  const h = hats.find((x) => x.id === id);
  if (!h) return Infinity;
  return Math.ceil(h.cost * Math.pow(h.costGrowth, hatsOwned(state, id)));
}

/** A monkey takes its hat off; it goes into the inventory, dye and all. */
function takeOffHat(state: GameState, m: MonkeyState): void {
  if (!m.hat) return;
  const key = hatKey(m.hat, m.hatColor);
  state.stored.hats[key] = (state.stored.hats[key] ?? 0) + 1;
  m.hat = '';
  m.hatColor = '';
}

/**
 * Puts a hat on a monkey: a new one bought with Sentences (the store always
 * sells a new one, Justin 2026-10-16), or with `key` the one from the
 * inventory, for free. The hat it wore goes into the inventory. Buying the
 * kind it already wears takes that off instead.
 */
export function wearHat(state: GameState, index: number, id: string, key?: string): boolean {
  const m = state.monkeys[index];
  if (!m || !hats.some((h) => h.id === id)) return false;
  if (m.hat === id && !key) {
    takeOffHat(state, m);
    return true;
  }
  const stored = key && state.stored.hats[key] ? key : undefined;
  if (key && !stored) return false;
  if (!stored && !unlocked(state, hats.find((h) => h.id === id)?.unlock)) return false;
  const cost = stored ? 0 : hatCost(state, id);
  if (state.sentences < cost) return false;
  state.sentences -= cost;
  if (stored) unstore(state.stored.hats, stored);
  takeOffHat(state, m);
  m.hat = id;
  m.hatColor = stored ? splitHatKey(stored).color : '';
  return true;
}

/**
 * Dyes a monkey's hat a colour (a hatColors id) for dyeCost(state) Sentences; '' washes
 * the dye out for free. It needs to be wearing a hat.
 */
export function dyeHat(state: GameState, index: number, color: string): boolean {
  const m = state.monkeys[index];
  if (!m || !m.hat || m.hatColor === color) return false;
  if (!color) {
    m.hatColor = '';
    return true;
  }
  if (!hatColors.some((c) => c.id === color) || state.sentences < dyeCost(state)) return false;
  state.sentences -= dyeCost(state);
  m.hatColor = color;
  state.stats.dyes++;
  return true;
}

/** How fast a monkey's energy lets it type: 1 when rested, down to 1 - maxSlowdown when worn out. */
export function energyFactor(energy: number): number {
  return 1 - energyRules.maxSlowdown * (1 - energy);
}

/** Whether a monkey can get to its desk: its department's room connects to the office entrance. */
export function canReachDesk(state: GameState, m: MonkeyState): boolean {
  const room = workRoom(state, m);
  return !room || connectedRooms(state).has(room.id);
}

/** A monkey's speed right now: tiredness slows it, a break leaves it refreshed, and on a break, at home (or locked out of its room) it doesn't type. */
export function currentSpeed(state: GameState, m: MonkeyState): number {
  if (!isTypist(m) || monkeyPhase(state, m).kind !== 'work' || !canReachDesk(state, m)) return 0;
  return monkeySpeed(state, m) * energyFactor(m.energy) * (m.refreshed > 0 ? 1 + refreshBoost(state, m) : 1);
}

const kindOf = (id: string) => (id === desk.id ? desk : furnitureKinds.find((k) => k.id === id));

/**
 * The rooms whose furniture a department enjoys: its own room, and its lounge
 * (the nearest break room, see loungeOf). None if its room can't be reached.
 */
export function enjoyedRooms(state: GameState, genre: Genre | undefined): Room[] {
  const room = departmentRoom(state, genre);
  if (!room || !connectedRooms(state).has(room.id)) return [];
  const lounge = loungeOf(state, room);
  return lounge ? [room, lounge] : [room];
}

/** Adds up one effect of the furniture a department enjoys. */
function furnitureSum(state: GameState, genre: Genre | undefined, effect: 'drain' | 'rest' | 'happiness'): number {
  const rooms = new Map(enjoyedRooms(state, genre).map((r) => [r.id, r.kind]));
  return state.furniture.reduce((n, f) => {
    const kind = rooms.get(f.room);
    return n + (kind && worksIn(f.kind, kind) ? (kindOf(f.kind)?.[effect] ?? 0) : 0);
  }, 0);
}

/** How much slower a department's monkeys tire, from the decor in its room and its lounge (0.1 = 10%), times feng shui's space factor. */
export function drainCut(state: GameState, genre: Genre | undefined): number {
  return Math.min(0.9, Math.min(energyRules.maxDrainCut, furnitureSum(state, genre, 'drain')) * spaceFactor(state, enjoyedRooms(state, genre)));
}

/** How much faster a department's breaks go, from the comforts in its room and its lounge (0.5 = 50%), with feng shui's space and variety. */
export function restBoost(state: GameState, genre: Genre | undefined): number {
  const rooms = enjoyedRooms(state, genre);
  return Math.min(energyRules.maxRestBoost, furnitureSum(state, genre, 'rest')) * spaceFactor(state, rooms) + varietyBonus(state, rooms);
}

/** A department's happiness from the furniture in its room and its lounge (capped, then with feng shui's space and variety): points x (1 + happiness), and its monkeys tire slower and rest faster. */
export function furnitureHappiness(state: GameState, genre: Genre | undefined): number {
  const rooms = enjoyedRooms(state, genre);
  return Math.min(energyRules.maxHappiness, furnitureSum(state, genre, 'happiness')) * spaceFactor(state, rooms) + varietyBonus(state, rooms);
}

/** A department's happiness: its furniture's, plus the whole office's feng shui (see fengshui.ts) and HR's. */
export function happiness(state: GameState, genre: Genre | undefined): number {
  return furnitureHappiness(state, genre) + chiHappiness(state) + hrHappiness(state);
}

/** A monkey's happiness: its department's, plus its own from petting. Happier monkeys tire slower and rest faster. */
export function monkeyHappiness(state: GameState, m: MonkeyState): number {
  return happiness(state, monkeyGenre(state, m)) + m.petHappiness + roomEffect(state, m, 'happiness');
}

/** Seconds of typing that drain a monkey, and of rest that refill it, with the office's furniture, its hat, trait and happiness (comforts refresh it instead, see refreshBoost). */
export function energyRates(state: GameState, m: MonkeyState): EnergyRates {
  const happy = 1 + monkeyHappiness(state, m);
  return {
    drainSeconds: (energyRules.drainSeconds * happy * statFactor(m, 'stamina')) / ((1 - drainCut(state, monkeyGenre(state, m))) * (1 - Math.min(0.9, wearing(m, 'drain'))) * (1 - Math.min(0.9, researchBonus(state, 'drain')))),
    breakSeconds: energyRules.breakSeconds / ((1 + wearing(m, 'rest')) * (1 + traitBonus(state, m, 'rest')) * (1 + researchBonus(state, 'rest')) * happy),
  };
}

export interface EnergyRates {
  drainSeconds: number;
  breakSeconds: number;
}

/**
 * Runs a typing monkey's workday for `seconds` from game clock `clock`: it
 * tires while it types (down to 0%, typing slower), rests on its breaks, goes
 * home after its shift and comes back rested, and is refreshed for a while
 * after each break (x (1 + refresh)). Returns the seconds of full-speed typing
 * that time was worth, exactly, however long it is.
 */
export function spendEnergy(m: MonkeyState, seconds: number, rates: EnergyRates = energyRules, clock = 0, refresh = 0): number {
  const drain = 1 / rates.drainSeconds;
  const rest = 1 / rates.breakSeconds;
  const k = energyRules.maxSlowdown;
  const perSecond = workday.minutesPerSecond;
  let worth = 0;
  for (let left = seconds; left > 1e-9; ) {
    const phase = shiftPhase(m.shift, clock);
    let t = Math.min(left, phase.minutesLeft / perSecond);
    if (phase.kind === 'work') {
      if (m.refreshed > 0) t = Math.min(t, m.refreshed);
      const boost = m.refreshed > 0 ? 1 + refresh : 1;
      const tiring = Math.min(t, m.energy / drain);
      const end = Math.max(0, m.energy - tiring * drain);
      worth += boost * (tiring * (1 - k) + k * tiring * ((m.energy + end) / 2) + (t - tiring) * (1 - k)); // energyFactor over the stretch
      m.energy = end;
      m.refreshed = Math.max(0, m.refreshed - t);
    } else if (phase.kind === 'break') {
      m.energy = Math.min(1, m.energy + t * rest);
      m.refreshed = 0;
      if (t >= phase.minutesLeft / perSecond - 1e-9) m.refreshed = workday.refreshMinutes / perSecond; // back to work refreshed
    } else {
      m.energy = 1; // home for the night
      m.refreshed = 0;
    }
    left -= t;
    clock += t * perSecond;
  }
  return worth;
}

/** Points bonus for finishing a scene, by its length. */
export function sceneBonus(sc: Scene): number {
  return milestones.scenePointsPerLine * sc.lines.length;
}

/** Typing speed bonus for finishing an act, by its length. */
export function actBonus(play: Play, act: number): number {
  return milestones.actSpeedPerLine * play.lines.filter((l) => l.act === act).length;
}

const samePin = (a: Pin, b: Pin) => a.play === b.play && a.index === b.index;

/** Pins or unpins a line you own. Returns false if it isn't owned or the pin limit is reached. */
/**
 * Where the player is working, for opening the script browser: the most
 * recent pin, else the first unwritten owned line of the play last written
 * in, else of the first play owned. Null before any script is owned.
 */
export function currentWork(state: GameState): Pin | null {
  const pin = state.pinned[state.pinned.length - 1];
  if (pin && plays.has(pin.play)) return { ...pin };
  const ids = [state.lastLine?.play, ...state.owned.map((k) => k.split(':')[0])];
  const play = ids.map((id) => (id ? plays.get(id) : undefined)).find((p) => p && p.lines.some((_, i) => ownsLine(state, p, i)));
  if (!play) return null;
  const done = new Set(state.completed[play.id] ?? []);
  const owned = play.lines.map((_, i) => i).filter((i) => ownsLine(state, play, i));
  return { play: play.id, index: owned.find((i) => !done.has(i)) ?? owned[0] };
}

/**
 * The first line of the next (dir 1) or previous (dir -1) owned scene from
 * a line, across plays in order, wrapping around. Null if nothing is owned.
 */
export function nextOwnedScene(state: GameState, playId: string, index: number, dir: 1 | -1): Pin | null {
  const all = [...plays.values()];
  const starts = all.flatMap((p, order) =>
    p.scenes.filter((sc) => ownsScene(state, p.id, sc)).map((sc) => ({ order, play: p.id, index: sc.lines[0] })),
  ).sort((a, b) => a.order - b.order || a.index - b.index);
  if (starts.length === 0) return null;
  const here = Math.max(0, all.findIndex((p) => p.id === playId));
  const play = plays.get(playId);
  const at = play && sceneOf(play, index) ? sceneOf(play, index)!.lines[0] : index;
  const cmp = (x: { order: number; index: number }) => x.order - here || x.index - at;
  const pick = dir > 0 ? starts.find((x) => cmp(x) > 0) ?? starts[0] : [...starts].reverse().find((x) => cmp(x) < 0) ?? starts[starts.length - 1];
  return { play: pick.play, index: pick.index };
}

/** The next (or previous) pinned line after a line, in play order then line order, wrapping around; null with no pins. */
export function nextPin(state: GameState, playId: string, index: number, dir: 1 | -1): Pin | null {
  const all = [...plays.values()];
  const order = (id: string) => all.findIndex((p) => p.id === id);
  const pins = [...state.pinned].sort((a, b) => order(a.play) - order(b.play) || a.index - b.index);
  if (pins.length === 0) return null;
  const cmp = (x: Pin) => order(x.play) - order(playId) || x.index - index;
  const pick = dir > 0 ? pins.find((x) => cmp(x) > 0) ?? pins[0] : [...pins].reverse().find((x) => cmp(x) < 0) ?? pins[pins.length - 1];
  return { play: pick.play, index: pick.index };
}

export function togglePin(state: GameState, playId: string, index: number): boolean {
  const play = plays.get(playId);
  if (!play || !ownsLine(state, play, index)) return false;
  const pin = { play: playId, index };
  const at = state.pinned.findIndex((p) => samePin(p, pin));
  if (at >= 0) {
    state.pinned.splice(at, 1);
    return true;
  }
  if (state.pinned.length >= maxPinnedLines) return false;
  state.pinned.push(pin);
  return true;
}

/** Unpins every line you pinned yourself; managers' lines stay pinned. Returns how many were unpinned. */
export function unpinPlayerLines(state: GameState): number {
  const managed = state.monkeys.flatMap((m) => (m.manager && m.target ? [m.target] : []));
  const before = state.pinned.length;
  state.pinned = state.pinned.filter((p) => managed.some((t) => samePin(p, t)));
  return before - state.pinned.length;
}

/** Letters a line needs that you don't own yet. */
/** True when you own every letter in `letters`. */
export function inReach(state: GameState, letters: string, genre?: Genre): boolean {
  for (const c of letters) if (!hasLetter(state, c, genre)) return false;
  return true;
}

export function missingLetters(state: GameState, letters: string, genre?: Genre): string[] {
  return [...new Set(letters)].filter((c) => !hasLetter(state, c, genre)).sort();
}

/** Whether monkeys can type a letter of a genre's text: one you own, or for a foreign text any letter of its alphabet (that department has them all). */
function hasLetter(state: GameState, c: string, genre?: Genre): boolean {
  return isForeign(genre) ? alphabet(state, genre).includes(c) : state.letters.includes(c) || greekLetters.includes(c);
}

/** The letters a department's monkeys type: the Greek capitals for Greek, your letters for the rest. */
export function lettersFor(state: GameState, genre: Genre | undefined): string[] {
  return alphabet(state, textGenre(state, genre));
}

/** The letters a genre's texts are typed in: the Greek capitals, the Latin texts' capitals, or your letters. */
function alphabet(state: GameState, genre: Genre | undefined): string[] {
  return genre === 'greek' || genre === 'latin' ? foreignLetters(state, genre) : state.letters; // a foreign alphabet comes a letter at a time (Justin, 2026-12-05)
}

/** The genre a department types now: the Greek department's language once it can type Latin too (see switchClassical), else its own. */
export function textGenre(state: GameState, department: Genre | undefined): Genre | undefined {
  const goal = department && plays.get(state.goal);
  return goal ? goal.genre : department;
}

/** The text the branch's Typing Department types (Justin, 2026-12-15): one goal at a time. */
export function goalText(state: GameState): Play | undefined {
  return plays.get(state.goal);
}

/** Whether every line of the goal is written (or there's none), so another text can be the goal. */
export function goalDone(state: GameState): boolean {
  const goal = goalText(state);
  return !goal || state.playsDone.includes(goal.id) || (state.completed[goal.id] ?? []).length >= goal.lines.length;
}

/** Why text `id` can't be made the goal ('' if it can): owned, not the goal already, and the goal is finished first. */
export function goalBlocker(state: GameState, id: string): string {
  const play = plays.get(id);
  if (!play) return 'no such text';
  if (state.goal === id) return 'already the goal';
  if (!play.scenes.every((sc) => ownsScene(state, id, sc))) return 'not owned';
  if (!goalDone(state)) return `finish ${goalText(state)!.title} first`;
  return '';
}

/** Makes text `id` the Typing Department's goal: its slots and its manager's line start over on the new text. */
export function setGoal(state: GameState, id: string): boolean {
  if (goalBlocker(state, id)) return false;
  state.goal = id;
  state.slots = state.slots.map((x) => ({ ...x, word: '', on: false }));
  for (const m of state.monkeys) if (m.manager && !isStaff(m)) m.target = null;
  announce(state, `The Typing Department turns to ${plays.get(id)!.title}.`);
  return true;
}

/** Unwritten lines of a play that you own, with every letter they need, shortest first. */
export function reachableLines(state: GameState, playId: string): number[] {
  const play = plays.get(playId);
  if (!play) return [];
  const done = new Set(state.completed[play.id] ?? []);
  return play.lines
    .map((line, i) => ({ line, i }))
    .filter(
      ({ line, i }) => !done.has(i) && ownsLine(state, play, i) && inReach(state, line.letters, play.genre),
    )
    .sort((a, b) => a.line.letters.length - b.line.letters.length || a.i - b.i)
    .map(({ i }) => i);
}

/** Owned lines of one genre by their letters, rebuilt when ownership changes. */
let ownedCache = new Map<string, { key: string; byLetters: Map<string, Pin[]>; words: string[] }>();

function ownedLines(state: GameState, department: Genre | undefined): { byLetters: Map<string, Pin[]>; words: string[] } {
  const genre = textGenre(state, department);
  const key = state.goal + '#' + state.owned.join('|');
  let entry = ownedCache.get(genre ?? '');
  if (entry?.key !== key) {
    const byLetters = new Map<string, Pin[]>();
    const words = new Set<string>();
    for (const play of plays.values()) {
      if (state.goal ? play.id !== state.goal : play.genre !== genre) continue; // only the goal is typed (Justin, 2026-12-15)
      for (const sc of play.scenes) {
        if (!ownsScene(state, play.id, sc)) continue;
        for (const index of sc.lines) {
          const line = play.lines[index];
          line.words.forEach((w) => words.add(w));
          const list = byLetters.get(line.letters) ?? [];
          list.push({ play: play.id, index });
          byLetters.set(line.letters, list);
        }
      }
    }
    entry = { key, byLetters, words: [...words] };
    ownedCache.set(genre ?? '', entry);
  }
  return entry;
}

/** A run of one letter, like AA, AAA or MM: never a word, though the word list has AA and MM. */
function isOneLetterRun(word: string): boolean {
  return /^(.)\1+$/.test(word);
}

/**
 * The dictionary for the player's current letters plus the words of a
 * department's owned scenes (which always count), rebuilt only when they change.
 */
export function dictionaryFor(state: GameState, department = departmentGenres(state)[0]): Dictionary {
  const genre = textGenre(state, department);
  let entry = cached.get(genre ?? '');
  // Checking the snapshots first skips building the key on almost every letter.
  const letters = lettersFor(state, genre); // a foreign text's alphabet grows a letter at a time
  if (entry && entry.key.includes(`|${state.goal}|`) && unchanged(entry.letters, letters) && unchanged(entry.owned, state.owned)) return entry.dict;
  const key = [...letters].sort().join('') + '|' + state.goal + '|' + state.owned.join('|');
  if (entry?.key !== key) {
    // A foreign text scores only its own words.
    const words = [...(isForeign(genre) ? [] : wordList), ...ownedLines(state, genre).words].filter((w) => !isOneLetterRun(w));
    entry = { key, dict: new Dictionary(words, letters), letters: snapshot(letters), owned: snapshot(state.owned) };
    cached.set(genre ?? '', entry);
  }
  entry.letters = snapshot(letters);
  entry.owned = snapshot(state.owned);
  return entry.dict;
}

function earn(state: GameState, amount: number): void {
  if (atNight) amount *= workday.nightReward;
  state.currency += amount;
  state.totalEarned += amount;
  state.rent.earned += amount;
}

/** Sets the player's first letter. Only allowed once, and only for a starting letter. */
export function chooseFirstLetter(state: GameState, letter: string): boolean {
  const l = letter.toUpperCase();
  if (state.letters.length > 0 || !startingLetters.includes(l)) return false;
  state.letters.push(l);
  return true;
}

let shortWordCache = { key: '', count: 0 };

/** Words of letterShop.shortWordLength letters or fewer that `letters` spell (one-letter runs like AA aside). */
export function shortWords(letters: readonly string[]): number {
  const key = [...letters].sort().join('');
  if (shortWordCache.key !== key) {
    const have = new Set(letters);
    const count = new Set(wordList.filter((w) => w.length <= letterShop.shortWordLength && !isOneLetterRun(w) && [...w].every((c) => have.has(c)))).size;
    shortWordCache = { key, count };
  }
  return shortWordCache.count;
}

/** Words owning these letters costs in all (letterShop): wordShare of their short words. */
export function lettersWorth(letters: readonly string[]): number {
  const { wordShare, earlyShare, earlyLetters, shareFall } = letterShop;
  const share = earlyShare + (wordShare - earlyShare) * Math.min(1, Math.max(0, (letters.length - earlyLetters) / shareFall));
  return Math.ceil(share * shortWords(letters));
}

/** Words spent on letters so far; a save from before Words prices counts its letters but the last as paid for. */
export function lettersSpent(state: GameState): number {
  return state.letterWords >= 0 ? state.letterWords : lettersWorth(state.letters.slice(0, -1));
}

/** Cost in Words of the next letter: what your letters are worth, less what you've paid (never below 0). */
export function letterCost(state: GameState): number {
  return Math.max(0, lettersWorth(state.letters) - lettersSpent(state));
}

/** Letters you own plus the ones saved to choose later (state.freeLetters). */
export function lettersHeld(state: GameState): number {
  return state.letters.length + state.freeLetters;
}

/** Whether you have the Words for your next letter. */
export function canAffordLetter(state: GameState): boolean {
  return state.words >= letterCost(state);
}

/**
 * Buys a letter key without choosing it yet: pays for it and saves it with the
 * free letters (state.freeLetters), to be chosen now or any time later. Not
 * while a saved letter waits: its price comes from the letters you own, so
 * choose those first.
 */
export function bankLetter(state: GameState): boolean {
  if (state.letters.length === 0 || state.freeLetters > 0 || lettersHeld(state) >= alphabetSize || !canAffordLetter(state)) return false;
  const cost = letterCost(state);
  state.letterWords = lettersSpent(state) + cost;
  state.words -= cost;
  state.freeLetters++;
  state.letterGiftFor = '';
  return true;
}

/** Buys a letter you don't own yet for points, or with `free` takes it for one of your free or saved letters (letterGifts, bankLetter). */
export function buyLetter(state: GameState, letter: string, free = false): boolean {
  const l = letter.toUpperCase();
  if (state.letters.length === 0 || !/^[A-Z]$/.test(l) || state.letters.includes(l)) return false;
  if (!free && !bankLetter(state)) return false;
  if (state.freeLetters <= 0) return false;
  state.freeLetters--;
  state.letters.push(l);
  return true;
}

/** Play lines written this game, in every play. */
export function linesWritten(state: GameState): number {
  return Object.values(state.completed).reduce((n, done) => n + done.length, 0);
}

/** Gives a free letter for each achievement in letterGifts unlocked and not yet rewarded; returns their ids. */
export function checkLetterGifts(state: GameState): string[] {
  const given = letterGifts.filter((id) => !state.letterGifts.includes(id) && state.achievements.includes(id));
  for (const id of given) {
    state.letterGifts.push(id);
    state.freeLetters++;
    state.letterGiftFor = `"${achievements.find((a) => a.id === id)?.name ?? id}"`;
  }
  // A foreign language's achievements give one of its letters (Justin, 2026-12-11).
  const foreign = Object.keys(foreignLetterGifts).filter((id) => !state.letterGifts.includes(id) && state.achievements.includes(id));
  for (const id of foreign) {
    const lang = foreignLetterGifts[id];
    state.letterGifts.push(id);
    if (unknownForeignLetters(state, lang).length <= (state.foreignFree[lang] ?? 0)) continue; // nothing left to choose
    state.foreignFree[lang] = (state.foreignFree[lang] ?? 0) + 1;
    state.letterGiftFor = `"${achievements.find((a) => a.id === id)?.name ?? id}"`;
  }
  return [...given, ...foreign];
}

/** Cost in points of a monkey when `bought` have been hired before it, in any department. */
export function monkeyCost(bought: number): number {
  return Math.ceil(monkeyShop.baseCost * Math.pow(monkeyShop.costGrowth, bought));
}

/** Monkeys hired so far for every department, staff and managers' chairs included. Free ones from acts don't count. */
export function hiresSoFar(state: GameState): number {
  return Object.values(state.monkeysBought).reduce((a, b) => a + b, 0) + state.researchersHired;
}

/**
 * Cost in points of the next monkey hired: the same for every department
 * (Justin, 2026-10-21), so `genre` doesn't change it. Only hires raise it.
 */
export function nextMonkeyCost(state: GameState, _genre?: Genre): number {
  return Math.ceil(monkeyCost(hiresSoFar(state)) * (1 - hrDiscount(state)));
}

/** The department a room belongs to: undefined for a break room. */
export function roomGenre(state: GameState, room: Room): Genre | undefined {
  if (room.kind !== 'department') return undefined;
  const open = departmentGenres(state);
  return open.find((g) => g === room.department) ?? (room.department === '' ? open[0] : undefined);
}

/** A department's room (before any department opens, the room you start in). */
export function departmentRoom(state: GameState, genre: Genre | undefined): Room | undefined {
  return state.office.find((r) => r.kind === 'department' && (roomGenre(state, r) === genre || (!genre && r.department === '')));
}

/** A department's manager's office, if it has one. */
export function officeOf(state: GameState, genre: Genre | undefined): Room | undefined {
  return genre ? state.office.find((r) => r.kind === 'office' && r.department === genre) : undefined;
}

/** Open departments that have a room but no manager's office yet. */
export function officelessDepartments(state: GameState): Genre[] {
  return departmentGenres(state).filter((g) => departmentRoom(state, g) && !officeOf(state, g));
}

/** Open departments that don't have a room yet. */
export function roomlessDepartments(state: GameState): Genre[] {
  return departmentGenres(state).filter((g) => !departmentRoom(state, g));
}

const hasCell = (room: Room, x: number, y: number) => room.cells.some(([cx, cy]) => cx === x && cy === y);
const readingOrder = (a: [number, number], b: [number, number]) => a[1] - b[1] || a[0] - b[0];

/** The smallest rectangle around a room's squares. */
export function roomBounds(room: Room): { minX: number; maxX: number; minY: number; maxY: number } {
  const xs = room.cells.map(([x]) => x);
  const ys = room.cells.map(([, y]) => y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

/** What a square holds: furniture (its index in state.furniture), free floor, or null if it's not in the room. */
export function cellAt(state: GameState, roomId: string, x: number, y: number): number | 'floor' | null {
  const room = state.office.find((r) => r.id === roomId);
  if (!room || !hasCell(room, x, y)) return null;
  const f = state.furniture.findIndex((p) => p.room === roomId && covers(p, x, y));
  return f >= 0 ? f : 'floor';
}

/** How many squares a kind of furniture takes, across and down. */
export function pieceSize(kind: string, turned = false): [number, number] {
  const [w, h] = (kind === desk.id ? desk : furnitureKinds.find((k) => k.id === kind))?.size ?? [1, 1];
  return turned ? [h, w] : [w, h];
}

/** The squares a piece of furniture stands on: its own square and, for bigger pieces, those right of and below it. */
export function footprint(f: Pick<Furniture, 'kind' | 'x' | 'y' | 'turned'>): [number, number][] {
  const [w, h] = pieceSize(f.kind, f.turned);
  const out: [number, number][] = [];
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) out.push([f.x + dx, f.y + dy]);
  return out;
}

const covers = (f: Furniture, x: number, y: number) => footprint(f).some(([px, py]) => px === x && py === y);

/**
 * Whether a kind of furniture may stand in a room: any piece in any room
 * (Justin, 2026-10-21), its effects working only where worksIn says; desks
 * stay where their monkeys sit.
 */
export function allowedIn(state: GameState, kind: string, roomId: string): boolean {
  const room = state.office.find((r) => r.id === roomId);
  if (!room || !kindOf(kind)) return false;
  return kind === desk.id || kind === managerDesk.id ? kindOf(kind)!.rooms.includes(room.kind) : true;
}

/** Whether a piece's effects work in a kind of room (furnitureKinds' rooms): decor where monkeys type, comforts in break rooms, and so on. Feng shui counts every piece wherever it stands. */
export function worksIn(kind: string, roomKind: Room['kind']): boolean {
  return !!kindOf(kind)?.rooms.includes(roomKind);
}

/** Whether a piece fits with its first square at x, y: a room it may stand in, every square in it and free (`ignore` is the piece being moved). */
export function fitsAt(state: GameState, roomId: string, kind: string, x: number, y: number, turned = false, ignore = -1): boolean {
  return allowedIn(state, kind, roomId) && footprint({ kind, x, y, turned }).every(([px, py]) => {
    const here = cellAt(state, roomId, px, py);
    return here === 'floor' || here === ignore;
  });
}

/** A room's free squares, in reading order. */
export function freeSquares(state: GameState, room: Room): [number, number][] {
  return [...room.cells].sort(readingOrder).filter(([x, y]) => cellAt(state, room.id, x, y) === 'floor');
}

/** The desks in a room, as indices into state.furniture. Monkeys of its department sit at them in order. */
export function roomDesks(state: GameState, room: Room): number[] {
  return state.furniture.flatMap((f, i) => (f.kind === desk.id && f.room === room.id ? [i] : []));
}

/**
 * The desk a monkey sits at, as an index into state.furniture: a manager at
 * the manager's desk in its office; everyone else at a desk in its
 * department's room, in the order they joined (a manager with no office after
 * the typists). Undefined if there's none for it.
 */
export function deskOf(state: GameState, index: number): number | undefined {
  const m = state.monkeys[index];
  if (!m) return undefined;
  // A staff department's manager keeps a desk in its room, among its workers' (see staffMembers).
  if (isResearcher(m) || isHR(m) || isMarketer(m) || isCodebreaker(m)) {
    const room = staffRoom(state, m.department);
    return room ? roomDesks(state, room)[staffMembers(state, m.department).indexOf(index)] : undefined;
  }
  if (isRecorder(m)) {
    const room = recordsRoom(state);
    return room ? roomDesks(state, room)[recorders(state).indexOf(index)] : undefined;
  }
  if (isClerk(m)) {
    const room = accountingRoom(state);
    return room ? roomDesks(state, room)[clerks(state).indexOf(index)] : undefined;
  }
  if (isBranchManager(m)) return undefined;
  if (isTemp(m)) {
    // A temp sits at an annex desk (Justin, 2027-01-01), in hire order.
    const annex = annexRoom(state);
    return annex ? roomDesks(state, annex)[annexTemps(state).indexOf(index)] : undefined;
  }
  const genre = monkeyGenre(state, m);
  const office = officeOf(state, genre);
  if (m.manager && office) {
    const f = state.furniture.findIndex((p) => p.room === office.id && p.kind === managerDesk.id);
    return f >= 0 ? f : undefined;
  }
  const room = departmentRoom(state, genre);
  if (!room) return undefined;
  const team = departmentMonkeys(state, genre).filter((i) => !(state.monkeys[i].manager && office) && !isTemp(state.monkeys[i]));
  const order = [...team.filter((i) => !state.monkeys[i].manager), ...team.filter((i) => state.monkeys[i].manager)];
  return roomDesks(state, room)[order.indexOf(index)];
}

/** Whether a department's room has a free square for another monkey's desk. */
export function hasDeskSpace(state: GameState, genre: Genre | undefined): boolean {
  const room = departmentRoom(state, genre);
  return !!room && freeSquares(state, room).length > 0;
}

/**
 * A room's free squares, best first for a new piece: out of the way of doors
 * (see squareRank), and for desks against a wall too, then in reading order.
 */
function bestSquares(state: GameState, room: Room, forDesk = false): [number, number][] {
  const inRoom = (x: number, y: number) => hasCell(room, x, y);
  const open = ([x, y]: [number, number]) => (forDesk && inRoom(x, y - 1) && inRoom(x + 1, y) && inRoom(x, y + 1) && inRoom(x - 1, y) ? 1 : 0);
  return freeSquares(state, room)
    .map((sq, i) => ({ sq, score: [squareRank(state, room, sq[0], sq[1]), open(sq), i] }))
    .sort((a, b) => a.score[0] - b.score[0] || a.score[1] - b.score[1] || a.score[2] - b.score[2])
    .map((x) => x.sq);
}

/** Stands a new desk on the best free square of a department's room (see bestSquares). */
function placeDesk(state: GameState, genre: Genre | undefined): void {
  const room = departmentRoom(state, genre);
  const square = room && bestSquares(state, room, true)[0];
  if (room && square) state.furniture.push({ kind: desk.id, room: room.id, x: square[0], y: square[1] });
}

/** Seats monkeys waiting for a desk, if there's only one department to choose. */
function seatWaiting(state: GameState): void {
  while (state.unassignedMonkeys > 0 && departmentsWithRoom(state).length <= 1 && assignMonkey(state));
}

/** Sentences for a new room (the R&D lab costs labCostFactor times as much, and comes with a researcher). */
export function roomCost(state: GameState, kind?: Room['kind']): number {
  return Math.ceil(officeRules.roomBaseCost * Math.pow(officeRules.roomCostGrowth, Math.max(0, state.office.length - 1)) * (kind === 'lab' ? research.labCostFactor : 1));
}

/**
 * Buys a room: for a department that has none, a break room, or a manager's
 * office for a department that has a room and no office (it comes with a
 * manager's desk, beside the department's room with a door between).
 */
export function buyRoom(state: GameState, kind: Room['kind'], genre?: Genre, at?: Square, rng: Rng = Math.random): boolean {
  const cost = roomCost(state, kind);
  const hire = roomHireCost(state, kind, genre);
  if (state.sentences < cost || state.currency < hire) return false;
  if (at && !roomFitsAt(state, kind, genre ?? '', newRoomCells(kind, at))) return false;
  if (kind === 'department' && (!genre || !roomlessDepartments(state).includes(genre))) return false;
  if (kind === 'office' && (!genre || !officelessDepartments(state).includes(genre))) return false;
  if (kind === 'lab' && !canBuildLab(state)) return false;
  if (kind === 'hr' && !canBuildHR(state)) return false;
  if (kind === 'marketing' && !canBuildMarketing(state)) return false;
  if (kind === 'codebreaking' && !canBuildCodebreaking(state)) return false;
  if (kind === 'library' && !canBuildLibrary(state)) return false;
  if (kind === 'records' && !canBuildRecords(state)) return false;
  if (kind === 'accounting' && !canBuildAccounting(state)) return false;
  if (kind === 'annex' && !canBuildAnnex(state)) return false;
  state.sentences -= cost;
  state.currency -= hire;
  if (kind === 'office') {
    const room = addRoom(state, kind, genre!, managerOffice.width, managerOffice.height, at);
    const square = bestSquares(state, room, true)[0];
    if (square) state.furniture.push({ kind: managerDesk.id, room: room.id, x: square[0], y: square[1] });
  } else addRoom(state, kind, genre ?? '', officeRules.newRoomWidth, officeRules.newRoomHeight, at);
  if (kind === 'lab') state.researchOpen = true; // building the lab opens R&D
  if (kind === 'annex') for (let k = 0; k < hr.annexDesks; k++) addAnnexDesk(state); // it comes with its first desks
  // Every new department comes with a free first monkey (Justin, 2026-11-27),
  // picked from a few applicants (takeApplicant); once per department.
  const post = kind === 'department' ? (genre ?? '') : roomPost[kind];
  if (post && !state.freeHires.includes(post)) {
    state.freeHires.push(post);
    state.monkeysBought[post] = (state.monkeysBought[post] ?? 0) + 1; // a hire, paid with the room
    giveHireLetter(state);
    state.applicants = newCandidates(state, hr.candidatesBase, rng);
    state.applicantsFor = post;
  }
  if (kind === 'library') {
    state.galleries = Math.max(1, state.galleries); // the first gallery comes with the room
    shelveBooks(state);
    unlockLatin(state);
  }
  seatWaiting(state);
  return true;
}

/**
 * Adds a w x h room where it fits best, with a door into each room of the
 * other kind it touches, and a hallway to the rest of the office if it still
 * needs one. Returns it.
 */
export function addRoom(state: GameState, kind: Room['kind'], department: string, width: number, height: number, at?: Square): Room {
  const id = `r${Math.max(0, ...state.office.map((r) => Number(r.id.slice(1)) || 0)) + 1}`;
  const [x0, y0] = at ?? placeRoom(state, width, height, kind, kind === 'office' ? departmentRoom(state, department as Genre) : undefined);
  const room: Room = { id, kind, department: kind === 'break' ? '' : department, cells: rectangle(width, height).map(([x, y]) => [x + x0, y + y0]) };
  state.office.push(room);
  doorToTouching(state, room);
  autoConnect(state);
  tidyDoors(state); // windows the new hallway now covers
  for (const r of state.office) addWindow(state, r);
  return room;
}

/** Where a new room of a kind goes if the player doesn't choose: see placeRoom (a manager's office goes beside its department's room). */
export function suggestRoomSpot(state: GameState, kind: Room['kind'], department: string): Square {
  const [w, h] = kind === 'office' ? [managerOffice.width, managerOffice.height] : [officeRules.newRoomWidth, officeRules.newRoomHeight];
  return placeRoom(state, w, h, kind, kind === 'office' ? departmentRoom(state, department as Genre) : undefined);
}

/** The squares a new room of a kind takes with its top-left corner at a square. */
export function newRoomCells(kind: Room['kind'], [x0, y0]: Square): Square[] {
  const [w, h] = kind === 'office' ? [managerOffice.width, managerOffice.height] : [officeRules.newRoomWidth, officeRules.newRoomHeight];
  return rectangle(w, h).map(([x, y]): Square => [x + x0, y + y0]);
}

const touches = (a: Square[], b: Square[]) => a.some(([x, y]) => b.some(([bx, by]) => Math.abs(bx - x) + Math.abs(by - y) === 1));

/**
 * Whether a room (new, or `id` moved) can stand on these squares: free floor
 * (see roomFits), and a manager's office beside its department's room.
 */
export function roomFitsAt(state: GameState, kind: Room['kind'], department: string, cells: Square[], id = ''): boolean {
  if (!roomFits(state, cells, { id, kind })) return false;
  if (kind === 'office') {
    const dept = departmentRoom(state, department as Genre);
    return !!dept && touches(cells, dept.cells);
  }
  const office = kind === 'department' ? officeOf(state, department as Genre) : undefined;
  return !office || touches(cells, office.cells);
}

/** Moves a room by dx, dy (with its furniture, windows and doors), if it can stand there (see roomFitsAt). */
export function moveRoomBy(state: GameState, id: string, dx: number, dy: number): boolean {
  const room = state.office.find((r) => r.id === id);
  if (!room || (dx === 0 && dy === 0)) return false;
  if (!roomFitsAt(state, room.kind, room.department, room.cells.map(([x, y]): Square => [x + dx, y + dy]), id)) return false;
  return moveRoom(state, room, dx, dy);
}

/** Points for the next square added to a room. */
export function squareCost(state: GameState): number {
  return Math.ceil(officeRules.squareBaseCost * Math.pow(officeRules.squareCostGrowth, state.squaresBought) * (1 - researchBonus(state, 'squares')));
}

/** The most squares a room of this kind can grow to (office.maxSquares). */
export function roomMaxSize(room: Pick<Room, 'kind'>): number {
  return officeRules.maxSquares[room.kind] ?? Infinity;
}

/** Whether a room is as big as it can grow (rooms already bigger, from old saves, stay as they are). */
export function roomFull(room: Room): boolean {
  return room.cells.length >= roomMaxSize(room);
}

/**
 * Squares a room could grow into, in reading order: next to it, empty (not a
 * hallway) and not touching another room of its kind. None once the room is
 * full (roomFull).
 */
export function expansionSquares(state: GameState, room: Room): [number, number][] {
  const out: [number, number][] = [];
  if (roomFull(room)) return out;
  for (const [x, y] of room.cells) {
    for (const [nx, ny] of [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]] as [number, number][]) {
      if (!hasCell(room, nx, ny) && !out.some(([ox, oy]) => ox === nx && oy === ny) && roomCanUse(state, nx, ny, room)) out.push([nx, ny]);
    }
  }
  return out.sort(readingOrder);
}

/** The square a room grows into when you don't choose: the one that keeps it most compact. */
export function bestExpansion(state: GameState, room: Room): [number, number] | undefined {
  const area = (cells: [number, number][]) => {
    const b = roomBounds({ ...room, cells });
    return (b.maxX - b.minX + 1) * (b.maxY - b.minY + 1);
  };
  const options = expansionSquares(state, room);
  if (options.length === 0) return undefined;
  return options.reduce((best, c) => (area([...room.cells, c]) < area([...room.cells, best]) ? c : best), options[0]);
}

/** Adds one square to a room: `square` if given (it must be next to the room), else the most compact one. */
export function expandRoom(state: GameState, roomId: string, square?: [number, number]): boolean {
  const room = state.office.find((r) => r.id === roomId);
  const cost = squareCost(state);
  if (!room || state.sentences < cost) return false;
  const target = square ?? bestExpansion(state, room);
  if (!target) return false;
  const [x, y] = target;
  if (!expansionSquares(state, room).some(([ex, ey]) => ex === x && ey === y)) return false;
  state.sentences -= cost;
  const touched = touchingRooms(state, room);
  room.cells.push([x, y]);
  room.bought = (room.bought ?? 0) + 1;
  state.squaresBought++;
  doorToTouching(state, room, touched); // a door into a room it has just grown against
  tidyDoors(state); // a window in the wall it grew through is gone
  addWindow(state, room);
  seatWaiting(state);
  return true;
}

/** Sentences back for selling a square: what the last square bought cost, so buying and selling it again come out even. */
export function squareRefund(state: GameState): number {
  return state.squaresBought > 0 ? Math.ceil(officeRules.squareBaseCost * Math.pow(officeRules.squareCostGrowth, state.squaresBought - 1) * (1 - researchBonus(state, 'squares'))) : 0;
}

/** Whether squares are all joined to each other, side by side. */
function joinedUp(cells: Square[]): boolean {
  if (cells.length === 0) return false;
  const left = new Set(cells.map(([x, y]) => `${x},${y}`));
  const queue: Square[] = [cells[0]];
  left.delete(`${cells[0][0]},${cells[0][1]}`);
  while (queue.length > 0) {
    const [x, y] = queue.pop()!;
    for (const [nx, ny] of [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]] as Square[]) {
      if (left.delete(`${nx},${ny}`)) queue.push([nx, ny]);
    }
  }
  return left.size === 0;
}

/**
 * Why a room's square can't be sold, or '' if it can: only squares bought onto
 * a room (room.bought) sell, so it never gets smaller than it came; the square
 * must be free floor, and the room must stay in one piece (and a manager's
 * office beside its department's room).
 */
export function sellSquareBlocker(state: GameState, roomId: string, x: number, y: number): string {
  const room = state.office.find((r) => r.id === roomId);
  const spot = room ? cellAt(state, room.id, x, y) : null;
  if (!room || spot === null) return 'That square is not part of the room.';
  if (!room.bought || state.squaresBought <= 0) return 'Only squares you bought onto a room sell: it keeps the size it came in.';
  const stays = state.furniture.find((f, i) => f.room === room.id && covers(f, x, y) && !canRemoveFurniture(state, i));
  if (stays) return `The ${stays.kind === safe.id ? 'safe' : 'desk'} there stays: move it off this square first.`;
  const cells = room.cells.filter(([cx, cy]) => cx !== x || cy !== y);
  if (!joinedUp(cells)) return 'That would cut the room in two.';
  if (room.kind === 'office') {
    const dept = departmentRoom(state, room.department as Genre);
    if (dept && !touches(cells, dept.cells)) return "A manager's office must stay beside its department's room.";
  }
  const office = room.kind === 'department' ? officeOf(state, room.department as Genre) : undefined;
  if (office && !touches(cells, office.cells)) return "The department's room must stay beside its manager's office.";
  return '';
}

/** Sells one square bought onto a room back for squareRefund (see sellSquareBlocker); the room keeps a way in. */
export function sellSquare(state: GameState, roomId: string, x: number, y: number): boolean {
  if (sellSquareBlocker(state, roomId, x, y)) return false;
  const room = state.office.find((r) => r.id === roomId)!;
  storeFurnitureIn(state, room.id, (f) => covers(f, x, y)); // what stood on it goes to the inventory
  state.sentences += squareRefund(state);
  room.cells = room.cells.filter(([cx, cy]) => cx !== x || cy !== y);
  room.bought = room.bought! - 1;
  if (room.bought === 0) delete room.bought;
  state.squaresBought--;
  tidyDoors(state); // doors and windows in its walls go with it
  autoConnect(state); // a new door or hallway if that was the way in
  tidyDoors(state);
  for (const r of state.office) addWindow(state, r);
  return true;
}

/** Puts the pieces in a room that match away in the inventory (see storeFurniture). */
function storeFurnitureIn(state: GameState, roomId: string, which: (f: Furniture) => boolean = () => true): void {
  for (let i = state.furniture.length - 1; i >= 0; i--) {
    if (state.furniture[i].room === roomId && which(state.furniture[i])) storeFurniture(state, i);
  }
}

/** Sentences back for selling a room: what the last room bought cost, plus every square bought onto it (see squareRefund). */
export function roomRefund(state: GameState, roomId: string): number {
  const room = state.office.find((r) => r.id === roomId);
  if (!room) return 0;
  let back = Math.ceil(officeRules.roomBaseCost * Math.pow(officeRules.roomCostGrowth, Math.max(0, state.office.length - 2)));
  for (let n = 1; n <= (room.bought ?? 0); n++) {
    back += Math.ceil(officeRules.squareBaseCost * Math.pow(officeRules.squareCostGrowth, state.squaresBought - n) * (1 - researchBonus(state, 'squares')));
  }
  return back;
}

/**
 * Why a room can't be sold, or '' if it can (Justin, 2026-11-27): a
 * department's room with no monkeys in its department, or a break room; not
 * your first room, nor a department's room that still has a manager's office
 * beside it. Desks and safes don't go to the inventory, so none may be in it.
 */
export function sellRoomBlocker(state: GameState, roomId: string): string {
  const room = state.office.find((r) => r.id === roomId);
  if (!room) return 'Put the cursor on a room to sell it.';
  if (room === state.office[0]) return 'Your first room stays: it is the way into the office.';
  if (room.kind !== 'department' && room.kind !== 'break') return "Only departments' rooms and break rooms can be sold.";
  if (room.kind === 'department') {
    const genre = roomGenre(state, room);
    if (state.monkeys.some((m) => { const g = monkeyGenre(state, m); return !!g && departmentRoom(state, g) === room; })) return 'Monkeys work here: move them to another department first ([d] on the roster).';
    if (officeOf(state, genre)) return "Its manager's office is beside it, so the department's room stays.";
  }
  const stays = state.furniture.find((f, i) => f.room === room.id && !canRemoveFurniture(state, i));
  if (stays) return `The ${stays.kind === safe.id ? 'safe' : 'desk'} in it stays: move it to another room first.`;
  return '';
}

/** Sells a room (see sellRoomBlocker) for roomRefund; its furniture goes to the inventory, and the rest of the office keeps a way in. */
export function sellRoom(state: GameState, roomId: string): boolean {
  if (sellRoomBlocker(state, roomId)) return false;
  const refund = roomRefund(state, roomId);
  const room = state.office.find((r) => r.id === roomId)!;
  storeFurnitureIn(state, room.id);
  state.squaresBought -= room.bought ?? 0;
  state.office = state.office.filter((r) => r !== room);
  state.sentences += refund;
  tidyDoors(state);
  autoConnect(state);
  tidyDoors(state);
  for (const r of state.office) addWindow(state, r);
  return true;
}

/** Where a new piece goes: the first spot it fits in a room of the kind it suits, else in any room it may stand in (turned if only that fits). */
export function furnitureSpot(state: GameState, kind = 'plant', roomKind?: Room['kind']): Omit<Furniture, 'kind'> | null {
  // Only rooms of roomKind when given; else rooms where it works first (decor in departments' rooms, comforts in break rooms), in the order of its rooms, then any other.
  const suits = kindOf(kind)?.rooms ?? [];
  const preferred: Room['kind'] = suits.length === 1 ? suits[0] : (kindOf(kind)?.drain ?? 0) > 0 ? 'department' : 'break';
  const order = roomKind ? [roomKind] : [preferred, ...suits];
  const rooms =
    kind === safe.id
      ? officesWithoutSafe(state)
      : [...new Set([...order.flatMap((k) => state.office.filter((r) => r.kind === k)), ...(roomKind ? [] : state.office)])];
  const [w, h] = pieceSize(kind);
  for (const room of rooms) {
    for (const [x, y] of bestSquares(state, room)) {
      if (fitsAt(state, room.id, kind, x, y)) return { room: room.id, x, y };
      if (w !== h && fitsAt(state, room.id, kind, x, y, true)) return { room: room.id, x, y, turned: true };
    }
  }
  return null;
}

/** The best free spot for a piece in one room, or null if it doesn't fit there (a safe only goes in a manager's office without one). */
export function furnitureSpotIn(state: GameState, kind: string, roomId: string): Omit<Furniture, 'kind'> | null {
  const room = state.office.find((r) => r.id === roomId);
  if (!room || (kind === safe.id && !officesWithoutSafe(state).includes(room))) return null;
  const [w, h] = pieceSize(kind);
  for (const [x, y] of bestSquares(state, room)) {
    if (fitsAt(state, room.id, kind, x, y)) return { room: room.id, x, y };
    if (w !== h && fitsAt(state, room.id, kind, x, y, true)) return { room: room.id, x, y, turned: true };
  }
  return null;
}

/** The kinds of furniture in the inventory that fit in a room, in shop order. */
export function storedFitting(state: GameState, roomId: string): string[] {
  return furnitureKinds.filter((k) => state.stored.furniture[k.id] && furnitureSpotIn(state, k.id, roomId)).map((k) => k.id);
}

/** Whether a piece of furniture hides the feng shui book, not yet read (it's in every bookshelf until then). */
export function hidesBook(state: GameState, index: number): boolean {
  return !state.fengShuiBook && state.furniture[index]?.kind === fengShui.hiddenIn;
}

/** Reads the feng shui book found in a piece: from then on chi counts, and the map shows it. */
export function readFengShuiBook(state: GameState, index: number): boolean {
  if (!hidesBook(state, index)) return false;
  state.fengShuiBook = true;
  return true;
}

/** Whether a piece of furniture hides the manager's book, not yet read (it's in every manager's desk until then). */
export function hidesManagerBook(state: GameState, index: number): boolean {
  return !state.managerBook && state.furniture[index]?.kind === managerBook.hiddenIn;
}

/** Reads the manager's book found in a piece: from then on every monkey's trait shows. */
export function readManagerBook(state: GameState, index: number): boolean {
  if (!hidesManagerBook(state, index)) return false;
  state.managerBook = true;
  return true;
}

/** Sentences for the next dye: dearer for every hat already dyed. */
export function dyeCost(state: GameState): number {
  return Math.ceil(dye.cost * Math.pow(dye.costGrowth, state.monkeys.filter((m) => m.hatColor).length));
}

/** Pieces of furniture owned that make every new one dearer: standing or stored, any kind but desks, managers' desks and safes (furniturePricing). */
export function furnitureCounted(state: GameState): number {
  const counts = (kind: string) => !furniturePricing.exempt.includes(kind);
  return state.furniture.filter((f) => counts(f.kind)).length + Object.entries(state.stored.furniture).reduce((n, [kind, c]) => n + (counts(kind) ? c : 0), 0);
}

/** Sentences for the next piece of a kind of furniture: dearer for each of its kind owned, and for every piece owned (furniturePricing). */
export function furnitureCost(state: GameState, kind: string): number {
  const k = furnitureKinds.find((f) => f.id === kind);
  if (!k) return Infinity;
  const total = furniturePricing.exempt.includes(kind) ? 1 : Math.pow(furniturePricing.perPiece, furnitureCounted(state));
  return Math.ceil(k.cost * Math.pow(k.costGrowth, furnitureOwned(state, kind)) * total);
}

/**
 * Buys a new piece of furniture at its price and stands it where it fits
 * (see furnitureSpot), in a room of roomKind if given. The store always sells
 * a new one (Justin, 2026-10-16); pieces in the inventory go back in with
 * placeStoredFurniture.
 */
export function buyFurniture(state: GameState, kind: string, roomKind?: Room['kind']): boolean {
  const cost = furnitureCost(state, kind);
  const spot = furnitureSpot(state, kind, roomKind);
  if (!spot || state.sentences < cost || !unlocked(state, furnitureKinds.find((k) => k.id === kind)?.unlock)) return false;
  state.sentences -= cost;
  state.furniture.push({ kind, ...spot });
  return true;
}

/** Takes a piece of furniture out of the inventory and stands it where it fits, for free. */
export function placeStoredFurniture(state: GameState, kind: string, roomId?: string): boolean {
  const spot = roomId ? furnitureSpotIn(state, kind, roomId) : furnitureSpot(state, kind);
  if (!state.stored.furniture[kind] || !spot) return false;
  unstore(state.stored.furniture, kind);
  state.furniture.push({ kind, ...spot });
  return true;
}

/** How many pieces of a kind the player owns: standing in the office and in the inventory. */
export function furnitureOwned(state: GameState, kind: string): number {
  return state.furniture.filter((f) => f.kind === kind).length + (state.stored.furniture[kind] ?? 0);
}

/**
 * Turns a piece bigger than one square a quarter turn (a 2 x 1 couch stands
 * 1 x 2). It doesn't check the floor: that happens when the piece is put
 * down (see moveFurniture). One-square pieces don't turn.
 */
export function rotateFurniture(state: GameState, index: number): boolean {
  const f = state.furniture[index];
  if (!f) return false;
  const [w, h] = pieceSize(f.kind);
  if (w === h) return false;
  if (f.turned) delete f.turned;
  else f.turned = true;
  return true;
}

/** Moves a piece of furniture so its first square is x, y, if all its squares are free floor of one room. Desks stay in their department's room. */
export function moveFurniture(state: GameState, index: number, roomId: string, x: number, y: number): boolean {
  const f = state.furniture[index];
  if (!f || !fitsAt(state, roomId, f.kind, x, y, f.turned, index) || ((f.kind === desk.id || f.kind === safe.id) && f.room !== roomId)) return false;
  Object.assign(f, { room: roomId, x, y });
  return true;
}

/**
 * Swaps two pieces of furniture (Justin, 2026-10-21: putting a held piece
 * down on another one): the first takes the second's spot and the second the
 * first's, each keeping which way it's turned. False, with nothing moved, if
 * either doesn't fit where the other stood. Desks and safes stay in their room.
 */
export function swapFurniture(state: GameState, a: number, b: number): boolean {
  const fa = state.furniture[a];
  const fb = state.furniture[b];
  if (!fa || !fb || a === b) return false;
  const stays = (f: Furniture, room: string) => (f.kind !== desk.id && f.kind !== safe.id) || f.room === room;
  if (!stays(fa, fb.room) || !stays(fb, fa.room)) return false;
  const newA = { kind: fa.kind, x: fb.x, y: fb.y, turned: fa.turned };
  const newB = { kind: fb.kind, x: fa.x, y: fa.y, turned: fb.turned };
  const free = (roomId: string, x: number, y: number, other: { kind: string; x: number; y: number; turned?: boolean }, otherRoom: string) => {
    const here = cellAt(state, roomId, x, y);
    if (here !== 'floor' && here !== a && here !== b) return false;
    return otherRoom !== roomId || !footprint(other).some(([ox, oy]) => ox === x && oy === y);
  };
  const fits = (roomId: string, p: typeof newA, other: typeof newA, otherRoom: string) =>
    allowedIn(state, p.kind, roomId) && footprint(p).every(([x, y]) => free(roomId, x, y, other, otherRoom));
  if (!fits(fb.room, newA, newB, fa.room) || !fits(fa.room, newB, newA, fb.room)) return false;
  const roomA = fa.room;
  Object.assign(fa, { room: fb.room, x: newA.x, y: newA.y });
  Object.assign(fb, { room: roomA, x: newB.x, y: newB.y });
  return true;
}

/**
 * Gives a save from before rooms an office: a room for each department, grown
 * until it fits its monkeys, each with a desk.
 */
export function furnishOffice(state: GameState): void {
  state.furniture = state.furniture.filter((f) => f.kind !== desk.id);
  const depts = state.departments.length > 0 ? state.departments : [''];
  state.office = depts.map((g, i) => ({
    id: `r${i + 1}`,
    kind: 'department' as const,
    department: g,
    cells: i === 0 ? rectangle(officeRules.starterWidth, officeRules.starterHeight) : rectangle(officeRules.newRoomWidth, officeRules.newRoomHeight),
  }));
  state.monkeys.forEach((m) => {
    const room = state.office.find((r) => r.department === m.department) ?? state.office[0];
    if (freeSquares(state, room).length === 0) room.cells.push(bestExpansion(state, room) ?? [Math.max(...room.cells.map(([x]) => x)) + 1, 0]);
    const [x, y] = freeSquares(state, room)[0];
    state.furniture.push({ kind: desk.id, room: room.id, x, y });
  });
}

/** Typing monkeys in a department's seats (managers and temps, who sit in the annex, not counted). */
export function departmentTypists(state: GameState, genre: Genre | undefined): number {
  return departmentMonkeys(state, genre).filter((i) => !state.monkeys[i].manager && !isTemp(state.monkeys[i])).length;
}

/** Whether a new monkey has somewhere to go: a department with room, or (before any department) the first room. */
export function canSeatMonkey(state: GameState): boolean {
  if (departmentGenres(state).length === 0) return departmentTypists(state, undefined) < departmentRules.maxTypists && hasDeskSpace(state, undefined);
  return departmentsWithRoom(state).length > 0;
}

/** Open departments with room for another typing monkey: a free typing place and a free square for its desk. */
export function departmentsWithRoom(state: GameState): Genre[] {
  return departmentGenres(state).filter((g) => departmentTypists(state, g) < departmentRules.maxTypists && hasDeskSpace(state, g));
}

/**
 * Where a new monkey goes: `genre` if it has room; with no genre given, the
 * only department with room. Null if that's not possible (full, or a choice
 * the player has to make, or no square for a desk). Before any department is open, '' (no department).
 */
function placeFor(state: GameState, genre?: Genre): string | null {
  const rooms = departmentsWithRoom(state);
  if (departmentGenres(state).length === 0) return departmentTypists(state, undefined) < departmentRules.maxTypists && hasDeskSpace(state, undefined) ? '' : null;
  if (genre) return rooms.includes(genre) ? genre : null;
  return rooms.length === 1 ? rooms[0] : null;
}

/**
 * Buys a monkey with points for a department. The department can be left out
 * when only one has room; the player chooses otherwise.
 */
export function buyMonkey(state: GameState, genre?: Genre, from?: number): boolean {
  const dept = placeFor(state, genre);
  if (dept === null || !hiringOpen(state)) return false;
  const cost = hirePrice(state, nextMonkeyCost(state, (dept || undefined) as Genre | undefined), 'typing', from);
  if (state.letters.length === 0 || state.currency < cost) return false;
  state.currency -= cost;
  state.monkeysBought[dept] = (state.monkeysBought[dept] ?? 0) + 1;
  addMonkey(state, { ...takeCandidate(state, from), department: dept });
  placeDesk(state, (dept || undefined) as Genre | undefined);
  return true;
}

/** Puts an earned monkey that's waiting for a department to work. */
export function assignMonkey(state: GameState, genre?: Genre): boolean {
  const dept = placeFor(state, genre);
  if (state.unassignedMonkeys === 0 || dept === null) return false;
  state.unassignedMonkeys--;
  addMonkey(state, { department: dept });
  placeDesk(state, (dept || undefined) as Genre | undefined);
  return true;
}

/** Display name of a monkey: its given name, or M-<number>. */
export function monkeyName(state: GameState, index: number): string {
  const m = state.monkeys[index];
  return m?.name || `M-${m?.number || index + 1}`;
}

/** Adds a new monkey with the next M-number (one past the highest, so nobody else's changes when a monkey leaves). */
export function addMonkey(state: GameState, fields: Partial<MonkeyState>): MonkeyState {
  const number = Math.max(0, ...state.monkeys.map((m, i) => m.number || i + 1)) + 1;
  const m = { ...createMonkey(), name: monkeyNameFor(number, state.monkeys.map((o) => o.name)), ...fields, number };
  state.monkeys.push(m);
  return m;
}

/**
 * Names monkey `index`. Letters, digits, spaces, - and ' only, up to maxMonkeyNameLength;
 * an empty name goes back to M-<number>. Returns false if the name isn't allowed.
 */
export function renameMonkey(state: GameState, index: number, name: string): boolean {
  const m = state.monkeys[index];
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!m || clean.length > maxMonkeyNameLength || !/^[A-Za-z0-9 '-]*$/.test(clean)) return false;
  if (!clean) {
    // An empty name gives the monkey a famous name again.
    const others = state.monkeys.filter((o) => o !== m).map((o) => o.name);
    m.name = monkeyNameFor(m.number, others);
    return true;
  }
  if (clean !== m.name) state.stats.renamed++;
  m.name = clean;
  return true;
}

/** Cost in Sentences of a monkey's next training course, after `taken` courses. */
export function trainingCost(taken: number): number {
  return Math.ceil(training.baseCost * Math.pow(training.costGrowth, taken));
}

export function comboCap(state: GameState): number {
  return combo.maxMultiplier + researchBonus(state, 'combo');
}

/** Where a monkey's chains start their combo: x1 plus a step per training course it has taken. */
export function comboStart(m: MonkeyState, courses = m.training): number {
  return Math.round((1 + combo.step * courses) * 10) / 10;
}

/** Whether monkey `i` can take another training course: a typist (not a temp) whose chains don't start at the cap yet. */
export function canTrain(state: GameState, i: number): boolean {
  const m = state.monkeys[i];
  return !!m && isTypist(m) && !isTemp(m) && comboStart(m) < comboCap(state);
}

/** Sends monkey `i` on a training course for Sentences: its chains start one combo step higher (Justin, 2026-12-04). */
export function buyTraining(state: GameState, i: number): boolean {
  const m = state.monkeys[i];
  if (!canTrain(state, i) || state.sentences < trainingCost(m.training)) return false;
  state.sentences -= trainingCost(m.training);
  m.training++;
  return true;
}

function lineLength(m: MonkeyState): number {
  return m.line.reduce((n, s) => n + s.text.length, 0) + m.pending.length;
}

let lineLimit = lineWidth;

/** How many letters a monkey's line holds before it starts over: a front end sets this to fit its screen. */
export function setLineWidth(letters: number): void {
  lineLimit = Math.max(10, Math.floor(letters) || lineWidth);
}

function addToLine(m: MonkeyState, segment: Segment): void {
  if (lineLength(m) + segment.text.length > lineLimit) m.line = [];
  m.line.push(segment);
}

/** Typewriter keys are open once R&D finishes the first key pack (Justin, 2026-12-04), or you own a key (older saves). */
export function keysUnlocked(state: GameState): boolean {
  return state.keys.length > 0 || state.researched.includes('keys-1');
}

/** How many times a word must be spelled before a word-key pack can give it. */
export function wordKeySpellsNeeded(_state: GameState): number {
  return typewriterKeys.wordSpellsToUnlock;
}

/** Words spelled often enough to come in a word-key pack, most spelled first, not owned yet. */
export function unlockedWordKeys(state: GameState): string[] {
  const needed = wordKeySpellsNeeded(state);
  return Object.entries(state.stats.words)
    .filter(([w, n]) => n >= needed && w.length >= typewriterKeys.wordMinLength && !state.keys.includes(w) && [...w].every((c) => state.letters.includes(c)))
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([w]) => w);
}

/** The keys a finished key pack gives: its combinations, or your most-spelled words. Returns them. */
export function giveKeyPack(state: GameState, pack: number): string[] {
  const keys = pack > 0 ? (typewriterKeys.comboPacks[pack - 1] ?? []).filter((k) => !state.keys.includes(k)) : unlockedWordKeys(state).slice(0, typewriterKeys.wordPack);
  state.keys.push(...keys);
  if (keys.length > 0) {
    state.keyNote = keys.join(' '); // a popup says so (Justin, 2026-12-04: keys must be noticed)
    announce(state, `New typewriter keys: ${keys.join(' ')}.`);
  }
  return keys;
}

/** Keys a monkey can press: those whose letters you all own. */
export function usableKeys(state: GameState): string[] {
  return state.keys.filter((k) => [...k].every((c) => state.letters.includes(c)));
}

/** Everything a monkey can hit, with weights: your letters and your keys (a Greek department's monkeys: the Greek capitals). */
export function keyboard(state: GameState, genre?: Genre): { text: string; weight: number }[] {
  if (isForeign(textGenre(state, genre))) return lettersFor(state, genre).map((l) => ({ text: l, weight: 1 }));
  return [
    ...state.letters.map((l) => ({ text: l, weight: 1 })),
    ...usableKeys(state).map((k) => ({ text: k, weight: 1 })),
  ];
}

function pressKey(state: GameState, rng: Rng, genre?: Genre): string {
  const keys = keyboard(state, genre);
  let r = rng() * keys.reduce((n, k) => n + k.weight, 0);
  for (const k of keys) {
    r -= k.weight;
    if (r < 0) return k.text;
  }
  return keys[keys.length - 1].text;
}

/**
 * Word slots belong to managers (Justin, 2026-12-02: "unlock this feature when
 * a manager is assigned to a typing department. upgrading the manager will
 * have different options, including unlocking word slots for that manager"):
 * a department has slots only once its manager is given one, and its manager
 * fills them. Whether any department has a slot.
 */
export function slotsUnlocked(state: GameState): boolean {
  return state.slots.length > 0;
}

/** What a department's next word slot cost in Lines before slots came with Manager levels (old saves' refunds), given how many it had. */
export function slotCost(owned: number): number {
  return Math.ceil(wordSlots.baseCost * Math.pow(wordSlots.costGrowth, owned));
}

/** The genre of the department a slot belongs to. */
export function slotGenre(state: GameState, slot: WordSlot): Genre | undefined {
  const open = departmentGenres(state);
  return open.find((g) => g === slot.department) ?? open[0];
}

/** Indices (into state.slots) of a department's slots, by position. */
export function departmentSlots(state: GameState, genre: Genre | undefined): number[] {
  return state.slots
    .map((x, i) => ({ x, i }))
    .filter(({ x }) => slotGenre(state, x) === genre)
    .sort((a, b) => a.x.position - b.x.position)
    .map(({ i }) => i);
}

/** Gives a department one more word slot, at the first free position (its manager's levels bring them, see slotsAtLevel). It starts on, with no word set. */
export function addSlot(state: GameState, genre = departmentGenres(state)[0]): boolean {
  const mine = departmentSlots(state, genre).map((i) => state.slots[i]);
  if (mine.length >= wordSlots.maxSlots) return false;
  let position = 1;
  while (mine.some((x) => x.position === position)) position++;
  state.slots.push({ department: genre ?? '', position, word: '', on: true });
  return true;
}

/** Sets a slot's word. It must be a word you can spell with your letters. Free, any time. */
export function setSlotWord(state: GameState, slot: number, word: string): boolean {
  const s = state.slots[slot];
  const w = word.toUpperCase();
  if (!s || !dictionaryFor(state, slotGenre(state, s)).isWord(w)) return false;
  s.word = w;
  return true;
}

export function toggleSlot(state: GameState, slot: number): boolean {
  const s = state.slots[slot];
  if (!s) return false;
  s.on = !s.on;
  return true;
}

/** Moves a slot to another position, skipping positions other slots hold. */
export function moveSlot(state: GameState, slot: number, delta: 1 | -1): boolean {
  const s = state.slots[slot];
  if (!s) return false;
  const mine = departmentSlots(state, slotGenre(state, s)).map((i) => state.slots[i]);
  let p = s.position + delta;
  while (p >= 1 && mine.some((x) => x !== s && x.position === p)) p += delta;
  if (p < 1 || p > wordSlots.maxSlots + mine.length) return false;
  s.position = p;
  return true;
}

/**
 * The slot due for this monkey's next word, if any. Slots apply at a word
 * break; if the letters waiting are already a word, they count as the
 * previous word so the slot can follow them. Letters waiting that aren't a
 * word yet don't hold a slot up: the monkey drops them and types the slot's
 * word (with many letters and keys there's nearly always something waiting,
 * so otherwise slots would hardly ever apply).
 */
function dueSlot(state: GameState, m: MonkeyState, dict: Dictionary): string {
  const ready = m.pending !== '' && dict.isWord(m.pending) ? 1 : 0;
  const genre = monkeyGenre(state, m);
  const s = state.slots.find(
    (x) => x.on && x.word && x.position === m.chainLength + ready + 1 && slotGenre(state, x) === genre,
  );
  return s && dict.isWord(s.word) ? s.word : '';
}

/**
 * One monkey presses one key. If a word slot is due, it types the slot's word
 * as a finished word (it can't run into the next letters); otherwise it
 * presses a random key (usually a letter, or a combination or word key).
 */
/** Points paid for words (not line bonuses) since the module loaded; tick() uses the difference. */
let wordEarnings = 0;
/** How far back state.bananaRate looks, roughly, in seconds. */
const bananaRateSeconds = 600;

export function typeLetter(state: GameState, index: number, rng: Rng = Math.random): void {
  const m = state.monkeys[index];
  if (!m || !isTypist(m)) return;
  typeAs(state, m, rng);
}

/** Someone at a typewriter (a monkey, or the player before the first hire) presses one key. */
function typeAs(state: GameState, m: MonkeyState, rng: Rng): void {
  if (state.letters.length === 0) return;
  const genre = monkeyGenre(state, m);
  const dict = dictionaryFor(state, genre);
  const events: ReadEvent[] = [];
  const slot = dueSlot(state, m, dict);
  if (slot) {
    if (m.pending && dict.isWord(m.pending)) events.push({ kind: 'word', text: m.pending });
    events.push({ kind: 'word', text: slot });
    m.pending = '';
  } else {
    for (const letter of pressKey(state, rng, genre)) {
      state.stats.letters[letter] = (state.stats.letters[letter] ?? 0) + 1;
      m.week.letters++;
      m.pending = readLetter(dict, m.pending, letter, events);
    }
  }
  for (const e of events) {
    if (e.kind === 'word') {
      const paid = scoreInChain(state, m, e.text) * pointsMultiplier(state, m) * managerMultiplier(state, m) * (1 + wearing(m, 'points'));
      earn(state, paid);
      wordEarnings += paid;
      m.week.words++;
      m.week.earned += paid;
      state.wordsTyped++;
      state.lastWord = e.text;
      state.lastWordPoints = paid;
      noteLately(state, 'word', [e.text]);
      countWord(state, m, e.text, paid, !!slot && e.text === slot);
      checkPlayLines(state, m);
    } else {
      endChain(state, m);
      m.chainWords = [];
      m.chainPoints = 0;
      m.chainRecent = [];
      m.chainLength = 0;
      m.chainCounted = 0;
      m.chainAll = [];
    }
    addToLine(m, { text: e.text, scored: e.kind === 'word' });
  }
}

/** Whether the player is still alone at the typewriter: no monkey hired yet (see `opening`). */
export function playerTyping(state: GameState): boolean {
  return !!state.player && state.monkeys.length === 0;
}

/**
 * The player presses their key (by hand with [h], or at the slowest pace on
 * its own): it types like a monkey's. Enough presses bring the newspaper.
 */
export function playerPress(state: GameState, rng: Rng = Math.random): boolean {
  if (!state.player || !playerTyping(state)) return false;
  typeAs(state, state.player, rng);
  state.playerPresses++;
  deliverNewspaper(state, rng);
  return true;
}

/** After opening.newspaperAfter presses, the classified section comes with opening.applicants monkeys, each a name and a blurb. */
export function deliverNewspaper(state: GameState, rng: Rng = Math.random): boolean {
  if (!playerTyping(state) || state.newspaper.length > 0 || state.playerPresses < opening.newspaperAfter) return false;
  const draw = (list: string[], n: number) => {
    const left = [...list];
    return Array.from({ length: Math.min(n, left.length) }, () => left.splice(Math.min(left.length - 1, Math.floor(rng() * left.length)), 1)[0]);
  };
  const names = draw(monkeyNames.filter((x) => x.length <= maxMonkeyNameLength), opening.applicants);
  const blurbs = draw(opening.blurbs, opening.applicants);
  state.newspaper = Array.from({ length: opening.applicants }, (_, i) => ({ name: names[i] ?? '', blurb: blurbs[i] ?? '' }));
  state.newspaperNote = true;
  return state.newspaper.length > 0;
}

/** The plays a manuscript can bring: the shortest of each Shakespeare genre. */
export function manuscriptPlays(): Play[] {
  return playGenres.flatMap((g) => availablePlays().filter((p) => p.genre === g).sort((a, b) => a.lines.length - b.lines.length || a.id.localeCompare(b.id)).slice(0, 1));
}

/**
 * Once a monkey works here, you own opening.manuscriptLetters letters and a
 * monkey has had opening.manuscriptSkill typing upgrades, a manuscript of a
 * random starter play comes through the mail slot: the first department
 * opens for its genre and owns it. Only before any department or script.
 */
export function deliverManuscript(state: GameState, rng: Rng = Math.random): boolean {
  if (playerTyping(state) || state.departments.length > 0 || state.owned.length > 0) return false;
  if (state.letters.length < opening.manuscriptLetters || !state.monkeys.some((m) => m.skill >= opening.manuscriptSkill)) return false;
  const choices = manuscriptPlays();
  const play = choices[Math.min(choices.length - 1, Math.floor(rng() * choices.length))];
  if (!play || !openDepartment(state, play.genre)) return false;
  state.owned.push(play.id);
  state.completed[play.id] ??= [];
  state.goal = play.id;
  state.manuscript = play.id;
  state.manuscriptNote = true;
  announce(state, `A manuscript came through the mail slot: ${play.title}. [p] to read it.`);
  return true;
}

/** Hires applicant `i` from the newspaper: the first monkey, at the first desk and typewriter, its stats unseen. */
export function hireApplicant(state: GameState, i: number): boolean {
  const a = state.newspaper[i];
  if (!a || !playerTyping(state)) return false;
  state.monkeys.push({ ...createMonkey(), number: 1, name: a.name });
  state.player = null;
  state.newspaper = [];
  return true;
}

/** Sentences a chain of `counted` long-enough words pays when it ends. */
export function chainSentences(counted: number): number {
  return counted < sentenceRules.chainWords ? 0 : 1 + Math.floor((counted - sentenceRules.chainWords) / sentenceRules.extraEvery);
}

/** Whether a chain's words spell every letter you own, once you own pangram.minLetters (the Pangram achievement). */
export function isPangram(state: GameState, words: readonly string[]): boolean {
  if (state.letters.length < pangram.minLetters) return false;
  const seen = new Set(words.join(''));
  return state.letters.every((l) => seen.has(l));
}

/** A chain just broke: a long one pays Sentences. */
function endChain(state: GameState, m: MonkeyState): void {
  if (isPangram(state, m.chainAll)) state.stats.pangrams++;
  const n0 = chainSentences(m.chainCounted);
  const found = n0 > 0 || recordsRoom(state) ? sentencesIn(m.chainAll) : [];
  recordChain(state, m.chainAll, found);
  const boss = n0 > 0 ? managerOf(state, monkeyGenre(state, m)) : undefined;
  if (boss) boss.sentenceStreak = Math.max(0, boss.sentenceStreak + (found.length > 0 ? managers.sentenceGood : -managers.sentenceBad));
  const n = n0 * (boss && !atNight ? sentenceMultiplier(boss) : 1);
  state.sentences += n;
  state.stats.chainSentences += n;
  if (n === 0) return;
  state.stats.sentencesWritten++;
  if (m.chainAll.length > state.stats.longestSentence.length) state.stats.longestSentence = [...m.chainAll];
  noteLately(state, 'sentence', m.chainAll);
}

/**
 * Keeps the LATELY feed: the newest sentence, and the longest word and
 * sentence of the last lately.windowSeconds of typing (an older one gives
 * way to whatever comes next).
 */
export function noteLately(state: GameState, kind: 'word' | 'sentence', words: string[]): void {
  const now = state.stats.secondsTyping;
  const l = state.lately;
  const stale = (at: number) => now - at > lately.windowSeconds;
  if (kind === 'word') {
    if (words[0].length > l.longWord.length || stale(l.longWordAt)) Object.assign(l, { longWord: words[0], longWordAt: now });
    return;
  }
  const kept = words.slice(0, lately.maxSentenceWords);
  l.lastSentence = kept;
  if (words.length > l.longSentence.length || stale(l.longSentenceAt)) Object.assign(l, { longSentence: kept, longSentenceAt: now });
}

/** Records a scored word in the statistics. Slot words count their letters as typed here. */
function countWord(state: GameState, m: MonkeyState, word: string, paid: number, fromSlot: boolean): void {
  const st = state.stats;
  if (fromSlot) for (const l of word) st.letters[l] = (st.letters[l] ?? 0) + 1;
  if ((st.words[word] ?? 0) + 1 === letterShop.spellsPerWord) state.words++; // a Word once a word has been spelled spellsPerWord times
  st.words[word] = (st.words[word] ?? 0) + 1;
  if (word.length > st.longestWord.length) st.longestWord = word;
  noteRecentWord(state, word);
  if (paid > st.bestWordPoints) {
    st.bestWord = word;
    st.bestWordPoints = paid;
  }
  st.longestChain = Math.max(st.longestChain, m.chainLength);
  if (word.length >= sentenceRules.wordMinLength) m.chainCounted++;
}

/** The combo multiplier: the starting combo plus a step per word in the chain, up to the cap. */
export function comboMultiplier(state: GameState, m: MonkeyState): number {
  return Math.min(comboCap(state) + wearing(m, 'combo'), Math.round((comboStart(m) + combo.step * m.chainWords.length) * 10) / 10);
}

/**
 * Adds a word to the monkey's chain and returns what it pays: whatever
 * brings the chain's total up to (sum of its word points) x multiplier.
 * One-letter words join the chain but don't raise the multiplier.
 */
function scoreInChain(state: GameState, m: MonkeyState, word: string): number {
  const before = m.chainPoints * comboMultiplier(state, m);
  if (word.length >= combo.minWordLength && m.chainWords.length < 1000) m.chainWords.push(word);
  m.chainPoints += wordPoints(word);
  m.chainLength++;
  m.chainRecent.push(word);
  if (m.chainAll.length < sentenceRules.maxRecordWords) m.chainAll.push(word);
  let kept = m.chainRecent.reduce((n, w) => n + w.length, 0);
  while (m.chainRecent.length > 1 && kept - m.chainRecent[0].length >= longestLine) {
    kept -= m.chainRecent.shift()!.length;
  }
  return m.chainPoints * comboMultiplier(state, m) - before;
}

/**
 * After a word lands, checks whether the chain now ends with a line of the
 * play. Lines match on letters, starting and ending at word breaks, so the
 * exact split into words doesn't matter.
 */
function checkPlayLines(state: GameState, m: MonkeyState): void {
  const { byLetters } = ownedLines(state, monkeyGenre(state, m));
  if (byLetters.size === 0) return;
  let letters = '';
  for (let k = m.chainRecent.length - 1; k >= 0; k--) {
    letters = m.chainRecent[k] + letters;
    const matches = byLetters.get(letters);
    if (matches) typedLine(state, matches, m);
  }
}

/**
 * Rewards typing a line: a Sentence every time; a Line and a bonus the first
 * time. Identical lines (in any owned scene) are written one per typing.
 */
function typedLine(state: GameState, matches: Pin[], m: MonkeyState): void {
  const fresh = matches.find((p) => !(state.completed[p.play] ?? []).includes(p.index));
  const pick = fresh ?? matches[0];
  const play = plays.get(pick.play)!;
  const line = play.lines[pick.index];
  const verse = play.genre === 'sonnet';
  const sentence = !verse && line.words.length >= lineRewards.sentenceMinWords;
  if (sentence) state.sentences++;
  state.stats.linesTyped++;
  const longest = state.stats.longestLine;
  const longestLetters = longest ? (plays.get(longest.play)?.lines[longest.index]?.letters.length ?? 0) : 0;
  if (line.letters.length > longestLetters) state.stats.longestLine = { play: play.id, index: pick.index };
  let points = 0;
  if (fresh) {
    (state.completed[play.id] ??= []).push(fresh.index);
    state.lines += verse ? sonnetRewards.linesPerLine : 1;
    points = line.points * line.words.length ** (verse ? 1 : 2) * lineRewards.pointsScale * pointsMultiplier(state, m) * managerMultiplier(state, m) * (1 + wearing(m, 'points'));
    earn(state, points);
    m.week.lines++;
    m.week.earned += points;
    state.stats.bestLinePoints = Math.max(state.stats.bestLinePoints, points);
  }
  state.lastLine = { play: play.id, index: pick.index, firstTime: !!fresh, points, sentence };
  if (fresh) {
    checkMilestones(state, play, fresh.index);
    if (state.monkeys.some((x) => x.manager)) manage(state); // managers move on right away
  }
}

/**
 * After a new line, rewards its scene, act and play if they're now fully
 * written. Bonuses depend only on what was finished, never on how it was bought.
 */
function checkMilestones(state: GameState, play: Play, index: number): void {
  const done = new Set(state.completed[play.id] ?? []);
  const finished = (sc: Scene) => sc.lines.every((i) => done.has(i));
  const sc = sceneOf(play, index);
  if (!sc || !finished(sc)) return;
  const { act, scene } = sc;
  const sceneKey = `${play.id}:${sc.key}`;
  if (play.genre === 'sonnet') {
    if (state.scenesDone.includes(sceneKey)) return;
    state.scenesDone.push(sceneKey);
    const lines = sc.lines.length * sonnetRewards.linesPerSonnetLine;
    state.lines += lines;
    state.lastMilestone = { kind: 'sonnet', play: play.id, act, scene, sentences: 0, bonus: lines };
    if (play.scenes.every(finished)) {
      state.playsDone.push(play.id);
      state.lastMilestone = { kind: 'play', play: play.id, act: 0, scene: 0, sentences: 0, bonus: 0 };
    }
    return;
  }
  if (!state.scenesDone.includes(sceneKey)) {
    state.scenesDone.push(sceneKey);
    const sentences = Math.max(1, Math.round(sc.lines.length * milestones.sceneSentencesPerLine));
    const bonus = sceneBonus(sc);
    state.sentences += sentences;
    state.pointsBonus += bonus;
    state.lastMilestone = { kind: 'scene', play: play.id, act, scene, sentences, bonus };
  }
  if (!play.scenes.filter((x) => x.act === act).every(finished)) return;
  const actKey = `${play.id}:${act}`;
  if (!state.actsDone.includes(actKey)) {
    state.actsDone.push(actKey);
    const bonus = actBonus(play, act);
    state.speedBonus += bonus;
    // Free monkeys start work at once if only one department has room; otherwise they wait for the player to pick.
    for (let k = 0; k < milestones.actFreeMonkeys; k++) {
      state.unassignedMonkeys++;
      if (departmentsWithRoom(state).length <= 1) assignMonkey(state);
    }
    state.lastMilestone = { kind: 'act', play: play.id, act, scene: 0, sentences: 0, bonus };
  }
  if (play.scenes.every(finished) && !state.playsDone.includes(play.id)) {
    state.playsDone.push(play.id);
    state.lastMilestone = { kind: 'play', play: play.id, act: 0, scene: 0, sentences: 0, bonus: 0 };
    if (play.id === state.goal) announce(state, `${play.title} is finished: choose the Typing Department's next goal on the Texts page.`);
  }
}

/**
 * The player pets typing monkey `who`, or with none given the least happy
 * one (the first, on a tie): it gets a little happier (see `petting`).
 * Returns its index, or -1.
 */
export function poke(state: GameState, who = -1): number {
  let i = -1;
  if (who >= 0) i = state.monkeys[who] && isTypist(state.monkeys[who]) ? who : -1;
  else
    state.monkeys.forEach((m, k) => {
      if (isTypist(m) && (i < 0 || m.petHappiness < state.monkeys[i].petHappiness)) i = k;
    });
  if (i < 0) return -1;
  const m = state.monkeys[i];
  m.petHappiness = Math.min(petting.maxHappiness, m.petHappiness + petting.happinessPerPet);
  state.stats.pets++;
  checkAchievements(state);
  return i;
}

/** Monkeys working in a department (managers included). */
export function departmentMonkeys(state: GameState, genre: Genre | undefined): number[] {
  return state.monkeys.flatMap((m, i) => (monkeyGenre(state, m) === genre ? [i] : []));
}

/** Whether a monkey can be promoted: its department is big enough and has no manager yet. */
export function canPromote(state: GameState, index: number): boolean {
  const m = state.monkeys[index];
  if (!m || m.manager || isStaff(m)) return false;
  const team = departmentMonkeys(state, monkeyGenre(state, m));
  return team.length >= managers.minDepartmentMonkeys && !team.some((i) => state.monkeys[i].manager);
}

/** A department's manager, if it has one. */
export function managerOf(state: GameState, genre: Genre | undefined): MonkeyState | undefined {
  return departmentMonkeys(state, genre)
    .map((i) => state.monkeys[i])
    .find((m) => m.manager && !isStaff(m));
}

/** A staff department's manager (see staffManagers in config.ts), if it has one. */
export function staffManager(state: GameState, id: string): MonkeyState | undefined {
  return state.monkeys.find((m) => m.manager && m.department === id);
}

/** Whether a manager manages a typing department (not a staff one). */
export function isTypingManager(m: MonkeyState): boolean {
  return m.manager && !isStaff(m);
}

/**
 * How much of its level bonus a manager gives now (Justin, 2026-12-04: the
 * bonus "lowers as the manager tires"): all of it rested, managers.tiredBonus
 * of it worn out, in between as its energy goes.
 */
export function managerFade(m: MonkeyState): number {
  return managers.tiredBonus + (1 - managers.tiredBonus) * Math.max(0, Math.min(1, m.energy));
}

/** A staff manager's bonus to its department's work (0.1 = +10%): perLevel a level, faded as it tires; 0 with no manager. */
export function staffManagerBonus(state: GameState, id: string): number {
  const boss = staffManager(state, id);
  if (!boss || atNight) return 0;
  return (staffManagers.perLevel[id] ?? 0) * boss.managerLevel * managerFade(boss) * workFactor(boss);
}

/** A staff manager's perks so far: one every managers.slotEvery levels, from level 0 (a queued project, a candidate, a play, a lock character). */
export function staffManagerPerks(state: GameState, id: string): number {
  const boss = staffManager(state, id);
  return boss ? Math.floor(boss.managerLevel / managers.slotEvery) : 0;
}

/** Word slots a typing manager has at a Manager level: one at level 1, then one more every managers.slotEvery levels, up to wordSlots.maxSlots. */
export function slotsAtLevel(level: number): number {
  return level <= 0 ? 0 : Math.min(wordSlots.maxSlots, 1 + Math.floor((level - 1) / managers.slotEvery));
}

/**
 * Why a department can't hire a manager right now, money aside ('' if it
 * can): it has one, it needs a manager's office with a door into its room
 * and a manager's desk, and minDepartmentMonkeys typing monkeys to manage.
 */
export function managerBlocker(state: GameState, genre: Genre | undefined): string {
  if (managerOf(state, genre)) return 'has a manager';
  const office = officeOf(state, genre);
  const room = departmentRoom(state, genre);
  if (!office || !room) return 'office needed';
  if (!doorBetween(state, office, room)) return 'door needed';
  if (!state.furniture.some((f) => f.room === office.id && f.kind === managerDesk.id)) return "manager's desk needed";
  if (managerChairOpen(state, genre)) return '';
  const short = managers.minDepartmentMonkeys - departmentTypists(state, genre);
  return `${short} more monkey${short === 1 ? '' : 's'} needed`;
}

/**
 * Whether a department's manager's chair is open: for good once it has had
 * minDepartmentMonkeys typists or a manager (Justin, 2026-11-25), so one of
 * those typists can be promoted.
 */
export function managerChairOpen(state: GameState, genre: Genre | undefined): boolean {
  return !!genre && (state.managerChairs.includes(genre) || !!managerOf(state, genre) || departmentTypists(state, genre) >= managers.minDepartmentMonkeys);
}

/** Notes every department whose manager's chair is open now, so it stays open (see managerChairOpen). */
export function noteManagerChairs(state: GameState): void {
  for (const g of departmentGenres(state)) if (!state.managerChairs.includes(g) && managerChairOpen(state, g)) state.managerChairs.push(g);
}

/** Points for a department's manager: the price of its next monkey. */
export function managerCost(state: GameState, genre: Genre): number {
  return nextMonkeyCost(state, genre);
}

/** Hires a manager from outside, into the manager's desk in its office (see managerBlocker): only the simulator and tests since tiers; the shop promotes managers from the ranks (Justin, 2026-12-04). */
export function hireManager(state: GameState, genre: Genre | undefined, from?: number): boolean {
  if (!genre || managerBlocker(state, genre)) return false;
  const cost = hirePrice(state, managerCost(state, genre), 'managing', from);
  if (state.currency < cost || state.letters.length === 0) return false;
  state.currency -= cost;
  state.monkeysBought.boss = (state.monkeysBought.boss ?? 0) + 1;
  addMonkey(state, { ...takeCandidate(state, from), department: genre, manager: true, tier: 2 });
  manage(state);
  return true;
}

/**
 * Why a typing monkey can't be promoted to its department's manager ('' if it
 * can): the same needs as hiring one (see managerBlocker), and the seniority
 * tier 2 asks for (see tierBlocker). Temps can't be promoted.
 */
export function promoteBlocker(state: GameState, index: number): string {
  const m = state.monkeys[index];
  if (m && isStaff(m) && !m.manager && staffManagers.departments.includes(m.department)) {
    if (isTemp(m)) return "temps can't be promoted";
    return staffChairBlocker(state, m.department) || tierBlocker(m, 2);
  }
  if (!m || !isTypist(m)) return 'not a typist';
  if (isTemp(m)) return "temps can't be promoted";
  return managerBlocker(state, monkeyGenre(state, m)) || tierBlocker(m, 2);
}

/** The workers of a staff department (its manager aside), by index. */
export function staffWorkers(state: GameState, id: string): number[] {
  return staffMembers(state, id).filter((i) => !state.monkeys[i].manager);
}

/**
 * Why a staff department can't have a manager promoted now ('' if it can,
 * Justin 2026-12-04): R&D, Monkey Resources, Marketing and Codebreaking take
 * one, from staffManagers.minWorkers workers; Accounting has none for now.
 */
export function staffChairBlocker(state: GameState, id: string): string {
  if (!staffManagers.departments.includes(id)) return 'no manager here';
  if (staffManager(state, id)) return 'has a manager';
  const short = staffManagers.minWorkers - staffWorkers(state, id).length;
  return short > 0 ? `${short} more monkey${short === 1 ? '' : 's'} needed` : '';
}

/**
 * Promotes a typing monkey to its department's manager (Justin, 2026-11-25),
 * free: it leaves its typing desk for the manager's desk in the office.
 */
export function promoteMonkey(state: GameState, index: number): boolean {
  if (promoteBlocker(state, index)) return false;
  noteManagerChairs(state);
  const m = state.monkeys[index];
  if (isStaff(m)) {
    // A staff manager keeps its desk in its department's room, and its own work goes to the others.
    makeStaffManager(state, m);
    return true;
  }
  removeDesk(state, index);
  m.manager = true;
  m.tier = Math.max(m.tier, 2);
  m.managerLevel = 0;
  m.sentenceStreak = 0;
  m.pending = '';
  m.progress = 0;
  manage(state);
  return true;
}

/** Makes a staff monkey its department's manager (tier 2): it keeps its desk, leaves its project, plays or role, and starts at level 0. */
function makeStaffManager(state: GameState, m: MonkeyState): void {
  m.manager = true;
  m.tier = Math.max(m.tier, 2);
  m.managerLevel = 0;
  m.project = '';
  m.markets = [];
  m.shift = 'day';
  if (isMarketer(m)) m.duty = '';
  assignMarketing(state);
}

/** The branch's branch manager, if it has one (see branches in config.ts). */
export function branchManager(state: GameState): MonkeyState | undefined {
  return state.monkeys.find(isBranchManager);
}

/**
 * Why the branch manager's chair isn't open ('' if it is, Justin 2026-12-04):
 * the office is more or less maxed out first. Every department is open,
 * full and has a manager, and the staff rooms (branches.chair.staffRooms)
 * are built. A branch has one branch manager.
 */
export function branchChairBlocker(state: GameState): string {
  if (branchManager(state)) return 'has a regional manager';
  const unopened = departmentChoices(state);
  if (unopened.length > 0 || departmentGenres(state).length === 0) return 'every department open first';
  for (const g of departmentGenres(state)) {
    if (!departmentRoom(state, g)) return 'every department needs a room';
    if (branchRules.chair.fullDepartments && departmentTypists(state, g) < departmentRules.maxTypists) return `every department needs ${departmentRules.maxTypists} typists`;
    if (!managerOf(state, g)) return 'every department needs a manager';
  }
  const names: Partial<Record<Room['kind'], string>> = { lab: 'the R&D lab', hr: `a ${hr.name} Department`, marketing: `a ${marketing.name} Department`, accounting: `an ${accountingRules.name} Department` };
  const missing = branchRules.chair.staffRooms.find((k) => !state.office.some((r) => r.kind === k));
  return missing ? `needs ${names[missing] ?? missing}` : '';
}

/** Opens the Bank for good the first time a branch manager's chair opens (Justin, 2026-12-04). */
export function noteBranchChair(state: GameState): void {
  if (state.bankOpen || branchChairBlocker(state)) return;
  state.bankOpen = true;
  announce(state, 'The office runs itself now. A regional manager could take it over, and the Bank is open: new branches cost credits.');
}

/** Why manager `index` can't be promoted to branch manager ('' if it can): the chair is open and it has the manager upgrades (branches.chair.managerLevels). */
export function branchPromoteBlocker(state: GameState, index: number): string {
  const m = state.monkeys[index];
  if (!m || !isTypingManager(m) || isTemp(m)) return 'not a manager';
  const chair = branchChairBlocker(state);
  if (chair) return chair;
  const need = branchRules.chair.managerLevels;
  return m.managerLevel >= need ? '' : `needs ${need} manager upgrades`;
}

/**
 * Promotes a manager to branch manager (tier 3): it leaves its department's
 * chair (and the upgrades and slots that go with it, as stepping down) for
 * the whole branch, which it runs from then on (see branches.ts).
 */
export function promoteToBranchManager(state: GameState, index: number): boolean {
  if (branchPromoteBlocker(state, index)) return false;
  takeBranchChair(state, index);
  return true;
}

/** Why manager `index` can't take over from a regional manager who leaves to open a new branch ('' if it can): it needs the manager upgrades (branches.chair.managerLevels). */
export function successorBlocker(state: GameState, index: number): string {
  const m = state.monkeys[index];
  if (!m || !isTypingManager(m) || isTemp(m)) return 'not a manager';
  const need = branchRules.chair.managerLevels;
  return m.managerLevel >= need ? '' : `needs ${need} manager upgrades`;
}

/** Puts manager `index` in the regional manager's chair, no questions asked (see promoteToBranchManager). */
export function takeBranchChair(state: GameState, index: number): void {
  const m = state.monkeys[index];
  stepDown(state, m);
  m.department = branchRules.id;
  m.tier = Math.max(m.tier, 3);
  m.level = 0;
  state.branchWait = branchRules.actionSeconds;
  manage(state);
}

/** Points multiplier from a monkey's department manager: x1 plus bonusPerLevel per upgrade. */
export function managerMultiplier(state: GameState, m: MonkeyState): number {
  const boss = managerOf(state, monkeyGenre(state, m));
  return boss && !atNight ? (1 + managers.bonusPerLevel * boss.managerLevel * managerFade(boss)) * workFactor(boss) : 1; // no managers on the night shift
}

/** A manager's Sentences multiplier: its base from upgrades plus its streak of grammatical sentences. */
export function sentenceMultiplier(boss: MonkeyState): number {
  return sentenceBase(boss) + boss.sentenceStreak;
}

/** A manager's lowest Sentences multiplier: x1 plus sentencePerLevel per upgrade. */
export function sentenceBase(boss: MonkeyState): number {
  return 1 + managers.sentencePerLevel * boss.managerLevel * managerFade(boss);
}

/** Bananas price of a manager's next Manager level: grows with its department's size and each level. */
export function managerUpgradeCost(state: GameState, m: MonkeyState): number {
  const team = isStaff(m) ? staffMembers(state, m.department).length : departmentMonkeys(state, monkeyGenre(state, m)).length;
  const each = isStaff(m) ? staffManagers.bananasPerMonkey : managers.bananasPerMonkey;
  return Math.ceil(each * team * Math.pow(managers.upgradeCostGrowth, m.managerLevel));
}

/**
 * Raises a manager's Manager level with Bananas (Sentences until 2026-12-15) (Justin, 2026-12-04: "one
 * upgrade that did both the bonus and the word slot"): a typing manager's
 * department's bananas and Sentences, how quickly it changes slots, and at
 * the levels slotsAtLevel says, one more word slot; a staff manager's
 * department's work and, every managers.slotEvery levels, its perk.
 */
export function upgradeManager(state: GameState, index: number): boolean {
  const m = state.monkeys[index];
  if (!m?.manager || isTemp(m)) return false;
  const cost = managerUpgradeCost(state, m);
  if (state.currency < cost) return false;
  state.currency -= cost;
  m.managerLevel++;
  if (!isStaff(m)) {
    const genre = monkeyGenre(state, m);
    while (departmentSlots(state, genre).length < slotsAtLevel(m.managerLevel)) addSlot(state, genre);
    manage(state);
  }
  return true;
}

/** Promotes a monkey to manager, or sends a manager back to typing. */
export function toggleManager(state: GameState, index: number): boolean {
  const m = state.monkeys[index];
  if (!m) return false;
  if (m.manager) {
    // Back to typing only if the department has a free typing seat.
    if (departmentTypists(state, monkeyGenre(state, m)) >= departmentRules.maxTypists) return false;
    m.manager = false;
    if (m.target) unpin(state, m.target);
    m.target = null;
    return true;
  }
  if (!canPromote(state, index)) return false;
  m.manager = true;
  m.tier = Math.max(m.tier, 2);
  m.pending = '';
  m.progress = 0;
  manage(state);
  return true;
}

function unpin(state: GameState, pin: Pin): void {
  state.pinned = state.pinned.filter((p) => !samePin(p, pin));
}

/**
 * The line a manager targets among a genre's unwritten owned lines: one
 * within reach (your letters can spell it), picked at random (Justin,
 * 2026-10-16: "pick the next line at random"), among those with no more
 * words than the department has slots when there are any. Null when nothing
 * is in reach.
 */
export function managerLine(state: GameState, department: Genre | undefined, rng: Rng = Math.random): Pin | null {
  const lines: { pin: Pin; words: number }[] = [];
  const genre = textGenre(state, department);
  for (const play of plays.values()) {
    if (play.genre !== genre) continue;
    const done = new Set(state.completed[play.id] ?? []);
    play.lines.forEach((line, index) => {
      if (!done.has(index) && ownsLine(state, play, index) && inReach(state, line.letters, genre)) lines.push({ pin: { play: play.id, index }, words: line.words.length });
    });
  }
  const slots = departmentSlots(state, department).length;
  const fit = lines.filter((l) => l.words <= slots);
  const pool = fit.length > 0 ? fit : lines;
  return pool.length > 0 ? pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))].pin : null;
}

/** Whether a line has no more words than a department has word slots, so its slots can steer all of it. */
export function fitsSlots(state: GameState, department: Genre | undefined, t: Pin | null): boolean {
  const line = t && plays.get(t.play)?.lines[t.index];
  return !!line && line.words.length <= departmentSlots(state, department).length;
}

/**
 * How many more word slots a department's manager asks for: when the line it
 * works on is longer than the slots (no line in reach fits them), it asks the
 * player to buy enough to steer the whole line (Justin, 2026-10-22). 0 when
 * it has no such line, slots aren't for sale yet, or every slot is bought.
 */
export function slotsWanted(state: GameState, department: Genre | undefined): number {
  const t = managerOf(state, department)?.target;
  const line = t && plays.get(t.play)?.lines[t.index];
  const have = departmentSlots(state, department).length;
  if (!line || have === 0) return 0; // only a manager with slots asks for more
  return Math.max(0, Math.min(line.words.length, wordSlots.maxSlots) - have);
}

/** Whether a manager's line still stands: owned, unwritten and within reach. */
function lineStands(state: GameState, t: Pin): boolean {
  const play = plays.get(t.play);
  return !!play?.lines[t.index] && !(state.completed[t.play] ?? []).includes(t.index) && ownsLine(state, play, t.index) && inReach(state, play.lines[t.index].letters, play.genre);
}

/** How much quicker than usual a manager changes slots: upgrades, its office's furniture and (with the book) its chi. */
export function managerSpeed(state: GameState, m: MonkeyState): number {
  const office = officeOf(state, monkeyGenre(state, m));
  const pieces = office ? state.furniture.filter((f) => f.room === office.id && worksIn(f.kind, 'office')) : [];
  const furniture = Math.min(managerOffice.maxFurnitureSpeed, pieces.reduce((n, f) => n + (kindOf(f.kind)?.happiness ?? 0) * managerOffice.speedPerHappiness, 0));
  const chi = office && state.fengShuiBook ? roomChi(state, office) * managerOffice.chiSpeed : 0;
  return 1 + managers.speedPerLevel * m.managerLevel * managerFade(m) + furniture + chi;
}

/** Seconds between a manager's slot changes: slower as it tires, as a typist's typing (Justin, 2026-12-05: typing managers do both). */
export function slotDelay(state: GameState, m: MonkeyState): number {
  return managers.secondsPerSlot / (managerSpeed(state, m) * energyFactor(Math.max(0, Math.min(1, m.energy))));
}

/** The slot a manager changes next (in position order), and to what: a word, or '' to switch it off. */
export function nextSlotChange(state: GameState, genre: Genre | undefined, boss: MonkeyState): { slot: number; word: string } | null {
  const words = boss.target ? plays.get(boss.target.play)!.lines[boss.target.index].words : [];
  for (const i of departmentSlots(state, genre)) {
    const slot = state.slots[i];
    const word = words[slot.position - 1] ?? '';
    if (word ? !slot.on || slot.word !== word : slot.on) return { slot: i, word };
  }
  return null;
}

/**
 * Runs the managers for `seconds`: each keeps its department's target on an
 * unwritten line within reach (see managerLine) until it is written, pins
 * it, and fills its department's word slots with the line's words, one slot
 * at a time, slotDelay apart (slots past the line's end switch off, one at a
 * time too). A manager with nothing to change is ready to change one at once.
 */
export function manage(state: GameState, seconds = 0, rng: Rng = Math.random): void {
  for (const genre of departmentGenres(state)) {
    const boss = managerOf(state, genre);
    if (!boss) continue;
    const t = boss.target;
    // A line longer than the slots can't be steered home, and writing lines is what pays for more
    // slots: when it's time to change a slot, a manager swaps such a line for one that fits, if any.
    const swap = !!t && boss.slotWait <= seconds && !fitsSlots(state, genre, t) && fitsSlots(state, genre, managerLine(state, genre, rng));
    if (!t || !lineStands(state, t) || swap) {
      if (t) unpin(state, t);
      const asked = slotsWanted(state, genre) > 0;
      boss.target = managerLine(state, genre, rng);
      const wanted = slotsWanted(state, genre);
      if (wanted > 0 && !asked) announce(state, `${boss.name ? `${boss.name}, the manager,` : 'A manager'} asks for ${wanted} more word slot${wanted === 1 ? '' : 's'} to steer a longer line: Manager levels bring them (Upgrades, in the shop).`);
      if (boss.target && state.pinned.length < maxPinnedLines && !state.pinned.some((p) => samePin(p, boss.target!))) {
        state.pinned.push(boss.target);
      }
    }
    boss.slotWait -= seconds;
    while (boss.slotWait <= 0) {
      const change = nextSlotChange(state, genre, boss);
      if (!change) {
        boss.slotWait = 0;
        break;
      }
      const slot = state.slots[change.slot];
      slot.word = change.word || slot.word;
      slot.on = !!change.word;
      boss.slotWait += slotDelay(state, boss);
    }
  }
}

/** Letters per second for a monkey at a given typing skill level (before bonuses). */
export function lettersPerSecond(level: number): number {
  return typing.baseLettersPerSecond * Math.pow(typing.speedPerLevel, level);
}

export function typingUpgradeCost(level: number): number {
  return Math.ceil(typing.upgradeBaseCost * Math.pow(typing.upgradeCostGrowth, level));
}

/** The highest typing skill a monkey's typewriter allows. */
export function skillCap(m: MonkeyState): number {
  return (m.typewriter + 1) * typing.levelsPerTypewriter;
}

/** Points price of a monkey's next raise. */
export function typewriterCost(m: MonkeyState): number {
  return Math.ceil(typing.typewriterBaseCost * Math.pow(typing.typewriterCostGrowth, m.typewriter));
}

/** Buys one level of typing skill ("Faster typing") for monkey `index`, up to its typewriter's cap. */
export function buyFasterTyping(state: GameState, index = 0): boolean {
  const m = state.monkeys[index];
  if (!m || isTemp(m) || state.letters.length === 0 || m.skill >= skillCap(m)) return false;
  const cost = typingUpgradeCost(m.skill);
  if (state.currency < cost) return false;
  state.currency -= cost;
  m.skill++;
  return true;
}

/** Every typist types for `seconds` at the clock's time (its shift, breaks, traits). Returns the Bananas typed. */
function typeFor(state: GameState, seconds: number, rng: Rng, lettersPerSecondCap: number, counts?: number[]): number {
  // Managers tire too (Justin, 2026-12-04), on the day shift's hours and breaks.
  for (const m of state.monkeys) {
    if (!m.manager || isTemp(m)) continue;
    m.shift = 'day';
    spendEnergy(m, seconds, energyRates(state, m), state.clock);
  }
  const due = state.monkeys.map((m) => {
    if (!isTypist(m) || !canReachDesk(state, m)) return 0;
    m.progress += monkeySpeed(state, m) * spendEnergy(m, seconds, energyRates(state, m), state.clock, refreshBoost(state, m));
    const n = Math.floor(m.progress);
    m.progress -= n;
    return n;
  });
  const total = due.reduce((a, b) => a + b, 0);
  const budget = Math.max(state.monkeys.length, Math.floor(lettersPerSecondCap * seconds));
  const share = total > budget ? budget / total : 1;
  const before = wordEarnings;
  const wordsBefore = state.wordsTyped;
  due.forEach((n, i) => {
    const typed = share < 1 ? Math.round(n * share) : n;
    for (let k = 0; k < typed; k++) typeLetter(state, i, rng);
  });
  // Letters past the budget earn what the simulated ones did for words, on average.
  let typed = wordEarnings - before;
  if (share < 1) {
    const extra = total / Math.max(1, due.reduce((a, n) => a + Math.round(n * share), 0)) - 1;
    earn(state, (wordEarnings - before) * extra);
    typed *= 1 + extra;
    state.wordsTyped += Math.round((state.wordsTyped - wordsBefore) * extra);
  }
  if (counts) due.forEach((n, i) => (counts[i] = (counts[i] ?? 0) + n));
  return typed;
}

const dawn = () => (workday.shifts.find((x) => x.id === 'day') ?? workday.shifts[0]).start;
const sinceDawn = (clock: number) => ((((clock - dawn()) % 1440) + 1440) % 1440);

/** Whether it's night: from the end of the day shift to the start of the next one. Nights pass at once. */
export function isNight(clock: number): boolean {
  return workday.shiftMinutes < 1440 && sinceDawn(clock) >= workday.shiftMinutes - 1e-6;
}

/** Game minutes until the day shift ends (Infinity with no night). */
function minutesToDusk(clock: number): number {
  return workday.shiftMinutes >= 1440 ? Infinity : Math.max(0, workday.shiftMinutes - sinceDawn(clock));
}

/**
 * The night passes at once (Justin, 2026-12-02): the night shift types through
 * it, the clock moves to the next morning (paydays and rent come due on the
 * way), and it all goes in the night report (state.night), with now and then an
 * odd happening. Nights pile up in one report until the player reads it.
 */
export function passNight(state: GameState, rng: Rng = Math.random, lettersPerSecondCap = maxSimulatedLettersPerSecond): void {
  const morning = state.clock + 1440 - sinceDawn(state.clock);
  const bananas = state.totalEarned;
  const words = state.wordsTyped;
  const lines = linesWritten(state);
  const news = state.lately.news.length > 0 ? state.lately.news[state.lately.news.length - 1] : undefined;
  const counts: number[] = [];
  atNight = true; // no managers, and less pay (see workday.nightReward)
  try {
    while (state.clock < morning - 1e-6) {
      const t = Math.min(workday.nightChunkMinutes, morning - state.clock);
      typeFor(state, t / workday.minutesPerSecond, rng, lettersPerSecondCap, counts);
      advanceClock(state, t, rng);
    }
  } finally {
    atNight = false;
  }
  state.clock = morning;
  if (state.monkeys.length === 0) return;
  const since = news ? state.lately.news.indexOf(news) + 1 : 0;
  const night = state.night ?? { nights: 0, letters: 0, words: 0, bananas: 0, lines: 0, typists: 0, best: '', news: [], events: [] };
  const typists = state.monkeys.filter((m) => isTypist(m) && m.shift === 'night');
  const top = counts.reduce((b, n, i) => (n > (counts[b] ?? 0) ? i : b), -1);
  night.nights++;
  night.letters += counts.reduce((a, n) => a + n, 0);
  night.words += state.wordsTyped - words;
  night.bananas += state.totalEarned - bananas;
  night.lines += linesWritten(state) - lines;
  night.typists = typists.length;
  if (top >= 0 && counts[top] > 0) night.best = monkeyName(state, top);
  night.news = [...night.news, ...state.lately.news.slice(since).map((n) => n.text)].slice(-6);
  if (rng() < workday.nightEventChance) {
    const name = monkeyName(state, Math.floor(rng() * state.monkeys.length));
    night.events = [...night.events, workday.nightEvents[Math.floor(rng() * workday.nightEvents.length)].replace('{name}', name)].slice(-3);
  }
  state.night = night;
}

/** Gives monkey `index` a raise (once a better typewriter): another set of skill levels, and more pay (see payroll). */
export function buyTypewriter(state: GameState, index = 0): boolean {
  const m = state.monkeys[index];
  if (!m || isTemp(m) || state.letters.length === 0 || !raiseOpen(m)) return false;
  const cost = typewriterCost(m);
  if (state.currency < cost) return false;
  state.currency -= cost;
  m.typewriter++;
  return true;
}

export function tick(state: GameState, seconds: number, rng: Rng = Math.random, lettersPerSecondCap = maxSimulatedLettersPerSecond): void {
  if (seconds <= 0 || state.letters.length === 0) return;
  state.stats.secondsTyping += seconds;
  giveTraits(state, rng);
  drawCandidates(state, seconds, rng);
  for (const m of state.monkeys) m.worked += seconds;
  noteManagerChairs(state);
  noteBranchChair(state);
  noteTips(state);
  endTemps(state, seconds);
  for (const m of state.monkeys) m.petHappiness = Math.max(0, m.petHappiness - (petting.fadePerMinute * seconds) / 60);
  manage(state, shiftPhase('day', state.clock).kind === 'work' ? seconds : 0, rng); // managers rest on the day shift's breaks
  advanceResearch(state, seconds);
  checkLetterGifts(state);
  assignMarketing(state);
  state.credits += royalties(state) * seconds;
  runResearchQueue(state);
  writeFanMail(state, seconds, rng);
  crackSafes(state, seconds, rng);
  unlockGreek(state);
  shelveBooks(state);
  unlockLatin(state);
  openAlphabets(state);
  deliverTelegrams(state, seconds, rng);
  deliverMessages(state, seconds);
  deliverManuscript(state, rng);
  // Alone at the typewriter, the player types at the slowest pace.
  if (state.player && playerTyping(state)) {
    state.player.progress += lettersPerSecond(0) * seconds;
    const n = Math.min(Math.floor(state.player.progress), Math.max(1, Math.floor(lettersPerSecondCap * seconds)));
    state.player.progress -= Math.floor(state.player.progress);
    for (let k = 0; k < n; k++) playerPress(state, rng);
  }
  // Typing and the clock, with nights passing at once (see workday).
  let typed = 0;
  for (let left = seconds; left > 1e-9; ) {
    if (isNight(state.clock)) {
      passNight(state, rng, lettersPerSecondCap);
      continue;
    }
    const t = Math.min(left, minutesToDusk(state.clock) / workday.minutesPerSecond);
    typed += typeFor(state, t, rng, lettersPerSecondCap);
    // The clock moves on: paychecks, the report and rent come due.
    advanceClock(state, t * workday.minutesPerSecond, rng);
    left -= t;
  }
  // The recent rate, over about bananaRateSeconds (temps are priced by it).
  const k = 1 - Math.exp(-seconds / bananaRateSeconds);
  state.bananaRate += (typed / seconds - state.bananaRate) * k;
  checkAchievements(state);
}

/** How far along an achievement's measure is (see `achievements` in config.ts). */
export function achievementValue(state: GameState, stat: string): number {
  const ms = state.monkeys;
  const most = (f: (m: MonkeyState) => number) => ms.reduce((n, m) => Math.max(n, f(m)), 0);
  if (stat.startsWith('word:')) return state.stats.words[stat.slice(5)] ?? 0;
  if (stat.startsWith('wearing:')) return ms.filter((m) => m.hat === stat.slice(8)).length;
  if (stat.startsWith('foreign:')) return foreignValue(state, stat.split(':')[1], stat.split(':')[2]);
  switch (stat) {
    case 'wordsSpelled': return state.wordsTyped;
    case 'lettersOwned': return state.letters.length;
    case 'chain': return state.stats.longestChain;
    case 'chainSentences': return state.stats.chainSentences;
    case 'linesWritten': return Object.values(state.completed).reduce((n, l) => n + l.length, 0);
    case 'scenes': return state.scenesDone.length;
    case 'acts': return state.actsDone.length;
    case 'plays': return state.playsDone.length;
    case 'monkeys': return ms.length;
    case 'named': return state.stats.renamed;
    case 'managers': return ms.filter((m) => m.manager).length;
    case 'researchers': return ms.filter(isResearcher).length;
    case 'researched': return state.researched.length;
    case 'hrStaff': return ms.filter(isHR).length;
    case 'marketers': return ms.filter(isMarketer).length;
    case 'departments': return state.departments.length;
    case 'rooms': return state.office.length;
    case 'furniture': return state.furniture.filter((f) => f.kind !== desk.id).length;
    case 'harmony': return state.office.filter((r) => roomChi(state, r) === 1).length;
    case 'hats': return hats.reduce((n, h) => n + hatsOwned(state, h.id), 0);
    case 'hatKinds': return hats.filter((h) => hatsOwned(state, h.id) > 0).length;
    case 'dyed': return state.stats.dyes;
    case 'skill': return most((m) => m.skill);
    case 'typewriter': return most((m) => m.typewriter);
    case 'keys': return state.keys.length;
    case 'slots': return state.slots.length;
    case 'pets': return state.stats.pets;
    case 'flipsWon': return state.stats.flipsWon;
    case 'flipsLost': return state.stats.flipsLost;
    case 'pangrams': return state.stats.pangrams;
    case 'happiest': return ms.filter((m) => m.petHappiness >= petting.maxHappiness - 1e-9).length;
    case 'longestWord': return state.stats.longestWord.length;
    case 'dictionary': return Object.keys(state.stats.words).length;
    case 'lettersTyped': return Object.values(state.stats.letters).reduce((n, c) => n + c, 0);
    case 'biggestDepartment': {
      const sizes = new Map<string, number>();
      for (const m of ms) sizes.set(monkeyGenre(state, m) ?? '', (sizes.get(monkeyGenre(state, m) ?? '') ?? 0) + 1);
      return Math.max(0, ...sizes.values());
    }
    case 'hoursTyping': return state.stats.secondsTyping / 3600;
    case 'points': return state.totalEarned;
    case 'folios': return state.folios;
    default: return 0;
  }
}

/** A foreign language's achievement measures: 'letters' known, different 'words' spelled, 'lines' written, 'typists' in its department. */
function foreignValue(state: GameState, lang: string, what: string): number {
  if (what === 'letters') return foreignLetters(state, lang).length;
  if (what === 'words') return (vocabulary.get(lang) ?? []).filter((w) => (state.stats.words[w] ?? 0) > 0).length;
  if (what === 'lines') return [...plays.values()].filter((p) => p.genre === lang).reduce((n, p) => n + (state.completed[p.id]?.length ?? 0), 0);
  // The Typing Department counts while its goal is in this language (Justin, 2026-12-15: one department per branch).
  const typing = departmentGenres(state)[0];
  const goalLang = textGenre(state, typing);
  const dept = goalLang && departmentOf(goalLang) === departmentOf(lang as Genre) ? typing : undefined;
  const team = dept ? state.monkeys.filter((m) => isTypist(m) && !isTemp(m) && monkeyGenre(state, m) === dept) : [];
  const texts = [...plays.values()].filter((p) => p.genre === lang).map((p) => p.id);
  switch (what) {
    case 'typists': return team.length;
    case 'furniture': {
      const room = departmentRoom(state, dept);
      return room ? state.furniture.filter((f) => f.room === room.id && f.kind !== desk.id).length : 0;
    }
    case 'manager': return managerOf(state, dept) ? 1 : 0;
    case 'training': return team.filter((m) => m.training > 0).length;
    case 'typewriter': return team.filter((m) => m.typewriter > 0).length;
    case 'hats': return team.length > 0 && team.every((m) => m.hat) ? 1 : 0;
    case 'scenes': return state.scenesDone.filter((k) => texts.includes(k.split(':')[0])).length;
    case 'scroll': return state.playsDone.includes(translation.firstText) ? 1 : 0;
    case 'generatione': return state.owned.some((k) => k.startsWith('generatione:')) ? 1 : 0;
    default: return 0;
  }
}

/** Whether an achievement can be worked toward yet: its mechanic has shown up, so listing it spoils nothing. A group's open with its unlock. */
export function achievementOpen(state: GameState, a: Achievement): boolean {
  if (a.group) return foreignLanguages(state).includes(a.group);
  if (a.stat.startsWith('wearing:')) return shopRevealed(state, 'store:hats');
  switch (a.stat) {
    case 'linesWritten':
    case 'scenes':
    case 'acts':
    case 'plays': return state.owned.length > 0;
    case 'monkeys':
    case 'departments': return shopRevealed(state, 'shop:hire');
    case 'named':
    case 'rooms':
    case 'furniture':
    case 'biggestDepartment': return state.monkeys.length > 0;
    case 'managers': return state.managerChairs.length > 0 || state.monkeys.some((m) => m.manager);
    case 'researchers':
    case 'researched': return state.researchOpen || canBuildLab(state);
    case 'hrStaff': return !!hrRoom(state) || canBuildHR(state);
    case 'marketers': return !!marketingRoom(state) || canBuildMarketing(state);
    case 'harmony': return state.fengShuiBook;
    case 'hats':
    case 'hatKinds':
    case 'dyed': return shopRevealed(state, 'store:hats');
    case 'typewriter': return shopRevealed(state, 'shop:typewriter');
    case 'keys': return keysUnlocked(state);
    case 'slots': return slotsUnlocked(state);
    case 'folios': return state.folios > 0;
    default: return true;
  }
}

/** Unlocks every achievement whose measure is reached. Returns the ids newly unlocked. */
export function checkAchievements(state: GameState): string[] {
  const got: string[] = [];
  for (const a of achievements) {
    if (!state.achievements.includes(a.id) && achievementValue(state, a.stat) >= a.at) {
      state.achievements.push(a.id);
      got.push(a.id);
    }
  }
  return got;
}

/**
 * Credits typing for time spent away. Returns the points earned. Long
 * absences with many monkeys simulate only the first maxOfflineLetters
 * letters and scale up the points and words from those.
 */
export function applyOfflineProgress(state: GameState, now: number, rng: Rng = Math.random): number {
  const away = Math.max(0, (now - state.lastSaved) / 1000);
  if (state.letters.length > 0) state.stats.secondsAway += away;
  const seconds = Math.min(away, maxOfflineSeconds);
  const letters = seconds * state.monkeys.reduce((n, m) => n + (isTypist(m) ? monkeySpeed(state, m) : 0), 0);
  const simulated = Math.min(1, maxOfflineLetters / Math.max(letters, 1));
  const before = state.currency;
  const wordsBefore = state.wordsTyped;
  // Time away never makes a paycheck late (Justin, 2026-12-02): checks wait, and their grace starts on return.
  const waiting = state.monkeys.filter((m) => m.owed > 0);
  for (const m of waiting) m.owedSince = Infinity;
  // Late rent's clock pauses while away: it picks up where it was on return.
  const rentLate = state.rent.owed > 0 && state.rent.owedSince >= 0 && state.rent.owedSince !== Infinity ? state.clock - state.rent.owedSince : 0;
  if (state.rent.owed > 0) state.rent.owedSince = Infinity;
  excused = true;
  try {
    tick(state, seconds * simulated, rng);
  } finally {
    excused = false;
  }
  // Research runs in real time: the whole time away, not just what was simulated.
  if (state.letters.length > 0) advanceResearch(state, away - seconds * simulated);
  // So does the game clock, up to the offline cap (time past it isn't paid either).
  if (state.letters.length > 0) {
    excused = true;
    for (let left = seconds - seconds * simulated; left > 1e-9; ) {
      // Nights pass at once here too (see passNight), without typing: the simulated part did that.
      if (isNight(state.clock)) advanceClock(state, 1440 - sinceDawn(state.clock), rng);
      const t = Math.min(left, minutesToDusk(state.clock) / workday.minutesPerSecond);
      advanceClock(state, t * workday.minutesPerSecond, rng);
      left -= t;
    }
    excused = false;
  }
  for (const m of state.monkeys) if (m.owedSince === Infinity) m.owedSince = state.clock;
  if (state.rent.owedSince === Infinity) state.rent.owedSince = state.clock - rentLate;
  // So does the time each monkey has worked at the company.
  if (state.letters.length > 0) for (const m of state.monkeys) m.worked += away - seconds * simulated;
  const scale = 1 / simulated - 1;
  if (scale > 0) {
    earn(state, (state.currency - before) * scale);
    state.wordsTyped += Math.round((state.wordsTyped - wordsBefore) * scale);
  }
  return state.currency - before;
}

/** The R&D lab, if you have one. */
export function labRoom(state: GameState): Room | undefined {
  return state.office.find((r) => r.kind === 'lab');
}

/** Researchers, by index. */
export function researchers(state: GameState): number[] {
  return state.monkeys.flatMap((m, i) => (isResearcher(m) && !m.manager ? [i] : []));
}

/** Whether an R&D lab can be built on the office map: a manager has been hired and there's no lab yet. Building it opens R&D. */
export function canBuildLab(state: GameState): boolean {
  return !labRoom(state) && (state.opensAll || state.monkeys.some((m) => m.manager));
}

/** Whether the research that opens a staff department is done (see research.projects' opens). */
export function departmentResearched(state: GameState, dept: NonNullable<ResearchProject['opens']>): boolean {
  return research.projects.some((p) => p.opens === dept && state.researched.includes(p.id));
}

/** Whether a project's needs are met, so it can be listed. */
function projectNeedsMet(state: GameState, p: ResearchProject): boolean {
  if (p.opens === 'records' && !records.playable) return false;
  switch (p.needs) {
    case 'marketing': return !!marketingRoom(state);
    case 'telegram': return state.telegrams.length > 0;
    case 'hr': return !!hrRoom(state);
    case 'safe': return Object.keys(state.safes).length > 0;
    case 'library': return !!libraryRoom(state);
    default: return true;
  }
}

/** Points for the next researcher. */
export function researcherCost(state: GameState): number {
  return nextMonkeyCost(state);
}

/** Why a researcher can't be hired right now, money aside ('' if one can). */
export function researcherBlocker(state: GameState): string {
  const lab = labRoom(state);
  if (!lab) return 'lab needed';
  if (researchers(state).length >= research.maxResearchers) return 'lab full';
  return freeSquares(state, lab).length > 0 ? '' : 'desk needed';
}

/** Hires a researcher into the lab, with a desk. */
export function hireResearcher(state: GameState, from?: number): boolean {
  const cost = hirePrice(state, researcherCost(state), 'research', from);
  if (researcherBlocker(state) || state.currency < cost) return false;
  state.currency -= cost;
  state.researchersHired++;
  addMonkey(state, { ...takeCandidate(state, from), department: research.id });
  const lab = labRoom(state)!;
  const square = bestSquares(state, lab, true)[0];
  state.furniture.push({ kind: desk.id, room: lab.id, x: square[0], y: square[1] });
  return true;
}

/** A research project by id. */
export function projectOf(id: string): ResearchProject | undefined {
  return research.projects.find((p) => p.id === id);
}

/** Projects not yet finished (the one under way included), in order. */
/**
 * `list` in the order its items first showed up (state.revealed), so a menu
 * option unlocked later goes at the bottom (Justin, 2026-10-21: "so it does
 * not change the way the player interacts with menus that already existed").
 * Items not noted yet go last, in the order given.
 */
export function inRevealOrder<T>(state: GameState, list: T[], key: (t: T) => string): T[] {
  const at = (t: T, i: number) => {
    const k = state.revealed.indexOf(key(t));
    return k < 0 ? state.revealed.length + i : k;
  };
  return list.map((t, i) => [t, at(t, i)] as const).sort((a, b) => a[1] - b[1]).map(([t]) => t);
}

/** Shop items that show up only once they matter (see shopReveals), by their key in state.revealed; old saves have them all. */
export const earlyShopKeys = ['shop:typewriter', 'shop:hire', 'shop:combo', 'shop:keys', 'shop:slots', 'store:hats'];

/** Whether a shop item that shows up later matters now: see shopReveals. */
function shopMatters(state: GameState, key: string): boolean {
  switch (key) {
    case 'shop:typewriter': return state.monkeys.some((m) => isTypist(m) && m.skill >= skillCap(m));
    case 'shop:hire': return state.monkeys.length > 0 && hiringOpen(state) && state.currency >= nextMonkeyCost(state) * shopReveals.hireShare;
    case 'shop:combo':
    case 'store:hats': return state.sentences > 0;
    case 'shop:keys': return keysUnlocked(state);
    case 'shop:slots': return slotsUnlocked(state);
    default: return true;
  }
}

/** Whether a shop item that shows up later shows: once it matters, and for good after (the front end notes it, see noteRevealed). */
export function shopRevealed(state: GameState, key: string): boolean {
  return state.revealed.includes(key) || shopMatters(state, key);
}

/** The shop items that show up later and matter now, to note as revealed. */
export function shopRevealsNow(state: GameState): string[] {
  return earlyShopKeys.filter((k) => shopMatters(state, k));
}

/** Notes menu items showing now, after every item noted before; see inRevealOrder. */
export function noteRevealed(state: GameState, keys: string[]): void {
  for (const k of keys) if (!state.revealed.includes(k)) state.revealed.push(k);
}

/** The Research page's projects: every one you can start, the one under way and the ones done, in the order they showed up. */
export function researchList(state: GameState): ResearchProject[] {
  const left = projectsLeft(state);
  return inRevealOrder(state, research.projects.filter((p) => left.includes(p) || state.researched.includes(p.id)), (p) => `research:${p.id}`);
}

export function projectsLeft(state: GameState): ResearchProject[] {
  return research.projects.filter((p) => !state.researched.includes(p.id) && (p.id in state.researching || (projectNeedsMet(state, p) && (!p.after || state.researched.includes(p.after)))));
}

/** The researchers a project needs at once (ResearchProject.team). */
export function teamNeeded(p: ResearchProject): number {
  return p.team ?? 1;
}

/** Researchers on a project, by index. */
export function researchTeam(state: GameState, id: string): number[] {
  return researchers(state).filter((i) => state.monkeys[i].project === id);
}

/** Researchers on no project under way, by index. */
export function freeResearchers(state: GameState): number[] {
  return researchers(state).filter((i) => !(state.monkeys[i].project in state.researching));
}

/** Free researchers good enough for a project (at least its level), lowest level first so the best stay free for harder work. */
export function qualifiedResearchers(state: GameState, p: ResearchProject): number[] {
  return freeResearchers(state)
    .filter((i) => state.monkeys[i].level >= (p.level ?? 0))
    .sort((a, b) => state.monkeys[a].level - state.monkeys[b].level);
}

/** Why a project can't start now, money aside ('' if it can): a researcher's level, or not enough free researchers. */
export function researchBlocker(state: GameState, p: ResearchProject): string {
  if (state.researched.includes(p.id)) return 'done';
  if (p.id in state.researching) return 'under way';
  const need = teamNeeded(p);
  const ok = qualifiedResearchers(state, p).length;
  if (ok >= need) return '';
  if ((p.level ?? 0) > 0 && researchers(state).every((i) => state.monkeys[i].level < (p.level ?? 0))) return `needs a level ${p.level} researcher`;
  if (researchers(state).filter((i) => state.monkeys[i].level >= (p.level ?? 0)).length < need) return `needs ${need} researchers${(p.level ?? 0) > 0 ? ` of level ${p.level}` : ''}`;
  return 'researchers busy';
}

/**
 * Starts a project, paying its price, with a team of free researchers good
 * enough for it (Justin, 2026-12-03: "each research requires a minimum level
 * for the researcher monkey, and some of the more advanced research can only
 * be done if multiple monkeys are assigned to it at once"): as many as it
 * needs, the lowest levels that will do. Other teams can run other projects.
 */
export function startResearch(state: GameState, id: string): boolean {
  const p = projectOf(id);
  if (!p || !state.researchOpen || researchBlocker(state, p) || !projectsLeft(state).includes(p) || state.currency < p.cost) return false;
  state.currency -= p.cost;
  state.researching[id] = 0;
  for (const i of qualifiedResearchers(state, p).slice(0, teamNeeded(p))) state.monkeys[i].project = id;
  return true;
}

/** Puts a free researcher good enough for it on a project under way, to speed it up. False if there's none. */
export function addResearcher(state: GameState, id: string): boolean {
  const p = projectOf(id);
  const i = p && id in state.researching ? qualifiedResearchers(state, p)[0] : undefined;
  if (i === undefined) return false;
  state.monkeys[i].project = id;
  return true;
}

/** How fast one researcher works: 1 at its desk, more or less by its trait, its feeling about research and its level. */
function researcherRate(state: GameState, i: number): number {
  const m = state.monkeys[i];
  return canReachDesk(state, m) && deskOf(state, i) !== undefined ? (1 + traitBonus(state, m, 'speed')) * workFactor(m) * levelFactor(m) : 0;
}

/** How fast R&D works on a project: its team's rates added up, or every researcher's with no project given. A team smaller than the project needs (one moved away) waits. */
export function researchRate(state: GameState, id?: string): number {
  const boss = 1 + staffManagerBonus(state, research.id); // R&D's manager speeds every researcher (Justin, 2026-12-04)
  if (id === undefined) return researchers(state).reduce((n, i) => n + researcherRate(state, i), 0) * boss;
  const p = projectOf(id);
  const team = researchTeam(state, id);
  if (!p || team.length < teamNeeded(p)) return 0;
  return team.reduce((n, i) => n + researcherRate(state, i), 0) * boss;
}

/** Research points a project costs (Justin, 2026-12-04: "a research currency or counter"): its hours x research.pointsPerHour. */
export function researchPoints(p: ResearchProject): number {
  return p.hours * research.pointsPerHour;
}

/** Research points made so far on a project under way (0 if it isn't). */
export function researchPointsDone(state: GameState, id: string): number {
  return ((state.researching[id] ?? 0) / 3600) * research.pointsPerHour;
}

/** Research points R&D makes an hour on a project (or all of them with none given) at today's rate. */
export function researchPointsPerHour(state: GameState, id?: string): number {
  return researchRate(state, id) * research.pointsPerHour;
}

/** How many projects R&D's manager can hold in its queue: one, and one more every managers.slotEvery levels; none without a manager. */
export function queueSize(state: GameState): number {
  return staffManager(state, research.id) ? 1 + staffManagerPerks(state, research.id) : 0;
}

/** Why a project can't be queued ('' if it can): R&D needs a manager with room in its queue, and the project still to do. */
export function queueBlocker(state: GameState, id: string): string {
  if (!staffManager(state, research.id)) return `needs a ${research.name} manager`;
  if (state.researchQueue.includes(id)) return 'queued';
  if (state.researched.includes(id) || id in state.researching) return 'under way';
  return state.researchQueue.length >= queueSize(state) ? 'queue full' : '';
}

/** Adds a project to R&D's queue (its manager starts it once a team is free and the Bananas are there), or takes it out if it's in. */
export function toggleQueued(state: GameState, id: string): boolean {
  if (state.researchQueue.includes(id)) {
    state.researchQueue = state.researchQueue.filter((x) => x !== id);
    return true;
  }
  if (queueBlocker(state, id) || !projectOf(id) || !projectsLeft(state).includes(projectOf(id)!)) return false;
  state.researchQueue.push(id);
  return true;
}

/** R&D's manager starts queued projects, in order, as teams come free (Justin, 2026-12-04); finished or gone ones leave the queue. */
export function runResearchQueue(state: GameState): void {
  state.researchQueue = state.researchQueue.filter((id) => !state.researched.includes(id) && !(id in state.researching) && !!projectOf(id));
  const boss = staffManager(state, research.id);
  if (!boss || monkeyPhase(state, boss).kind !== 'work') return;
  for (const id of [...state.researchQueue]) if (startResearch(state, id)) state.researchQueue = state.researchQueue.filter((x) => x !== id);
}

/** Seconds of real time until a project under way is done at today's rate (Infinity with nobody working on it). */
export function researchSecondsLeft(state: GameState, id: string): number {
  const p = projectOf(id);
  if (!p || !(id in state.researching)) return 0;
  const rate = researchRate(state, id);
  return rate > 0 ? Math.max(0, p.hours * 3600 - state.researching[id]) / rate : Infinity;
}

/** Share of a project under way that's done, 0 to 1. */
export function researchShare(state: GameState, id: string): number {
  const p = projectOf(id);
  return p && id in state.researching ? Math.min(1, state.researching[id] / (p.hours * 3600)) : 0;
}

/** Runs R&D for `seconds`: each project under way gets its team's rate x seconds of work, and finishes when it has enough, freeing its team. */
export function advanceResearch(state: GameState, seconds: number): void {
  if (seconds <= 0) return;
  for (const id of Object.keys(state.researching)) {
    const p = projectOf(id);
    if (!p) continue;
    state.researching[id] += researchRate(state, id) * seconds;
    if (state.researching[id] < p.hours * 3600) continue;
    state.researched.push(p.id);
    if (p.opens === 'accounting') state.accountingOpen = true;
    if (p.keys !== undefined) giveKeyPack(state, p.keys);
    delete state.researching[id];
    for (const i of researchTeam(state, id)) state.monkeys[i].project = '';
    if (p.opens) announce(state, `R&D finished ${p.name}: build its department on the office map.`);
  }
}

/** What finished projects add up to for one effect (see research in config.ts). */
export function researchBonus(state: GameState, effect: 'points' | 'speed' | 'drain' | 'rest' | 'combo' | 'squares' | 'marketing' | 'bombe'): number {
  let n = 0;
  for (const id of state.researched) n += projectOf(id)?.[effect] ?? 0;
  return n;
}

/** HR's office, if built. */
export function hrRoom(state: GameState): Room | undefined {
  return state.office.find((r) => r.kind === 'hr');
}

/** HR monkeys, by index. */
export function hrStaff(state: GameState): number[] {
  return state.monkeys.flatMap((m, i) => (isHR(m) && !m.manager ? [i] : []));
}

/** Managers' offices without a safe yet: where the Manager store's safe goes (one each). */
export function officesWithoutSafe(state: GameState): Room[] {
  return state.office.filter((r) => r.kind === 'office' && !state.furniture.some((f) => f.room === r.id && f.kind === safe.id));
}

/** The genre of the manager's office a piece of furniture stands in ('' if none). */
function officeGenre(state: GameState, index: number): string {
  const room = state.office.find((r) => r.id === state.furniture[index]?.room);
  return room?.kind === 'office' ? room.department : '';
}

/** The safe a piece of furniture is, by its office's genre, once found (undefined: not a safe, or not found yet). */
export function safeAt(state: GameState, index: number): SafeState | undefined {
  return state.furniture[index]?.kind === safe.id ? state.safes[officeGenre(state, index)] : undefined;
}

/**
 * Finds the safe at a piece of furniture (inspecting it): it gets a random
 * combination, and Codebreaking turns to it if it has nothing else to work
 * on. False if it isn't a safe or was found already.
 */
export function findSafe(state: GameState, index: number, rng: Rng = Math.random): boolean {
  if (state.furniture[index]?.kind !== safe.id || safeAt(state, index)) return false;
  const genre = officeGenre(state, index);
  if (!genre) return false; // outside a manager's office a safe stands open and empty
  const level = Object.keys(state.safes).length;
  const lock = lockOf(level);
  let combo = '';
  for (let i = 0; i < lock.length; i++) combo += lock.symbols[Math.min(lock.symbols.length - 1, Math.floor(rng() * lock.symbols.length))];
  state.safes[genre] = { level, combo, tries: 0, open: false, held: '' };
  tidyCodebreaking(state); // Codebreaking turns to it if it's the one thing to do
  return true;
}

/** The lock of the safe found `level`-th (from 0): safes.locks in turn, then one more character of letters and digits each. */
export function lockOf(level: number): { length: number; symbols: string; name: string } {
  const last = safes.locks[safes.locks.length - 1];
  if (level < safes.locks.length) return safes.locks[level];
  const length = last.length + level - safes.locks.length + 1;
  return { length, symbols: last.symbols, name: `a ${length}-character password of letters and digits` };
}

/** Combinations a lock has: symbols ^ length, the tries it takes on average. */
export function lockCombinations(level: number): number {
  const lock = lockOf(level);
  return Math.pow(lock.symbols.length, lock.length);
}

/** Found safes not yet open, by genre, in the order found. */
export function lockedSafes(state: GameState): string[] {
  return Object.keys(state.safes).filter((g) => !state.safes[g].open);
}

/** Whether the scroll has turned up: the first safe opened holds it. */
export function scrollFound(state: GameState): boolean {
  return Object.values(state.safes).some((x) => x.open && x.held === safes.contents[0]);
}

/**
 * The Greek scroll opens the Greek department (Justin, 2026-10-17: "when the
 * first foreign language text is found in the first safe, it unlocks the
 * ability to do translation"): you own the scroll's text, Aristotle's
 * Metaphysics I.4, so its genre has a department; De generatione et
 * corruptione is then for sale like a play. Old saves that found the scroll
 * get it too. Returns whether it just opened.
 */
export function unlockGreek(state: GameState): boolean {
  const play = plays.get(translation.firstText);
  if (!play || !scrollFound(state) || state.owned.some((k) => k.startsWith(`${play.id}:`))) return false;
  for (const sc of play.scenes) state.owned.push(`${play.id}:${sc.key}`);
  state.completed[play.id] ??= [];
  announce(state, `The scroll is in Greek: the Typing Department can make it its goal (Texts) once its text is finished.`);
  return true;
}

/**
 * What Codebreaking can work on (Justin, 2026-12-05): locked safes in the
 * order found, a telegram once the Bombe is built, a message a telegram is
 * paying to decode, and each foreign alphabet with letters still to work out.
 */
export function codebreakTargets(state: GameState): string[] {
  return [
    ...lockedSafes(state),
    ...(bombeBuilt(state) && unreadTelegram(state) ? ['telegram'] : []),
    ...(state.codeMessage ? ['message'] : []),
    ...foreignLanguages(state).filter((l) => nextForeignLetter(state, l)).map(alphabetTarget),
  ];
}

/** A foreign alphabet as a Codebreaking focus ('alphabet:greek'). */
export function alphabetTarget(lang: string): string {
  return `alphabet:${lang}`;
}

/** How long Codebreaking's queue can be: none without a manager, else codebreaking.queueBase plus one every managers.slotEvery levels. */
export function codebreakQueueSize(state: GameState): number {
  return staffManager(state, codebreaking.id) ? codebreaking.queueBase + staffManagerPerks(state, codebreaking.id) : 0;
}

/** Whether Codebreaking's manager fills the focus and queue itself (Manager level codebreaking.autoFillLevel or more). */
export function codebreakAutoFills(state: GameState): boolean {
  const boss = staffManager(state, codebreaking.id);
  return !!boss && boss.managerLevel >= codebreaking.autoFillLevel;
}

/** Puts the whole of Codebreaking on a target now (Justin: one focus for the department, the player's pick); it leaves the queue. */
export function setCodebreakFocus(state: GameState, target: string): boolean {
  if (!codebreakTargets(state).includes(target)) return false;
  state.codebreakFocus = target;
  state.codebreakQueue = state.codebreakQueue.filter((t) => t !== target);
  return true;
}

/** Puts a target at the end of the manager's queue, or takes it out (false: no room, no manager, or it's the focus). */
export function toggleCodebreakQueued(state: GameState, target: string): boolean {
  if (state.codebreakQueue.includes(target)) {
    state.codebreakQueue = state.codebreakQueue.filter((t) => t !== target);
    return true;
  }
  if (!codebreakTargets(state).includes(target) || target === state.codebreakFocus || state.codebreakQueue.length >= codebreakQueueSize(state)) return false;
  state.codebreakQueue.push(target);
  return true;
}

/** Tries a target has left (its next letter, for an alphabet): how a manager ranks what's done soonest. */
export function codebreakWorkLeft(state: GameState, target: string): number {
  if (target === 'telegram') {
    const tg = unreadTelegram(state);
    return tg ? (telegramSettings(state.telegrams.indexOf(tg)) - tg.tested) / (enigma.settingsPerTry * (1 + researchBonus(state, 'bombe'))) : Infinity;
  }
  if (target === 'message') {
    const m = state.codeMessage;
    return m ? (messageTokens(m.n).length - m.words.length) * codeMessageRules.triesPerWord - m.tries : Infinity;
  }
  if (target.startsWith('alphabet:')) {
    const lang = target.slice('alphabet:'.length);
    return alphabetCost(state, lang) - (state.alphabetTries[lang] ?? 0);
  }
  const s = state.safes[target];
  return s ? combinationsLeft(state, s.level) : Infinity;
}

/** What a manager would turn to next: targets not in focus or queued, the soonest done first. */
export function nextCodebreakFocus(state: GameState): string {
  return codebreakTargets(state)
    .filter((t) => t !== state.codebreakFocus && !state.codebreakQueue.includes(t))
    .sort((a, b) => codebreakWorkLeft(state, a) - codebreakWorkLeft(state, b))[0] ?? '';
}

/**
 * Keeps Codebreaking's focus and queue to what can be worked on. Once the
 * focus is done, the queue's first takes over; with nothing queued the
 * department takes the one job there is, or with several waits for the
 * player (Justin, 2026-12-05: the player picks; a manager queues, and later
 * fills the queue itself: see codebreaking.autoFillLevel).
 */
export function tidyCodebreaking(state: GameState): void {
  const targets = codebreakTargets(state);
  const size = codebreakQueueSize(state);
  state.codebreakQueue = state.codebreakQueue.filter((t, k, q) => targets.includes(t) && t !== state.codebreakFocus && q.indexOf(t) === k).slice(0, size);
  const done = state.codebreakFocus !== '' && !targets.includes(state.codebreakFocus);
  if (done) state.codebreakFocus = state.codebreakQueue.shift() ?? '';
  const auto = codebreakAutoFills(state);
  if (!state.codebreakFocus && (auto || targets.length === 1)) state.codebreakFocus = auto ? nextCodebreakFocus(state) : targets[0];
  if (auto) while (state.codebreakQueue.length < size && nextCodebreakFocus(state)) state.codebreakQueue.push(nextCodebreakFocus(state));
  if (done && !state.codebreakFocus && targets.length > 1) announce(state, `${codebreaking.name} is done and waits for its next focus ([f] on its home tab).`);
}

/** Foreign languages the company has texts in, in the order they turn up: Greek (the scroll), then Latin (the Library's book). */
export function foreignLanguages(state: GameState): string[] {
  return ['greek', 'latin'].filter((g) => state.owned.some((k) => plays.get(k.split(':')[0])?.genre === g));
}

/** A foreign alphabet, in the order its letters are worked out (codebreaking.order). */
export function foreignAlphabet(lang: string): string[] {
  return [...(codebreaking.order[lang] ?? '')];
}

/** The letters of a foreign alphabet worked out so far. */
export function foreignLetters(state: GameState, lang: string): string[] {
  return state.foreignLetters[lang] ?? [];
}

/** A foreign alphabet's next letter to work out, if any is left. */
export function nextForeignLetter(state: GameState, lang: string): string | undefined {
  const known = foreignLetters(state, lang);
  return foreignAlphabet(lang).find((c) => !known.includes(c));
}

/** Tries Codebreaking needs for a foreign alphabet's next letter: alphabetTries, x alphabetGrowth for each letter past the first ones. */
export function alphabetCost(state: GameState, lang: string): number {
  return codebreaking.alphabetTries * Math.pow(codebreaking.alphabetGrowth, Math.max(0, foreignLetters(state, lang).length - codebreaking.startLetters));
}

/** Adds a foreign alphabet's next letter, with a LATELY note saying how it came (`how`); returns it ('' with none left). */
export function learnForeignLetter(state: GameState, lang: string, how: string): string {
  const c = nextForeignLetter(state, lang);
  if (!c) return '';
  (state.foreignLetters[lang] ??= []).push(c);
  announce(state, `${how}: the ${codebreaking.languages[lang] ?? lang} letter ${c}.`);
  return c;
}

/** Words owning these letters of a foreign language costs in all: letterShop's share (as lettersWorth) of the short words of its texts they spell. */
export function foreignLettersWorth(lang: string, letters: readonly string[]): number {
  const { wordShare, earlyShare, earlyLetters, shareFall } = letterShop;
  const share = earlyShare + (wordShare - earlyShare) * Math.min(1, Math.max(0, (letters.length - earlyLetters) / shareFall));
  const have = new Set(letters);
  const short = (vocabulary.get(lang) ?? []).filter((w) => w.length <= letterShop.shortWordLength && !isOneLetterRun(w) && [...w].every((c) => have.has(c))).length;
  return Math.ceil(share * short);
}

/** Cost in Words of a foreign language's next letter: what its letters are worth, less what you've paid for them (never below 0). */
export function foreignLetterCost(state: GameState, lang: string): number {
  return Math.max(0, foreignLettersWorth(lang, foreignLetters(state, lang)) - (state.foreignLetterWords[lang] ?? 0));
}

/** A foreign language's letters not yet yours, in alphabetical order. */
export function unknownForeignLetters(state: GameState, lang: string): string[] {
  return foreignAlphabet(lang).filter((c) => !foreignLetters(state, lang).includes(c)).sort();
}

/** Pays for a foreign letter to choose now or later (as bankLetter): not while one waits to be chosen. */
export function bankForeignLetter(state: GameState, lang: string): boolean {
  const cost = foreignLetterCost(state, lang);
  if (!foreignLanguages(state).includes(lang) || (state.foreignFree[lang] ?? 0) > 0 || unknownForeignLetters(state, lang).length === 0 || state.words < cost) return false;
  state.foreignLetterWords[lang] = (state.foreignLetterWords[lang] ?? 0) + cost;
  state.words -= cost;
  state.foreignFree[lang] = 1;
  state.letterGiftFor = '';
  return true;
}

/** Takes a foreign letter you don't know yet: bought now, or with `free` for one already free or paid for (foreignFree). */
export function buyForeignLetter(state: GameState, lang: string, letter: string, free = false): boolean {
  if (!unknownForeignLetters(state, lang).includes(letter)) return false;
  if (!free && !bankForeignLetter(state, lang)) return false;
  if ((state.foreignFree[lang] ?? 0) <= 0) return false;
  state.foreignFree[lang]--;
  (state.foreignLetters[lang] ??= []).push(letter);
  return true;
}

/** Gives each foreign language its first codebreaking.startLetters letters once its first text turns up (Justin, 2026-12-05). */
export function openAlphabets(state: GameState): void {
  for (const lang of foreignLanguages(state)) if (foreignLetters(state, lang).length === 0) state.foreignLetters[lang] = foreignAlphabet(lang).slice(0, codebreaking.startLetters);
}


/** Codebreaking's office, if built. */
export function codebreakingRoom(state: GameState): Room | undefined {
  return state.office.find((r) => r.kind === 'codebreaking');
}

/** Codebreakers, by index. */
export function codebreakers(state: GameState): number[] {
  return state.monkeys.flatMap((m, i) => (isCodebreaker(m) && !m.manager ? [i] : []));
}

/** Whether Codebreaking's office can be built on the office map: a safe has been found and there's no Codebreaking office yet. */
export function canBuildCodebreaking(state: GameState): boolean {
  return !codebreakingRoom(state) && departmentResearched(state, 'codebreaking');
}

/** Bananas for the next codebreaker (before HR's discount on a candidate). */
export function codebreakerCost(state: GameState): number {
  return nextMonkeyCost(state);
}

/** Why a codebreaker can't be hired right now, money aside ('' if one can). */
export function codebreakerBlocker(state: GameState): string {
  const room = codebreakingRoom(state);
  if (!room) return `${codebreaking.name} Department needed`;
  if (codebreakers(state).length >= codebreaking.maxStaff) return `${codebreaking.name} full`;
  return freeSquares(state, room).length > 0 ? '' : 'desk needed';
}

/** Hires a codebreaker into Codebreaking's office, with a desk. */
export function hireCodebreaker(state: GameState, from?: number): boolean {
  const cost = hirePrice(state, codebreakerCost(state), 'codebreaking', from);
  if (codebreakerBlocker(state) || state.currency < cost) return false;
  state.currency -= cost;
  state.monkeysBought[codebreaking.id] = (state.monkeysBought[codebreaking.id] ?? 0) + 1;
  addMonkey(state, { ...takeCandidate(state, from), department: codebreaking.id });
  const room = codebreakingRoom(state)!;
  const square = bestSquares(state, room, true)[0];
  state.furniture.push({ kind: desk.id, room: room.id, x: square[0], y: square[1] });
  return true;
}

/** Combinations a second Codebreaking tries: triesPerSecond for each codebreaker at its desk, more or less by its trait and how it feels about codebreaking. */
export function codebreakingRate(state: GameState): number {
  return (
    codebreakers(state).reduce((n, i) => {
      const m = state.monkeys[i];
      return n + (canReachDesk(state, m) && deskOf(state, i) !== undefined ? codebreaking.triesPerSecond * (1 + traitBonus(state, m, 'speed')) * workFactor(m) * levelFactor(m) : 0);
    }, 0) *
    (1 + staffManagerBonus(state, codebreaking.id))
  );
}

/**
 * Characters of a lock Codebreaking's manager has worked out (Justin,
 * 2026-12-04): one every managers.slotEvery levels, the first ones, never
 * the whole lock.
 */
export function knownCharacters(state: GameState, level: number): number {
  return Math.min(lockOf(level).length - 1, staffManagerPerks(state, codebreaking.id));
}

/** Combinations left to try on a lock: its symbols to the power of the characters not yet worked out. */
export function combinationsLeft(state: GameState, level: number): number {
  const lock = lockOf(level);
  return Math.pow(lock.symbols.length, lock.length - knownCharacters(state, level));
}

/**
 * Codebreaking works on its focus for `seconds`. At a safe every try is a
 * random combination (repeats and all), so each opens it with a chance of 1
 * in its lock's combinations; the chance over all of a stretch's tries is
 * drawn once, so it's exact over any stretch, offline too. Whatever the
 * department, the n-th safe opened holds safes.contents[n - 1] (the first,
 * the Greek scroll). With the Bombe built it can run it on a telegram,
 * testing enigma.settingsPerTry settings a try until it reaches the key; it
 * decodes a paid message word by word (decodeMessage), and works out a
 * foreign alphabet letter by letter (workOutAlphabet).
 */
export function crackSafes(state: GameState, seconds: number, rng: Rng = Math.random): void {
  tidyCodebreaking(state);
  const tries = codebreakingRate(state) * seconds;
  const focus = state.codebreakFocus;
  if (!focus || tries <= 0) return;
  if (focus === 'telegram') {
    const t = unreadTelegram(state);
    if (!t || !bombeBuilt(state)) return;
    t.tested = Math.min(t.keyAt, t.tested + tries * enigma.settingsPerTry * (1 + researchBonus(state, 'bombe')));
    if (t.tested < t.keyAt) return;
    t.read = true;
    state.telegramWait = enigma.hoursBetween * 3600;
  } else if (focus === 'message') decodeMessage(state, tries);
  else if (focus.startsWith('alphabet:')) workOutAlphabet(state, focus.slice('alphabet:'.length), tries);
  else {
    const target = state.safes[focus];
    if (!target || target.open) return;
    const before = Math.floor(target.tries);
    target.tries += tries;
    const n = Math.floor(target.tries) - before;
    if (n <= 0 || rng() >= 1 - Math.pow(1 - 1 / combinationsLeft(state, target.level), n)) return;
    const opened = Object.values(state.safes).filter((x) => x.open).length;
    target.open = true;
    target.held = safes.contents[opened] ?? safes.empty;
    announce(state, `${codebreaking.name} cracked a safe! It held ${target.held}.`);
  }
  tidyCodebreaking(state);
}

/** Codebreaking's tries go into a foreign alphabet: each alphabetCost of them works out its next letter. */
export function workOutAlphabet(state: GameState, lang: string, tries: number): void {
  let have = (state.alphabetTries[lang] ?? 0) + tries;
  while (nextForeignLetter(state, lang) && have >= alphabetCost(state, lang)) {
    have -= alphabetCost(state, lang);
    learnForeignLetter(state, lang, `${codebreaking.name} worked out a letter`);
  }
  state.alphabetTries[lang] = nextForeignLetter(state, lang) ? have : 0;
}

/** A paid message's words, as its template has them (blanks like {N} still in). */
export function messageTokens(n: number): string[] {
  const t = codeMessageRules.templates;
  return t[n % t.length].split(' ');
}

/** Credits a paid message pays once decoded: creditsPerWord for each of its words. */
export function messagePay(n: number): number {
  return codeMessageRules.creditsPerWord * messageTokens(n).length;
}

/** A message's word as it decodes: itself, or for a blank the most recent typed word that fits it ('' if none fits yet). */
function decodeToken(state: GameState, token: string, before: string[]): string {
  const blank = /\{([NVAD])\}/.exec(token);
  if (!blank) return token;
  const fits = [...state.recentWords].reverse().filter((w) => canBe(w, blankTags[blank[1]]));
  const word = fits.find((w) => !before.includes(w)) ?? fits[0]; // a word already in the message only if nothing else fits
  return word ? token.replace(blank[0], word) : '';
}

/**
 * Codebreaking's tries go into the paid message: each word takes
 * codeMessages.triesPerWord, and a blank's word is picked as its decoding
 * starts (Justin: "the monkeys DECODE incoming messages", mad libs from the
 * typists' words). Decoded, it pays its credits and the next offer comes
 * codeMessages.hoursBetween later.
 */
export function decodeMessage(state: GameState, tries: number): void {
  const msg = state.codeMessage;
  if (!msg) return;
  const tokens = messageTokens(msg.n);
  let left = tries;
  while (msg.words.length < tokens.length) {
    if (!msg.current) msg.current = decodeToken(state, tokens[msg.words.length], msg.words);
    if (!msg.current) return; // no fitting word yet: it waits for the typists
    const need = codeMessageRules.triesPerWord - msg.tries;
    if (left < need) {
      msg.tries += left;
      return;
    }
    left -= need;
    msg.words.push(msg.current);
    msg.current = '';
    msg.tries = 0;
  }
  const pay = messagePay(msg.n);
  state.credits += pay;
  state.codeMessages.unshift({ n: msg.n, text: msg.words.join(' '), pay });
  state.codeMessages.splice(codeMessageRules.keep);
  state.codeMessage = null;
  state.messageWait = codeMessageRules.hoursBetween * 3600;
  announce(state, `${codebreaking.name} decoded a message and earned ${pay} credits (Texts, Codes).`);
}

/**
 * Paid messages (Justin, 2026-12-05: after the first telegram is decoded, a
 * telegram "offers money" for decoding messages): one at a time, the first
 * as soon as a telegram is read, each next codeMessages.hoursBetween after
 * the last is decoded, offline too. Returns whether one came.
 */
export function deliverMessages(state: GameState, seconds: number): boolean {
  if (state.codeMessage || !state.telegrams.some((t) => t.read)) return false;
  state.messageWait = Math.max(0, state.messageWait - seconds);
  if (state.messageWait > 0) return false;
  const n = (state.codeMessages[0]?.n ?? -1) + 1;
  state.codeMessage = { n, words: [], current: '', tries: 0 };
  announce(state, `A telegram offers ${messagePay(n)} credits to decode a message (${codebreaking.name}).`);
  return true;
}

/** Whether R&D has built the Bombe, so Codebreaking can work on telegrams. */
export function bombeBuilt(state: GameState): boolean {
  return state.researched.includes('bombe');
}

/** The telegram waiting to be read, if any (one comes at a time). */
export function unreadTelegram(state: GameState): TelegramState | undefined {
  return state.telegrams.find((t) => !t.read);
}

/** Rotor settings the n-th telegram's key hides among (n from 0): each one is harder. */
export function telegramSettings(n: number): number {
  return enigma.settings * Math.pow(enigma.settingsGrowth, n);
}

/** The n-th telegram's plain text (placeholder nonsense, in turn). */
export function telegramText(n: number): string {
  return enigma.telegrams[n % enigma.telegrams.length];
}

/** The n-th telegram as it came: its plain text through the Enigma with its key. */
export function telegramCipher(state: GameState, n: number): string {
  return encipher(state.telegrams[n].key, telegramText(n));
}

/**
 * A knock at the door: the first telegram comes once every department's safe
 * is open (Justin: "after all of the safes are unlocked"), and each next one
 * enigma.hoursBetween after the last is read, offline too. Returns whether
 * one came.
 */
export function deliverTelegrams(state: GameState, seconds: number, rng: Rng = Math.random): boolean {
  const last = state.telegrams[state.telegrams.length - 1];
  if (last) {
    if (!last.read) return false;
    state.telegramWait = Math.max(0, state.telegramWait - seconds);
    if (state.telegramWait > 0) return false;
  } else {
    const found = Object.values(state.safes); // one Typing Department, one manager's office, one safe (Justin, 2026-12-15)
    if (found.length === 0 || !found.every((x) => x.open) || officesWithoutSafe(state).length > 0) return false;
  }
  const n = state.telegrams.length;
  state.telegrams.push({ key: randomKey(enigma.leads + n, rng), tested: 0, keyAt: 1 + Math.floor(rng() * telegramSettings(n)), read: false });
  announce(state, 'A telegram came, in Enigma (Staff store).');
  return true;
}

/** Marketing's office, if built. */
export function marketingRoom(state: GameState): Room | undefined {
  return state.office.find((r) => r.kind === 'marketing');
}

/** Marketing monkeys, by index. */
export function marketers(state: GameState): number[] {
  return state.monkeys.flatMap((m, i) => (isMarketer(m) && !m.manager ? [i] : []));
}

/** Whether Marketing's office can be built on the office map: a Folio has been published (Justin, 2026-12-03) and there's no Marketing office yet. */
export function canBuildMarketing(state: GameState): boolean {
  return !marketingRoom(state) && (state.opensAll || state.published.length > 0);
}

/** Whether a play can be published as a Folio: every line of it written, and not published yet. */
export function canPublish(state: GameState, id: string): boolean {
  return state.playsDone.includes(id) && !state.published.includes(id);
}

/**
 * Publishes a finished play as a Folio, with no reset (Justin, 2026-12-03):
 * the first opens Marketing, and Marketing's monkeys can market it.
 */
export function publishFolio(state: GameState, id: string): boolean {
  if (!canPublish(state, id)) return false;
  state.published.push(id);
  state.folios++;
  if (state.published.length === 1) announce(state, `${getPlay(id)?.title ?? 'The play'} is published as a Folio. Someone should tell people about it: build a ${marketing.name} Department on the office map.`);
  assignMarketing(state);
  return true;
}

/** How many plays a marketer can market: playsEach, and one more for each seniority step (Justin, 2026-12-03). */
export function playsFor(m: MonkeyState, state?: GameState): number {
  if (m.manager) return state ? staffManagerPerks(state, marketing.id) : 0; // Marketing's manager markets one more play every few levels (Justin, 2026-12-04)
  if (m.duty === 'correspondent') return 0; // it answers fan mail instead
  return marketing.playsEach + m.seniority;
}

/** Marketing's monkeys that market plays: its marketers, then its manager once its levels let it. */
function marketingTeam(state: GameState): number[] {
  const boss = staffManager(state, marketing.id);
  return [...marketers(state), ...(boss ? [state.monkeys.indexOf(boss)] : [])];
}

/** Published plays no marketer markets yet. */
export function unmarketed(state: GameState): string[] {
  const taken = new Set(marketingTeam(state).flatMap((i) => state.monkeys[i].markets));
  return state.published.filter((id) => !taken.has(id));
}

/** Marketers take unmarketed published plays on their own, in the order they joined, up to playsFor each; plays no longer published are dropped. */
export function assignMarketing(state: GameState): void {
  const seen = new Set<string>();
  for (const i of marketingTeam(state)) {
    const m = state.monkeys[i];
    m.markets = m.markets.filter((id) => state.published.includes(id) && !seen.has(id)).slice(0, playsFor(m, state));
    for (const id of m.markets) seen.add(id);
  }
  for (const i of marketingTeam(state)) {
    const m = state.monkeys[i];
    for (const id of state.published) {
      if (m.markets.length >= playsFor(m, state)) break;
      if (seen.has(id)) continue;
      m.markets.push(id);
      seen.add(id);
    }
  }
}

/** Bananas for the next marketing monkey (before HR's discount on a candidate). */
export function marketingCost(state: GameState): number {
  return nextMonkeyCost(state);
}

/** Why a marketing monkey can't be hired right now, money aside ('' if one can). */
export function marketingBlocker(state: GameState): string {
  const room = marketingRoom(state);
  if (!room) return 'Marketing Department needed';
  if (marketers(state).length >= marketing.maxStaff) return 'Marketing full';
  return freeSquares(state, room).length > 0 ? '' : 'desk needed';
}

/** Hires a marketing monkey into Marketing's office, with a desk. */
export function hireMarketer(state: GameState, from?: number, role = 'marketer'): boolean {
  const cost = hirePrice(state, marketingCost(state), 'marketing', from);
  if (marketingBlocker(state) || state.currency < cost) return false;
  if (role === 'correspondent' && marketingInRole(state, 'correspondent').length > 0) return false; // one at a time
  state.currency -= cost;
  state.monkeysBought[marketing.id] = (state.monkeysBought[marketing.id] ?? 0) + 1;
  addMonkey(state, { ...takeCandidate(state, from), department: marketing.id, duty: role === 'correspondent' ? 'correspondent' : '' });
  const room = marketingRoom(state)!;
  const square = bestSquares(state, room, true)[0];
  state.furniture.push({ kind: desk.id, room: room.id, x: square[0], y: square[1] });
  return true;
}

/** Bananas a second one marketer earns: royalties on the lines of every play it markets, more or less by how it feels about marketing, its trait and its level, raised by tactics; nothing away from its desk. */
export function marketerRoyalties(state: GameState, i: number): number {
  const m = state.monkeys[i];
  if (!isMarketer(m) || !canReachDesk(state, m) || deskOf(state, i) === undefined) return 0;
  const lines = m.markets.reduce((n, id) => n + (getPlay(id)?.lines.length ?? 0), 0);
  return lines * marketing.perLine * workFactor(m) * (1 + traitBonus(state, m, 'speed')) * levelFactor(m) * (1 + researchBonus(state, 'marketing')) * (1 + staffManagerBonus(state, marketing.id));
}

/** Credits a second Marketing earns (Justin, 2026-12-05: royalties in credits): royalties on the published plays its marketers (and manager) market. */
export function royalties(state: GameState): number {
  return marketingTeam(state).reduce((n, i) => n + marketerRoyalties(state, i), 0);
}

/** Marketing's workers in a role ('marketer' or 'correspondent'), by index. */
export function marketingInRole(state: GameState, role: string): number[] {
  return marketers(state).filter((i) => (state.monkeys[i].duty === 'correspondent' ? 'correspondent' : 'marketer') === role);
}

/** Notes a word a typist finished, for fan mail's blanks: English words only, the last 50. */
function noteRecentWord(state: GameState, word: string): void {
  if (!/^[A-Z]{2,}$/.test(word)) return;
  state.recentWords.push(word);
  if (state.recentWords.length > 50) state.recentWords.splice(0, state.recentWords.length - 50);
}

/** Marketing's Correspondent at its desk, if any (see fanMail in config.ts). */
export function correspondent(state: GameState): MonkeyState | undefined {
  return marketingInRole(state, 'correspondent')
    .filter((i) => canReachDesk(state, state.monkeys[i]) && deskOf(state, i) !== undefined)
    .map((i) => state.monkeys[i])[0];
}

/** A blank's part of speech, as grammar.ts tags it: {N} noun, {V} verb, {A} adjective, {D} adverb (fan mail's and paid messages'). */
const blankTags: Record<string, string> = { N: 'N', V: 'V', A: 'J', D: 'R' };

/** A fan mail template's blanks, in order: N, V, A or D (see fanMail in config.ts). */
export function blanksOf(template: number): string[] {
  return [...(fanMailRules.templates[template] ?? '').matchAll(/\{([NVAD])\}/g)].map((x) => x[1]);
}

/** A reply as written so far: the template with its blanks filled (lowercase), unfilled ones as ____. */
export function fanReplyText(letter: { from: FanSender; template: number; words: string[] }): string {
  let k = 0;
  const text = (fanMailRules.templates[letter.template] ?? '').replace(/\{(name|[NVAD])\}/g, (_, x: string) => (x === 'name' ? letter.from.name : (letter.words[k++]?.toLowerCase() ?? '____')));
  return text.replace(/(^Dear [^,]+, |[.!?] )([a-z])/g, (_, before: string, c: string) => before + c.toUpperCase()); // sentences start with a capital
}

/** Seconds a Correspondent takes for a blank: fanMail.secondsPerBlank, quicker by its feeling about marketing, trait and level. */
export function secondsPerBlank(state: GameState, m: MonkeyState): number {
  return fanMailRules.secondsPerBlank / (workFactor(m) * (1 + traitBonus(state, m, 'speed')) * levelFactor(m));
}

/** Starts the reply to letter `index` of the pile: the pile goes, and the next comes a real day after this one began. */
export function answerFanLetter(state: GameState, index: number): boolean {
  const fm = state.fanMail;
  const from = fm.pile[index];
  if (!from || fm.letter) return false;
  fm.letter = { from, template: fm.replies.length % fanMailRules.templates.length, words: [], wait: 0 };
  fm.pile = [];
  fm.wait = fanMailRules.replyEverySeconds;
  return true;
}

/**
 * Fan mail for `seconds` (Justin, 2026-12-05): a new pile once a real day has
 * passed since the last reply began and a Correspondent is free (Marketing's
 * manager answers one on its own), and the Correspondent fills the reply's
 * blanks, one every secondsPerBlank, each with the most recent word any
 * typist finished that fits its part of speech. Just for fun: no rewards.
 */
export function writeFanMail(state: GameState, seconds: number, rng: Rng): void {
  const fm = state.fanMail;
  fm.wait = Math.max(0, fm.wait - seconds);
  const writer = correspondent(state);
  if (!writer) return;
  if (!fm.letter && fm.pile.length === 0 && fm.wait <= 0) {
    const pick = <T>(list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
    const [lo, hi] = fanMailRules.ages;
    fm.pile = Array.from({ length: fanMailRules.pileSize }, () => ({ name: `${pick(fanMailRules.firstNames)} ${pick(fanMailRules.lastNames)}`, age: lo + Math.floor(rng() * (hi - lo + 1)) }));
    if (!staffManager(state, marketing.id)) announce(state, `Fan mail came to ${marketing.name}: pick one to answer.`);
  }
  if (!fm.letter && fm.pile.length > 0 && staffManager(state, marketing.id)) answerFanLetter(state, Math.floor(rng() * fm.pile.length));
  const letter = fm.letter;
  if (!letter) return;
  const blanks = blanksOf(letter.template);
  letter.wait -= seconds;
  while (letter.wait <= 0 && letter.words.length < blanks.length) {
    const tag = blankTags[blanks[letter.words.length]];
    const last = letter.words[letter.words.length - 1];
    const fits = [...state.recentWords].reverse().filter((w) => canBe(w, tag));
    const word = fits.find((w) => w !== last) ?? fits[0]; // the same word twice running only if nothing else fits
    if (!word) {
      letter.wait = 0; // no fitting word yet: it looks again next time
      break;
    }
    letter.words.push(word);
    letter.wait += secondsPerBlank(state, writer);
  }
  if (letter.words.length < blanks.length) return;
  fm.replies.unshift({ from: letter.from, text: fanReplyText(letter) });
  fm.replies.splice(fanMailRules.keepReplies);
  fm.letter = null;
  announce(state, `${marketing.name} answered ${letter.from.name}'s fan letter (Texts, Fan mail).`);
}

/** Whether HR's office can be built on the office map: a manager has been hired and there's no HR office yet. */
export function canBuildHR(state: GameState): boolean {
  return !hrRoom(state) && departmentResearched(state, 'hr');
}

/** Points for the next HR monkey. */
export function hrCost(state: GameState): number {
  return nextMonkeyCost(state);
}

/** Why an HR monkey can't be hired right now, money aside ('' if one can). */
export function hrBlocker(state: GameState): string {
  const room = hrRoom(state);
  if (!room) return `${hr.name} Department needed`;
  if (hrStaff(state).length >= hr.maxStaff) return `${hr.short} full`;
  return freeSquares(state, room).length > 0 ? '' : 'desk needed';
}

/** Hires an HR monkey into HR's office, with a desk. */
export function hireHR(state: GameState, from?: number, role = 'recruiter'): boolean {
  const cost = hirePrice(state, hrCost(state), 'hr', from);
  if (hrBlocker(state) || state.currency < cost) return false;
  state.currency -= cost;
  state.monkeysBought[hr.id] = (state.monkeysBought[hr.id] ?? 0) + 1;
  addMonkey(state, { ...takeCandidate(state, from), department: hr.id, duty: hr.roles.some((r) => r.id === role) ? role : 'recruiter' });
  const room = hrRoom(state)!;
  const square = bestSquares(state, room, true)[0];
  state.furniture.push({ kind: desk.id, room: room.id, x: square[0], y: square[1] });
  return true;
}

/** An HR monkey's role (an hr.roles id): a Recruiter unless it was made a Negotiator. */
export function hrRole(m: MonkeyState): string {
  return hr.roles.some((r) => r.id === m.duty) ? m.duty : 'recruiter';
}

/** HR monkeys in a role, by index. */
export function hrInRole(state: GameState, role: string): number[] {
  return hrStaff(state).filter((i) => hrRole(state.monkeys[i]) === role);
}

/**
 * HR monkeys at work (those who can reach their desks), each counted more or
 * less by how it feels about HR; with a role given, only that role's, each
 * counted for its level too.
 */
export function hrWorking(state: GameState, role?: string): number {
  return (role ? hrInRole(state, role) : hrStaff(state))
    .filter((i) => canReachDesk(state, state.monkeys[i]) && deskOf(state, i) !== undefined)
    .reduce((n, i) => n + workFactor(state.monkeys[i]) * (role ? levelFactor(state.monkeys[i]) : 1), 0);
}

/** Happiness HR adds to every typing monkey: every HR monkey, whatever its role. */
export function hrHappiness(state: GameState): number {
  return hrWorking(state) * hr.happierEach + staffManagerBonus(state, hr.id); // its manager adds to it (Justin, 2026-12-04)
}

/** How much cheaper HR's Negotiators make new monkeys (0.1 = 10%). */
export function hrDiscount(state: GameState): number {
  return Math.min(0.9, hrWorking(state, 'negotiator') * hr.discountEach);
}

/** How much lower HR's Negotiators talk a new monkey's starting pay (0.1 = paid 10% less), for good. */
export function hrPayCut(state: GameState): number {
  return Math.min(hr.maxPayCut, hrWorking(state, 'negotiator') * hr.payCutEach);
}

/** How much better the Recruiters' candidates are: the Recruiters' levels at work, added up (each counted by how it feels about HR). */
function recruiterLevels(state: GameState): number {
  return hrInRole(state, 'recruiter')
    .filter((i) => canReachDesk(state, state.monkeys[i]) && deskOf(state, i) !== undefined)
    .reduce((n, i) => n + state.monkeys[i].level * workFactor(state.monkeys[i]), 0);
}

/** A stat's name in lower case ('wits'). */
export function statName(id: string): string {
  return (monkeyStats.stats.find((st) => st.id === id)?.name ?? id).toLowerCase();
}

/** How many of candidates' stats show (Justin, 2026-12-15 defaults): hr.statsSeen with Recruiters at work, one more per hr.seenPerLevels of their levels, up to all. */
export function candidateStatsSeen(state: GameState): number {
  if (!hrAtWork(state)) return 0;
  return Math.min(monkeyStats.stats.length, hr.statsSeen + Math.floor(recruiterLevels(state) / hr.seenPerLevels));
}

/** The Recruiters' pull on new candidates: stat points added to each of their stats, and the chance of a bad trait or feeling drawn again. */
export function recruiting(state: GameState): { stat: number; better: number } {
  const levels = recruiterLevels(state);
  return { stat: levels * hr.statPerLevel, better: Math.min(hr.maxBetter, levels * hr.betterPerLevel) };
}

/**
 * The coin flip, just for fun (Justin, 2026-10-14: "flip a coin and bet to
 * double all of their points or lose all of their points"): heads (a
 * flipChance chance) doubles every banana you have, tails loses them
 * all. Needs some bananas. Returns whether it won, or null if there was
 * nothing to bet.
 */
export function flipCoin(state: GameState, rng: Rng): boolean | null {
  if (state.currency <= 0) return null;
  const won = rng() < flipChance(state);
  if (won) {
    state.currency *= 2; // winnings don't count as earned, so they unlock no earning achievements
    state.stats.flipsWon++;
  } else {
    state.currency = 0;
    state.stats.flipsLost++;
  }
  checkAchievements(state);
  return won;
}

/** Heads' chance on the coin flip: coinFlip.winChance, plus perThing for every achievement, scene, act and play finished and flip won. */
export function flipChance(state: GameState): number {
  const things = state.achievements.length + state.scenesDone.length + state.actsDone.length + state.playsDone.length + state.stats.flipsWon;
  return Math.min(coinFlip.maxChance, coinFlip.winChance + coinFlip.perThing * things);
}

/** How many candidates HR shows: candidatesBase plus one per HR monkey, up to maxCandidates. */
export function candidateCount(state: GameState): number {
  return Math.min(hr.maxCandidates, hr.candidatesBase + hrInRole(state, 'recruiter').length + staffManagerPerks(state, hr.id));
}

/**
 * The candidate Monkey Resources' manager picks (Justin, 2026-12-04: it
 * "shortlists"): the best at the job it suits best (stats and feeling) among
 * those you can afford at priceOf, else the best of all. -1 with no manager
 * or nobody.
 */
export function managerPick(state: GameState, priceOf: (i: number) => number): number {
  if (!staffManager(state, hr.id) || state.candidates.length === 0) return -1;
  const quality = (c: Candidate) => Math.max(...monkeyStats.jobs.map((j) => candidateFactor(c, j.id)));
  const order = state.candidates.map((c, i) => ({ i, q: quality(c), price: priceOf(i) })).sort((a, b) => b.q - a.q);
  return (order.find((c) => c.price <= state.currency) ?? order[0]).i;
}

/** `n` new monkeys to choose from, with their hidden stats and trait (none of them temps). */
export function newCandidates(state: GameState, n: number, rng: Rng): Candidate[] {
  const pool = { ...state, monkeys: Array.from({ length: n }, createMonkey) };
  giveTraits(pool, rng);
  // Recruiters' levels draw better candidates (Justin, 2026-12-03): more points in every stat, and fewer bad traits and feelings.
  const { stat, better } = recruiting(state);
  const bad = new Set(monkeyStats.feelings.filter((f) => f.bonus < 0).map((f) => f.id));
  for (const m of pool.monkeys) {
    m.stats = Object.fromEntries(Object.entries(m.stats).map(([id, v]) => [id, Math.min(monkeyStats.max, Math.round(v + stat))]));
    if (hr.badTraits.includes(m.trait) && rng() < better) m.trait = pickTrait(rng, hr.badTraits);
    for (const [job, f] of Object.entries(m.jobs)) if (bad.has(f) && rng() < better) m.jobs = { ...m.jobs, [job]: 'fine' };
  }
  return pool.monkeys.map(({ trait, stats, jobs }) => ({ trait, stats, jobs, tempLeft: 0 }));
}

/**
 * Bananas a new room costs besides its Sentences: for a department's first
 * room, which brings its first monkey, departmentHire x the next hire's price
 * (Justin, 2026-11-27); else nothing.
 */
export function roomHireCost(state: GameState, kind: Room['kind'], genre?: string): number {
  const post = kind === 'department' ? (genre ?? '') : roomPost[kind];
  return post && !state.freeHires.includes(post) ? Math.ceil(nextMonkeyCost(state) * monkeyShop.departmentHire) : 0;
}

/** The staff department that works in a kind of room. */
const roomPost: Partial<Record<Room['kind'], string>> = { lab: research.id, hr: hr.id, marketing: marketing.id, codebreaking: codebreaking.id, records: records.id, accounting: accountingRules.id };

/** The job a post's applicants are for (a monkeyStats.jobs id): a staff department's own, else typing. */
export function applicantJob(post: string): string {
  return Object.values(roomPost).includes(post) ? post : 'typing';
}

/**
 * Takes applicant `i` (of state.applicants) as the free first monkey of the
 * department they're for, at a desk in its room (paid for with the room:
 * see roomHireCost).
 */
export function takeApplicant(state: GameState, i: number): boolean {
  const c = state.applicants[i];
  const post = state.applicantsFor;
  const room = applicantJob(post) === 'typing' ? departmentRoom(state, post as Genre) : staffRoom(state, post);
  if (!c || !room) return false;
  const { trait, stats, jobs } = c;
  addMonkey(state, { trait, stats: { ...stats }, jobs: { ...jobs }, department: post });
  seatAtNewDesk(state, state.monkeys.length - 1, room);
  noteManagerChairs(state);
  state.applicants = [];
  state.applicantsFor = '';
  return true;
}

/** Draws new lists of candidates and temps every refreshHours while HR is at work (the first right away). */
export function drawCandidates(state: GameState, seconds: number, rng: Rng): void {
  if (!hrAtWork(state)) return;
  state.candidatesIn -= seconds;
  if (state.candidatesIn > 0) return;
  state.candidates = newCandidates(state, candidateCount(state), rng);
  // Temps: better stats, a helpful trait, happy in any job.
  const pick = <T>(list: T[]) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  state.temps = Array.from({ length: hr.tempsOffered }, () => ({
    trait: pick(hr.tempTraits),
    stats: rollStats(rng, hr.tempStatTotal),
    jobs: Object.fromEntries(monkeyStats.jobs.map((j) => [j.id, pick(hr.tempFeelings)])),
    tempLeft: hr.tempHours * 3600,
    luck: rng(),
  }));
  state.candidatesIn = hr.refreshHours * 3600;
}

/** Temp `i` (of state.temps) as the monkey it would be at work: its typewriter, and the best skill that allows, up to the office's best. */
export function tempMonkey(state: GameState, i: number, genre?: Genre): MonkeyState | undefined {
  const c = state.temps[i];
  if (!c) return undefined;
  const { luck, ...stats } = c;
  const m: MonkeyState = { ...createMonkey(), ...stats, jobs: { ...stats.jobs }, typewriter: tempTypewriter(state, luck ?? 0), department: genre ?? departmentGenres(state)[0] ?? '' };
  const best = Math.max(0, ...state.monkeys.filter((o) => isTypist(o) && !isTemp(o)).map((o) => o.skill));
  m.skill = Math.min(best, skillCap(m));
  // A temp comes as trained as the office's best-trained typist, as it came with everyone's starting combo before training.
  m.training = Math.max(0, ...state.monkeys.filter((o) => isTypist(o) && !isTemp(o)).map((o) => o.training));
  return m;
}

/** Bananas temp `i` should make while it stays: the office's recent Bananas per letter, times the letters it types at full energy. */
export function tempEarnings(state: GameState, i: number): number {
  const m = tempMonkey(state, i);
  if (!m) return 0;
  const letters = state.monkeys.reduce((n, o) => n + (isTypist(o) && canReachDesk(state, o) ? monkeySpeed(state, o) : 0), 0);
  return letters > 0 ? (state.bananaRate / letters) * monkeySpeed(state, m) * m.tempLeft : 0;
}

/** A temp's price: tempShare of what it should make, less HR's discount, and at least tempMinPrice. */
export function tempPrice(state: GameState, i: number): number {
  return Math.max(hr.tempMinPrice, Math.ceil(tempEarnings(state, i) * hr.tempShare * (1 - hrDiscount(state))));
}

/** Hires temp `i` into a typing department with room for it: not a hire, so the next hire's price stays, and no letter. */
export function hireTemp(state: GameState, i: number, genre?: Genre): boolean {
  const dept = genre ?? departmentGenres(state)[0] ?? '';
  const m = tempMonkey(state, i, (dept || undefined) as Genre | undefined);
  if (tempBlocker(state) || !m || state.currency < tempPrice(state, i)) return false;
  state.currency -= tempPrice(state, i);
  const { number: _, name: __, ...fields } = m;
  addMonkey(state, { ...fields, department: dept }); // at the next free annex desk (see deskOf)
  state.temps.splice(i, 1);
  return true;
}

/** The Temp Annex, if built: where temps sit (Justin, 2027-01-01). */
export function annexRoom(state: GameState): Room | undefined {
  return state.office.find((r) => r.kind === 'annex');
}

/** Whether the Temp Annex can be built on the office map: there's a Monkey Resources room (temps come from it) and no annex yet. */
export function canBuildAnnex(state: GameState): boolean {
  return !annexRoom(state) && (state.opensAll || !!hrRoom(state));
}

/** The temps at work, by index: each takes an annex desk, in this order. */
export function annexTemps(state: GameState): number[] {
  return state.monkeys.flatMap((m, i) => (isTemp(m) ? [i] : []));
}

/** Why a temp can't be hired now, money aside ('' if it can): it needs a free desk in the Temp Annex. */
export function tempBlocker(state: GameState): string {
  const annex = annexRoom(state);
  if (!annex) return `${hr.annexName} needed`;
  return roomDesks(state, annex).length > annexTemps(state).length ? '' : 'no free desk';
}

/** Sentences for the next annex desk: annexDeskCost x annexDeskGrowth for each one bought before (the first desks come free with the room). */
export function annexDeskCost(state: GameState): number {
  const annex = annexRoom(state);
  const bought = annex ? Math.max(0, roomDesks(state, annex).length - hr.annexDesks) : 0;
  return Math.ceil(hr.annexDeskCost * Math.pow(hr.annexDeskGrowth, bought));
}

/** Why another annex desk can't be bought now, money aside ('' if it can). */
export function annexDeskBlocker(state: GameState): string {
  const annex = annexRoom(state);
  if (!annex) return `${hr.annexName} needed`;
  return freeSquares(state, annex).length > 0 ? '' : 'no free square';
}

/** Stands an empty desk on the annex's best free square. */
function addAnnexDesk(state: GameState): boolean {
  const annex = annexRoom(state);
  const square = annex && bestSquares(state, annex, true)[0];
  if (!annex || !square) return false;
  state.furniture.push({ kind: desk.id, room: annex.id, x: square[0], y: square[1] });
  return true;
}

/** Buys an empty desk for the Temp Annex with Sentences, for one more temp at a time. */
export function buyAnnexDesk(state: GameState): boolean {
  const cost = annexDeskCost(state);
  if (annexDeskBlocker(state) || state.sentences < cost) return false;
  state.sentences -= cost;
  return addAnnexDesk(state);
}

/**
 * What a candidate's stats do to its price for a job: (average of the job's
 * stats and stamina) x (1 + its feeling about the job), squared. About 2x for
 * the best, a quarter for the worst.
 */
export function candidateFactor(c: Candidate, job: string): number {
  const f = jobFeeling({ ...createMonkey(), ...c }, job);
  const fit = recipeFactor(c, monkeyStats.recipes[job] ?? monkeyStats.recipes.typing);
  return Math.pow(((fit + statFactor(c, 'stamina')) / 2) * (1 + f.bonus), 2);
}

/** A hire's price: the job's price, times the candidate's factor when hiring one (from: its index in state.candidates). */
export function hirePrice(state: GameState, base: number, job: string, from?: number): number {
  const c = from === undefined ? undefined : state.candidates[from];
  return c ? Math.ceil(base * candidateFactor(c, job)) : base;
}

/** A job a monkey can be hired for (a monkeyStats.jobs id). */
export type Job = 'typing' | 'managing' | 'research' | 'hr' | 'marketing' | 'codebreaking' | 'records' | 'accounting';

/**
 * A place a monkey can work: typing for a department, its manager's chair,
 * or a seat in R&D, HR, Marketing, Codebreaking or Records. `id` is the genre (typing),
 * `boss:<genre>` (managing) or the staff department's id. `have` of `max`
 * places are taken; `blocked` says why nobody can go there now ('' if they can).
 */
export interface Post {
  id: string;
  job: Job;
  genre?: Genre;
  have: number;
  max: number;
  blocked: string;
}

/** Why a staff department can't take another monkey, money aside: no office, full, or no square for a desk. */
function staffBlocker(room: Room | undefined, have: number, max: number, state: GameState, needed: string): string {
  if (!room) return needed;
  if (have >= max) return 'full';
  return freeSquares(state, room).length > 0 ? '' : 'desk needed';
}

/**
 * Every place a monkey could work, for hiring (with managers' chairs) or
 * moving a monkey (without): each department with its count of how many it holds.
 */
export function posts(state: GameState, managing = true): Post[] {
  const open = departmentGenres(state);
  const typing: Post[] = (open.length > 0 ? open : [undefined]).map((g) => {
    const have = departmentTypists(state, g);
    const blocked = have >= departmentRules.maxTypists ? 'full' : !departmentRoom(state, g) ? 'room needed' : hasDeskSpace(state, g) ? '' : 'desk needed';
    return { id: g ?? '', job: 'typing', genre: g, have, max: departmentRules.maxTypists, blocked };
  });
  // A department's manager's chair shows once it has an office or the monkeys for one, as the shop did.
  const bosses: Post[] = !managing
    ? []
    : open
        .filter((g) => officeOf(state, g) || managerChairOpen(state, g))
        .map((g) => ({ id: `boss:${g}`, job: 'managing', genre: g, have: managerOf(state, g) ? 1 : 0, max: 1, blocked: managerOf(state, g) ? 'full' : managerBlocker(state, g) }));
  const staff: Post[] = [
    ...(state.researchOpen ? [{ id: research.id, job: 'research' as Job, have: researchers(state).length, max: research.maxResearchers, room: labRoom(state), name: 'lab needed' }] : []),
    // HR's roles (Justin, 2026-12-03), each its own post, sharing HR's seats: have counts the role, full counts them all.
    ...(hrRoom(state) ? hr.roles.map((r) => ({ id: `${hr.id}:${r.id}`, job: 'hr' as Job, have: hrInRole(state, r.id).length, max: hr.maxStaff, full: hrStaff(state).length >= hr.maxStaff, room: hrRoom(state), name: `${hr.name} Department needed` })) : []),
    // Marketing's roles (Justin, 2026-12-05), as HR's: Marketers and one Correspondent, sharing its seats.
    ...(marketingRoom(state)
      ? marketing.roles.map((r) => ({ id: r.id === 'marketer' ? marketing.id : `${marketing.id}:${r.id}`, job: 'marketing' as Job, have: marketingInRole(state, r.id).length, max: r.id === 'correspondent' ? 1 : marketing.maxStaff, full: marketers(state).length >= marketing.maxStaff, room: marketingRoom(state), name: `${marketing.name} Department needed` }))
      : []),
    ...(codebreakingRoom(state) ? [{ id: codebreaking.id, job: 'codebreaking' as Job, have: codebreakers(state).length, max: codebreaking.maxStaff, room: codebreakingRoom(state), name: `${codebreaking.name} Department needed` }] : []),
    ...(recordsRoom(state) ? [{ id: records.id, job: 'records' as Job, have: recorders(state).length, max: records.maxStaff, room: recordsRoom(state), name: `${records.name} Department needed` }] : []),
    ...(accountingRoom(state) ? [{ id: accountingRules.id, job: 'accounting' as Job, have: clerks(state).length, max: accountingRules.duties.filter((d) => dutyOpen(state, d.id)).length, room: accountingRoom(state), name: `${accountingRules.name} Department needed` }] : []),
  ].map(({ room, name, full, ...p }: Omit<Post, 'blocked'> & { room?: Room; name: string; full?: boolean }) => ({ ...p, blocked: staffBlocker(room, full ? p.max : p.have, p.max, state, name) }));
  return inRevealOrder(state, [...typing, ...bosses, ...staff], (p) => `post:${p.id}`);
}

/** The usual price of a hire for a post, before a candidate's stats change it. */
export function postCost(state: GameState, post: Post): number {
  if (post.job === 'managing') return managerCost(state, post.genre!);
  if (post.job === 'research') return researcherCost(state);
  if (post.job === 'hr') return hrCost(state);
  if (post.job === 'marketing') return marketingCost(state);
  if (post.job === 'codebreaking') return codebreakerCost(state);
  if (post.job === 'records') return recorderCost(state);
  if (post.job === 'accounting') return clerkCost(state);
  return nextMonkeyCost(state, post.genre);
}

/** Hires a monkey for a post: candidate `from` on HR's list, or someone unseen (random stats and trait). */
export function hireFor(state: GameState, post: Post, from?: number): boolean {
  if (!hiringOpen(state)) return false;
  if (post.job === 'managing') return hireManager(state, post.genre, from);
  if (post.job === 'research') return hireResearcher(state, from);
  if (post.job === 'hr') return hireHR(state, from, post.id.split(':')[1]);
  if (post.job === 'marketing') return hireMarketer(state, from, post.id.split(':')[1]);
  if (post.job === 'codebreaking') return hireCodebreaker(state, from);
  if (post.job === 'records') return hireRecorder(state, from);
  if (post.job === 'accounting') return hireClerk(state, from);
  return buyMonkey(state, post.genre, from);
}

/** Every monkey of a staff department, its manager included, in the order they joined: their desks go in this order. */
export function staffMembers(state: GameState, id: string): number[] {
  return state.monkeys.flatMap((m, i) => (m.department === id ? [i] : []));
}

/** The room a staff department works in, by its id. */
function staffRoom(state: GameState, id: string): Room | undefined {
  return id === research.id ? labRoom(state) : id === hr.id ? hrRoom(state) : id === marketing.id ? marketingRoom(state) : id === codebreaking.id ? codebreakingRoom(state) : id === records.id ? recordsRoom(state) : id === accountingRules.id ? accountingRoom(state) : undefined;
}

/** The post a monkey works at now, by its id (as in posts). */
export function postOf(state: GameState, m: MonkeyState): string {
  if (isHR(m)) return `${hr.id}:${hrRole(m)}`;
  if (isMarketer(m) && m.duty === 'correspondent' && !m.manager) return `${marketing.id}:correspondent`;
  if (isStaff(m)) return m.department;
  const g = monkeyGenre(state, m) ?? '';
  return m.manager ? `boss:${g}` : g;
}

/**
 * Moves a monkey to another department, typing or staff (see posts), with
 * its desk. A manager who moves is demoted: it goes back to typing (or to
 * its new job) and loses its manager upgrades and streak (Justin, 2026-11-30).
 */
export function moveMonkeyTo(state: GameState, index: number, postId: string): boolean {
  const m = state.monkeys[index];
  const post = posts(state, false).find((p) => p.id === postId);
  const roleChange = (post?.job === 'hr' && isHR(m)) || (post?.job === 'marketing' && !!m && isMarketer(m)); // a role in the same room
  if (!m || !post || (post.blocked && !(roleChange && post.blocked === 'full')) || postOf(state, m) === postId) return false;
  if (postId === `${marketing.id}:correspondent` && marketingInRole(state, 'correspondent').length > 0) return false; // one Correspondent
  noteManagerChairs(state); // the chair stays open after the department shrinks
  const [dept, role] = post.id.split(':');
  const sameRoom = roleChange; // an HR or Marketing monkey changing roles keeps its desk
  // Its desk moves with it (a manager's desk stays in its office).
  if (!sameRoom) removeDesk(state, index);
  if (m.manager) stepDown(state, m);
  m.department = post.job === 'hr' || post.job === 'marketing' ? dept : post.id;
  if (post.job === 'hr') m.duty = role;
  if (post.job === 'marketing') m.duty = role ?? '';
  if (post.job === 'marketing') assignMarketing(state);
  m.project = '';
  if (!sameRoom) seatAtNewDesk(state, index, post.job === 'typing' ? departmentRoom(state, post.genre) : staffRoom(state, m.department));
  return true;
}

/**
 * Where a manager can go if demoted (Justin, 2026-11-30): every department,
 * typing or staff, with an open seat, its own department's typing desks
 * included. Empty means it has to be fired instead.
 */
export function demotePosts(state: GameState, index: number): Post[] {
  const m = state.monkeys[index];
  if (!m?.manager) return [];
  return posts(state, false).filter((p) => !p.blocked && p.id !== postOf(state, m));
}

/**
 * Demotes a manager into a department with an open seat (see demotePosts):
 * it loses its manager upgrades, and its department's chair stays open for
 * another monkey to be promoted or hired.
 */
export function demoteManager(state: GameState, index: number, postId: string): boolean {
  if (!state.monkeys[index]?.manager) return false;
  return moveMonkeyTo(state, index, postId);
}

/**
 * A manager stops managing (demoted, swapped or let go): it loses every
 * manager upgrade (Justin, 2026-12-02: "monkeys should lose all manager
 * upgrade progress upon being demoted"), and its department's word slots go
 * with it.
 */
function stepDown(state: GameState, m: MonkeyState): void {
  const staff = isStaff(m);
  const genre = monkeyGenre(state, m);
  m.manager = false;
  if (staff) {
    m.managerLevel = 0;
    m.markets = [];
    if (isResearcher(m)) state.researchQueue = []; // the queue was the manager's
    return;
  }
  if (m.target) unpin(state, m.target);
  m.target = null;
  m.managerLevel = 0;
  m.sentenceStreak = 0;
  m.slotWait = 0;
  state.slots = state.slots.filter((x) => slotGenre(state, x) !== genre);
}

/**
 * Promotes a typist in a department that already has a manager (Justin,
 * 2026-12-02: "demote a monkey from manager, and promote a different monkey
 * instead"): they trade places. The old manager takes a typing desk and loses
 * its upgrades and slots; the new one starts with none.
 */
export function canSwapManager(state: GameState, index: number): boolean {
  const m = state.monkeys[index];
  if (m && isStaff(m) && !m.manager && staffManagers.departments.includes(m.department)) {
    const old = staffManager(state, m.department);
    return !isTemp(m) && !tierBlocker(m, 2) && !!old && !isTemp(old);
  }
  if (!m || !isTypist(m) || isTemp(m) || tierBlocker(m, 2)) return false;
  const old = managerOf(state, monkeyGenre(state, m));
  return !!old && !isTemp(old);
}

export function swapManager(state: GameState, index: number): boolean {
  if (!canSwapManager(state, index)) return false;
  const m = state.monkeys[index];
  if (isStaff(m)) {
    // Staff swap in place: both keep their desks in the room.
    stepDown(state, staffManager(state, m.department)!);
    makeStaffManager(state, m);
    return true;
  }
  const genre = monkeyGenre(state, m);
  const old = managerOf(state, genre)!;
  const oldIndex = state.monkeys.indexOf(old);
  removeDesk(state, index);
  stepDown(state, old);
  m.manager = true;
  m.tier = Math.max(m.tier, 2);
  m.managerLevel = 0;
  m.sentenceStreak = 0;
  m.slotWait = 0;
  m.pending = '';
  m.progress = 0;
  seatAtNewDesk(state, oldIndex, departmentRoom(state, genre));
  manage(state);
  return true;
}

/** Takes away the desk a monkey sits at (not a manager's desk), so the others keep theirs. */
function removeDesk(state: GameState, index: number): void {
  const seat = deskOf(state, index);
  const f = seat === undefined ? undefined : state.furniture[seat];
  if (seat !== undefined && f?.kind === desk.id && f.room !== annexRoom(state)?.id) state.furniture.splice(seat, 1); // annex desks stay for the next temp
}

/**
 * Stands a desk for a monkey that has just joined a room's department on the
 * room's best free square, and sits the monkey at it: desks are taken in
 * order, so the new one goes in at the monkey's place in that order and
 * everyone else keeps the desk they had.
 */
function seatAtNewDesk(state: GameState, index: number, room: Room | undefined): void {
  const square = room && bestSquares(state, room, true)[0];
  if (!room || !square) return;
  state.furniture.push({ kind: desk.id, room: room.id, x: square[0], y: square[1] });
  const seat = deskOf(state, index);
  if (seat === undefined || seat === state.furniture.length - 1) return;
  state.furniture.splice(seat, 0, state.furniture.pop()!);
}

const alphabetSize = 26;

/** A free letter for a monkey hired for Bananas (hireLetterGift), while letters and free letters don't make the whole alphabet. */
export function giveHireLetter(state: GameState): boolean {
  if (!hireLetterGift || state.letters.length + state.freeLetters >= alphabetSize) return false;
  state.freeLetters++;
  state.letterGiftFor = 'hiring a monkey';
  return true;
}

/** Takes a candidate off the list, for a hire (every hire for Bananas goes through here): its trait and stats (nothing for an unseen hire). */
function takeCandidate(state: GameState, from?: number): Partial<MonkeyState> {
  giveHireLetter(state);
  const payCut = hrPayCut(state); // HR's Negotiators talk its starting pay down
  if (from === undefined || !state.candidates[from]) return { payCut };
  const { luck: _, ...c } = state.candidates.splice(from, 1)[0];
  return { ...c, payCut };
}

/**
 * The typewriter a temp brings: the one of the best- or second-best-equipped
 * monkey (temps aside), the second when `luck` falls under tempSecondTypewriter.
 */
export function tempTypewriter(state: GameState, luck: number): number {
  const grades = state.monkeys.filter((m) => !isTemp(m)).map((m) => m.typewriter).sort((a, b) => b - a);
  if (grades.length === 0) return 0;
  return luck < hr.tempSecondTypewriter ? (grades[1] ?? grades[0]) : grades[0];
}

/** Takes one thing out of a storage count. */
function unstore(counts: Record<string, number>, id: string): void {
  if ((counts[id] = (counts[id] ?? 0) - 1) <= 0) delete counts[id];
}

/** What a piece of furniture or a hat sells for: sellBack of its base price. */
export function sellValue(cost: number): number {
  return Math.floor(cost * sellBack);
}

/** Whether a piece can be put away or sold: anything but a desk or a manager's desk (monkeys sit at those). */
export function canRemoveFurniture(state: GameState, index: number): boolean {
  const f = state.furniture[index];
  return !!f && f.kind !== desk.id && f.kind !== managerDesk.id && f.kind !== safe.id;
}

/** Puts a piece of furniture away in storage; buying one of its kind later takes it out for free. */
export function storeFurniture(state: GameState, index: number): boolean {
  if (!canRemoveFurniture(state, index)) return false;
  const [f] = state.furniture.splice(index, 1);
  state.stored.furniture[f.kind] = (state.stored.furniture[f.kind] ?? 0) + 1;
  return true;
}

/** Sells a piece of furniture for sellBack of its base price (in bananas). */
export function sellFurniture(state: GameState, index: number): boolean {
  if (!canRemoveFurniture(state, index)) return false;
  const [f] = state.furniture.splice(index, 1);
  state.sentences += sellValue(furnitureKinds.find((k) => k.id === f.kind)?.cost ?? 0);
  return true;
}

/** Sells the hat a monkey wears for sellBack of its base price (in Sentences). */
export function sellHat(state: GameState, index: number): boolean {
  const m = state.monkeys[index];
  const h = hats.find((x) => x.id === m?.hat);
  if (!m || !h) return false;
  m.hat = '';
  m.hatColor = '';
  state.sentences += sellValue(h.cost);
  return true;
}

/**
 * Moves a hat: the one a monkey wears (`from` its index) or one from the
 * inventory (`from` 'storage', `key` as hatKey), onto another monkey (whose
 * own hat goes into the inventory) or into the inventory.
 */
export function moveHat(state: GameState, from: number | 'storage', key: string, to: number | 'storage'): boolean {
  if (from === to) return false;
  const giver = from === 'storage' ? undefined : state.monkeys[from];
  const taker = to === 'storage' ? undefined : state.monkeys[to];
  if (to !== 'storage' && !taker) return false;
  if (giver ? !giver.hat || hatKey(giver.hat, giver.hatColor) !== key : !state.stored.hats[key]) return false;
  if (giver) takeOffHat(state, giver); // into the inventory for a moment
  if (taker) return wearHat(state, to as number, splitHatKey(key).id, key);
  return true;
}

/** Why a monkey can't be fired ('' if it can): the office needs at least one typing monkey. */
export function fireBlocker(state: GameState, index: number): string {
  const m = state.monkeys[index];
  if (!m) return 'no such monkey';
  // Temps leave on their own, so the office keeps one typing monkey that isn't a temp.
  const staying = (o: MonkeyState) => isTypist(o) && !isTemp(o);
  return staying(m) && state.monkeys.filter(staying).length <= 1 ? 'your last typing monkey' : '';
}

/**
 * Fires a monkey: it leaves (its desk stays, free), and its hat goes into
 * storage for other monkeys to wear for free. Nothing is paid back, and the
 * price of the next hire doesn't drop.
 */
export function fireMonkey(state: GameState, index: number): boolean {
  if (fireBlocker(state, index)) return false;
  letGo(state, index);
  return true;
}

/** A monkey leaves: its desk stays, free, and its hat goes into the inventory. */
function letGo(state: GameState, index: number): void {
  const m = state.monkeys[index];
  const boss = m.manager;
  if (boss) stepDown(state, m); // its slots go with it
  state.monkeys.splice(index, 1);
  takeOffHat(state, m);
  if (boss) manage(state);
}

/** Whether a monkey is a temp (hired from HR's list; it leaves when its time is up). */
export function isTemp(m: MonkeyState): boolean {
  return m.tempLeft > 0;
}

/** Temps work their time down; those whose time is up leave their annex desks empty for the next. Returns the names of those who left. */
export function endTemps(state: GameState, seconds: number): string[] {
  const left: string[] = [];
  for (let i = state.monkeys.length - 1; i >= 0; i--) {
    const m = state.monkeys[i];
    if (!isTemp(m)) continue;
    m.tempLeft -= seconds;
    if (m.tempLeft > 0) continue;
    left.unshift(monkeyName(state, i));
    letGo(state, i);
  }
  return left;
}


/** The Library, if built. */
export function libraryRoom(state: GameState): Room | undefined {
  return state.office.find((r) => r.kind === 'library');
}

/** Whether the Library can be built on the office map: a play or text is finished (or shelved before a Folio) and there's no Library yet. */
export function canBuildLibrary(state: GameState): boolean {
  return !libraryRoom(state) && (state.playsDone.length > 0 || state.shelved.length > 0);
}

/** Shelves every finished play and text not shelved yet. Returns whether any was. */
export function shelveBooks(state: GameState): boolean {
  const books = state.recordBooks.map((_, k) => `records-${k + 1}`);
  const fresh = [...state.playsDone, ...books].filter((id) => !state.shelved.includes(id));
  state.shelved.push(...fresh);
  if (libraryRoom(state)) for (const id of fresh) announce(state, `${bookTitle(id, state)} is shelved in the ${library.name}.`);
  return fresh.length > 0;
}

/** A shelved book's title: its play or text, "Folio N", or a Records book's first sentence (Justin, 2026-10-18). */
export function bookTitle(id: string, state?: GameState): string {
  if (id === 'bibliography') return 'Bibliography';
  const folio = /^folio-(\d+)$/.exec(id);
  if (folio) return `Folio ${folio[1]}`;
  const book = /^records-(\d+)$/.exec(id);
  if (!book) return getPlay(id)?.title ?? id;
  const first = state?.recordBooks[Number(book[1]) - 1]?.[0];
  return first ? `"${first}"` : `${records.name}, volume ${book[1]}`;
}

/** The Library's galleries, each a list of its books (first to last, filled in the order shelved). Empty without the Library. */
export function libraryGalleries(state: GameState): string[][] {
  if (!libraryRoom(state)) return [];
  return Array.from({ length: Math.max(1, state.galleries) }, (_, g) => state.shelved.slice(g * library.booksPerGallery, (g + 1) * library.booksPerGallery));
}

/** Books waiting for a gallery with room. */
export function unshelvedBooks(state: GameState): number {
  return libraryRoom(state) ? Math.max(0, state.shelved.length - Math.max(1, state.galleries) * library.booksPerGallery) : state.shelved.length;
}

/** Lines for the next gallery. */
export function galleryCost(state: GameState): number {
  return Math.ceil(library.galleryCost * Math.pow(library.galleryCostGrowth, Math.max(0, state.galleries - 1)));
}

/** Whether the Library has all the galleries its maxBooks allow. */
export function libraryFull(state: GameState): boolean {
  return Math.max(1, state.galleries) * library.booksPerGallery >= library.maxBooks;
}

/** Buys a gallery for the Library, up to maxBooks of shelves. */
export function buyGallery(state: GameState): boolean {
  const cost = galleryCost(state);
  if (!libraryRoom(state) || libraryFull(state) || state.lines < cost) return false;
  state.lines -= cost;
  state.galleries = Math.max(1, state.galleries) + 1;
  return true;
}

/** Points bonus from the Library: fullBonus for each full gallery. */
export function libraryBonus(state: GameState): number {
  if (!libraryRoom(state)) return 0;
  return Math.min(Math.max(1, state.galleries), Math.floor(state.shelved.length / library.booksPerGallery)) * library.fullBonus;
}

/** Whether the Latin text is found: the Library's first shelf held it, which makes the Greek department the Classical department. */
export function latinUnlocked(state: GameState): boolean {
  return state.owned.some((k) => k.startsWith(`${translation.latinText}:`));
}

/**
 * Building the Library for the first time (and again after a Folio) finds
 * the Latin text on its first shelf (Justin, 2026-10-17): you own all of it,
 * it's shelved, and the Greek department (opened now if it isn't yet) becomes
 * the Classical department, which can type Greek or Latin. Returns whether it
 * was found now.
 */
export function unlockLatin(state: GameState): boolean {
  const play = plays.get(translation.latinText);
  if (!play || !libraryRoom(state) || latinUnlocked(state)) return false;
  for (const sc of play.scenes) state.owned.push(`${play.id}:${sc.key}`);
  state.completed[play.id] ??= [];
  if (!state.shelved.includes(play.id)) state.shelved.push(play.id);
  announce(state, `A book in Latin was waiting on the ${library.name}'s first shelf: ${play.title}. The Typing Department can make it its goal.`);
  return true;
}

/** Switches the Classical department between Greek and Latin. Its slots and its manager's line start over in the new language. */
export function switchClassical(state: GameState): boolean {
  if (!latinUnlocked(state)) return false;
  state.classical = state.classical === 'greek' ? 'latin' : 'greek';
  state.slots = state.slots.map((x) => (x.department === 'greek' ? { ...x, word: '', on: false } : x));
  for (const m of state.monkeys) if (m.manager && m.department === 'greek') m.target = null;
  announce(state, `The Classical department is typing ${state.classical === 'greek' ? 'Greek' : 'Latin'} now.`);
  return true;
}

/** Adds a line to the LATELY feed's news: what just opened or changed (Justin, 2026-10-17: "it shows up as messages in the lately category"). */
export function announce(state: GameState, text: string): void {
  state.lately.news = [...state.lately.news, { text, at: state.stats.secondsTyping }].slice(-lately.maxNews);
}

/** Records' office, if built. */
export function recordsRoom(state: GameState): Room | undefined {
  return state.office.find((r) => r.kind === 'records');
}

/** Records clerks, by index. */
export function recorders(state: GameState): number[] {
  return state.monkeys.flatMap((m, i) => (isRecorder(m) ? [i] : []));
}

/** Whether Records' office can be built on the office map: the Library stands and there's no Records office yet. */
export function canBuildRecords(state: GameState): boolean {
  return records.playable && !recordsRoom(state) && departmentResearched(state, 'records');
}

/** Bananas for the next records clerk (before HR's discount on a candidate). */
export function recorderCost(state: GameState): number {
  return nextMonkeyCost(state);
}

/** Hires a records clerk into Records' office, with a desk. */
export function hireRecorder(state: GameState, from?: number): boolean {
  const room = recordsRoom(state);
  const cost = hirePrice(state, recorderCost(state), 'records', from);
  if (!room || recorders(state).length >= records.maxStaff || freeSquares(state, room).length === 0 || state.currency < cost) return false;
  state.currency -= cost;
  state.monkeysBought[records.id] = (state.monkeysBought[records.id] ?? 0) + 1;
  addMonkey(state, { ...takeCandidate(state, from), department: records.id });
  const square = bestSquares(state, room, true)[0];
  state.furniture.push({ kind: desk.id, room: room.id, x: square[0], y: square[1] });
  return true;
}

/** How much of the monkeys' grammatical writing Records catches: catchEach for each clerk at its desk (more or less by its feeling about the job), up to all of it. */
export function recordsShare(state: GameState): number {
  const working = recorders(state)
    .filter((i) => canReachDesk(state, state.monkeys[i]) && deskOf(state, i) !== undefined)
    .reduce((n, i) => n + workFactor(state.monkeys[i]) * (1 + traitBonus(state, state.monkeys[i], 'speed')), 0);
  return Math.min(1, working * records.catchEach);
}

/** Sentences Records has written down, full books and the one being filled. */
export function recordCount(state: GameState): number {
  return state.recordBooks.reduce((n, b) => n + b.length, 0) + state.recordDraft.length;
}

/** A sentence's fingerprint for spotting repeats: a 53-bit hash of its text (two can clash, very rarely, and then one is skipped). */
function fingerprint(text: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** Fingerprints of every sentence recorded, kept in memory only (rebuilt from the books after loading). */
const recorded = new WeakMap<GameState, Set<number>>();
function recordedSet(state: GameState): Set<number> {
  let set = recorded.get(state);
  if (!set) {
    set = new Set([...state.recordBooks.flat(), ...state.recordDraft].map(fingerprint));
    recorded.set(state, set);
  }
  return set;
}

/**
 * Records looks over a chain that just ended: each grammatical sentence in
 * it (see sentencesIn) that isn't a line of a text and isn't recorded yet is
 * caught at Records' share (its catch builds up, one sentence at a time) and
 * written in the book being filled; a full book goes to the Library.
 */
export function recordChain(state: GameState, words: readonly string[], found = sentencesIn(words)): void {
  if (words.length < minSentenceWords || !recordsRoom(state)) return;
  const share = recordsShare(state);
  if (share <= 0) return;
  for (const sentence of found) {
    if (scriptLetters.has(sentence.join(''))) continue;
    const text = sentence.join(' ');
    const set = recordedSet(state);
    const print = fingerprint(text);
    if (set.has(print)) continue;
    state.recordCatch += share;
    if (state.recordCatch < 1) continue;
    state.recordCatch -= 1;
    set.add(print);
    state.recordDraft.push(text);
    if (state.recordDraft.length >= records.bookSize) {
      state.recordBooks.push(state.recordDraft);
      state.recordDraft = [];
      shelveBooks(state);
    }
  }
}

/** Whether a tutorial tip's moment has come (see tips in config.ts). */
function tipDue(state: GameState, id: string): boolean {
  switch (id) {
    case 'office': return state.monkeys.length >= 2;
    case 'monkeys': return state.monkeys.length >= 3;
    case 'manager': return state.managerChairs.length > 0;
    case 'lab': return canBuildLab(state);
    case 'hr': return canBuildHR(state);
    case 'accounting': return canBuildAccounting(state);
    case 'marketing': return canBuildMarketing(state);
    case 'codebreaking': return canBuildCodebreaking(state);
    case 'library': return canBuildLibrary(state);
    case 'goal': return !!state.goal && state.playsDone.includes(state.goal);
    case 'bank': return state.bankOpen;
    default: return false;
  }
}

/** Shows the first tutorial tip whose moment has come and that hasn't been shown (Justin, 2026-12-15), one at a time. */
export function noteTips(state: GameState): void {
  if (state.tip || !state.settings.tips) return;
  const next = tipRules.find((t) => !state.tipsSeen.includes(t.id) && tipDue(state, t.id));
  if (!next) return;
  state.tip = next.id;
  state.tipsSeen.push(next.id);
}
