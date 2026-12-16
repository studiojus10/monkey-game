import { describe, expect, it } from 'vitest';
import { codebreaking, library } from '../src/game/config';
import {
  buyGallery,
  buyRoom,
  canBuildLibrary,
  chooseFirstLetter,
  galleryCost,
  libraryBonus,
  libraryGalleries,
  libraryFull,
  bookTitle,
  pointsMultiplier,
  setPlays,
  shelveBooks,
  tick,
  unshelvedBooks,
  departmentGenres,
  keyboard,
  latinUnlocked,
  setGoal,
  textGenre,
  managerLine,
  buySection,
} from '../src/game/logic';
import { renderScreen } from '../src/cli/screen';
import { deserialize, serialize } from '../src/game/save';
import { startedGame } from './start';
import { renderBook, renderLibrary } from '../src/cli/library';
import { roomName } from '../src/cli/office';

const plain = (text: string) => text.replace(/\x1b\[[\d;]+m/g, '');
const play = (id: string) => ({ id, title: `Play ${id}`, lines: [[1, 1, 'HAMLET', 'I.'] as [number, number, string, string]] });

function started() {
  setPlays(['a', 'b', 'c', 'd', 'e'].map(play));
  const s = startedGame(0);
  s.departments = ['comedy'];
  s.owned = ['a'];
  chooseFirstLetter(s, 'i');
  s.sentences = s.currency = 1e12;
  return s;
}

describe('the Library', () => {
  it('can be built once a play is finished, and shelves finished plays as the game runs', () => {
    const s = started();
    expect(canBuildLibrary(s)).toBe(false);
    expect(buyRoom(s, 'library')).toBe(false);
    s.playsDone.push('a');
    tick(s, 1, () => 0.5);
    expect(s.shelved).toEqual(['a']);
    expect(canBuildLibrary(s)).toBe(true);
    expect(buyRoom(s, 'library')).toBe(true);
    expect(roomName(s, s.office[s.office.length - 1])).toBe(library.name);
    expect(canBuildLibrary(s)).toBe(false);
    expect(s.galleries).toBe(1);
    expect(libraryGalleries(s)).toEqual([['a']]);
  });

  it('fills galleries in order; a full gallery adds to points, and more galleries cost Lines', () => {
    const s = started();
    s.playsDone.push('a', 'b', 'c', 'd', 'e');
    shelveBooks(s);
    buyRoom(s, 'library');
    expect(libraryGalleries(s)).toEqual([['a', 'b', 'c', 'd']]);
    expect(unshelvedBooks(s)).toBe(1);
    expect(libraryBonus(s)).toBeCloseTo(library.fullBonus);
    const before = pointsMultiplier(s);
    s.lines = galleryCost(s) - 1;
    expect(buyGallery(s)).toBe(false);
    s.lines += 1;
    expect(buyGallery(s)).toBe(true);
    expect(s.lines).toBe(0);
    expect(libraryGalleries(s)).toEqual([['a', 'b', 'c', 'd'], ['e']]);
    expect(unshelvedBooks(s)).toBe(0);
    expect(galleryCost(s)).toBe(library.galleryCost * library.galleryCostGrowth);
    expect(pointsMultiplier(s)).toBeCloseTo(before);
  });

  it('holds maxBooks books at most', () => {
    const s = started();
    s.playsDone.push('a');
    buyRoom(s, 'library');
    s.galleries = library.maxBooks / library.booksPerGallery - 1;
    s.lines = Infinity;
    expect(buyGallery(s)).toBe(true);
    expect(libraryFull(s)).toBe(true);
    expect(buyGallery(s)).toBe(false);
    expect(s.galleries * library.booksPerGallery).toBe(500);
  });

  it('titles a Records book with its first sentence', () => {
    const s = started();
    s.recordBooks = [['KINGS LOVE GOLD', 'HE IS DEAD']];
    expect(bookTitle('records-1', s)).toBe('"KINGS LOVE GOLD"');
    expect(bookTitle('records-2', s)).toBe('Records, volume 2');
  });

  it('draws its galleries as hexagons and opens a shelved book', () => {
    const s = started();
    s.playsDone.push('a');
    shelveBooks(s);
    s.shelved.push('folio-1');
    buyRoom(s, 'library');
    s.galleries = 3;
    const screen = plain(renderLibrary(s, 0, '', 80));
    expect(screen).toContain('\\______/');
    expect(screen).toContain('No. 3');
    expect(screen).toContain('[1] Play a');
    expect(screen).toContain('[2] Folio 1');
    expect(screen).toContain('an empty shelf');
    expect(plain(renderBook(s, 'a', 0, 10, 80))).toContain('HAMLET: I.');
    expect(screen).toContain('[0] Bibliography');
    expect(plain(renderBook(s, 'bibliography', 0, 40, 80))).toContain('Yonge');
    expect([...plain(screen)].filter((c) => c > '\x7f')).toEqual([]);
  });
});

describe('saves', () => {
  it('keep Greek words', () => {
    const s = started();
    s.stats.longestWord = 'ΑΡΧΗ';
    const back = deserialize(serialize(s))!;
    expect(back.stats.longestWord).toBe('ΑΡΧΗ');
  });

});

describe('the Latin book', () => {
  const natura = { id: 'natura', title: 'Cicero, De natura deorum', genre: 'latin' as const, lines: [[1, 1, '', 'Cum multae res in philosophia'] as [number, number, string, string]], english: ['There are many things in philosophy'] };
  const scroll = { id: 'metaphysics-1-4', title: 'Scroll', genre: 'greek' as const, lines: [[1, 4, '', 'ΟΥΚ ΑΛΛΑ'] as [number, number, string, string]] };

  it('waits on the Library\'s first shelf, a text the Typing Department can make its goal (Justin, 2026-12-15)', () => {
    const s = started();
    setPlays([play('a'), natura, scroll]);
    s.playsDone.push('a');
    buyRoom(s, 'library');
    expect(latinUnlocked(s)).toBe(true);
    expect(s.shelved).toEqual(['a', 'natura']);
    expect(departmentGenres(s)).toHaveLength(1);
    expect(s.lately.news.map((n) => n.text).join(' ')).toContain('make it its goal');
    expect(plain(renderScreen(s, '', null, 120))).toContain('De natura deorum');
  });

  it('is typed in Latin letters once it is the goal', () => {
    const s = started();
    setPlays([play('a'), natura, scroll]);
    s.goal = 'a';
    s.playsDone.push('a');
    s.foreignLetters = { greek: [...codebreaking.order.greek], latin: [...codebreaking.order.latin] }; // every letter known
    buyRoom(s, 'library');
    const dept = departmentGenres(s)[0];
    expect(setGoal(s, 'natura')).toBe(true);
    expect(textGenre(s, dept)).toBe('latin');
    expect(keyboard(s, dept).map((k) => k.text)).toContain('P');
    expect(keyboard(s, dept).map((k) => k.text)).not.toContain('Α');
    expect(managerLine(s, dept)?.play).toBe('natura');
    expect(buySection(s, 'natura')).toBe(false); // already owned
  });
});
