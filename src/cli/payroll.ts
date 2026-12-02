import { workday } from '../game/config';
import { isTemp, isTypist, monkeyName, paycheckLate, payShare, unpaid, weekNote } from '../game/logic';
import type { GameState, PayrollEvent } from '../game/state';
import { formatNumber, formatPrice } from '../format';
import { departmentName } from './screen';
import { bold, dim, green, highlight, isCursor, keyRow, red, rule, scrollMarks, titleBar } from './style';

/** Monkeys shown at once on the Payroll page; the list scrolls to keep the cursor in view. */
export const payrollPageRows = 12;

/** Every key of the Payroll page. */
export const payrollKeys: [string, string][] = [['up/down', 'choose'], ['enter', 'sign its check'], ['a', 'sign them all'], ['esc', 'back']];

/** Monkeys on the Payroll page, by index: everyone but temps (they're paid when hired). */
export function payrollOrder(state: GameState): number[] {
  return state.monkeys.flatMap((m, i) => (isTemp(m) ? [] : [i]));
}

/** A week's event, as the report tells it. */
export function eventText(state: GameState, e: PayrollEvent): string {
  const dept = departmentName(state, e.genre) ?? 'the';
  if (e.kind === 'sick') return `${e.names[0]} is out sick until ${workday.days[Math.floor(e.until / 1440) % 7]}.`;
  if (e.kind === 'drama') return `Drama in the ${dept} department: ${e.names[0]} and ${e.names[1]} aren't speaking this week.`;
  return `The ${dept} department threw a party. Spirits are high this week.`;
}

/**
 * The Payroll page (Justin, 2026-12-02): last week's report (each monkey's
 * letters, its share of them, what it earned and a note when it stands out,
 * then the week's events) and the paychecks to sign, one per monkey however
 * many weeks it covers.
 */
export function renderPayroll(state: GameState, cursor: number, message = '', columns = 0, pageRows = payrollPageRows): string {
  const order = payrollOrder(state);
  const at = Math.max(0, Math.min(cursor, order.length - 1));
  const top = Math.max(0, Math.min(at - Math.floor(pageRows / 2), order.length - pageRows));
  const total = order.reduce((n, i) => n + state.monkeys[i].lastWeek.letters, 0);
  const owed = unpaid(state).reduce((n, i) => n + state.monkeys[i].owed, 0);
  const report = state.payroll.week;
  const head = ` ${'MONKEY'.padEnd(16)}${'TYPED'.padStart(9)}${'SHARE'.padStart(7)}${'EARNED'.padStart(12)}${'PAY'.padStart(6)}   CHECK`;
  const rows = order.slice(top, top + pageRows).map((i, k) => {
    const m = state.monkeys[i];
    const typist = isTypist(m);
    const w = m.lastWeek;
    const share = typist && total > 0 ? `${Math.round((w.letters / total) * 100)}%` : '-';
    const check = m.owed > 0 ? `${formatPrice(m.owed)} Bananas${paycheckLate(state, m) ? '  LATE' : ''}` : 'paid';
    const plain = ` ${monkeyName(state, i).slice(0, 15).padEnd(16)}${(typist ? formatNumber(w.letters) : '-').padStart(9)}${share.padStart(7)}${(typist ? formatNumber(w.earned) : '-').padStart(12)}${`${Math.round(payShare(m) * 100)}%`.padStart(6)}   `;
    if (isCursor(top + k, at)) return highlight(`${plain}${check} `);
    const styled = m.owed <= 0 ? dim(check) : paycheckLate(state, m) ? red(check) : state.currency >= m.owed ? green(check) : check;
    return `${plain}${styled}`;
  });
  const chosen = state.monkeys[order[at]];
  const note = chosen ? weekNote(state, chosen) : '';
  return [
    titleBar(state, 'Payroll', columns),
    '',
    report > 0 ? ` ${bold(`Week ${report} report`)}${dim(`   ${formatNumber(total)} letters typed`)}` : dim(' The first weekly report comes at the end of the week.'),
    ...(report > 0 ? (state.payroll.events.length > 0 ? state.payroll.events.map((e) => ` * ${eventText(state, e)}`) : [dim(' A quiet week.')]) : []),
    '',
    dim(head),
    ...scrollMarks(top, order.length - top - pageRows, 'more monkeys')[0],
    ...rows,
    ...scrollMarks(top, order.length - top - pageRows, 'more monkeys')[1],
    '',
    chosen && note ? ` ${monkeyName(state, order[at])} ${note}.` : ' ',
    owed > 0 ? ` ${bold(`${unpaid(state).length} check${unpaid(state).length === 1 ? '' : 's'} to sign: ${formatPrice(owed)} Bananas.`)}${dim(' A check left a few days makes its monkey slower.')}` : dim(' Every check is signed.'),
    ...(message ? ['', ` ${bold(message)}`] : []),
    '',
    rule(columns),
    keyRow(payrollKeys, columns),
  ].join('\n');
}
