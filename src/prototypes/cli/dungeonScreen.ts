/**
 * The dungeon expeditions prototype's screens: pure (state in, string out), so
 * they can be tested. ASCII plus ANSI codes only.
 */
import { monkeyStats } from '../../game/config';
import { blue, bold, dim, green, highlight, inverse, plainText, red, yellow } from '../../cli/style';
import { overlay } from '../../cli/hiring';
import { formatNumber } from '../../format';
import { adventurers, approachName, approaches, canPlayRoom, classOf, classes, counters, currentDanger, dangerOf, dungeon, estimateSuccess, roomChance, roomsDone, runLength, statsOf, team, teamIndexes, typingRate, type Approach, type DungeonState, type Item, type Loot, type Monkey } from '../dungeon';

export interface DungeonView {
  screen: 'office' | 'board' | 'run' | 'reports' | 'stash';
  state: DungeonState;
  /** Row of the office menu: monkeys in officeOrder, then officeActions. */
  cursor: number;
  offerCursor: number;
  /** Row of a joined run's menu: its approaches, then leaving. */
  runCursor: number;
  /** A popup menu over the screen, or a yes/no question (confirm). */
  popup?: Popup;
  reportAt: number;
  /** The clock's speed: 1 = real time (a testing tool). */
  speed: number;
  message?: string;
}

/**
 * A popup: rows picked with the arrows and return, esc to close (Justin,
 * 2027-01-01: menus on the arrow keys and return/escape, not a key per
 * choice). A confirm popup is a yes/no question: return yes, esc no.
 */
export interface Popup {
  id: string;
  title: string;
  rows: string[];
  cursor: number;
  /** Which monkey or room it's about. */
  data?: number;
  confirm?: boolean;
  /** Lines under the title. */
  note?: string[];
}

export interface MenuItem {
  id: string;
  label: string;
}

/** The menu keys, the same on every screen. */
export const menuKeys = (back = 'back') => dim(`[up/down] choose   [return] select   [esc] ${back}`);

const pad = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s + ' '.repeat(n - s.length));

function title(what: string): string {
  return bold(inverse(` DUNGEON EXPEDITIONS${what ? ` > ${what}` : ''} `)) + dim('   prototype: nothing here touches your saved game');
}

/** Monkeys as the office screen lists them: Typing, then the Expeditions Department. */
export function officeOrder(s: DungeonState): number[] {
  const idx = s.monkeys.map((_, i) => i);
  return [...idx.filter((i) => s.monkeys[i].department === 'typing'), ...idx.filter((i) => s.monkeys[i].department === 'expeditions')];
}

/** The office menu's rows under the monkeys. */
export function officeActions(v: DungeonView): MenuItem[] {
  const s = v.state;
  return [
    s.run ? { id: 'run', label: 'See the team in the dungeon' } : { id: 'board', label: 'Pick an expedition' },
    { id: 'reports', label: `Read reports (${s.reports.length})` },
    { id: 'stash', label: 'Stash' },
    { id: 'speed', label: `Testing: clock ${v.speed === 1 ? 'at real time (select to speed up)' : `x${v.speed} (select to change)`}` },
    ...(s.run ? [{ id: 'jump', label: 'Testing: skip ahead (to the next room, or home)' }] : []),
    { id: 'quit', label: 'Quit' },
  ];
}

/** What can be done with a monkey: the popup its row opens. */
export function monkeyMenu(s: DungeonState, i: number): MenuItem[] {
  const m = s.monkeys[i];
  if (s.run?.team.includes(i)) return [];
  if (m.department === 'typing') return [{ id: 'move', label: 'Move to the Expeditions Department' }];
  return [
    { id: 'class', label: `Class: ${classOf(m)?.name ?? 'none'}` },
    { id: 'team', label: m.onTeam ? 'Take off the team' : 'Put on the team' },
    { id: 'gear', label: `Gear: ${m.gear?.name ?? 'empty-handed'}` },
    { id: 'move', label: 'Move back to Typing' },
  ];
}

/** The class popup's rows: none, then each class with what it does. */
export const classRows = () => ['No class', ...classes.map((c) => `${pad(c.name, 11)}${dim(`${Object.entries(c.stats).map(([k, n]) => `${n > 0 ? '+' : ''}${n} ${monkeyStats.stats.find((x) => x.id === k)!.short}`).join(' ')}, ${c.gear}`)}`)];

/** The gear popup's rows: empty-handed, then the stash. */
export const gearRows = (s: DungeonState) => ['Empty-handed', ...s.stash.map((it) => itemText(it))];

/** A joined run's choices for the room it's at: each approach with its chance. */
export function runChoices(s: DungeonState): { approach: Approach; label: string }[] {
  const run = s.run;
  if (!run || !canPlayRoom(s)) return [];
  const d = currentDanger(run);
  return approaches(s, run.team, d).map((a) => ({ approach: a, label: `${pad(approachName(s, a), 36)}${chanceColor(roomChance(s, run, d, a))}` }));
}

/** Draws a popup as a box. */
export function popupBox(p: Popup): string[] {
  const foot = p.confirm ? '[return] yes   [esc] no' : '[up/down] choose   [return] select   [esc] back';
  const body = [...(p.note ?? [])];
  const width = Math.max(plainText(p.title).length, foot.length, ...body.map((b) => plainText(b).length), ...p.rows.map((r) => plainText(r).length + 2)) + 2;
  const line = (t: string) => `|${t}${' '.repeat(Math.max(0, width - plainText(t).length))}|`;
  return [
    `+${'-'.repeat(width)}+`,
    line(` ${bold(p.title)}`),
    ...body.map((b) => line(` ${b}`)),
    ...(p.rows.length ? [line(''), ...p.rows.map((r, k) => line(k === p.cursor ? highlight(` > ${r}`) : `   ${r}`))] : []),
    line(''),
    line(dim(` ${foot}`)),
    `+${'-'.repeat(width)}+`,
  ];
}

const rarityColor = (it: Item) => (it.rarity === 'rare' ? yellow : it.rarity === 'magic' ? blue : (x: string) => x);
export function itemText(it: Item | null): string {
  return it ? rarityColor(it)(it.name) : dim('empty-handed');
}

const minutes = (ms: number) => {
  const m = Math.max(0, Math.ceil(ms / 60_000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
};

const statCols = monkeyStats.stats.map((st) => pad(st.short, 5)).join('');

function statRow(m: Monkey): string {
  const base = m.stats;
  const now = statsOf(m);
  return monkeyStats.stats
    .map((st) => {
      const v = pad(String(now[st.id]), 5);
      return now[st.id] > base[st.id] ? green(v) : now[st.id] < base[st.id] ? red(v) : v;
    })
    .join('');
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const chanceColor = (x: number) => (x >= 0.6 ? green : x >= 0.3 ? yellow : red)(pct(x));

const clockText = (v: DungeonView) => (v.speed === 1 ? 'real time' : yellow(`x${formatNumber(v.speed)}`));

function runLine(s: DungeonState, now: number): string {
  const run = s.run;
  if (!run) return dim('No team out.');
  const o = dungeon.offers[run.offer.offer];
  const doing = canPlayRoom(s) ? yellow('waiting for you to finish the run') : `back in ${minutes(run.endsAt - now)}`;
  return `${bold('Out:')} ${o.name} dungeon, ${doing}.`;
}

export function renderOffice(v: DungeonView, now: number): string {
  const s = v.state;
  const order = officeOrder(s);
  const chosen = s.monkeys[order[v.cursor]];
  const lines = [title(''), '', `Clock: ${clockText(v)}`, '', runLine(s, now), ''];
  const rowText = (i: number) => {
    const m = s.monkeys[i];
    const sel = order[v.cursor] === i && !v.popup;
    const away = s.run?.team.includes(i);
    const mark = m.department === 'expeditions' ? (away ? 'out' : m.onTeam ? 'team' : '') : '';
    const cls = classOf(m) ? pad(classOf(m)!.name, 11) : dim(pad('no class', 11));
    const tail = m.department === 'typing' ? `${formatNumber(typingRate(m))} letters/s` : itemText(m.gear);
    const text = `  ${pad(mark, 5)}${pad(m.name, 13)}${cls}${statRow(m)} ${tail}`;
    return sel ? highlight(`>${text.slice(1)}`) : text;
  };
  const header = (what: string) => bold(`  ${pad('', 5)}${pad(what || 'Monkey', 13)}${pad('Class', 11)}${statCols}`);
  lines.push(bold('TYPING'), header(''));
  for (const i of order.filter((i) => s.monkeys[i].department === 'typing')) lines.push(rowText(i));
  lines.push('', bold(`EXPEDITIONS DEPARTMENT`) + dim(`  ${adventurers(s).length}/${dungeon.seats} seats`), header('') + bold('Gear'));
  for (const i of order.filter((i) => s.monkeys[i].department === 'expeditions')) lines.push(rowText(i));
  lines.push(dim(`  Team: ${team(s).length}/${dungeon.teamSize}. A monkey needs a class to adventure; a class changes its stats everywhere, typing included.`), '');
  const actions = officeActions(v);
  actions.forEach((a, k) => {
    const sel = v.cursor === order.length + k && !v.popup;
    lines.push(sel ? highlight(`> ${a.label}`) : `  ${a.id === 'speed' || a.id === 'jump' || a.id === 'quit' ? dim(a.label) : bold(a.label)}`);
  });
  lines.push('');
  if (chosen) {
    const c = classOf(chosen);
    lines.push(`${bold(chosen.name)}: ${c ? `${c.name} (${c.text}). ${Object.entries(c.stats).map(([k, n]) => `${n > 0 ? '+' : ''}${n} ${monkeyStats.stats.find((x) => x.id === k)!.name}`).join(', ')}. Holds a ${c.gear}; skill: ${c.skill}.` : dim(chosen.department === 'expeditions' ? 'no class yet: select it to give one.' : 'no class. Classes are given in the Expeditions Department.')}`);
  }
  lines.push(`Just typed: ${dim(s.typed.slice(-10).join(' ') || '(nothing yet)')}`, '');
  if (v.message) lines.push(yellow(v.message), '');
  lines.push(menuKeys('quit'));
  return lines.join('\n');
}

export function renderBoard(v: DungeonView): string {
  const s = v.state;
  const members = teamIndexes(s);
  const lines = [title('PICK AN EXPEDITION'), ''];
  lines.push(`Team: ${members.length ? members.map((i) => `${s.monkeys[i].name} (${classOf(s.monkeys[i])!.name})`).join(', ') : red('nobody yet: select adventurers on the office screen to put them on the team')}`, '');
  s.offers.forEach((offer, k) => {
    const o = dungeon.offers[offer.offer];
    const sel = k === v.offerCursor;
    const est = estimateSuccess(s, offer, members);
    const head = `${sel ? '>' : ' '} ${pad(o.name, 9)} ${offer.rooms.length} rooms, ${minutes(runLength(offer))}   success if the team decides: ${chanceColor(est)}`;
    lines.push(sel && !v.popup ? highlight(head) : head);
    const dangerText = offer.rooms
      .map((d) => {
        const by = members.filter((i) => counters(s.monkeys[i], d));
        const name = dangerOf(d).name;
        return by.length ? green(name) : name;
      })
      .join(', ');
    lines.push(`    Dangers: ${dangerText}`);
    lines.push(dim(`    Each room: ${o.materials} materials, ${Math.round(o.gearChance * 100)}% gear (${Math.round(o.rareOdds * 100)}% of it Rare). Rare cosmetics ${Math.round(o.cosmeticChance * 100)}%.`), '');
  });
  lines.push(dim(`Green dangers: someone on the team has a skill for them. Harder dungeons are less likely, and worth more.`));
  lines.push(dim(`Join the run to play every room now (about a minute); the rest of its time is a timer before the loot comes home.`));
  lines.push(dim(`A team that takes more than ${dungeon.health} wounds turns back, keeping only part of what it found (more the further it got), or, ${Math.round(dungeon.totalFailChance * 100)}% of the time, nothing.`), '');
  if (v.message) lines.push(yellow(v.message), '');
  lines.push(menuKeys());
  return lines.join('\n');
}

function lootText(l: Loot): string[] {
  const out: string[] = [];
  for (const it of l.items) out.push(`  ${itemText(it)}`);
  const mats = Object.entries(l.materials).map(([k, n]) => `${n} ${k}`);
  if (mats.length) out.push(`  ${mats.join(', ')}`);
  for (const c of l.cosmetics) out.push(`  ${yellow(`A rare cosmetic: ${c}!`)}`);
  return out.length ? out : [dim('  nothing')];
}

export function renderRun(v: DungeonView, now: number): string {
  const s = v.state;
  const run = s.run;
  if (!run) return [title('RUN'), '', dim('No team out.'), '', dim('[esc] back')].join('\n');
  const o = dungeon.offers[run.offer.offer];
  const lines = [title(`${o.name.toUpperCase()} DUNGEON`), ''];
  const rooms = run.offer.rooms.map((_, k) => (k < run.at ? 'x' : k === run.at && !roomsDone(run) ? '>' : '.')).join(' ');
  if (run.mode === 'auto') {
    // on its own: nothing shows until it's back
    lines.push(`${teamName(s, run.team)} are in the ${o.name} dungeon on their own. Back in ${bold(minutes(run.endsAt - now))}.   ${dim(`clock ${clockText(v)}`)}`, '');
    lines.push(dim('What happens down there stays with them until they are back.'), '');
    lines.push(dim('[esc] back'));
    return lines.join('\n');
  }
  lines.push(`Rooms [${rooms}]   ${dim(`clock ${clockText(v)}`)}`, '');
  for (const l of run.shown.slice(-12)) lines.push(`  ${l}`);
  lines.push('');
  if (canPlayRoom(s)) {
    lines.push(bold(`Room ${run.at + 1}: a ${dangerOf(currentDanger(run)).name}. How do they take it?`));
    const rows = [...runChoices(s).map((c) => c.label), dim('Leave them to it (the team decides the rest)')];
    rows.forEach((r, k) => lines.push(k === v.runCursor && !v.popup ? highlight(`> ${r}`) : `  ${r}`));
    lines.push('', dim(`How each room goes, and what they find, you hear when they're home. More than ${dungeon.health} wounds and they turn back with only part of it.`), '');
    if (v.message) lines.push(yellow(v.message), '');
    lines.push(menuKeys());
  } else {
    lines.push(bold(`Every room is chosen. ${minutes(run.endsAt - now)} until they are home and you hear how it went.`), '');
    if (v.message) lines.push(yellow(v.message), '');
    lines.push(dim('[esc] back'));
  }
  return lines.join('\n');
}

const teamName = (s: DungeonState, members: number[]) => members.map((i) => s.monkeys[i].name).join(', ').replace(/, ([^,]*)$/, ' and $1');

export function renderReports(v: DungeonView): string {
  const s = v.state;
  const r = s.reports[v.reportAt];
  const lines = [title('REPORTS'), ''];
  if (!r) return [...lines, dim('No runs yet.'), '', dim('[esc] back')].join('\n');
  lines.push(`${bold(`${r.offer} dungeon`)}: ${r.success ? green('made it home') : red(`turned back after ${r.reached} of ${r.rooms} rooms${r.total ? ', and lost everything' : ''}`)}   ${dim(r.chosen ? `you played ${r.chosen} of ${r.rooms} rooms` : 'the team went alone')}   ${dim(`report ${v.reportAt + 1} of ${s.reports.length}`)}`, '');
  for (const l of r.log) lines.push(`  ${l}`);
  lines.push('', bold('Brought home:'), ...lootText(r.loot), '');
  lines.push(dim('[left/right] older/newer   [esc] back'));
  return lines.join('\n');
}

export function renderStash(v: DungeonView): string {
  const s = v.state;
  const lines = [title('STASH'), '', bold('Gear (not held):')];
  if (!s.stash.length) lines.push(dim('  none'));
  for (const it of s.stash) lines.push(`  ${itemText(it)}`);
  lines.push('', bold('Held:'));
  for (const m of adventurers(s)) lines.push(`  ${pad(m.name, 13)}${itemText(m.gear)}`);
  const mats = Object.entries(s.materials).map(([k, n]) => `${n} ${k}`);
  lines.push('', `${bold('Materials:')} ${mats.join(', ') || dim('none yet (for crafting, later)')}`);
  lines.push(`${bold('Cosmetics:')} ${s.cosmetics.join(', ') || dim('none yet')}`, '');
  lines.push(dim(`Gear counts fully with its holder's class (${classes.map((c) => `${c.name}: ${c.gear}`).join(', ')}), half otherwise.`), '');
  lines.push(dim('[esc] back'));
  return lines.join('\n');
}

export function renderDungeon(v: DungeonView, now: number): string {
  const screen = renderScreen(v, now);
  return v.popup ? overlay(screen, popupBox(v.popup)) : screen;
}

function renderScreen(v: DungeonView, now: number): string {
  if (v.screen === 'board') return renderBoard(v);
  if (v.screen === 'run') return renderRun(v, now);
  if (v.screen === 'reports') return renderReports(v);
  if (v.screen === 'stash') return renderStash(v);
  return renderOffice(v, now);
}
