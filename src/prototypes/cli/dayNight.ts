/**
 * The real-time day and night prototype: `npm run proto:daynight`. Separate
 * from the main game: it never reads or writes the game's saves, only its own
 * daynight.json (DAYNIGHT_SAVE=/tmp/x.json for a throwaway one).
 */
import { resolve } from 'node:path';
import { fileStorage } from '../../cli/fileStorage';
import { createKeyStream } from '../../cli/keys';
import { advance, markOnline, cycleShift, finishMorning, hireMonkey, loadDayNight, needsMorning, nextOfficeHour, payRent, setAuto, setWakeHour, shiftsOpen, signPaychecks, dayNight } from '../dayNight';
import { renderDayNight, type DayNightView } from './dayNightScreen';

const storage = fileStorage(resolve(process.env.DAYNIGHT_SAVE ?? 'daynight.json'));
const speeds = [1, 60, 600, 3600];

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
const view: DayNightView = { screen: 'office', state: undefined!, speed: 1, ahead: saved.ahead, cursor: 0 };
const now = () => Date.now() + view.ahead;
view.state = loadDayNight(saved.state, now());
const persist = () => storage.write(JSON.stringify({ state: view.state, ahead: view.ahead }, null, 2));

/** Catches the office up to the clock; a new day shows the morning, whether the player just came back or never left. */
function catchUp() {
  advance(view.state, now());
  markOnline(view.state, now());
  if (needsMorning(view.state) && view.screen === 'office') view.screen = 'morning';
}

function draw() {
  process.stdout.write('\x1b[H\x1b[2J' + renderDayNight(view, now()).split('\n').join('\x1b[K\n'));
}

function quit() {
  persist();
  process.stdout.write('\x1b[?25h\n');
  process.stdin.setRawMode(false);
  process.exit(0);
}

const say = (ok: boolean, yes: string, no: string) => (view.message = ok ? yes : no);

function onKey(str: string | undefined, key: { name?: string; ctrl?: boolean }) {
  if (key.ctrl && key.name === 'c') quit();
  const s = view.state;
  view.message = undefined;
  const enter = key.name === 'return' || key.name === 'enter';
  if (view.screen === 'wake') {
    if (key.name === 'left') setWakeHour(s, s.wakeHour - 1);
    else if (key.name === 'right') setWakeHour(s, s.wakeHour + 1);
    else if (enter || key.name === 'escape') view.screen = 'office';
  } else {
    if (key.name === 'q') quit();
    else if (key.name === 'w') say(signPaychecks(s), 'Paychecks signed. Everyone types 10% faster today.', s.owedDays ? 'Not enough Bananas for the paychecks yet.' : 'No paychecks waiting.');
    else if (key.name === 'r') say(payRent(s), 'Rent paid.', s.rentOwed ? 'Not enough Bananas for the rent yet.' : 'No rent due.');
    else if (view.screen === 'morning') {
      if (enter || key.name === 'escape') {
        finishMorning(s);
        view.screen = 'office';
      }
    } else if (key.name === 'up') view.cursor = Math.max(0, view.cursor - 1);
    else if (key.name === 'down') view.cursor = Math.min(s.monkeys.length - 1, view.cursor + 1);
    else if (key.name === 's') say(cycleShift(s, view.cursor), 'Schedule changed.', shiftsOpen(s) ? "That would leave a shift with nobody." : `Shifts open with ${dayNight.shiftsAt} monkeys.`);
    else if (key.name === 'a') {
      setAuto(s, !s.autoSchedule);
      view.message = s.autoSchedule ? 'Back on the default schedule.' : 'Schedule is yours now.';
    } else if (key.name === 'h') say(hireMonkey(s), `${s.monkeys.at(-1)!.name} joins the office.`, 'Not enough Bananas to hire.');
    else if (key.name === 'm') view.screen = 'wake';
    else if (key.name === 'f') view.speed = speeds[(speeds.indexOf(view.speed) + 1) % speeds.length];
    else if (str === '0') view.speed = 1;
    else if (key.name === 'j') view.ahead += 3_600_000;
    else if (key.name === 'n') view.ahead += nextOfficeHour(s, now(), dayNight.officeMorning) - now();
    catchUp();
  }
  persist();
  draw();
}

if (!process.stdin.isTTY) {
  console.error('The day and night prototype needs an interactive terminal. Run it with `npm run proto:daynight`.');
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
  view.ahead += (t - last) * (view.speed - 1);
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
