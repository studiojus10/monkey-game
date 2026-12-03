import { bank } from './config';
import type { GameState } from './state';

/**
 * The Bank (see bank in config.ts): any currency converts into credits, and
 * credits buy any currency back at a loss. PREPARED ONLY: every trade is
 * refused while state.bankOpen is false, and nothing opens it yet.
 */

/** A currency the bank trades. */
export type BankCurrency = keyof typeof bank.rates;

export const bankCurrencies = Object.keys(bank.rates) as BankCurrency[];

/** How much of a currency the player holds. */
export function holding(state: GameState, c: BankCurrency): number {
  return c === 'bananas' ? state.currency : state[c];
}

function setHolding(state: GameState, c: BankCurrency, n: number): void {
  if (c === 'bananas') state.currency = n;
  else state[c] = n;
}

/** Credits that `amount` of a currency converts into. */
export function creditsFor(c: BankCurrency, amount: number): number {
  return amount / bank.rates[c];
}

/** How much of a currency `credits` buy: buyBack of what made them, the bank's cut. */
export function boughtFor(c: BankCurrency, credits: number): number {
  return credits * bank.rates[c] * bank.buyBack;
}

/** Converts `amount` of a currency into credits. False if the bank is closed, the amount isn't positive or isn't held. */
export function sellToBank(state: GameState, c: BankCurrency, amount: number): boolean {
  if (!state.bankOpen || !(amount > 0) || holding(state, c) < amount) return false;
  setHolding(state, c, holding(state, c) - amount);
  state.credits += creditsFor(c, amount);
  return true;
}

/**
 * Spends `credits` on a currency. Words, Sentences and Lines come in whole
 * units (what doesn't make a whole one isn't spent); Bananas in any amount.
 * False if the bank is closed or the credits aren't there or buy nothing.
 */
export function buyFromBank(state: GameState, c: BankCurrency, credits: number): boolean {
  if (!state.bankOpen || !(credits > 0) || state.credits < credits) return false;
  const units = c === 'bananas' ? boughtFor(c, credits) : Math.floor(boughtFor(c, credits) + 1e-9);
  if (units <= 0) return false;
  state.credits -= c === 'bananas' ? credits : units / (bank.rates[c] * bank.buyBack);
  setHolding(state, c, holding(state, c) + units);
  return true;
}
