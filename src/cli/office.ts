import { accounting, desk, elements, fengShui, furnitureKinds, managerBook, managerDesk, marketing, codebreaking, records, library, safe, safes, monkeyIcon, office as officeRules, research, hr, traits, workday, rent } from '../game/config';
import { menuBox } from './hiring';
import {
  storedFitting,
  departmentMonkeys,
  expansionSquares,
  roomFull,
  roomMaxSize,
  monkeyName,
  roomCost,
  roomGenre,
  roomlessDepartments,
  squareCost,
  squareRefund,
  footprint,
  pieceSize,
  drainCut,
  restBoost,
  happiness,
  cellAt,
  hidesBook,
  hidesManagerBook,
  deskOf,
  managerOf,
  slotDelay,
  officeOf,
  traitOf,
  researchers,
  hrStaff,
  marketers,
  codebreakers,
  recorders,
  clerks,
  annexTemps,
  roomDesks,
  codebreakingRoom,
  libraryBonus,
  unshelvedBooks,
  safeAt,
  lockOf,
  lockCombinations,
  knownCharacters,
  worksIn,
} from '../game/logic';
import { connectedRooms, doorAt, isHall, loungeOf, officeBounds, roomAt, servedBy, windowAt } from '../game/layout';
import { chiHappiness, chiRules, elementOf, emptySquares, officeChi, roomChi, roomRules } from '../game/fengshui';
import type { GameState, MonkeyState, Room, Side } from '../game/state';
import { departmentName, dyed, genreNames, hatOf, monkeyIconLegend, traitNow, worksInText } from './screen';
import { bold, coverBottom, roomTag, dim, furnitureColor, green, inverse, keyRow, shortKeyRow, padVisible, plainText, red, rule, titleBar, highlight } from './style';
import { formatAmount, formatNumber, formatPrice } from '../format';

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Widest the map may get: rooms are placed so the office fits (see office.mapWidth). */
export const officeMapWidth = officeRules.mapWidth * 4 + 1;

/** A square of the office map. (room is ignored: the square says which room it's in.) */
export type Cell = { x: number; y: number; room?: string };

/** A room's name: its department's, its department's manager's office, or Break room (numbered when there are several). */
export function roomName(state: GameState, room: Room): string {
  if (room.kind === 'department') {
    const g = roomGenre(state, room);
    // Justin, 2026-10-21: "Comedies Department", and "Office" only for a manager's office.
    return g ? `${departmentName(state, g)} Department` : 'Your Department';
  }
  if (room.kind === 'lab') return `${research.name} lab`;
  if (room.kind === 'hr') return `${hr.name} Department`;
  if (room.kind === 'marketing') return `${marketing.name} Department`;
  if (room.kind === 'codebreaking') return `${codebreaking.name} Department`;
  if (room.kind === 'library') return library.name;
  if (room.kind === 'records') return `${records.name} Department`;
  if (room.kind === 'accounting') return `${accounting.name} Department`;
  if (room.kind === 'annex') return hr.annexName;
  if (room.kind === 'office') return `${departmentName(state, room.department as keyof typeof genreNames) ?? 'Manager'} Office`;
  const breaks = state.office.filter((r) => r.kind === 'break');
  return breaks.length > 1 ? `Break room ${breaks.indexOf(room) + 1}` : 'Break room';
}

/**
 * Each room's label on the map (Justin, 2026-10-18): the first letter of its
 * name, or two letters where rooms share one (the initials of its first two
 * words, else its first two letters, else the letter and a number).
 */
export function roomLabels(state: GameState): Map<string, string> {
  const names = state.office.map((r) => roomName(state, r).toUpperCase());
  const first = names.map((n) => n[0] ?? '?');
  const out = new Map<string, string>();
  const used = new Set(first.filter((l, i) => first.indexOf(l) === i && first.lastIndexOf(l) === i));
  state.office.forEach((r, i) => {
    if (used.has(first[i]) && first.indexOf(first[i]) === first.lastIndexOf(first[i])) return out.set(r.id, first[i]);
    const words = names[i].split(/[^A-Z0-9]+/).filter(Boolean);
    const options = [
      words.length > 1 ? `${words[0][0]}${words[1][0]}` : '',
      `${first[i]}${words[words.length - 1]?.at(-1) ?? ''}`,
      names[i].replace(/[^A-Z0-9]/g, '').slice(0, 2),
      ...Array.from({ length: 9 }, (_, k) => `${first[i]}${k + 1}`),
    ].filter((o) => o.length === 2);
    const pick = options.find((o) => !used.has(o)) ?? `${first[i]}${i}`;
    used.add(pick);
    out.set(r.id, pick);
  });
  return out;
}

/** Who sits at each desk: furniture index -> monkey index (see deskOf). */
function deskSitters(state: GameState): Map<number, number> {
  const out = new Map<number, number>();
  state.monkeys.forEach((_, i) => {
    const f = deskOf(state, i);
    if (f !== undefined) out.set(f, i);
  });
  return out;
}

/** The furniture's glyph on the map. */
const kindOf = (kind: string) => (kind === desk.id ? desk : furnitureKinds.find((k) => k.id === kind));
const glyphOf = (kind: string) => (kind === desk.id ? desk.glyph : (furnitureKinds.find((k) => k.id === kind)?.glyph ?? '?'));

export const sideName: Record<Side, string> = { n: 'north', e: 'east', s: 'south', w: 'west' };

/** The name of a piece of furniture, lower case. */
export function furnitureName(state: GameState, index: number): string {
  const f = state.furniture[index];
  return f?.kind === desk.id ? 'desk' : f?.kind === managerDesk.id ? "manager's desk" : (furnitureKinds.find((k) => k.id === f?.kind)?.name ?? 'furniture').toLowerCase();
}

/** The room being grown: the one named, or (for true) the one under the cursor, else the first. */
function growingRoom(state: GameState, cursor: Cell | null, growing: string | boolean): Room | undefined {
  if (growing === true) return (cursor && roomAt(state, cursor.x, cursor.y)) || state.office[0];
  return growing ? state.office.find((r) => r.id === growing) : undefined;
}

/**
 * The whole office drawn top-down on one grid: rooms with their desks, who
 * sits where and the furniture, hallways between them, and doors (/) in the
 * walls. Each room's number sits in its top wall. `cursor` marks the selected
 * square; `held` is the furniture being moved (an index into
 * state.furniture), or -1; `growing` shows (as +) where a room can grow;
 * `heldDoor` is the wall of the cursor's square where a door being moved
 * would go. `shop`, when given, is the map's furniture shop: a popup over
 * the bottom of the map's screen.
 */
export function renderOffice(
  state: GameState,
  message = '',
  cursor: Cell | null = null,
  held = -1,
  growing: string | boolean = false,
  heldDoor: Side | null = null,
  columns = 0,
  shop = '',
  legend: number | null = null,
): string {
  if (shop) return coverBottom(renderOffice(state, '', cursor, held, growing, heldDoor, columns), shop, columns);
  const grow = growingRoom(state, cursor, growing);
  const options = grow ? expansionSquares(state, grow) : [];
  const b = officeBounds(state);
  const pad = grow || cursor ? 1 : 0;
  const [minX, maxX, minY, maxY] = [
    Math.min(b.minX - pad, cursor?.x ?? Infinity),
    Math.max(b.maxX + pad, cursor?.x ?? -Infinity),
    Math.min(b.minY - pad, cursor?.y ?? Infinity),
    Math.max(b.maxY + pad, cursor?.y ?? -Infinity),
  ];

  // What fills each square: a room id, 'hall', or '' for outside.
  const spaceOf = new Map<string, string>();
  for (const r of state.office) for (const [x, y] of r.cells) spaceOf.set(`${x},${y}`, r.id);
  for (const [x, y] of state.halls) spaceOf.set(`${x},${y}`, 'hall');
  const space = (x: number, y: number) => spaceOf.get(`${x},${y}`) ?? '';
  const wall = (ax: number, ay: number, bx: number, by: number) => space(ax, ay) !== space(bx, by);
  const sitter = deskSitters(state);

  // Which piece (an index into state.furniture) stands on each square; the one being moved stands at the cursor.
  const pieceAt = new Map<string, number>();
  state.furniture.forEach((f, i) => {
    const at = i === held ? cursor : f;
    if (at) for (const [x, y] of footprint({ ...f, x: at.x, y: at.y })) pieceAt.set(`${x},${y}`, i);
  });
  const piece = (x: number, y: number) => pieceAt.get(`${x},${y}`) ?? -1;
  /** Whether two squares hold the same bigger piece (drawn joined: C===C across, | down). */
  const joined = (ax: number, ay: number, bx: number, by: number) => piece(ax, ay) >= 0 && piece(ax, ay) === piece(bx, by);

  // The legend (Justin, 2026-10-18: hidden until [l], beside the map): the item under its cursor lights up on the map.
  const items = legendItems(state, sitter);
  const lit = legend !== null ? items[legend] : undefined;
  const litAt = (x: number, y: number) => {
    if (!lit?.square) return false;
    const f = piece(x, y);
    return lit.square(x, y, f >= 0 && f !== held ? f : -1);
  };

  const cell = (x: number, y: number): string => {
    const here = cursor?.x === x && cursor.y === y;
    const room = roomAt(state, x, y);
    const f = piece(x, y);
    let text: string;
    let wearer: MonkeyState | undefined; // a monkey in a hat sits here: its hat shows in its dye
    const monkey = f >= 0 && f !== held ? state.monkeys[sitter.get(f) ?? -1] : undefined;
    if (f >= 0 && state.furniture[f].kind === desk.id && f !== held) {
      text = !monkey ? '[ ]' : `${hatOf(monkey) ?? '['}${monkeyIcon}${monkey.manager ? '&' : ']'}`;
      if (monkey && monkey.hat) wearer = monkey;
    } else if (monkey) {
      // A manager at the manager's desk.
      text = `${hatOf(monkey) ?? '{'}${monkeyIcon}&`;
      if (monkey && monkey.hat) wearer = monkey;
    } else if (f >= 0) {
      const left = joined(x - 1, y, x, y) ? '=' : ' ';
      const right = joined(x, y, x + 1, y) ? '=' : ' ';
      text = `${left}${glyphOf(state.furniture[f].kind)}${right}`;
      if (!here && litAt(x, y)) return inverse(text);
      if (!here) return furnitureColor(kindOf(state.furniture[f].kind)?.color, text);
    } else if (!room) text = options.some(([ox, oy]) => ox === x && oy === y) ? ' + ' : '   ';
    else text = ' . ';
    if (here) return `>${text[1]}<`;
    if (litAt(x, y)) return inverse(text);
    return wearer ? dyed(wearer, text) : text;
  };
  // Walls run between squares of different spaces; + only where they turn or meet.
  const corner = (x: number, y: number) => {
    const up = wall(x - 1, y - 1, x, y - 1);
    const down = wall(x - 1, y, x, y);
    const left = wall(x - 1, y - 1, x - 1, y);
    const right = wall(x, y - 1, x, y);
    if ((up || down) && (left || right)) return '+';
    return up || down ? '|' : left || right ? '-' : ' ';
  };
  // Each room's label goes in the wall above its first square that has no door.
  const labels = new Map<string, string>();
  const names = roomLabels(state);
  state.office.forEach((r) => {
    const top = [...r.cells].filter(([x, y]) => !r.cells.some(([cx, cy]) => cx === x && cy === y - 1));
    const [x, y] = top.sort((a, c) => a[1] - c[1] || a[0] - c[0]).find(([tx, ty]) => !doorAt(state, tx, ty, 'n') && !windowAt(state, tx, ty, 'n')) ?? top[0];
    labels.set(`${x},${y}`, names.get(r.id) ?? '?');
  });
  // A door being moved shows where it would go, on the cursor's square.
  const preview = (x: number, y: number, side: Side) => {
    if (!heldDoor || !cursor) return false;
    const [dx, dy] = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[heldDoor];
    const flip: Record<Side, Side> = { n: 's', e: 'w', s: 'n', w: 'e' };
    return (cursor.x === x && cursor.y === y && heldDoor === side) || (cursor.x + dx === x && cursor.y + dy === y && flip[heldDoor] === side);
  };
  const isDoor = (x: number, y: number, side: Side) => !!doorAt(state, x, y, side) || preview(x, y, side);
  // A window in the wall above square x, y, or left of it (stored from the room's side).
  const windowAbove = (x: number, y: number) => !!windowAt(state, x, y, 'n') || !!windowAt(state, x, y - 1, 's');
  const windowLeft = (x: number, y: number) => !!windowAt(state, x, y, 'w') || !!windowAt(state, x - 1, y, 'e');
  const hWall = (x: number, y: number) => {
    if (!wall(x, y - 1, x, y)) return preview(x, y, 'n') ? ' / ' : joined(x, y - 1, x, y) ? ' | ' : '   ';
    if (isDoor(x, y, 'n')) return lit?.wall === 'door' ? inverse('-/-') : '-/-';
    const label = labels.get(`${x},${y}`);
    if (label) return lit?.room && roomAt(state, x, y)?.id === lit.room ? inverse(`-${label}`.padEnd(3, '-')) : `-${roomTag(label)}${label.length < 2 ? '-' : ''}`;
    return windowAbove(x, y) ? (lit?.wall === 'window' ? inverse('===') : '===') : '---';
  };
  const lines: string[] = [];
  for (let y = minY; y <= maxY + 1; y++) {
    let line = '';
    for (let x = minX; x <= maxX; x++) line += corner(x, y) + hWall(x, y);
    lines.push((line + corner(maxX + 1, y)).trimEnd());
    if (y > maxY) break;
    let row = '';
    for (let x = minX; x <= maxX + 1; x++) {
      const lightWall = (t: string, kind: 'door' | 'window') => (lit?.wall === kind ? inverse(t) : t);
      row += wall(x - 1, y, x, y) ? (isDoor(x, y, 'w') ? lightWall('/', 'door') : windowLeft(x, y) ? lightWall(':', 'window') : '|') : preview(x, y, 'w') ? '/' : joined(x - 1, y, x, y) ? '=' : ' ';
      if (x <= maxX) row += cell(x, y);
    }
    lines.push(row.trimEnd());
  }
  while (lines.length > 0 && lines[0] === '') lines.shift();
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();

  if (legend !== null) besideMap(lines, items.map((i) => i.text), legend, columns);

  const underCursor = cursor ? roomAt(state, cursor.x, cursor.y) : undefined;
  const pieceHere = cursor && underCursor ? piece(cursor.x, cursor.y) : -1;
  const where = !cursor
    ? ''
    : underCursor
      ? `Cursor: ${roomName(state, underCursor)}${pieceHere >= 0 && pieceHere !== held ? `, ${furnitureName(state, pieceHere)}` : ''}.`
      : isHall(state, cursor.x, cursor.y)
        ? 'Cursor: hallway.'
        : 'Cursor: outside.';
  const keys: [string, string][][] = legend !== null
    ? [[['arrows', 'choose'], ['l', 'close the legend'], ['esc', 'close']]]
    : grow
    ? [[['arrows', 'move'], ['enter', 'buy this square'], ['v', 'sell this square'], ['x', 'done']]]
    : held >= 0
      ? (() => {
          const [w, h] = pieceSize(state.furniture[held].kind, state.furniture[held].turned);
          return [[['arrows', 'move'], ['<>', 'room'], ['space', 'put it down'], ...(w * h > 1 ? [['r', 'turn'] as [string, string]] : []), ['i', 'inspect'], ['esc', 'cancel']]];
        })()
      : heldDoor
        ? [[['arrows', 'move'], ['space', 'put it in'], ['r', 'next wall'], ['esc', 'cancel']]]
        : [];
  const doing = grow
    ? roomFull(grow)
      ? `The ${roomName(state, grow)} is as big as it can get (${roomMaxSize(grow)} squares)${grow.bought ? `: [v] on one of the ${grow.bought} bought sells it back for ${formatPrice(squareRefund(state))} Sentences` : ''}.`
      : `Growing the ${roomName(state, grow)} (${grow.cells.length}/${roomMaxSize(grow)} squares): move to a + and press [enter] to buy that square${grow.bought ? `, or onto one of the ${grow.bought} bought ([v] sells it back for ${formatPrice(squareRefund(state))} Sentences)` : ''}.`
    : held >= 0
      ? (() => {
          const [w, h] = pieceSize(state.furniture[held].kind, state.furniture[held].turned);
          return `Moving the ${furnitureName(state, held)}${w * h > 1 ? ` (${w} x ${h} squares, from the top left)` : ''}.`;
        })()
      : heldDoor
        ? `Moving a door: the ${sideName[heldDoor]} wall of this square.`
        : '';
  return [
    titleBar(state, 'Office', columns),
    '',
    ...lines,
    '',
    ...roomTable(state, columns),
    ...roomlessDepartments(state).map((g) => red(` The ${departmentName(state, g)} department needs a room: press [n] to open it.`)),
    '',
    ` ${label(`New room ${bold(formatPrice(roomCost(state)))} Sentences`, roomCost(state), state.sentences)}   ${label(`One more square ${bold(formatPrice(squareCost(state)))} Sentences`, squareCost(state), state.sentences)}`,
    '',
    ...(doing ? [` ${doing}`] : where ? [dim(` ${where}`)] : []),
    ...(message ? [` ${bold(message)}`] : []),
    rule(columns),
    ...(keys.length > 0 ? keys.map((k) => keyRow(k, columns)) : [shortKeyRow(officeKeys(state), ['arrows', 'space', 'f', 'r', 'n', 'esc'], columns, 'all keys and help')]),
  ].join('\n');
}

/** Every key of the office map (when nothing is in hand); its key row shows the main ones, and [/] opens the help page, which lists them all. */
export function officeKeys(state: GameState): [string, string][] {
  return [
    ['arrows', 'move'], ['<>', 'room'], ['space', 'pick up'], ['l', 'legend'], ['f', 'furniture'], ['p', 'put out'], ['s', 'store'], ['v', 'sell'], ['i', 'inspect'], ['x', 'grow'],
    ['r', 'build a room'], ['n', 'open a department'], ['m', 'move room'], ['d', 'door'], ['w', 'window'], ['h', 'hallway'],
    ...(state.fengShuiBook ? [['b', 'book'] as [string, string]] : []), ...(state.managerBook ? [['e', 'employees'] as [string, string]] : []),
    ['esc', 'back'],
  ];
}

/**
 * The office's rooms as a table: each room's label (as on the map), name and
 * size, its chi once the feng shui book is read, then for a department's room
 * its lounge, what its furniture does for it and who works there, and for a
 * break room the departments it is the lounge of. A room with no way in shows
 * in red. On a screen `columns` wide, a long list of monkeys ends "+N more".
 */
function roomTable(state: GameState, columns = 0): string[] {
  const open = connectedRooms(state);
  const names = roomLabels(state);
  const rows = state.office.map((r) => {
    const g = r.kind === 'department' ? roomGenre(state, r) : undefined;
    const lounge = r.kind === 'department' ? loungeOf(state, r) : undefined;
    const boss = r.kind === 'office' ? managerOf(state, r.department as never) : undefined;
    const effects =
      r.kind === 'office'
        ? boss
          ? `a slot every ${slotDelay(state, boss).toFixed(1)}s`
          : '-'
        : r.kind === 'library'
        ? libraryBonus(state) > 0
          ? `+${pct(libraryBonus(state))} bananas`
          : '-'
        : r.kind !== 'department'
        ? '-'
        : [
            ...(drainCut(state, g) > 0 ? [`tire ${pct(drainCut(state, g))} slower`] : []),
            ...(restBoost(state, g) > 0 ? [`+${pct(restBoost(state, g) * workday.refreshPerRest)} typing after breaks`] : []),
            ...(happiness(state, g) > 0 ? [`+${pct(happiness(state, g))} happy`] : []),
          ].join(', ') || '-';
    return {
      locked: !open.has(r.id),
      cols: [
        names.get(r.id) ?? '?',
        roomName(state, r),
        `${r.cells.length}/${roomMaxSize(r)}`,
        ...(state.fengShuiBook ? [r.kind === 'lab' || r.kind === 'hr' || r.kind === 'marketing' || r.kind === 'codebreaking' || r.kind === 'library' || r.kind === 'records' || r.kind === 'accounting' || r.kind === 'annex' ? '-' : pct(roomChi(state, r))] : []),
        r.kind !== 'department' ? '-' : lounge ? roomName(state, lounge) : 'none',
        open.has(r.id) ? effects : 'NO WAY IN: add a door or hallway',
      ],
      // A break room's "who" is the departments it's the lounge of.
      who:
        r.kind === 'lab'
          ? researchers(state).map((k) => monkeyName(state, k))
          : r.kind === 'hr'
          ? hrStaff(state).map((k) => monkeyName(state, k))
          : r.kind === 'marketing'
          ? marketers(state).map((k) => monkeyName(state, k))
          : r.kind === 'codebreaking'
          ? codebreakers(state).map((k) => monkeyName(state, k))
          : r.kind === 'records'
          ? recorders(state).map((k) => monkeyName(state, k))
          : r.kind === 'accounting'
          ? clerks(state).map((k) => monkeyName(state, k))
          : r.kind === 'annex'
          ? [...annexTemps(state).map((k) => `${monkeyName(state, k)} (temp)`), `${roomDesks(state, r).length - annexTemps(state).length} free desks`]
          : r.kind === 'library'
          ? [`${state.shelved.length - unshelvedBooks(state)} books in ${Math.max(1, state.galleries)} galleries ([i] to go in)`]
          : r.kind === 'office'
          ? [boss ? `${monkeyName(state, state.monkeys.indexOf(boss))} (manager)` : 'no manager yet']
          : r.kind === 'department'
          ? departmentMonkeys(state, g)
              .filter((k) => !(state.monkeys[k].manager && officeOf(state, g)))
              .map((k) => monkeyName(state, k))
          : [`lounge of ${servedBy(state, r).map((d) => roomName(state, d)).join(', ') || 'no department'}`],
    };
  });
  const headings = ['#', 'ROOM', 'SIZE', ...(state.fengShuiBook ? ['CHI'] : []), 'LOUNGE', 'EFFECTS'];
  const right = (c: number) => c === 0 || c === 2 || (state.fengShuiBook && c === 3);
  const widths = headings.map((h, c) => Math.max(h.length, ...rows.map((r) => r.cols[c].length)));
  const line = (cols: string[]) => ' ' + cols.map((t, c) => (right(c) ? t.padStart(widths[c]) : t.padEnd(widths[c]))).join('  ');
  // Who works in each room goes in a last column, or under each room when the screen leaves too little room for it.
  const start = line(headings).length + 2;
  const own = columns > 0 && start + 16 >= columns && rows.some((r) => start + r.who.join(', ').length >= columns);
  const at = own ? 5 + widths[0] : start;
  return [
    dim(own ? line(headings).trimEnd() : `${line(headings)}  WHO`),
    ...rows.flatMap(({ locked, cols, who }) => {
      // Names that would still run off the screen end with how many more there are.
      let names = who.join(', ');
      for (let shown = who.length - 1; columns > 0 && shown > 0 && at + names.length >= columns; shown--)
        names = `${who.slice(0, shown).join(', ')} +${who.length - shown} more`;
      const text = own ? [line(cols).trimEnd(), ...(names ? [' '.repeat(at) + names] : [])] : [`${line(cols)}  ${names}`.trimEnd()];
      return locked ? text.map(red) : text;
    }),
  ];
}

/** How rooms, lounges and feng shui work: the office map's [/] page. */
export function renderOfficeHelp(state: GameState, columns = 0): string {
  return [
    titleBar(state, 'Office help', columns),
    '',
    dim(' KEYS ON THE MAP'),
    ...officeKeys(state).map(([k, what]) => `   ${bold(`[${k}]`.padEnd(9))} ${what}`),
    '',
    dim(' ROOMS'),
    "   Each monkey gets a desk in its department's room.",
    "   A manager works in its department's office: a small room next door,",
    "   with a door between them and a manager's desk (D).",
    `   ${research.name} researchers work in the ${research.name} lab.`,
    '   Every room needs a way in from your first room: doors (/) and hallways.',
    '   Rooms are labelled on the map by their first letter (two when they share one).',
    '   [l] opens the legend beside the map: arrows choose an item to light it up on the map.',
    '   A room grows one square at a time ([x] on the map), up to a most for its kind',
    '   (the SIZE column: squares now / most).',
    '   While growing, [v] sells back a square you bought onto it, for what the',
    '   last square cost. A room never gets smaller than it came.',
    '   [v] on an empty square sells the whole room, if no monkeys work there',
    '   (departments and break rooms). Furniture on a square or room you sell',
    '   goes to your inventory.',
    "   [r] builds a room (a break room, a manager's office, the library);",
    '   [n] opens a department, with its room. Both go where you put them: arrows, then [enter].',
    '   [m] picks up the room under the cursor, with everything in it, to move it.',
    '   Windows (: or ===) go in walls that face outside.',
    '',
    dim(' LOUNGES'),
    '   A department enjoys the furniture in its own room and in its lounge:',
    '   the nearest break room by a door or hallway. When two are as near,',
    '   the bigger one wins, then the more furnished.',
    '   Furniture makes monkeys happy: more bananas, slower tiring, faster recovery.',
    '   Buy it here with [f]. [p] puts out a piece from your inventory',
    '   in the room under the cursor.',
    ...(state.fengShuiBook
      ? ['', dim(' FENG SHUI'), `   Office chi ${pct(officeChi(state))} adds +${pct(chiHappiness(state))} happiness everywhere.`, '   [b] on the map opens the book: what each room needs for good chi.']
      : []),
    '',
    rule(columns),
    keyRow([['esc', 'back']]),
  ].join('\n');
}

/**
 * What inspecting a square of the office map shows: the piece being held, or
 * the one there (a desk says who sits at it), else a window in its walls, else
 * nothing of interest. `book` is the piece hiding the feng shui book, or -1.
 */
/**
 * The books found so far (Justin, 2026-10-16: every bookshelf is the home of
 * the game's lore): inspecting any bookshelf lists them to read again. New
 * books and texts go here as they're added.
 */
export function libraryBooks(state: GameState): { id: 'fengshui' | 'manager'; title: string }[] {
  return [
    ...(state.fengShuiBook ? [{ id: 'fengshui' as const, title: fengShui.title }] : []),
    ...(state.managerBook ? [{ id: 'manager' as const, title: managerBook.title }] : []),
  ];
}

export function inspectSquare(state: GameState, x: number, y: number, held = -1): { text: string; book: number; shelf?: boolean; choices?: string[] } {
  const room = roomAt(state, x, y);
  const spot = held >= 0 ? held : room ? cellAt(state, room.id, x, y) : 'floor';
  if (typeof spot === 'number') {
    const f = state.furniture[spot];
    const who = deskSitters(state).get(spot);
    const sits = who === undefined ? [] : [`${monkeyName(state, who)}'s desk.`, ...(state.managerBook ? [traitSentence(state, who)] : [])];
    if (f.kind === desk.id) return { text: [...(who === undefined ? ['An empty desk.'] : sits), desk.description].join(' '), book: -1 };
    if (f.kind === safe.id) return { text: safeText(state, spot), book: -1 };
    const k = furnitureKinds.find((x) => x.id === f.kind);
    const found = hidesBook(state, spot) ? fengShui.found : hidesManagerBook(state, spot) ? managerBook.found : '';
    const shelf = f.kind === fengShui.hiddenIn ? libraryBooks(state) : [];
    return {
      text: [
        ...(f.kind === managerDesk.id ? sits : []),
        k?.description ?? fengShui.nothing,
        ...(k && (k.drain || k.rest || k.happiness) && room && !worksIn(k.id, room.kind) ? [`Here it only counts for feng shui: it works in ${worksInText(k)}.`] : []),
        ...(found ? [found] : []),
      ].join('  '),
      book: found || shelf.length > 0 ? spot : -1,
      // What you can read here, for a popup menu.
      choices: [...(found ? ['[y] read it'] : []), ...shelf.map((b, i) => `[${i + 1}] ${b.title}`)],
      ...(shelf.length > 0 ? { shelf: true } : {}),
    };
  }
  if (room && (['n', 'e', 's', 'w'] as Side[]).some((s) => windowAt(state, x, y, s))) return { text: fengShui.window, book: -1 };
  return { text: fengShui.nothing, book: -1 };
}

/** What inspecting a safe shows: how Codebreaking is getting on with it, or what it held. */
export function safeText(state: GameState, index: number): string {
  const s = safeAt(state, index);
  const room = state.office.find((r) => r.id === state.furniture[index]?.room);
  if (room?.kind !== 'office') return safes.outside;
  if (!s) return safes.found;
  if (s.open) return `${safes.open} ${s.held}`;
  const at = codebreakingRoom(state)
    ? state.codebreakFocus === Object.keys(state.safes).find((g) => state.safes[g] === s)
      ? `${codebreaking.name} is on it: ${formatNumber(Math.floor(s.tries))} combinations tried.`
      : `${codebreaking.name} is working on another safe ([space] shop, Staff store, to switch).`
    : `Perhaps a ${codebreaking.name} Department could crack it (office map, [n]).`;
  // Codebreaking's manager works out a lock's first characters (Justin, 2026-12-04).
  const known = knownCharacters(state, s.level);
  const hint = known > 0 ? ` ${codebreaking.name}'s manager has worked out that it starts ${s.combo.slice(0, known)}.` : '';
  return `${safes.found} Its lock: ${lockOf(s.level).name} (${formatAmount(lockCombinations(s.level))} combinations).${hint} ${at}`;
}

/** A sentence on a monkey's trait, for once the manager's book is read: "Bo is a night owl: ... (now +15% speed)". */
function traitSentence(state: GameState, i: number): string {
  const m = state.monkeys[i];
  const t = traitOf(m);
  if (!t) return '';
  return `${monkeyName(state, i)} is ${/^[aeiou]/i.test(t.name) ? 'an' : 'a'} ${t.name.toLowerCase()} (${traitNow(state, m)}).`;
}

/**
 * The manager's book: every trait and what it does, then each monkey's, and
 * what it's doing for the monkey right now.
 */
export function renderManagerBook(state: GameState, columns = 0): string {
  const width = Math.max(...traits.map((t) => t.name.length));
  const nameWidth = Math.max(4, ...state.monkeys.map((_, i) => monkeyName(state, i).length));
  const staff = state.monkeys.map((m, i) => {
    const t = traitOf(m);
    return `  ${monkeyName(state, i).padEnd(nameWidth)}  ${(t?.name ?? '?').padEnd(width)}  ${traitNow(state, m)}${m.manager ? dim('  (manager)') : ''}`;
  });
  return [
    titleBar(state, "Manager's book", columns),
    '',
    ` ${bold(managerBook.title)}`,
    '',
    dim(' "No two monkeys are alike. Learn what each one needs, and give it that."'),
    '',
    dim(' TRAITS'),
    ...traits.map((t) => `  ${t.name.padEnd(width)}  ${t.text}`),
    '',
    dim(' YOUR MONKEYS'),
    ...staff,
    '',
    rule(columns),
    keyRow([['e', 'back to the map'], ['esc', 'back']], columns),
  ].join('\n');
}

/** The feng shui book: the five rules, space and variety, the elements, and what each room keeps and lacks. */
export function renderFengShuiBook(state: GameState): string {
  const kinds = [desk, ...furnitureKinds];
  const byElement = elements.map((e) => {
    const names = kinds.filter((k) => elementOf(k.id) === e).map((k) => k.name.toLowerCase());
    return `  ${e[0].toUpperCase()}${e.slice(1).padEnd(6)} ${names.join(', ')}`;
  });
  const open = connectedRooms(state);
  const names = roomLabels(state);
  const rooms = state.office.flatMap((r) => {
    if (r.kind === 'office') return []; // offices are too small to count
    const kept = roomRules(state, r);
    const lacks = chiRules.filter((x) => !kept[x.id]).map((x) => x.name);
    const state_ = open.has(r.id) ? (lacks.length === 0 ? 'perfect' : `lacks ${lacks.join(', ')}`) : 'no way in: it counts for nothing';
    return `  ${(names.get(r.id) ?? '?').padStart(2)} ${roomName(state, r).padEnd(18)} chi ${pct(roomChi(state, r)).padStart(4)}   ${String(emptySquares(state, r)).padStart(3)} empty   ${state_}`;
  });
  return [
    '=== The Way of the Typewriter: feng shui for monkeys ===',
    '',
    '"Chi enters by the door, wanders the room, and leaves the way it came.',
    ' A monkey who cannot see the door will never truly rest."',
    '',
    'General guidelines for placing furniture. The more of the five a room follows, the better',
    `its chi; good chi across the office makes every monkey happier, up to +${pct(fengShui.maxHappiness)}.`,
    '',
    ...chiRules.map((x) =>
      x.department === x.break
        ? `  ${x.name.padEnd(8)} ${x.department}.`
        : `  ${x.name.padEnd(8)} ${x.department}; in a break room, ${x.break}.`,
    ),
    '',
    '"An empty square is not wasted: it is where chi gathers its strength."',
    `  Space    every empty square in a department's room and lounge makes their furniture`,
    `           x${fengShui.perEmptySquare} stronger, up to x${fengShui.maxSpaceFactor} in all.`,
    `  Variety  every different piece in them adds +${pct(fengShui.perKind)} pay and break speed. Repeats cost nothing.`,
    '',
    'The elements:',
    ...byElement,
    '',
    ...rooms,
    '',
    `Office chi ${pct(officeChi(state))}: +${pct(chiHappiness(state))} happiness.`,
    '',
    '[b] or [esc] back to the map',
  ].join('\n');
}

/** A price's label: green when you can afford it, dim when you can't. */
function label(text: string, cost: number, have: number): string {
  return have >= cost ? green(text) : dim(text);
}

/** The popup of furniture in your inventory that fits in a room (Justin, 2026-10-18), with how many of each and their size. */
export function renderFurniturePicker(state: GameState, roomId: string, cursor = -1): string[] {
  const room = state.office.find((r) => r.id === roomId);
  const rows = storedFitting(state, roomId).map((id) => {
    const kind = furnitureKinds.find((k) => k.id === id)!;
    const [w, h] = pieceSize(id);
    const count = state.stored.furniture[id];
    return `${furnitureColor(kind.color, kind.glyph)} ${kind.name}${count > 1 ? ` x${count}` : ''}${w * h > 1 ? dim(` (${w} x ${h})`) : ''}`;
  });
  const empty = Object.values(state.stored.furniture).some((n) => n > 0) ? 'Nothing in your inventory fits in this room.' : 'No furniture in your inventory: [s] puts a piece away.';
  return menuBox(`Furniture for the ${room ? roomName(state, room) : 'room'}`, rows, cursor, empty);
}

/** How many lines the office map's legend has. */
export function legendSize(state: GameState): number {
  return legendItems(state, deskSitters(state)).length;
}

/** One line of the office map's legend, and which squares (or walls, or a room's label) it lights up. */
type LegendItem = { text: string; square?: (x: number, y: number, piece: number) => boolean; wall?: 'door' | 'window'; room?: string };

/** The legend's lines: each room by its label, the kinds of monkey and desk, doors, windows, then each kind of furniture in the office. */
function legendItems(state: GameState, sitter: Map<number, number>): LegendItem[] {
  const labels = roomLabels(state);
  const at = (f: number) => (f >= 0 ? state.monkeys[sitter.get(f) ?? -1] : undefined);
  const isDesk = (f: number) => f >= 0 && state.furniture[f].kind === desk.id;
  const [plain, boss, hatted] = monkeyIconLegend;
  return [
    ...state.office.map((r) => ({ text: `${labels.get(r.id) ?? '?'} ${roomName(state, r)}`, room: r.id, square: (x: number, y: number) => roomAt(state, x, y)?.id === r.id })),
    { text: plain, square: (_x, _y, f) => !!at(f) && !at(f)!.manager },
    { text: boss, square: (_x, _y, f) => !!at(f)?.manager },
    { text: hatted, square: (_x, _y, f) => !!at(f)?.hat },
    { text: '[ ] free desk', square: (_x, _y, f) => isDesk(f) && !at(f) },
    { text: '/ door', wall: 'door' },
    { text: '=== : window', wall: 'window' },
    ...[managerDesk, ...furnitureKinds]
      .filter((k) => k.id !== desk.id && state.furniture.some((f) => f.kind === k.id))
      .map((k) => ({ text: `${k.glyph} ${k.name.toLowerCase()}`, square: (_x: number, _y: number, f: number) => f >= 0 && state.furniture[f].kind === k.id && !at(f) })),
  ];
}

/**
 * Lays the legend beside the map's lines, as high as the map, in two columns
 * (filled left then right, row by row). A legend taller than the map scrolls
 * to keep its cursor in view, with ^ and v marks for what's out of sight.
 */
function besideMap(lines: string[], items: string[], cursor: number, columns = 0): void {
  const mapWidth = Math.max(0, ...lines.map((l) => plainText(l).length));
  while (lines.length < 3) lines.push('');
  const height = lines.length;
  const room = Math.max(24, (columns || 80) - mapWidth - 4);
  const width = Math.max(10, Math.floor((room - 2) / 2));
  const clip = (t: string) => (t.length <= width ? t : `${t.slice(0, width - 3)}...`);
  const cell = (k: number) => {
    const t = items[k];
    if (t === undefined) return '';
    return k === cursor ? highlight(clip(t).padEnd(width)) : clip(t).padEnd(width);
  };
  const total = Math.ceil(items.length / 2);
  const scrolls = total > height;
  const shown = scrolls ? Math.max(1, height - 2) : height;
  const at = Math.floor(Math.max(0, cursor) / 2);
  const top = scrolls ? Math.max(0, Math.min(at - Math.floor(shown / 2), total - shown)) : 0;
  const rows: string[] = [];
  if (scrolls) rows.push(top > 0 ? dim(`^ ${top * 2} more above`) : '');
  for (let r = top; r < top + shown; r++) rows.push(`${cell(r * 2)}  ${cell(r * 2 + 1)}`.trimEnd());
  if (scrolls) rows.push(top + shown < total ? dim(`v ${Math.max(0, items.length - (top + shown) * 2)} more below`) : '');
  rows.forEach((r, k) => {
    if (k < lines.length) lines[k] = `${padVisible(lines[k], mapWidth)}   ${r}`.trimEnd();
  });
}

/** The office map with the lights off (Justin, 2026-12-02: unpaid rent "turns the lights off"): dark, nothing to see or do. */
export function renderLightsOff(state: GameState, columns = 0): string {
  return [
    titleBar(state, 'Office', columns),
    '',
    ...Array<string>(8).fill(''),
    `   ${dim('It is too dark to see anything.')}`,
    '',
    `   ${bold(rent.lightsOffText)}`,
    `   ${dim('Pay the rent in the shop: Payroll, Pay the rent.')}`,
    ...Array<string>(8).fill(''),
    rule(columns),
    keyRow([['esc', 'back']], columns),
  ].join('\n');
}
