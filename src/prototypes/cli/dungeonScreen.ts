/**
 * The dungeon expeditions prototype's screens: pure (state in, string out), so
 * they can be tested. ASCII plus ANSI codes only.
 */
import { monkeyStats } from '../../game/config';
import { blue, bold, dim, green, inverse, red, yellow } from '../../cli/style';
import { formatNumber } from '../../format';
import { adventurers, approachName, approaches, classOf, classes, counters, currentDanger, dangerOf, dungeon, estimateSuccess, roomChance, statsOf, team, typingRate, type DungeonState, type Item, type Loot, type Monkey } from '../dungeon';

export interface DungeonView {
  screen: 'office' | 'board' | 'run' | 'reports' | 'stash';
  state: DungeonState;
  /** Row in officeOrder. */
  cursor: number;
  offerCursor: number;
  reportAt: number;
  /** The clock's speed: 1 = real time (a testing tool). */
  speed: number;
  message?: string;
}

const pad = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s + ' '.repeat(n - s.length));

function title(what: string): string {
  return bold(inverse(` DUNGEON EXPEDITIONS${what ? ` > ${what}` : ''} `)) + dim('   prototype: nothing here touches your saved game');
}

/** Monkeys as the office screen lists them: Typing, then the Expeditions Department. */
export function officeOrder(s: DungeonState): number[] {
  const idx = s.monkeys.map((_, i) => i);
  return [...idx.filter((i) => s.monkeys[i].department === 'typing'), ...idx.filter((i) => s.monkeys[i].department === 'expeditions')];
}

const rarityColor = (it: Item) => (it.rarity === 'rare' ? yellow : it.rarity === 'magic' ? blue : (x: string) => x);
export const itemText = (it: Item | null) => (it ? rarityColor(it)(it.name) : dim('empty-handed'));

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

const clockText = (v: DungeonView) => (v.speed === 1 ? 'real time' : yellow(`x${formatNumber(v.speed)}`));

function runLine(s: DungeonState, now: number): string {
  const run = s.run;
  if (!run) return dim('No team out. [x] to pick an expedition.');
  const o = dungeon.offers[run.offer.offer];
  const where = run.waiting ? yellow(`waiting for you at room ${run.at + 1}`) : `room ${run.at + 1} in ${minutes(run.nextAt - now)}`;
  return `${bold('Out:')} ${o.name} dungeon, ${run.mode === 'play' ? 'playing along' : 'on its own'}, ${where}, wounds ${run.wounds}/${dungeon.health}. ${dim('[enter] follow it')}`;
}

export function renderOffice(v: DungeonView, now: number): string {
  const s = v.state;
  const order = officeOrder(s);
  const chosen = s.monkeys[order[v.cursor]];
  const lines = [title(''), '', `Clock: ${clockText(v)}`, '', runLine(s, now), ''];
  const rowText = (i: number) => {
    const m = s.monkeys[i];
    const sel = order[v.cursor] === i;
    const away = s.run?.team.includes(i);
    const mark = m.department === 'expeditions' ? (away ? 'out' : m.onTeam ? 'team' : '') : '';
    const cls = classOf(m) ? pad(classOf(m)!.name, 11) : dim(pad('no class', 11));
    const tail = m.department === 'typing' ? `${formatNumber(typingRate(m))} letters/s` : itemText(m.gear);
    return `${sel ? '>' : ' '} ${pad(mark, 5)}${pad(m.name, 13)}${cls}${statRow(m)} ${tail}`;
  };
  const header = (what: string) => bold(`  ${pad('', 5)}${pad(what || 'Monkey', 13)}${pad('Class', 11)}${statCols}`);
  lines.push(bold('TYPING'), header(''));
  for (const i of order.filter((i) => s.monkeys[i].department === 'typing')) lines.push(rowText(i));
  lines.push('', bold(`EXPEDITIONS DEPARTMENT`) + dim(`  ${adventurers(s).length}/${dungeon.seats} seats`), header('') + bold('Gear'));
  for (const i of order.filter((i) => s.monkeys[i].department === 'expeditions')) lines.push(rowText(i));
  lines.push(dim(`  Team: ${team(s).length}/${dungeon.teamSize}. A monkey needs a class to adventure; a class changes its stats everywhere, typing included.`), '');
  if (chosen) {
    const c = classOf(chosen);
    lines.push(`${bold(chosen.name)}: ${c ? `${c.name} (${c.text}). ${Object.entries(c.stats).map(([k, n]) => `${n > 0 ? '+' : ''}${n} ${monkeyStats.stats.find((x) => x.id === k)!.name}`).join(', ')}. Holds a ${c.gear}; skill: ${c.skill}.` : dim(chosen.department === 'expeditions' ? 'no class yet: [c] to give one.' : 'no class. Classes are given in the Expeditions Department.')}`);
  }
  lines.push(`Just typed: ${dim(s.typed.slice(-10).join(' ') || '(nothing yet)')}`, '');
  if (v.message) lines.push(yellow(v.message), '');
  lines.push(bold('[up/down] choose  [d] to/from Expeditions  [c] class  [t] team  [g] gear'));
  lines.push(bold('[x] expeditions  [r] reports  [s] stash') + (s.run ? bold('  [enter] follow the run') : ''));
  lines.push(dim('Clock (for testing): [f] faster  [0] real speed  [j] next room now     [q] quit'));
  return lines.join('\n');
}

export function renderBoard(v: DungeonView): string {
  const s = v.state;
  const members = s.monkeys.map((m, i) => (m.department === 'expeditions' && m.onTeam ? i : -1)).filter((i) => i >= 0);
  const lines = [title('PICK AN EXPEDITION'), ''];
  lines.push(`Team: ${members.length ? members.map((i) => `${s.monkeys[i].name} (${classOf(s.monkeys[i])!.name})`).join(', ') : red('nobody yet: put adventurers on the team with [t]')}`, '');
  s.offers.forEach((offer, k) => {
    const o = dungeon.offers[offer.offer];
    const sel = k === v.offerCursor;
    const est = estimateSuccess(s, offer, members);
    const estText = `${Math.round(est * 100)}%`;
    const head = `${sel ? '>' : ' '} ${bold(pad(o.name, 9))} ${offer.rooms.length} rooms, ${minutes(offer.rooms.length * dungeon.minutesPerRoom * 60_000)}   success on its own: ${est >= 0.6 ? green(estText) : est >= 0.3 ? yellow(estText) : red(estText)}`;
    lines.push(sel ? bold(head) : head);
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
  lines.push(dim(`A team that takes more than ${dungeon.health} wounds comes home with nothing.`), '');
  if (v.message) lines.push(yellow(v.message), '');
  lines.push(bold('[up/down] choose  [a] send them (report at the end)  [p] play along  [esc] back'));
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
  if (!run) return [title('RUN'), '', dim('No team out.'), '', bold('[esc] back')].join('\n');
  const o = dungeon.offers[run.offer.offer];
  const rooms = run.offer.rooms.map((_, k) => (k < run.at ? 'x' : k === run.at ? '>' : '.')).join(' ');
  const lines = [title(`${o.name.toUpperCase()} DUNGEON`), '', `Rooms [${rooms}]   wounds ${run.wounds}/${dungeon.health}   ${run.mode === 'play' ? 'playing along' : 'the team decides'}   clock ${clockText(v)}`, ''];
  for (const l of run.log.slice(-12)) lines.push(`  ${l}`);
  lines.push('');
  if (run.waiting) {
    const d = currentDanger(run);
    lines.push(bold(`Room ${run.at + 1}: a ${dangerOf(d).name}. How do they take it?`));
    approaches(s, run.team, d).forEach((a, k) => lines.push(`  [${k + 1}] ${pad(approachName(s, a), 34)} ${Math.round(roomChance(s, run, d, a) * 100)}%`));
    lines.push('');
  } else lines.push(dim(`Next room in ${minutes(run.nextAt - now)}.`), '');
  lines.push(dim(`Loot so far (home only if they make it): ${[...run.loot.items.map((it) => it.name), ...Object.entries(run.loot.materials).map(([k, n]) => `${n} ${k}`)].join(', ') || 'nothing'}`), '');
  if (v.message) lines.push(yellow(v.message), '');
  lines.push(bold(run.mode === 'play' ? '[t] let the team decide from here  [esc] back' : '[p] play along from the next room  [esc] back'));
  lines.push(dim('Clock (for testing): [f] faster  [0] real speed  [j] next room now'));
  return lines.join('\n');
}

export function renderReports(v: DungeonView): string {
  const s = v.state;
  const r = s.reports[v.reportAt];
  const lines = [title('REPORTS'), ''];
  if (!r) return [...lines, dim('No runs yet.'), '', bold('[esc] back')].join('\n');
  lines.push(`${bold(`${r.offer} dungeon`)}: ${r.success ? green('made it home') : red('failed, nothing brought home')}   ${dim(r.chosen ? `you chose ${r.chosen} of ${r.rooms} rooms` : 'on its own')}   ${dim(`report ${v.reportAt + 1} of ${s.reports.length}`)}`, '');
  for (const l of r.log) lines.push(`  ${l}`);
  lines.push('', bold('Brought home:'), ...lootText(r.loot), '');
  lines.push(bold('[left/right] older/newer  [esc] back'));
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
  lines.push(bold('[esc] back'));
  return lines.join('\n');
}

export function renderDungeon(v: DungeonView, now: number): string {
  if (v.screen === 'board') return renderBoard(v);
  if (v.screen === 'run') return renderRun(v, now);
  if (v.screen === 'reports') return renderReports(v);
  if (v.screen === 'stash') return renderStash(v);
  return renderOffice(v, now);
}
