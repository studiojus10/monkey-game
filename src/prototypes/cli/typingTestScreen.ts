/**
 * The typing test prototype's screens: pure (state in, string out), so they
 * can be tested. ASCII plus ANSI codes only.
 */
import { bold, cyan, dim, green, inverse, yellow } from '../../cli/style';
import { canPlayToday, nextReset, tierFor, type DailyRecord, type RewardTier } from '../daily';
import { testResult, timeLeft, TYPING_TEST_ID, typingTest, typingTiers, type TypingResult, type TypingReward, type TypingTest } from '../typingTest';

export interface ProtoView {
  screen: 'menu' | 'letters' | 'test' | 'result';
  daily: DailyRecord;
  /** Practice: no daily limit (for trying the test out). */
  practice: boolean;
  letterSet: number;
  poolSize: number;
  test?: TypingTest;
  /** How the finished test came about: played, or taken by a monkey. */
  byMonkey?: boolean;
  /** The grade the monkey got. */
  monkeyTier?: RewardTier<TypingReward>;
  best: number;
  message?: string;
}

const pct = (n: number) => `${Math.round(n * 100)}%`;

export const rewardText = (r: TypingReward) => `Typing Department +${pct(r.speed)} speed for ${r.hours} hours, ${pct(r.letterDiscount)} off the next letter`;

function hoursMinutes(ms: number): string {
  const m = Math.ceil(ms / 60_000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

function title(columns: number, what: string): string {
  const name = ` DAILY TYPING TEST${what ? ` > ${what}` : ''} `;
  return bold(inverse(name)) + dim('   prototype: nothing here touches your saved game'.slice(0, Math.max(0, columns - name.length)));
}

/** `now` is epoch ms. */
export function renderMenu(v: ProtoView, now: number, columns: number): string {
  const open = v.practice || canPlayToday(v.daily, TYPING_TEST_ID, now);
  const set = typingTest.letterSets[v.letterSet];
  const lines = [
    title(columns, ''),
    '',
    `Type as many words as you can in ${typingTest.seconds} seconds. Mistakes count against you, even fixed ones.`,
    'A better score earns a better reward. Once a day; a monkey takes it for you on a day you skip.',
    dim('Rewards are shown only, and applied nowhere in this prototype.'),
    '',
    `Letters:  ${bold(set.name)}  ${dim(set.letters)}  ${dim(`(${v.poolSize} words)`)}`,
    `Mode:     ${v.practice ? bold(yellow('Practice')) + dim(' (no daily limit)') : bold('Daily')}`,
    `Today:    ${open ? (v.practice ? 'any number of tries' : bold(green('ready'))) : `played; next test in ${hoursMinutes(nextReset(now) - now)}`}`,
    `Best:     ${v.best > 0 ? v.best.toFixed(1) : dim('none yet')}`,
    '',
  ];
  if (v.message) lines.push(yellow(v.message), '');
  // Justin, 2027-01-01: [enter] stays, greyed out, while today's test is taken.
  const keys = [open ? bold('[enter] start') : dim('[enter] start')];
  keys.push(...['[l] letters', `[p] ${v.practice ? 'daily mode' : 'practice mode'}`, '[m] let a monkey take it', '[r] reset today', '[q] quit'].map(bold));
  lines.push(keys.join('   '));
  return lines.join('\n');
}

export function renderLetters(v: ProtoView, columns: number): string {
  return [
    title(columns, 'LETTERS'),
    '',
    'Which letters do you own? The test only uses words spelled with them.',
    '',
    ...typingTest.letterSets.map((s, i) => {
      const row = `  [${i + 1}] ${s.name.padEnd(24)} ${s.letters}`;
      return i === v.letterSet ? bold(row) : row;
    }),
    '',
    bold('[esc] back'),
  ].join('\n');
}

/** Breaks the passage into rows of at most `width` columns at spaces, keeping each row's start index. */
function rowsOf(passage: string, width: number): { start: number; text: string }[] {
  const rows: { start: number; text: string }[] = [];
  let start = 0;
  while (start < passage.length) {
    let end = Math.min(passage.length, start + width);
    if (end < passage.length) {
      const space = passage.lastIndexOf(' ', end);
      if (space > start) end = space + 1;
    }
    rows.push({ start, text: passage.slice(start, end) });
    start = end;
  }
  return rows;
}

/** One row of the passage: typed right in green, wrong in red (the letter that should be there, on red), the cursor inverse, the rest dim. */
function paintRow(row: { start: number; text: string }, test: TypingTest): string {
  let out = '';
  for (let j = 0; j < row.text.length; j++) {
    const i = row.start + j;
    const want = row.text[j];
    if (i < test.typed.length) out += test.typed[i] === want ? green(want) : `\x1b[41;97m${want === ' ' ? '_' : want}\x1b[0m`;
    else if (i === test.typed.length) out += inverse(want);
    else out += dim(want);
  }
  return out;
}

export function renderTest(v: ProtoView, now: number, columns: number): string {
  const test = v.test!;
  const r = testResult(test, now);
  const left = Math.ceil(timeLeft(test, now));
  const width = Math.max(20, Math.min(columns, 80) - 4);
  const rows = rowsOf(test.passage, width);
  let at = rows.findIndex((row) => test.typed.length < row.start + row.text.length);
  if (at < 0) at = rows.length - 1;
  const first = Math.max(0, at - 1);
  const shown = rows.slice(first, first + 4).map((row) => `  ${paintRow(row, test)}`);
  while (shown.length < 4) shown.push('');
  return [
    title(columns, v.practice ? 'PRACTICE' : ''),
    '',
    `${bold(cyan(`${left}s`))} left    ${bold(String(Math.round(r.wpm)))} wpm    ${bold(pct(r.accuracy))} accuracy`,
    '',
    ...shown,
    '',
    test.startedAt === undefined ? dim('The clock starts with your first key.') : '',
    bold('[backspace] fix   [esc] give up'),
  ].join('\n');
}

export function resultLines(result: TypingResult, best: number): string[] {
  const tier = tierFor(result.score, typingTiers);
  return [
    `Speed:     ${bold(result.wpm.toFixed(1))} words per minute`,
    `Accuracy:  ${bold(pct(result.accuracy))}`,
    `Score:     ${bold(result.score.toFixed(1))}${result.score > best ? bold(green('  new best!')) : ''}`,
    `Grade:     ${bold(green(tier.grade))}`,
    '',
    `You earned: ${bold(green(rewardText(tier.reward)))}`,
  ];
}

export function renderResult(v: ProtoView, now: number, columns: number, best: number): string {
  let body: string[];
  if (v.byMonkey) {
    const tier = v.monkeyTier ?? tierFor(0, typingTiers);
    const usual = typingTest.monkeyGrade;
    const order = typingTiers.map((t) => t.grade);
    const how = tier.grade === usual ? 'It did all right.' : order.indexOf(tier.grade) > order.indexOf(usual) ? 'It had a very good day!' : 'It had a very bad day.';
    body = [`You skipped it, so a monkey took the test. ${how}`, '', `Grade:     ${bold(tier.grade)}`, '', `You earned: ${bold(green(rewardText(tier.reward)))}`];
  } else body = resultLines(testResult(v.test!, now), best);
  return [title(columns, 'RESULT'), '', ...body, '', bold(`[enter] back${v.practice ? '   [t] try again' : ''}   [q] quit`)].join('\n');
}

/** Whichever screen the view is on. */
/** `nowMs` is epoch ms: the daily limit follows the calendar, the test's clock counts seconds. */
export function renderProto(v: ProtoView, nowMs: number, columns: number): string {
  const now = nowMs / 1000;
  if (v.screen === 'letters') return renderLetters(v, columns);
  if (v.screen === 'test') return renderTest(v, now, columns);
  if (v.screen === 'result') return renderResult(v, now, columns, v.best);
  return renderMenu(v, nowMs, columns);
}
