/**
 * The dungeon expeditions prototype (Justin's notebook, 2026-12-29, and his
 * answers of 2026-12-31 and 2027-01-01): a separate team of adventurers from
 * the office's Expeditions Department goes into the dungeon. Before a run the
 * player sees three expeditions, harder ones less likely to succeed and worth
 * more, each with its own dangers that some classes, stats and gear handle
 * better. A run plays out room by room over real hours: either by itself with
 * a report at the end, or played along, choosing how the team takes each room.
 * A failed run brings nothing home. The story is a mad lib filled with words
 * the office's typists have just typed.
 *
 * Monkeys have no class until the player gives them one in the Expeditions
 * Department; a class changes a monkey's stats everywhere, typing included.
 *
 * Pure logic: no terminal, file system or timers. Time is epoch ms, since
 * runs follow the real clock. Everything random takes an `rng`. All numbers
 * and story text are placeholders.
 */
import { monkeyNames, monkeyStats } from '../game/config';
import { canBe } from '../game/grammar';
import { readLetter, type Dictionary, type ReadEvent } from '../game/words';

export type Rng = () => number;
export type Stats = Record<string, number>;

/**
 * Classes: data only, so more are easy to add (Justin: "with the intention to
 * add many more"). `stats` is what the class adds to a monkey's stats (in the
 * whole game, not only in the dungeon); `gear` the kind of item it needs to
 * use its skill fully; `skill` what it can do about a danger.
 */
export const classes = [
  { id: 'mage', name: 'Mage', gear: 'wand', skill: 'spell', stats: { wits: 20, focus: 10, stamina: -10 }, text: 'bookish; weak knees' },
  { id: 'rogue', name: 'Rogue', gear: 'dagger', skill: 'sneak', stats: { speed: 20, luck: 10, charm: -10 }, text: 'quick fingers; bad manners' },
  { id: 'accountant', name: 'Accountant', gear: 'calculator', skill: 'audit', stats: { focus: 20, wits: 10, speed: -10 }, text: 'careful; slow' },
  { id: 'janitor', name: 'Janitor', gear: 'mop', skill: 'mop', stats: { stamina: 20, luck: 10, wits: -10 }, text: 'tireless; not a reader' },
];

/** What a class's skill is called, and the stat it works by. */
export const skills: Record<string, { name: string; stat: string }> = {
  spell: { name: 'Cast a spell', stat: 'wits' },
  sneak: { name: 'Sneak past', stat: 'speed' },
  audit: { name: 'Audit it', stat: 'focus' },
  mop: { name: 'Mop it up', stat: 'stamina' },
};

/** Gear kinds: what each class holds. */
export const gearKinds: Record<string, string> = { wand: 'Wand', dagger: 'Dagger', calculator: 'Calculator', mop: 'Mop' };

/** Rarities (same scale as the item plans, 2026-12-15): power multiplier and colour. */
export const rarities = [
  { id: 'normal', name: 'Normal', power: 1, color: 'white' },
  { id: 'magic', name: 'Magic', power: 1.5, color: 'blue' },
  { id: 'rare', name: 'Rare', power: 2, color: 'yellow' },
] as const;
export type Rarity = (typeof rarities)[number]['id'];

/** Dangers a room can hold: the stats that get a team through, and the skills that handle it best. */
export const dangers = [
  { id: 'curse', name: 'Cursed door', stats: { wits: 2, luck: 1 }, counters: ['spell'] },
  { id: 'trap', name: 'Pit trap', stats: { speed: 2, luck: 1 }, counters: ['sneak'] },
  { id: 'ledger', name: 'Riddling ledger', stats: { focus: 2, wits: 1 }, counters: ['audit'] },
  { id: 'slime', name: 'Slime flood', stats: { stamina: 2, focus: 1 }, counters: ['mop'] },
  { id: 'beast', name: 'Sleeping beast', stats: { speed: 1, stamina: 1, charm: 1 }, counters: ['sneak', 'spell'] },
  { id: 'dust', name: 'Dust storm', stats: { stamina: 1, luck: 1 }, counters: ['mop'] },
  { id: 'toll', name: 'Toll keeper', stats: { charm: 2, wits: 1 }, counters: ['audit'] },
];

export const dungeon = {
  teamSize: 3,
  /** Seats in the Expeditions Department. */
  seats: 5,
  /** Office monkeys at the start: this many type, the rest are in Expeditions. */
  startTypists: 4,
  startAdventurers: 3,
  /** A typist's letters per second at a Speed of 50 (the prototype's typists are quick, so words come often). */
  lettersPerSecond: 2,
  /** Typed words the story can draw on, newest last. */
  keepWords: 300,
  minWordLength: 3,
  /** The story prefers typed words this long. */
  storyWordLength: 4,
  /** Seconds the typists have already typed in a new game, so the first story has words. */
  headStart: 600,
  /** Real minutes a room takes. */
  minutesPerRoom: 30,
  /** Wounds a team can take; one more and the run fails. */
  health: 2,
  /** The three expeditions on offer: rooms, how hard each room is, what each room brings. */
  offers: [
    { name: 'Shallow', rooms: 3, strength: 60, gearChance: 0.2, rareOdds: 0.05, magicOdds: 0.25, materials: 2, cosmeticChance: 0.01 },
    { name: 'Deep', rooms: 5, strength: 72, gearChance: 0.3, rareOdds: 0.15, magicOdds: 0.35, materials: 4, cosmeticChance: 0.02 },
    { name: 'Abyssal', rooms: 7, strength: 80, gearChance: 0.45, rareOdds: 0.3, magicOdds: 0.4, materials: 8, cosmeticChance: 0.05 },
  ],
  /** A room's chance = 0.5 + (power - strength) / spread, kept between minChance and maxChance. */
  spread: 80,
  minChance: 0.05,
  maxChance: 0.95,
  /** Power a skill adds against a danger it counters; only half without its class's gear. */
  skillBonus: 20,
  /** Gear's power at Normal: full with the class's own kind, half with another. */
  gearPower: 10,
  /** Going carefully: this much more power, but the room's loot is left behind. */
  carefulBonus: 15,
  materials: ['Scrap', 'Twine', 'Ink'],
  cosmetics: ['Miner helmet', 'Torch hat', 'Cobweb scarf'],
  /** Story text: nonsense placeholders (the story rule), blanks filled from typed words. {N} noun, {V} verb, {J} adjective, {R} adverb. */
  story: {
    depart: ['{team} set off {R} for the {offer} dungeon, with {J} {N} and a {N} that {V}.'],
    enter: ['Room {room}: a {J} {N}, where {N} {V} {R}. A {danger}!', 'Room {room}: the {N} {V} into a {J} {N}. A {danger} waits.', 'Room {room}: {R}, a {J} {N} {V} the {N}. A {danger}.'],
    win: ['{who} {V} the {danger} {R}. It {V} like a {J} {N}.', '{who} and the {J} {N} {V} past. The {danger} is done.'],
    lose: ['The {danger} {V} {who} with a {J} {N}. A wound.', '{who} {V} {R}, but the {danger} {V} back. A wound.'],
    careful: ['{who} tiptoe {R} around the {danger}, leaving the {J} {N} behind.'],
    success: ['{team} come home {R}, carrying {J} {N}.'],
    fail: ['{team} limp home with nothing but a {J} {N}.'],
  },
};

export interface Item {
  kind: string;
  rarity: Rarity;
  name: string;
}

export interface Monkey {
  name: string;
  stats: Stats;
  department: 'typing' | 'expeditions';
  /** No class until the player gives one, in the Expeditions Department. */
  class: string | null;
  gear: Item | null;
  onTeam: boolean;
  /** Letters typed that might still become a word. */
  pending: string;
}

export interface Offer {
  offer: number;
  rooms: string[];
}

export type Approach = { kind: 'skill'; who: number } | { kind: 'push' } | { kind: 'careful' };

export interface Loot {
  items: Item[];
  materials: Record<string, number>;
  cosmetics: string[];
}

export interface Run {
  offer: Offer;
  mode: 'auto' | 'play';
  team: number[];
  /** The next room to take. */
  at: number;
  /** When the team reaches the next room. */
  nextAt: number;
  /** Playing along, at a room: the team waits for the player's choice. */
  waiting: boolean;
  wounds: number;
  loot: Loot;
  log: string[];
  startedAt: number;
  /** Rooms the player chose for. */
  chosen: number;
}

export interface Report {
  offer: string;
  success: boolean;
  /** Rooms the player chose for (the rest the team chose itself). */
  chosen: number;
  rooms: number;
  log: string[];
  loot: Loot;
  at: number;
}

export interface DungeonState {
  monkeys: Monkey[];
  offers: Offer[];
  run: Run | null;
  reports: Report[];
  stash: Item[];
  materials: Record<string, number>;
  cosmetics: string[];
  /** Words the typists finished, newest last. */
  typed: string[];
  /** Epoch ms the typists have typed up to. */
  clock: number;
}

const MINUTE = 60_000;
const pick = <T>(list: readonly T[], rng: Rng): T => list[Math.floor(rng() * list.length) % list.length];

/** A monkey's six stats: monkeyStats.total points over the six, each between min and max. */
export function rollStats(rng: Rng): Stats {
  const { stats, min, max, total } = monkeyStats;
  const out: Stats = Object.fromEntries(stats.map((s) => [s.id, min]));
  let left = total - min * stats.length;
  while (left > 0) {
    const open = stats.filter((s) => out[s.id] < max);
    const s = pick(open, rng);
    const add = Math.min(left, max - out[s.id], 1 + Math.floor(rng() * 10));
    out[s.id] += add;
    left -= add;
  }
  return out;
}

export const classOf = (m: Monkey) => classes.find((c) => c.id === m.class);

/** A monkey's stats with its class (everywhere in the game) and its gear (only in the dungeon: see powerFor). */
export function statsOf(m: Monkey): Stats {
  const c = classOf(m);
  const out: Stats = { ...m.stats };
  if (c) for (const [k, v] of Object.entries(c.stats)) out[k] = Math.max(1, (out[k] ?? 0) + v);
  return out;
}

/** A stat's factor in the office: 1 + perPoint x (stat - middle), as in the main game. */
export const statFactor = (stat: number) => 1 + monkeyStats.perPoint * (stat - monkeyStats.middle);

/** A typist's letters per second: by its Speed, class included (a Rogue types faster, an Accountant slower). */
export const typingRate = (m: Monkey) => dungeon.lettersPerSecond * statFactor(statsOf(m).speed);

export function itemName(kind: string, rarity: Rarity, title?: string): string {
  const r = rarities.find((x) => x.id === rarity)!;
  return `${r.name} ${gearKinds[kind] ?? kind}${title ? ` of the ${title}` : ''}`;
}

export function createDungeon(now: number, rng: Rng = Math.random): DungeonState {
  const names = [...monkeyNames];
  const monkeys: Monkey[] = [];
  for (let i = 0; i < dungeon.startTypists + dungeon.startAdventurers; i++) {
    const name = names.splice(Math.floor(rng() * names.length) % names.length, 1)[0];
    monkeys.push({ name, stats: rollStats(rng), department: i < dungeon.startTypists ? 'typing' : 'expeditions', class: null, gear: null, onTeam: false, pending: '' });
  }
  const s: DungeonState = {
    monkeys,
    offers: [],
    run: null,
    reports: [],
    stash: Object.keys(gearKinds).map((kind) => ({ kind, rarity: 'normal' as Rarity, name: itemName(kind, 'normal') })),
    materials: {},
    cosmetics: [],
    typed: [],
    clock: now,
  };
  s.offers = makeOffers(rng);
  return s;
}

/** A new game's typists have typed for headStart seconds already. */
export const giveHeadStart = (s: DungeonState, dict: Dictionary, rng: Rng = Math.random) => typeFor(s, dict, dungeon.headStart, rng);

/** Three expeditions, one of each difficulty, each with random dangers (one per room). */
export function makeOffers(rng: Rng): Offer[] {
  return dungeon.offers.map((o, i) => ({ offer: i, rooms: Array.from({ length: o.rooms }, () => pick(dangers, rng).id) }));
}

export const dangerOf = (id: string) => dangers.find((d) => d.id === id)!;
export const adventurers = (s: DungeonState) => s.monkeys.filter((m) => m.department === 'expeditions');
export const team = (s: DungeonState) => s.monkeys.filter((m) => m.department === 'expeditions' && m.onTeam);
const onRun = (s: DungeonState, m: Monkey) => !!s.run && s.run.team.includes(s.monkeys.indexOf(m));

/** Moves a monkey between Typing and the Expeditions Department (not while it's away on a run). */
export function moveMonkey(s: DungeonState, i: number): boolean {
  const m = s.monkeys[i];
  if (!m || onRun(s, m)) return false;
  if (m.department === 'typing') {
    if (adventurers(s).length >= dungeon.seats) return false;
    m.department = 'expeditions';
  } else {
    m.department = 'typing';
    m.onTeam = false;
  }
  return true;
}

/** Gives a monkey in the Expeditions Department the next class (none, then each class in turn). Its class stays if it moves back to Typing. */
export function cycleClass(s: DungeonState, i: number): boolean {
  const m = s.monkeys[i];
  if (!m || m.department !== 'expeditions' || onRun(s, m)) return false;
  const at = classes.findIndex((c) => c.id === m.class);
  m.class = at + 1 < classes.length ? classes[at + 1].id : null;
  if (!m.class) m.onTeam = false;
  return true;
}

/** Puts an adventurer on the next run's team or takes it off (a team member needs a class). */
export function toggleTeam(s: DungeonState, i: number): boolean {
  const m = s.monkeys[i];
  if (!m || m.department !== 'expeditions' || onRun(s, m)) return false;
  if (m.onTeam) m.onTeam = false;
  else {
    if (!m.class || team(s).length >= dungeon.teamSize) return false;
    m.onTeam = true;
  }
  return true;
}

/** Hands a monkey the next item of the stash, by kind then rarity (after the last, empty-handed), putting back what it held. */
export function cycleGear(s: DungeonState, i: number): boolean {
  const m = s.monkeys[i];
  if (!m || m.department !== 'expeditions' || onRun(s, m)) return false;
  const old = m.gear;
  m.gear = null;
  const mine = old ? itemOrder(old) : -1;
  let best = -1;
  s.stash.forEach((it, k) => {
    if (itemOrder(it) > mine && (best < 0 || itemOrder(it) < itemOrder(s.stash[best]))) best = k;
  });
  if (best >= 0) m.gear = s.stash.splice(best, 1)[0];
  if (old) s.stash.push(old);
  return true;
}

const itemOrder = (it: Item) => Object.keys(gearKinds).indexOf(it.kind) * 10 + rarities.findIndex((r) => r.id === it.rarity);

/** An item's power: gearPower x rarity, halved when it isn't the holder's class's kind. */
export function gearPowerFor(m: Monkey): number {
  if (!m.gear) return 0;
  const r = rarities.find((x) => x.id === m.gear!.rarity)!.power;
  return dungeon.gearPower * r * (classOf(m)?.gear === m.gear.kind ? 1 : 0.5);
}

/** A monkey's power against a danger: its stats weighted by the danger's, plus its gear. */
export function powerFor(m: Monkey, dangerId: string): number {
  const d = dangerOf(dangerId);
  const st = statsOf(m);
  let sum = 0;
  let weight = 0;
  for (const [k, w] of Object.entries(d.stats)) {
    sum += (st[k] ?? 0) * w;
    weight += w;
  }
  return sum / weight + gearPowerFor(m);
}

/** Whether a monkey's class skill counters a danger. */
export const counters = (m: Monkey, dangerId: string) => !!classOf(m) && dangerOf(dangerId).counters.includes(classOf(m)!.skill);

/** The power an approach brings to a room. */
export function approachPower(s: DungeonState, members: number[], dangerId: string, a: Approach): number {
  const ms = members.map((i) => s.monkeys[i]);
  const avg = ms.reduce((t, m) => t + powerFor(m, dangerId), 0) / Math.max(1, ms.length);
  if (a.kind === 'push') return avg;
  if (a.kind === 'careful') return avg + dungeon.carefulBonus;
  const m = s.monkeys[a.who];
  const c = classOf(m)!;
  const skillStat = statsOf(m)[skills[c.skill].stat] ?? 0;
  const bonus = dungeon.skillBonus * (m.gear?.kind === c.gear ? 1 : 0.5);
  return (powerFor(m, dangerId) + skillStat) / 2 + gearPowerFor(m) / 2 + bonus;
}

export function chanceFor(strength: number, power: number): number {
  return Math.min(dungeon.maxChance, Math.max(dungeon.minChance, 0.5 + (power - strength) / dungeon.spread));
}

/** The ways the team can take a room: each member whose skill counters it, pushing through, or going carefully. */
export function approaches(s: DungeonState, members: number[], dangerId: string): Approach[] {
  const out: Approach[] = members.filter((i) => counters(s.monkeys[i], dangerId)).map((who) => ({ kind: 'skill', who }));
  out.push({ kind: 'push' }, { kind: 'careful' });
  return out;
}

export function approachName(s: DungeonState, a: Approach): string {
  if (a.kind === 'push') return 'Push through together';
  if (a.kind === 'careful') return 'Go carefully (leave the loot)';
  const m = s.monkeys[a.who];
  return `${m.name}: ${skills[classOf(m)!.skill].name}`;
}

/**
 * What the team picks by itself: the first member whose skill counters the
 * danger, else pushing through. It never picks the strongest member or goes
 * carefully, so playing along does somewhat better (Justin: everything runs
 * by itself, worse than by hand).
 */
export function autoApproach(s: DungeonState, members: number[], dangerId: string): Approach {
  return approaches(s, members, dangerId)[0];
}

/** The chance of getting through a room with an approach. */
export function roomChance(s: DungeonState, run: Pick<Run, 'offer' | 'team'>, dangerId: string, a: Approach): number {
  return chanceFor(dungeon.offers[run.offer.offer].strength, approachPower(s, run.team, dangerId, a));
}

/** The chance a team, choosing by itself, comes home with the loot: played out `trials` times. */
export function estimateSuccess(s: DungeonState, offer: Offer, members: number[], trials = 300): number {
  if (!members.length) return 0;
  let seed = 12345;
  const rng = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  let wins = 0;
  for (let t = 0; t < trials; t++) {
    let wounds = 0;
    for (const d of offer.rooms) {
      const ch = roomChance(s, { offer, team: members }, d, autoApproach(s, members, d));
      if (rng() >= ch) wounds++;
      if (wounds > dungeon.health) break;
    }
    if (wounds <= dungeon.health) wins++;
  }
  return wins / trials;
}

/** Fills a story line's blanks: {N} {V} {J} {R} with the newest typed words of that part of speech (none used twice), the rest from `vars`. */
export function madLib(template: string, typed: readonly string[], vars: Record<string, string>, used = new Set<string>()): string {
  const text = template.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (key in vars) return vars[key];
    if (!'NVJR'.includes(key) || key.length !== 1) return '____';
    // the newest word of that part of speech, preferring longer ones (monkeys spell mostly short words)
    for (const min of [dungeon.storyWordLength, 0])
      for (let i = typed.length - 1; i >= 0; i--) {
        const w = typed[i];
        if (w.length >= min && !used.has(w) && canBe(w, key)) {
          used.add(w);
          return w.toLowerCase();
        }
      }
    return '____';
  });
  return text.replace(/(^|[.!?] )([a-z])/g, (_, before: string, c: string) => before + c.toUpperCase());
}

const teamName = (s: DungeonState, members: number[]) => {
  const names = members.map((i) => s.monkeys[i].name);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? 'nobody';
};

/** Sends the team on offer `i`: automatically (a report at the end) or played along. */
export function startRun(s: DungeonState, i: number, mode: 'auto' | 'play', now: number, rng: Rng = Math.random): boolean {
  const offer = s.offers[i];
  const members = s.monkeys.map((m, k) => (m.department === 'expeditions' && m.onTeam ? k : -1)).filter((k) => k >= 0);
  if (s.run || !offer || !members.length) return false;
  s.run = { offer, mode, team: members, at: 0, nextAt: now + dungeon.minutesPerRoom * MINUTE, waiting: false, wounds: 0, loot: { items: [], materials: {}, cosmetics: [] }, log: [], startedAt: now, chosen: 0 };
  s.run.log.push(madLib(pick(dungeon.story.depart, rng), s.typed, { team: teamName(s, members), offer: dungeon.offers[offer.offer].name }));
  return true;
}

/** The room the team is at (or heading to). */
export const currentDanger = (run: Run) => run.offer.rooms[run.at];

/** Takes the next room with an approach: a roll, a story line, loot or a wound. */
export function takeRoom(s: DungeonState, a: Approach, now: number, rng: Rng = Math.random, byPlayer = true): boolean {
  const run = s.run;
  if (!run || run.at >= run.offer.rooms.length) return false;
  if (!approaches(s, run.team, currentDanger(run)).some((x) => JSON.stringify(x) === JSON.stringify(a))) return false;
  const d = currentDanger(run);
  const used = new Set<string>();
  const vars = { room: String(run.at + 1), danger: dangerOf(d).name.toLowerCase(), team: teamName(s, run.team), who: a.kind === 'skill' ? s.monkeys[a.who].name : teamName(s, run.team) };
  run.log.push(madLib(pick(dungeon.story.enter, rng), s.typed, vars, used));
  const chance = roomChance(s, run, d, a);
  const pct = `(${approachName(s, a)}, ${Math.round(chance * 100)}%)`;
  if (rng() < chance) {
    if (a.kind === 'careful') run.log.push(`${madLib(pick(dungeon.story.careful, rng), s.typed, vars, used)} ${pct}`);
    else {
      run.log.push(`${madLib(pick(dungeon.story.win, rng), s.typed, vars, used)} ${pct}`);
      roomLoot(s, run, rng, used);
    }
  } else {
    run.wounds++;
    run.log.push(`${madLib(pick(dungeon.story.lose, rng), s.typed, vars, used)} ${pct}`);
  }
  if (byPlayer) run.chosen++;
  run.at++;
  run.waiting = false;
  run.nextAt = now + dungeon.minutesPerRoom * MINUTE;
  if (run.wounds > dungeon.health || run.at >= run.offer.rooms.length) finishRun(s, now, rng);
  return true;
}

function roomLoot(s: DungeonState, run: Run, rng: Rng, used: Set<string>) {
  const o = dungeon.offers[run.offer.offer];
  const mat = pick(dungeon.materials, rng);
  run.loot.materials[mat] = (run.loot.materials[mat] ?? 0) + o.materials;
  if (rng() < o.gearChance) {
    const r = rng();
    const rarity: Rarity = r < o.rareOdds ? 'rare' : r < o.rareOdds + o.magicOdds ? 'magic' : 'normal';
    const kind = pick(Object.keys(gearKinds), rng);
    const title = rarity === 'rare' ? madLib('{J} {N}', s.typed, {}, used).toLowerCase() : undefined;
    run.loot.items.push({ kind, rarity, name: itemName(kind, rarity, title && !title.includes('_') ? title.replace(/\b\w/g, (c) => c.toUpperCase()) : undefined) });
  }
}

/** The run ends: loot home if the team made it (nothing if not), a report, new offers. */
export function finishRun(s: DungeonState, now: number, rng: Rng = Math.random): void {
  const run = s.run;
  if (!run) return;
  const success = run.wounds <= dungeon.health;
  const vars = { team: teamName(s, run.team) };
  if (success) {
    if (rng() < dungeon.offers[run.offer.offer].cosmeticChance) run.loot.cosmetics.push(pick(dungeon.cosmetics, rng));
    s.stash.push(...run.loot.items);
    for (const [k, v] of Object.entries(run.loot.materials)) s.materials[k] = (s.materials[k] ?? 0) + v;
    s.cosmetics.push(...run.loot.cosmetics);
    run.log.push(madLib(pick(dungeon.story.success, rng), s.typed, vars));
  } else run.log.push(madLib(pick(dungeon.story.fail, rng), s.typed, vars));
  const loot = success ? run.loot : { items: [], materials: {}, cosmetics: [] };
  s.reports.unshift({ offer: dungeon.offers[run.offer.offer].name, success, chosen: run.chosen, rooms: run.at, log: run.log, loot, at: now });
  s.reports.splice(20);
  s.run = null;
  s.offers = makeOffers(rng);
}

/** Hands a played-along run back to the team (or takes it over): from the next room on. */
export function setRunMode(s: DungeonState, mode: 'auto' | 'play', now: number): boolean {
  if (!s.run || s.run.mode === mode) return false;
  s.run.mode = mode;
  if (mode === 'auto' && s.run.waiting) {
    s.run.waiting = false;
    s.run.nextAt = now;
  }
  return true;
}

/** Each typist types random letters; finished words (minWordLength and up) join `typed` for the story. */
export function typeFor(s: DungeonState, dict: Dictionary, seconds: number, rng: Rng = Math.random): void {
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  for (const m of s.monkeys) {
    if (m.department !== 'typing') continue;
    // only the latest letters matter for the story: at most enough for keepWords words
    const n = Math.min(Math.floor(seconds * typingRate(m) + rng()), 5000);
    const out: ReadEvent[] = [];
    for (let k = 0; k < n; k++) m.pending = readLetter(dict, m.pending, pick(letters, rng), out);
    for (const e of out) if (e.kind === 'word' && e.text.length >= dungeon.minWordLength && !/^(.)\1*$/.test(e.text)) s.typed.push(e.text);
  }
  s.typed.splice(0, Math.max(0, s.typed.length - dungeon.keepWords));
}

/** Moves the clock to `now`: the typists type, and a run reaches its rooms (an automatic one takes them; a played-along one waits for the player). */
export function advance(s: DungeonState, now: number, dict: Dictionary | null, rng: Rng = Math.random): void {
  if (now <= s.clock) return;
  if (dict) typeFor(s, dict, (now - s.clock) / 1000, rng);
  s.clock = now;
  let guard = 0;
  while (s.run && !s.run.waiting && now >= s.run.nextAt && guard++ < 100) {
    const run = s.run;
    if (run.mode === 'play') run.waiting = true;
    else takeRoom(s, autoApproach(s, run.team, currentDanger(run)), run.nextAt, rng, false);
  }
}

/** A saved state, or a new one; missing fields get defaults. */
export function loadDungeon(data: unknown, now: number, rng: Rng = Math.random): DungeonState {
  const fresh = createDungeon(now, rng);
  if (!data || typeof data !== 'object') return fresh;
  const d = data as Partial<DungeonState>;
  if (!Array.isArray(d.monkeys) || !d.monkeys.length) return fresh;
  return { ...fresh, ...d, offers: Array.isArray(d.offers) && d.offers.length === 3 ? d.offers : fresh.offers };
}
