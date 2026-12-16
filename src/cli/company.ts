import { bank, branches as branchRules } from '../game/config';
import { bankCurrencies, creditsFor, holding, type BankCurrency } from '../game/bank';
import { branchCost, openBranchBlocker, successors } from '../game/branches';
import { branchChairBlocker, branchManager, branchPromoteBlocker, isBranchManager, isTypingManager, monkeyGenre, monkeyName } from '../game/logic';
import { departmentName } from './screen';
import type { GameState } from '../game/state';
import { formatPrice } from '../format';
import { affordable, bold, dim, highlight, isCursor, keyRow, rule, titleBar } from './style';

/** What a row of the Company page does when chosen. */
export type CompanyAct = { kind: 'switch'; branch: number } | { kind: 'open' } | { kind: 'promote'; monkey: number } | { kind: 'auto' } | { kind: 'sell'; currency: BankCurrency };

const currencyNames: Record<BankCurrency, string> = { bananas: 'Bananas', words: 'Words', sentences: 'Sentences', lines: 'Lines' };

/** The share of a currency one Sell row sells. */
export const sellShare = 0.1;

/** The manager the Company page offers to promote to regional manager (the branch manager in the code): the one with the most upgrades. */
export function branchCandidate(state: GameState): number {
  const managers = state.monkeys.flatMap((m, i) => (isTypingManager(m) && !m.tempLeft ? [i] : []));
  return managers.sort((a, b) => state.monkeys[b].managerLevel - state.monkeys[a].managerLevel)[0] ?? -1;
}

/**
 * The Company page's rows (Justin, 2026-12-04): the branches (enter switches
 * to one), opening a new branch, this branch's branch manager, and the Bank's
 * trades once it's open. Each row's text and what it does.
 */
export function companyRows(state: GameState): { text: string; act: CompanyAct | null }[] {
  const rows: { text: string; act: CompanyAct | null }[] = [];
  const boss = branchManager(state);
  const here = `${bold(state.branchName)}  ${formatPrice(state.currency)} Bananas, ${state.monkeys.length} monkey${state.monkeys.length === 1 ? '' : 's'}, ${boss ? `run by ${monkeyName(state, state.monkeys.indexOf(boss))}` : 'no regional manager'}  ${dim('(here)')}`;
  rows.push({ text: here, act: null });
  state.branches.forEach((b, i) => {
    const monkeys = b.fields.monkeys ?? [];
    const run = monkeys.some(isBranchManager) && b.fields.branchAuto !== false;
    rows.push({ text: `${b.name}  ${formatPrice(b.fields.currency ?? 0)} Bananas, ${monkeys.length} monkey${monkeys.length === 1 ? '' : 's'}, ${run ? 'working' : dim('paused: no regional manager at work')}`, act: { kind: 'switch', branch: i } });
  });
  const blocked = openBranchBlocker(state);
  const open = `Open a new branch  ${formatPrice(branchCost(state))} credits  ${blocked ? dim(blocked) : ''}`;
  rows.push({ text: blocked ? open : affordable(open), act: { kind: 'open' } });
  if (boss) rows.push({ text: `Regional manager acts on its own: ${state.branchAuto ? bold('ON') : dim('off')}`, act: { kind: 'auto' } });
  else {
    const pick = branchCandidate(state);
    const why = pick < 0 ? branchChairBlocker(state) || 'no manager to promote' : branchPromoteBlocker(state, pick);
    const text = `Promote ${pick >= 0 ? monkeyName(state, pick) : 'a manager'} to regional manager  ${why ? dim(why) : 'free'}`;
    rows.push({ text: why ? text : affordable(text), act: pick >= 0 ? { kind: 'promote', monkey: pick } : null });
  }
  if (state.bankOpen)
    for (const c of bankCurrencies) {
      const amount = holding(state, c) * sellShare;
      const credits = creditsFor(c, c === 'bananas' ? amount : Math.floor(amount));
      rows.push({ text: `Sell ${Math.round(sellShare * 100)}% of your ${currencyNames[c]} for ${formatPrice(credits)} credits`, act: { kind: 'sell', currency: c } });
    }
  return rows;
}

/** The Company page: branches, the regional manager, and the Bank. */
export function renderCompany(state: GameState, cursor = -1, message = '', columns = 0): string {
  const rows = companyRows(state);
  const line = (i: number) => {
    const r = ` ${rows[i].text}`;
    return isCursor(i, cursor) && rows[i].act ? highlight(r) : r;
  };
  const branchRows = 1 + state.branches.length;
  return [
    titleBar(state, 'Company', columns),
    '',
    dim(' Branches. Each runs on its own under its regional manager; [enter] goes to one.'),
    ...rows.slice(0, branchRows).map((_, i) => line(i)),
    '',
    ...rows.slice(branchRows, branchRows + 2).map((_, i) => line(branchRows + i)),
    ...(state.bankOpen
      ? ['', dim(` ${bank.name}: ${formatPrice(state.credits)} credits. A new branch costs credits; each costs ${branchRules.costGrowth}x the last.`), ...rows.slice(branchRows + 2).map((_, i) => line(branchRows + 2 + i))]
      : ['', dim(' The Bank opens once an office could take a regional manager.')]),
    '',
    message ? ` ${message}` : '',
    rule(columns),
    keyRow([['up/down', 'choose'], ['enter', 'do it'], ['esc', 'back']], columns),
  ].join('\n');
}

/**
 * The managers who could take over as regional manager when the current one
 * leaves to open a new branch (Justin, 2026-12-15): each one's index and its
 * row in the popup.
 */
export function heirChoices(state: GameState): { monkey: number; text: string }[] {
  return successors(state).map((i) => {
    const m = state.monkeys[i];
    return { monkey: i, text: `${monkeyName(state, i)}  ${dim(`${departmentName(state, monkeyGenre(state, m))} manager, ${m.managerLevel} upgrades`)}` };
  });
}

/** The popup asking who takes over this branch as regional manager. */
export function heirTitle(state: GameState): string {
  const boss = branchManager(state);
  return `${boss ? monkeyName(state, state.monkeys.indexOf(boss)) : 'The regional manager'} leaves to open the new branch. Who runs ${state.branchName}?`;
}
