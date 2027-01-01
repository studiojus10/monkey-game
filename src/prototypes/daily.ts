/**
 * Daily minigames, shared by every minigame prototype (Justin, 2027-01-01):
 * one play per day PER GAME, and a score that maps to a reward tier. Pure
 * logic: no terminal, file system or timers, so the main game can take it
 * over later. Time is epoch ms here because the limit follows the player's
 * real calendar.
 */

/** When a new day starts, in the player's local hours: 4 AM, so a late-night session still counts as the same day. */
export const DAY_START_HOUR = 4;

/** Which day each minigame was last played on, by game id. */
export interface DailyRecord {
  played: Record<string, string>;
}

export const emptyDailyRecord = (): DailyRecord => ({ played: {} });

const pad = (n: number) => String(n).padStart(2, '0');

/** The local day `now` falls in, as YYYY-MM-DD, with days starting at `dayStartHour`. */
export function dayKey(now: number, dayStartHour = DAY_START_HOUR): string {
  const d = new Date(now - dayStartHour * 3_600_000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Whether `game` can still be played today. */
export function canPlayToday(record: DailyRecord, game: string, now: number, dayStartHour = DAY_START_HOUR): boolean {
  return record.played[game] !== dayKey(now, dayStartHour);
}

/** Marks `game` as played today. */
export function markPlayed(record: DailyRecord, game: string, now: number, dayStartHour = DAY_START_HOUR): void {
  record.played[game] = dayKey(now, dayStartHour);
}

/** Forgets today's play of `game`, so it can be played again (a testing tool). */
export function clearPlayed(record: DailyRecord, game: string): void {
  delete record.played[game];
}

/** Epoch ms of the next day start after `now`. */
export function nextReset(now: number, dayStartHour = DAY_START_HOUR): number {
  const d = new Date(now);
  d.setHours(dayStartHour, 0, 0, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}

/** A reward tier: reached with a score of at least `min`. */
export interface RewardTier<R> {
  min: number;
  grade: string;
  reward: R;
}

/** The best tier a score reaches (tiers in any order; the lowest tier if none is reached). */
export function tierFor<R>(score: number, tiers: RewardTier<R>[]): RewardTier<R> {
  const sorted = [...tiers].sort((a, b) => a.min - b.min);
  let best = sorted[0];
  for (const t of sorted) if (score >= t.min) best = t;
  return best;
}

/**
 * A day nobody played: a monkey takes the test instead and scores around
 * `autoScore` (Justin: everything interactive also runs by itself, worse than
 * playing by hand; skipping must not feel like a punishment).
 */
export function autoScore(base: number, rng: () => number = Math.random): number {
  return base * (0.9 + 0.2 * rng());
}
