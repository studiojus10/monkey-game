import { branches, maxMonkeyNameLength, monkeyNames, opening, parodyNames, office as officeRules, workday } from './config';
import type { EnigmaKey } from './enigma';

/** A piece of a monkey's current line: a scored word or a skipped letter. */
export interface Segment {
  text: string;
  scored: boolean;
}

/** A monkey's week in numbers (see payroll). */
export interface WeekStats {
  letters: number;
  words: number;
  lines: number;
  earned: number;
}

/** What happened while nights passed (see workday): shown once morning comes, then cleared. */
export interface NightReport {
  nights: number; // how many nights it covers (several after time away)
  letters: number;
  words: number;
  bananas: number;
  lines: number;
  typists: number; // monkeys on the night shift
  best: string; // the night shift monkey that typed the most
  news: string[]; // LATELY news from the night (paydays, rent, letters)
  events: string[]; // the odd happenings
}

export const emptyWeek = (): WeekStats => ({ letters: 0, words: 0, lines: 0, earned: 0 });

/** The last weekly report: the week it covers (0: none yet), its events, and whether the player has seen it. */
export interface PayrollState {
  week: number;
  events: PayrollEvent[];
  seen: boolean;
}

/** Rent (see rent in config.ts). */
export interface RentState {
  firstPaidAt: number; // game clock when the first paycheck was signed (-1: not yet)
  due: boolean; // the landlord's letter came: rent is due every month
  letter: boolean; // the letter is still to be read (a popup)
  owed: number; // Bananas of unpaid rent
  owedSince: number; // game clock when the unpaid rent came due (-1: none)
  warned: number; // warnings the landlord has sent about it
  earned: number; // Bananas earned this month, which the rent is a share of
}

/** A week's event (see payroll): who, in which department, and until when (game clock). */
export interface PayrollEvent {
  kind: 'sick' | 'drama' | 'party';
  names: string[];
  genre: string;
  until: number;
}

/** Who a fan letter is from: only this shows (Justin, 2026-12-05). */
export interface FanSender {
  name: string;
  age: number;
}

/** Marketing's fan mail: the pile to answer from, the reply being written, and the replies written. */
export interface FanMail {
  pile: FanSender[]; // letters to pick from (drawn afresh each time; empty while a reply is being written or none have come)
  letter: { from: FanSender; template: number; words: string[]; wait: number } | null; // the reply being written: its blanks filled so far, seconds to the next
  replies: { from: FanSender; text: string }[]; // replies written, newest first
  wait: number; // seconds until the next pile comes (a real day after the last reply began)
}

/** A message a telegram paid Codebreaking to decode (see codeMessages in config.ts): its template, the words decoded so far, the word being worked on, and the tries spent on it. */
export interface CodeMessage {
  n: number; // which message this is (from 0): its template and pay
  words: string[]; // the message's words decoded so far, in order
  current: string; // the word being decoded now ('' while a blank waits for a fitting word)
  tries: number; // tries spent on the current word
}

export interface MonkeyState {
  name: string; // player-given name; empty shows as M-<number>
  department: string; // genre of the department it works in; empty = the first department
  manager: boolean; // a manager doesn't type; it picks its department's target line, pins it and fills word slots
  target: Pin | null; // a manager's current target line
  managerLevel: number; // manager upgrades bought; each raises its department's points and Sentences and speeds its slot changes
  sentenceStreak: number; // a manager's Sentences multiplier above its base, from its department's grammatical sentences
  slotWait: number; // a manager's seconds until it can change its next word slot (0: ready)
  pending: string; // letters that might still become a word
  line: Segment[]; // what's on the current typewriter line, for display
  progress: number; // fraction of the next letter typed so far
  chainWords: string[]; // the words that build the combo in the current chain (back-to-back words)
  chainPoints: number; // sum of the chain's word points, before the multiplier
  chainRecent: string[]; // the chain's latest words, enough to hold the longest play line
  chainLength: number; // words in the current chain, for word slots
  chainCounted: number; // words in the current chain long enough to count towards a Sentence
  chainAll: string[]; // every word of the chain so far, for the longest-sentence record (up to sentenceRules.maxRecordWords)
  skill: number; // typing skill level: "Faster typing" bought for this monkey
  typewriter: number; // typewriter tier, 0 = the first; caps skill at (tier + 1) x levelsPerTypewriter
  energy: number; // 1 = rested, 0 = worn out; a tired monkey types slower
  shift: string; // its workday.shifts id: 'day' or 'night'
  performer: string; // hidden: 'over', 'under' or 'none' (see payroll); '' until picked when it joins
  week: WeekStats; // what it has done this game week, for its pay and the weekly report
  lastWeek: WeekStats; // what it did last week (in the report)
  owed: number; // Bananas of its unsigned paycheck (0: paid up)
  owedSince: number; // game clock when its unsigned check came due (-1: none)
  event: string; // this week's event: 'sick', 'drama', 'party' or ''
  eventUntil: number; // game clock when the event ends
  refreshed: number; // seconds left of the refreshed boost from its last break (see workday)
  hat: string; // the hat it wears, '' for none
  hatColor: string; // its hat's dye (a hatColors id), '' for undyed
  petHappiness: number; // happiness from petting (0.01 = 1%), wearing off
  trait: string; // a traits id, picked when it joins ('' until then); hidden until the manager's book is read
  stats: Record<string, number>; // hidden stats, a monkeyStats.stats id to 1-100 (empty until picked when it joins); shown once Monkey Resources is at work
  tempLeft: number; // a temp's seconds left before it leaves (0: not a temp)
  worked: number; // seconds it has worked at the company, offline time included
  number: number; // its M-number, kept for good (0: not given yet; then it goes by its place in the list)
  jobs: Record<string, string>; // hidden: its feeling (monkeyStats.feelings id) about each job id; empty until picked
  level: number; // a staff monkey's level (see staffLevels): better at its job with each
  seniority: number; // seniority steps (not promotions): one every seniority.raisesPer raises, a title and a bonus each
  tier: number; // its tier (see tiers in config.ts): 1 staff, 2 manager; it can work any job at its tier or below, and a promotion moves it up one
  markets: string[]; // a marketer's plays (published Folios) that it markets
  payCut: number; // its starting pay talked down by HR's Negotiators when it was hired (0.1 = paid 10% less), for good
  project: string; // a researcher's project (a research.projects id), '' for none
  duty: string; // an Accounting clerk's duty (an accounting.duties id), '' for none
  training: number; // training courses taken (Sentences): its chains start at a higher combo (see training in config.ts)
}

/**
 * A word slot: the word at `position` in a chain (1 = first) is always
 * `word` while on, for the monkeys of its department.
 */
export interface WordSlot {
  department: string; // genre of its department; empty = the first department
  position: number;
  word: string; // empty until the player sets one
  on: boolean;
}

/** The most recent play line a monkey typed, for display. */
export interface LastLine {
  play: string;
  index: number;
  firstTime: boolean;
  points: number; // bonus paid (first time only)
  sentence: boolean; // whether it paid a Sentence
}

/** The most recent scene, act or play finished, for display. */
export interface Milestone {
  kind: 'scene' | 'act' | 'play' | 'sonnet';
  play: string;
  act: number;
  scene: number;
  sentences: number; // Sentences paid (scenes)
  bonus: number; // points bonus (scenes) or typing speed bonus (acts) it added, e.g. 0.2 = +20%; Lines paid (sonnets)
}

/**
 * A room of the office: a department's room (its monkeys' desks go here) or a
 * break room. Its squares are [x, y] cells on its own grid; any shape.
 */
export interface Room {
  id: string;
  kind: 'department' | 'break' | 'office' | 'lab' | 'hr' | 'marketing' | 'codebreaking' | 'library' | 'records' | 'accounting' | 'annex'; // an office is a department's manager's office; the lab is R&D's; hr is HR's office; marketing is Marketing's; codebreaking is Codebreaking's; library is the Library
  department: string; // genre of a department room; empty = the first department
  cells: [number, number][];
  bought?: number; // squares bought onto it (expandRoom) and not sold back: only these can be sold (sellSquare), so a room never shrinks below the size it came in
}

export type Side = 'n' | 'e' | 's' | 'w';

/** A door in the wall on one side of a room's square, into a hallway or another room. */
export interface Door {
  x: number;
  y: number;
  side: Side;
}

/** A piece of furniture standing on one square of a room. Desks are furniture too. */
export interface Furniture {
  kind: string; // 'desk' or a furnitureKinds id
  room: string; // a Room id
  x: number;
  y: number;
  turned?: boolean; // a piece bigger than one square, turned a quarter turn (its width and height swap)
}

/** A line pinned to the home screen. */
export interface Pin {
  play: string;
  index: number;
}

/** Recent words and sentences for the home screen's LATELY feed; times are stats.secondsTyping. */
export interface Lately {
  longWord: string; // the longest word lately
  longWordAt: number;
  lastSentence: string[]; // the words of the newest sentence (a chain that paid a Sentence)
  longSentence: string[]; // the longest sentence lately
  longSentenceAt: number;
  news: { text: string; at: number }[]; // what opened or changed lately, newest last (see announce)
}

export function createLately(): Lately {
  return { longWord: '', longWordAt: 0, lastSentence: [], longSentence: [], longSentenceAt: 0, news: [] };
}

/** A safe found in a manager's office: how hard it is, its combination, the tries so far, and once open what it held. */
export interface SafeState {
  level: number; // 0 for the first safe found, 1 for the next...: its lock (see lockOf)
  combo: string;
  tries: number;
  open: boolean;
  held: string; // what was inside, once open
}

/** A telegram in Enigma: its key, the settings the Bombe has tested, where among them its key lies, and whether it's read. */
export interface TelegramState {
  key: EnigmaKey;
  tested: number;
  keyAt: number; // the key is found once this many settings are tested
  read: boolean;
}

/** A monkey in the newspaper's classified section (see `opening`): its name and a blurb about it. Its stats come once hired. */
export interface Applicant {
  name: string;
  blurb: string;
}

export interface GameState {
  introSeen: boolean; // the story's intro has been read (see opening.intro)
  player: MonkeyState | null; // the player at the typewriter before the first monkey is hired (see `opening`); null after
  playerPresses: number; // letters the player has typed, by hand or not
  newspaper: Applicant[]; // the classified section's monkeys, once it comes, until one is hired
  newspaperNote: boolean; // the note on top of the newspaper is still to be closed
  manuscriptNote: boolean; // the note with the first play's manuscript is still to be closed
  manuscript: string; // the play whose manuscript just came through the mail slot, until the player has read the note ('' for none)
  currency: number;
  totalEarned: number;
  sentences: number; // currency: every time a play line (3+ words) is typed
  lines: number; // currency: first completion of each play line
  words: number; // currency: one for each different word ever spelled (each new dictionary entry)
  office: Room[]; // rooms, in the order bought, on one grid; the first is where you start (the entrance)
  halls: [number, number][]; // hallway squares
  doors: Door[];
  windows: Door[]; // windows, each in a wall on one side of a room's square that faces outside
  fengShuiBook: boolean; // read the feng shui book (found in a bookshelf): chi counts, and the office map shows it
  managerBook: boolean; // read the book in a manager's desk: monkeys' traits show
  researchOpen: boolean; // R&D is open
  managerChairs: string[]; // departments whose manager's chair is open for good: they once had minDepartmentMonkeys typists (or a manager)
  safes: Record<string, SafeState>; // safes found, by the genre of the manager's office they stand in
  codebreakFocus: string; // what the whole of Codebreaking works on: a safe's genre, 'telegram', 'message', 'alphabet:greek' or 'alphabet:latin', or '' for nothing
  codebreakQueue: string[]; // what Codebreaking's manager turns to next, in order (see codebreaking in config.ts)
  codeMessage: CodeMessage | null; // the message a telegram is paying to decode, if any
  codeMessages: { n: number; text: string; pay: number }[]; // messages decoded, newest first (n: which message, as CodeMessage)
  messageWait: number; // seconds until the next paid message comes, once the last is decoded
  foreignLetters: Record<string, string[]>; // the letters of each foreign alphabet ('greek', 'latin') worked out so far, in the order learned
  alphabetTries: Record<string, number>; // Codebreaking's tries toward each foreign alphabet's next letter
  foreignFree: Record<string, number>; // free or bought foreign letters still to be chosen, by language (as freeLetters)
  foreignLetterWords: Record<string, number>; // Words spent on each foreign alphabet's letters (as letterWords)
  telegrams: TelegramState[]; // telegrams in Enigma that have come, oldest first
  telegramWait: number; // seconds until the next telegram comes, once the last is read
  researching: Record<string, number>; // the projects under way, each with the researcher-seconds of work done on it
  researched: string[]; // finished projects
  researchQueue: string[]; // projects R&D's manager starts next, in order, once a team is free (see staffManagers)
  fanMail: FanMail; // Marketing's fan mail (see fanMail in config.ts)
  recentWords: string[]; // the last words the typists finished, newest last, for fan mail's blanks
  researchersHired: number; // researchers hired, for their price
  candidates: Candidate[]; // monkeys HR could hire now (see hr in config.ts)
  temps: Candidate[]; // temps HR could hire now, on their own list (each with luck: its typewriter)
  bananaRate: number; // Bananas a second the monkeys have typed lately (a moving average), to price temps by
  applicants: Candidate[]; // the monkeys offered as a new department's free first monkey, from building its room until one is picked (takeApplicant)
  applicantsFor: string; // the post (a genre or a staff department's id) the applicants are for
  freeHires: string[]; // posts that have had their free first monkey, so a room sold and built again brings none
  stored: { furniture: Record<string, number>; hats: Record<string, number> }; // the player's inventory: furniture off the map, hats nobody wears (hatKey: kind and dye); used again for free
  candidatesIn: number; // seconds until HR draws a new list of candidates (0: at the next tick)
  squaresBought: number; // squares added to rooms, which raises the price of the next
  furniture: Furniture[]; // pieces bought, where they stand
  tipsSeen: string[]; // tutorial tips shown (see tips in config.ts), company-wide
  tip: string; // the tip showing now, until closed ('' for none)
  opensAll: boolean; // a branch opened from another (Justin, 2026-12-15): every department can be built from the start, the rooms' rising price the only limit
  goal: string; // the text the branch's one Typing Department types (Justin, 2026-12-15); '' before the first
  departments: string[]; // genres with a department, in the order opened: the first at the start, more as monkeys grow
  owned: string[]; // script bought: "play", "play:act" or "play:act.scene"; empty until the free starter scene
  completed: Record<string, number[]>; // play id -> completed line indices
  scenesDone: string[]; // finished scenes as "play:act.scene"
  actsDone: string[]; // finished acts as "play:act"
  playsDone: string[]; // finished play ids
  shelved: string[]; // the Library's books in the order shelved: play and text ids, and 'folio-N' for each Folio (kept through a Folio)
  classical: 'greek' | 'latin'; // the language the Greek (Classical) department types, once it has Latin
  galleries: number; // the Library's galleries bought (the first comes with the room; kept through a Folio)
  recordBooks: string[][]; // Records' full books, each its sentences (words joined by spaces); shelved as 'records-N' (kept through a Folio)
  recordDraft: string[]; // the book Records is filling (kept through a Folio)
  revealed: string[]; // menu items in the order they first showed up, so ones revealed later go at the bottom of their list
  recordCatch: number; // Records' share of the next grammatical sentence caught so far (catches one at 1)
  lastMilestone: Milestone | null;
  pointsBonus: number; // from finished scenes: points x (1 + pointsBonus)
  speedBonus: number; // from finished acts: typing speed x (1 + speedBonus)
  pinned: Pin[]; // lines pinned to the home screen
  lastLine: LastLine | null;
  keys: string[]; // combination and word keys from R&D key packs (typewriterKeys)
  keyNote: string; // keys a finished R&D key pack just gave, for a popup; '' none
  slots: WordSlot[];
  letters: string[]; // owned letters; empty until the player picks one
  monkeys: MonkeyState[];
  monkeysBought: Record<string, number>; // monkeys bought per department ('' before the first opens; 'boss' for managers), adding up to the hire price
  unassignedMonkeys: number; // earned monkeys waiting for the player to pick their department
  wordsTyped: number;
  lastWord: string; // most recent scored word, for display
  lastWordPoints: number; // what it paid, combo included
  lately: Lately;
  settings: Settings;
  stats: Stats;
  achievements: string[]; // ids of achievements unlocked, in order
  clock: number; // game minutes since the game began (see workday): its day, hour and week
  payroll: PayrollState; // the last pay period's report (see payroll)
  rent: RentState; // the landlord's rent (see rent in config.ts)
  accountingOpen: boolean; // Accounting is open (see accounting in config.ts; nothing opens it yet)
  bankOpen: boolean; // the Bank is open (see bank in config.ts; nothing opens it yet)
  credits: number; // currency: real-world money, from the Bank
  interestLevel: number; // the bank's interest raises bought through the Banker (see bank.interestLevels)
  night: NightReport | null; // the last nights' report, until the player reads it
  folios: number; // Folios published (prestige resets)
  published: string[]; // plays published as Folios (no reset), which Marketing can market
  folioPages: number; // pages banked by every Folio published (Marketing's royalties count them)
  freeLetters: number; // letters you can take for free (letterGifts)
  letterWords: number; // Words spent on letters (letterCost); -1 in a save from before letters cost Words
  letterGiftFor: string; // what the latest free letter was for, for the letter picker ('' for none)
  letterGifts: string[]; // achievements whose free letter (letterGifts) has been given; kept by Folios
  folioBoost: number; // bananas x this for good: every Folio's (1 + its pages x folio.bonusPerPage), multiplied together
  branchName: string; // the branch being played (see branches in config.ts)
  branches: BranchRecord[]; // the company's other branches, each with its own fields (branchKeys), working in the background
  branchesOpened: number; // branches opened (prestiges), for the next one's price
  branchWait: number; // seconds until this branch's branch manager acts again
  branchAuto: boolean; // this branch's branch manager acts (the player can switch it off)
  lastSaved: number; // epoch ms
}

/** Player options, from the options menu. */
export interface Settings {
  autoPlaceFurniture: boolean; // new furniture places itself; off opens the office map to place it
  lightBackground: boolean; // colours for a terminal with a light background (darker yellow, cyan and green)
  scientific: boolean; // big numbers as 1.23e45 instead of short names
  mouse: boolean; // clicks and the scroll wheel work (on by default); off lets the terminal select text
  screenAtTop: boolean; // the game sits at the top of the terminal; off (the default) keeps it at the bottom
  tips: boolean; // tutorial tips pop up at major unlocks (Justin, 2026-12-15)
  homeDepartment: string; // the department whose monkeys the home screen shows ('' or a closed one: the first)
}

export function createSettings(): Settings {
  return { autoPlaceFurniture: true, lightBackground: false, homeDepartment: '', scientific: false, screenAtTop: false, mouse: true, tips: true };
}

/** Lifetime statistics, for the statistics page. They never affect play. */
/** Someone HR could hire: a monkey's trait and hidden stats, before it joins. */
export interface Candidate {
  trait: string;
  stats: Record<string, number>;
  jobs: Record<string, string>;
  tempLeft: number; // a temp's working time in seconds (0: not a temp)
  luck?: number; // a temp's draw (0 to 1) for which typewriter it brings
}

export interface Stats {
  letters: Record<string, number>; // letter -> times typed
  words: Record<string, number>; // word -> times spelled
  longestWord: string;
  bestWord: string; // the single word that paid the most points
  bestWordPoints: number;
  longestChain: number; // most words in one unbroken chain
  linesTyped: number; // play lines typed, repeats included
  longestLine: Pin | null; // the longest play line written (by letters)
  bestLinePoints: number; // the biggest first-time line payout
  pets: number; // times the player petted a monkey
  paid: number; // Bananas paid in paychecks
  chainSentences: number; // Sentences paid by long chains
  sentencesWritten: number; // chains long enough to pay a Sentence
  longestSentence: string[]; // the words of the longest chain that paid a Sentence
  secondsTyping: number; // time the monkeys have been at work, offline included
  secondsOpen: number; // time with the game open
  secondsAway: number; // time the game was closed and the monkeys kept typing in the background
  dyes: number; // hats dyed
  flipsWon: number; // coin flips won (all bananas doubled)
  flipsLost: number; // coin flips lost (all bananas gone)
  renamed: number; // monkeys the player renamed (they all start with a name of their own)
  pangrams: number; // chains that spelled every letter owned (pangram)
}

export function createStats(): Stats {
  return { letters: {}, words: {}, longestWord: '', bestWord: '', bestWordPoints: 0, longestChain: 0, linesTyped: 0, longestLine: null, bestLinePoints: 0, pets: 0, paid: 0, chainSentences: 0, sentencesWritten: 0, longestSentence: [], secondsTyping: 0, secondsOpen: 0, secondsAway: 0, dyes: 0, flipsWon: 0, flipsLost: 0, renamed: 0, pangrams: 0 };
}

export function createMonkey(): MonkeyState {
  return { name: '', department: '', manager: false, target: null, managerLevel: 0, sentenceStreak: 0, slotWait: 0, pending: '', line: [], progress: 0, chainWords: [], chainPoints: 0, chainRecent: [], chainLength: 0, chainCounted: 0, chainAll: [], skill: 0, typewriter: 0, energy: 1, shift: 'day', refreshed: 0, performer: '', week: emptyWeek(), lastWeek: emptyWeek(), owed: 0, owedSince: -1, event: '', eventUntil: 0, hat: '', hatColor: '', petHappiness: 0, trait: '', stats: {}, jobs: {}, tempLeft: 0, worked: 0, number: 0, duty: '', level: 0, seniority: 0, tier: 1, markets: [], payCut: 0, project: '', training: 0 };
}

/** A name with the sounds before each word's first vowel swapped for `onset` (King Kong -> Bing Bong); words without a vowel stay. */
export function parodyOf(name: string, onset: string): string {
  return name.replace(/[A-Za-z]+/g, (word) => {
    const start = word.search(/[aeiouAEIOU]/);
    if (start < 0 || (start === 0 && word.length <= 1)) return word;
    const rest = word.slice(start).toLowerCase();
    return word[0] === word[0].toUpperCase() ? onset + rest : onset.toLowerCase() + rest;
  });
}

/** Every parody of every famous monkey name (see parodyNames in config.ts), none the same as a real one. */
export function monkeyParodies(): string[] {
  const real = new Set(monkeyNames);
  const all = monkeyNames.flatMap((n) => parodyNames.onsets.map((o) => parodyOf(n, o)));
  return [...new Set(all)].filter((n) => !real.has(n));
}

/**
 * A name for a new monkey that nobody in `taken` has, picked by its M-number
 * so it looks random but stays put: one of monkeyNames, or with
 * parodyNames.chance (and always once the real names are all in use) a
 * parody of one (with " II", " III" and so on once even those run out).
 */
export function monkeyNameFor(number: number, taken: string[]): string {
  if (monkeyNames.length === 0) return '';
  const pick = (list: string[]) => list[(number * 7919) % list.length];
  const free = (list: string[]) => list.filter((n) => n.length <= maxMonkeyNameLength && !taken.includes(n));
  const parody = ((number * 2654435761) >>> 0) % 1000 < parodyNames.chance * 1000;
  const real = free(monkeyNames);
  if (!parody && real.length > 0) return pick(real);
  const parodies = free(monkeyParodies());
  if (parodies.length > 0) return pick(parodies);
  if (real.length > 0) return pick(real);
  for (let round = 2; ; round++) {
    const suffix = round <= 3 ? ` ${'I'.repeat(round)}` : ` ${round}`;
    const more = free(monkeyNames.map((n) => n + suffix));
    if (more.length > 0) return pick(more);
  }
}

/** A rectangle of squares from (0, 0). */
export function rectangle(width: number, height: number): [number, number][] {
  const cells: [number, number][] = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) cells.push([x, y]);
  return cells;
}

/** The room you start in: the first department's. */
export function starterRoom(): Room {
  return { id: 'r1', kind: 'department', department: '', cells: rectangle(officeRules.starterWidth, officeRules.starterHeight) };
}

/** A branch the player isn't in (see branches in config.ts): its name, its own fields, and when it last caught up (epoch ms). */
export interface BranchRecord {
  name: string;
  fields: Partial<GameState>;
  ranUntil: number;
}

/**
 * The fields the whole company shares (Justin, 2026-12-15): credits and the
 * Bank, the branches themselves, achievements (and the free letters they
 * gave), options, the opening, which happens once, and the Library's books
 * (every office's Library is one). Everything else is
 * each branch's own (branchKeys): a new branch starts it over, and the
 * branches left behind keep theirs.
 */
export const companyKeys = [
  'introSeen', 'player', 'playerPresses', 'newspaper', 'newspaperNote', 'manuscriptNote', 'manuscript',
  'settings', 'achievements', 'letterGifts', 'credits', 'bankOpen', 'interestLevel',
  'tipsSeen', 'tip', // tips are learned once
  'shelved', 'galleries', 'recordBooks', 'recordDraft', // the Library connects every office (Justin, 2026-12-15)
  'branchName', 'branches', 'branchesOpened', 'lastSaved',
] as const satisfies readonly (keyof GameState)[];

export function createInitialState(now = Date.now()): GameState {
  return {
    introSeen: false,
    player: { ...createMonkey(), name: opening.playerName },
    playerPresses: 0,
    newspaper: [],
    newspaperNote: false,
    manuscriptNote: false,
    manuscript: '',
    currency: 0,
    totalEarned: 0,
    sentences: 0,
    lines: 0,
    words: 0,
    office: [starterRoom()],
    halls: [],
    doors: [],
    windows: [{ x: 1, y: 0, side: 'e' }],
    fengShuiBook: false,
    managerBook: false,
    researchOpen: false,
    managerChairs: [],
    safes: {},
    codebreakFocus: '',
    codebreakQueue: [],
    codeMessage: null,
    codeMessages: [],
    messageWait: 0,
    foreignLetters: {},
    alphabetTries: {},
    foreignFree: {},
    foreignLetterWords: {},
    telegrams: [],
    telegramWait: 0,
    researching: {},
    researched: [],
    researchQueue: [],
    fanMail: { pile: [], letter: null, replies: [], wait: 0 },
    recentWords: [],
    researchersHired: 0,
    candidates: [],
    temps: [],
    bananaRate: 0,
    applicants: [],
    applicantsFor: '',
    freeHires: [],
    stored: { furniture: {}, hats: {} },
    candidatesIn: 0,
    squaresBought: 0,
    furniture: [{ kind: 'desk', room: 'r1', x: 0, y: 0 }],
    tipsSeen: [],
    tip: '',
    opensAll: false,
    goal: '',
    departments: [],
    owned: [],
    completed: {},
    scenesDone: [],
    actsDone: [],
    playsDone: [],
    shelved: [],
    galleries: 0,
    recordBooks: [],
    recordDraft: [],
    recordCatch: 0,
    revealed: [],
    classical: 'greek',
    lastMilestone: null,
    pointsBonus: 0,
    speedBonus: 0,
    pinned: [],
    lastLine: null,
    keys: [],
    keyNote: '',
    slots: [],
    letters: [opening.letter],
    monkeys: [],
    monkeysBought: {},
    unassignedMonkeys: 0,
    wordsTyped: 0,
    lastWord: '',
    lastWordPoints: 0,
    lately: createLately(),
    settings: createSettings(),
    stats: createStats(),
    achievements: [],
    clock: workday.startClock,
    payroll: { week: 0, events: [], seen: true },
    night: null,
    rent: { firstPaidAt: -1, due: false, letter: false, owed: 0, owedSince: -1, warned: 0, earned: 0 },
    accountingOpen: false,
    bankOpen: false,
    credits: 0,
    interestLevel: 0,
    folios: 0,
    published: [],
    folioPages: 0,
    freeLetters: 0,
    letterWords: 0,
    letterGiftFor: '',
    letterGifts: [],
    folioBoost: 1,
    branchName: branches.headOffice,
    branches: [],
    branchesOpened: 0,
    branchWait: 0,
    branchAuto: true,
    lastSaved: now,
  };
}

/** The fields each branch has its own of: every field but the company's (companyKeys). */
export const branchKeys: readonly (keyof GameState)[] = (Object.keys(createInitialState(0)) as (keyof GameState)[]).filter((k) => !(companyKeys as readonly string[]).includes(k));
