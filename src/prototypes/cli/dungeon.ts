/**
 * The dungeon expeditions prototype: `npm run proto:dungeon`. Separate from
 * the main game: it never reads or writes the game's saves, only its own
 * dungeon.json (DUNGEON_SAVE=/tmp/x.json for a throwaway one).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fileStorage } from '../../cli/fileStorage';
import { createKeyStream } from '../../cli/keys';
import { dim } from '../../cli/style';
import { setLexicon } from '../../game/grammar';
import { Dictionary } from '../../game/words';
import { advance, canPlayRoom, classOf, classes, dungeon, giveHeadStart, holdItem, leaveRun, loadDungeon, moveMonkey, setClass, startRun, takeRoom, teamIndexes, toggleTeam } from '../dungeon';
import { classRows, gearRows, monkeyMenu, officeActions, officeOrder, renderDungeon, runChoices, type DungeonView, type Popup } from './dungeonScreen';

const storage = fileStorage(resolve(process.env.DUNGEON_SAVE ?? 'dungeon.json'));
const speeds = [1, 60, 600];
const dataFile = (p: string) => fileURLToPath(new URL(`../../../data/${p}`, import.meta.url));
const words = readFileSync(dataFile('words.txt'), 'utf8').split('\n').map((w) => w.trim().toUpperCase()).filter(Boolean);
const dict = new Dictionary(words, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
setLexicon(readFileSync(dataFile('lexicon.txt'), 'utf8').split('\n'));

function load(): { state: unknown; ahead: number } {
  try {
    const raw = storage.read();
    const data = raw ? JSON.parse(raw) : {};
    return { state: data.state, ahead: typeof data.ahead === 'number' ? data.ahead : 0 };
  } catch {
    return { state: undefined, ahead: 0 };
  }
}

const saved = load();
let ahead = saved.ahead;
const now = () => Date.now() + ahead;
const view: DungeonView = { screen: 'office', state: loadDungeon(saved.state, now()), cursor: 0, offerCursor: 0, runCursor: 0, reportAt: 0, speed: 1 };
if (!view.state.typed.length) giveHeadStart(view.state, dict);
const persist = () => storage.write(JSON.stringify({ state: view.state, ahead }, null, 2));

function draw() {
  process.stdout.write('\x1b[H\x1b[2J' + renderDungeon(view, now()).split('\n').join('\x1b[K\n'));
}

function quit() {
  persist();
  process.stdout.write('\x1b[?25h\n');
  process.stdin.setRawMode(false);
  process.exit(0);
}

const say = (ok: boolean, yes: string, no: string) => (view.message = ok ? yes : no);

function openReports() {
  view.reportAt = 0;
  view.screen = 'reports';
}

/** Catches up to the clock; a run that comes home opens its report. */
function catchUp() {
  const before = view.state.reports.length;
  advance(view.state, now(), dict);
  if (view.state.reports.length > before && !view.popup && (view.screen === 'run' || view.screen === 'office')) openReports();
}

const popup = (p: Popup) => (view.popup = p);
const confirm = (id: string, title: string, note: string[] = []) => popup({ id, title, rows: [], cursor: 0, confirm: true, note });

/** Return on the office menu's row. */
function selectOffice() {
  const s = view.state;
  const order = officeOrder(s);
  if (view.cursor < order.length) {
    const i = order[view.cursor];
    const items = monkeyMenu(s, i);
    if (!items.length) view.message = `${s.monkeys[i].name} is out in the dungeon.`;
    else popup({ id: 'monkey', title: s.monkeys[i].name, rows: items.map((x) => x.label), cursor: 0, data: i });
    return;
  }
  const a = officeActions(view)[view.cursor - order.length];
  if (!a) return;
  if (a.id === 'board') {
    view.offerCursor = 0;
    view.screen = 'board';
  } else if (a.id === 'run') openRun();
  else if (a.id === 'reports') openReports();
  else if (a.id === 'stash') view.screen = 'stash';
  else if (a.id === 'speed') view.speed = speeds[(speeds.indexOf(view.speed) + 1) % speeds.length];
  else if (a.id === 'jump' && s.run) ahead += Math.max(0, (s.run.mode === 'auto' && s.run.nextAt < s.run.endsAt ? s.run.nextAt : s.run.endsAt) - now());
  else if (a.id === 'quit') confirm('quit', 'Quit the prototype?');
}

function openRun() {
  view.runCursor = 0;
  view.screen = 'run';
}

/** Return on a popup's row (or yes on a confirm). */
function selectPopup(p: Popup) {
  const s = view.state;
  const i = p.data ?? -1;
  view.popup = undefined;
  if (p.id === 'quit') quit();
  else if (p.id === 'monkey') {
    const item = monkeyMenu(s, i)[p.cursor];
    const m = s.monkeys[i];
    if (item?.id === 'move') {
      say(moveMonkey(s, i), `${m.name} moves to ${m.department === 'typing' ? 'Typing' : 'the Expeditions Department'}.`, `The Expeditions Department has ${dungeon.seats} seats.`);
      view.cursor = officeOrder(s).indexOf(i);
    } else if (item?.id === 'class') popup({ id: 'class', title: `${m.name}'s class`, rows: classRows(), cursor: Math.max(0, classes.findIndex((c) => c.id === m.class) + 1), data: i, note: [dim('A class changes its stats everywhere, typing included.')] });
    else if (item?.id === 'team') say(toggleTeam(s, i), m.onTeam ? `${m.name} is on the team.` : `${m.name} is off the team.`, !m.class ? 'It needs a class first.' : `A team is ${dungeon.teamSize} at most.`);
    else if (item?.id === 'gear') popup({ id: 'gear', title: `${m.name}'s gear`, rows: gearRows(s), cursor: 0, data: i, note: [dim(`Gear counts fully with its class's kind (${classOf(m)?.gear ?? 'none yet'}), half otherwise.`)] });
  } else if (p.id === 'class') say(setClass(s, i, p.cursor ? classes[p.cursor - 1].id : null), `${s.monkeys[i].name}: ${classOf(s.monkeys[i])?.name ?? 'no class'}.`, 'No change.');
  else if (p.id === 'gear') say(holdItem(s, i, p.cursor - 1), `${s.monkeys[i].name} holds ${s.monkeys[i].gear?.name ?? 'nothing'}.`, 'No change.');
  else if (p.id === 'offer') {
    const name = dungeon.offers[s.offers[view.offerCursor].offer].name;
    if (p.cursor === 0) confirm('send-play', `Join them in the ${name} dungeon?`, [dim('You play every room now, about a minute.'), dim('Then the run carries on as a timer before the loot comes home.')]);
    else confirm('send-auto', `Send them into the ${name} dungeon alone?`, [dim('The team decides every room. You hear how it went when they are back.')]);
  } else if (p.id === 'send-auto' || p.id === 'send-play') {
    if (startRun(s, view.offerCursor, p.id === 'send-play' ? 'play' : 'auto', now())) openRun();
  } else if (p.id === 'leave') {
    say(leaveRun(s, now()), 'The team carries on alone.', 'No change.');
    view.screen = 'office';
  }
}

function onKey(_str: string | undefined, key: { name?: string; ctrl?: boolean }) {
  if (key.ctrl && key.name === 'c') quit();
  const s = view.state;
  const enter = key.name === 'return' || key.name === 'enter';
  const back = key.name === 'escape' || key.name === 'backspace';
  const up = key.name === 'up';
  const down = key.name === 'down';
  const step = (at: number, rows: number) => (up ? (at - 1 + rows) % rows : (at + 1) % rows);
  view.message = undefined;
  const p = view.popup;
  if (p) {
    if (back) view.popup = undefined;
    else if (enter) selectPopup(p);
    else if ((up || down) && p.rows.length) p.cursor = step(p.cursor, p.rows.length);
  } else if (view.screen === 'office') {
    const rows = officeOrder(s).length + officeActions(view).length;
    if (up || down) view.cursor = step(view.cursor, rows);
    else if (enter) selectOffice();
    else if (back) confirm('quit', 'Quit the prototype?');
  } else if (view.screen === 'board') {
    if (back) view.screen = 'office';
    else if (up || down) view.offerCursor = step(view.offerCursor, s.offers.length);
    else if (enter) {
      if (s.run) view.message = 'A team is already out.';
      else if (!teamIndexes(s).length) view.message = 'Nobody is on the team yet: select adventurers on the office screen.';
      else popup({ id: 'offer', title: `${dungeon.offers[s.offers[view.offerCursor].offer].name} dungeon`, rows: ['Join them: play every room now', 'Send them alone: the team decides'], cursor: 0 });
    }
  } else if (view.screen === 'run') {
    const choices = runChoices(s);
    if (!s.run) view.screen = 'office';
    else if (back) {
      if (canPlayRoom(s)) confirm('leave', 'Leave the team to finish on its own?', [dim('It decides the rooms left, one every so often.')]);
      else view.screen = 'office';
    } else if (canPlayRoom(s) && (up || down)) view.runCursor = step(view.runCursor, choices.length + 1);
    else if (canPlayRoom(s) && enter) {
      if (view.runCursor === choices.length) confirm('leave', 'Leave the team to finish on its own?', [dim('It decides the rooms left, one every so often.')]);
      else if (choices[view.runCursor]) {
        takeRoom(s, choices[view.runCursor].approach, now());
        view.runCursor = 0;
      }
    }
  } else if (view.screen === 'reports') {
    if (back) view.screen = 'office';
    else if (key.name === 'left') view.reportAt = Math.min(Math.max(0, s.reports.length - 1), view.reportAt + 1);
    else if (key.name === 'right') view.reportAt = Math.max(0, view.reportAt - 1);
  } else if (back) view.screen = 'office';
  catchUp();
  persist();
  draw();
}

if (!process.stdin.isTTY) {
  console.error('The dungeon prototype needs an interactive terminal. Run it with `npm run proto:dungeon`.');
  process.exit(1);
}
catchUp();
const keys = createKeyStream(onKey);
process.stdin.setRawMode(true);
process.stdin.on('data', (chunk: Buffer) => keys.write(chunk));
process.stdout.write('\x1b[?25l');
process.stdout.on('resize', draw);
let last = Date.now();
let sinceSave = 0;
setInterval(() => {
  const t = Date.now();
  ahead += (t - last) * (view.speed - 1);
  sinceSave += t - last;
  last = t;
  catchUp();
  if (sinceSave > 10_000) {
    persist();
    sinceSave = 0;
  }
  draw();
}, 250);
draw();
