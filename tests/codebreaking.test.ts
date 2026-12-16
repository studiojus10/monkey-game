import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { achievements, codebreaking, codeMessages, foreignLetterGifts, managers } from '../src/game/config';
import * as L from '../src/game/logic';
import { setLexicon } from '../src/game/grammar';
import { deserialize, migrations, serialize } from '../src/game/save';
import { createMonkey, type GameState } from '../src/game/state';
import { randomKey } from '../src/game/enigma';
import { textToWords, type PlayData } from '../src/game/plays';
import { homeViews, renderScreen } from '../src/cli/screen';
import { plainText } from '../src/cli/style';
import { startedGame } from './start';

setLexicon(readFileSync(new URL('../data/lexicon.txt', import.meta.url), 'utf8').split('\n'));
const scroll = JSON.parse(readFileSync('data/plays/metaphysics-1-4.json', 'utf8')) as PlayData;

/** A game with a comedy department, a Codebreaking room with `n` codebreakers, and two locked safes. */
function codebreakingGame(n = 2): GameState {
  const s = startedGame(0);
  s.letters = ['I'];
  s.departments = ['comedy'];
  s.monkeys[0].department = 'comedy';
  s.monkeys.push({ ...createMonkey(), department: 'comedy', manager: true, tier: 2 });
  s.currency = s.sentences = 1e15;
  s.researched.push('dept-hr', 'dept-codebreaking');
  s.safes.comedy = { level: 0, combo: '12345', tries: 0, open: false, held: '' };
  s.safes.tragedy = { level: 1, combo: '123456', tries: 0, open: false, held: '' };
  expect(L.buyRoom(s, 'codebreaking', undefined, undefined, () => 0.5)).toBe(true);
  s.applicants = [];
  for (let k = 0; k < n; k++) expect(L.hireCodebreaker(s)).toBe(true);
  for (const i of L.codebreakers(s)) Object.assign(s.monkeys[i], { seniority: 1, trait: 'none', jobs: { ...s.monkeys[i].jobs, codebreaking: 'fine', managing: 'fine' } });
  return s;
}

describe('Codebreaking works on one focus (Justin, 2026-12-05)', () => {
  it('waits for the player when it has several things to do and no manager', () => {
    const s = codebreakingGame();
    L.tidyCodebreaking(s);
    expect(s.codebreakFocus).toBe(''); // two safes: the player picks
    expect(L.codebreakQueueSize(s)).toBe(0);
    expect(L.toggleCodebreakQueued(s, 'comedy')).toBe(false); // no manager, no queue
    expect(L.setCodebreakFocus(s, 'comedy')).toBe(true);
    L.crackSafes(s, 1, () => 0); // cracked
    expect(s.safes.comedy.open).toBe(true);
    expect(s.codebreakFocus).toBe('tragedy'); // the one thing left
  });

  it("has a manager's queue, one longer every slotEvery levels, filled by the manager itself from autoFillLevel", () => {
    const s = codebreakingGame(3);
    s.safes.history = { level: 2, combo: 'ABCDE', tries: 0, open: false, held: '' };
    const boss = L.codebreakers(s)[0];
    L.promoteMonkey(s, boss);
    expect(L.codebreakQueueSize(s)).toBe(codebreaking.queueBase);
    L.setCodebreakFocus(s, 'history');
    expect(L.toggleCodebreakQueued(s, 'tragedy')).toBe(true);
    expect(L.toggleCodebreakQueued(s, 'comedy')).toBe(false); // full
    expect(L.toggleCodebreakQueued(s, 'history')).toBe(false); // in focus already
    s.safes.history.open = true;
    L.tidyCodebreaking(s);
    expect(s.codebreakFocus).toBe('tragedy'); // the queue's first
    expect(s.codebreakQueue).toEqual([]);
    for (let k = 0; k < managers.slotEvery; k++) L.upgradeManager(s, boss);
    expect(L.codebreakQueueSize(s)).toBe(codebreaking.queueBase + 1);
    expect(L.codebreakAutoFills(s)).toBe(false);
    for (let k = managers.slotEvery; k < codebreaking.autoFillLevel; k++) L.upgradeManager(s, boss);
    expect(L.codebreakAutoFills(s)).toBe(true);
    L.tidyCodebreaking(s);
    expect(s.codebreakQueue).toEqual(['comedy']);
  });

  it('shows on the home screen as a tab of its own, with each codebreaker guessing', () => {
    const s = codebreakingGame();
    L.setCodebreakFocus(s, 'comedy');
    expect(homeViews(s)).toContain(codebreaking.id);
    s.settings.homeDepartment = codebreaking.id;
    const screen = plainText(renderScreen(s, '', null, 120));
    expect(screen).toContain('Focus');
    expect(screen).toContain('the Comedies safe');
    expect(screen).toMatch(/\d{5} \d{5}/); // combinations being tried
    expect(screen).toContain('[f] focus');
  });
});

describe('paid messages (Justin, 2026-12-05)', () => {
  it('come once a telegram is read, decode word by word from typed words, and pay credits', () => {
    const s = codebreakingGame();
    s.safes = {};
    expect(L.deliverMessages(s, 1)).toBe(false); // no telegram read yet
    s.telegrams.push({ key: randomKey(5, () => 0.3), tested: 1, keyAt: 1, read: true });
    expect(L.deliverMessages(s, 1)).toBe(true);
    expect(s.codeMessage).toMatchObject({ n: 0, words: [] });
    L.tidyCodebreaking(s);
    expect(s.codebreakFocus).toBe('message'); // the one thing to do
    s.recentWords = ['DOG', 'RUN', 'RED', 'QUICKLY', 'CAT'];
    const words = L.messageTokens(0).length;
    L.decodeMessage(s, codeMessages.triesPerWord * 2.5);
    expect(s.codeMessage!.words).toHaveLength(2);
    L.decodeMessage(s, codeMessages.triesPerWord * words);
    expect(s.codeMessage).toBeNull();
    expect(s.credits).toBe(L.messagePay(0));
    expect(s.codeMessages[0].text).not.toContain('{');
    expect(s.codeMessages[0].text.split(' ')).toHaveLength(words);
    expect(s.messageWait).toBe(codeMessages.hoursBetween * 3600);
    expect(L.deliverMessages(s, 3600)).toBe(false);
    const back = deserialize(serialize(s));
    expect(back.codeMessages).toEqual(s.codeMessages);
  });
});

describe('foreign alphabets, a letter at a time (Justin, 2026-12-05 and 2026-12-11)', () => {
  it('open with two letters; more come from Codebreaking, Words and achievements', () => {
    L.setPlays([scroll]);
    try {
      const s = codebreakingGame();
      s.safes = {};
      s.owned.push(...L.getPlay(scroll.id)!.scenes.map((sc) => `${scroll.id}:${sc.key}`));
      s.departments.push('greek');
      const greekAchievement = achievements.find((a) => a.id === 'greek-word')!;
      L.openAlphabets(s);
      expect(L.foreignLetters(s, 'greek')).toEqual(['Δ', 'Η']);
      expect(L.lettersFor(s, 'greek')).toEqual(['Δ', 'Η']);
      expect(L.achievementOpen(s, greekAchievement)).toBe(true);
      // Codebreaking's alphabet focus works out the next letter in order.
      L.tidyCodebreaking(s);
      expect(s.codebreakFocus).toBe('alphabet:greek');
      L.workOutAlphabet(s, 'greek', codebreaking.alphabetTries);
      expect(L.foreignLetters(s, 'greek')).toEqual(['Δ', 'Η', 'Ι']);
      // Bought with Words, the player choosing.
      s.words = 1e9;
      const cost = L.foreignLetterCost(s, 'greek');
      expect(L.buyForeignLetter(s, 'greek', 'Ω')).toBe(true);
      expect(s.words).toBe(1e9 - cost);
      expect(L.foreignLetters(s, 'greek')).toContain('Ω');
      // A Greek achievement gives a free Greek letter to choose.
      s.stats.words = { [textToWords(scroll.lines[0][3])[0]]: 1 }; // a word of the Greek text
      L.checkAchievements(s);
      expect(s.achievements).toContain('greek-word');
      L.checkLetterGifts(s);
      expect(s.foreignFree.greek).toBe(1);
      expect(L.buyForeignLetter(s, 'greek', 'Α', true)).toBe(true);
      expect(s.foreignFree.greek).toBe(0);
    } finally {
      L.setPlays([]);
    }
  });

  it('give half the Greek letters for goals the player can aim for (Justin, 2026-12-11)', () => {
    const greek = Object.entries(foreignLetterGifts).filter(([, lang]) => lang === 'greek');
    expect(greek).toHaveLength(11);
    for (const [id] of greek) expect(achievements.some((a) => a.id === id && a.group === 'greek'), id).toBe(true);
    const s = startedGame(0);
    L.setPlays([{ id: 'scroll', title: 'Scroll', genre: 'greek', lines: [[1, 1, '', 'ΟΥΚ']] }]);
    s.departments = ['comedy'];
    s.monkeys.push({ ...createMonkey(), department: 'comedy', hat: 'cap', training: 1 }, { ...createMonkey(), department: 'comedy', typewriter: 1 });
    expect(L.achievementValue(s, 'foreign:greek:typists')).toBe(0); // not while the goal is in English
    s.goal = 'scroll';
    expect(L.achievementValue(s, 'foreign:greek:typists')).toBe(3);
    expect(L.achievementValue(s, 'foreign:greek:training')).toBe(1);
    expect(L.achievementValue(s, 'foreign:greek:typewriter')).toBe(1);
    expect(L.achievementValue(s, 'foreign:greek:hats')).toBe(0); // not every one yet
    for (const m of s.monkeys) m.hat = 'cap';
    expect(L.achievementValue(s, 'foreign:greek:hats')).toBe(1);
    s.owned.push('generatione:1.1');
    expect(L.achievementValue(s, 'foreign:greek:generatione')).toBe(1);
    L.setPlays([]);
  });

  it("keep a Greek group of achievements hidden until the Greek text turns up", () => {
    const s = startedGame(0);
    expect(L.achievementOpen(s, achievements.find((a) => a.id === 'greek-word')!)).toBe(false);
  });

  it('save format 14: a save that has a Greek or Latin text keeps its whole alphabet', () => {
    const old: Record<string, unknown> = { owned: ['metaphysics-1-4:1.4', 'macbeth:1.1'] };
    migrations[13](old);
    expect(old.foreignLetters).toEqual({ greek: [...codebreaking.order.greek] });
  });
});
