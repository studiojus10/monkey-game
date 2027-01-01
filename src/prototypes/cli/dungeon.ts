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
import { setLexicon } from '../../game/grammar';
import { Dictionary } from '../../game/words';
import { advance, approaches, currentDanger, cycleClass, cycleGear, dungeon, giveHeadStart, loadDungeon, moveMonkey, setRunMode, startRun, takeRoom, toggleTeam } from '../dungeon';
import { officeOrder, renderDungeon, type DungeonView } from './dungeonScreen';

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
const view: DungeonView = { screen: 'office', state: loadDungeon(saved.state, now()), cursor: 0, offerCursor: 0, reportAt: 0, speed: 1 };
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

/** Catches up to the clock; a finished run opens its report. */
function catchUp() {
  const before = view.state.reports.length;
  advance(view.state, now(), dict);
  if (view.state.reports.length > before) {
    view.reportAt = 0;
    if (view.screen === 'run' || view.screen === 'office') view.screen = 'reports';
  }
}

function clockKeys(name: string | undefined, str: string | undefined): boolean {
  if (name === 'f') view.speed = speeds[(speeds.indexOf(view.speed) + 1) % speeds.length];
  else if (str === '0') view.speed = 1;
  else if (name === 'j' && view.state.run && !view.state.run.waiting) ahead += Math.max(0, view.state.run.nextAt - now());
  else return false;
  return true;
}

function onKey(str: string | undefined, key: { name?: string; ctrl?: boolean }) {
  if (key.ctrl && key.name === 'c') quit();
  const s = view.state;
  view.message = undefined;
  const enter = key.name === 'return' || key.name === 'enter';
  const back = key.name === 'escape' || key.name === 'backspace';
  const order = officeOrder(s);
  const i = order[view.cursor];
  if (clockKeys(key.name, str)) {
    // clock changed
  } else if (view.screen === 'office') {
    if (key.name === 'q') quit();
    else if (key.name === 'up') view.cursor = Math.max(0, view.cursor - 1);
    else if (key.name === 'down') view.cursor = Math.min(order.length - 1, view.cursor + 1);
    else if (key.name === 'd') {
      say(moveMonkey(s, i), `${s.monkeys[i].name} moves to ${s.monkeys[i].department === 'typing' ? 'Typing' : 'the Expeditions Department'}.`, s.run?.team.includes(i) ? "It's out on a run." : `The Expeditions Department has ${dungeon.seats} seats.`);
      view.cursor = officeOrder(s).indexOf(i);
    } else if (key.name === 'c') say(cycleClass(s, i), 'Class changed.', s.monkeys[i].department === 'typing' ? 'Classes are given in the Expeditions Department: [d] to move it there.' : "It's out on a run.");
    else if (key.name === 't') say(toggleTeam(s, i), s.monkeys[i].onTeam ? 'On the team.' : 'Off the team.', s.monkeys[i].department === 'typing' ? 'Only the Expeditions Department adventures.' : !s.monkeys[i].class ? 'It needs a class first: [c].' : `A team is ${dungeon.teamSize} at most.`);
    else if (key.name === 'g') say(cycleGear(s, i), `${s.monkeys[i].name} holds ${s.monkeys[i].gear?.name ?? 'nothing'}.`, 'Only adventurers at home hold gear.');
    else if (key.name === 'x') view.screen = 'board';
    else if (key.name === 'r') {
      view.reportAt = 0;
      view.screen = 'reports';
    } else if (key.name === 's') view.screen = 'stash';
    else if (enter && s.run) view.screen = 'run';
  } else if (view.screen === 'board') {
    if (back) view.screen = 'office';
    else if (key.name === 'up') view.offerCursor = Math.max(0, view.offerCursor - 1);
    else if (key.name === 'down') view.offerCursor = Math.min(s.offers.length - 1, view.offerCursor + 1);
    else if (key.name === 'a' || key.name === 'p') {
      if (startRun(s, view.offerCursor, key.name === 'a' ? 'auto' : 'play', now())) view.screen = 'run';
      else view.message = s.run ? 'A team is already out.' : 'Put adventurers on the team first ([t] on the office screen).';
    }
  } else if (view.screen === 'run') {
    const run = s.run;
    if (back || !run) view.screen = 'office';
    else if (key.name === 't') setRunMode(s, 'auto', now());
    else if (key.name === 'p') setRunMode(s, 'play', now());
    else if (run.waiting && str && /^[1-9]$/.test(str)) {
      const a = approaches(s, run.team, currentDanger(run))[Number(str) - 1];
      if (a) takeRoom(s, a, now());
      if (!s.run) {
        view.reportAt = 0;
        view.screen = 'reports';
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
