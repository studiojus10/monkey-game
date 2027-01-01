/**
 * The daily typing test prototype: `npm run proto:typing`. Separate from the
 * main game (Justin, 2027-01-01): it never reads or writes the game's saves,
 * only its own prototypes.json (PROTO_SAVE=/tmp/x.json for a throwaway one).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fileStorage } from '../../cli/fileStorage';
import { createKeyStream } from '../../cli/keys';
import { autoTier, canPlayToday, clearPlayed, emptyDailyRecord, markPlayed, type DailyRecord } from '../daily';
import { typingTiers, backspace, checkTime, isFinished, makePassage, press, startTest, testResult, TYPING_TEST_ID, typingTest, wordPool, type PoolWord } from '../typingTest';
import { renderProto, type ProtoView } from './typingTestScreen';

interface ProtoSave {
  daily: DailyRecord;
  typingTest: { best: number; letterSet: number; history: { day: string; score: number; grade?: string; byMonkey?: boolean }[] };
}

const storage = fileStorage(resolve(process.env.PROTO_SAVE ?? 'prototypes.json'));

function loadSave(): ProtoSave {
  const fresh: ProtoSave = { daily: emptyDailyRecord(), typingTest: { best: 0, letterSet: 0, history: [] } };
  try {
    const raw = storage.read();
    if (!raw) return fresh;
    const data = JSON.parse(raw);
    return {
      daily: { played: { ...(data.daily?.played ?? {}) } },
      typingTest: { ...fresh.typingTest, ...(data.typingTest ?? {}) },
    };
  } catch {
    return fresh;
  }
}

const save = loadSave();
const persist = () => storage.write(JSON.stringify(save, null, 2));

const dataFile = (p: string) => fileURLToPath(new URL(`../../../data/${p}`, import.meta.url));
const dictionary = new Set(readFileSync(dataFile('words.txt'), 'utf8').split('\n').map((w) => w.trim().toUpperCase()).filter(Boolean));
// English texts only: Shakespeare's plays and the sonnets.
const texts: string[] = [];
for (const file of readdirSync(dataFile('plays'))) {
  const play = JSON.parse(readFileSync(dataFile(`plays/${file}`), 'utf8'));
  if (play.genre === 'greek' || play.genre === 'latin') continue;
  for (const line of play.lines) texts.push(line[3]);
}

const pools = new Map<number, PoolWord[]>();
const poolFor = (set: number) => {
  if (!pools.has(set)) pools.set(set, wordPool(texts, dictionary, typingTest.letterSets[set].letters));
  return pools.get(set)!;
};

const view: ProtoView = {
  screen: 'menu',
  daily: save.daily,
  practice: process.argv.includes('--practice'),
  letterSet: Math.min(save.typingTest.letterSet, typingTest.letterSets.length - 1),
  poolSize: 0,
  best: save.typingTest.best,
};
view.poolSize = poolFor(view.letterSet).length;

const seconds = () => Date.now() / 1000;

function draw() {
  const columns = process.stdout.columns || 80;
  const screen = renderProto(view, Date.now(), columns);
  process.stdout.write('\x1b[H\x1b[2J' + screen.split('\n').join('\x1b[K\n'));
}

function quit() {
  process.stdout.write('\x1b[?25h\n');
  process.stdin.setRawMode(false);
  process.exit(0);
}

function record(score: number, byMonkey: boolean) {
  const now = Date.now();
  if (!view.practice) markPlayed(save.daily, TYPING_TEST_ID, now);
  save.typingTest.history.push({ day: new Date(now).toISOString(), score: Math.round(score * 10) / 10, ...(byMonkey ? { byMonkey } : {}) });
  save.typingTest.history = save.typingTest.history.slice(-30);
  persist();
}

function finish() {
  const score = testResult(view.test!, seconds()).score;
  record(score, false);
  view.screen = 'result';
}

function begin() {
  const pool = poolFor(view.letterSet);
  if (pool.length < typingTest.minPool) {
    view.message = 'Too few words can be spelled with these letters for a test.';
    return;
  }
  view.test = startTest(makePassage(pool, typingTest.passageWords));
  view.byMonkey = false;
  view.message = undefined;
  view.screen = 'test';
}

function leaveResult() {
  if (!view.byMonkey && view.test) view.best = Math.max(view.best, testResult(view.test, seconds()).score);
  save.typingTest.best = view.best;
  persist();
  view.screen = 'menu';
}

function onKey(str: string | undefined, key: { name?: string; ctrl?: boolean }) {
  if (key.ctrl && key.name === 'c') quit();
  const now = Date.now();
  view.message = undefined;
  if (view.screen === 'test') {
    const test = view.test!;
    if (key.name === 'escape') view.screen = 'menu'; // giving up doesn't use the day's test
    else if (key.name === 'backspace') backspace(test, seconds());
    else if (str && str.length === 1 && /[A-Za-z ]/.test(str)) press(test, str, seconds());
    if (view.screen === 'test' && isFinished(test, seconds())) finish();
  } else if (view.screen === 'result') {
    if (key.name === 'q') quit();
    else if (key.name === 't' && view.practice) begin();
    else if (key.name === 'return' || key.name === 'enter' || key.name === 'escape') leaveResult();
  } else if (view.screen === 'letters') {
    const n = Number(str);
    if (n >= 1 && n <= typingTest.letterSets.length) {
      view.letterSet = n - 1;
      view.poolSize = poolFor(view.letterSet).length;
      save.typingTest.letterSet = view.letterSet;
      persist();
      view.screen = 'menu';
    } else if (key.name === 'escape') view.screen = 'menu';
  } else {
    const open = view.practice || canPlayToday(save.daily, TYPING_TEST_ID, now);
    if (key.name === 'q') quit();
    else if (key.name === 'return' || key.name === 'enter') {
      if (open) begin();
      else view.message = "You've taken today's test. Press [p] for practice mode, or [r] to open today's test again.";
    }
    else if (key.name === 'l') view.screen = 'letters';
    else if (key.name === 'p') view.practice = !view.practice;
    else if (key.name === 'r') {
      clearPlayed(save.daily, TYPING_TEST_ID);
      persist();
      view.message = "Today's test is open again.";
    } else if (key.name === 'm') {
      if (!open) view.message = "Today's test is already done.";
      else {
        view.byMonkey = true;
        view.monkeyTier = autoTier(typingTiers, typingTest.monkeyGrade, typingTest.monkeyOdds);
        record(view.monkeyTier.min, true);
        view.screen = 'result';
      }
    }
  }
  draw();
}

if (!process.stdin.isTTY) {
  console.error('The typing test needs an interactive terminal. Run it with `npm run proto:typing`.');
  process.exit(1);
}
const keys = createKeyStream(onKey);
process.stdin.setRawMode(true);
process.stdin.on('data', (chunk: Buffer) => keys.write(chunk));
process.stdout.write('\x1b[?25l');
process.stdout.on('resize', draw);
setInterval(() => {
  if (view.screen === 'test' && view.test) {
    checkTime(view.test, seconds());
    if (isFinished(view.test, seconds())) finish();
  }
  draw();
}, 200);
draw();
