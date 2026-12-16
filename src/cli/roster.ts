import { accounting, monkeyStats, hatColors, hats, marketing, codebreaking, records, research, hr, workday, seniority as seniorityRules } from '../game/config';
import {
  tierName,
  monkeyPhase,
  nightShiftOpen,
  refreshBoost,
  comboMultiplier,
  currentSpeed,
  isResearcher,
  isHR,
  isMarketer,
  isCodebreaker,
  isRecorder,
  isClerk,
  isTemp,
  isTypist,
  jobFeeling,
  jobOf,
  statsShown,
  statsUsed,
  monkeyGenre,
  monkeyHappiness,
  monkeyName,
  skillCap,
  traitOf,
  payShare,
  managerSpeed,
  slotDelay,
  jobsInGame,
  jobTitle,
  getPlay,
  playsFor,
  hasStaffLevel,
  levelCap,
  projectOf,
  isStaff,
  managerFade,
} from '../game/logic';
import type { GameState, MonkeyState } from '../game/state';
import { bySeniority, codebreakingStatus, recordsStatus, departmentName as deptName, dyed, hatEffect, staffViews, iconOf, speedText, traitNow, viewName } from './screen';
import { formatDuration, formatPrice } from '../format';
import { namedStats } from './hiring';
import { bold, dim, green, isCursor, padVisible, plainText, shortKeyRow, red, rule, scrollMarks, titleBar, highlight, wrapAnsi } from './style';
import { portraitWidth, renderPortrait } from './portrait';

/** What [enter] offers for the chosen monkey on the roster (Justin, 2026-10-21: an actions menu instead of a long key row). */
export const rosterActions: [string, string][] = [['n', 'Rename'], ['d', 'Move department'], ['h', 'Change hat'], ['v', 'Sell its hat'], ['f', 'Fire']];

/** A typist's shift, by name. */
export function shiftName(m: MonkeyState): string {
  return (workday.shifts.find((x) => x.id === m.shift) ?? workday.shifts[0]).name;
}

/** The actions for one monkey: a manager's [d] demotes it (Justin, 2026-11-30: so a better-suited monkey can take its chair); a typist can switch shifts once the night shift is open. */
export function rosterActionsFor(m: MonkeyState | undefined, state?: GameState): [string, string][] {
  const actions = m?.manager ? rosterActions.map(([k, what]): [string, string] => [k, k === 'd' ? 'Demote' : what]) : rosterActions;
  return m && state && isTypist(m) && nightShiftOpen(state) ? [...actions.slice(0, -1), ['s', m.shift === 'night' ? 'Move to the day shift' : 'Move to the night shift'], ...actions.slice(-1)] : actions;
}

/** Every key of the roster; its key row shows the main ones, [/] the rest. */
export const rosterKeys: [string, string][] = [['up/down', 'choose a monkey'], ['enter', 'actions'], ...rosterActions.map(([k, what]): [string, string] => [k, k === 'd' ? 'Move department (managers: demote)' : what]), ['s', 'Switch shift (once the night shift opens)'], ['esc', 'back']];

/** Monkeys shown at once in the roster's list; the list scrolls to keep the cursor in view. */
export const rosterPageRows = 12;

/** Every monkey by index, for the roster: department by department (as < > orders them), managers first, then in the order they were hired. */
export function rosterOrder(state: GameState): number[] {
  const viewOf = (i: number) => {
    const m = state.monkeys[i];
    return isResearcher(m) ? research.id : isHR(m) ? hr.id : isMarketer(m) ? marketing.id : isCodebreaker(m) ? codebreaking.id : isRecorder(m) ? records.id : isClerk(m) ? accounting.id : (monkeyGenre(state, m) ?? '');
  };
  const views = staffViews(state);
  const rank = (i: number) => {
    // Departments in < > order, then HR, then Marketing.
    const k = views.indexOf(viewOf(i));
    return k >= 0 ? k : views.length + (viewOf(i) === marketing.id ? 1 : viewOf(i) === codebreaking.id ? 2 : viewOf(i) === records.id ? 3 : viewOf(i) === accounting.id ? 4 : 0);
  };
  // Within a department, managers first, then by seniority (Justin, 2026-10-18).
  const senior = bySeniority(state, state.monkeys.map((_, i) => i));
  return senior.sort((a, b) => rank(a) - rank(b) || senior.indexOf(a) - senior.indexOf(b));
}

/** A department's name for the roster: its genre's, or R&D. */
function departmentName(state: GameState, i: number): string {
  const m = state.monkeys[i];
  if (isResearcher(m)) return research.name;
  if (isHR(m)) return hr.name;
  if (isMarketer(m)) return marketing.name;
  if (isCodebreaker(m)) return codebreaking.name;
  if (isRecorder(m)) return records.name;
  if (isClerk(m)) return accounting.name;
  const g = monkeyGenre(state, m);
  return g ? deptName(state, g) : 'No department yet';
}

/** A hidden stat as a percent: green above average, red below. */
/** A monkey's six stats with their names, the ones its job uses in bold (Justin, 2026-12-15). */
function statsText(m: MonkeyState): string {
  const used = statsUsed(m);
  return monkeyStats.stats.map((st) => {
    const text = namedStats(m.stats, [st.id]);
    return used.includes(st.id) ? bold(text) : text;
  }).join('  ');
}

/**
 * The roster: every monkey, grouped by department, with a cursor on one
 * (`cursor` is a position in rosterOrder), and below the list everything
 * about that monkey: its job, typing, energy, hats, trait (once the manager's
 * book is read).
 */
export function renderRoster(state: GameState, cursor: number, message = '', columns = 0, pageRows = rosterPageRows): string {
  const order = rosterOrder(state);
  const at = Math.max(0, Math.min(cursor, order.length - 1));
  const top = Math.max(0, Math.min(at - Math.floor(pageRows / 2), order.length - pageRows));
  const list: string[] = [];
  order.forEach((i, k) => {
    const dept = departmentName(state, i);
    if (k === 0 || departmentName(state, order[k - 1]) !== dept) {
      if (k >= top && k < top + pageRows) list.push(dim(` ${dept.toUpperCase()}`));
    }
    if (k < top || k >= top + pageRows) return;
    const m = state.monkeys[i];
    const role = [m.manager ? 'manager' : isResearcher(m) ? 'researcher' : isHR(m) ? hr.short : isMarketer(m) ? 'marketing' : isCodebreaker(m) ? 'codebreaker' : isRecorder(m) ? 'records clerk' : isClerk(m) ? 'accountant' : '', isTemp(m) ? 'temp' : ''].filter(Boolean).join(', ');
    // The cursor's row is inverse; the others show the hat in its dye.
    const row = `${iconOf(m)} ${monkeyName(state, i)}${role ? `  (${role})` : ''}`;
    list.push(isCursor(k, at) ? `   ${highlight(`${row} `.padEnd(30))}` : `   ${dyed(m, iconOf(m))} ${monkeyName(state, i)}${role ? dim(`  (${role})`) : ''}`);
  });

  const details = order.length > 0 ? detailsOf(state, order[at]) : [];
  // The details are padded to the tallest monkey's (as wrapped to the screen), so the page is as tall
  // whichever monkey is chosen: its rules and keys stay put and its list keeps its size. The others
  // are measured with wide stand-ins for the costly numbers (see detailsOf), never shorter than they are.
  // A message takes two of the padding's lines (more if it wraps), so it doesn't move the keys either.
  const height = (lines: string[]) => lines.reduce((n, l) => n + wrapAnsi(l, columns).length, 0);
  const tallest = Math.max(height(details), ...order.map((k) => height(detailsOf(state, k, false))));
  const note = message ? ['', ` ${bold(message)}`] : [];
  const padding = Array<string>(Math.max(0, tallest + 2 - height(details) - height(note))).fill('');

  const marks = scrollMarks(top, order.length - top - pageRows, 'more monkeys');
  const listBlock = [
    ...marks[0],
    ...list,
    ...marks[1],
    ...(order.length > pageRows ? [dim(`   ${at + 1} of ${order.length}`)] : []),
  ];
  return [
    titleBar(state, 'Monkeys', columns),
    '',
    ...withPortrait(listBlock, order.length > 0 ? [...marks[0].map(() => ''), ...renderPortrait(state.monkeys[order[at]])] : [], columns),
    '',
    rule(columns),
    ...details,
    ...note,
    ...padding,
    '',
    rule(columns),
    shortKeyRow(rosterKeys, ['up/down', 'enter', 'esc'], columns),
  ].join('\n');
}

/**
 * The list with the chosen monkey's portrait on its right (Justin,
 * 2026-12-15), as tall as the taller of the two; on a screen too narrow for
 * both, the list alone.
 */
function withPortrait(list: string[], portrait: string[], columns: number): string[] {
  const left = Math.max(portraitGap, ...list.map((l) => plainText(l).length)) + 4;
  if (!portrait.some((l) => l) || (columns > 0 && left + portraitWidth > columns)) return list;
  return Array.from({ length: Math.max(list.length, portrait.length) }, (_, k) => (portrait[k] ? `${padVisible(list[k] ?? '', left)}${portrait[k]}`.trimEnd() : (list[k] ?? '')));
}

/** The list's least width before its portrait. */
const portraitGap = 34;

/**
 * Everything about monkey `i`, for the roster's details under its list.
 * Not `exact`: for measuring how many lines they take, with stand-ins as wide
 * as the widest for the numbers that cost a pass over the office (speed,
 * happiness, slot speed), so every monkey can be measured each frame.
 */
function detailsOf(state: GameState, i: number, exact = true): string[] {
  const m = state.monkeys[i];
  const happiness = m && exact ? monkeyHappiness(state, m) : 9.99;
  const label = (s: string) => dim(`   ${s.padEnd(10)}`);
  const hat = hats.find((h) => h.id === m?.hat);
  const trait = m && traitOf(m);
  return !m
    ? []
    : [
        ` ${bold(`${iconOf(m)} ${monkeyName(state, i)}`)}${dim(`   hired #${i + 1}`)}`,
        `${label('Job')} ${m.manager ? `Manager of ${isStaff(m) ? viewName(state, m.department) : departmentName(state, i)} (level ${m.managerLevel}${isMarketer(m) && m.markets.length > 0 ? `; markets ${m.markets.map((id) => getPlay(id)?.title ?? id).join(', ')}` : ''})` : isResearcher(m) ? `${jobTitle(m)} in ${research.name}` : isHR(m) ? `${jobTitle(m)} in ${hr.name}` : isMarketer(m) ? `${jobTitle(m)} in ${marketing.name}: ${m.markets.length > 0 ? `markets ${m.markets.map((id) => getPlay(id)?.title ?? id).join(', ')}` : 'no published play to market'} (${m.markets.length}/${playsFor(m, state)})${m.duty === 'correspondent' ? ', answers fan mail' : ''}` : isCodebreaker(m) ? `Works in ${codebreaking.name}: ${codebreakingStatus(state)}` : isRecorder(m) ? `Works in ${records.name}: ${recordsStatus(state)}` : isClerk(m) ? `Works in ${accounting.name}: ${accounting.duties.find((d) => d.id === m.duty)?.name ?? 'no duty yet'}` : `${jobTitle(m)} for ${departmentName(state, i)}`}`,
        ...(m.manager ? [`${label('Energy')} ${Math.round(m.energy * 100)}%: its level bonus is ${Math.round(managerFade(m) * 100)}% of itself (managers tire)`] : []),
        ...(m.manager && !isStaff(m) ? [`${label('Slots')} changes one every ${exact ? slotDelay(state, m).toFixed(1) : '999.9'}s (x${exact ? managerSpeed(state, m).toFixed(2) : '99.99'} speed: upgrades, office furniture${state.fengShuiBook ? ', chi' : ''})`] : []),
        ...(hasStaffLevel(m) ? [`${label('Level')} ${m.level}/${levelCap(m)}${isResearcher(m) && m.project in state.researching ? `, on ${projectOf(m.project)?.name}` : ''}`] : []),
        ...(isTemp(m) ? [] : [`${label('Tier')} ${m.tier} ${tierName(m.tier)}${m.seniority > 0 ? `, seniority: ${seniorityRules.ranks[Math.min(m.seniority, seniorityRules.ranks.length - 1)]}` : ''}`]),
        `${label('Worked')} ${formatDuration(m.worked)} at the company`,
        ...(isTemp(m) ? [] : [`${label('Pay')} ${Math.round(payShare(m) * 100)}% of what it earns${m.typewriter > 0 ? ` (${m.typewriter} raise${m.typewriter === 1 ? '' : 's'})` : ''}${m.owed > 0 ? `, ${formatPrice(m.owed)} Bananas owed` : ''}`]),
        ...(isTemp(m) ? [`${label('Temp')} leaves in ${formatDuration(m.tempLeft)}; temps can't be upgraded`] : []),
        ...(isTypist(m)
          ? [
              `${label('Typing')} skill ${m.skill}/${skillCap(m)}, ${speedText(exact ? currentSpeed(state, m) : 555555)} now`,
              `${label('Shift')} ${shiftName(m)}: ${monkeyPhase(state, m).name.toLowerCase()}${m.refreshed > 0 && refreshBoost(state, m) > 0 ? `, refreshed (+${Math.round(refreshBoost(state, m) * 100)}% typing)` : ''}`,
              `${label('Energy')} ${Math.round(m.energy * 100)}%   combo x${comboMultiplier(state, m).toFixed(1)}`,
            ]
          : []),
        `${label('Happiness')} ${happiness < 0 ? '' : '+'}${Math.round(happiness * 100)}%${m.petHappiness > 0 ? dim(`  (petted lately: +${(m.petHappiness * 100).toFixed(1)}%)`) : ''}`,
        `${label('Hat')} ${hat ? `${hat.name}${m.hatColor ? `, dyed ${hatColors.find((c) => c.id === m.hatColor)?.id}` : ''}: ${hatEffect(hat)}` : 'none'}`,
        ...(state.managerBook ? [`${label('Trait')} ${trait ? `${trait.name}: ${traitNow(state, m)}. ${dim(trait.text)}` : '?'}`] : []),
        ...(statsShown(state)
          ? [
              `${label('Stats')} ${statsText(m)}`,
              `${label('Jobs')} ${jobsInGame()
                .map((j) => {
                  const f = jobFeeling(m, j.id);
                  const text = `${j.name} ${f.name}`;
                  const shown = f.bonus > 0 ? green(text) : f.bonus < 0 ? red(text) : text;
                  return j.id === jobOf(m) ? bold(shown) : shown;
                })
                .join(dim(', '))}`,
            ]
          : [`${label('Stats')} ${dim(`unknown (a monkey at work in ${hr.name} would find out)`)}`]),
      ];
}
