/**
 * The real-time day and night prototype (Justin, 2027-01-01): the office
 * clock follows the player's own day, with no production downtime from the
 * start. Pure logic: no terminal, file system or timers. Time is epoch ms
 * because the clock is the player's real one.
 *
 * Settled by Justin: no downtime ever; wages are daily, signed when the
 * player first logs in for the day; rent is weekly; Accounting can automate
 * both later. Open to change (proposed, not confirmed): the first monkey
 * works around the clock, shifts only add bonuses and a default schedule runs
 * itself, the player sets their own morning, missed days roll into one check.
 */
import { dayKey } from './daily';

export type Shift = 'any' | 'day' | 'night';
export type Chronotype = 'early' | 'steady' | 'owl';

/** Balance and text: all placeholders. */
export const dayNight = {
  /** The office's morning: a player who sets their morning to 2 PM sees 8 AM at the office at 2 PM. */
  officeMorning: 8,
  /** When a new day (and its paychecks) starts, in office hours: reuses the daily minigames' 4 AM. */
  dayStartHour: 4,
  /** The day shift's hours; the night shift is the rest. */
  dayShift: { start: 8, end: 20 },
  /** Shifts show up once there are this many monkeys; before that the first one works around the clock. */
  shiftsAt: 2,
  /** Bananas a second for a monkey working around the clock. */
  baseRate: 1,
  /** A monkey on a shift works half the day, rested, at this much its around-the-clock speed: x2 makes a shift break even. */
  shiftFactor: 2,
  /** A shift that suits the monkey (early bird on days, night owl on nights) and one that doesn't. */
  fitBonus: 0.25,
  misfit: -0.1,
  /** Each day checks go unsigned while the player is around cuts work speed this much (Justin, 2027-01-01). */
  latePenalty: 0.01,
  /** Signing today's paychecks cheers the office up for the rest of the day. */
  paydayBoost: 0.1,
  /** A monkey's wage for a day, in Bananas. */
  wage: 8_000,
  /** Rent, due every 7 days the office is open. */
  rent: 30_000,
  rentEvery: 7,
  hireBase: 500,
  hireGrowth: 4,
  chronotypes: {
    early: { name: 'Early bird', suits: 'day' as Shift },
    steady: { name: 'Steady', suits: 'any' as Shift },
    owl: { name: 'Night owl', suits: 'night' as Shift },
  },
  names: ['Bonzo', 'Mabel', 'Chester', 'Pip', 'Dolores', 'Hugo', 'Tilly', 'Rufus', 'Marge', 'Otto', 'Winnie', 'Basil'],
  /** Parts of the office day, by the office hour they start at. */
  phases: [
    [0, 'Night'],
    [5, 'Dawn'],
    [8, 'Morning'],
    [12, 'Afternoon'],
    [17, 'Evening'],
    [21, 'Night'],
  ] as [number, string][],
};

export interface ProtoMonkey {
  name: string;
  chronotype: Chronotype;
  shift: Shift;
}

export interface DayNightState {
  bananas: number;
  monkeys: ProtoMonkey[];
  /** The player's own morning, in local hours (whole hours). */
  wakeHour: number;
  /** The default schedule: shifts set by themselves, ignoring who suits which. */
  autoSchedule: boolean;
  /** Epoch ms the office has been simulated up to. */
  clock: number;
  /** The office day the clock is in, and the one the player last had a morning for. */
  day: string;
  morningSeen: string;
  /** Days the office has been open (rent is due every rentEvery of them). */
  daysOpen: number;
  /** Paychecks not signed yet: one check for every day missed. */
  wagesOwed: number;
  owedDays: number;
  rentOwed: number;
  /** The day paychecks were last signed on (that day gets the payday boost). */
  paidDay: string;
  /** Bananas typed since the last morning, by shift. */
  report: { day: number; night: number };
  /** The last office day the game was open (a day away doesn't count against unsigned checks). */
  onlineDay: string;
  /** Days checks were left unsigned while the player was around: -1% work speed each until signed. */
  lateDays: number;
}

const HOUR = 3_600_000;

/** How far the office clock runs behind the player's local clock. */
const officeShift = (s: DayNightState) => (s.wakeHour - dayNight.officeMorning) * HOUR;

/** The office's date and time for an epoch ms: local time, moved so the player's morning is the office's. */
export const officeDate = (s: DayNightState, ms: number) => new Date(ms - officeShift(s));

/** The office hour, with minutes as a fraction. */
export function officeHour(s: DayNightState, ms: number): number {
  const d = officeDate(s, ms);
  return d.getHours() + d.getMinutes() / 60;
}

/** The office day `ms` falls in (starting at dayStartHour office time). */
export const officeDay = (s: DayNightState, ms: number) => dayKey(ms - officeShift(s), dayNight.dayStartHour);

export const isDayHour = (hour: number) => hour >= dayNight.dayShift.start && hour < dayNight.dayShift.end;

export function phaseOf(hour: number): string {
  let name = dayNight.phases[0][1];
  for (const [h, n] of dayNight.phases) if (hour >= h) name = n;
  return name;
}

export function createDayNight(now: number, rng: () => number = Math.random): DayNightState {
  const s: DayNightState = {
    bananas: 0,
    monkeys: [],
    wakeHour: dayNight.officeMorning,
    autoSchedule: true,
    clock: now,
    day: '',
    morningSeen: '',
    daysOpen: 0,
    wagesOwed: 0,
    owedDays: 0,
    rentOwed: 0,
    paidDay: '',
    report: { day: 0, night: 0 },
    onlineDay: '',
    lateDays: 0,
  };
  s.day = officeDay(s, now);
  s.onlineDay = s.day;
  s.morningSeen = s.day; // the first day starts with the office, nothing to sign yet
  addMonkey(s, rng);
  return s;
}

export const shiftsOpen = (s: DayNightState) => s.monkeys.length >= dayNight.shiftsAt;

/** How well a shift suits a monkey: the bonus or cut on its speed. */
export function shiftFit(m: ProtoMonkey, shift: Shift): number {
  const suits = dayNight.chronotypes[m.chronotype].suits;
  if (shift === 'any' || suits === 'any') return 0;
  return suits === shift ? dayNight.fitBonus : dayNight.misfit;
}

/** A monkey's Bananas a second at an office hour: nothing off shift, nobody ever idle overall. */
export function monkeyRate(m: ProtoMonkey, hour: number, paid: boolean): number {
  let r = dayNight.baseRate;
  if (m.shift !== 'any') {
    if ((m.shift === 'day') !== isDayHour(hour)) return 0;
    r *= dayNight.shiftFactor * (1 + shiftFit(m, m.shift));
  }
  return paid ? r * (1 + dayNight.paydayBoost) : r;
}

/** The late-paycheck cut on everyone's speed: 1% a day, never below nothing. */
export const lateFactor = (s: DayNightState) => Math.max(0, 1 - s.lateDays * dayNight.latePenalty);

/**
 * The game is open now. Called by the front end as the clock runs, after
 * advance(): only a day the game was open on can count as a late day.
 */
export function markOnline(s: DayNightState, ms: number): void {
  s.onlineDay = officeDay(s, ms);
}

export const isPaid = (s: DayNightState, ms: number) => s.paidDay === officeDay(s, ms);

export function officeRate(s: DayNightState, ms: number): number {
  const hour = officeHour(s, ms);
  const paid = isPaid(s, ms);
  return s.monkeys.reduce((sum, m) => sum + monkeyRate(m, hour, paid), 0) * lateFactor(s);
}

/** Whether both shifts have someone: a monkey around the clock covers both. */
export function covered(monkeys: ProtoMonkey[]): boolean {
  const has = (shift: Shift) => monkeys.some((m) => m.shift === shift);
  return has('any') || (has('day') && has('night'));
}

/** The default schedule: hire order alternates days and nights, whoever suits what (suboptimal on purpose). */
export function autoSchedule(s: DayNightState): void {
  s.monkeys.forEach((m, i) => (m.shift = shiftsOpen(s) ? (i % 2 === 0 ? 'day' : 'night') : 'any'));
}

/** The next shift for a monkey, skipping any that would leave a shift with nobody. Takes the schedule off auto. */
export function cycleShift(s: DayNightState, index: number): boolean {
  const m = s.monkeys[index];
  if (!m || !shiftsOpen(s)) return false;
  const order: Shift[] = ['any', 'day', 'night'];
  const was = m.shift;
  for (let step = 1; step < order.length; step++) {
    m.shift = order[(order.indexOf(was) + step) % order.length];
    if (covered(s.monkeys)) {
      s.autoSchedule = false;
      return true;
    }
  }
  m.shift = was;
  return false;
}

export function setAuto(s: DayNightState, on: boolean): void {
  s.autoSchedule = on;
  if (on) autoSchedule(s);
}

export const hireCost = (s: DayNightState) => Math.round(dayNight.hireBase * dayNight.hireGrowth ** (s.monkeys.length - 1));

function addMonkey(s: DayNightState, rng: () => number): void {
  const types: Chronotype[] = ['early', 'steady', 'owl'];
  const name = dayNight.names[s.monkeys.length % dayNight.names.length];
  s.monkeys.push({ name, chronotype: types[Math.floor(rng() * types.length)], shift: 'any' });
  if (s.autoSchedule) autoSchedule(s);
}

export function hireMonkey(s: DayNightState, rng: () => number = Math.random): boolean {
  const cost = hireCost(s);
  if (s.bananas < cost) return false;
  s.bananas -= cost;
  addMonkey(s, rng);
  return true;
}

/** A new office day: yesterday's paychecks join the ones waiting, and rent every week. */
function newDay(s: DayNightState, day: string): void {
  // The day that just ended counts as late if checks were waiting and the player had the game open that day.
  if (s.owedDays > 0 && s.onlineDay === s.day) s.lateDays += 1;
  s.day = day;
  s.daysOpen += 1;
  s.wagesOwed += s.monkeys.length * dayNight.wage;
  s.owedDays += 1;
  if (s.daysOpen % dayNight.rentEvery === 0) s.rentOwed += dayNight.rent;
}

/** Runs the office from its clock up to `to`, an hour at a time (the rate only changes on the hour or at a new day). */
export function advance(s: DayNightState, to: number): void {
  let t = s.clock;
  while (t < to) {
    const next = Math.min(to, Math.floor(t / HOUR) * HOUR + HOUR);
    const earned = officeRate(s, t) * ((next - t) / 1000);
    s.bananas += earned;
    s.report[isDayHour(officeHour(s, t)) ? 'day' : 'night'] += earned;
    t = next;
    const day = officeDay(s, t);
    if (day > s.day) newDay(s, day); // YYYY-MM-DD: later days sort later
  }
  s.clock = Math.max(s.clock, to);
}

/** The player's first visit on a new office day gets a morning: the report, paychecks, rent. */
export const needsMorning = (s: DayNightState) => s.morningSeen !== s.day;

export function finishMorning(s: DayNightState): void {
  s.morningSeen = s.day;
  s.report = { day: 0, night: 0 };
}

/** Signs every check waiting (missed days in one go); on the day it's signed the office gets the payday boost. */
export function signPaychecks(s: DayNightState): boolean {
  if (s.owedDays === 0 || s.bananas < s.wagesOwed) return false;
  s.bananas -= s.wagesOwed;
  s.wagesOwed = 0;
  s.owedDays = 0;
  s.lateDays = 0;
  s.paidDay = s.day;
  return true;
}

export function payRent(s: DayNightState): boolean {
  if (s.rentOwed === 0 || s.bananas < s.rentOwed) return false;
  s.bananas -= s.rentOwed;
  s.rentOwed = 0;
  return true;
}

/** Sets the player's morning (whole local hours). The office day can change with it, with no bananas lost or doubled. */
export function setWakeHour(s: DayNightState, hour: number): void {
  s.wakeHour = ((Math.round(hour) % 24) + 24) % 24;
  // Moving the clock back could put the office in yesterday: keep the day it had.
  const day = officeDay(s, s.clock);
  if (day > s.day) newDay(s, day);
}

/** Who is at their desk at an office hour. */
export const atWork = (m: ProtoMonkey, hour: number) => m.shift === 'any' || (m.shift === 'day') === isDayHour(hour);

/** Epoch ms of the next office hour `hour` after `ms` (for the clock's jump keys). */
export function nextOfficeHour(s: DayNightState, ms: number, hour: number): number {
  const d = officeDate(s, ms);
  d.setHours(hour, 0, 0, 0);
  if (d.getTime() <= ms - officeShift(s)) d.setDate(d.getDate() + 1);
  return d.getTime() + officeShift(s);
}

/** A loaded save, with anything missing or broken replaced. */
export function loadDayNight(data: unknown, now: number): DayNightState {
  const fresh = createDayNight(now);
  if (!data || typeof data !== 'object') return fresh;
  const d = data as Partial<DayNightState>;
  const num = (v: unknown, f: number) => (typeof v === 'number' && Number.isFinite(v) ? v : f);
  const str = (v: unknown, f: string) => (typeof v === 'string' ? v : f);
  const monkeys = Array.isArray(d.monkeys)
    ? d.monkeys.filter((m) => m && typeof m.name === 'string' && m.chronotype in dayNight.chronotypes && ['any', 'day', 'night'].includes(m.shift))
    : [];
  return {
    bananas: num(d.bananas, 0),
    monkeys: monkeys.length ? monkeys : fresh.monkeys,
    wakeHour: num(d.wakeHour, fresh.wakeHour),
    autoSchedule: typeof d.autoSchedule === 'boolean' ? d.autoSchedule : true,
    clock: num(d.clock, now),
    day: str(d.day, fresh.day),
    morningSeen: str(d.morningSeen, fresh.morningSeen),
    daysOpen: num(d.daysOpen, 0),
    wagesOwed: num(d.wagesOwed, 0),
    owedDays: num(d.owedDays, 0),
    rentOwed: num(d.rentOwed, 0),
    paidDay: str(d.paidDay, ''),
    report: { day: num(d.report?.day, 0), night: num(d.report?.night, 0) },
    onlineDay: str(d.onlineDay, ''),
    lateDays: num(d.lateDays, 0),
  };
}
