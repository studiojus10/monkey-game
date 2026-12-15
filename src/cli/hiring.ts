import { hr, marketing, monkeyStats, opening, theme } from '../game/config';
import { applicantJob, candidateStatsSeen, managerPick, traitsShown, jobsInGame, getPlay, hirePrice, tempEarnings, tempMonkey, tempPrice, skillCap, jobFeeling, postCost, posts, traitOf, type Post } from '../game/logic';
import { createMonkey, type GameState } from '../game/state';
import { formatDuration, formatPrice } from '../format';
import { lettersTyped, priceNamed, promptChoices, typeOut, viewName, wrapWords } from './screen';
import { affordable, bold, cropVisible, dim, green, isCursor, keyRow, padVisible, plainText, red, rule, titleBar, yellow, highlight } from './style';

/** A stat as a percent: green above average, red below. */
/** A stat, 3 wide: green from 70, red under 30 (the middle is monkeyStats.middle), '?' when unseen. */
export function statCell(stat: number | undefined, seen = true, width = 3): string {
  if (!seen || stat === undefined) return dim('?'.padStart(width));
  const text = String(Math.round(stat)).padStart(width);
  return stat >= monkeyStats.middle + 20 ? green(text) : stat < monkeyStats.middle - 20 ? red(text) : text;
}

/** All six stats as columns under statsHeader(): the first `seen` shown, the rest '?'. */
export function statCells(stats: Record<string, number>, seen = monkeyStats.stats.length): string {
  return monkeyStats.stats.map((st, i) => statCell(stats[st.id], i < seen)).join(' ');
}

/** The header over statCells. */
export function statsHeader(): string {
  return monkeyStats.stats.map((st) => st.short).join(' ');
}

/** Some stats with their names: "SPD 62 FOC 80". */
export function namedStats(stats: Record<string, number>, ids: string[]): string {
  return ids.map((id) => `${monkeyStats.stats.find((st) => st.id === id)?.short ?? id} ${statCell(stats[id], true, 0)}`).join(' ');
}

/**
 * The posts a hire can go to: managers' chairs for 'Hire or promote a
 * manager' (Justin, 2026-11-25), every other post for 'Hire a monkey'.
 */
export function hirePosts(state: GameState, managers = false): Post[] {
  return posts(state).filter((p) => (p.job === 'managing') === managers);
}

/** The cheapest a candidate (from: its index in state.candidates, or none for someone unseen) costs for any post with room, or Infinity with none. */
export function cheapestHire(state: GameState, from?: number, managers = false): number {
  return Math.min(...hirePosts(state, managers).filter((p) => !p.blocked).map((p) => hirePrice(state, postCost(state, p), p.job, from)));
}

/**
 * HR's list of candidates for a new monkey: each one's stats (as many as the
 * Recruiters see), the
 * job it likes best, trait (once the manager's book is read), whether it's a
 * temp, and its lowest price (each department's comes next, in the popup);
 * [0] hires someone unseen.
 */
export function renderCandidates(state: GameState, message = '', columns = 0, cursor = -1, managers = false): string {
  const pick = managerPick(state, (i) => cheapestHire(state, i, managers)); // Monkey Resources' manager's pick (Justin, 2026-12-04)
  const seen = candidateStatsSeen(state);
  const rows = state.candidates.map((c, i) => {
    const monkey = { ...createMonkey(), ...c };
    const best = jobsInGame().map((j) => ({ j, f: jobFeeling(monkey, j.id) })).sort((a, b) => b.f.bonus - a.f.bonus)[0];
    const likes = best.f.bonus > 0 ? green(`${best.f.name} ${best.j.name.toLowerCase()}`) : 'nothing much';
    const trait = traitsShown(state) ? (traitOf(monkey)?.name ?? '?') : dim('?');
    const price = cheapestHire(state, i, managers);
    return [
      ` [${i + 1}]`,
      statCells(c.stats, seen),
      padVisible(likes, 19),
      padVisible(trait, 15),
      Number.isFinite(price) ? bold(state.currency >= price ? yellow(formatPrice(price)) : formatPrice(price)) : red('no room'),
      i === pick ? green("* manager's pick") : '',
    ].join(' ').trimEnd();
  }).map((r, i) => (isCursor(i, cursor) ? highlight(r) : r));
  const unseenPrice = cheapestHire(state, undefined, managers);
  const unseen = ` [0]  someone unseen: random stats and trait   ${Number.isFinite(unseenPrice) ? `from ${priceNamed(unseenPrice, state.currency)}` : red('no room')}`;
  return [
    titleBar(state, managers ? 'Hiring a manager' : 'Hiring a monkey', columns),
    '',
    dim(` ${hr.name} found these monkeys, priced by their stats and job feelings.`),
    dim(` Lowest price in ${theme.currency} of any department; pick the department next.`),
    '',
    dim(['    ', statsHeader(), 'LIKES BEST         ', 'TRAIT          ', 'PRICE FROM'].join(' ')),
    ...(rows.length > 0 ? rows : [dim('     Nobody right now.')]),
    '',
    isCursor(cursor, state.candidates.length) ? highlight(unseen) : unseen,
    '',
    dim(` New candidates in ${formatDuration(state.candidatesIn)}.`),
    ...(message ? ['', ` ${bold(message)}`] : []),
    '',
    rule(columns),
    keyRow([['up/down', 'choose'], ['enter', 'hire'], [rows.length > 0 ? `0-${rows.length}` : '0', 'hire'], ['esc', 'back']], columns),
  ].join('\n');
}

/**
 * The popup of applicants for a new department's free first monkey, shown as
 * HR's list shows candidates: the stats its job uses and stamina, the job each likes best, and
 * its trait once the manager's book is read.
 */
export function renderApplicants(state: GameState, cursor = -1): string[] {
  const rows = state.applicants.map((c) => {
    const monkey = { ...createMonkey(), ...c };
    const best = jobsInGame().map((j) => ({ j, f: jobFeeling(monkey, j.id) })).sort((a, b) => b.f.bonus - a.f.bonus)[0];
    const likes = best.f.bonus > 0 ? green(`${best.f.name} ${best.j.name.toLowerCase()}`) : 'nothing much';
    const job = monkeyStats.jobs.find((j) => j.id === applicantJob(state.applicantsFor)) ?? monkeyStats.jobs[0];
    const feeling = jobFeeling(monkey, job.id);
    const trait = traitOf(monkey)?.name ?? '?';
    const recipe = monkeyStats.recipes[job.id] ?? monkeyStats.recipes.typing;
    const used = [...Object.keys(recipe).sort((a, b) => recipe[b] - recipe[a]), ...(recipe.stamina ? [] : ['stamina'])];
    return [namedStats(c.stats, used), `${job.name.toLowerCase()} ${padVisible(feeling.name, 8)}`, ...(traitsShown(state) ? [`trait ${padVisible(trait, 10)}`] : []), `likes ${likes}`].join(' ');
  });
  const where = viewName(state, state.applicantsFor);
  return menuBox(`The new ${where ? `${where} department` : 'department'} comes with a free monkey. Who gets the job?`, rows, cursor).map((line) => line.replace('   [esc] cancel', ' '.repeat(15))); // no way out: someone gets the job
}

/**
 * HR's list of temps (Justin, 2026-11-27: a menu of their own): each one's
 * stats, the Bananas it should make while it stays, and its price, a share of
 * that. The department comes next.
 */
export function renderTemps(state: GameState, message = '', columns = 0, cursor = -1): string {
  const rows = state.temps.map((c, i) => {
    const m = tempMonkey(state, i);
    const trait = traitsShown(state) ? (traitOf({ ...createMonkey(), ...c })?.name ?? '?') : dim('?');
    const price = tempPrice(state, i);
    return [
      ` [${i + 1}]`,
      statCells(c.stats),
      padVisible(trait, 15),
      padVisible(m ? `${m.skill}/${skillCap(m)}` : '', 12),
      padVisible(formatPrice(tempEarnings(state, i)), 12),
      bold(state.currency >= price ? yellow(formatPrice(price)) : formatPrice(price)),
    ].join(' ');
  }).map((r, i) => (isCursor(i, cursor) ? highlight(r) : r));
  return [
    titleBar(state, 'Hiring a temp', columns),
    '',
    dim(` ${hr.name} found these temps: strong typists for ${formatDuration(hr.tempHours * 3600)}, highly skilled.`),
    dim(` Each costs ${Math.round(hr.tempShare * 100)}% of the ${theme.currency} it should make at today's rate; temps can't be upgraded.`),
    '',
    dim(['    ', statsHeader(), 'TRAIT          ', 'SKILL       ', 'SHOULD MAKE ', 'PRICE'].join(' ')),
    ...(rows.length > 0 ? rows : [dim('     Nobody right now.')]),
    '',
    dim(` New temps in ${formatDuration(state.candidatesIn)}.`),
    ...(message ? ['', ` ${bold(message)}`] : []),
    '',
    rule(columns),
    keyRow([['up/down', 'choose'], ['enter', 'hire'], ...(rows.length > 0 ? [[`1-${rows.length}`, 'hire'] as [string, string]] : []), ['esc', 'back']], columns),
  ].join('\n');
}

/**
 * A yes-or-no question as a popup (Justin, 2026-11-27: every confirmation in
 * a popup): the question, then [y] and [n] rows; arrows and enter work too.
 */
export function confirmBox(question: string, yes: string, cursor = -1): string[] {
  const text = wrapWords(question, 60);
  const rows = [`[y] ${yes}`, '[n] No'];
  const width = Math.max(...text.map((t) => plainText(t).length), ...rows.map((r) => r.length)) + 2;
  const line = (t: string) => `|${t}${' '.repeat(Math.max(0, width - plainText(t).length))}|`;
  return [
    `+${'-'.repeat(width)}+`,
    ...text.map((t) => line(` ${bold(t)}`)),
    line(''),
    ...rows.map((r, i) => line(isCursor(i, cursor) ? highlight(` ${r}`) : ` ${r}`)),
    `+${'-'.repeat(width)}+`,
  ];
}

/** A post's name in the department popup: its department, or "<department> manager". */
export function postName(state: GameState, p: Post): string {
  if (p.job === 'hr') return `${hr.name} ${hr.roles.find((r) => `${hr.id}:${r.id}` === p.id)?.name ?? ''}`.trim();
  if (p.job === 'marketing') return p.id === marketing.id ? `${marketing.name} Marketer` : `${marketing.name} Correspondent`;
  return p.job === 'managing' ? `${viewName(state, p.genre!)} manager` : viewName(state, p.genre ?? p.id) || 'The office';
}

/**
 * The popup that asks which department a monkey goes to (Justin, 2026-10-18):
 * every department with its count (x/y monkeys) and, for a hire, its price
 * for that monkey (`from`: its place on HR's list). Full or blocked ones say
 * why in red. Lines of a box, to lay over the screen with overlay().
 */
export function renderPostPopup(state: GameState, title: string, list: Post[], cursor = -1, hiring = false, from?: number): string[] {
  const nameWidth = Math.max(10, ...list.map((p) => postName(state, p).length));
  const rows = list.map((p, i) => {
    const key = i < 9 ? `[${i + 1}]` : '   ';
    const count = `(${p.have}/${p.max})`.padEnd(8);
    const cost = hiring ? hirePrice(state, postCost(state, p), p.job, from) : 0;
    const name = `${key} ${postName(state, p).padEnd(nameWidth)} ${count}`;
    if (p.blocked) return { text: `${name} ${red(p.blocked)}`, plain: `${name} ${p.blocked}`, can: false };
    const price = hiring ? `${state.currency >= cost ? '* ' : '  '}${formatPrice(cost)} Bananas` : '';
    return { text: hiring && state.currency >= cost ? affordable(`${name} ${price}`) : `${name} ${price}`, plain: `${name} ${price}`, can: true };
  });
  const width = Math.max(title.length, 'up/down choose  enter pick  esc cancel'.length, ...rows.map((r) => r.plain.trimEnd().length)) + 2;
  const line = (text: string, plain = plainText(text)) => `|${text}${' '.repeat(Math.max(0, width - plain.length))}|`;
  return [
    `+${'-'.repeat(width)}+`,
    line(` ${bold(title)}`, ` ${title}`),
    line(''),
    ...rows.map((r, i) => (isCursor(i, cursor) ? line(highlight(` ${r.text.trimEnd()}`), ` ${r.plain.trimEnd()}`) : line(` ${r.text.trimEnd()}`, ` ${r.plain.trimEnd()}`))),
    line(''),
    line(dim(` ${list.length > 9 ? '' : `[1-${list.length}] `}pick   [esc] cancel`)),
    `+${'-'.repeat(width)}+`,
  ];
}

/**
 * Lays a popup's lines over a screen, from its third line, a few columns in;
 * the rows it covers are replaced. On a screen `columns` wide a line too wide
 * for it is cut short, as one that wrapped in the terminal would put every
 * line under it a row lower than the mouse finds it.
 */
export function overlay(screen: string, box: string[], columns = 0): string {
  const lines = screen.split('\n');
  const boxWidth = Math.max(...box.map((b) => plainText(b).length));
  const indent = ' '.repeat(Math.max(1, Math.min(4, Math.floor(((columns || 80) - boxWidth) / 2))));
  while (lines.length < box.length + 2) lines.push('');
  box.forEach((b, k) => (lines[2 + k] = indent + (columns > 0 ? cropVisible(b, columns - indent.length) : b)));
  return lines.join('\n');
}

/**
 * A popup menu: a title, numbered rows ([1]-[9] for the first nine, which a
 * click presses too) and the cursor's row in inverse.
 */
export function menuBox(title: string, rows: string[], cursor = -1, empty = 'Nothing here.', zero = ''): string[] {
  // `zero`: a last row on [0], set apart below the others (the [tab] menu's restart).
  const items = [...rows.map((r, i) => `${i < 9 ? `[${i + 1}]` : '   '} ${r}`), ...(zero ? [`[0] ${zero}`] : [])];
  const footer = `${rows.length > 0 ? `[1-${Math.min(9, rows.length)}] pick   ` : ''}[esc] cancel`;
  const width = Math.max(title.length, footer.length, empty.length, ...items.map((r) => plainText(r).length)) + 2;
  const line = (text: string) => `|${text}${' '.repeat(Math.max(0, width - plainText(text).length))}|`;
  return [
    `+${'-'.repeat(width)}+`,
    line(` ${bold(title)}`),
    line(''),
    ...(items.length > 0 ? items.flatMap((r, i) => [...(zero && i === rows.length ? [line('')] : []), line(isCursor(i, cursor) ? highlight(` ${r}`) : ` ${r}`)]) : [line(dim(` ${empty}`))]),
    line(''),
    line(dim(` ${footer}`)),
    `+${'-'.repeat(width)}+`,
  ];
}

/**
 * A popup of keys (Justin, 2026-10-21): a page's every key ([/]), or the
 * actions for the chosen monkey ([enter] on the roster). Each row is its key
 * and what it does; pressing the key (or [enter] on its row, or a click) does it.
 */
export function keyBox(title: string, keys: [string, string][], cursor = -1): string[] {
  const items = keys.map(([k, what]) => `${bold(`[${k}]`)} ${what}`);
  const footer = '[enter] do it   [esc] close';
  const width = Math.max(title.length, footer.length, ...items.map((r) => plainText(r).length)) + 2;
  const line = (text: string) => `|${text}${' '.repeat(Math.max(0, width - plainText(text).length))}|`;
  return [
    `+${'-'.repeat(width)}+`,
    line(` ${bold(title)}`),
    line(''),
    ...items.map((r, i) => line(isCursor(i, cursor) ? highlight(` ${r}`) : ` ${r}`)),
    line(''),
    line(dim(` ${footer}`)),
    `+${'-'.repeat(width)}+`,
  ];
}

/** A column of a columnBox: its heading and its cells, each one or more lines. */
export interface BoxColumn {
  heading: string;
  cells: string[][];
}

/**
 * A popup of columns side by side (Justin, 2026-10-21: monkeys "in vertical
 * columns by department"), each a heading over its cells; the cursor's cell
 * is inverse. Columns too many for the screen go on in another band below.
 */
export function columnBox(title: string, cols: BoxColumn[], cursor: { col: number; row: number } | null, footer: string, columns = 0): string[] {
  const widths = cols.map((c) => Math.max(plainText(c.heading).length, ...c.cells.flat().map((l) => plainText(l).length)));
  const room = Math.max(30, (columns || 100) - 8);
  const bands: number[][] = [[]];
  let used = 0;
  cols.forEach((_, i) => {
    const band = bands[bands.length - 1];
    if (band.length > 0 && used + 3 + widths[i] > room) {
      bands.push([]);
      used = 0;
    }
    used += (bands[bands.length - 1].length > 0 ? 3 : 0) + widths[i];
    bands[bands.length - 1].push(i);
  });
  const body: string[] = [];
  for (const band of bands) {
    if (body.length > 0) body.push('');
    const lines = (i: number) => [bold(cols[i].heading), ...cols[i].cells.flatMap((cell, r) => cell.map((l) => (cursor && isCursor(i, cursor.col) && r === cursor.row ? highlight(padVisible(l, widths[i])) : l)))];
    const height = Math.max(...band.map((i) => lines(i).length));
    for (let y = 0; y < height; y++) body.push(band.map((i) => padVisible(lines(i)[y] ?? '', widths[i])).join('   ').trimEnd());
  }
  const width = Math.max(title.length, footer.length, ...body.map((l) => plainText(l).length)) + 2;
  const line = (text: string) => `|${text}${' '.repeat(Math.max(0, width - plainText(text).length))}|`;
  return [`+${'-'.repeat(width)}+`, line(` ${bold(title)}`), line(''), ...body.map((l) => line(` ${l}`)), line(''), line(dim(` ${footer}`)), `+${'-'.repeat(width)}+`];
}

/**
 * A picker's prompt ("Which department? [1] Comedies   [2] Tragedies   (any
 * other key cancels)") as a popup with one choice per row (Justin,
 * 2026-10-21: no menus "as a continuous line at the bottom of the screen",
 * "default to vertical popup menus"). Its keys work as before.
 */
export function promptBox(prompt: string, cursor = -1): string[] {
  const choices = promptChoices(prompt);
  if (choices.length === 0) return [prompt];
  const title = plainText(prompt.slice(0, choices[0].start)).trim();
  const rows = choices.map((c) => prompt.slice(c.start, c.end).trim());
  const footer = '[esc] cancel';
  const width = Math.max(plainText(title).length, footer.length, ...rows.map((r) => plainText(r).length)) + 2;
  const line = (text: string) => `|${text}${' '.repeat(Math.max(0, width - plainText(text).length))}|`;
  return [
    `+${'-'.repeat(width)}+`,
    line(` ${bold(title)}`),
    line(''),
    ...rows.map((r, i) => line(isCursor(i, cursor) ? highlight(` ${r}`) : ` ${r}`)),
    line(''),
    line(dim(` ${footer}`)),
    `+${'-'.repeat(width)}+`,
  ];
}

type Styled = [string, (t: string) => string];

/** The widest text a story popup's rows get on a screen `columns` wide (80 when unknown), inside the box's borders. */
function storyWidth(columns: number): number {
  return Math.max(20, Math.min(columns || 80, 80) - 4);
}

/** Rows too wide for `width` wrapped at the end of a word, each piece keeping its row's indent and style. */
export function wrapStyled(rows: Styled[], width: number): Styled[] {
  return rows.flatMap(([text, style]): Styled[] => {
    if (text.length <= width) return [[text, style]];
    const indent = text.match(/^ */)![0];
    return wrapWords(text.slice(indent.length), width - indent.length).map((t): Styled => [indent + t, style]);
  });
}

/** The newspaper's rows of text, each with its style: the arrival, the title, the ad, then each monkey's name and blurb. */
function newspaperRows(state: GameState, cursor: number, columns = 0): Styled[] {
  const paper = opening.newspaper;
  const plain = (t: string) => t;
  return wrapStyled([
    [` ${paper.arrival}`, dim],
    ['', plain],
    [` ${paper.title}`, bold],
    ...paper.lines.map((l): Styled => [` ${l}`, dim]),
    ['', plain],
    ...state.newspaper.flatMap((a, i): Styled[] => [
      [` [${i + 1}] ${a.name || 'A monkey'}`, (t: string) => (isCursor(i, cursor) ? highlight(bold(t)) : bold(t))],
      [`     ${a.blurb}`, dim],
      ['', plain],
    ]),
  ], storyWidth(columns));
}

/** Whether the newspaper's text is all typed out after `elapsed` ms (see opening.msPerLetter). */
export function newspaperTyped(state: GameState, elapsed: number, columns = 0): boolean {
  const rows = newspaperRows(state, -1, columns).map(([t]) => t);
  return lettersTyped(rows, elapsed) >= rows.reduce((n, t) => n + t.length, 0);
}

/**
 * The newspaper that drops through the mail slot (see `opening`): the
 * classified section, its monkeys each with a name and a blurb, numbered to
 * hire one, typed out over `elapsed` ms. A popup with no way out but a pick.
 * Lines of a box, for overlay().
 */
export function renderNewspaper(state: GameState, cursor = -1, elapsed = Infinity, columns = 0): string[] {
  const rows = newspaperRows(state, cursor, columns);
  const done = newspaperTyped(state, elapsed, columns);
  const footer = done ? ` [up/down] choose   [enter] or [1-${state.newspaper.length}] hire` : ' [any key] skip';
  const body = [...typeOut(rows, lettersTyped(rows.map(([t]) => t), elapsed)), dim(footer)];
  const width = Math.max(plainText(` [up/down] choose   [enter] or [1-${state.newspaper.length}] hire`).length, ...rows.map(([t]) => t.length)) + 2;
  const line = (text: string) => `|${text}${' '.repeat(Math.max(0, width - plainText(text).length))}|`;
  return [`+${'-'.repeat(width)}+`, ...body.map(line), `+${'-'.repeat(width)}+`];
}

/** The manuscript's note: how it came, and the play's title, as rows with their styles. */
function manuscriptRows(state: GameState, columns = 0): Styled[] {
  const note = opening.manuscript;
  const play = getPlay(state.manuscript);
  return wrapStyled([
    [` ${note.arrival}`, dim],
    ['', (t: string) => t],
    [` ${note.inside}`, (t: string) => t],
    ['', (t: string) => t],
    [`     ${play?.title ?? ''}`, bold],
    ['     by William Shakespeare', dim],
  ], storyWidth(columns));
}

/** Whether the manuscript's note is all typed out after `elapsed` ms. */
export function manuscriptTyped(state: GameState, elapsed: number, columns = 0): boolean {
  const rows = manuscriptRows(state, columns).map(([t]) => t);
  return lettersTyped(rows, elapsed) >= rows.reduce((n, t) => n + t.length, 0);
}

/** The popup when a manuscript comes through the mail slot (see deliverManuscript), typed out over `elapsed` ms. Lines of a box, for overlay(). */
export function renderManuscript(state: GameState, elapsed = Infinity, columns = 0): string[] {
  const rows = manuscriptRows(state, columns);
  const footer = manuscriptTyped(state, elapsed, columns) ? ' [enter] read it later ([p] the script)' : ' [any key] skip';
  const body = [...typeOut(rows, lettersTyped(rows.map(([t]) => t), elapsed)), '', dim(footer)];
  const width = Math.max(plainText(' [enter] read it later ([p] the script)').length, ...rows.map(([t]) => t.length)) + 2;
  const line = (text: string) => `|${text}${' '.repeat(Math.max(0, width - plainText(text).length))}|`;
  return [`+${'-'.repeat(width)}+`, ...body.map(line), `+${'-'.repeat(width)}+`];
}

/**
 * A note that comes with something (Justin, 2026-10-26): on top of the
 * newspaper, or with the first play; closed before what it came with. A note
 * keeps its own format: shown at once, not typed.
 */
/** A letter as a popup (the landlord's): its paragraphs wrapped to 60 columns, a blank line between them. */
export function renderLetter(paragraphs: string[]): string[] {
  const rows = ['', ...paragraphs.flatMap((p, i) => [...(i > 0 ? [''] : []), ...wrapWords(p, 60).map((r) => `   ${r}   `)]), '', dim(' [enter] close')];
  const width = Math.max(...rows.map((r) => plainText(r).length)) + 2;
  const line = (text: string) => `|${text}${' '.repeat(Math.max(0, width - plainText(text).length))}|`;
  return [`+${'-'.repeat(width)}+`, ...rows.map(line), `+${'-'.repeat(width)}+`];
}

/** A tutorial tip (see tips in config.ts): its title, its paragraphs, and where [enter] goes. */
export function renderTip(title: string, paragraphs: string[], page = ''): string[] {
  const rows = ['', `   ${bold(title)}`, '', ...paragraphs.flatMap((p, i) => [...(i > 0 ? [''] : []), ...wrapWords(p, 64).map((r) => `   ${r}   `)]), '', dim(page ? ` [enter] go to ${page}   [esc] close` : ' [enter] close')];
  const width = Math.max(...rows.map((r) => plainText(r).length)) + 2;
  const line = (text: string) => `|${text}${' '.repeat(Math.max(0, width - plainText(text).length))}|`;
  return [`+${'-'.repeat(width)}+`, ...rows.map(line), `+${'-'.repeat(width)}+`];
}

export function renderNote(text: string): string[] {
  const rows = ['', `   ${bold(text)}   `, '', dim(' [enter] close')];
  const width = Math.max(...rows.map((r) => plainText(r).length)) + 2;
  const line = (text: string) => `|${text}${' '.repeat(Math.max(0, width - plainText(text).length))}|`;
  return [`+${'-'.repeat(width)}+`, ...rows.map(line), `+${'-'.repeat(width)}+`];
}

/** The night report (see passNight): what the night shift did and what happened while the office slept. */
export function nightReportLines(state: GameState): string[] {
  const n = state.night;
  if (!n) return [];
  const fmt = (x: number) => formatPrice(Math.round(x));
  const rows = [n.nights > 1 ? `${n.nights} nights passed.` : 'The night passed.'];
  if (n.typists > 0 || n.letters > 0) {
    rows.push(`The night shift typed ${fmt(n.letters)} letters and ${fmt(n.words)} words, earning ${fmt(n.bananas)} ${theme.currency}.`);
    if (n.lines > 0) rows.push(`${n.lines === 1 ? 'A new line was' : `${n.lines} new lines were`} written.`);
    if (n.best) rows.push(`Hardest worker: ${n.best}.`);
  } else rows.push('The office was dark and quiet. Nobody works the night shift yet.');
  rows.push(...n.events, ...n.news.map((t) => `Overnight: ${t}`));
  return rows;
}

export function renderNightReport(state: GameState): string[] {
  const rows = ['', `   ${bold('GOOD MORNING')}`, '', ...nightReportLines(state).flatMap((p, i) => [...(i > 0 ? [''] : []), ...wrapWords(p, 60).map((r) => `   ${r}   `)]), '', dim(' [enter] start the day')];
  const width = Math.max(...rows.map((r) => plainText(r).length)) + 2;
  const line = (text: string) => `|${text}${' '.repeat(Math.max(0, width - plainText(text).length))}|`;
  return [`+${'-'.repeat(width)}+`, ...rows.map(line), `+${'-'.repeat(width)}+`];
}
