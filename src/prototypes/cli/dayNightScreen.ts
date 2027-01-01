/**
 * The day and night prototype's screens: pure (state in, string out), so they
 * can be tested. ASCII plus ANSI codes only.
 */
import { blue, bold, dim, green, inverse, red, yellow } from '../../cli/style';
import { formatAmount, formatNumber } from '../../format';
import { atWork, dayNight, hireCost, isDayHour, isPaid, monkeyRate, officeDate, officeHour, officeRate, phaseOf, shiftFit, shiftsOpen, type DayNightState, type Shift } from '../dayNight';

export interface DayNightView {
  screen: 'office' | 'morning' | 'wake';
  state: DayNightState;
  /** The clock's speed: 1 = real time (a testing tool). */
  speed: number;
  /** How far the prototype's clock is ahead of the real one, in ms. */
  ahead: number;
  cursor: number;
  message?: string;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function hourText(h: number, minutes?: number): string {
  const hh = ((h + 11) % 12) + 1;
  const mm = minutes === undefined ? '' : `:${String(minutes).padStart(2, '0')}`;
  return `${hh}${mm} ${h < 12 ? 'AM' : 'PM'}`;
}

export const timeText = (d: Date) => `${DAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()}, ${hourText(d.getHours(), d.getMinutes())}`;

const shiftName: Record<Shift, string> = { any: 'Around the clock', day: 'Day shift', night: 'Night shift' };

const pad = (s: string, n: number) => s + ' '.repeat(Math.max(0, n - s.length));

function title(what: string): string {
  return bold(inverse(` DAY AND NIGHT${what ? ` > ${what}` : ''} `)) + dim('   prototype: nothing here touches your saved game');
}

/** A strip of the office's 24 hours, day shift in yellow, night in blue, with the hour it is now marked. */
export function skyStrip(hour: number): string[] {
  let strip = '';
  let marks = '';
  for (let h = 0; h < 24; h++) {
    const cell = isDayHour(h) ? yellow('==') : blue('..');
    strip += Math.floor(hour) === h ? inverse(cell) : cell;
    marks += h % 3 === 0 ? pad(String(h), 6) : '';
  }
  return [`[${strip}]`, ' ' + dim(marks.trimEnd()), ' ' + ' '.repeat(Math.floor(hour) * 2) + '^ now'];
}

const rateText = (r: number) => (r === 0 ? dim('-') : `${formatNumber(r)}/s`);

function clockLine(v: DayNightView, now: number): string {
  const s = v.state;
  const speed = v.speed === 1 ? (v.ahead > 60_000 ? yellow(`real speed, ${formatNumber(v.ahead / 3_600_000)}h ahead`) : 'real time') : yellow(`x${formatNumber(v.speed)}`);
  return `Office time: ${bold(timeText(officeDate(s, now)))}  ${bold(phaseOf(officeHour(s, now)))}     Your morning: ${hourText(s.wakeHour)}     Clock: ${speed}`;
}

export function renderOffice(v: DayNightView, now: number): string {
  const s = v.state;
  const hour = officeHour(s, now);
  const paid = isPaid(s, now);
  const lines = [title(''), '', clockLine(v, now)];
  lines.push(`Bananas: ${bold(yellow(formatAmount(s.bananas)))}   ${green('+' + rateText(officeRate(s, now)))}${paid ? '   ' + green('payday: everyone 10% faster today') : ''}`, '');
  lines.push(...skyStrip(hour), '');
  lines.push(bold(`  ${pad('Monkey', 10)}${pad('Type', 12)}${pad('Shift', 18)}${pad('Now', 10)}Speed`));
  s.monkeys.forEach((m, i) => {
    const fit = shiftFit(m, m.shift);
    const fitText = fit > 0 ? green(` +${Math.round(fit * 100)}%`) : fit < 0 ? red(` ${Math.round(fit * 100)}%`) : '';
    const here = atWork(m, hour);
    const row = `${i === v.cursor ? '>' : ' '} ${pad(m.name, 10)}${pad(dayNight.chronotypes[m.chronotype].name, 12)}${pad(shiftName[m.shift], 18)}${pad(here ? 'at desk' : 'home', 10)}${rateText(monkeyRate(m, hour, paid))}`;
    lines.push((here ? row : dim(row)) + fitText);
  });
  lines.push('');
  if (!shiftsOpen(s)) lines.push(dim(`Shifts open with ${dayNight.shiftsAt} monkeys. Until then ${s.monkeys[0].name} types around the clock.`));
  else lines.push(`Schedule: ${s.autoSchedule ? 'default (shifts by hire order, whoever suits what)' : bold('yours')}. ${dim('A monkey on a shift types twice as fast while there; one that suits it +25%.')}`);
  lines.push(paycheckLine(s), rentLine(s), '');
  if (v.message) lines.push(yellow(v.message), '');
  const cost = hireCost(s);
  lines.push(
    [
      shiftsOpen(s) ? '[up/down] choose  [s] shift  [a] default schedule' : '',
      `${s.bananas >= cost ? green(`[h] hire (${formatAmount(cost)})`) : `[h] hire (${formatAmount(cost)})`}`,
      s.owedDays ? '[w] sign paychecks' : '',
      s.rentOwed ? '[r] pay rent' : '',
      '[m] your morning',
    ]
      .filter(Boolean)
      .map(bold)
      .join('   '),
    dim('Clock (for testing): [f] faster  [j] +1 hour  [n] next morning  [0] back to real speed     [q] quit'),
  );
  return lines.join('\n');
}

function paycheckLine(s: DayNightState): string {
  if (!s.owedDays) return `Paychecks: ${dim('all signed')}`;
  const days = s.owedDays === 1 ? '1 day' : `${s.owedDays} days`;
  const text = `Paychecks: ${days} waiting, ${formatAmount(s.wagesOwed)} Bananas`;
  const late = s.lateDays ? red(`   late ${s.lateDays === 1 ? '1 day' : `${s.lateDays} days`}: everyone ${Math.round(s.lateDays * dayNight.latePenalty * 100)}% slower`) : '';
  return (s.bananas >= s.wagesOwed ? green(text) : text + dim(' (not enough Bananas yet)')) + late;
}

function rentLine(s: DayNightState): string {
  const next = dayNight.rentEvery - (s.daysOpen % dayNight.rentEvery);
  if (!s.rentOwed) return `Rent: ${dim(`next due in ${next === 1 ? '1 day' : `${next} days`}`)}`;
  const text = `Rent: ${formatAmount(s.rentOwed)} Bananas due`;
  return s.bananas >= s.rentOwed ? green(text) : text + dim(' (not enough Bananas yet)');
}

export function renderMorning(v: DayNightView, now: number): string {
  const s = v.state;
  const d = officeDate(s, now);
  const lines = [title('GOOD MORNING'), '', bold(`Good morning! It's ${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}.`), ''];
  lines.push('Since your last morning the office typed:');
  lines.push(`  Day shift    ${yellow(formatAmount(s.report.day))} Bananas`);
  lines.push(`  Night shift  ${yellow(formatAmount(s.report.night))} Bananas`, '');
  if (s.owedDays) {
    lines.push(paycheckLine(s));
    lines.push(dim(`  One check for every day since you last signed. Signed today, everyone types 10% faster until tomorrow.`));
    lines.push(dim(`  Each day you're here and they stay unsigned, everyone types 1% slower until you sign. Days you're away don't count.`));
  } else lines.push(`Paychecks: ${dim('all signed')}`);
  lines.push(rentLine(s), '');
  if (v.message) lines.push(yellow(v.message), '');
  lines.push([s.owedDays ? '[w] sign paychecks' : '', s.rentOwed ? '[r] pay rent' : '', '[enter] to the office'].filter(Boolean).map(bold).join('   '));
  return lines.join('\n');
}

export function renderWake(v: DayNightView, now: number): string {
  const s = v.state;
  return [
    title('YOUR MORNING'),
    '',
    'When does your day start? The office keeps its morning there, so it looks like',
    'morning when you get up and night when you go to bed, whatever hours you keep.',
    '',
    `  Your morning:  ${bold(`< ${hourText(s.wakeHour)} >`)}   (the office says ${hourText(dayNight.officeMorning)} then)`,
    `  Office now:    ${timeText(officeDate(s, now))}, ${phaseOf(officeHour(s, now))}`,
    '',
    bold('[left/right] change   [enter] done'),
  ].join('\n');
}

export function renderDayNight(v: DayNightView, now: number): string {
  if (v.screen === 'morning') return renderMorning(v, now);
  if (v.screen === 'wake') return renderWake(v, now);
  return renderOffice(v, now);
}
