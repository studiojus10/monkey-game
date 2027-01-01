import { GAME_VERSION } from '../version';
import { staffManagers, accounting, branches, records, staffLevels, seniority as seniorityRules, tiers, lately as latelyRules, energyColors, maxMonkeyNameLength, fengShui, hatColors, hats, monkeyIcon, type Hat, type Unlock, furnitureKinds, type FurnitureKind, typing, letterValues, managers, maxPinnedLines, sonnetRewards, startingLetters, theme, traits, typewriterKeys, wordSlots, managerOffice, codebreaking, codeMessages as codeMessageRules, safe, research, hr, marketing, training, opening, workday, payroll } from '../game/config';
import {
  codebreakQueueSize,
  staffManagerBonus,
  textGenre,
  codebreakWorkLeft,
  foreignAlphabet,
  foreignLanguages,
  foreignLetterCost,
  foreignLetters,
  alphabetCost,
  messagePay,
  messageTokens,
  staffMembers,
  unknownForeignLetters,
  folioMultiplier,
  furnitureSpot,
  hatCost,
  hatsOwned,
  furnitureOwned,
  furnitureCost,
  dyeCost,
  canSeatMonkey,
  availablePlays,
  departmentPicks,
  departmentChoices,
  goalBlocker,
  departmentGenres,
  monkeyGenre,
  departmentSlots,
  managerOf,
  slotGenre,
  managerUpgradeCost,
  sentenceMultiplier,
  nextDepartmentAt,
  getPlay,
  comboStart,
  trainingCost,
  canTrain,
  comboMultiplier,
  lettersPerSecond,
  usableKeys,
  wordKeySpellsNeeded,
  keysUnlocked,
  letterCost,
  canAffordLetter,
  monkeySpeed,
  currentSpeed,
  clockText,
  monkeyPhase,
  shiftPhase,
  nightShiftOpen,
  paycheckLate,
  weekNote,
  rentShare,
  lightsOff,
  unpaid,
  ownedProgress,
  ownsLine,
  ownsScene,
  sceneOf,
  sceneProgress,
  sectionPrice,
  starterPlays,
  starterGenre,
  missingLetters,
  slotsAtLevel,
  slotsUnlocked,
  slotsWanted,
  monkeyName,
  typingUpgradeCost,
  skillCap,
  typewriterCost,
  payShare,
  traitOf,
  roomMates,
  traitBonus,
  isResearcher,
  isTemp,
  isTypist,
  canBuildLab,
  canBuildHR,
  canBuildMarketing,
  canPublish,
  royalties,
  hrAtWork,
  tempPrice,
  tempBlocker,
  annexRoom,
  annexDeskBlocker,
  annexDeskCost,
  labRoom,
  projectOf,
  projectsLeft,
  researchRate,
  isHR,
  hrRole,
  isMarketer,
  isClerk,
  hasStaffLevel,
  hiringOpen,
  levelCap,
  raiseOpen,
  jobTitle,
  levelCost,
  seniorityCost,
  researchBlocker,
  researchers,
  researchTeam,
  qualifiedResearchers,
  teamNeeded,
  researchSecondsLeft,
  isCodebreaker,
  isBranchManager,
  canBuildCodebreaking,
  codebreakers,
  codebreakingRoom,
  codebreakTargets,
  lockOf,
  lockCombinations,
  officesWithoutSafe,
  bombeBuilt,
  latinUnlocked,
  unreadTelegram,
  telegramCipher,
  telegramSettings,
  telegramText,
  isRecorder,
  recorders,
  recordCount,
  canBuildRecords,
  posts,
  promoteBlocker,
  postCost,
  isStaff,
  unlocked,
  unlockNeeds,
  hatsForSale,
  inRevealOrder,
  playerTyping,
  shopRevealed,
  shopRevealsNow,
  researchList,
  canSwapManager,
  staffWorkers,
  staffManager,
  researchPoints,
  researchPointsDone,
  researchPointsPerHour,
  queueBlocker,
  queueSize,
  knownCharacters,
  combinationsLeft,
  marketingInRole,
  fanReplyText,
  blanksOf,
  correspondent,
} from '../game/logic';
import { departmentOf, greekLetters, isForeign, lineLocation, sceneName, textToWords, type Genre, type Play } from '../game/plays';
import { devTools } from '../game/dev';

import type { FanSender, GameState, MonkeyState, PayrollEvent, Pin } from '../game/state';
import { formatAmount, formatDuration, formatMultiplier, formatNumber, formatPrice } from '../format';
import { encipher, inGroups, randomKey, rotorNames } from '../game/enigma';
import { shortKeyRow, flipChanceText, affordable, coverBottom, fillHeight, blue, bold, currencyColors, dim, furnitureColor, green, inverse, cursorsOn, isCursor, keyRow, padVisible, plainText, red, rule, scrollMarks, spreadHeight, titleBar, wrapAnsi, yellow, highlight } from './style';

/**
 * A monkey's current line, all capitals: scored words and skipped letters,
 * then any letters still waiting to become a word and a cursor. At most
 * `room` letters show: the newest ones.
 * Uses ANSI bold, which every common terminal supports.
 */
export function renderLine(m: MonkeyState, room = Infinity): string {
  let text = m.line.map((s) => s.text.toUpperCase());
  // On a screen narrower than the line, its oldest letters drop off the left.
  let over = text.join('').length + m.pending.length - room;
  for (let i = 0; over > 0 && i < text.length; i++) {
    const cut = Math.min(over, text[i].length);
    text = text.map((t, j) => (j === i ? t.slice(cut) : t));
    over -= cut;
  }
  // The live part is bold: the current run of back-to-back words plus any
  // letters still forming a word. If the newest letter was skipped, just it.
  let lastSkip = m.line.length - 1;
  while (lastSkip >= 0 && m.line[lastSkip].scored) lastSkip--;
  if (lastSkip === m.line.length - 1 && !m.pending) lastSkip--;
  const settled = text.slice(0, lastSkip + 1).join('');
  const live = text.slice(lastSkip + 1).join('') + m.pending;
  return settled + (live ? bold(live) : '') + '_';
}


/** A price in bold: in its currency's colour when you can afford it, the terminal's normal text color when you can't. */
export function price(cost: number, have: number, currency: Currency = 'currency'): string {
  const text = bold(formatPrice(cost));
  return have >= cost ? currencyColors[currency](text) : text;
}

/** A price with its currency's name, e.g. "500 Bananas": all in the currency's colour when you can afford it. */
export function priceNamed(cost: number, have: number, currency: Currency = 'currency'): string {
  const text = `${bold(formatPrice(cost))} ${currencyNames[currency]}`;
  return have >= cost ? currencyColors[currency](text) : text;
}

/** Monkey lines shown on screen; the rest are summarized in one line. */
export const maxMonkeyLines = 10;

/** The letters a letter picker offers: English ones not yet owned, or with `lang` that language's not yet known. */
export function pickerLetters(state: GameState, lang = ''): string[] {
  return lang ? unknownForeignLetters(state, lang) : unownedLetters(state);
}

export function unownedLetters(state: GameState): string[] {
  return Object.keys(letterValues)
    .sort()
    .filter((l) => !state.letters.includes(l));
}

/**
 * The choices in a picker prompt on the message line: each [k] (or, for
 * letters, each A(1)) with where its text starts and ends in the prompt.
 */
export function promptChoices(prompt: string): { key: string; start: number; end: number }[] {
  const found: { key: string; start: number; end: number }[] = [];
  for (const m of prompt.matchAll(/\[([0-9a-z])\] |(?<=[ :])([A-Z])\(\d+\)/g)) {
    const start = m.index!;
    const letter = !!m[2];
    const after = prompt.indexOf(letter ? ' ' : '   ', start + m[0].length);
    found.push({ key: m[1] ?? m[2], start, end: after < 0 ? prompt.length : after });
  }
  return found;
}

/** A picker prompt with its `k`th choice inverse: the picker's cursor. */
export function highlightChoice(prompt: string, k: number): string {
  const c = promptChoices(prompt)[k];
  return c && cursorsOn() ? prompt.slice(0, c.start) + highlight(prompt.slice(c.start, c.end)) + prompt.slice(c.end) : prompt;
}

/**
 * The letter picker, for bought and free letters alike: A to Z with the
 * letters already owned dimmed, and the cursor on one of the letters still
 * to get (`cursor` counts those).
 */
export function renderLetterPicker(state: GameState, free: boolean, cursor: number, message = '', columns = 0, lang = ''): string {
  const open = pickerLetters(state, lang);
  const chosen = open[Math.min(cursor, open.length - 1)];
  const all = lang ? (lang === 'greek' ? greekLetters : [...foreignAlphabet(lang)].sort()) : Object.keys(letterValues).sort();
  const known = lang ? foreignLetters(state, lang) : state.letters;
  const letters = all.map((l) => (known.includes(l) ? dim(l) : isCursor(l, chosen) ? highlight(l) : bold(l))).join(' ');
  const name = lang ? `${codebreaking.languages[lang] ?? lang} letter` : 'letter';
  const saved = lang ? (state.foreignFree[lang] ?? 0) : state.freeLetters;
  const title = free
    ? `${state.letterGiftFor ? `A free ${name} for ${state.letterGiftFor}!` : lang ? `A new ${name}!` : 'A new letter key!'} Choose one.${saved > 1 ? `  (${saved} letters to choose)` : ''}`
    : `Buy a ${name} for ${priceNamed(lang ? foreignLetterCost(state, lang) : letterCost(state), state.words, 'words')}.`;
  return [
    titleBar(state, 'Letters', columns),
    '',
    ` ${title}`,
    '',
    `   ${letters}`,
    '',
    ` ${dim('Dimmed letters are yours already.')}`,
    ...(free ? [` ${dim('Not sure yet? [esc] saves it: choose it from the shop any time.')}`] : []),
    ...(message ? ['', ` ${bold(message)}`] : []),
    '',
    rule(columns),
    keyRow([['left/right', 'choose'], ['enter', free ? 'take' : 'buy'], ...(lang ? [] : [['A-Z', free ? 'take' : 'buy'] as [string, string]]), ['esc', free ? 'save for later' : 'done']], columns),
  ].join('\n');
}

/** Exact counts with thousands separators, e.g. 4,011. */
const count = (n: number) => n.toLocaleString('en-US');

/** Genre names for display. */
export const genreNames: Record<Genre, string> = {
  comedy: 'Comedies',
  history: 'Histories',
  tragedy: 'Tragedies',
  sonnet: 'Sonnets',
  greek: 'Greek',
  latin: 'Latin',
};

/** A department's name: its genre's, except that the Greek department is the Classical department once it has Latin too (Justin, 2026-10-17). */
export function departmentName(_state: GameState, genre: Genre | string | undefined): string {
  return genre && genre in genreNames ? 'Typing' : genreNames[genre as Genre]; // one Typing Department per branch (Justin, 2026-12-15)
}

/**
 * One of the opening screens (genre, free scene, first letter): the title,
 * a line of story, a dim explanation, the choices with dim details lined up
 * after them, and the keys.
 */
function openingScreen(intro: string, explain: string[], choices: [string, string, string][], keys: [string, string][], message: string, columns: number, cursor = -1): string {
  const width = Math.max(...choices.map(([, name]) => name.length));
  const row = ([key, name, details]: [string, string, string]) => `   ${bold(`[${key}]`)} ${details ? `${name.padEnd(width)}   ${dim(details)}` : name}`;
  return [
    bold(inverse(` ${theme.title.toUpperCase()} `)),
    '',
    ...(intro ? [` ${intro}`] : []),
    ...explain.map((r) => dim(` ${r}`)),
    '',
    ...choices.map((c, k) => (isCursor(k, cursor) ? highlight(row(c)) : row(c))),
    ...(message ? ['', ` ${bold(message)}`] : []),
    '',
    rule(columns),
    keyRow(keys, columns),
  ].join('\n');
}

/** The prompt for unlocking another genre. */
export function departmentPrompt(state: GameState): string {
  return `Open a department: ${departmentChoices(state).map((g, i) => `[${i + 1}] ${departmentName(state, g)}`).join('   ')}   (any other key cancels)`;
}

/** A bonus as a percentage, e.g. 0.215 -> "21.5%". */
const pct = (x: number) => `${(x * 100).toFixed(1).replace(/\.0$/, '')}%`;

/** Column widths of the monkey table, fixed so nothing shifts as numbers change. */
const col = { name: maxMonkeyNameLength, speed: 8, energy: 7, combo: 5, trait: Math.max(...traits.map((t) => t.name.length)) };

/** Whether the monkey table shows traits: once the manager's book is read. */
const hasTraitColumn = (state: GameState) => state.managerBook;

/** What a monkey's trait is doing for it right now, e.g. "+15% speed" or "-5% speed, +20% pay"; "no effect right now" when nothing. */
export function traitNow(state: GameState, m: MonkeyState): string {
  const parts = (['speed', 'pay', 'rest'] as const).flatMap((e) => {
    const b = traitBonus(state, m, e);
    return b === 0 ? [] : [`${b > 0 ? '+' : ''}${Math.round(b * 100)}% ${e === 'rest' ? 'faster recovery' : e}`];
  });
  const room = traitOf(m)?.room;
  const mates = room ? roomMates(state, m).length : 0;
  if (room && mates > 0) parts.push(`${roomSign(room) >= 0 ? 'helps' : 'drags down'} ${mates} room-mate${mates === 1 ? '' : 's'}`);
  return parts.length > 0 ? parts.join(', ') : 'no effect right now';
}

/** Whether a trait's effect on its room-mates helps (+) or hurts (-) them. */
const roomSign = (room: { happiness?: number; speed?: number }) => (room.happiness ?? 0) + (room.speed ?? 0);

/** A monkey's trait for the TRAIT column: green while it helps, red while it hurts, dim when it does nothing. */
function traitText(state: GameState, m: MonkeyState): string {
  const text = (traitOf(m)?.name ?? '?').padEnd(col.trait);
  const room = traitOf(m)?.room;
  const net =
    traitBonus(state, m, 'speed') + traitBonus(state, m, 'pay') + traitBonus(state, m, 'rest') + (room && roomMates(state, m).length > 0 ? roomSign(room) : 0);
  return net > 0 ? green(text) : net < 0 ? red(text) : dim(text);
}

/** Whether the monkey table has a department column (once there's more than one department). */
const hasDeptColumn = (state: GameState) => departmentGenres(state).length > 1;

/** Width of a monkey row before its line: icon, department, name and heart, speed, energy and combo. */
function monkeyPrefixWidth(state: GameState): number {
  return 1 + 3 + (hasDeptColumn(state) ? 2 : 0) + col.name + 2 + 2 + (hasTraitColumn(state) ? col.trait + 2 : 0) + col.speed + 2 + col.energy + 2 + col.combo + 2;
}

/** A speed for the SPEED column: 0.50/s, 33.3/s, 1.23K/s. */
export function speedText(n: number): string {
  let text = n >= 1000 ? formatNumber(n) : n.toFixed(n < 10 ? 2 : 1);
  // Never wider than the SPEED column, so the columns after it stay put: drop decimals until it fits.
  while (`${text}/s`.length > col.speed && /\.\d/.test(text)) text = text.replace(/\.(\d*)\d/, (_, d: string) => (d ? `.${d}` : ''));
  return `${text}/s`;
}

/** A typist's energy as a percent, green when fresh, yellow when tiring, red when nearly spent; Break or Lunch in blue, Home dim, off its shift. */
function energyText(state: GameState, m: MonkeyState): string {
  if (!isTypist(m) && !(m.manager && !isTemp(m))) return dim('-'.padStart(col.energy)); // managers tire too (Justin, 2026-12-04)
  const phase = monkeyPhase(state, m);
  if (phase.kind === 'break') return blue(phase.name.padStart(col.energy));
  if (phase.kind === 'home') return dim(phase.name.padStart(col.energy));
  const p = Math.round(m.energy * 100);
  const text = `${p}%`.padStart(col.energy);
  return p > energyColors.green ? green(text) : p > energyColors.yellow ? yellow(text) : red(text);
}

/** Whether the Payroll store has a report or checks: once a week has ended or a check is due. */
export function payrollOpen(state: GameState): boolean {
  return state.payroll.week > 0 || unpaid(state).length > 0;
}

/** Whether raises are for sale: once a typist reaches its skill cap (see shopRevealed). */
function raiseShown(state: GameState): boolean {
  return trainees(state).length > 0 && shopRevealed(state, 'shop:typewriter');
}

/** A pay period's report by its weeks: "Weeks 1-2". */
function reportName(week: number): string {
  return payroll.periodWeeks > 1 ? `Weeks ${week - payroll.periodWeeks + 1}-${week}` : `Week ${week}`;
}

const pctText = (n: number) => `${Math.round(n * 1000) / 10}%`;

/** A week's event, as the report tells it. */
export function eventText(state: GameState, e: PayrollEvent): string {
  const dept = departmentName(state, e.genre) ?? 'the';
  if (e.kind === 'sick') return `${e.names[0]} is out sick until ${workday.days[Math.floor(e.until / 1440) % 7]}.`;
  if (e.kind === 'drama') return `Drama in the ${dept} department: ${e.names[0]} and ${e.names[1]} aren't speaking this week.`;
  return `The ${dept} department threw a party. Spirits are high this week.`;
}

/**
 * The Payroll store (Justin, 2026-12-02): last week's report as notes (letters typed,
 * the week's events, monkeys that stand out), raises, signing every check, then a row
 * for each monkey (not temps): its week and its check, signed with [enter].
 */
function payrollItems(state: GameState): ShopItem[] {
  const team = state.monkeys.flatMap((m, i) => (isTemp(m) ? [] : [i]));
  const total = team.reduce((n, i) => n + state.monkeys[i].lastWeek.letters, 0);
  const due = unpaid(state);
  const owed = due.reduce((n, i) => n + state.monkeys[i].owed, 0);
  const report = state.payroll.week;
  // At most three standouts, so the report stays short however big the office.
  const standouts = team.flatMap((i) => {
    const note = weekNote(state, state.monkeys[i]);
    return note ? [{ text: `${monkeyName(state, i)} ${note}.` }] : [];
  }).slice(0, 3);
  return [
    report > 0 ? { text: `${reportName(report)} report: ${formatNumber(total)} letters typed.` } : { text: `The first report comes with the first paychecks, every ${payroll.periodWeeks} weeks.` },
    ...(report > 0 ? (state.payroll.events.length > 0 ? state.payroll.events.map((e) => ({ text: `* ${eventText(state, e)}` })) : [{ text: 'A quiet week.' }]) : []),
    ...standouts,
    due.length > 0
      ? { id: 'signall', star: state.currency >= owed, text: 'Sign every check', effect: `${due.length} check${due.length === 1 ? '' : 's'}; a check left a week makes its monkey slower`, cost: [[owed, 'currency']] as [number, Currency][] }
      : { id: 'signall', text: 'Sign every check', effect: 'every check is signed' },
    ...(state.rent.due
      ? [
          state.rent.owed > 0
            ? { id: 'rent', star: state.currency >= state.rent.owed, text: 'Pay the rent', effect: `${pctText(rentShare(state))} of a month's ${theme.currency}; more for a bigger office`, cost: [[state.rent.owed, 'currency']] as [number, Currency][] }
            : { id: 'rent', text: 'Pay the rent', effect: `next due at the end of the month: ${pctText(rentShare(state))} of its ${theme.currency}`, blocked: 'paid' },
        ]
      : []),
    ...team.map((i): ShopItem => {
      const m = state.monkeys[i];
      const w = m.lastWeek;
      const week = isTypist(m) ? `typed ${formatNumber(w.letters)}${total > 0 ? ` (${Math.round((w.letters / total) * 100)}%)` : ''}, earned ${formatNumber(w.earned)}` : 'staff';
      const effect = `${week}; paid ${Math.round(payShare(m) * 100)}%${paycheckLate(state, m) ? '; LATE' : ''}`;
      return m.owed > 0
        ? { id: `sign:${i}`, star: state.currency >= m.owed, text: `Pay ${monkeyName(state, i)}`, effect, cost: [[m.owed, 'currency']] }
        : { id: `sign:${i}`, text: `Pay ${monkeyName(state, i)}`, effect, blocked: 'paid' };
    }),
  ];
}

/** LATELY's payroll news: a new weekly report, checks to sign, late ones. */
function payrollNews(state: GameState): string[] {
  const due = unpaid(state);
  const late = due.filter((i) => paycheckLate(state, state.monkeys[i])).length;
  return [
    ...(!state.payroll.seen && state.payroll.week > 0 ? [`* The ${reportName(state.payroll.week).toLowerCase()} report is in: Payroll in the shop.`] : []),
    ...(state.rent.owed > 0 ? [(lightsOff(state) ? red : (t: string) => t)(`* Rent is due: ${formatPrice(state.rent.owed)} ${theme.currency} (Payroll in the shop).${lightsOff(state) ? ' The lights are off.' : ''}`)] : []),
    ...(due.length > 0 ? [`* Payday: ${due.length} check${due.length === 1 ? '' : 's'} to sign (${formatPrice(due.reduce((n, i) => n + state.monkeys[i].owed, 0))} ${theme.currency}).`] : []),
    ...(late > 0 ? [red(`* ${late} monkey${late === 1 ? "'s" : "s'"} pay is late: ${late === 1 ? 'it types' : 'they type'} slower until you sign.`)] : []),
  ];
}

/** The game clock on the home screen: "Week 1, Monday 9:05   day shift at work, lunch at 12:00". */
export function clockLine(state: GameState): string {
  const { day, time, week } = clockText(state.clock);
  const shifts = nightShiftOpen(state) ? workday.shifts : workday.shifts.slice(0, 1);
  const status = shifts.map((sh) => {
    const p = shiftPhase(sh.id, state.clock);
    const at = clockText(state.clock + p.minutesLeft).time;
    const what = p.kind === 'work' ? `at work till ${at}` : p.kind === 'home' ? `home till ${at}` : `${p.name.toLowerCase()} till ${at}`;
    return `${sh.name.toLowerCase()}: ${what}`;
  });
  return `${bold(`Week ${week}, ${day} ${time}`)}${dim(`   ${status.join(', ')}`)}`;
}

/** The clock under the title bar's balances, lined up with them (Justin, 2026-12-02); flush left when it wouldn't fit. */
function clockUnderTotals(state: GameState, title: string, columns: number): string {
  const clock = clockLine(state);
  const indent = plainText(title).match(/^ \S.*?\S {2,}/)?.[0].length ?? 1;
  return columns > 0 && indent + plainText(clock).length > columns ? ` ${clock}` : `${' '.repeat(indent)}${clock}`;
}

/** The departments < and > go through on the home screen: only the typing departments. */
export function homeViews(state: GameState): string[] {
  // Only typing departments (Justin, 2026-10-18), and Codebreaking, which works like one (Justin, 2026-12-05).
  return [...departmentGenres(state), ...(codebreakingRoom(state) && staffMembers(state, codebreaking.id).length > 0 ? [codebreaking.id] : [])];
}

/** Every department in the roster's order: the typing departments, then R&D and the staff departments that have monkeys. */
export function staffViews(state: GameState): string[] {
  return [
    ...departmentGenres(state),
    ...(state.researchOpen ? [research.id] : []),
    ...[hr.id, marketing.id, codebreaking.id, records.id, accounting.id].filter((id) => state.monkeys.some((m) => m.department === id)),
  ];
}

/** The department whose monkeys the home screen shows: the one chosen with < > or its number, else the first. */
export function homeView(state: GameState): string | undefined {
  const views = homeViews(state);
  return views.find((g) => g === state.settings.homeDepartment) ?? views[0];
}

/** The play department the home screen shows, if it shows one (not R&D, HR, Marketing or Codebreaking). */
export function homeGenre(state: GameState): Genre | undefined {
  const view = homeView(state);
  return departmentGenres(state).find((g) => g === view);
}

/** A department's name by its view id (a genre, or R&D, HR, Marketing, Codebreaking). */
export function viewName(state: GameState, view: string): string {
  const staff: Record<string, string> = { [research.id]: research.name, [hr.id]: hr.name, [marketing.id]: marketing.name, [codebreaking.id]: codebreaking.name, [records.id]: records.name, [accounting.id]: accounting.name };
  return staff[view] ?? departmentName(state, view as Genre);
}

/** Monkeys by index, managers first, then by seniority: the first hired first (Justin, 2026-10-18). */
export function bySeniority(state: GameState, list: number[]): number[] {
  const m = (i: number) => state.monkeys[i];
  return [...list].sort((a, b) => Number(m(b).manager) - Number(m(a).manager) || (m(a).number || a + 1) - (m(b).number || b + 1));
}

/** The monkeys on the home screen, by index: only the chosen department's, managers first, then by seniority. */
export function homeMonkeys(state: GameState): number[] {
  const view = homeView(state);
  const genre = homeGenre(state);
  const shown = state.monkeys.flatMap((m, i) => (isStaff(m) ? m.department === view : !view || monkeyGenre(state, m) === genre) ? [i] : []);
  return bySeniority(state, shown);
}

/** The monkey at place `cursor` in the home screen's table (kept to the rows shown), or -1 with none. */
export function homeChosen(state: GameState, cursor: number): number {
  const shown = homeMonkeys(state).slice(0, maxMonkeyLines);
  return shown.length === 0 ? -1 : shown[Math.max(0, Math.min(cursor, shown.length - 1))];
}

/** What R&D is up to, in a line: each project under way with how far along and how long it has left. */
export function researchStatus(state: GameState): string {
  const ids = Object.keys(state.researching);
  if (ids.length === 0) return projectsLeft(state).length > 0 ? 'No project under way: start one on the Research page ([tab] menu).' : 'Every project is done.';
  return `Researching ${ids
    .map((id) => {
      const left = researchSecondsLeft(state, id);
      const p = projectOf(id);
      return `${p?.name}: ${formatNumber(Math.floor(researchPointsDone(state, id)))}/${formatNumber(p ? researchPoints(p) : 0)} RP, ${Number.isFinite(left) ? `${formatDuration(left)} left` : 'waiting for its team'}`;
    })
    .join('; ')}`;
}

/** The monkey table's column headings. */
function monkeyHeadings(state: GameState): string {
  return dim(
    ' ' + 'MONKEY'.padEnd(3 + (hasDeptColumn(state) ? 2 : 0) + col.name + 2) + '  ' + (hasTraitColumn(state) ? 'TRAIT'.padEnd(col.trait) + '  ' : '') + 'SPEED'.padStart(col.speed) + '  ' +
      'ENERGY'.padStart(col.energy) + '  ' + 'COMBO'.padStart(col.combo) + '  ' + (state.monkeys.some((m) => !isTypist(m)) ? 'TYPING (or managing, researching)' : 'TYPING'),
  );
}

/** The player's row while alone at the typewriter: no icon, the slowest speed, no energy to spend. */
function playerRow(state: GameState, p: MonkeyState, room: number): string {
  const dept = hasDeptColumn(state) ? '  ' : '';
  const trait = hasTraitColumn(state) ? `${''.padEnd(col.trait)}  ` : '';
  return `    ${dept}${bold(p.name.padEnd(col.name))}    ${trait}${speedText(lettersPerSecond(0)).padStart(col.speed)}  ${dim('-'.padStart(col.energy))}  ${`x${comboMultiplier(state, p).toFixed(1)}`.padStart(col.combo)}  ${renderLine(p, room)}`;
}

/** One monkey's row: its icon (hat dyed), department initial, name (a heart if petted lately), speed, energy, combo and line. */
function monkeyRow(state: GameState, i: number, room: number, chosen = false): string {
  const m = state.monkeys[i];
  const dept = hasDeptColumn(state) ? `${isResearcher(m) ? 'R' : isStaff(m) ? viewName(state, m.department)[0] : (departmentName(state, monkeyGenre(state, m)!) ?? ' ')[0]} ` : '';
  // The home cursor: the chosen monkey's name inverse.
  const name = `${chosen && cursorsOn() ? highlight(monkeyName(state, i).padEnd(col.name)) : monkeyName(state, i).padEnd(col.name)}${m.petHappiness > 0 ? '<3' : '  '}`;
  const speed = !isTypist(m) ? dim('-'.padStart(col.speed)) : speedText(currentSpeed(state, m)).padStart(col.speed);
  const combo = !isTypist(m) ? dim('-'.padStart(col.combo)) : `x${comboMultiplier(state, m).toFixed(1)}`.padStart(col.combo);
  const trait = hasTraitColumn(state) ? `${traitText(state, m)}  ` : '';
  return ` ${dyed(m, iconOf(m))} ${dept}${name}  ${trait}${speed}  ${energyText(state, m)}  ${combo}  ${isCodebreaker(m) ? codebreakerLine(state, i, room) : m.manager ? managerLine(m) : isResearcher(m) ? researcherLine(state, m) : isRecorder(m) ? recordsStatus(state).toUpperCase() : renderLine(m, room)}`;
}

/** What Records has written down: sentences, and how full the book under way is. */
export function recordsStatus(state: GameState): string {
  const books = state.recordBooks.length;
  return `${count(recordCount(state))} sentences recorded${books > 0 ? ` in ${count(books)} full book${books === 1 ? '' : 's'}` : ''}, this book ${state.recordDraft.length}/${records.bookSize}`;
}

/** The last sentence Records wrote down, as words, or none. */
function lastRecorded(state: GameState): string[] {
  const last = state.recordDraft[state.recordDraft.length - 1] ?? state.recordBooks[state.recordBooks.length - 1]?.slice(-1)[0];
  return last ? last.split(' ') : [];
}

/** A researcher's line on the home screen: what R&D is working on. */
/** What Codebreaking is doing: its focus and how far along it is. */
export function codebreakingStatus(state: GameState): string {
  const focus = state.codebreakFocus;
  if (!focus) return codebreakTargets(state).length > 0 ? 'waiting for a focus: [f] picks one' : 'nothing to work on yet';
  if (focus === 'telegram') {
    const t = unreadTelegram(state);
    return t ? `running the Bombe on the telegram: ${formatNumber(Math.floor(t.tested))} of ${formatNumber(telegramSettings(state.telegrams.indexOf(t)))} settings tested` : 'the telegram';
  }
  if (focus === 'message') {
    const m = state.codeMessage;
    return m ? `decoding a message for ${formatNumber(messagePay(m.n))} credits: ${m.words.length} of ${messageTokens(m.n).length} words` : 'a message';
  }
  if (focus.startsWith('alphabet:')) {
    const lang = focus.slice('alphabet:'.length);
    return `working out the ${codebreaking.languages[lang] ?? lang} alphabet: ${foreignLetters(state, lang).length} of ${foreignAlphabet(lang).length} letters, next ${Math.floor(100 * Math.min(1, (state.alphabetTries[lang] ?? 0) / alphabetCost(state, lang)))}%`;
  }
  const s = state.safes[focus];
  return s ? `cracking the ${departmentName(state, focus as Genre) ?? ''} safe: ${formatNumber(Math.floor(s.tries))} combinations tried` : '';
}

/** A small seeded random source for the codebreakers' guesses on the home screen (the screen stays pure: the same state draws the same). */
function guessRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A codebreaker's line on the home screen (Justin, 2026-12-05: Codebreaking
 * "works like a typing department"): its guesses at the focus. At a safe,
 * combinations (the characters the manager has worked out stay put); at a
 * telegram, the cipher run through the rotor settings it's testing; at a
 * message, the words decoded so far and its guess at the next, whose letters
 * come out one at a time; at an alphabet, letters of it at random.
 */
export function codebreakerLine(state: GameState, i: number, room = Infinity): string {
  const m = state.monkeys[i];
  const width = Number.isFinite(room) ? Math.max(10, room) : 60;
  const focus = state.codebreakFocus;
  if (m.manager) return `MANAGER (tries +${Math.round(100 * staffManagerBonus(state, codebreaking.id))}%${codebreakQueueSize(state) > 0 ? `, queue ${state.codebreakQueue.length}/${codebreakQueueSize(state)}` : ''}): ${codebreakingStatus(state).toUpperCase()}`.slice(0, width);
  if (!focus) return dim('WAITING FOR A FOCUS');
  const rng = guessRng(i * 7919 + Math.floor(state.clock * 2));
  const pick = (from: string | string[]) => from[Math.min(from.length - 1, Math.floor(rng() * from.length))];
  if (focus === 'telegram') {
    const t = unreadTelegram(state);
    if (!t) return '';
    const key = randomKey(t.key.plugs.length / 2, rng);
    const head = `${key.rotors.map((r) => rotorNames[r]).join('-')} ${key.start} `;
    return dim(head) + encipher(key, telegramCipher(state, state.telegrams.indexOf(t))).slice(0, Math.max(0, width - head.length));
  }
  if (focus === 'message') {
    const msg = state.codeMessage;
    if (!msg) return '';
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const word = msg.current;
    const shown = Math.floor((word.length * msg.tries) / codeMessageRules.triesPerWord);
    const guess = word ? [...word].map((c, k) => (k < shown || !/[A-Z]/.test(c) ? c : pick(alphabet))).join('') : '...';
    const before = msg.words.join(' ');
    const keep = Math.max(0, width - guess.length - 1);
    return `${before.length > keep ? before.slice(before.length - keep) : before}${before ? ' ' : ''}${bold(guess)}`;
  }
  if (focus.startsWith('alphabet:')) {
    const letters = foreignAlphabet(focus.slice('alphabet:'.length));
    return Array.from({ length: Math.min(width, 40) }, () => pick(letters)).join('');
  }
  const safeState = state.safes[focus];
  if (!safeState) return '';
  const lock = lockOf(safeState.level);
  const known = knownCharacters(state, safeState.level);
  const guesses: string[] = [];
  while ((guesses.length + 1) * (lock.length + 1) <= width && guesses.length < 12) guesses.push(safeState.combo.slice(0, known) + Array.from({ length: lock.length - known }, () => pick(lock.symbols)).join(''));
  const last = guesses.pop() ?? '';
  return `${guesses.map(dim).join(' ')}${guesses.length ? ' ' : ''}${bold(last)}`;
}

/** The Codebreaking tab's rows under its table: its focus and, with a manager, its queue. */
function codebreakingRows(state: GameState, label: (s: string) => string): string[] {
  const size = codebreakQueueSize(state);
  return [
    `${label('Focus')} ${state.codebreakFocus ? focusName(state.codebreakFocus) : dim('none')}${dim(`   ${codebreakingStatus(state)}`)}`,
    ...(size > 0 ? [`${label('Queue')} ${state.codebreakQueue.length > 0 ? state.codebreakQueue.map(focusName).join(', ') : dim('empty')}${dim(`   (${state.codebreakQueue.length}/${size}, kept by the manager)`)}`] : []),
  ];
}

function researcherLine(state: GameState, m: MonkeyState): string {
  const p = m.project in state.researching ? projectOf(m.project) : undefined;
  return p ? `RESEARCHING ${p.name.toUpperCase()} ${formatNumber(Math.floor(researchPointsDone(state, p.id)))}/${formatNumber(researchPoints(p))} RP` : dim('RESEARCHING nothing yet');
}

/** What Codebreaking can turn to, by name: a department's safe, or the scroll. */
export function focusName(focus: string): string {
  if (!focus) return 'nothing';
  if (focus === 'message') return 'the paid message';
  if (focus.startsWith('alphabet:')) return `the ${codebreaking.languages[focus.slice('alphabet:'.length)] ?? ''} alphabet`;
  return focus === 'telegram' ? 'the telegram' : `the ${genreNames[focus as Genre] ?? ''} safe`;
}

/** Codebreaking's choices for its focus or queue, each with what's left of it. */
export function focusChoices(state: GameState): { target: string; text: string }[] {
  return codebreakTargets(state).map((t) => {
    const left = codebreakWorkLeft(state, t);
    const tag = t === state.codebreakFocus ? dim('  (now)') : state.codebreakQueue.includes(t) ? dim(`  (queued ${state.codebreakQueue.indexOf(t) + 1})`) : '';
    return { target: t, text: `${focusName(t)}${dim(`  about ${formatAmount(Math.ceil(left))} tries${t.startsWith('alphabet:') ? ' a letter' : ''}`)}${tag}` };
  });
}

/**
 * The telegrams that came: each in five-letter groups as it came, and once
 * the Bombe finds its key, the key and the plain text.
 */
export function renderTelegrams(state: GameState, columns = 0): string {
  return [titleBar(state, 'Telegrams', columns), '', ...telegramRows(state, columns), rule(columns), keyRow([['esc', 'back']], columns)].join('\n');
}

/** Each telegram, as renderTelegrams shows them (also the Texts page's Codes tab). */
function telegramRows(state: GameState, columns = 0): string[] {
  const width = Math.max(30, (columns > 0 ? Math.min(columns, 100) : 80) - 4);
  const rows = state.telegrams.flatMap((t, n) => {
    const head = ` ${bold(`Telegram ${n + 1}`)}${t.read ? dim(`  key: rotors ${t.key.rotors.map((r) => rotorNames[r]).join(' ')}, start ${t.key.start}, plugs ${t.key.plugs.match(/../g)?.join(' ') ?? 'none'}`) : ''}`;
    const cipher = wrapWords(inGroups(telegramCipher(state, n)), width).map((r) => `  ${t.read ? dim(r) : r}`);
    const plain = t.read
      ? wrapWords(telegramText(n), width).map((r) => `  ${bold(r)}`)
      : [dim(`  ${bombeBuilt(state) ? `${formatNumber(Math.floor(t.tested))} of ${formatNumber(telegramSettings(n))} settings tested${state.codebreakFocus === 'telegram' ? '' : ` (${codebreaking.name} is working on ${focusName(state.codebreakFocus)})`}` : `Enciphered on an Enigma machine. ${research.name} might find a way in.`}`)];
    return [head, ...cipher, ...plain, ''];
  });
  return [dim(' A knock at the door, and a telegram with no explanation.'), '', ...rows];
}

/** The Texts page's Codes tab: every safe found, hardest last, with its combination or password once cracked, then the telegrams. */
function codeRows(state: GameState, columns = 0): string[] {
  const found = Object.entries(state.safes).sort(([, a], [, b]) => a.level - b.level);
  const safeRows = found.map(([g, x]) => {
    const name = `${departmentName(state, g as Genre) ?? 'A'} safe`;
    const lock = `${lockOf(x.level).name} (${formatAmount(lockCombinations(x.level))} combinations)`;
    return x.open
      ? ` ${bold(name)}  ${green(x.combo)}  ${dim(`${lock}, cracked after ${formatAmount(Math.floor(x.tries))} tries`)}`
      : ` ${bold(name)}  ${x.combo.slice(0, knownCharacters(state, x.level))}${'?'.repeat(x.combo.length - knownCharacters(state, x.level))}  ${dim(`${lock}, ${formatAmount(Math.floor(x.tries))} tried${knownCharacters(state, x.level) > 0 ? `, ${formatAmount(combinationsLeft(state, x.level))} left to try` : ''}${state.codebreakFocus === g ? '' : ' (not in focus)'}`)}`;
  });
  return [...(found.length > 0 ? [dim(' SAFES'), ...safeRows, ''] : []), ...(state.telegrams.length > 0 ? [dim(' TELEGRAMS'), ...telegramRows(state, columns)] : []), ...messageRows(state, columns)];
}

/** Paid messages (Justin, 2026-12-05): the one being decoded, word by word, then the ones decoded, newest first. */
function messageRows(state: GameState, columns = 0): string[] {
  const width = Math.max(30, (columns > 0 ? Math.min(columns, 100) : 80) - 4);
  const m = state.codeMessage;
  if (!m && state.codeMessages.length === 0) return [];
  const now = m
    ? [
        ` ${bold('Being decoded')}${dim(`  ${formatNumber(messagePay(m.n))} credits when done${state.codebreakFocus === 'message' ? '' : ` (${codebreaking.name} is working on ${state.codebreakFocus ? focusName(state.codebreakFocus) : 'nothing'})`}`)}`,
        ...wrapWords([...m.words, ...messageTokens(m.n).slice(m.words.length).map((w) => w.replace(/[A-Z{}]/g, '?'))].join(' '), width).map((r) => `  ${r}`),
        '',
      ]
    : [];
  const done = state.codeMessages.flatMap((x) => [...wrapWords(x.text, width).map((r) => `  ${bold(r)}`), dim(`  paid ${formatNumber(x.pay)} credits`), '']);
  return [dim(' PAID MESSAGES'), ...now, ...done];
}

/** Letters a monkey's line has room for on a screen this many columns wide (after its columns, keeping the last column and the cursor free). */
export function lineRoom(state: GameState, columns: number): number {
  return columns - monkeyPrefixWidth(state) - 2;
}

/** The typewriter keys owned: combinations, then how many word keys; keys missing a letter dimmed. */
export function keysRow(state: GameState): string {
  const usable = usableKeys(state);
  const show = (k: string) => (usable.includes(k) ? bold(k) : dim(k));
  const combos = state.keys.filter((k) => typewriterKeys.combinations.includes(k));
  const words = state.keys.length - combos.length;
  return [combos.map(show).join(' '), words > 0 ? dim(`+ ${words} word key${words === 1 ? '' : 's'}`) : ''].filter(Boolean).join('   ') || dim('none yet');
}

/** The popup when an R&D key pack brings keys (state.keyNote holds them). */
export function keyNoteText(state: GameState): string[] {
  const keys = state.keyNote.split(' ');
  return [
    `NEW TYPEWRITER KEYS: ${state.keyNote}`,
    `Your monkeys can now type ${keys.length === 1 ? 'this' : 'each of these'} in one keystroke, so long words and long chains come much more often. A key works once you own all its letters.`,
    'More key packs wait in R&D.',
  ];
}

/** The alphabet in order: letters you own in their places, the rest as blank slots. */
/** A foreign alphabet in its own order: letters known in their places, the rest as blanks. */
function foreignLetterRow(state: GameState, lang: string): string {
  const known = foreignLetters(state, lang);
  const all = lang === 'greek' ? greekLetters : [...foreignAlphabet(lang)].sort();
  return all.map((l) => (known.includes(l) ? bold(l) : dim('_'))).join(' ') + dim(`   (${known.length} of ${all.length})`);
}

function letterRow(state: GameState): string {
  const alphabet = Object.keys(letterValues).sort();
  return alphabet.map((l) => (state.letters.includes(l) ? bold(l) : dim('_'))).join(' ') + dim(`   (${state.letters.length} of ${alphabet.length})`);
}

/** How many news items LATELY shows when the screen's height isn't known. */
export const latelyShown = 3;

/** What happened lately: the last word, line and milestone (dim), the newest `news` items, anything waiting for you, then the newest message in bold. */
function latelyLines(state: GameState, message: string, columns = 0, news = latelyShown): string[] {
  const l = state.lately;
  const room = (columns > 0 ? columns : 80) - 4;
  /** A sentence's words after its label, cut short with ... to fit the line. */
  const sentence = (label: string, words: string[]) => {
    const text = `${label}: ${words.join(' ')}`;
    return dim(text.length <= room ? text : `${text.slice(0, room - 3).replace(/ \S*$/, '')} ...`);
  };
  const rows = [
    ...(state.lastWord ? [dim(`Last word: ${state.lastWord} +${formatNumber(state.lastWordPoints)}`)] : []),
    ...(l.longWord ? [dim(`Longest word lately: ${l.longWord} (${l.longWord.length} letters)`)] : []),
    ...(l.lastSentence.length > 0 ? [sentence('Last sentence', l.lastSentence)] : []),
    ...(l.longSentence.length > 0 ? [sentence(`Longest sentence lately (${l.longSentence.length} words)`, l.longSentence)] : []),
    ...[...lastLineText(state), ...lastMilestoneText(state)].map((t) => dim(t.replace(/^\* /, ''))),
    ...l.news.filter((n) => state.stats.secondsTyping - n.at <= latelyRules.windowSeconds).filter((_, i, all) => i >= all.length - news).map((n) => `* ${n.text}`),
    ...payrollNews(state),
    ...(departmentPicks(state) > 0 && departmentGenres(state).length > 0 ? ['* You can open a new department in the Staff store.'] : []),
    ...(canBuildLab(state) ? ['* You can build an R&D lab on the office map ([o], then [n]).'] : []),
    ...(canBuildHR(state) ? [`* You can build a ${hr.name} Department on the office map ([o], then [n]).`] : []),
    ...state.playsDone.filter((id) => canPublish(state, id)).slice(0, 1).map((id) => `* ${getPlay(id)?.title ?? id} is finished: publish it as a Folio from its script page.`),
    ...(canBuildMarketing(state) ? [`* You can build a ${marketing.name} Department on the office map ([o], then [n]).`] : []),
    ...(canBuildCodebreaking(state) ? [`* You can build a ${codebreaking.name} Department on the office map ([o], then [n]).`] : []),
    ...(canBuildRecords(state) ? [`* You can build a ${records.name} Department on the office map ([o], then [n]): it keeps the monkeys' best sentences in books.`] : []),
    ...(unreadTelegram(state) && !bombeBuilt(state) ? [`* A telegram came, in Enigma: read it in the Staff store; ${research.name} can study it.`] : []),
    ...(codebreakers(state).length > 0 ? [`${codebreaking.name}: ${codebreakingStatus(state)}`] : []),
    ...(recorders(state).length > 0 ? [`${records.name}: ${recordsStatus(state)}`] : []),
    ...(lastRecorded(state).length > 0 && recorders(state).length > 0 ? [sentence('Last recorded', lastRecorded(state))] : []),
    ...(royalties(state) > 0 ? [`${marketing.name}: royalties ${formatNumber(royalties(state))} ${theme.currency}/s`] : []),
    ...(message ? [bold(message)] : []),
  ];
  return rows.length === 0 ? [] : ['', dim(' LATELY'), ...rows.map((r) => `   ${r}`)];
}

/**
 * The keys shown under the home screen: only the main ones (Justin,
 * 2026-10-21), since the navigation bar goes everywhere; every key is on the [/] page.
 */
function homeKeys(state: GameState, columns: number): string[] {
  if (playerTyping(state)) return [keyRow([['h', `${opening.pressAction} ${state.letters[0] ?? ''}`], ['space', 'open shop'], ['/', 'all keys'], ['q', 'quit']], columns)];
  return [
    keyRow([
      ...(homeViews(state).length > 1 ? [['<>', 'department'] as [string, string]] : []),
      ...(homeView(state) === codebreaking.id ? [['f', 'focus'] as [string, string], ...(codebreakQueueSize(state) > 0 ? [['u', 'queue'] as [string, string]] : [])] : []),
      ['up/down', 'choose a monkey'],
      ['enter', 'details'],
      ['h', theme.pokeAction],
      ['space', 'open shop'], // the button to open the shop, as [esc] closes it (Justin, 2026-10-26)
      ['/', 'all keys'],
      ['q', 'quit'],
    ], columns),
  ];
}

/** Every key on the home screen, for the [/] page. */
export function renderHomeKeys(state: GameState): string {
  const group = (title: string, keys: [string, string][]) => [dim(` ${title}`), ...keys.map(([k, what]) => `   ${bold(`[${k}]`.padEnd(9))} ${what}`), ''];
  return [
    titleBar(state, 'Keys'),
    '',
    ...group('GO TO', [
      ['tab', 'the menu of every page, from any screen (or click [tab] menu in the title bar); [ and ] switch a page\'s tabs'],
      ['space', 'the shop (then [up/down] choose, [enter] or [1-9] buy, [[/]] another store, [i] inspect)'],
      ['m', 'your monkeys: each one\'s job, typing, hats and trait (the Monkeys page)'],
      ['i', 'the inventory: your hats and furniture put away; move hats (a Monkeys tab)'],
      ['p', 'the script: plays, pins and scenes to buy (the Texts page, once you have foreign texts or codes: [c] for its contents, [/] for its tabs)'],
      ['o', 'the office map, from any screen'],
      ['backspace', 'back home, from any screen'],
      ['t', 'statistics (the Records page)'],
      ['a', 'achievements (a Records tab)'],
      ['w', 'the dictionary of words your monkeys have spelled (a Records tab)'],
      ['c', 'options'],
    ]),
    ...group('MONKEYS', [
      ...(homeViews(state).length > 1 ? [['<>', "show the department before or after (the tabs above the table; , and . too)"] as [string, string]] : []),
      ...(homeViews(state).includes(codebreaking.id) ? [['f', "Codebreaking's focus, for the whole department (its tab)"] as [string, string], ['u', "Codebreaking's queue: what its manager turns to next (its tab)"] as [string, string]] : []),
      ['up/down', 'choose a monkey (its name is highlighted)'],
      ['enter', "the chosen monkey's details"],
      ['h', theme.pokeAction],
      ['n', 'name the chosen monkey'],
      ['d', 'move the chosen monkey to another department (pick it from a list)'],
    ]),
    ...group('ANY TIME', [['?', `flip a coin: double all your ${theme.currency} or lose them all`]]),
    ...group('GAME', [
      ['s', 'save now (the game also saves on its own)'],
      ['tab 0', 'restart: start a new game (in the [tab] menu)'],
      ['`', 'dev tools'],
      ['q', 'quit'],
    ]),
    dim(` ${theme.title} v${GAME_VERSION}`),
    rule(),
    keyRow([['esc', 'back']]),
  ].join('\n');
}

/**
 * The pages the [tab] menu goes to (Justin, 2026-10-21: the menus were "a mess
 * and difficult to navigate"; then "a popup or dropdown menu button" instead
 * of a bar and arrows). Monkeys and Records each hold a few screens as tabs.
 */
export type Page = 'home' | 'shop' | 'monkeys' | 'office' | 'research' | 'texts' | 'records' | 'options' | 'company';
export const pages: Page[] = ['home', 'shop', 'monkeys', 'office', 'texts', 'records', 'options', 'research', 'company']; // pages unlocked later go last
export const pageNames: Record<Page, string> = { home: 'Home', shop: 'Shop', monkeys: 'Monkeys', office: 'Office', research: 'Research', texts: 'Texts', records: 'Records', options: 'Options', company: 'Company' };
/** The pages in the [tab] menu now: Research once the R&D lab is built (Justin, 2026-10-21); Company once the Bank opens or there's another branch. */
export function pagesFor(state: GameState): Page[] {
  return pages.filter((p) => (p !== 'research' || !!labRoom(state)) && (p !== 'company' || state.bankOpen || state.branches.length > 0));
}
export type Tab = 'roster' | 'inventory' | 'statistics' | 'achievements' | 'dictionary';
export const pageTabs: Partial<Record<Page, Tab[]>> = { monkeys: ['roster', 'inventory'], records: ['statistics', 'achievements', 'dictionary'] };
const tabNames: Record<Tab, string> = { roster: 'Roster', inventory: 'Inventory', statistics: 'Statistics', achievements: 'Achievements', dictionary: 'Dictionary' };

/** The tabs of a page that has them (Monkeys, Records), the open one lit, each clickable; none for other pages. Every page is in the [tab] menu. */
export function pageTabsRow(page: Page, tab?: Tab): string[] {
  const tabs = pageTabs[page];
  if (!tabs) return [];
  const item = (t: Tab) => (t === tab ? bold(inverse(`[${tabNames[t]}]`)) : `[${tabNames[t]}]`);
  return [` ${tabs.map(item).join(' ')}   ${dim('[ and ] switch tabs')}`];
}

/** Every key of the script page; its key row shows the main ones, [/] the rest. */
export const scriptKeys: [string, string][] = [
  ['up/down', 'line'],
  ['left/right', 'scene'],
  ['pgup/pgdn', 'page'],
  ['enter', 'pin'],
  ['u', 'unpin all yours'],
  ['w', 'buy the whole text'],
  ['space', 'shop'],
  ['c', 'contents'],
  ['[/]', 'pinned lines'],
  [',/.', 'scenes you own'],
  ['f', 'shortest line in reach'],
  ['esc', 'back'],
];

/** Every key of a shop; its key row shows the main ones, [/] the rest. */
export function shopKeys(state: GameState, store: Store, onMap = false): [string, string][] {
  return [['up/down', 'choose'], ['enter', 'buy'], ['1-9', 'buy'], ...(openStores(state, store, onMap).length > 1 ? [['[/]', 'store'] as [string, string]] : []), ['i', 'inspect'], ['esc', 'back']];
}

/** A screen with each line wider than `columns` wrapped at the end of a word (wrapAnsi), as the terminal front end draws it; 0 columns: unchanged. */
function wrapLines(screen: string, columns: number): string {
  return screen
    .split('\n')
    .flatMap((l) => wrapAnsi(l, columns))
    .join('\n');
}

/** Renders the whole game screen as plain text. `rows` is the game's height, for the shop popup over the home screen (0: no padding). */
export function renderScreen(state: GameState, message = '', shop: Store | null = null, columns = 0, cursor = -1, rows = 0, chosen = -1, news = latelyShown): string {
  const starter = starterGenre(state);
  if (starter) {
    const choices = starterPlays(state);
    return openingScreen(
      state.owned.length === 0 ? 'Choose a free first play for your monkeys to work toward.' : `Choose a free first play for your new ${genreNames[starter]} department.`,
      ['Later you can buy more plays in the script.'],
      choices.map((play, i) => [String(i + 1), play.title, `${count(play.lines.length)} line${play.lines.length === 1 ? '' : 's'}`]),
      [['up/down', 'choose'], ['enter', 'pick'], [choices.length === 1 ? '1' : `1-${choices.length}`, 'pick'], ['p', 'save profiles'], ['q', 'quit']],
      message,
      columns,
      cursor,
    );
  }

  if (state.letters.length === 0) {
    return openingScreen(
      'Your monkey sits at a typewriter with no keys.',
      ['Pick its first letter. It has to be a word on its own.'],
      startingLetters.map((l) => [l.toLowerCase(), l, ''] as [string, string, string]),
      [['up/down', 'choose'], ['enter', 'pick'], [startingLetters.map((l) => l.toLowerCase()).join('/'), 'pick'], ['p', 'save profiles'], ['q', 'quit']],
      message,
      columns,
      cursor,
    );
  }

  // The shop is a popup over the bottom of the home screen; Research is a page of its own.
  if (shop === 'research') return renderShop(state, shop, cursor, message, columns);
  // The home screen is first made as tall as the game (`rows`), its keys at the bottom, so the shop
  // covers only its own height and as much of LATELY as fits stays in sight (Justin, 2026-10-22).
  // It's spread as the home screen is without the shop, so opening the shop moves nothing above it.
  // Both are wrapped to the screen first, as the front end wraps them, so a line that wraps still counts.
  if (shop) return coverBottom(spreadHeight(wrapLines(renderScreen(state, '', null, columns, -1, rows, chosen, news), columns), rows), wrapLines(renderShop(state, shop, cursor, message, columns, true), columns), columns);
  return [...homeLines(state, message, columns, chosen, news), '', rule(columns), ...homeKeys(state, columns)].join('\n');
}

/** The home screen's department tabs: each department's name, the shown one inverse; they wrap to the screen. */
function departmentTabs(state: GameState, views: string[], view: string, columns: number): string[] {
  // No numbers: < and > switch them (Justin, 2026-11-27).
  const tabs = views.map((v) => {
    const name = viewName(state, v);
    return v === view ? bold(inverse(` ${name} `)) : ` ${name} `;
  });
  const rows = [''];
  for (const t of tabs) {
    const last = rows.length - 1;
    if (columns > 0 && rows[last] && plainText(rows[last] + t).length >= columns) rows.push(t);
    else rows[last] += t;
  }
  return rows;
}

/** The home screen above its keys: the monkey table, letters, script, LATELY and pins. */
function homeLines(state: GameState, message: string, columns: number, chosen = -1, news = latelyShown): string[] {
  const [written, ownedLines] = ownedProgress(state);
  const ownedScenes = scenesOwned(state);
  const room = columns > 0 ? lineRoom(state, columns) : Infinity;
  const label = (s: string) => dim(` ${s.padEnd(8)}`);
  const views = homeViews(state);
  const shown = homeMonkeys(state);
  const view = homeView(state);
  const title = titleBar(state, 'Home', columns);
  const lines = [
    title,
    // The clock right under the balances, bold (Justin, 2026-12-02); it left the rows under the letters, so the height holds.
    ...(state.monkeys.length > 0 ? [clockUnderTotals(state, title, columns)] : []),
    '',
    // With several departments, one at a time, picked on a row of tabs (Justin, 2026-10-18): < > (no numbers since 2026-11-27).
    ...(views.length > 1 && view ? [...departmentTabs(state, views, view, columns), ''] : []),
    monkeyHeadings(state),
    // Alone at the typewriter before the first hire (Justin, 2026-10-26).
    ...(state.player && playerTyping(state) ? [playerRow(state, state.player, room)] : []),
    ...shown.slice(0, maxMonkeyLines).map((i) => monkeyRow(state, i, room, i === chosen)),
    ...(shown.length > maxMonkeyLines ? [dim(` ...and ${shown.length - maxMonkeyLines} more monkeys typing`)] : []),
    '',
    // Codebreaking's tab shows its focus and queue (Justin, 2026-12-05).
    ...(view === codebreaking.id ? codebreakingRows(state, label) : []),
    // Kept once complete, as an accomplishment (Justin, 2026-12-04; from 2026-10-17 it hid once complete).
    // The Classical tab shows its language's alphabet, learned a letter at a time (Justin, 2026-12-05).
    `${label('Letters')} ${homeGenre(state) && isForeign(textGenre(state, homeGenre(state))) ? foreignLetterRow(state, textGenre(state, homeGenre(state))!) : letterRow(state)}`,
    // Keys on the home screen once they open (Justin, 2026-12-04: they went unnoticed).
    ...(keysUnlocked(state) ? [`${label('Keys')} ${keysRow(state)}`] : []),
    ...(state.owned.length === 0 ? [] : [`${label('Script')} ${count(written)} / ${count(ownedLines)} lines written${dim(`   ${count(ownedScenes)} scene${ownedScenes === 1 ? '' : 's'} owned`)}`]),
    // Research under the script line, not in LATELY (Justin, 2026-11-27).
    ...(state.researchOpen ? [`${label('Research')} ${researchStatus(state)}`] : []),
    ...milestoneSummary(state).map((b) => `${label('Bonuses')} ${b}`),
    ...latelyLines(state, message, columns, news),
    ...pinnedText(state),
  ];
  return lines;
}

/** Monkeys that type (not managers), by index. */
export function typists(state: GameState): number[] {
  return state.monkeys.flatMap((m, i) => (isTypist(m) ? [i] : []));
}

/** Typing monkeys that can be upgraded: all but temps. */
export function trainees(state: GameState): number[] {
  return typists(state).filter((i) => !isTemp(state.monkeys[i]));
}

/** A raise's pay: "5% -> 7%" of what the monkey earns (see payroll). */
function raiseText(m: MonkeyState): string {
  return `${Math.round(payShare(m) * 100)}% -> ${Math.round((payShare(m) + payroll.perRaise) * 100)}%`;
}

/** Who an upgrade popup offers: Faster typing or a raise for a typist, a manager's upgrade, or a typist to promote to manager. */
export type UpgradeKind = 'skill' | 'typewriter' | 'manager' | 'promote' | 'dept';

/**
 * An upgrade popup's columns, one per department (Justin, 2026-10-21: the
 * monkeys "in vertical columns by department"; managers "with the
 * departments in columns"): each cell a monkey with what it gets and the
 * price, green when you can buy it. `monkeys` holds each cell's monkey.
 */
export function upgradeColumns(state: GameState, kind: UpgradeKind): { cols: { heading: string; cells: string[][] }[]; monkeys: number[][] } {
  const cols: { heading: string; cells: string[][] }[] = [];
  const monkeys: number[][] = [];
  for (const g of departmentGenres(state)) {
    const team =
      kind === 'manager'
        ? state.monkeys.flatMap((m, i) => (m.manager && !isTemp(m) && monkeyGenre(state, m) === g ? [i] : []))
        : kind === 'promote'
          ? state.monkeys.flatMap((m, i) => (isTypist(m) && !isTemp(m) && monkeyGenre(state, m) === g ? [i] : []))
          : trainees(state).filter((i) => monkeyGenre(state, state.monkeys[i]) === g);
    if (team.length === 0) continue;
    if (kind === 'manager') {
      const cells: string[][] = [];
      const who: number[] = [];
      for (const i of team) {
        const m = state.monkeys[i];
        const now = 1 + managers.bonusPerLevel * m.managerLevel;
        const cost = managerUpgradeCost(state, m);
        const slots = slotsAtLevel(m.managerLevel);
        const cell = [`${monkeyName(state, i)}: level ${m.managerLevel} -> ${m.managerLevel + 1}`, `bananas x${now.toFixed(1)} -> x${(now + managers.bonusPerLevel).toFixed(1)}`, slotsAtLevel(m.managerLevel + 1) > slots ? `word slots ${slots} -> ${slots + 1}` : nextSlotText(m.managerLevel), `${formatPrice(cost)} Bananas`];
        cells.push(state.currency >= cost ? cell.map(affordable) : cell);
        who.push(i);
      }
      cols.push({ heading: departmentName(state, g), cells });
      monkeys.push(who);
      continue;
    }
    cols.push({
      heading: departmentName(state, g),
      cells: team.map((i) => {
        const m = state.monkeys[i];
        if (kind === 'promote') {
          const boss = managerOf(state, g);
          if (boss && canSwapManager(state, i)) return [affordable(`${monkeyName(state, i)}  swap with ${monkeyName(state, state.monkeys.indexOf(boss))}`)];
          const why = promoteBlocker(state, i);
          const cell = `${monkeyName(state, i)}  ${why || 'free'}`;
          return [why ? dim(cell) : affordable(cell)];
        }

        const capped = kind === 'skill' && m.skill >= skillCap(m);
        const cost = kind === 'skill' ? typingUpgradeCost(m.skill) : typewriterCost(m);
        const what = kind === 'skill' ? `skill ${m.skill}/${skillCap(m)}` : `cap ${skillCap(m)} -> ${skillCap(m) + typing.levelsPerTypewriter}, pay ${raiseText(m)}`;
        const cell = `${monkeyName(state, i)}  ${what}  ${capped ? 'needs a raise' : `${formatPrice(cost)} ${theme.currency}`}`;
        return [!capped && state.currency >= cost ? affordable(cell) : capped ? dim(cell) : cell];
      }),
    });
    monkeys.push(team);
  }
  // Staff departments' managers come up from their own workers too (Justin, 2026-12-04).
  if (kind === 'promote') {
    for (const id of staffManagers.departments) {
      const team = staffWorkers(state, id).filter((i) => !isTemp(state.monkeys[i]));
      if (team.length === 0) continue;
      const boss = staffManager(state, id);
      cols.push({
        heading: viewName(state, id),
        cells: team.map((i) => {
          if (boss && canSwapManager(state, i)) return [affordable(`${monkeyName(state, i)}  swap with ${monkeyName(state, state.monkeys.indexOf(boss))}`)];
          const why = promoteBlocker(state, i);
          const cell = `${monkeyName(state, i)}  ${why || 'free'}`;
          return [why ? dim(cell) : affordable(cell)];
        }),
      });
      monkeys.push(team);
    }
  }
  return { cols, monkeys };
}

/**
 * The departments the Upgrades store lists (Justin, 2026-12-03: "one tab in
 * the shop for upgrading monkeys ... an entry for each department"): each
 * typing department, then each staff department with monkeys in it (Records
 * aside: out of the game for now). '' is the office's typists before the first
 * department opens.
 */
export function upgradeDepartments(state: GameState): string[] {
  const typing = departmentGenres(state).length > 0 ? departmentGenres(state) : state.monkeys.some((m) => !isStaff(m)) ? [''] : [];
  const staff = [research.id, hr.id, marketing.id, codebreaking.id, accounting.id, branches.id].filter((id) => state.monkeys.some((m) => m.department === id));
  return [...typing.filter((g) => state.monkeys.some((m) => !isStaff(m) && (monkeyGenre(state, m) ?? '') === g)), ...staff];
}

/** The monkeys of an Upgrades department, managers first, then by seniority. */
export function upgradeTeam(state: GameState, dept: string): number[] {
  const staff = [research.id, hr.id, marketing.id, codebreaking.id, accounting.id, branches.id].includes(dept);
  return bySeniority(state, state.monkeys.flatMap((m, i) => ((staff ? m.department === dept : !isStaff(m) && (monkeyGenre(state, m) ?? '') === dept) ? [i] : [])));
}

/** What a staff monkey's next level does, in a few words. */
function levelEffect(m: MonkeyState): string {
  const up = `+${Math.round(staffLevels.perLevel * 100)}%`;
  if (isResearcher(m)) return `${up} research speed`;
  if (isHR(m)) return hrRole(m) === 'negotiator' ? `${up} hiring discount and pay cut` : `better candidates`;
  if (isMarketer(m)) return `${up} royalties`;
  if (isCodebreaker(m)) return `${up} combinations tried`;
  if (isBranchManager(m)) return `${up} actions`;
  return `${Math.round(staffLevels.clerkPerLevel * 100)}% off its bills`;
}

/** When a typing manager's next word slot comes, e.g. "next slot at level 4". */
function nextSlotText(level: number): string {
  const slots = slotsAtLevel(level);
  if (slots >= wordSlots.maxSlots) return 'every word slot';
  let at = level + 1;
  while (slotsAtLevel(at) <= slots) at++;
  return `next slot at level ${at}`;
}

/** What a manager's next Manager level does, in a few words: a typing manager's bonus and slots, a staff manager's bonus and perk. */
export function managerLevelEffect(m: MonkeyState): string {
  const next = m.managerLevel + 1;
  const perk = (what: string) => (Math.floor(next / managers.slotEvery) > Math.floor(m.managerLevel / managers.slotEvery) ? `, ${what}` : '');
  const pct = (id: string) => `+${Math.round((staffManagers.perLevel[id] ?? 0) * 100)}%`;
  if (isResearcher(m)) return `${pct(research.id)} research speed${perk('one more project queued')}`;
  if (isHR(m)) return `${pct(hr.id)} happiness for everyone${perk('one more candidate')}`;
  if (isMarketer(m)) return `${pct(marketing.id)} royalties${perk('markets one more play itself')}`;
  if (isCodebreaker(m)) return `${pct(codebreaking.id)} combinations tried${perk('works out one more character of a lock')}`;
  const now = 1 + managers.bonusPerLevel * m.managerLevel;
  const slots = slotsAtLevel(m.managerLevel);
  return `bananas x${now.toFixed(1)} -> x${(now + managers.bonusPerLevel).toFixed(1)}, quicker slots${slotsAtLevel(next) > slots ? `, word slots ${slots} -> ${slots + 1}` : ''}`;
}

/** What a monkey's next seniority step does besides its title (see seniority in config.ts). */
function seniorityEffect(m: MonkeyState): string {
  if (isMarketer(m)) return 'markets one more play';
  if (isClerk(m)) return `${Math.round(seniorityRules.clerkBonus * 100)}% more off its bills`;
  if (hasStaffLevel(m)) return `${Math.round(seniorityRules.staffBonus * 100)}% better at its job`;
  return `types ${Math.round(seniorityRules.typingBonus * 100)}% faster`;
}

/** What an Upgrades cell buys: a typist's skill or raise, a manager's bonus or word slot, a staff monkey's level or seniority; none for a temp. */
export type UpgradeAct = 'skill' | 'raise' | 'manager' | 'level' | 'seniority' | 'training' | 'none';

/**
 * The Upgrades popup for one department: a cell for each monkey (two for a
 * manager: its bonus and a word slot) saying what it gets and the price,
 * green when you can buy it. At its level cap a monkey's cell is its raise or
 * seniority step instead (Justin, 2026-12-03: "levels should be capped at intervals
 * with promotions allowing for further upgrades").
 */
export function upgradeCells(state: GameState, dept: string): { heading: string; cells: string[][]; who: { i: number; act: UpgradeAct; can: boolean }[] } {
  const cells: string[][] = [];
  const who: { i: number; act: UpgradeAct; can: boolean }[] = [];
  let can = false;
  const priced = (text: string, cost: number, money: number, unit: string) => {
    const cell = `${text}  ${formatPrice(cost)} ${unit}`;
    can = money >= cost;
    return can ? affordable(cell) : cell;
  };
  for (const i of upgradeTeam(state, dept)) {
    const m = state.monkeys[i];
    const name = monkeyName(state, i);
    if (isTemp(m)) {
      cells.push([dim(`${name}  temp, can't be upgraded`)]);
      who.push({ i, act: 'none', can });
      can = false;
    } else if (m.manager) {
      // One Manager level (Justin, 2026-12-04): its bonus every level, and word slots (or a staff perk) every few.
      cells.push([priced(`${name} (${jobTitle(m)}): ${managerLevelEffect(m)}, level ${m.managerLevel} -> ${m.managerLevel + 1}`, managerUpgradeCost(state, m), state.currency, 'Bananas')]);
      who.push({ i, act: 'manager', can });
      can = false;
    } else if (hasStaffLevel(m) || isTypist(m)) {
      // A level (a typist's skill) up to its raises' cap, then a raise, then after every seniority.raisesPer raises a seniority step.
      const staff = hasStaffLevel(m);
      const level = staff ? m.level : m.skill;
      const cap = staff ? levelCap(m) : skillCap(m);
      const who1 = `${name} (${jobTitle(m)})`;
      const act: UpgradeAct = level < cap ? (staff ? 'level' : 'skill') : raiseOpen(m) ? 'raise' : 'seniority';
      // Each cell leads with what the upgrade does (Justin, 2026-12-04: "the effect should correspond to what the upgrade does").
      if (act === 'level') cells.push([priced(`${who1}: ${levelEffect(m)}, level ${level}/${cap}`, levelCost(m), state.currency, theme.currency)]);
      else if (act === 'skill') cells.push([priced(`${who1}: typing speed ${monkeySpeed(state, m).toFixed(2)} -> ${monkeySpeed(state, m, m.skill + 1).toFixed(2)}/s, skill ${level}/${cap}`, typingUpgradeCost(m.skill), state.currency, theme.currency)]);
      else if (act === 'raise') cells.push([priced(`${who1}: pay raise, ${staff ? 'level' : 'skill'} cap ${cap} -> ${cap + typing.levelsPerTypewriter}, pay ${raiseText(m)}`, typewriterCost(m), state.currency, theme.currency)]);
      else cells.push([priced(`${who1}: seniority, ${jobTitle({ ...m, seniority: m.seniority + 1 })}: ${seniorityEffect(m)}${hiringOpen(state) ? '' : ', opens hiring'}`, seniorityCost(m), state.currency, theme.currency)]);
      who.push({ i, act, can });
      can = false;
      // Combo training (Justin, 2026-12-04): a typist's second cell, once Sentences come in.
      if (!staff && shopRevealed(state, 'shop:combo')) {
        const start = comboStart(m);
        cells.push([
          canTrain(state, i)
            ? priced(`${name}: ${training.name.toLowerCase()}, combo starts x${start.toFixed(1)} -> x${comboStart(m, m.training + 1).toFixed(1)}, course ${m.training + 1}`, trainingCost(m.training), state.sentences, 'Sentences')
            : dim(`${name}: ${training.name.toLowerCase()} done, combo starts x${start.toFixed(1)}`),
        ]);
        who.push({ i, act: 'training', can });
        can = false;
      }
    }
  }
  return { heading: upgradeDeptName(state, dept), cells, who };
}

/**
 * What a department's upgrades do, for its row in the Upgrades store: its
 * monkeys' own skill or level (typing speed, research speed...), then raises
 * and seniority, combo training for typists once Sentences come in, then the
 * manager's bonus and word slots when it has one.
 */
export function upgradesDo(dept: string, managed: boolean, trains = false): string {
  const main: Record<string, string> = {
    [research.id]: 'research speed',
    [hr.id]: 'better candidates, hiring discount',
    [marketing.id]: 'royalties',
    [codebreaking.id]: 'combinations tried',
    [accounting.id]: 'lower bills',
    [branches.id]: 'more actions',
  };
  return [main[dept] ?? 'typing speed', 'raises', 'seniority', ...(trains && !(dept in main) ? [training.name.toLowerCase()] : []), ...(managed ? (main[dept] ? ['manager level'] : ['manager level, word slots']) : [])].join(', ');
}

/** An Upgrades department's name. */
export function upgradeDeptName(state: GameState, dept: string): string {
  return dept === '' ? 'Typists' : viewName(state, dept);
}

/** The cheapest Bananas upgrade in a department, for its row in the store (Infinity if none). */
function cheapestUpgrade(state: GameState, dept: string): number {
  return Math.min(
    ...upgradeTeam(state, dept).map((i) => {
      const m = state.monkeys[i];
      if (isTemp(m) || m.manager) return Infinity;
      if (!hasStaffLevel(m) && !isTypist(m)) return Infinity;
      if (hasStaffLevel(m) ? m.level < levelCap(m) : m.skill < skillCap(m)) return hasStaffLevel(m) ? levelCost(m) : typingUpgradeCost(m.skill);
      return raiseOpen(m) ? typewriterCost(m) : seniorityCost(m);
    }),
  );
}

/** The main shop's stores, shown as tabs; [ ] (or left and right) switch between them. Furniture is sold on the office map, research on its own page. */
export const stores = ['typewriters', 'upgrades', 'staff', 'hats', 'payroll'] as const;
/** The office map's own shop: one store of every piece of furniture (Justin, 2026-10-21: "combine the furniture store into one large store"). */
export const officeStores = ['furniture'] as const;
/** The script page's own shop: the scene, act and play under the cursor. */
export type Store = (typeof stores)[number] | (typeof officeStores)[number] | 'script' | 'research';

/** Where the script page's cursor is, for the Script store. */
export interface ScriptSpot {
  play: string;
  line: number;
}

/** The stores a shop can switch between: the main shop's, the office map's furniture stores, or just the script's or Research's. */
export function openStores(state: GameState, store: Store = 'typewriters', onMap = false): Store[] {
  if (store === 'script' || store === 'research') return [store];
  if (onMap) return [...officeStores];
  // A store shows once it sells something: Staff with the first monkey, Hats with the first Sentence (Justin, 2026-10-26).
  // Payroll once a raise is due or the first week ends (Justin, 2026-12-02: "a tab in the home page shop menu").
  return stores.filter((x) => x === 'typewriters' || (x === 'hats' ? shopRevealed(state, 'store:hats') : x === 'payroll' ? payrollOpen(state) || raiseShown(state) : storeItems(state, x).some((i) => i.id)));
}
export const storeNames: Record<Store, string> = {
  typewriters: 'Typewriters',
  upgrades: 'Upgrades',
  staff: 'Staff',
  script: 'Script',
  research: 'Research',
  furniture: 'Furniture',
  hats: 'Hats',
  payroll: 'Payroll',
};

/** A store's name column heading, where it isn't ITEM: the Upgrades store lists departments (Justin, 2026-12-04). */
const storeHeadings: Partial<Record<Store, string>> = { upgrades: 'DEPARTMENT' };

/** A currency, by its GameState field. */
type Currency = 'currency' | 'words' | 'sentences' | 'lines';

/**
 * Something for sale in a store, in columns: its name, look, feng shui
 * element, what it does and its price. Items without an id are notes and get
 * no number.
 */
export interface ShopItem {
  id?: string;
  star?: boolean;
  /** The item's name, or a note's words. */
  text: string;
  glyph?: string;
  element?: string;
  effect?: string;
  cost?: [number, Currency][];
  /** The price is the cheapest of several ("from"). */
  costFrom?: boolean;
  /** Why it can't be bought however much you have, shown in red where the price goes (e.g. "desk needed"). */
  blocked?: string;
}

const currencyNames: Record<Currency, string> = { currency: theme.currency, words: 'Words', sentences: 'Sentences', lines: 'Lines' };

/** A store's note on what it doesn't sell yet: how many more pieces there are and what the next one needs. */
function lockedNote(state: GameState, items: { name: string; unlock?: Unlock }[]): ShopItem[] {
  const locked = items.filter((x) => !unlocked(state, x.unlock));
  if (locked.length === 0) return [];
  const next = locked[0];
  return [{ text: `${locked.length} more unlock as you finish scenes, acts and whole texts. Next: ${next.name}, ${unlockNeeds(state, next.unlock)}.` }];
}

/** What a store sells. Numbered items (those with an id) are bought with 1-9 in this order. */
export function storeItems(state: GameState, store: Store, at?: ScriptSpot): ShopItem[] {
  switch (store) {
    case 'staff': {
      const open = departmentGenres(state);
      // Every hire is one item (Justin, 2026-10-18): the department is chosen after, in a popup, each with its own price.
      // Managers come up from the ranks: their own item promotes a typist (Justin, 2026-11-25; hires stopped 2026-12-04, tiers).
      const typingPosts = posts(state).filter((p) => p.job !== 'managing');
      const free = typingPosts.filter((p) => !p.blocked);
      const chairs = posts(state).filter((p) => p.job === 'managing' && p.have === 0);
      const freeChairs = chairs.filter((p) => !p.blocked);
      const promotable = state.monkeys.some((_, i) => !promoteBlocker(state, i) || canSwapManager(state, i));
      const cheapest = Math.min(...free.map((p) => postCost(state, p)));
      const hireItem: ShopItem = {
        id: 'hire',
        text: 'Hire a monkey',
        effect: hrAtWork(state) ? `from ${hr.name}'s candidates, you have ${state.monkeys.length}` : `random stats and trait, you have ${state.monkeys.length}`,
      };
      // Until a department could take a manager, a note says what it takes.
      const managerNote = open.some((g) => !managerOf(state, g)) && !posts(state).some((p) => p.job === 'managing' && p.have === 0);
      // Items that show up later go after the ones already there (Justin, 2026-10-21), and stay once they show.
      const tempPrices = state.temps.map((_, i) => tempPrice(state, i));
      const later: ShopItem[] = [
        ...(hrAtWork(state)
          ? [
              {
                id: 'temp',
                text: 'Hire a temp',
                effect: `${hr.tempHours}h of a strong typist, priced at ${pct(hr.tempShare)} of what it should make; can't be upgraded`,
                ...(tempPrices.length > 0
                  ? { star: !tempBlocker(state) && state.currency >= Math.min(...tempPrices), cost: [[Math.min(...tempPrices), 'currency']] as [number, Currency][], costFrom: tempPrices.length > 1, ...(tempBlocker(state) ? { blocked: tempBlocker(state) } : {}) }
                  : { blocked: 'none right now' }),
              } as ShopItem,
            ]
          : []),
        // Temps sit in the Temp Annex, at desks bought here (Justin, 2027-01-01).
        ...(annexRoom(state)
          ? [
              {
                id: 'annexdesk',
                text: 'Annex desk',
                effect: `a desk in the ${hr.annexName}: one more temp at a time`,
                ...(annexDeskBlocker(state) ? { blocked: annexDeskBlocker(state) } : { star: state.sentences >= annexDeskCost(state), cost: [[annexDeskCost(state), 'sentences']] as [number, Currency][] }),
              } as ShopItem,
            ]
          : []),
        ...(chairs.length > 0 || promotable
          ? [
              {
                id: 'boss',
                text: 'Promote to manager',
                effect: `free; a typist (or R&D, ${hr.short}, Marketing or Codebreaking monkey) needs to be ${seniorityRules.ranks[tiers[1].seniority]} first`,
                ...(promotable ? { star: true } : { blocked: freeChairs.length > 0 ? `no ${seniorityRules.ranks[tiers[1].seniority]} typist` : chairs[0]?.blocked ?? 'no free chair' }),
              } as ShopItem,
            ]
          : []),
        // Managers' upgrades are in the Upgrades store (Justin, 2026-12-03).
        ...(codebreakingRoom(state)
          ? [
              codebreakTargets(state).length > 0
                ? { id: 'codefocus', text: "Choose Codebreaking's focus", effect: `now: ${state.codebreakFocus ? focusName(state.codebreakFocus) : 'nothing'}` }
                : { id: 'codefocus', text: "Choose Codebreaking's focus", effect: 'now: nothing', blocked: 'nothing to work on' },
            ]
          : []),
        ...(state.telegrams.length > 0 ? [{ id: 'telegram', text: state.telegrams.length > 1 ? 'Read the telegrams' : 'Read the telegram', effect: unreadTelegram(state) ? 'in Enigma: not yet read' : `${state.telegrams.length} read` }] : []),
        ...(latinUnlocked(state)
          ? []
          : []),
      ];
      // The rest show up as they matter (Justin, 2026-10-26), and stay. Faster typing is in the Upgrades store (Justin, 2026-12-03).
      const hiring = shopRevealed(state, 'shop:hire');
      return [
        ...(!hiring
          ? []
          : free.length > 0
            ? [{ ...hireItem, star: state.currency >= cheapest, cost: [[cheapest, 'currency']], costFrom: free.length > 1 } as ShopItem]
            : [{ ...hireItem, blocked: new Set(typingPosts.map((p) => p.blocked)).size === 1 ? typingPosts[0].blocked : 'no room' }]),
        // Starting combo became each typist's Training, in the Upgrades store (Justin, 2026-12-04).
        ...inRevealOrder(state, later, (x) => `staff:${x.id}`),
        // Items that come and go: last, so they never move the others.
        ...(departmentPicks(state) > 0 && open.length > 0 ? [{ id: 'department', star: true, text: 'Open a new department!' }] : []),
        ...(state.unassignedMonkeys > 0
          ? [
              canSeatMonkey(state)
                ? { id: 'assign', text: `Assign ${state.unassignedMonkeys} new monkey${state.unassignedMonkeys === 1 ? '' : 's'}`, effect: 'to a department' }
                : { text: `${state.unassignedMonkeys} new monkey${state.unassignedMonkeys === 1 ? ' is' : 's are'} waiting for a free square for a desk.` },
            ]
          : []),
        ...(hiring && departmentPicks(state) === 0 && nextDepartmentAt(state) > 0 ? [{ text: `Next department opens at ${nextDepartmentAt(state)} monkeys.` }] : []),
        ...(hiring && managerNote ? [{ text: `${managers.minDepartmentMonkeys} monkeys in a department open its manager's chair for good.` }] : []),
      ];
    }
    case 'typewriters': {
      const nextLetter = letterCost(state);
      return [
        // Kept once every letter is owned, so the items under it don't move.
        unownedLetters(state).length > 0 && state.freeLetters > 0
          ? {
              id: 'letter',
              star: true,
              text: `Choose a letter key (${state.freeLetters} saved)`,
              effect: `free, you choose ${state.freeLetters === 1 ? 'it' : 'them'} (${unownedLetters(state).length} left)`,
            }
          : unownedLetters(state).length > 0
          ? {
              id: 'letter',
              star: canAffordLetter(state),
              text: 'Buy a letter key',
              effect: `you choose it (${unownedLetters(state).length} left)`,
              cost: [[nextLetter, 'words']] as [number, Currency][],
            }
          : { id: 'letter', text: 'Buy a letter key', effect: 'every letter is yours', blocked: 'all owned' },
        // Greek and Latin letters are bought and given like English ones (Justin, 2026-12-11).
        ...foreignLanguages(state).map((lang): ShopItem => {
          const name = codebreaking.languages[lang] ?? lang;
          const left = unknownForeignLetters(state, lang).length;
          const saved = state.foreignFree[lang] ?? 0;
          if (left === 0) return { id: `fletter:${lang}`, text: `Buy a ${name} letter`, effect: 'every letter is yours', blocked: 'all known' };
          if (saved > 0) return { id: `fletter:${lang}`, star: true, text: `Choose a ${name} letter (${saved} saved)`, effect: `free, you choose ${saved === 1 ? 'it' : 'them'} (${left} left)` };
          const cost = foreignLetterCost(state, lang);
          return { id: `fletter:${lang}`, star: state.words >= cost, text: `Buy a ${name} letter`, effect: `you choose it (${left} left)`, cost: [[cost, 'words']] };
        }),
        // Shown once they matter: keys and slots once unlocked (Justin, 2026-10-26). Raises are in Payroll.
        ...(shopRevealed(state, 'shop:keys')
          ? [keysUnlocked(state) ? { id: 'keys', text: 'Typewriter keys...', effect: `${state.keys.length} owned, from R&D key packs` } : { text: 'Typewriter keys come from key packs in R&D.' }]
          : []),
        // Word slots come from managers (Justin, 2026-12-02); this shows them once one has any.
        ...(slotsUnlocked(state) ? [{ id: 'slots', text: 'Word slots...', effect: slotRequests(state) || `${state.slots.filter((x) => x.on && x.word).length} active` }] : []),
      ];
    }
    case 'furniture': {
      // Cheapest first among what's for sale from the start, then each piece in the order it unlocked (the safe when it shows up), so new ones go last.
      const forSale = furnitureKinds.filter((k) => k.id !== safe.id || officesWithoutSafe(state).length > 0).sort((a, b) => unlockRank(a) - unlockRank(b) || a.cost - b.cost);
      const kinds = inRevealOrder(state, forSale.filter((k) => unlocked(state, k.unlock)), (k) => `furniture:${k.id}`);
      return [
        ...kinds.map((k): ShopItem => {
          const cost = furnitureCost(state, k.id);
          const owned = furnitureOwned(state, k.id);
          const office = k.rooms.includes('office') && k.happiness > 0 ? [`manager ${pct(k.happiness * managerOffice.speedPerHappiness)} quicker in its office`] : [];
          return {
            id: `furniture:${k.id}`,
            star: !!furnitureSpot(state, k.id) && state.sentences >= cost,
            text: `${k.size ? `${k.name} (${k.size[0]}x${k.size[1]})` : k.name}${owned > 0 ? ` (${owned})` : ''}`,
            glyph: furnitureColor(k.color, k.glyph),
            // Elements mean nothing until the feng shui book explains them.
            ...(state.fengShuiBook ? { element: k.element } : {}),
            effect: k.id === safe.id ? `something inside, in a manager's office` : `${[furnitureEffect(k), ...office].filter(Boolean).join(', ')}; works in ${worksInText(k)}`,
            cost: [[cost, 'sentences']],
          };
        }),
        ...lockedNote(state, forSale),
        { text: state.settings.autoPlaceFurniture ? 'New furniture places itself where it works ([c] options).' : 'New furniture opens the office map so you can place it.' },
      ];
    }
    case 'research': {
      const rate = researchRate(state);
      return [
        { text: researchStatus(state) },
        // Every project stays in its place, done or under way, so new ones go at the bottom.
        ...researchList(state).map((p): ShopItem => {
          // What it costs in research points (Justin, 2026-12-04), and about how long that takes with the team it needs at today's speed.
          const one = Math.max(1, rate / Math.max(1, researchers(state).length));
          const needs = [(p.level ?? 0) > 0 ? `level ${p.level}` : '', teamNeeded(p) > 1 ? `${teamNeeded(p)} researchers` : ''].filter(Boolean).join(', ');
          const time = `${formatNumber(researchPoints(p))} RP, about ${formatDuration((p.hours * 3600) / (one * teamNeeded(p)))}`;
          const item: ShopItem = { id: `research:${p.id}`, text: p.name, effect: `${p.text} ${time}${needs ? `; needs ${needs}` : ''}` };
          if (state.researched.includes(p.id)) return { ...item, effect: p.text, blocked: 'done' };
          if (p.id in state.researching) {
            const team = researchTeam(state, p.id).length;
            const more = qualifiedResearchers(state, p).length > 0;
            const rp = `${formatNumber(Math.floor(researchPointsDone(state, p.id)))} / ${formatNumber(researchPoints(p))} RP, ${formatNumber(Math.round(researchPointsPerHour(state, p.id)))} RP an hour`;
            return { ...item, effect: `${rp}, ${team} on it${more ? '; [enter] adds a free researcher' : ''}`, ...(more ? { star: true } : { blocked: 'under way' }) };
          }
          // With a manager, a project that can't start yet can wait in its queue (Justin, 2026-12-04).
          const queued = state.researchQueue.indexOf(p.id);
          if (queued >= 0) return { ...item, effect: `${item.effect}; [enter] takes it out of the queue`, blocked: `queued #${queued + 1}` };
          const why = researchBlocker(state, p) || (state.currency < p.cost ? `not enough ${theme.currency}` : '');
          if (why && !queueBlocker(state, p.id)) return { ...item, effect: `${item.effect}; [enter] queues it (${why})`, star: true };
          return researchBlocker(state, p) ? { ...item, blocked: researchBlocker(state, p) } : { ...item, star: state.currency >= p.cost, ...(p.cost > 0 ? { cost: [[p.cost, 'currency']] as [number, Currency][] } : {}) };
        }),
        ...(staffManager(state, research.id) ? [{ text: `${research.name}'s manager starts queued projects as teams come free: ${state.researchQueue.length}/${queueSize(state)} queued.` }] : []),
        ...(rate === 0 ? [{ text: 'Nobody is researching, so no project moves: hire a researcher ([space] shop, Staff).' }] : []),
      ];
    }
    case 'script': {
      const play = at && getPlay(at.play);
      const sc = play && sceneOf(play, at.line);
      if (!play || !sc) return [{ text: 'No plays loaded.' }];
      const section = (id: string, text: string, n: number, effect: string): ShopItem =>
        n === 0 ? { id, text, effect, blocked: 'owned' } : { id, text, effect, star: state.lines >= n, cost: [[n, 'lines']] };
      const lines = (n: number) => `${count(n)} line${n === 1 ? '' : 's'}`;
      // Nothing to buy for a text already owned (Justin, 2026-10-27).
      if (sectionPrice(state, play) === 0) {
        // A finished play can be published as a Folio, with no reset (Justin, 2026-12-03).
        if (state.published.includes(play.id)) return [{ text: `You own ${play.title}, published as a Folio.` }];
        const goalWhy = goalBlocker(state, play.id);
        return [
          { text: state.goal === play.id ? `You own ${play.title}: the Typing Department's goal.` : `You own ${play.title}.` },
          ...(state.goal !== play.id ? [goalWhy ? { id: 'goal', text: 'Make it the goal', effect: 'the Typing Department types it', blocked: goalWhy } : { id: 'goal', star: true, text: 'Make it the goal', effect: 'the Typing Department types it' }] : []),
          ...(canPublish(state, play.id) ? [{ id: 'publish', star: true, text: 'Publish it as a Folio', effect: state.published.length === 0 ? `opens a ${marketing.name} Department to market it` : `${marketing.name} can market it` }] : []),
        ];
      }
      return [section('section:w', play.genre === 'sonnet' ? 'All the sonnets' : isForeign(play.genre) ? 'The whole text' : 'The whole play', sectionPrice(state, play), `${play.title}, ${lines(play.lines.length)}`)];
    }
    case 'payroll':
      return payrollItems(state);
    case 'upgrades':
      // One row per department; [enter] opens its monkeys (Justin, 2026-12-03). Departments that show up later go last.
      return inRevealOrder(state, upgradeDepartments(state), (d) => `upgrades:${d}`).map((d): ShopItem => {
        const team = upgradeTeam(state, d);
        const cost = cheapestUpgrade(state, d);
        const managed = team.some((i) => state.monkeys[i].manager && !isTemp(state.monkeys[i]));
        // The effect says what the department's upgrades do, not who gets them (Justin, 2026-12-04).
        const item: ShopItem = { id: `upgrades:${d}`, text: upgradeDeptName(state, d), effect: upgradesDo(d, managed, shopRevealed(state, 'shop:combo')) };
        return Number.isFinite(cost) ? { ...item, star: upgradeCells(state, d).who.some((w) => w.can), cost: [[cost, 'currency']], costFrom: team.length > 1 } : item;
      });
    case 'hats': {
      const team = state.monkeys.map((_, i) => i).filter((i) => i < 9);
      // Dyeing first, so hats unlocked later go at the bottom.
      return [
        {
          id: 'dye',
          star: state.monkeys.some((m) => m.hat) && state.sentences >= dyeCost(state),
          text: 'Dye a hat...',
          effect: hatColors.map((c) => paint(c.id, c.name)).join(', '),
          cost: [[dyeCost(state), 'sentences']],
        },
        ...inRevealOrder(state, hatsForSale(state), (h) => `hat:${h.id}`).map((h): ShopItem => {
          const cost = hatCost(state, h.id);
          const owned = hatsOwned(state, h.id);
          const someone = team.some((i) => state.monkeys[i].hat !== h.id);
          const effect = hatEffect(h);
          return { id: `hat:${h.id}`, star: someone && state.sentences >= cost, text: `${h.name}${owned > 0 ? ` (${owned})` : ''}`, glyph: `${h.icon}${monkeyIcon}`, effect, cost: [[cost, 'sentences']] };
        }),
        ...lockedNote(state, hats),
        { text: 'Hats taken off go into your inventory: [i] puts one back on for free.' },
      ];
    }
  }
}

/** How monkeys show on the office map: at a desk [@], a hat in place of the [, & marking a manager. */
export const monkeyIconLegend = [`[${monkeyIcon}] monkey`, `[${monkeyIcon}& manager`, `#${monkeyIcon}] in a hat`];

/** A monkey's hat character, if it wears one. */
export function hatOf(m: MonkeyState): string | undefined {
  return hats.find((h) => h.id === m.hat)?.icon;
}

/** A monkey's icon, two ASCII characters: its hat (or a space) and its face, e.g. #@. */
export function iconOf(m: MonkeyState): string {
  return `${hatOf(m) ?? ' '}${monkeyIcon}`;
}

/** Text in a hat colour (ANSI), or as it is for no colour. */
export function paint(color: string, text: string): string {
  const c = hatColors.find((x) => x.id === color);
  return c ? `\x1b[${c.ansi}m${text}\x1b[39m` : text;
}

/** Text that starts with a monkey's hat character, with the hat in its dye colour. */
export function dyed(m: MonkeyState, text: string): string {
  return m.hat && m.hatColor ? paint(m.hatColor, text[0]) + text.slice(1) : text;
}

/** What a hat does for the monkey wearing it, in a few words. */
export function hatEffect(h: Hat): string {
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  return [
    ...(h.points ? [`+${pct(h.points)} pay`] : []),
    ...(h.speed ? [`+${pct(h.speed)} speed`] : []),
    ...(h.drain ? [`tires ${pct(h.drain)} slower`] : []),
    ...(h.rest ? [`recovers ${pct(h.rest)} faster`] : []),
    ...(h.combo ? [`combo cap +${h.combo}`] : []),
  ].join(', ');
}

/** The monkey menu for giving a hat: its title, and a note for each monkey. */
export function hatPick(state: GameState, id: string): { title: string; notes: string[] } {
  const h = hats.find((x) => x.id === id)!;
  return {
    title: `${h.name} (${priceNamed(hatCost(state, id), state.sentences, 'sentences')}): which monkey gets a new one?`,
    notes: state.monkeys.map((m) =>
      m.hat === id ? 'wearing it: takes it off' : hatOf(m) ? `swaps its ${hats.find((x) => x.id === m.hat)!.name.toLowerCase()} (into your inventory)` : '',
    ),
  };
}

/** The prompt for choosing a dye. */
export function dyeColorPrompt(): string {
  return `Dye which colour? ${hatColors.map((c, i) => `[${i + 1}] ${paint(c.id, c.name)}`).join('   ')}   [0] undyed   (any other key cancels)`;
}

/** The monkey menu for dyeing a hat `color` ('' washes it out). */
export function dyePick(state: GameState, color: string): { title: string; notes: string[] } {
  const name = hatColors.find((c) => c.id === color)?.name ?? 'Undyed';
  return {
    title: `${paint(color, name)} (${color ? priceNamed(dyeCost(state), state.sentences, 'sentences') : 'free'}): which monkey's hat?`,
    notes: state.monkeys.map((m) => (!m.hat ? 'no hat' : m.hatColor === color ? 'already' : '')),
  };
}

/** What inspecting a store item shows: its description, or nothing of interest. */
export function inspectItem(id: string | undefined): string {
  const [what, which] = (id ?? '').split('@')[0].split(':');
  const d = what === 'furniture' ? furnitureKinds.find((k) => k.id === which)?.description : what === 'hat' ? hats.find((h) => h.id === which)?.description : undefined;
  return d ?? fengShui.nothing;
}

/** What a kind of furniture does, in a few words. */
export function furnitureEffect(k: FurnitureKind): string {
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  return [
    ...(k.drain ? [`tire ${pct(k.drain)} slower`] : []),
    ...(k.rest ? [`+${pct(k.rest * workday.refreshPerRest)} typing after breaks`] : []),
    ...(k.happiness ? [`+${pct(k.happiness)} pay`] : []),
  ].join(', ');
}

/** The numbered (buyable) items of a store, in key order 1-9 on `page`, or all of them when `page` is -1. */
export function storeChoices(state: GameState, store: Store, page = 0, at?: ScriptSpot): ShopItem[] {
  const all = storeItems(state, store, at).filter((x) => x.id);
  return page < 0 ? all : all.slice(page * storePageSize, (page + 1) * storePageSize);
}

/** Numbered items a store shows at once (keys 1-9); a bigger store has pages. */
export const storePageSize = 9;

/** How many pages a store's numbered items fill. */
export function storePages(state: GameState, store: Store, at?: ScriptSpot): number {
  return Math.max(1, Math.ceil(storeItems(state, store, at).filter((x) => x.id).length / storePageSize));
}

/** A price as text, e.g. "from 500 Bananas" or "75 Bananas + 1 Words"; when `affordable`, numbers bold. */
function costText(item: ShopItem, affordable = false): string {
  const parts = (item.cost ?? []).map(([n, c]) => `${affordable ? bold(formatPrice(n)) : formatPrice(n)} ${currencyNames[c]}`);
  return parts.length === 0 ? '' : `${item.costFrom ? 'from ' : ''}${parts.join(' + ')}`;
}

/**
 * The shop, on its own screen: the stores as tabs (the open one inverse, a *
 * on any with something you can afford), then the open store's items in
 * columns with prices on the right. What you can afford is green (the whole
 * row but the glyph) with a *; what you can't yet is dim. Notes are dim too. Feng shui elements show
 * only once the feng shui book is read. `cursor` is the chosen item (counted
 * over every page; its page is the one shown), drawn inverse, or -1 for none.
 * `under` leaves out the title bar, for the shop under another screen.
 */
export function renderShop(state: GameState, store: Store, cursor = -1, message = '', columns = 0, under = false, at?: ScriptSpot, onMap = false, sameHeight = true): string {
  const items = storeItems(state, store, at);
  const numbered = items.filter((x) => x.id);
  const pages = storePages(state, store, at);
  const page = Math.min(pages - 1, Math.floor(Math.max(0, cursor) / storePageSize));
  const tabs = openStores(state, store, onMap).map((x) => {
    const star = storeItems(state, x, at).some((i) => i.star) ? '*' : ' ';
    return x === store ? bold(inverse(` ${storeNames[x]}${star}`)) : dim(` ${storeNames[x]}`) + green(star);
  });

  // Column widths come from every numbered item in the store, so they stay put between pages.
  const width = (f: (x: ShopItem) => string | undefined) => Math.max(0, ...numbered.map((x) => plainText(f(x) ?? '').length));
  const heading = storeHeadings[store] ?? 'ITEM';
  const nameWidth = Math.max(width((x) => x.text), numbered.length > 0 ? heading.length : 0);
  const glyphWidth = width((x) => x.glyph);
  const elementWidth = numbered.some((x) => x.element) ? Math.max('ELEMENT'.length, width((x) => x.element)) : 0;
  const costWidth = Math.max('PRICE'.length, width((x) => (x.cost ? `* ${costText(x)}` : (x.blocked ?? ''))));
  // Columns are up to four spaces apart on a wide screen, two when its width isn't known, one when that's what fits; an effect too long for what's left wraps.
  const others = [5 + nameWidth, glyphWidth, elementWidth, costWidth].filter((w) => w > 0);
  const fullEffect = width((x) => x.effect);
  const total = (gapWidth: number) => others.reduce((a, b) => a + b, 0) + fullEffect + gapWidth * others.length;
  const gap = ' '.repeat(columns > 0 ? ([4, 3, 2].find((g) => total(g) < columns) ?? 1) : 2);
  const effectWidth = columns > 0 ? Math.max(12, Math.min(fullEffect, fullEffect + columns - 1 - total(gap.length))) : fullEffect;
  const row = (num: string, name: string, glyph: string, element: string, effect: string, cost: string) => {
    const parts = plainText(effect).length <= effectWidth ? [effect] : wrapWords(effect, effectWidth);
    const cells = (i: number) =>
      [
        i === 0 ? ` ${num.padEnd(4)}${padVisible(name, nameWidth)}` : ' '.repeat(5 + nameWidth),
        ...(glyphWidth > 0 ? [padVisible(i === 0 ? glyph : '', glyphWidth)] : []),
        ...(elementWidth > 0 ? [padVisible(i === 0 ? element : '', elementWidth)] : []),
        padVisible(parts[i], effectWidth),
        padVisible(i === parts.length - 1 ? cost : '', costWidth, 'right'),
      ].join(gap);
    return parts.map((_, i) => cells(i)).join('\n');
  };

  const shopMarks = scrollMarks(page * storePageSize, numbered.length - (page + 1) * storePageSize, 'more items');
  const firstItem = items.findIndex((x) => x.id);
  const intro = items.slice(0, Math.max(0, firstItem));
  let k = 0; // numbered items so far, across pages
  // The page's items, with any notes among them; the scroll marks go right under the last item (Justin, 2026-10-18).
  const list: string[] = [];
  let lastRow = -1;
  for (const x of items.slice(Math.max(0, firstItem))) {
    if (!x.id) {
      list.push(`     ${dim(x.text)}`);
      continue;
    }
    const at = k++;
    const n = at - page * storePageSize;
    if (n < 0 || n >= storePageSize) continue;
    const cost = x.blocked ? red(x.blocked) : !x.cost ? '' : x.star ? `* ${costText(x, true)}` : costText(x);
    const text = row(`[${n + 1}]`, x.text, x.glyph ?? '', x.element ?? '', x.effect ?? '', cost);
    // What you can afford is green from end to end, glyph and number too.
    const style = (t: string) => (isCursor(at, cursor) ? highlight(x.star ? affordable(t) : t) : x.star ? affordable(t) : x.cost ? dim(plainText(t)) : t);
    lastRow = list.push(...text.split('\n').map(style)) - 1;
  }
  list.splice(lastRow + 1, 0, ...shopMarks[1], ...(pages > 1 ? [dim(`     page ${page + 1} of ${pages}`)] : []));

  const shown = [
    ...(under ? [] : [titleBar(state, store === 'research' ? 'Research' : 'Shop', columns), '']),
    ...(store === 'research' || store === 'furniture' ? [] : [tabs.join(' '), '']),
    ...intro.map((x) => ` ${dim(x.text)}`),
    ...(intro.length > 0 ? [''] : []),
    ...(numbered.length > 0 ? [dim(row('', heading, '', elementWidth > 0 ? 'ELEMENT' : '', 'EFFECT', 'PRICE').trimEnd())] : []),
    ...shopMarks[0],
    ...list,
    ...(message ? ['', ` ${bold(message)}`] : []),
    '',
    rule(columns),
    shortKeyRow(shopKeys(state, store, onMap), ['up/down', 'enter', '[/]', 'esc'], columns),
  ].join('\n');
  // Every store as tall as the tallest (Justin, 2026-10-21: "so the top of the shop does not move up and down when changing tabs").
  if (!sameHeight) return shown;
  const tallest = Math.max(...openStores(state, store, onMap).map((x) => renderShop(state, x, -1, message, columns, under, at, onMap, false).split('\n').length));
  return fillHeight(shown, tallest);
}

/** The options menu. */
/** The coin flip screen, opened with [?] from any screen: the bet and its odds, then how it went. */
export function renderCoinFlip(state: GameState, asking: boolean, message: string, columns = 0): string {
  return [
    titleBar(state, 'Coin flip', columns),
    '',
    ...(asking
      ? [
          ` Bet all ${bold(formatAmount(state.currency))} ${theme.currency} on a coin flip?`,
          ` Heads (a ${flipChanceText(state)} chance) doubles them; tails loses them all.`,
        ]
      : [` ${bold(message)}`]),
    '',
    rule(columns),
    keyRow(asking ? [['y', 'flip'], ['esc', 'no']] : [['?', 'flip again'], ['esc', 'back']], columns),
  ].join('\n');
}

export function renderOptions(state: GameState, columns = 0, cursor = -1, profile = ''): string {
  const onOff = (on: boolean) => (on ? green(bold('ON')) : dim('off'));
  const option = (key: string, label: string, on: boolean, notes: string[]) => {
    const row = ` ${bold(`[${key}]`)} ${label.padEnd(26)}${onOff(on)}`;
    return [isCursor(Number(key) - 1, cursor) ? highlight(row) : row, ...notes.map((n) => dim(`     ${n}`)), ''];
  };
  return [
    titleBar(state, 'Options', columns),
    '',
    ...option('1', 'Furniture places itself', state.settings.autoPlaceFurniture, [
      'On: new furniture goes in the first free square (a break room first).',
      'Off: buying furniture opens the office map so you can place it.',
    ]),
    ...option('2', 'Light background', state.settings.lightBackground, ["On: darker colours that are easy to read when your terminal's theme is light."]),
    ...option('3', 'Scientific numbers', state.settings.scientific, ['On: big numbers as 1.23e45. Off: short names (1.23M, 4.56Qa, 7.89Vg).']),
    ...option('4', 'Screen at the top', state.settings.screenAtTop, ['On: the game starts at the top of the terminal. Off: it sits at the bottom.']),
    ...option('5', 'Mouse', state.settings.mouse, [
      'On: click a [key] to press it, left click elsewhere = enter, right click = back,',
      'the wheel moves up and down. Off: your terminal can select text again.',
    ]),
    ...(() => {
      const row = ` ${bold('[6]')} ${'Save profiles'.padEnd(26)}${profile ? bold(profile) : ''}`;
      return [isCursor(5, cursor) ? highlight(row) : row, dim('     Up to 3 games side by side: switch, rename, copy or delete them.'), ''];
    })(),
    ...option('7', 'Tips', state.settings.tips, ['On: a short explanation pops up the first time something important opens.']),
    dim(` ${theme.title} v${GAME_VERSION}`),
    rule(columns),
    keyRow([['up/down', 'choose'], ['enter', 'switch'], ['1-7', 'switch'], ['esc', 'back']], columns),
  ].join('\n');
}

/** A profile on the save profiles screen (see cli/profiles.ts). */
export interface ProfileRow {
  name: string;
  empty: boolean;
  gameVersion: string;
  bananas: number;
  monkeys: number;
  seconds: number;
}

/** The save profiles screen (Options [6]): each profile's name and game, the one being played marked, and > at the chosen one (`cursor`), which the keys act on. */
export function renderProfiles(state: GameState, profiles: ProfileRow[], active: number, cursor = -1, message = '', columns = 0): string {
  const rows = profiles.flatMap((p, i) => {
    const what = p.empty
      ? dim('empty: [enter] starts a new game here')
      : `${formatAmount(p.bananas)} ${theme.currency}, ${p.monkeys} monkey${p.monkeys === 1 ? '' : 's'}, ${formatDuration(p.seconds)} played${p.gameVersion ? dim(` (v${p.gameVersion})`) : ''}`;
    const row = `${i === cursor ? bold('>') : ' '}${bold(`[${i + 1}]`)} ${p.name.padEnd(21)}${padVisible(i === active ? green('playing') : '', 9)}${what}`;
    return [isCursor(i, cursor) ? highlight(row) : row, ''];
  });
  return [
    titleBar(state, 'Save profiles', columns),
    '',
    dim(' Each profile is a game of its own. Switching saves the one you are playing first.'),
    '',
    ...rows,
    ...(message ? [` ${bold(message)}`, ''] : []),
    rule(columns),
    keyRow([['up/down', 'choose'], ['enter', 'play'], ['n', 'rename'], ['c', 'copy'], ['d', 'delete'], ['esc', 'back']], columns),
  ].join('\n');
}

/** The development tools menu, for testing features. */
export function renderDevMenu(state: GameState, message = '', columns = 0, cursor = -1): string {
  return [
    titleBar(state, 'Dev tools', columns),
    '',
    dim(' For testing: these change your save.'),
    '',
    ...devTools.map((t, i) => (isCursor(i, cursor) ? highlight(` [${i + 1}] ${t.label}`) : ` ${bold(`[${i + 1}]`)} ${t.label}`)),
    ...(message ? ['', ` ${bold(message)}`] : []),
    '',
    rule(columns),
    keyRow([['up/down', 'choose'], ['enter', 'use it'], [`1-${devTools.length}`, 'use a tool'], ['esc', 'back']], columns),
  ].join('\n');
}

/** Ordinal for a chain position: 1st, 2nd, 3rd, 4th, ... */
export function ordinal(n: number): string {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${suffix}`;
}

/**
 * The word slots menu. `selected` is the slot being edited; `typing` is the
 * word being typed in, or null when not typing.
 */
export function renderSlotsMenu(
  state: GameState,
  genre: Genre | undefined,
  selected: number,
  typing: string | null,
  message = '',
  columns = 0,
): string {
  const mine = departmentSlots(state, genre);
  const rows = mine.map((i, k) => {
    const x = state.slots[i];
    const word = i === selected && typing !== null ? `${typing}_` : x.word || dim('(no word)');
    const row = `${i === selected ? '>' : ' '} [${k + 1}] ${ordinal(x.position).padEnd(4)} word  ${padVisible(word, 16)} ${x.on ? green('ON') : dim('off')}`;
    return isCursor(i, selected) ? highlight(row + ' ') : row;
  });
  const managed = !!managerOf(state, genre);
  const wanted = slotsWanted(state, genre);
  const many = departmentGenres(state).length > 1;
  return [
    titleBar(state, 'Word slots', columns),
    '',
    ...(genre ? [` ${bold(`${departmentName(state, genre)} department`)}`, ''] : []),
    dim(' Each slot makes the word at its position in a chain always the same word,'),
    dim(" e.g. 3rd word: FRIEND. A department's manager sets them to the words of its"),
    dim(' line. Give a manager slots in the Upgrades store of the shop.'),
    '',
    ...(managed ? [] : [' This department has no manager, so no slots.', '']),
    ...(wanted > 0 ? [` ${yellow(`The manager asks for ${wanted} more slot${wanted === 1 ? '' : 's'}: its line is longer than the slots.`)}`, ''] : []),
    ...(rows.length > 0 ? rows : [dim('   No slots yet.')]),
    ...(message ? ['', ` ${bold(message)}`] : []),
    '',
    rule(columns),
    typing !== null
      ? keyRow([['a-z', 'type the word'], ['enter', 'set it'], ['esc', 'cancel']], columns)
      : keyRow(
          [
            ['up/down', 'select'],
            ...(many ? [['<>', 'department'] as [string, string]] : []),
            ['esc', 'back'],
          ],
          columns,
        ),
  ].join('\n');
}

/** The words closest to coming as keys, with how often they've been spelled. */
function nextWordKeys(state: GameState): string[] {
  const near = Object.entries(state.stats.words)
    .filter(([w, n]) => w.length >= typewriterKeys.wordMinLength && n < wordKeySpellsNeeded(state) && !state.keys.includes(w))
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .slice(0, 5)
    .map(([w, n]) => `${w} ${n}/${wordKeySpellsNeeded(state)}`);
  return near.length > 0 ? [near.join('   ')] : [];
}

/** The typewriter keys page: the keys you own. Keys come from R&D key packs, never bought. */
export function renderKeysMenu(state: GameState, message = '', columns = 0): string {
  const usable = usableKeys(state);
  const show = (k: string) => (usable.includes(k) ? k : dim(k));
  const combos = state.keys.filter((k) => typewriterKeys.combinations.includes(k));
  const words = state.keys.filter((k) => !typewriterKeys.combinations.includes(k));
  return [
    titleBar(state, 'Typewriter keys', columns),
    '',
    dim(' Each key types its whole text in one keystroke. Keys come from key packs in'),
    dim(` R&D, never bought. A word pack gives your ${typewriterKeys.wordPack} most-spelled words of ${typewriterKeys.wordMinLength}+ letters`),
    dim(` spelled ${wordKeySpellsNeeded(state)}+ times. A key works once you own all its letters.`),
    '',
    ` ${dim('Combinations')}  ${combos.length > 0 ? combos.map(show).join(' ') : dim('none yet')}`,
    ` ${dim('Words')}         ${words.length > 0 ? words.map(show).join(' ') : dim('none yet')}`,
    ...nextWordKeys(state).map((r) => ` ${dim('Closest')}       ${r}`),
    ...(message ? ['', ` ${bold(message)}`] : []),
    '',
    rule(columns),
    keyRow([['esc', 'back']], columns),
  ].join('\n');
}

/** What a manager shows instead of typing: the line it has its department aiming at. */
function managerLine(m: MonkeyState): string {
  const play = m.target && getPlay(m.target.play);
  const line = play && m.target && play.lines[m.target.index];
  const title = `MANAGER (department x${(1 + managers.bonusPerLevel * m.managerLevel).toFixed(1)}, sentences x${sentenceMultiplier(m).toFixed(1)})`;
  return play && line
    ? `${title}, aiming at ${play.title} ${lineLocation(line, play.genre)}`
    : `${title}, waiting for a line your letters can spell`;
}

/** Managers by monkey index, for the upgrade menu (keys 1-9 in this order). */
export function managerChoices(state: GameState): number[] {
  return state.monkeys.flatMap((m, i) => (m.manager && !isTemp(m) ? [i] : [])).slice(0, 9);
}

/** How many scenes the player owns, across plays. */
function scenesOwned(state: GameState): number {
  const ids = new Set(state.owned.map((p) => p.split(':')[0]));
  let n = 0;
  for (const id of ids) {
    const play = getPlay(id);
    if (play) n += play.scenes.filter((sc) => ownsScene(state, id, sc)).length;
  }
  return n;
}

/** Permanent bonuses from finished scenes and acts, once there are any. */
function milestoneSummary(state: GameState): string[] {
  const scenesDone = state.scenesDone.filter((k) => getPlay(k.split(':')[0])?.genre !== 'sonnet').length;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const parts = [
    ...(scenesDone > 0 ? [`bananas +${pct(state.pointsBonus)} (${plural(scenesDone, 'scene')} finished)`] : []),
    ...(state.actsDone.length > 0 ? [`typing +${pct(state.speedBonus)} (${plural(state.actsDone.length, 'act')} finished)`] : []),
    ...(state.folios > 0 ? [`Folio bananas ${formatMultiplier(folioMultiplier(state))} (${plural(state.folios, 'Folio')} published)`] : []),
  ];
  return parts.length > 0 ? [parts.join('   ')] : [];
}

function lastMilestoneText(state: GameState): string[] {
  const ms = state.lastMilestone;
  const play = ms && getPlay(ms.play);
  if (!ms || !play) return [];
  if (ms.kind === 'scene') {
    return [
      `* ${sceneName(ms.act, ms.scene, play.genre)} of ${play.title} finished! Bananas +${pct(ms.bonus)} for good, ` +
        `+${count(ms.sentences)} Sentences`,
    ];
  }
  if (ms.kind === 'sonnet') return [`* Sonnet ${ms.act} finished! +${count(ms.bonus)} Lines`];
  if (ms.kind === 'act') {
    return [
      `* Act ${ms.act} of ${play.title} finished! Typing +${pct(ms.bonus)} for good, ` +
        (state.unassignedMonkeys > 0
          ? 'and a new monkey is waiting for a department (assign it in the Staff store)'
          : 'and a new monkey joined ([n] to name it)'),
    ];
  }
  return [`* ${play.title} is finished! Every bonus in it is yours.`];
}

function lastLineText(state: GameState): string[] {
  const l = state.lastLine;
  const play = l && getPlay(l.play);
  const line = l && play?.lines[l.index];
  if (!l || !play || !line) return [];
  const lines = play.genre === 'sonnet' ? sonnetRewards.linesPerLine : 1;
  const rewards = [
    ...(l.firstTime ? [`+${formatNumber(l.points)} ${theme.currency}`, `+${lines} Line${lines === 1 ? '' : 's'}`] : ['already written']),
    ...(l.sentence ? ['+1 Sentence'] : []),
  ];
  return [`* A monkey wrote a line! "${line.text}" (${lineLocation(line, play.genre)})  ${rewards.join(', ')}`];
}

/** How many play lines the script browser shows at once. */
export const scriptPageSize = 15;

function lineStatus(state: GameState, play: Play, index: number): string {
  if (state.completed[play.id]?.includes(index)) return 'written';
  if (!ownsLine(state, play, index)) return 'not owned';
  const missing = missingLetters(state, play.lines[index].letters, play.genre);
  return missing.length > 0 ? `needs ${missing.join(' ')}` : 'within reach';
}

/** What a line still needs, for the NEEDS column: the letters you don't own yet, "in reach", or nothing. */
function lineNeeds(state: GameState, play: Play, index: number): string {
  if (state.completed[play.id]?.includes(index) || !ownsLine(state, play, index)) return '';
  const missing = missingLetters(state, play.lines[index].letters, play.genre);
  return missing.length > 0 ? missing.join('') : green('in reach');
}

/** Items (which may hold ANSI codes) three spaces apart after `lead`, broken between items to fit a screen `columns` wide. */
function wrapVisible(items: string[], columns: number, lead: string): string[] {
  const rows = [lead];
  for (const item of items) {
    const row = rows[rows.length - 1];
    const fresh = row === lead || plainText(row).trim() === '';
    if (!fresh && columns > 0 && plainText(row).length + 3 + plainText(item).length >= columns) rows.push(' '.repeat(plainText(lead).length) + item);
    else rows[rows.length - 1] += (fresh ? '' : '   ') + item;
  }
  return rows;
}

/** The first `letters` letters of rows of text, as if typed out in order; each row keeps its own style. */
export function typeOut(rows: [string, (t: string) => string][], letters: number): string[] {
  let left = Math.max(0, letters);
  return rows.map(([text, style]) => {
    const shown = text.slice(0, left);
    left -= shown.length;
    return shown ? style(shown) : '';
  });
}

/**
 * How many letters of rows of text are typed out after `elapsed` ms:
 * opening.msPerLetter each, and a pause of opening.sentencePauseMs after
 * each sentence's end (., ! or ?, the last of an ellipsis).
 */
export function lettersTyped(rows: string[], elapsed: number): number {
  if (elapsed === Infinity) return rows.reduce((n, r) => n + r.length, 0);
  let time = 0;
  let n = 0;
  for (const row of rows)
    for (let i = 0; i < row.length; i++) {
      time += opening.msPerLetter;
      if (time > elapsed) return n;
      n++;
      if ('.!?'.includes(row[i]) && !'.!?'.includes(row[i + 1] ?? '')) time += opening.sentencePauseMs;
    }
  return n;
}

/** The intro's page `page` (see opening.intro) with the title, then its text, typed out over `elapsed` ms; Infinity shows it all. */
function introRows(page: number, elapsed: number, columns: number): { title: string; rows: string[]; done: boolean } {
  const intro = opening.intro;
  const title = theme.title.toUpperCase();
  const p = intro.pages[Math.min(page, intro.pages.length - 1)];
  const width = Math.min(columns > 0 ? columns : 80, 80) - 2;
  const body: [string, (t: string) => string][] = [
    ...p.text.flatMap((para) => [...wrapWords(para, width).map((r) => [r, (t: string) => t] as [string, (t: string) => string]), ['', (t: string) => t] as [string, (t: string) => string]]),
    ...(p.choice ? [[`- ${p.choice}`, bold] as [string, (t: string) => string]] : []),
  ];
  const total = body.reduce((n, [t]) => n + t.length, 0);
  // The first page starts blank, types the title slowly, then the text.
  const titleTime = page === 0 ? intro.pauseMs + title.length * intro.titleMsPerLetter + intro.pauseMs : 0;
  const titleLetters = page === 0 ? Math.floor((elapsed - intro.pauseMs) / intro.titleMsPerLetter) : title.length;
  const letters = lettersTyped(body.map(([t]) => t), elapsed - titleTime);
  return { title: title.slice(0, Math.max(0, titleLetters)), rows: typeOut(body, letters), done: letters >= total };
}

/** Whether the intro's page `page` is all typed out after `elapsed` ms. */
export function introTyped(page: number, elapsed: number): boolean {
  return introRows(page, elapsed, 80).done;
}

/** The intro (Justin, 2026-10-26): a blank screen, the title typed out as on a typewriter, then the story, page by page. */
export function renderIntro(page: number, elapsed: number, columns = 0): string {
  const { title, rows, done } = introRows(page, elapsed, columns);
  const choice = opening.intro.pages[Math.min(page, opening.intro.pages.length - 1)].choice;
  return [
    '',
    ` ${bold(title)}`,
    '',
    ...rows.map((r) => (r ? ` ${r}` : '')),
    '',
    rule(columns),
    done ? keyRow([['enter', choice ? choice.replace(/\?$/, '').toLowerCase() : 'continue'], ['q', 'quit']], columns) : keyRow([['any key', 'skip']], columns),
  ].join('\n');
}

/** Words of `text` in rows at most `width` long (a word longer than that gets a row of its own). */
export function wrapWords(text: string, width: number): string[] {
  const rows: string[] = [];
  for (const word of text.split(' ')) {
    const last = rows.length - 1;
    if (last >= 0 && rows[last].length + 1 + word.length <= width) rows[last] += ` ${word}`;
    else rows.push(word);
  }
  return rows;
}

/**
 * The script browser: a page of one play around the cursor. Each scene has a
 * dim heading with its progress; written lines are green with a +, pinned
 * ones have an @, the cursor's line is inverse, and a NEEDS column lists the
 * letters each line still needs. Lines too long for the screen wrap. Under
 * them, prices to buy the play (or a sonnet or a foreign text's section or book) under the cursor.
 */
export function renderScript(state: GameState, playId: string, cursor: number, message = '', columns = 0, shop = '', pageRows = scriptPageSize): string {
  if (shop) return coverBottom(renderScript(state, playId, cursor, '', columns, '', pageRows), shop, columns);
  const play = getPlay(playId);
  if (!play) return 'No plays loaded.';
  const done = state.completed[play.id] ?? [];
  const at = Math.max(0, Math.min(cursor, play.lines.length - 1));
  const first = Math.max(0, Math.min(at - Math.floor(pageRows / 2), play.lines.length - pageRows));
  const shown = Array.from({ length: Math.min(pageRows, play.lines.length - first) }, (_, k) => first + k);
  const pinned = (i: number) => state.pinned.some((p) => p.play === play.id && p.index === i);
  const scriptMarks = scrollMarks(first, play.lines.length - first - shown.length, 'lines');
  const speakerWidth = 13;
  const needsWidth = Math.max('NEEDS'.length, ...shown.map((i) => plainText(lineNeeds(state, play, i)).length));
  // A foreign text's written lines read in English (Justin: "whenever the monkeys completes a line in the original greek, it changes to english").
  const lineText = (i: number) => (done.includes(i) && play.english[i]) || play.lines[i].text;
  const longest = Math.max(...shown.map((i) => lineText(i).length));
  // Text gets what the screen leaves after the marks, speaker and NEEDS column.
  const textWidth = columns > 0 ? Math.max(20, Math.min(longest, columns - 1 - 3 - speakerWidth - 1 - 2 - needsWidth)) : longest;
  const rowWidth = 3 + speakerWidth + 1 + textWidth + 2 + needsWidth;

  const rows: string[] = [];
  for (const i of shown) {
    const line = play.lines[i];
    const prev = play.lines[i - 1];
    const sc = sceneOf(play, i)!;
    if (i === first || prev.act !== line.act || prev.scene !== line.scene) {
      const [w, total] = sceneProgress(state, play, sc);
      const status = ownsScene(state, play.id, sc)
        ? `${count(w)} / ${count(total)} written${w === total ? ` ${green('finished')}` : ''}`
        : dim(`${count(total)} line${total === 1 ? '' : 's'}, not owned`);
      const heading = ` ${dim(sceneName(sc.act, sc.scene, play.genre).toUpperCase())}   ${status}`;
      // A space between scenes, not '', so spreadHeight doesn't push the list apart (as scrollMarks).
      rows.push(...(rows.length > 0 ? [' '] : []), padVisible(heading, Math.max(rowWidth - needsWidth, plainText(heading).length + 2)) + dim('NEEDS'));
    }
    const written = done.includes(i);
    const owned = ownsScene(state, play.id, sc);
    const mark = (i === at ? '>' : ' ') + (written ? '+' : pinned(i) ? '@' : ' ');
    const texts = wrapWords(lineText(i), textWidth);
    const lines = texts.map((t, k) => {
      const text = owned && !written ? slotHighlight(state, t, play.genre) : t;
      const lead = k === 0 ? `${mark} ${(line.speaker || '').padEnd(speakerWidth).slice(0, speakerWidth)}` : ' '.repeat(3 + speakerWidth);
      const needs = k === 0 ? lineNeeds(state, play, i) : '';
      const row = `${lead} ${padVisible(text, textWidth)}  ${needs}`;
      return k === 0 && !written && owned ? row.replace(line.speaker || '\u0000', dim(line.speaker)) : row;
    });
    rows.push(
      ...lines.map((r) => {
        if (isCursor(i, at)) return highlight(padVisible(written ? green(plainText(r)) : owned ? r : dim(plainText(r)), rowWidth));
        if (written) return green(plainText(r).trimEnd());
        return owned ? r.trimEnd() : dim(plainText(r).trimEnd());
      }),
    );
  }

  const section = (key: string, label: string, n: number) =>
    state.lines >= n && n > 0
      ? affordable(`${bold(`[${key}]`)} ${label} * ${bold(formatPrice(n))} Lines`)
      : `${bold(`[${key}]`)} ${label} ${n === 0 ? dim('owned') : `${formatPrice(n)} Lines`}`;
  const locked = false; // any text can be bought (Justin, 2026-12-15: one Typing Department types its goal)
  return [
    titleBar(state, isForeign(play.genre) ? 'Text' : 'Script', columns),
    '',
    ` ${bold(play.title)}   ${dim(`${genreNames[play.genre]}${locked ? ', locked' : ''}`)}   ${count(done.length)} / ${count(play.lines.length)} lines written`,
    '',
    ...scriptMarks[0],
    ...rows,
    ...scriptMarks[1],
    '',
    dim(` + written   @ pinned (${state.pinned.length}/${maxPinnedLines})   NEEDS: letters you don't own yet`),
    ...(locked
      ? [` Open a ${departmentName(state, departmentOf(play.genre))} department to buy these.`]
      : sectionPrice(state, play) === 0
        ? [] // already owned: nothing to buy (Justin, 2026-10-27)
        : wrapVisible(
          [section('w', play.genre === 'sonnet' ? 'all the sonnets' : isForeign(play.genre) ? 'whole text' : 'whole play', sectionPrice(state, play))],
          columns,
          ` ${dim('Buy')}  `,
        )),
    ...(message ? ['', ` ${bold(message)}`] : []),
    '',
    rule(columns),
    shortKeyRow(scriptKeys, ['up/down', 'enter', 'space', 'c', 'esc'], columns),
  ].join('\n');
}

/** Rows of the table of contents shown at once. */
export const contentsPageSize = 20;

/** The table of contents' tabs: plays, then foreign texts and codes once you have any (Justin: the scripts page "turns into the texts page"). */
export type TextsTab = 'plays' | 'foreign' | 'codes' | 'mail';
const textsTabNames: Record<TextsTab, string> = { plays: 'Plays', foreign: 'Foreign texts', codes: 'Codes', mail: 'Fan mail' };

export function textsTabs(state: GameState): TextsTab[] {
  const mail = marketingInRole(state, 'correspondent').length > 0 || state.fanMail.replies.length > 0 || !!state.fanMail.letter;
  const later: TextsTab[] = [...(state.owned.some((k) => isForeign(getPlay(k.split(':')[0])?.genre)) ? ['foreign' as const] : []), ...(state.telegrams.length > 0 || Object.keys(state.safes).length > 0 ? ['codes' as const] : []), ...(mail ? ['mail' as const] : [])];
  return ['plays', ...inRevealOrder(state, later, (t) => `tab:${t}`)];
}

/** The kinds of room a piece's effects work in, in words: "departments' rooms or break rooms". */
export function worksInText(k: FurnitureKind): string {
  const names = k.rooms.map((r) => ({ department: "departments' rooms", break: 'break rooms', office: "managers' offices" })[r as string] ?? `${r} rooms`);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}` : names[0] ?? 'no room';
}

/** How far into the game a piece of furniture or hat unlocks, for listing new ones after older ones. */
function unlockRank(x: { id: string; unlock?: Unlock }): number {
  if (x.id === safe.id) return Infinity;
  const u = x.unlock;
  return !u ? 0 : (u.texts ?? 0) * 10_000 + (u.acts ?? 0) * 100 + (u.scenes ?? 0);
}

/**
 * Every menu item whose place depends on when it showed up (see
 * inRevealOrder), as showing now: the front end notes them (noteRevealed)
 * each time it draws, so ones that show up later go at the bottom.
 */
export function revealKeys(state: GameState): string[] {
  const staff = storeItems(state, 'staff').filter((x) => x.id && ['boss', 'manager', 'codefocus', 'telegram', 'classical'].includes(x.id));
  const furniture = storeItems(state, 'furniture').flatMap((x) => (x.id?.startsWith('furniture:') ? [x.id] : []));
  return [
    ...shopRevealsNow(state),
    ...posts(state).map((p) => `post:${p.id}`),
    ...researchList(state).map((p) => `research:${p.id}`),
    ...staff.map((x) => `staff:${x.id}`),
    ...furniture,
    ...hatsForSale(state).map((h) => `hat:${h.id}`),
    ...textsTabs(state).slice(1).map((t) => `tab:${t}`),
  ];
}

/**
 * The Fan mail tab (Justin, 2026-12-05): the letters waiting to be answered
 * (only who each is from), the reply being written, filling in as the
 * Correspondent finds words, and the last few replies.
 */
export function fanMailRows(state: GameState, columns = 0): string[] {
  const fm = state.fanMail;
  const width = Math.max(30, (columns || 80) - 4);
  const from = (f: FanSender) => `${f.name}, ${f.age}`;
  const wrap = (text: string) => wrapWords(text, width).map((l) => `   ${l}`);
  const writer = correspondent(state);
  const rows: string[] = [dim(' FAN MAIL'), ''];
  if (fm.letter) {
    const left = blanksOf(fm.letter.template).length - fm.letter.words.length;
    rows.push(` Writing back to ${bold(from(fm.letter.from))}: ${left} blank${left === 1 ? '' : 's'} to go`, ...wrap(fanReplyText(fm.letter)));
  } else if (fm.pile.length > 0) {
    rows.push(staffManager(state, marketing.id) ? ` Letters came. ${marketing.name}'s manager will pick one.` : ' Letters came. Which one gets an answer?', ...fm.pile.map((f, i) => `   [${i + 1}] From ${from(f)}`));
  } else rows.push(dim(writer ? ` The next letters come in ${formatDuration(fm.wait)}.` : ` A Correspondent in ${marketing.name} answers fan mail (hire or move one there).`));
  if (fm.replies.length > 0) {
    rows.push('', dim(' REPLIES'));
    for (const r of fm.replies.slice(0, 3)) rows.push(` To ${from(r.from)}`, ...wrap(r.text), '');
  }
  return rows;
}

/** The plays (or foreign texts) a tab lists, in availablePlays() order. */
export function tabPlays(tab: TextsTab): Play[] {
  return tab === 'codes' || tab === 'mail' ? [] : availablePlays().filter((p) => isForeign(p.genre) === (tab === 'foreign'));
}

/**
 * The script's table of contents: every play (when playId is null), or one
 * play's acts and scenes. `cursor` indexes availablePlays() or play.scenes.
 * The cursor's row is inverse; locked plays and scenes you don't own are dim.
 */
export function renderContents(state: GameState, playId: string | null, cursor: number, message = '', columns = 0, tab: TextsTab = 'plays', pageRows = contentsPageSize): string {
  const play = playId ? getPlay(playId) : undefined;
  const tabs = textsTabs(state);
  const tabRow = tabs.length > 1 && !play ? [tabs.map((t) => (t === tab ? bold(inverse(` ${textsTabNames[t]} `)) : dim(` ${textsTabNames[t]} `))).join(' '), ''] : [];
  if (!play && tab === 'codes') {
    return [titleBar(state, 'Texts', columns), '', ...tabRow, ...codeRows(state, columns), ...(message ? [` ${bold(message)}`, ''] : []), rule(columns), keyRow([['[/]', 'tab'], ['esc', 'back']], columns)].join('\n');
  }
  if (!play && tab === 'mail') {
    const pick = state.fanMail.pile.length > 0 && !state.fanMail.letter;
    return [
      titleBar(state, 'Texts', columns),
      '',
      ...tabRow,
      ...fanMailRows(state, columns),
      ...(message ? [` ${bold(message)}`, ''] : []),
      rule(columns),
      keyRow([...(pick ? [[`1-${state.fanMail.pile.length}`, 'answer'] as [string, string]] : []), ['[/]', 'tab'], ['esc', 'back']], columns),
    ].join('\n');
  }

  type Row = { cols: string[]; faded?: boolean; finished?: boolean; header?: string };
  const items: Row[] = play
    ? play.scenes.map((sc, i) => {
        const [w, total] = sceneProgress(state, play, sc);
        const owned = ownsScene(state, play.id, sc);
        const prev = play.scenes[i - 1];
        const header = play.genre !== 'sonnet' && (!prev || prev.act !== sc.act) ? `${isForeign(play.genre) ? 'BOOK' : 'ACT'} ${sc.act}` : undefined;
        const name = play.genre === 'sonnet' ? sceneName(sc.act, sc.scene, play.genre) : `${play.genre === 'greek' ? 'Chapter' : play.genre === 'latin' ? 'Section' : 'Scene'} ${sc.scene}`;
        return {
          cols: [name, owned ? `${count(w)} / ${count(total)}` : 'not owned', owned ? '' : `${count(total)} line${total === 1 ? '' : 's'}`],
          faded: !owned,
          finished: owned && w === total,
          header,
        };
      })
    : tabPlays(tab).map((p) => {
        const owned = p.scenes.filter((sc) => ownsScene(state, p.id, sc)).length;
        const done = (state.completed[p.id] ?? []).length;
        return { cols: [p.id === state.goal ? `${p.title} (goal)` : p.title, genreNames[p.genre], `${count(done)} / ${count(p.lines.length)}`, `${count(owned)} / ${count(p.scenes.length)}`], faded: owned === 0 };
      });
  const headings = play
    ? [play.genre === 'sonnet' ? 'SONNET' : play.genre === 'greek' ? 'CHAPTER' : play.genre === 'latin' ? 'SECTION' : 'SCENE', 'WRITTEN', '']
    : tab === 'foreign'
    ? ['TEXT', 'LANGUAGE', 'WRITTEN', 'CHAPTERS OWNED']
    : ['PLAY', 'GENRE', 'WRITTEN', 'SCENES OWNED'];
  const widths = headings.map((h, c) => Math.max(h.length, ...items.map((x) => x.cols[c].length)));
  const right = (c: number) => (play ? c === 1 : c >= 2);
  const line = (mark: string, cols: string[]) => ` ${mark} ` + cols.map((t, c) => (right(c) ? t.padStart(widths[c]) : t.padEnd(widths[c]))).join('   ');
  const at = Math.max(0, Math.min(cursor, items.length - 1));
  const first = Math.max(0, Math.min(at - Math.floor(pageRows / 2), items.length - pageRows));
  const contentsMarks = scrollMarks(first, items.length - first - pageRows);
  const rows = items.slice(first, first + pageRows).flatMap((item, k) => {
    const text = line(first + k === at ? '>' : ' ', item.cols) + (item.finished ? '   finished' : '');
    return [
      ...(item.header ? [dim(` ${item.header}`)] : []),
      isCursor(first + k, at) ? highlight((item.faded ? dim(text) : item.finished ? text.replace(/finished$/, green('finished')) : text) + ' ') : item.faded ? dim(text.trimEnd()) : item.finished ? text.replace(/finished$/, green('finished')) : text.trimEnd(),
    ];
  });
  return [
    titleBar(state, tabs.length > 1 ? 'Texts' : 'Contents', columns),
    '',
    ...tabRow,
    ...(play ? [` ${bold(play.title)}`, ''] : []),
    dim(line(' ', headings).trimEnd()),
    ...contentsMarks[0],
    ...rows,
    ...contentsMarks[1],
    ...(message ? ['', ` ${bold(message)}`] : []),
    '',
    rule(columns),
    play
      ? keyRow([['up/down', 'choose'], ['enter', play.genre === 'greek' ? 'go to this chapter' : play.genre === 'latin' ? 'go to this section' : 'go to this scene'], ['esc', tab === 'foreign' ? 'all texts' : 'all plays'], ['c', 'close']], columns)
      : keyRow([['up/down', 'choose'], ['enter', tab === 'foreign' ? "this text's books and chapters" : "this play's acts and scenes"], ...(tabs.length > 1 ? [['[/]', 'tab'] as [string, string]] : []), ['esc', 'back']], columns),
  ].join('\n');
}

/**
 * Bolds each word of a line that an active word slot will type at that
 * position, e.g. slot "3rd word: NAME" bolds "name" in "Hello my name is Hamlet".
 */
export function slotHighlight(state: GameState, text: string, genre: Genre | undefined): string {
  const slotAt = new Map(
    state.slots.filter((x) => x.on && x.word && slotGenre(state, x) === genre).map((x) => [x.position, x.word]),
  );
  let position = 0;
  return text.replace(/[\p{L}\p{M}'\u2019\u02bc]+/gu, (token) => {
    const word = textToWords(token).join('');
    if (!word) return token;
    position++;
    return slotAt.get(position) === word ? bold(token) : token;
  });
}

function slotRequests(state: GameState): string {
  const wanted = departmentGenres(state).reduce((n, g) => n + slotsWanted(state, g), 0);
  return wanted > 0 ? `managers ask for ${wanted} more` : '';
}

/** Pinned lines for the home screen, with what each still needs: the player's pins and every manager's line, marked with its department. */
function pinnedText(state: GameState): string[] {
  const managed = departmentGenres(state).flatMap((g) => {
    const t = managerOf(state, g)?.target;
    return t ? [{ pin: t, genre: g }] : [];
  });
  const same = (a: Pin, b: Pin) => a.play === b.play && a.index === b.index;
  const pins = [...state.pinned, ...managed.map((m) => m.pin).filter((t) => !state.pinned.some((p) => same(p, t)))];
  const rows = pins.flatMap((p) => {
    const play = getPlay(p.play);
    const line = play?.lines[p.index];
    if (!play || !line) return [];
    const bosses = managed.filter((m) => same(m.pin, p)).map((m) => {
      const wanted = slotsWanted(state, m.genre);
      return `${departmentName(state, m.genre)} manager${wanted > 0 ? `, ${yellow(`wants ${wanted} more slot${wanted === 1 ? '' : 's'}`)}` : ''}`;
    });
    const by = bosses.length > 0 ? `   [${bosses.join(', ')}]` : '';
    return [`   @ ${play.title} ${lineLocation(line, play.genre)} "${slotHighlight(state, line.text, play.genre)}"   (${lineStatus(state, play, p.index)})${by}`];
  });
  return rows.length === 0 ? [] : ['', dim(' PINNED LINES'), ...rows];
}
