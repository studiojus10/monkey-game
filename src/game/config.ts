// All player-facing names and balance numbers live here so the game can be
// reskinned or rebalanced without touching the logic. See docs/DESIGN.md.

export const theme = {
  title: 'Infinite Monkeys',
  currency: 'Bananas',
  pokeAction: 'pet the monkey',
};

/** The player's first letter has to be a word on its own. */
export const startingLetters = ['A', 'I'];

/**
 * The opening (Justin, 2026-10-26: keep the start simple, bring in mechanics
 * as they matter): the player sits alone at the typewriter with only the
 * `letter` key, typing it at the slowest pace (typing.baseLettersPerSecond)
 * or by pressing [h]. After `newspaperAfter` presses the classified section
 * drops through the mail slot, offering `applicants` monkeys; the one picked
 * takes the desk and typewriter. Blurbs never change how a monkey types.
 * The newspaper's words are nonsense placeholders until the story is written.
 */
export const opening = {
  letter: 'A',
  newspaperAfter: 20,
  applicants: 3,
  // Shakespeare's way in (Justin, 2026-10-26): once you own manuscriptLetters letters and a monkey has had manuscriptSkill
  // typing upgrades, a manuscript of one starter play (the shortest of each Shakespeare genre, picked at random) comes
  // through the mail slot, opening its department.
  manuscriptLetters: 2,
  manuscriptSkill: 1,
  manuscript: {
    note: 'An old favorite', // Justin's: a note that comes with the first play, closed before the manuscript shows
    arrival: 'A thick envelope slides through the mail slot, sealed with wax and a faint smell of plumbuckle.',
    inside: 'Inside, a manuscript:',
  },
  playerName: 'You',
  pressAction: 'type',
  // Story text shown to the player is typed out letter by letter, like the title (Justin, 2026-10-26: "lets see what its like").
  msPerLetter: 30,
  sentencePauseMs: 600, // a brief pause after each sentence (Justin, 2026-10-26)
  intro: {
    titleMsPerLetter: 150,
    pauseMs: 700,
    // Justin's own intro (2026-10-26). Each page waits for [enter]; `choice` is what [enter] does there.
    pages: [
      {
        text: [
          'In the center of town, there sits a small brick building, a relic of an era before metal and glass towers blocked the sun from seeing the streets below. The address is correct, and the door is unlocked.',
        ],
        choice: 'Enter?',
      },
      {
        text: [
          'In this house there have been many rooms, each with its own purpose, but right now there is only one. The front door opens into a broom closet with no other entrances or exits. The walls are solid stone but they seem receptive to suggestion. A small desk and chair take up half of the already limited floor space. On the desk is a typewriter and a stack of blank paper. One page is already started...',
          '"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"',
          'The typewriter is broken, save one key.',
        ],
        choice: '',
      },
    ],
  },
  newspaper: {
    note: "you can't do it all alone", // Justin's: a note on top of the newspaper, closed before it opens
    title: 'WANTED HELP',
    arrival: 'A folded newspaper drops through the mail slot. Only the classified section.',
    lines: ['Splendid wobblers sought for the clattering. Apply flumpwise.'],
  },
  blurbs: [
    'Hums at teaspoons. Distrusts the colour Tuesday.',
    'Collects left socks and the opinions of clouds.',
    'Once argued with a hat and won. Snores in A minor.',
    'Prefers gravy to doors. Knits small weather.',
    'Believes the moon is a coin someone dropped.',
    'Polite to pigeons, rude to marmalade.',
    'Has a lucky pebble named Gerald. Gerald is unlucky.',
    'Laughs at the number seven, but only on stairs.',
    'Writes letters to the fog. The fog writes back.',
  ],
};

/**
 * When the shop's later items show up (they stay once shown): the hire item
 * once your bananas reach hireShare of its price; the rest as they matter
 * (a raise at the skill cap, Sentences items with the first
 * Sentence, keys and slots once unlocked).
 */
export const shopReveals = { hireShare: 0.25 };

/**
 * Words added on top of the main word list (data/words.txt, the public-domain
 * ENABLE list), which leaves out one-letter words.
 */
export const extraWords = ['A', 'I'];

/** Scrabble-style letter values; a word scores (sum of values) x length. */
export const letterValues: Record<string, number> = {
  A: 1, E: 1, I: 1, O: 1, U: 1, L: 1, N: 1, S: 1, T: 1, R: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

/** Values of the Greek capitals the Greek department types, by how rare they are in Greek (like Greek Scrabble). */
export const greekLetterValues: Record<string, number> = {
  Α: 1, Ε: 1, Ι: 1, Ο: 1, Ν: 1, Σ: 1, Τ: 1, Η: 1,
  Κ: 2, Π: 2, Ρ: 2, Υ: 2,
  Λ: 3, Μ: 3, Ω: 3,
  Γ: 4, Δ: 4, Θ: 4,
  Χ: 5, Φ: 5,
  Β: 8,
  Ζ: 10, Ξ: 10, Ψ: 10,
};

/**
 * Monkeys start slow; each "Faster typing" level multiplies their speed.
 * Level n costs upgradeBaseCost x upgradeCostGrowth^n.
 */
/**
 * Letters cost Words only (Justin, 2026-12-03), priced from the letters you
 * own so no pick can leave you stuck: owning a set of letters costs, in all,
 * wordShare of the words of shortWordLength letters or fewer they spell
 * (monkeys find nearly all of those within the first hour; longer ones are
 * rare). The next letter costs that total for your letters now, less the
 * Words already spent on letters, so a letter that adds few words (Q, J, X)
 * makes the next one cheap or free.
 */
export const letterShop = {
  // Justin 2026-12-04: "letters are coming way too fast. probably twice as fast as they should";
  // "it should take minimum 5 days to get all 26 letters", "something like 5 letters a day. more at first fewer later".
  // Then "maybe 10 letters maximum on the first day": early letters cost a bigger share.
  // 2026-12-04 sim (seed 1): 10 letters ~12h, 14 at day 2, 19 day 3, 22 day 4-5, 26 ~5.6 days
  // (before: 13 ~4h, 18 ~33h, 26 ~100h). A price above the short words monkeys can find stalls for days.
  // 2026-12-15 (Justin: ~25% faster, then "letters done around 50 hours"): 0.35 / 0.6 before; sim seed 1
  // (noisy): 22 letters ~26-37h, all 26 ~41-47h.
  wordShare: 0.21, // placeholder
  earlyShare: 0.5, // the share up to earlyLetters letters, falling to wordShare over shareFall more letters
  earlyLetters: 10,
  shareFall: 8,
  shortWordLength: 5,
  spellsPerWord: 2, // a word pays its Word the 2nd time it is spelled
};

/**
 * Free letters, one for each of these achievements (Justin, 2026-10-15: "if
 * letters stall things ... a handful of letters awarded as bonuses for
 * completing other tasks", "at more fun and unique milestones", "8 ways to
 * earn free letters"). The player picks the letter, and can keep free
 * letters for later. Each is given once, ever: Folios keep them.
 */
/**
 * A free letter with every monkey hired for Bananas (Justin, 2026-11-25), until
 * your letters and free letters make the whole alphabet. The newspaper's free
 * first monkey and temps don't count. Justin wants this back for other alphabets later.
 */
export const hireLetterGift = false; // off (Justin, 2026-12-04: letters never come from Bananas)

// Justin, 2026-12-04: none for spending Bananas (Company, Raise and Full house gave one until then);
// the first scene, act and whole text instead (no mail drops, safe or Pangram letters).
export const letterGifts: string[] = ['chain-10', 'pets-100', 'flip-won', 'first-hat', 'word-banana', 'first-scene', 'first-act', 'first-play'];

/**
 * Free foreign letters (Justin, 2026-12-11: Greek and Latin letters "unlocked
 * similarly to english letters"): one of the language's letters, chosen by the
 * player, for each of these achievements (in the groups that open with that
 * language). Each is given once, ever.
 */
export const foreignLetterGifts: Record<string, string> = {
  // Greek: 11 of the 22 letters it doesn't start with (Justin, 2026-12-11: "about one half of the letters as rewards").
  'greek-word': 'greek', 'greek-line': 'greek', 'greek-agora': 'greek', 'greek-scribes': 'greek', 'greek-archon': 'greek', 'greek-tutor': 'greek',
  'greek-stylus': 'greek', 'greek-laurel': 'greek', 'greek-chapter': 'greek', 'greek-scroll': 'greek', 'greek-aristotle': 'greek',
  'latin-word': 'latin', 'latin-words-25': 'latin', 'latin-words-100': 'latin', 'latin-line': 'latin', 'latin-lines-25': 'latin',
};

/**
 * You start with one monkey. More monkeys are paid in Points, and every hire
 * costs the same whichever department it goes to (Justin, 2026-10-21): the
 * n-th monkey hired (from 0; typists, managers and staff alike, not free ones)
 * costs baseCost x costGrowth^n.
 */
export const monkeyShop = {
  baseCost: 1_000_000, // scripts/simulate.ts (2026-10-20): 2nd monkey after about 2h
  costGrowth: 15, // placeholder (2026-10-21): one price for every department; 20 until 2026-11-27 (Justin: slightly cheaper)
  // A new department's room brings a free first monkey (picked from applicants)
  // and costs, besides the room's Sentences, departmentHire x the next hire's
  // Bananas (Justin, 2026-11-27: less than hiring one monkey, since the room
  // costs Sentences too, so expanding pays). It counts as a hire.
  departmentHire: 0.9,
};

/**
 * Combos: each word at least minWordLength long in a chain (repeats too) adds
 * step to the multiplier (Justin, 2026-10-15: small steps, so the meter moves),
 * and it stops at maxMultiplier (raised by research and the thinking cap).
 * A monkey's chains start at 1 plus step per training course it has taken
 * (see training).
 */
export const combo = {
  minWordLength: 2,
  step: 0.1,
  maxMultiplier: 3,
};

/**
 * Training (Justin, 2026-12-04; was one Starting combo upgrade for everyone):
 * a typist's personal development courses, bought for Sentences one monkey
 * at a time. Each course starts its chains one combo step higher, up to the
 * combo cap. A monkey's n-th course costs baseCost x costGrowth^n Sentences.
 * Placeholders.
 */
export const training = {
  name: 'Combo training',
  baseCost: 1,
  costGrowth: 2,
};

/**
 * Sentences from babbling: when a monkey's chain ends, it pays a Sentence if
 * it held at least chainWords words of wordMinLength+ letters, and one more
 * for every extraEvery such words past that. Renewable and slow-paced.
 */
export const sentenceRules = {
  chainWords: 3, // measured with scripts/simulate.ts: about 40 the first hour, about 100 an hour by hour 5
  wordMinLength: 4, // the same long words that raise the combo
  extraEvery: 3,
  maxRecordWords: 500, // the longest-sentence record keeps at most this many words of a chain
};

/**
 * Typing a line of the play word for word: every time it pays a Sentence
 * (lines of at least sentenceMinWords words only, so one-word lines can't be
 * farmed); the first time it pays a Line and a points bonus of
 * (the line's word points) x (number of words)^2.
 */
export const lineRewards = {
  sentenceMinWords: 3,
  pointsScale: 1, // a line's points x words^2 are scaled by this
};

/**
 * Typewriter keys: each key is one more option a monkey can hit, and types
 * its whole text in one keystroke. They come only from R&D key packs (Justin,
 * 2026-12-04: "have them as packs of 10 or so in the research department";
 * keys open with the first pack), never bought:
 * - two packs of combination keys from a curated list (junk clusters would
 *   just dilute the pool); a key works only once you own all its letters;
 * - word-key packs: each gives your monkeys' wordPack most-spelled words of
 *   wordMinLength+ letters, spelled at least wordSpellsToUnlock times.
 */
export const typewriterKeys = {
  wordSpellsToUnlock: 100,
  wordMinLength: 3,
  wordPack: 10,
  comboPacks: [
    ['TH', 'HE', 'IN', 'ER', 'AN', 'RE', 'ON', 'AT', 'ND', 'ST'],
    ['OU', 'QU', 'SH', 'CH', 'ING', 'ION', 'ENT', 'ED', 'ES', 'OR'],
  ],
  get combinations(): string[] {
    return this.comboPacks.flat();
  },
};


/** The Pangram achievement: one chain spelling every letter you own, once you own at least minLetters. */
export const pangram = { minLetters: 8 };

/**
 * Staff levels (Justin, 2026-12-03: "monkeys in all roles in all departments
 * should be able to be upgraded"): every staff monkey (R&D, HR, Marketing,
 * Codebreaking, Accounting) has a level, bought with Bananas one at a time.
 * Like a typist's skill, its raises cap it (typing.levelsPerTypewriter levels
 * a raise; see seniority). Each level makes it perLevel better at its job:
 * research speed, royalties, combinations tried, HR's effects; a clerk saves
 * clerkPerLevel more on its bills. Some research needs a researcher's level
 * (ResearchProject.level). Placeholders.
 */
export const staffLevels = {
  baseCost: 100_000,
  costGrowth: 2,
  perLevel: 0.1,
  clerkPerLevel: 0.02,
};

/**
 * Seniority (Justin, 2026-12-03, called promotions until 2026-12-04: "every
 * 5 pay raises you can promote them. this is not the same as promoting to
 * manager of a department, these promotions will come with a slightly larger
 * stat bonus or special effect and a title change"). Every monkey but
 * managers and temps: after raisesPer raises it can gain seniority (Bananas),
 * and it needs that before its next raise. Each step puts the next of `ranks`
 * before its job's title (Senior Typist, Lead Researcher...; the last one
 * stays) and makes it better at its job: a typist types typingBonus faster,
 * staff work staffBonus better, a clerk saves clerkBonus more; a marketer
 * instead markets one more play (see marketing.playsEach). Placeholders.
 */
export const seniority = {
  raisesPer: 5,
  baseCost: 3_000_000, // the first promotion lands at about 8-12 hours and opens hiring (Justin, 2026-12-03)
  costGrowth: 30,
  ranks: ['', 'Senior', 'Lead', 'Head', 'Principal'], // not Chief: the C-suite comes later (Justin, 2026-12-04)
  typingBonus: 0.5,
  staffBonus: 0.25,
  clerkBonus: 0.05,
};

/**
 * Tiers (Justin, 2026-12-04): a promotion moves a monkey up a tier, and a
 * monkey can't work a job above its tier. Tier 1 is every staff job (typists
 * and the staff departments), tier 2 a typing department's manager; a branch
 * manager and executives come later. Hires start at tier 1, so managers come
 * up from the ranks. A monkey promoted to tier n needs `seniority` seniority
 * steps first (1 = Senior). A manager who steps down keeps its tier.
 * Placeholders.
 */
export const tiers = [
  { name: 'Staff', seniority: 0 },
  { name: 'Manager', seniority: 1 },
  { name: 'Regional manager', seniority: 1 }, // and branches.chair's needs (called branch manager in the code)
];

/**
 * Branches (Justin, 2026-12-04): the prestige is opening a new branch of the
 * company. The office you leave isn't erased: it keeps working in the
 * background as long as a branch manager runs it, and you can switch back to
 * it from the Company page. Opening one costs credits from the Bank (a "real
 * world" decision), creditCost x costGrowth per branch already opened.
 *
 * The branch manager (tier 3) is a manager promoted once the office is more
 * or less maxed out (chair): every department open and full with a manager,
 * the staff rooms built; the manager needs managerLevels upgrades. It runs
 * the branch's last few decisions on its own, one action every actionSeconds
 * (faster with its levels): promoting into an empty manager's chair, hiring,
 * raises and skill, seniority, staff levels. It only spends its branch's
 * Bananas, never the company's Words, Sentences, Lines or credits, and keeps
 * `reserve` of them back. The Bank opens with the first branch manager's chair.
 *
 * Each branch has its own Bananas, monkeys, office and research under way;
 * the company shares Words, Sentences, Lines, credits, letters (a new branch
 * keeps the whole English alphabet, Justin), texts and lines written,
 * finished research, the Library's books, the inventory, achievements and
 * stats. A new branch starts with its first department's room and one free
 * Senior typist. Background branches catch up every backgroundSeconds, like
 * offline progress. Names are placeholders. Placeholders.
 */
export const branches = {
  id: 'branch', // a branch manager's department
  chair: { fullDepartments: true, staffRooms: ['lab', 'hr', 'marketing', 'accounting'] as RoomKind[], managerLevels: 3 },
  creditCost: 1_000_000,
  costGrowth: 10,
  actionSeconds: 60,
  reserve: 0.5, // it buys only what costs at most this share of the branch's Bananas
  backgroundSeconds: 60,
  headOffice: 'Head office',
  names: ['Glorpville', 'Snibbet Hollow', 'Wexford-on-Plim', 'Quazzle Point', 'Upper Bonk', 'Fennimore Gulch', 'Dribble Cross', 'Old Squonk'],
};


/**
 * Each monkey has its own typing skill, trained one level at a time with
 * points. Its pay grade caps the skill at levelsPerTypewriter levels per
 * grade; a raise (also points, Justin 2026-12-02: raises replace better
 * typewriters) allows another set of levels and raises its weekly pay (see
 * payroll). The code still calls the grade `typewriter`.
 */
export const typing = {
  baseLettersPerSecond: 0.625, // 0.5 until 2026-12-15 (Justin: early game ~25% faster)
  speedPerLevel: 1.25,
  upgradeBaseCost: 10,
  upgradeCostGrowth: 1.5,
  levelsPerTypewriter: 5, // a raise every 5 levels (Justin, 2026-12-03; was 10): slows typing and makes Bananas matter for progress
  typewriterBaseCost: 1000, // points for the 2nd typewriter
  typewriterCostGrowth: 7, // x per raise after that (Justin, 2026-12-03: was 25; raises come every 5 levels now)
};

/**
 * Milestones for writing every line of a scene, an act or a play. Rewards
 * scale with length, are permanent, and add up: each scene adds
 * scenePointsPerLine per line to the points bonus and pays
 * sceneSentencesPerLine Sentences per line (at least 1); each act adds
 * actSpeedPerLine per line to the typing speed bonus and brings
 * actFreeMonkeys monkeys (which don't raise the monkey price). A play is
 * all its scenes and acts, so finishing one has paid every bonus in it,
 * however its parts were bought.
 */
export const milestones = {
  scenePointsPerLine: 0.001, // a 200-line scene: +20% points
  sceneSentencesPerLine: 0.25,
  actSpeedPerLine: 0.0005, // an 800-line act: +40% typing speed
  actFreeMonkeys: 1,
};

/**
 * The script shop. Each new Shakespeare department picks one free play of its
 * genre (starterPlays shortest are offered), and the rest are bought whole
 * (Justin, 2026-10-19: "make plays only purchasable or unlockable in
 * entirety") with Lines (Justin, 2026-10-20: writing one text pays for the
 * next): linesPerLine for each line not owned yet. The sonnets and foreign
 * texts also sell only whole ("just have texts unlock in entirety"); texts the
 * story unlocks come whole too. Placeholders.
 */
export const scriptShop = {
  linesPerLine: 0.5,
  starterPlays: 3,
};

/**
 * What it takes for a piece of furniture or a hat to show up in its store
 * (Justin, 2026-10-20: fewer of them, unlocked by finishing scenes, acts and
 * texts, so each feels meaningful): this many finished scenes, acts and whole
 * texts. Without one it's sold from the start.
 */
export interface Unlock {
  scenes?: number;
  acts?: number;
  texts?: number;
}

/**
 * Departments: one per genre (comedies, histories, tragedies, and last the
 * Sonnets). You open the first at the start; the n-th opens once you have
 * monkeysToOpen[n-1] monkeys, bought or earned. A department holds at most
 * maxTypists typing monkeys plus one manager, so the thresholds must stay
 * reachable: the n-th department needs at most (n-1) x maxTypists. You choose
 * each new monkey's department (automatic when only one has room). Each monkey works in one department and only
 * writes lines of plays in that department's genre, and only plays of a
 * department's genre can be bought.
 */
/**
 * Office space. Each department needs its own room, and every monkey needs a
 * desk in its department's room; a desk comes free with each monkey and stands
 * on a free square, so a department's floor space caps its monkeys. Break
 * rooms hold furniture. You start with one small room; new rooms (starting at
 * newRoomWidth x newRoomHeight) cost roomBaseCost x roomCostGrowth^(rooms bought
 * before), and rooms grow one square at a time, the n-th square bought costing
 * squareBaseCost x squareCostGrowth^n. Both are paid in Sentences (Justin,
 * 2026-10-15: Sentences piled up with little to buy). Everything places itself; the office
 * map is there for players who want to design the layout. Costs are placeholders.
 */
export const office = {
  starterWidth: 2,
  starterHeight: 2,
  newRoomWidth: 3,
  newRoomHeight: 3,
  roomBaseCost: 100,
  roomCostGrowth: 10,
  squareBaseCost: 10,
  squareCostGrowth: 1.15,
  mapWidth: 18, // squares across the office map before new rooms go below instead
  // The most squares a room of each kind can grow to (Justin, 2026-11-30: so
  // the player can't pile furniture into ever bigger rooms). A department's
  // Justin, 2026-11-30: 24 squares for every kind. Rooms already bigger in
  // old saves keep their size but can't grow. Placeholders.
  maxSquares: {
    department: 24,
    break: 24,
    office: 24,
    lab: 24,
    hr: 24,
    marketing: 24,
    codebreaking: 24,
    records: 24,
    library: 24,
    accounting: 24,
  } as Record<RoomKind, number>,
};

/**
 * Furniture, bought with Sentences (Justin, 2026-10-16: cosmetics soak up
 * Sentences and climb fast) in the office map's Office and Breakroom stores ([f]). Each piece fills one
 * square, placed in the first free square of a break room (else any room); the
 * office map moves it. Each one of a kind costs costGrowth times the last.
 * A department gets the furniture in its own room and in its lounge (the
 * nearest break room, by a door or a hallway; see loungeOf): decor (drain)
 * slows its monkeys' tiring, comfort (rest) speeds up their breaks, and every
 * piece adds a little happiness (see `petting`). Bonuses add up, per
 * department, to the caps in `energy`. All numbers are placeholders.
 */
/** Colours a furniture glyph can be drawn in. */
export type FurnitureColor = 'brown' | 'green' | 'red' | 'yellow' | 'blue' | 'cyan' | 'magenta' | 'gray';

export interface FurnitureKind {
  id: string;
  name: string;
  glyph: string; // one character on the office map
  color?: FurnitureColor; // the glyph's colour on screen, from what the piece looks like (none: the terminal's text colour)
  cost: number;
  costGrowth: number;
  drain: number; // decor: a department's monkeys tire this much slower (0.03 = 3%), with it in their room or their lounge
  rest: number; // comfort: a department's monkeys come back from breaks refreshed, typing x (1 + rest x workday.refreshPerRest) for a while, with it in their room or their lounge
  happiness: number; // a department's points x (1 + happiness), added up, with it in their room or their lounge; its monkeys also tire slower and rest faster
  size?: [number, number]; // squares across and down (1 x 1 when missing); turning a piece swaps them
  element: Element; // its feng shui element
  description?: string; // what inspecting it shows
  seat?: boolean; // a seat: feng shui wants a wall behind it in a break room
  rooms: RoomKind[]; // the kinds of room it can stand in
  unlock?: Unlock; // sold only once these are finished
}

/** The kinds of room: a department's room (its monkeys' desks), a break room, or a department's manager's office. */
export type RoomKind = 'department' | 'break' | 'office' | 'lab' | 'hr' | 'marketing' | 'codebreaking' | 'library' | 'records' | 'accounting' | 'annex';

/** The five feng shui elements. A room with all five is balanced. */
export type Element = 'wood' | 'fire' | 'earth' | 'metal' | 'water';
export const elements: Element[] = ['wood', 'fire', 'earth', 'metal', 'water'];

/** The desk every monkey gets free, in its department's room. Not sold. */
export const desk: FurnitureKind = { id: 'desk', name: 'Desk', glyph: '@', cost: 0, costGrowth: 1, drain: 0, rest: 0, happiness: 0, element: 'metal', rooms: ['department', 'lab', 'hr', 'annex'], description: 'A desk and a typewriter. Typewriters are mostly Metal, and so, some say, are good monkeys.' };

/**
 * The manager's desk: every manager's office comes with one, and a spare is
 * sold in the Office store. The first one inspected hides a book (see managerBook).
 */
export const managerDesk: FurnitureKind = {
  id: 'managerdesk',
  name: "Manager's desk",
  glyph: 'D',
  color: 'brown',
  cost: 100_000,
  costGrowth: 2,
  drain: 0,
  rest: 0,
  happiness: 0,
  element: 'wood',
  rooms: ['office'],
  description: 'A big oak desk with a nameplate, a stamp and three pens. The bottom drawer is stuck shut, or nearly.',
};

/**
 * A safe for a manager's office (Justin, 2026-10-17: "make safes a purchasable
 * furniture upgrade that only shows up in the menu when a new managers office
 * is placed"): sold in the Manager store while a manager's office has none,
 * one per office; it can't be stored, sold or moved out of its office.
 */
export const safe: FurnitureKind = {
  id: 'safe',
  name: 'Safe',
  glyph: 'S',
  color: 'gray',
  cost: 5_000,
  costGrowth: 2,
  drain: 0,
  rest: 0,
  happiness: 0,
  element: 'metal',
  rooms: ['office'],
  description: 'A heavy steel safe with a five-digit dial.',
};

/**
 * Furniture grows dearer the more of it you own (Justin, 2026-12-04: "much
 * more expensive in general... scale in expense with the amount of furniture
 * you own", so placing it is deliberate and it soaks up Sentences): every
 * piece owned, standing or in the inventory and of any kind, makes the next
 * piece of every kind perPiece times dearer, on top of its own kind's
 * costGrowth. Desks, managers' desks and safes neither count nor pay it
 * (monkeys and offices bring them; safes open the story). Base costs went x10
 * the same day. Placeholders.
 */
export const furniturePricing = {
  perPiece: 1.2,
  exempt: ['desk', 'managerdesk', 'safe'],
};

export const furnitureKinds: FurnitureKind[] = [
  // Decor: a department's monkeys tire slower (with it in their room or their lounge). Pieces at the same price do as much. `rooms` says where each may stand.
  { id: 'plant', name: 'Potted plant', glyph: 'P', color: 'green', cost: 1_000, costGrowth: 2, drain: 0.03, rest: 0, happiness: 0.01, element: 'wood', rooms: ['department', 'break', 'office'], description: 'A leafy friend in a clay pot. Wood, they say, feeds the fire of a busy mind.' },
  { id: 'candle', name: 'Scented candle', glyph: 'I', color: 'red', cost: 1_000, costGrowth: 2, drain: 0.03, rest: 0, happiness: 0.01, element: 'fire', rooms: ['department', 'break', 'office'], description: 'It smells faintly of bananas. A small flame, but Fire all the same.' },
  { id: 'clock', name: 'Wall clock', glyph: 'K', color: 'yellow', cost: 1_000, costGrowth: 2, drain: 0.03, rest: 0, happiness: 0.01, element: 'metal', unlock: { scenes: 1 }, rooms: ['department', 'office'], description: 'Tick, tock, type. A brass clock keeps the hours, and Metal keeps the mind sharp.' },
  { id: 'lamp', name: 'Floor lamp', glyph: 'L', color: 'yellow', cost: 4_000, costGrowth: 2, drain: 0.04, rest: 0, happiness: 0.01, element: 'metal', unlock: { scenes: 3 }, rooms: ['department', 'break', 'office'], description: 'A brass floor lamp: cold Metal, warm light.' },
  { id: 'fishtank', name: 'Fish tank', glyph: 'F', color: 'cyan', cost: 4_000, costGrowth: 2, drain: 0.04, rest: 0, happiness: 0.01, element: 'water', unlock: { scenes: 3 }, rooms: ['department', 'break', 'office'], description: 'Three goldfish, unimpressed by the typing. Moving Water calms the mind.' },
  { id: 'bonsai', name: 'Bonsai tree', glyph: 'Y', color: 'green', cost: 4_000, costGrowth: 2, drain: 0.04, rest: 0, happiness: 0.01, element: 'wood', unlock: { scenes: 6 }, rooms: ['department', 'break', 'office'], description: 'A very old, very small tree. Patient Wood, the opposite of a monkey.' },
  { id: 'sandgarden', name: 'Sand garden', glyph: 'Z', color: 'yellow', cost: 4_000, costGrowth: 2, drain: 0.04, rest: 0, happiness: 0.01, element: 'earth', unlock: { scenes: 6 }, rooms: ['department', 'break', 'office'], description: 'Raked sand and three smooth stones. Calm, quiet Earth.' },
  { id: 'bookshelf', name: 'Bookshelf', glyph: 'B', color: 'brown', cost: 40_000, costGrowth: 2, drain: 0.06, rest: 0, happiness: 0.02, element: 'wood', unlock: { acts: 1 }, rooms: ['department', 'office'], description: 'Rows of dusty old books. One of them sticks out a little further than the rest.' },
  { id: 'painting', name: 'Landscape painting', glyph: 'G', color: 'green', cost: 40_000, costGrowth: 2, drain: 0.06, rest: 0, happiness: 0.02, element: 'earth', unlock: { acts: 1 }, rooms: ['department', 'break', 'office'], description: 'Rolling hills under a wide sky. Pictures of the land bring Earth indoors.' },
  { id: 'mirror', name: 'Mirror', glyph: 'M', color: 'gray', cost: 40_000, costGrowth: 2, drain: 0.06, rest: 0, happiness: 0.02, element: 'metal', unlock: { acts: 2 }, rooms: ['department', 'break', 'office'], description: 'A silver-framed mirror. The monkeys make faces at it. Polished Metal sends chi back into the room.' },
  { id: 'gong', name: 'Brass gong', glyph: 'O', color: 'yellow', cost: 40_000, costGrowth: 2, drain: 0.06, rest: 0, happiness: 0.02, element: 'metal', unlock: { acts: 3 }, rooms: ['department', 'office'], description: 'Strictly for emergencies. And lunch. A deep note of Metal.' },
  { id: 'fountain', name: 'Indoor fountain', glyph: 'Q', color: 'blue', cost: 40_000, costGrowth: 2, drain: 0.06, rest: 0, happiness: 0.02, element: 'water', unlock: { acts: 3 }, rooms: ['department', 'break', 'office'], description: 'Water trickles over smooth stones. Flowing Water carries good fortune in.' },
  // Comforts: in a break room, every monkey comes back from its breaks refreshed (see workday). Seats like a wall behind them.
  { id: 'bench', name: 'Bench', glyph: 'H', color: 'brown', cost: 20_000, costGrowth: 2, drain: 0, rest: 0.08, happiness: 0.01, size: [2, 1], element: 'earth', rooms: ['break'], seat: true, description: 'A sturdy bench, solid as the Earth. It likes a wall at its back.' },
  { id: 'armchair', name: 'Armchair', glyph: 'A', color: 'brown', cost: 20_000, costGrowth: 2, drain: 0, rest: 0.08, happiness: 0.01, element: 'wood', rooms: ['department', 'break', 'office'], seat: true, description: 'Carved wood, worn smooth by many naps. Best with a wall at its back.' },
  { id: 'beanbag', name: 'Beanbag', glyph: 'N', color: 'magenta', cost: 20_000, costGrowth: 2, drain: 0, rest: 0.08, happiness: 0.01, element: 'earth', unlock: { scenes: 1 }, rooms: ['break'], seat: true, description: 'Shapeless, squashy and close to the Earth. Best against a wall.' },
  { id: 'cooler', name: 'Water cooler', glyph: 'W', color: 'cyan', cost: 100_000, costGrowth: 3, drain: 0, rest: 0.15, happiness: 0.01, element: 'water', unlock: { scenes: 3 }, rooms: ['department', 'break'], description: "Glug. The office's only source of Water, and of gossip." },
  { id: 'espresso', name: 'Espresso machine', glyph: 'E', color: 'gray', cost: 100_000, costGrowth: 3, drain: 0, rest: 0.15, happiness: 0.01, element: 'metal', unlock: { scenes: 6 }, rooms: ['break'], description: 'Chrome, hissing, and far too strong. Monkeys love it.' },
  { id: 'vending', name: 'Vending machine', glyph: 'V', color: 'red', cost: 100_000, costGrowth: 3, drain: 0, rest: 0.15, happiness: 0.01, element: 'metal', unlock: { acts: 1 }, rooms: ['break'], description: 'Sells only bananas. A steel box of Metal, humming.' },
  { id: 'couch', name: 'Couch', glyph: 'C', color: 'blue', cost: 400_000, costGrowth: 3, drain: 0, rest: 0.25, happiness: 0.02, size: [2, 1], element: 'earth', unlock: { acts: 2 }, rooms: ['break'], seat: true, description: 'Deep, soft and low to the Earth. Monkeys nap best with a wall behind it.' },
  { id: 'fireplace', name: 'Fireplace', glyph: 'R', color: 'red', cost: 400_000, costGrowth: 3, drain: 0, rest: 0.25, happiness: 0.02, element: 'fire', unlock: { acts: 3 }, rooms: ['break'], description: 'Crackling logs. The real thing: warm, bright Fire.' },
  { id: 'hammock', name: 'Hammock', glyph: 'J', color: 'brown', cost: 400_000, costGrowth: 3, drain: 0, rest: 0.25, happiness: 0.02, size: [2, 1], element: 'wood', unlock: { texts: 1 }, rooms: ['break'], seat: true, description: 'Strung between two wooden posts. Swaying Wood, and the best naps.' },
  { id: 'tv', name: 'Television', glyph: 'T', color: 'gray', cost: 2_000_000, costGrowth: 3, drain: 0, rest: 0.4, happiness: 0.03, element: 'fire', unlock: { texts: 1 }, rooms: ['break'], description: 'It only shows nature documentaries about monkeys. Electronics burn with Fire.' },
  { id: 'hottub', name: 'Hot tub', glyph: 'U', color: 'cyan', cost: 2_000_000, costGrowth: 3, drain: 0, rest: 0.4, happiness: 0.03, size: [2, 1], element: 'water', unlock: { texts: 2 }, rooms: ['break'], description: 'Nobody remembers approving this. Nobody is complaining.' },
  managerDesk,
  safe,
];

/**
 * Feng shui: each room has five rules (see fengshui.ts), and its chi is
 * the share it keeps. The office's chi (the average over rooms you can reach)
 * adds up to maxHappiness to happiness once you find the feng shui book,
 * more than any amount of furniture can give (energy.maxHappiness), so a
 * crowded room of the best pieces never beats a well-arranged one (Justin,
 * 2026-10-16). Also once the book is read, on a sliding scale with no
 * penalties (Justin, 2026-10-16): every empty square in a department's room
 * and lounge multiplies their furniture's effects by perEmptySquare more (up
 * to maxSpaceFactor), and every different kind of piece in them adds perKind
 * to the department's happiness and break speed. The book is hidden in a
 * bookshelf (inspect one on the office map) and shows the rules and each
 * room's chi. Fire is the rarest element (the candle and the TV). Placeholders.
 */
export const fengShui = {
  maxHappiness: 0.6,
  perEmptySquare: 0.1, // Space: each empty square makes furniture x0.1 more effective
  maxSpaceFactor: 3, // up to x3
  perKind: 0.03, // Variety: each different kind of piece (desks aside) adds +3% happiness and break speed
  hiddenIn: 'bookshelf', // the furniture kind the book is found in
  title: 'The Way of the Typewriter: feng shui for monkeys',
  found: 'Tucked behind the other books is a slim volume: "The Way of the Typewriter: feng shui for monkeys".',
  window: 'A window. Every room wants light, though sunlight is no substitute for a real flame.',
  nothing: 'Nothing of interest here.',
};

/**
 * Manager's offices: a small room for one department's manager, sharing a
 * wall and a door with the department's room, with a manager's desk in it.
 * Bought on the office map like other rooms, at the price of a room.
 */
export const managerOffice = {
  width: 2,
  height: 2,
  // Furniture in a manager's office makes it quicker at changing slots
  // (Justin, 2026-10-16): each piece adds its happiness x speedPerHappiness
  // (a +1% piece: +10% speed), up to maxFurnitureSpeed in all; with the feng
  // shui book read, the office's chi adds up to chiSpeed more. Placeholders.
  speedPerHappiness: 10,
  maxFurnitureSpeed: 1,
  chiSpeed: 0.6,
};

/**
 * The book hidden in a manager's desk (Justin, 2026-10-14). Reading it shows
 * every monkey's trait, which works from the day the monkey is hired, seen or not.
 */
export const managerBook = {
  hiddenIn: 'managerdesk',
  title: 'Understanding Your Employees: a field guide for managers of monkeys',
  found: 'In the stuck bottom drawer is a dog-eared paperback: "Understanding Your Employees: a field guide for managers of monkeys".',
};

/**
 * Traits: every monkey has one, picked at random when it joins (Justin,
 * 2026-10-14: "giving individual monkeys random traits"). They work all along
 * but stay hidden until the manager's book is read. `speed`, `pay` (points)
 * and `rest` (break speed) are [bonus when its condition is good, change when
 * it's bad] (0.1 = +10%); when each holds is in traitMood in logic.ts. Day is
 * dayStart to nightStart, by the game's clock (workday). Placeholders.
 */
export interface Trait {
  id: string;
  name: string;
  text: string; // what the book says about it
  speed?: [number, number];
  pay?: [number, number];
  rest?: [number, number];
  /** What it does to every other monkey in its room, all the time (0.05 = +5%): their happiness and their typing speed. */
  room?: { happiness?: number; speed?: number };
  /** An accounting trait's savings on the bills its clerk pays (0.1 = 10% less; see accountingTraits), only on `duties` if given. */
  discount?: number;
  duties?: string[];
}

export const traits: Trait[] = [
  { id: 'claustrophobic', name: 'Claustrophobic', speed: [0.1, -0.1], text: '10% faster with a window by its desk; 10% slower with no door or window within 2 squares of it.' },
  { id: 'nightowl', name: 'Night owl', speed: [0.15, -0.05], text: '15% faster at night (8pm to 6am), 5% slower by day.' },
  { id: 'earlybird', name: 'Early bird', speed: [0.1, -0.05], text: '10% faster by day (6am to 8pm), 5% slower at night.' },
  { id: 'social', name: 'Social', speed: [0.15, 0], text: '3% faster for every other monkey in its room, up to 15%.' },
  { id: 'loner', name: 'Loner', speed: [0.15, -0.05], text: '15% faster with 3 or fewer monkeys in its room, 5% slower with 8 or more.' },
  { id: 'greenthumb', name: 'Green thumb', speed: [0.1, 0], text: '10% faster with a potted plant or a bonsai tree in its room.' },
  { id: 'bookworm', name: 'Bookworm', pay: [0.1, 0], text: 'Its words pay 10% more with a bookshelf in its room.' },
  { id: 'couchpotato', name: 'Couch potato', rest: [0.3, 0], text: 'Recovers 30% faster with a couch in its lounge.' },
  { id: 'perfectionist', name: 'Perfectionist', speed: [-0.1, 0], pay: [0.2, 0], text: '10% slower, but its words pay 20% more.' },
  // Traits that rub off on the rest of its room (Justin, 2026-10-14: "traits that make other monkeys happier or work harder or slower").
  { id: 'cheerleader', name: 'Cheerleader', room: { happiness: 0.05 }, text: 'Every other monkey in its room is 5% happier.' },
  { id: 'grump', name: 'Grump', room: { happiness: -0.05 }, text: 'Every other monkey in its room is 5% less happy.' },
  { id: 'motivator', name: 'Motivator', room: { speed: 0.05 }, text: 'Every other monkey in its room types 5% faster.' },
  { id: 'slacker', name: 'Slacker', speed: [0.1, 0], room: { speed: -0.05 }, text: 'Types 10% faster itself, but every other monkey in its room types 5% slower.' },
];

/**
 * R&D (Justin, 2026-10-14): a department that doesn't type. It opens with
 * the first manager (Justin, 2026-11-25: R&D comes first, and its research
 * opens the other staff departments), needs a lab (a room bought on the
 * office map) and researchers, monkeys hired into it with a
 * desk each, up to maxResearchers. A project costs bananas to start and
 * takes `hours` of one researcher's work in real time, so two researchers
 * take half as long; it carries on while you're away. Researchers are
 * assigned to a project (Justin, 2026-12-03): a project needs `team`
 * researchers at least (1 if not given), each at least `level` (see
 * staffLevels), and different teams run different projects at once.
 * Researchers don't type or tire. Effects add up over finished projects:
 * points and speed (0.1 = +10%), drain (tire slower), rest (faster breaks),
 * combo (combo cap), squares (room squares cost less). Placeholders.
 */
export interface ResearchProject {
  id: string;
  name: string;
  text: string;
  hours: number;
  cost: number;
  points?: number;
  speed?: number;
  drain?: number;
  rest?: number;
  combo?: number;
  squares?: number;
  marketing?: number; // a marketing tactic: royalties up by this share
  bombe?: number; // the Bombe tests this share more settings a second
  needs?: 'marketing' | 'telegram' | 'hr' | 'safe' | 'library'; // listed only once there's a Marketing office, a telegram has come, there's an HR office, a safe has been found, or there's a Library
  opens?: 'hr' | 'marketing' | 'codebreaking' | 'records' | 'accounting'; // finishing it lets that department's room be built on the office map
  after?: string; // listed only once this project is done
  level?: number; // the lowest staff level a researcher on it can have (0 if not given)
  team?: number; // researchers it needs at once (1 if not given)
  keys?: number; // a typewriter key pack: 1 or 2 for typewriterKeys.comboPacks, 0 for a pack of word keys
}

export const research = {
  id: 'research', // a researcher's department
  name: 'R&D',
  maxResearchers: 2, // plus a manager (Justin, 2027-01-01: two workers and a manager per department; was 4); old saves keep any extra
  // Research points (Justin, 2026-12-04: "some kind of research currency or counter that is essentially
  // equivalent to a timer"): a researcher makes pointsPerHour RP an hour of work at x1, and a project costs
  // its hours x pointsPerHour RP. RP count toward their project only.
  pointsPerHour: 10,
  // Justin, 2026-11-27: the lab costs more than another room but comes with a
  // free researcher (not counted in the hire price), so a player who can
  // build it can start a project right away. Placeholder.
  labCostFactor: 1, // 3 until 2026-11-27, when every department's room came to cost a hire (monkeyShop.departmentHire)
  projects: [
    // Departments (Justin, 2026-11-25): R&D opens first, with the first
    // manager; every other staff department's unlock makes its research
    // project show up, and finishing that lets its room be built.
    { id: 'dept-hr', name: 'Monkey resources', text: 'Opens the Monkey Resources Department.', hours: 6, cost: 5_000_000, opens: 'hr' },
    // Marketing opens with the first Folio published, not research (Justin, 2026-12-03).
    // Accounting is an early/mid game project after Monkey Resources (Justin, 2026-12-04): finishing it opens Accounting (state.accountingOpen).
    { id: 'dept-accounting', name: 'Accounting', text: 'Opens the Accounting Department.', hours: 9, cost: 50_000_000, opens: 'accounting', after: 'dept-hr', level: 1 },
    { id: 'dept-codebreaking', name: 'Codebreaking', text: 'Opens the Codebreaking Department.', hours: 9, cost: 5e9, opens: 'codebreaking', needs: 'safe', level: 2 },
    { id: 'dept-records', name: 'Records', text: 'Opens the Records Department.', hours: 18, cost: 5e11, opens: 'records', needs: 'library', level: 5, team: 2 },
    // Typewriter key packs (Justin, 2026-12-04): keys open with the first. No Bananas: time and researchers only.
    { id: 'keys-1', name: 'Key pack: common pairs', text: 'Typewriter keys TH HE IN ER AN RE ON AT ND ST.', hours: 2, cost: 0, keys: 1 },
    { id: 'keys-2', name: 'Key pack: clusters', text: 'Typewriter keys OU QU SH CH ING ION ENT ED ES OR.', hours: 6, cost: 0, keys: 2, after: 'keys-1', level: 1 },
    { id: 'keys-w1', name: 'Word keys I', text: "Your monkeys' 10 most-spelled words become keys.", hours: 4, cost: 0, keys: 0, after: 'keys-1', level: 1 },
    { id: 'keys-w2', name: 'Word keys II', text: "Your monkeys' 10 most-spelled words become keys.", hours: 8, cost: 0, keys: 0, after: 'keys-w1', level: 2 },
    { id: 'keys-w3', name: 'Word keys III', text: "Your monkeys' 10 most-spelled words become keys.", hours: 16, cost: 0, keys: 0, after: 'keys-w2', level: 3 },
    { id: 'keys-w4', name: 'Word keys IV', text: "Your monkeys' 10 most-spelled words become keys.", hours: 32, cost: 0, keys: 0, after: 'keys-w3', level: 4, team: 2 },
    { id: 'keys-w5', name: 'Word keys V', text: "Your monkeys' 10 most-spelled words become keys.", hours: 64, cost: 0, keys: 0, after: 'keys-w4', level: 5, team: 2 },
    { id: 'chairs', name: 'Ergonomic chairs', text: 'Monkeys tire 10% slower.', hours: 1, cost: 10_000, drain: 0.1 },
    { id: 'snacks', name: 'Banana snacks', text: 'Recovers 20% faster.', hours: 3, cost: 100_000, rest: 0.2, level: 1 },
    { id: 'spelling', name: 'Spelling theory', text: '+10% bananas.', hours: 8, cost: 1_000_000, points: 0.1, level: 2 },
    { id: 'ribbons', name: 'Carbon ribbons', text: 'Monkeys type 10% faster.', hours: 16, cost: 10_000_000, speed: 0.1, level: 3 },
    { id: 'floorplans', name: 'Open floor plans', text: 'Room squares cost 25% less.', hours: 24, cost: 100_000_000, squares: 0.25, level: 4 },
    { id: 'rhythm', name: 'Typing rhythm', text: 'Combo cap +1.', hours: 48, cost: 1_000_000_000, combo: 1, level: 5, team: 2 },
    { id: 'tenfinger', name: 'Ten-finger typing', text: 'Monkeys type 20% faster.', hours: 72, cost: 1e10, speed: 0.2, level: 6, team: 2 },
    // Marketing tactics (Justin, 2026-10-14: "marketing tactics researched in R&D boost it").
    { id: 'posters', name: 'Posters', text: 'Royalties +50%.', hours: 4, cost: 10_000_000, marketing: 0.5, needs: 'marketing', level: 2 },
    { id: 'radio', name: 'Radio ads', text: 'Royalties +100%.', hours: 24, cost: 1_000_000_000, marketing: 1, needs: 'marketing', level: 4 },
    { id: 'booktour', name: 'Book tour', text: 'Royalties +200%.', hours: 72, cost: 1e11, marketing: 2, needs: 'marketing', level: 6, team: 2 },
    // The Bombe, once a telegram has come (see enigma).
    { id: 'cribs', name: 'Study the telegram', text: 'Finds cribs, words it likely holds: the way in.', hours: 24, cost: 1e12, needs: 'telegram', level: 3 },
    { id: 'bombe', name: 'Build the Bombe', text: 'Codebreaking can test Enigma settings on a telegram.', hours: 72, cost: 1e13, needs: 'telegram', after: 'cribs', level: 5, team: 2 },
    { id: 'bombe2', name: 'Perfect the Bombe', text: 'Tests settings twice as fast.', hours: 96, cost: 1e14, bombe: 1, needs: 'telegram', after: 'bombe', level: 7, team: 2 },
    { id: 'bombe3', name: 'More Bombes', text: 'Tests settings +200% faster.', hours: 168, cost: 1e15, bombe: 2, needs: 'telegram', after: 'bombe2', level: 9, team: 2 },
  ] as ResearchProject[],
};

/**
 * HR (Justin, 2026-10-14): a department that doesn't type, opened by building
 * its office on the office map once you've hired your first manager. HR
 * monkeys are hired into it with a desk each, up to maxStaff. Each one at its
 * desk makes every typing monkey happierEach happier (so they earn more, tire
 * slower and rest faster) and new typing monkeys discountEach cheaper. They
 * don't type or tire. Placeholders.
 */
export const hr = {
  id: 'hr', // an HR monkey's department
  name: 'Monkey Resources', // HR until 2026-12-04 (Justin)
  short: 'MR', // where space is tight
  maxStaff: 2, // plus a manager (Justin, 2027-01-01: two workers and a manager; was 4)
  happierEach: 0.02, // every HR monkey, whatever its role
  // Roles (Justin, 2026-12-03: "HR can have a few different roles"), chosen when hired or moved in (MonkeyState.duty):
  // a Recruiter shows candidates' stats and traits (only while one works), adds a candidate to the list, and its
  // levels draw better candidates: statPerLevel more points in every stat, and betterPerLevel chance each of a
  // bad trait or job feeling drawn again. A Negotiator makes hires discountEach cheaper and new monkeys' starting
  // pay payCutEach lower (kept for good), each x (1 + staffLevels.perLevel x its level). An old HR monkey is a Recruiter.
  roles: [
    { id: 'recruiter', name: 'Recruiter', text: 'Shows candidates\' stats and traits; its levels draw better candidates.' },
    { id: 'negotiator', name: 'Negotiator', text: 'Talks hiring prices and starting pay down; more with each level.' },
  ],
  statsSeen: 2, // how many of a candidate's stats show (in monkeyStats.stats order) with Recruiters at work, plus one per seenPerLevels of their levels
  seenPerLevels: 2,
  statPerLevel: 2, // stat points added to each of a candidate's stats per Recruiter level
  betterPerLevel: 0.05,
  maxBetter: 0.75,
  badTraits: ['grump'],
  discountEach: 0.05,
  payCutEach: 0.05,
  maxPayCut: 0.5,
  // Hiring through HR (step 3): with an HR office, hiring shows a list of
  // candidates whose stats you can see, priced by them (see candidateFactor).
  // The list holds candidatesBase plus one per HR monkey (up to 9), and is
  // drawn again every refreshHours.
  candidatesBase: 3,
  maxCandidates: 9,
  refreshHours: 1,
  // Temps (step 4; Justin, 2026-10-14: "temp employees... expire after a
  // while, can't be upgraded, but have higher base stats/positive traits"):
  // a list of their own (Justin, 2026-11-27: hired from their own menu),
  // tempsOffered of them, drawn with HR's candidates. A temp types in a
  // department, with tempStatTotal stat points, a trait from tempTraits, feels
  // good about or loves every job, brings a typewriter (see
  // tempSecondTypewriter) and the best typing skill it allows (up to the
  // office's best). It stays tempHours, then leaves (its desk free, its hats
  // into storage), and can't be upgraded. Its price is tempShare of the
  // Bananas it should make while it stays, at the office's recent rate per
  // letter (state.bananaRate), so a temp is a short, clear win: a final push
  // to an upgrade (Justin, 2026-11-27). At least tempMinPrice. Not a hire:
  // temps don't raise the hire price or bring a letter.
  tempsOffered: 3,
  tempHours: 1,
  tempShare: 0.4,
  tempMinPrice: 1000,
  tempStatTotal: 360, // a temp's stat points over the six (a hire's: monkeyStats.total)
  tempTraits: ['cheerleader', 'motivator', 'social', 'greenthumb', 'bookworm', 'couchpotato'],
  tempFeelings: ['good', 'loves'],
  // A temp brings the typewriter of the office's best- or second-best-equipped monkey (Justin, 2026-10-18), the second this often.
  tempSecondTypewriter: 0.8,
  // Temps sit in the Temp Annex (Justin, 2027-01-01: "an annex office that the
  // player can add a few empty desks to"): a room built once there's a Monkey
  // Resources room, with annexDesks desks. More desks are bought for Sentences,
  // annexDeskCost x annexDeskGrowth^(desks bought before). A temp takes a free
  // annex desk for its stay, not a Typing seat, and leaves the desk behind. Placeholders.
  annexName: 'Temp Annex',
  annexDesks: 1,
  annexDeskCost: 1000,
  annexDeskGrowth: 3,
};

/**
 * Safes (Justin, 2026-10-17: "a 5 digit combination safe as an item for the
 * managers office"). You can buy one for each manager's office (see `safe`).
 * Inspecting one ([i] on the office map) finds it,
 * and the first one found lets you build a Codebreaking office. Each safe
 * found is harder than the last, whichever department it's in (Justin:
 * "each safe should get harder than the last. maybe eventually they can work
 * like passwords with letters or numbers"): the n-th takes `locks[n - 1]`,
 * and past the list each adds a character of letters and digits. Codebreakers
 * try random combinations on the safe in focus, so a lock with S symbols and
 * length L takes S^L tries on average. What's inside comes in the same order
 * whichever safe is opened (Justin: "the contents of the safes are unlocked
 * in the same order no matter which department"): the first safe opened holds
 * the first foreign text (Greek, from Aristotle's Metaphysics, for
 * translation later), and so on down `contents`. The notes are placeholder
 * nonsense (Justin: story stuff is nonsense until he specifies it).
 */
export const safes = {
  locks: [
    { length: 5, symbols: '0123456789', name: 'a five-digit dial' },
    { length: 6, symbols: '0123456789', name: 'a six-digit dial' },
    { length: 5, symbols: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', name: 'a five-letter password' },
    { length: 5, symbols: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', name: 'a five-character password of letters and digits' },
  ],
  contents: [
    'a scroll covered in Greek letters, signed with a name: ARISTOTLE. Nobody here can read it. Yet.',
    'a note: "Flibber the wobsnark twelvely. Plonk."',
    'a note: "Grumbleworth sings the teapot backwards on Thursdays."',
    'a note: "Zizzle. Zizzle. Frondabout the custard moon."',
    'a note: "Wimble the snorkpot, quoth the gargleduck."',
  ],
  empty: 'a note: "Blorp. Blorp again. Splendiferous noodlewhip."',
  found: 'A heavy steel safe. Something rattles inside when you tip it.',
  // A safe anywhere but a manager's office (Justin, 2026-10-21: "if safes are placed outside of offices they will be unlocked and empty").
  outside: "A heavy steel safe, unlocked and empty. Safes only hold something in a manager's office.",
  open: 'The safe stands open. Inside:',
};

/**
 * Codebreaking (Justin, 2026-10-17): an office you can build once you've
 * found a safe, with up to maxStaff codebreakers hired in the Staff store.
 * They work on one thing at a time, the one in focus (a safe, or once the
 * first safe is open its scroll, see translation), which you can switch at
 * any time (Justin: "the player has the option at any time to shift the
 * focus of the department from the foreign text to the safe"). Placeholders.
 */
export const codebreaking = {
  id: 'codebreaking', // a codebreaker's department
  name: 'Codebreaking',
  maxStaff: 2, // plus a manager (Justin, 2027-01-01: two workers and a manager; was 4)
  triesPerSecond: 1,
  // One focus for the whole department (Justin, 2026-12-05): the player picks it. A manager keeps a queue of
  // what comes next, queueBase long plus one every managers.slotEvery levels, and from autoFillLevel fills
  // the queue itself (whatever should be done soonest). With no manager and nothing queued, the department
  // takes the next job only when there's just one to take; otherwise it waits for the player.
  queueBase: 1,
  autoFillLevel: 6,
  // Foreign alphabets (Justin, 2026-12-05): a letter at a time. Each opens with startLetters letters, the first in
  // `order` (the letters that spell the most of the language's text words first). More come as English letters do
  // (Justin, 2026-12-11): bought with Words (letterShop's pricing, over the language's own text words), free from
  // the language's achievements (foreignLetterGifts), and from Codebreaking's alphabet focus, which works out the
  // next one in `order`: the n-th letter after the first ones takes alphabetTries x alphabetGrowth^n tries. Placeholders.
  startLetters: 2,
  alphabetTries: 7200,
  alphabetGrowth: 1.25,
  order: { greek: 'ΔΗΙΕΤΟΝΑΥΣΠΡΜΚΩΛΘΓΧΦΒΞΖΨ', latin: 'USITANMERPOCDLVBGFQHXYZJKW' } as Record<string, string>,
  languages: { greek: 'Greek', latin: 'Latin' } as Record<string, string>,
};

/**
 * Paid messages (Justin, 2026-12-05): once the first telegram is read, more
 * telegrams come offering credits for decoding messages in Enigma. Codebreaking
 * decodes one word every triesPerWord tries; each blank ({N} noun, {V} verb,
 * {A} adjective, {D} adverb, as fan mail's) turns out to be the most recent
 * word a typist finished that fits it. A decoded message pays creditsPerWord
 * for each of its words, and the next offer comes hoursBetween later. The
 * messages are placeholder nonsense (Justin: story stuff is nonsense until he
 * specifies it). Placeholders.
 */
export const codeMessages = {
  triesPerWord: 1800,
  creditsPerWord: 500,
  hoursBetween: 12,
  keep: 50,
  templates: [
    'THE {A} {N} {V} AT MIDNIGHT. DO NOT {V} THE {N}. IT REMEMBERS YOUR {N}.',
    'WE HAVE SEEN THE {N}. IT WAS {A} AND IT {V} {D}. BURN THE {A} {N} BEFORE THURSDAY.',
    'SEND MORE {N}. THE {A} ONES {V} TOO {D}. THE {N} IS WATCHING THE {N}.',
    'NOBODY {V} THE {N} TWICE. COUNT THE {A} {N}. THEN COUNT THEM {D} AGAIN.',
    'THE {N} UNDER THE FLOOR {V} {D}. FEED IT {A} {N}. TELL NO {N}.',
  ],
};

/**
 * The Library (Justin, 2026-10-17: "a new type of room for storing books"): a
 * room on the office map, built once a play or text is finished, that opens
 * into hexagonal galleries. Every finished play and text and every published
 * Folio is shelved in the first gallery with room; each full gallery adds
 * fullBonus to points. The library's books and galleries outlast a Folio (the
 * room is rebuilt after one). The first gallery comes with the room; more cost
 * Lines. Placeholders.
 */
export const library = {
  name: 'Library',
  booksPerGallery: 4, // one shelf on each of a gallery's four walls (the other two sides are its doors)
  galleryCost: 100, // Lines for the second gallery
  galleryCostGrowth: 10,
  fullBonus: 0.05, // points for each full gallery
  maxBooks: 500, // Justin, 2026-10-18: a library holds 500 books at most, so 125 galleries
};

/**
 * Records (Justin, 2026-10-18): "in charge of determining what writing from
 * the monkeys is worth keeping and recording it in books that will eventually
 * end up in the libraries when full". An office you can build once the
 * Library stands, with up to maxStaff clerks. Each clerk at its desk catches
 * catchEach of the grammatical sentences the monkeys write (see grammar.ts),
 * and only ones not yet recorded and not a line of a text; bookSize of them
 * fill a book, which goes to the Library. Placeholders.
 */
export const records = {
  id: 'records', // a records clerk's department
  name: 'Records',
  // Out of the playable game for now (Justin, 2026-12-03: "remove this department from the playable game for now with the
  // intention to add it back later"): its research never shows, so its room can't be built. An old save's Records stays.
  playable: false,
  maxStaff: 5,
  catchEach: 0.2,
  bookSize: 100,
};

/**
 * The Library's Bibliography (Justin, 2026-10-17: "an automatic book in the
 * library ... which cites all of the sources of text not written for the
 * game"): always there, on no shelf. One entry for each outside text; add one
 * with every text imported.
 */
export const bibliography = [
  'William Shakespeare, Hamlet, Macbeth, A Midsummer Night\'s Dream, Richard III and the Sonnets. The Complete Works of William Shakespeare, the MIT edition (the public-domain Moby text), https://github.com/TheMITTech/shakespeare.',
  'ENABLE (Enhanced North American Benchmark Lexicon), the public-domain word list behind the dictionary.',
  'Grady Ward, Moby Part-of-Speech List (Moby Project, 1996), public domain: the parts of speech behind the Records department\'s grammar check.',
  'Aristotle, Metaphysics I.4, 985b4-22. Greek: W. D. Ross, ed., Aristotle\'s Metaphysics (Oxford, 1924), public domain, transcribed from the Internet Archive\'s scan. English: W. D. Ross, trans. (Oxford, 1908), public domain.',
  'Aristotle, De generatione et corruptione. Greek: I. Bekker, ed., Aristotelis Opera (Berlin: Royal Prussian Academy, 1831), public domain, via Greek Wikisource. English: H. H. Joachim, trans., On Generation and Corruption (Oxford, 1922), public domain, via the MIT Internet Classics Archive.',
  'Marcus Tullius Cicero, De natura deorum. Latin: G. F. Schoemann, ed., De natura deorum libri tres, ed. A. Stickney (Boston: Ginn, 1881), public domain, from the Internet Archive\'s scan; section numbers from R. Klotz\'s Teubner text (Leipzig, 1879 and 1886), public domain. English: C. D. Yonge, trans., The Nature of the Gods (London, 1878), public domain, via Project Gutenberg (ebook 14988).',
];

/**
 * Foreign texts (Justin, 2026-10-17): the first safe opened holds a Greek
 * scroll, firstText (Aristotle's Metaphysics I.4), which opens the Greek
 * department. Its monkeys type Greek capitals, and each line they write turns
 * into its English. The texts are data/plays/*.json with genre 'greek', built
 * by scripts/import-classical.ts.
 */
export const translation = {
  firstText: 'metaphysics-1-4',
  language: 'Greek',
  latinText: 'natura', // Cicero's De natura deorum, on the Library's first shelf
};

/**
 * Telegrams in Enigma (Justin, 2026-10-17: "after all of the safes are
 * unlocked, a knock on the door of the office, a telegram with no
 * explanation coded with the enigma machine. the monkeys will then have to
 * research, develop, and perfect the turing computer"). Once every
 * department's safe is open, a telegram comes, enciphered on a real Enigma
 * (enigma.ts) with a random key. R&D studies it and builds the Bombe (see
 * research); then Codebreaking can turn to it, testing settingsPerTry rotor
 * settings for each try it would make at a safe. A telegram's key is
 * somewhere among settings x settingsGrowth^n settings (n counts telegrams
 * before it: rotor orders x starting positions), found after testing up to
 * it; the next telegram comes hoursBetween after one is read, with one
 * more plugboard lead. The texts are placeholder nonsense (Justin: story
 * stuff is nonsense until he specifies it). Placeholders.
 */
export const enigma = {
  settings: 60 * 26 ** 3,
  settingsGrowth: 3,
  settingsPerTry: 20,
  leads: 5,
  hoursBetween: 24,
  telegrams: [
    'WOBBLE THE GRUNTFIG AT DAWN STOP NO SPOONS STOP',
    'FLUMMOX THE TEAPOT TWICE STOP THE MOON IS CUSTARD STOP',
    'SNORKEL BADGER UPSIDE STOP PLINK PLONK PLUNK STOP',
    'GARGLE THE NOODLEWHIP BY THURSDAY STOP BRING ZIZZLES STOP',
  ],
};

/**
 * Marketing (Justin, 2026-10-14: "Marketing earns bananas from published
 * Folios by count and popularity"): a department that doesn't type. Publishing
 * the first Folio opens it (Justin, 2026-12-03: "the unlock condition for the
 * marketing department be publishing the first play"): its office is built on
 * the office map, and marketing monkeys hired into it with a desk each, up to
 * maxStaff. Each marketer markets published Folios, playsEach of them, one
 * more with each seniority step; each play is marketed by one marketer at most,
 * and marketers take the unmarketed ones on their own. A marketer at its desk
 * earns royalties every second (offline too): perLine for every line of
 * every play it markets. Marketing tactics researched in R&D raise royalties.
 * Placeholders.
 */
export const marketing = {
  id: 'marketing', // a marketing monkey's department
  name: 'Marketing',
  maxStaff: 2, // plus a manager (Justin, 2027-01-01: two workers and a manager; was 4)
  // Royalties are paid in credits (Justin, 2026-12-05: Marketing as the "real world" side): perLine credits a
  // second for each line of each play marketed (10 Bananas' worth at the Bank's rate before). Placeholder.
  perLine: 0.00001,
  playsEach: 1,
  // Roles (Justin, 2026-12-05): marketers market published plays; a Correspondent answers fan mail instead.
  roles: [
    { id: 'marketer', name: 'Marketer', text: 'Markets published plays for royalties, in credits.' },
    { id: 'correspondent', name: 'Correspondent', text: 'Answers fan mail, one letter a day, with words the typists type.' },
  ],
};

/**
 * Fan mail (Justin, 2026-12-05: "fun madlib type letters"; no gifts, just for
 * fun). Letters come to Marketing; only who each is from shows (a random
 * name and age), and a pile of pileSize turns up, drawn afresh, whenever its
 * Correspondent is free and replyEverySeconds (a real day) has passed since
 * the last reply began. The player picks one (Marketing's manager picks on
 * its own), and the Correspondent writes the reply: a template of blanks,
 * each filled every secondsPerBlank (quicker with its level, seniority and
 * feeling) with the most recent word any typist finished that fits its part
 * of speech (N noun, V verb, A adjective, D adverb; see grammar.ts). Replies
 * are kept, newest first, up to keepReplies. Templates are placeholders
 * (Justin: "as many blanks as possible even at the expense of it making
 * sense"); names are made up.
 */
export const fanMail = {
  replyEverySeconds: 24 * 3600,
  pileSize: 3,
  secondsPerBlank: 1800,
  keepReplies: 50,
  ages: [7, 99],
  firstNames: ['Edna', 'Walter', 'Mabel', 'Otis', 'Ruth', 'Clyde', 'Ida', 'Homer', 'Pearl', 'Virgil', 'Hazel', 'Rufus', 'Opal', 'Elmer', 'Agnes', 'Floyd', 'Ethel', 'Chester', 'Myrtle', 'Lloyd', 'Gladys', 'Percy', 'Bertha', 'Milton'],
  lastNames: ['Pollock', 'Huxley', 'Barnaby', 'Whitlock', 'Pennywhistle', 'Grubb', 'Fairweather', 'Tumble', 'Oddsworth', 'Puddle', 'Crumb', 'Haverford', 'Nettles', 'Bramble', 'Quill', 'Mopsy', 'Thistle', 'Buckle', 'Ploughman', 'Wexley'],
  // {N} noun, {V} verb, {A} adjective, {D} adverb; {name} the fan.
  templates: [
    'Dear {name}, {A} {N}! Your {A} {N} {V} our {A} {N} so {D} that the {N} {V} and the {A} {N} {V} {D}. We {V} {N}, {N} and {A} {N}. {D} {A}, the {N} of {N}.',
    'Dear {name}, Thank you for your {A} {N}. We {V} it to the {A} {N}, who {V} {D} and {V} the {N}. Our {A} {N} {V} {N} and {N} {D}. Please {V} this {A} {N} as a {N} of our {A} {N}. Yours {D}, the {A} {N}.',
    'Dear {name}, {D}, the {N} {V} {A} {N}! {A} {N} {V} {A} {N}; {N} {V} {D}. {V} the {N}, {V} the {N}, {V} the {A} {N}! {A} {N} and {A} {N}, {N}.',
    'Dear {name}, We {V} your {N} {D}. Every {A} {N} {V} a {A} {N}, and every {N} {V} {D} {A}. Do not {V} the {N}. {V} {A} {N} {D}. With {A} {N}, the {N} {N}.',
  ],
};

/**
 * Hidden stats (Justin, 2026-10-14: "monkeys can have hidden stats like typing
 * speed, total energy... specialties in their jobs"), six of them since
 * Justin, 2026-12-15 ("different stats make monkeys more suited to different
 * positions"), each from 1 to 100 (Justin: "100 per stat to have a buffer if
 * we want to have items and things like that change" them). A hire rolls
 * `total` points over the six, each from `min` to `max`; prodigyChance of
 * them roll one stat at `max`. A stat's factor is 1 + perPoint x (stat -
 * middle): 90 = +20%, 20 = -15%. Each job (see statRecipe in logic.ts) works
 * by the weighted factors of the stats in `recipes`; stamina also sets how
 * long energy lasts, whatever the job. Each seniority step adds
 * perSeniority to the main stat of its job (the recipe's heaviest). Every monkey also gets a feeling
 * about each job, picked by weight, whose bonus applies while it does that
 * job. They work from the start but only show once Monkey Resources is at
 * work. Placeholders.
 */
export const monkeyStats = {
  stats: [
    { id: 'speed', name: 'Speed', short: 'SPD', text: 'letters and tries per second' },
    { id: 'stamina', name: 'Stamina', short: 'STA', text: 'how long its energy lasts' },
    { id: 'focus', name: 'Focus', short: 'FOC', text: 'careful work: typing, research, paperwork' },
    { id: 'wits', name: 'Wits', short: 'WIT', text: 'thinking work: managing, research, cracking' },
    { id: 'charm', name: 'Charm', short: 'CHA', text: 'dealing with others: prices, royalties, morale' },
    { id: 'luck', name: 'Luck', short: 'LUK', text: 'lucky breaks: candidates, guesses, windfalls' },
  ],
  min: 10,
  max: 100,
  middle: 50,
  total: 300,
  prodigyChance: 0.05,
  perPoint: 0.005,
  perSeniority: 10,
  // Which stats each post works by, and how much each counts (Justin, 2026-12-15, proposal defaults).
  recipes: {
    typing: { speed: 2, focus: 1 },
    managing: { wits: 2, charm: 1 },
    research: { wits: 2, focus: 1 },
    recruiter: { luck: 2, wits: 1 },
    negotiator: { charm: 1 },
    marketing: { charm: 2, luck: 1 },
    correspondent: { charm: 1 },
    codebreaking: { wits: 2, speed: 1, luck: 1 },
    records: { focus: 1 },
    accounting: { focus: 1 },
    banker: { wits: 2, luck: 1 },
    hr: { luck: 1, wits: 1, charm: 1 }, // a candidate's price for Monkey Resources, before its role is picked
  } as Record<string, Record<string, number>>,
  jobs: [
    { id: 'typing', name: 'Typing' },
    { id: 'managing', name: 'Managing' },
    { id: 'hr', name: 'MR' },
    { id: 'marketing', name: 'Marketing' },
    { id: 'research', name: 'Research' },
    { id: 'codebreaking', name: 'Codebreaking' },
    { id: 'records', name: 'Records' },
  ],
  feelings: [
    { id: 'loves', name: 'loves', bonus: 0.2, weight: 0.1 },
    { id: 'good', name: 'good', bonus: 0.1, weight: 0.25 },
    { id: 'fine', name: 'fine', bonus: 0, weight: 0.4 },
    { id: 'unsuited', name: 'unsuited', bonus: -0.1, weight: 0.2 },
    { id: 'detests', name: 'detests', bonus: -0.4, weight: 0.05 },
  ],
};

/** Selling (Justin, 2026-10-14): furniture and hats sell back for this share of their base price. */
export const sellBack = 0.5;

/**
 * The coin flip (Justin, 2026-10-14: "have it start out as 1% win 99% lose";
 * "every achievement, scene, act, play completed can add .1%. every
 * successful flip can also add .1%"): heads' chance starts at winChance and
 * grows by perThing for each, up to maxChance.
 */
export const coinFlip = { winChance: 0.01, perThing: 0.001, maxChance: 0.5 };

export const traitRules = {
  dayStart: 6, // 6am
  nightStart: 20, // 8pm
  socialPerMonkey: 0.03, // up to the trait's speed bonus
  maxRoomEffect: 0.5, // what room-mates' traits add up to, at most (either way)
  lonerFew: 3, // monkeys in its room, itself included
  lonerCrowd: 8,
  claustrophobicReach: 2, // squares to the nearest door or window
  greenthumbPlants: ['plant', 'bonsai'],
  bookwormBooks: ['bookshelf'],
  couchpotatoSeats: ['couch'],
};

/**
 * Monkey energy, from 1 (100%) to 0. Typing drains it in drainSeconds; a tired
 * monkey types slower, down to (1 - maxSlowdown) of its speed at 0%, when it
 * takes a break on its own and rests back to 100% in breakSeconds. Managers
 * don't type, so they don't tire. Placeholders for the balance pass; furniture
 * will change these rates.
 */
export const energy = {
  drainSeconds: 240, // 4 game hours of typing empties a monkey (see workday)
  breakSeconds: 30, // and half a game hour of rest fills it: a short break half, lunch all of it
  maxSlowdown: 0.25,
  maxDrainCut: 0.5, // furniture slows tiring by at most half
  maxRestBoost: 3, // comforts' rest, at most +300%: turned into the refreshed boost (workday.refreshPerRest)
  maxHappiness: 0.5, // and adds at most +50% happiness: points x (1 + happiness), and see `petting`
};

/**
 * The workday (Justin, 2026-12-02: "a work and home cycle where they work a
 * certain hours per day and go home during the night", night shifts for monkeys
 * suited to them, "a longer lunch break towards the middle of the day, and two
 * shorter breaks"). The game keeps its own clock, minutesPerSecond game
 * minutes to a real second. Nights pass instantly (Justin, 2026-12-02: "night
 * should pretty much always pass instantly ... they receive a description of
 * the night's events"): from the end of the day shift to the start of the next
 * one, the night shift's typing is done at once and the player gets a night
 * report. So the day clock runs slower (Justin picked it): 1 game hour = 3 real
 * minutes, a working day about 24 real minutes, a week about 2.8 hours. A typist works its shift's hours,
 * tiring as it types; it rests on each break and goes home after its shift,
 * coming back rested. Instead of shorter breaks, the comforts in its room and
 * lounge (restBoost) leave it refreshed after each break: typing x (1 +
 * restBoost x refreshPerRest) for refreshMinutes. The night shift opens with
 * the first manager. Managers keep the day shift's hours and breaks (no managers at night); staff keep working around the clock for now.
 * Breaks are minutes from the start of the shift. Placeholders.
 */
export const workday = {
  minutesPerSecond: 1 / 3,
  // The night shift (Justin, 2026-12-02): no managers, and since the night passes at once its
  // typing pays as a daily bonus, not a second day: its Bananas x nightReward. Placeholder.
  nightReward: 0.25,
  nightChunkMinutes: 30, // the night's typing is done in steps this long, so the clock (traits, paydays) moves through it
  startClock: 9 * 60, // a new game starts Monday, 9:00, as the day shift starts
  shiftMinutes: 8 * 60,
  shifts: [
    { id: 'day', name: 'Day shift', start: 9 * 60 }, // 9am to 5pm
    { id: 'night', name: 'Night shift', start: 21 * 60 }, // 9pm to 5am
  ],
  breaks: [
    { at: 90, minutes: 15, name: 'Break' },
    { at: 180, minutes: 60, name: 'Lunch' },
    { at: 360, minutes: 15, name: 'Break' },
  ],
  refreshPerRest: 0.1, // a lounge's full +300% rest: +30% typing after a break
  refreshMinutes: 60,
  days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  // The night report's odd happenings: one per night at most, eventChance; {name} is a monkey. Nonsense placeholders.
  nightEventChance: 1 / 30, // rare, so it feels special (Justin, 2026-12-02: "maybe 1/20 nights, or even 1/50")
  nightEvents: [
    '{name} left a snorkelwhip on the third flarbel. Nobody knows why.',
    'The radiator gurbled twelvely at the moon until dawn.',
    '{name} was found asleep in the wobsnark cupboard, humming to the mop.',
    'Something fliggered in the hallway. The doors were all still locked.',
    'A pigeon delivered half a glimbet to the window, then left in a huff.',
    '{name} counted every paperclip twice and got a different number of zorbs.',
  ],
};

/**
 * Payroll (Justin, 2026-12-02: "the player has to sign paychecks for the
 * monkeys at the end of ... the week", in Bananas; a report on every monkey's
 * week, "occasional random events that affect performance like illness, office
 * drama", and rare overachievers and underperformers). At the end of each game
 * week every monkey (not temps) is owed its pay: a typist baseShare of the
 * Bananas it earned that week, perRaise more for each raise; managers and staff
 * the typists' average pay. Each monkey's pay waits as one check, however many
 * weeks it covers, until the player signs it on the Payroll page. A check left
 * unsigned graceMinutes (game minutes) makes its monkey type lateMood slower;
 * time offline never counts (Justin: "there should never be any punishment for
 * time that passes when offline"). Hidden from the start: about 1 in 10
 * monkeys is an overachiever and 1 in 10 an underperformer (speed x
 * performers). Each week may bring events: a monkey out sick for a few days,
 * drama between two monkeys of a department (both slower that week), a party
 * in a department (all faster). Placeholders.
 */
export const payroll = {
  periodWeeks: 2, // paychecks (and the report) every two weeks (Justin, 2026-12-02)
  baseShare: 0.05,
  perRaise: 0.01, // 1% a raise (Justin, 2026-12-03; was 2% when raises came every 10 levels)
  graceMinutes: 7 * 1440, // a week (Justin, 2026-12-02)
  lateMood: -0.2,
  performers: { over: 1.25, under: 0.8, chance: 0.1 }, // chance of each
  sickChance: 0.04, // a monkey, each week
  sickDays: [1, 3],
  dramaChance: 0.15, // a department with 2+ typists, each week
  dramaMood: -0.1,
  partyChance: 0.1, // a department, each week
  partyMood: 0.1,
};

/**
 * Rent (Justin, 2026-12-02): "one week after paying the first monkey's
 * paycheck", a package from the landlord comes with a knock at the door: rent
 * was free until now as a favor to the player's benefactor, and from this month
 * on it is due every month (monthWeeks game weeks). Rent is a share of the
 * Bananas earned that month, baseShare plus perSquare for every square of the
 * office, up to maxShare, so a bigger office costs more without punishing
 * expansion. It waits in the Payroll store, one bill however many months.
 * Placeholders.
 */
export const rent = {
  monthWeeks: 4, // about 11 real hours
  letterAfterMinutes: 7 * 1440, // game minutes after the first paycheck is signed
  baseShare: 0.01,
  perSquare: 0.001,
  maxShare: 0.1,
  // Unpaid rent (Justin, 2026-12-02): a month's grace with two warnings, then the lights go off: the office map is dark
  // and can't be used until the rent is paid. Warnings at these shares of the month; time offline never counts.
  warnings: [0.5, 0.75],
  warningText: ['A note from the landlord: the rent is late. Please pay it soon.', 'A second note from the landlord, in red ink: pay the rent, or the lights go off.'],
  lightsOffText: 'The landlord turned the lights off. Pay the rent to turn them back on.',
  knock: 'A knock at the door. A package from the landlord, with a letter inside.',
  // Justin's: what the letter says (2026-12-02).
  letter: [
    'Dear tenant,',
    'Until now your rent has been free, as a favor to your benefactor.',
    'That favor ends this month. Rent is due at the end of this month, and at the end of every month after.',
    'The bigger your office, the bigger the rent.',
    '- The Landlord',
    "P.S. Here is a housewarming gift, maybe it will help perk you up when you're feeling down.",
  ],
  gift: 'plant', // the furniture kind in the landlord's package (Justin, 2026-12-02)
  giftHint: 'Your office. The plant is in your inventory: press [p] to put it out in the room under the cursor (arrows move it).',
};

/**
 * Accounting (Justin, 2026-12-03): a department that automates paying for
 * things: "paying monkey salary/signing checks, paying for rent, paying for
 * power, etc.". The R&D project dept-accounting opens it (Justin, 2026-12-04:
 * an early/mid game research unlock; state.accountingOpen). Once open it works like the
 * other staff departments (Justin, 2026-12-03: "accountant should get its own
 * room and hire like other staff departments"): its room is built on the
 * office map, and clerks are hired into it with a desk each, one for each
 * duty. Each duty needs one dedicated monkey (Justin:
 * "each function of the accounting department requires one dedicated
 * monkey"), its clerk, who pays that bill the moment it comes due, if there
 * are the Bananas. A clerk can pay less than the bill (its savings): its
 * accounting trait's discount, plus feelingDiscount x its feeling about
 * accounting (loves +0.2 -> 10% off; detests -0.4 -> pays 20% more), between
 * -maxDiscount and maxDiscount. `bill` is what the duty pays; power has no
 * bill yet, so its clerk waits. Placeholders.
 */
export const accounting = {
  id: 'accounting', // a clerk's department
  name: 'Accounting',
  duties: [
    { id: 'payroll', name: 'Payroll clerk', text: 'Signs every paycheck the moment it comes due.', bill: 'paychecks' },
    // Rent and power are one duty (Justin, 2026-12-05); no power bill yet.
    { id: 'billing', name: 'Billing clerk', text: 'Pays the rent and power bills the moment they come due.', bill: 'rent' },
    // Justin, 2026-12-03: "another position ... for banking": puts a share of every paycheck into the bank (bank.depositShare)
    // and lets the bank's interest be raised (bank.interestLevels). Works only once the Bank is open too.
    { id: 'banking', name: 'Banker', text: 'Puts a share of every paycheck into the bank, and can raise its interest.', bill: '' },
  ],
  feelingDiscount: 0.5,
  maxDiscount: 0.5,
};

/**
 * Accounting traits (Justin, 2026-12-03: "traits and preferences for
 * accounting ... some traits can do things like reduce the prices of things
 * that the accounts pay automatically"). Not in the usual draw (traits): a
 * monkey hired into Accounting will draw one of these instead, once
 * Accounting can be opened. `discount` (0.1 = pays 10% less) applies to its
 * duty's bill, or only to the duties listed in `duties`. Names and numbers
 * are placeholders.
 */
export const accountingTraits: Trait[] = [
  { id: 'pennypincher', name: 'Penny pincher', discount: 0.1, text: 'Pays 10% less on any bill it handles.' },
  { id: 'haggler', name: 'Haggler', discount: 0.2, duties: ['billing'], text: 'Talks the landlord down: pays 20% less rent.' },
  { id: 'softie', name: 'Softie', discount: -0.05, duties: ['payroll'], text: 'Rounds every paycheck up: pays 5% more in wages.' },
  { id: 'abacus', name: 'Abacus', discount: 0.05, text: 'Never misplaces a decimal: pays 5% less on any bill it handles.' },
  { id: 'fumbler', name: 'Fumbler', discount: -0.1, text: 'Drops the change: pays 10% more on any bill it handles.' },
];

/**
 * The Bank (Justin, 2026-12-03). Lore: outside the monkeys' world there is
 * real money, credits for now; the benefactor earns credits from the
 * monkeys' work but pays them in the monkeys' own currencies. PREPARED ONLY:
 * nothing opens it yet (state.bankOpen stays false until Justin picks the
 * unlock). At the bank any currency converts into credits at `rates` (that
 * many of it for one credit); credits buy any currency back at a loss
 * (Justin: "at a loss compared to converting other currencies into
 * credits"): a credit buys only buyBack of what it took to make one. Credits
 * will have other uses later. The bank and credits are a late-game addition
 * (Justin, 2026-12-03): rates will be balanced around late-game earnings once
 * that's settled. Rates are placeholders.
 */
export const bank = {
  name: 'Bank',
  credits: 'Credits',
  rates: { bananas: 1_000_000, words: 100, sentences: 10, lines: 1 },
  buyBack: 0.5,
  // Interest (Justin, 2026-12-03: "a very low level of interest to credits stored there"): credits grow by
  // interestPerDay each game day (a day is about 24 real minutes), compounding, offline too.
  interestPerDay: 0.0005,
  // The Banker (an accounting duty): with every paycheck signed, it puts depositShare of the check's amount
  // into the bank as credits (Bananas converted at the rate above). It can raise the interest: each level,
  // bought with credits, adds perLevel of the base rate, while a Banker works. A good Banker (its accounting
  // trait and feeling, as clerkDiscount) earns that much more interest on top.
  depositShare: 0.1,
  interestLevels: { perLevel: 0.25, cost: 1, costGrowth: 3 },
};

/**
 * A monkey's happiness (its department's, from furniture and feng shui, plus its own from
 * petting) makes it tire slower and rest faster: drain time x (1 + happiness),
 * break time / (1 + happiness). Petting (enter) makes the least happy typing
 * monkey a little happier; it's mostly for fun (Justin: "petting should have
 * very little effect on the gameplay"), so it adds little and wears off.
 */
/**
 * The home screen's LATELY feed (Justin, 2026-10-16: "longest recent word,
 * most recent sentence, and longest recent sentence"). "Lately" is the last
 * windowSeconds of typing time: a longer word or sentence replaces the one
 * shown, and so does any once it is older than that. Sentences keep at most
 * maxSentenceWords words, to keep saves small. The feed keeps the last
 * maxNews news items; the home screen shows as many of them as fit, and at
 * least latelyShown (in cli/screen.ts) however small the window.
 */
export const lately = { windowSeconds: 3600, maxSentenceWords: 100, maxNews: 12 };

export const petting = {
  happinessPerPet: 0.005,
  maxHappiness: 0.05, // petting adds at most +5% to a monkey's happiness
  fadePerMinute: 0.01, // and wears off this fast
};

/**
 * Folios: publishing one was the prestige reset (start over, bananas x
 * (1 + pages x bonusPerPage) for good, Folios multiplying each other).
 * Justin took the reset out on 2026-12-02; saves that published Folios keep
 * their bonus. Since 2026-12-03 (Justin) a finished play is published as a
 * Folio with no reset: the first opens Marketing, whose monkeys market them.
 */
export const folio = {
  bonusPerPage: 0.001, // +0.1% points a page (still read by save.ts for old saves)
};

/**
 * Achievements: no reward, just a record on the achievements page ([a]).
 * Each one unlocks when its measure (see achievementValue in logic.ts)
 * reaches `at`. Measures named word:XYZ count how often the monkeys spelled
 * XYZ; wearing:id counts monkeys wearing that hat. Secret ones show as
 * ??? until unlocked.
 */
export interface Achievement {
  id: string;
  name: string;
  text: string;
  stat: string;
  at: number;
  secret?: boolean;
  group?: string; // a group of achievements that opens with a major unlock (Justin, 2026-12-11): 'greek' or 'latin' once that language's first text turns up
}

export const achievements: Achievement[] = [
  // Every first.
  { id: 'first-word', name: 'Hello, world', text: 'Spell your first word', stat: 'wordsSpelled', at: 1 },
  { id: 'first-letter', name: 'Second letter', text: 'Buy a second letter', stat: 'lettersOwned', at: 2 },
  { id: 'first-combo', name: 'Combo', text: 'Spell two words in a row', stat: 'chain', at: 2 },
  { id: 'first-sentence', name: 'Full stop', text: 'Earn a Sentence from a long chain', stat: 'chainSentences', at: 1 },
  { id: 'first-line', name: 'To be...', text: 'Write your first line of a play', stat: 'linesWritten', at: 1 },
  { id: 'first-scene', name: 'Scene!', text: 'Finish a scene', stat: 'scenes', at: 1 },
  { id: 'first-act', name: 'Curtain call', text: 'Finish an act', stat: 'acts', at: 1 },
  { id: 'first-play', name: 'Exeunt', text: 'Finish a whole play', stat: 'plays', at: 1 },
  { id: 'first-hire', name: 'Company', text: 'Hire a second monkey', stat: 'monkeys', at: 2 },
  { id: 'first-name', name: "What's in a name?", text: 'Rename a monkey', stat: 'named', at: 1 },
  { id: 'first-manager', name: 'Middle management', text: 'Hire a manager', stat: 'managers', at: 1 },
  { id: 'first-researcher', name: 'Lab coats', text: 'Hire a researcher', stat: 'researchers', at: 1 },
  { id: 'first-hr', name: 'Monkey resources', text: 'Hire a Monkey Resources monkey', stat: 'hrStaff', at: 1 },
  { id: 'first-marketing', name: 'Now in paperback', text: 'Hire a marketing monkey', stat: 'marketers', at: 1 },
  { id: 'first-research', name: 'Eureka!', text: 'Finish a research project', stat: 'researched', at: 1 },
  { id: 'first-department', name: 'Expansion', text: 'Open a second department', stat: 'departments', at: 2 },
  { id: 'first-room', name: 'Room to breathe', text: 'Buy a new room', stat: 'rooms', at: 2 },
  { id: 'first-furniture', name: 'Interior design', text: 'Buy a piece of furniture', stat: 'furniture', at: 1 },
  { id: 'harmony', name: 'Harmony', text: 'Give a room perfect chi (feng shui)', stat: 'harmony', at: 1 },
  { id: 'first-hat', name: 'Hat trick', text: 'Give a monkey a hat', stat: 'hats', at: 1 },
  { id: 'first-dye', name: 'Dressed to the nines', text: 'Dye a hat', stat: 'dyed', at: 1 },
  { id: 'first-faster', name: 'Practice', text: 'Teach a monkey to type faster', stat: 'skill', at: 1 },
  { id: 'first-typewriter', name: 'Raise', text: 'Give a monkey a raise', stat: 'typewriter', at: 1 },
  { id: 'first-key', name: 'Shortcut', text: 'Get a typewriter key from R&D', stat: 'keys', at: 1 },
  { id: 'first-slot', name: 'Fill in the blank', text: 'Buy a word slot', stat: 'slots', at: 1 },
  { id: 'first-pet', name: 'Good monkey', text: 'Pet a monkey', stat: 'pets', at: 1 },
  { id: 'first-folio', name: 'First Folio', text: 'Publish a Folio', stat: 'folios', at: 1 },
  // Just for fun.
  { id: 'pets-100', name: 'Best friends', text: 'Pet the monkeys 100 times', stat: 'pets', at: 100 },
  { id: 'pets-1000', name: 'Pet project', text: 'Pet the monkeys 1,000 times', stat: 'pets', at: 1_000 },
  { id: 'pets-10000', name: 'Spoiled rotten', text: 'Pet the monkeys 10,000 times', stat: 'pets', at: 10_000 },
  { id: 'flip-won', name: 'Double or nothing', text: 'Win a coin flip', stat: 'flipsWon', at: 1 },
  { id: 'flip-lost', name: 'Bananas gone', text: 'Lose a coin flip', stat: 'flipsLost', at: 1 },
  { id: 'happiest', name: 'Over the moon', text: 'Pet a monkey until it can be no happier', stat: 'happiest', at: 1 },
  { id: 'chain-10', name: 'On a roll', text: 'Spell 10 words in a row', stat: 'chain', at: 10 },
  { id: 'word-8', name: 'Big words', text: 'Spell a word of 8 letters', stat: 'longestWord', at: 8 },
  { id: 'word-12', name: 'Sesquipedalian', text: 'Spell a word of 12 letters', stat: 'longestWord', at: 12 },
  { id: 'dictionary-100', name: 'Vocabulary', text: 'Spell 100 different words', stat: 'dictionary', at: 100 },
  { id: 'dictionary-1000', name: 'Lexicon', text: 'Spell 1,000 different words', stat: 'dictionary', at: 1_000 },
  { id: 'dictionary-10000', name: 'Walking dictionary', text: 'Spell 10,000 different words', stat: 'dictionary', at: 10_000 },
  { id: 'letters-1m', name: 'A million monkeys', text: 'Type a million letters', stat: 'lettersTyped', at: 1_000_000 },
  { id: 'pangram', name: 'Pangram', text: `Spell every letter you own in one chain (${pangram.minLetters}+ letters owned)`, stat: 'pangrams', at: 1, secret: true },
  { id: 'alphabet', name: 'A to Z', text: 'Own all 26 letters', stat: 'lettersOwned', at: 26 },
  { id: 'full-department', name: 'Full house', text: 'Fill a department with 3 monkeys', stat: 'biggestDepartment', at: 3 },
  { id: 'day-job', name: 'Day job', text: 'Keep the monkeys typing for 24 hours', stat: 'hoursTyping', at: 24 },
  { id: 'crown', name: 'Long live the king', text: 'Crown a monkey', stat: 'wearing:crown', at: 1 },
  { id: 'halo', name: 'Angelic', text: 'Give a monkey a halo', stat: 'wearing:halo', at: 1 },
  { id: 'hats-all', name: 'Mad hatter', text: 'Own 7 different kinds of hat', stat: 'hatKinds', at: 7 },
  { id: 'billion', name: 'Billionaire', text: 'Earn a billion Bananas', stat: 'points', at: 1e9 },
  { id: 'all-research', name: 'Peer reviewed', text: 'Finish every research project', stat: 'researched', at: research.projects.length },
  // Secrets: words the monkeys might stumble on.
  { id: 'word-monkey', name: 'Self-aware', text: 'The monkeys spelled MONKEY', stat: 'word:MONKEY', at: 1, secret: true },
  { id: 'word-banana', name: 'Snack break', text: 'The monkeys spelled BANANA', stat: 'word:BANANA', at: 1, secret: true },
  { id: 'word-hamlet', name: 'Prince of Denmark', text: 'The monkeys spelled HAMLET', stat: 'word:HAMLET', at: 1, secret: true },
  { id: 'word-bard', name: 'The Bard', text: 'The monkeys spelled BARD', stat: 'word:BARD', at: 1, secret: true },
  { id: 'word-typewriter', name: 'Know your tools', text: 'The monkeys spelled TYPEWRITER', stat: 'word:TYPEWRITER', at: 1, secret: true },
  { id: 'word-infinite', name: 'To infinity', text: 'The monkeys spelled INFINITE', stat: 'word:INFINITE', at: 1, secret: true },
  // Groups that open with a major unlock (Justin, 2026-12-11: "groups of achievements that unlock with different major game
  // unlocks ... many of these achievements can unlock greek letters"). Hidden until then; foreignLetterGifts give letters.
  // Greek (Justin, 2026-12-11: goals "the player could intentionally shoot for instead of completely random"; placeholders to change later).
  { id: 'greek-word', name: "It's all Greek", text: 'Spell your first Greek word', stat: 'foreign:greek:words', at: 1, group: 'greek' },
  { id: 'greek-line', name: 'Lost in translation', text: 'Write your first line of Greek', stat: 'foreign:greek:lines', at: 1, group: 'greek' },
  { id: 'greek-agora', name: 'Agora', text: "Furnish the Greek department's room with 3 pieces of furniture", stat: 'foreign:greek:furniture', at: 3, group: 'greek' },
  { id: 'greek-scribes', name: 'Scribes', text: 'Hire 2 typists into the Greek department', stat: 'foreign:greek:typists', at: 2, group: 'greek' },
  { id: 'greek-archon', name: 'Archon', text: 'Promote a manager in the Greek department', stat: 'foreign:greek:manager', at: 1, group: 'greek' },
  { id: 'greek-tutor', name: 'Tutor', text: 'Buy a Greek typist its first Training course', stat: 'foreign:greek:training', at: 1, group: 'greek' },
  { id: 'greek-stylus', name: 'Bronze stylus', text: 'Give a Greek typist a better typewriter', stat: 'foreign:greek:typewriter', at: 1, group: 'greek' },
  { id: 'greek-laurel', name: 'Laurel', text: 'Put a hat on every Greek typist', stat: 'foreign:greek:hats', at: 1, group: 'greek' },
  { id: 'greek-chapter', name: 'Chapter and verse', text: 'Finish a chapter of a Greek text', stat: 'foreign:greek:scenes', at: 1, group: 'greek' },
  { id: 'greek-scroll', name: 'The scroll, read', text: 'Finish all of Metaphysics I.4', stat: 'foreign:greek:scroll', at: 1, group: 'greek' },
  { id: 'greek-aristotle', name: 'Library of Aristotle', text: 'Buy De generatione et corruptione', stat: 'foreign:greek:generatione', at: 1, group: 'greek' },
  { id: 'greek-half', name: 'Halfway to omega', text: 'Know 12 Greek letters', stat: 'foreign:greek:letters', at: 12, group: 'greek' },
  { id: 'greek-all', name: 'Alpha to omega', text: 'Know every Greek letter', stat: 'foreign:greek:letters', at: 24, group: 'greek' },
  { id: 'latin-word', name: 'Lingua franca', text: 'Spell your first Latin word', stat: 'foreign:latin:words', at: 1, group: 'latin' },
  { id: 'latin-words-25', name: 'Veni, vidi', text: 'Spell 25 different Latin words', stat: 'foreign:latin:words', at: 25, group: 'latin' },
  { id: 'latin-words-100', name: 'Verbatim', text: 'Spell 100 different Latin words', stat: 'foreign:latin:words', at: 100, group: 'latin' },
  { id: 'latin-line', name: 'Ab initio', text: 'Write your first line of Latin', stat: 'foreign:latin:lines', at: 1, group: 'latin' },
  { id: 'latin-lines-25', name: "Cicero's scribes", text: 'Write 25 lines of Latin', stat: 'foreign:latin:lines', at: 25, group: 'latin' },
  { id: 'latin-half', name: 'Et cetera', text: 'Know 13 Latin letters', stat: 'foreign:latin:letters', at: 13, group: 'latin' },
  { id: 'latin-all', name: 'Alphabetum', text: 'Know every Latin letter', stat: 'foreign:latin:letters', at: 26, group: 'latin' },
];

/**
 * Hats, the only thing monkeys wear (Justin, 2026-10-14: hats are what
 * change how a monkey looks). Bought with Sentences in the Hats store for one
 * monkey at a time; a monkey keeps every hat it was given and wears one, and
 * changing hats is free. Each one of a kind costs costGrowth times the last,
 * across all monkeys. Hats come in price tiers, several hats to a tier, with
 * two absurdly expensive ones at the top. Effects, for the monkey wearing it:
 * points (its words and lines pay this much more), speed (types faster), drain
 * (tires slower), rest (breaks go faster), combo (its combo cap is this much
 * higher). The icon is the hat's ASCII character, worn on the monkey's icon
 * (#@ for a top hat). Numbers are placeholders.
 */
export interface Hat {
  description?: string; // what inspecting it shows
  id: string;
  name: string;
  icon: string; // one ASCII character, worn left of the monkey's face
  cost: number;
  costGrowth: number;
  points?: number;
  speed?: number;
  drain?: number;
  rest?: number;
  combo?: number;
  unlock?: Unlock; // sold only once these are finished
}

/** A monkey's face in its icon; a hat goes on its left. All icons are ASCII. */
export const monkeyIcon = '@';

export const hats: Hat[] = [
  { id: 'baseball', name: 'Baseball cap', icon: 'd', cost: 1_000, costGrowth: 2.5, drain: 0.1, description: 'Worn backwards, naturally.' },
  { id: 'beanie', name: 'Beanie', icon: 'n', cost: 1_000, costGrowth: 2.5, rest: 0.2, unlock: { scenes: 1 }, description: 'Warm ears, calm mind.' },
  { id: 'party', name: 'Party hat', icon: 'A', cost: 1_000, costGrowth: 2.5, speed: 0.05, unlock: { scenes: 3 }, description: "It is always someone's birthday somewhere." },
  { id: 'tophat', name: 'Top hat', icon: '#', cost: 20_000, costGrowth: 2.5, points: 0.15, unlock: { acts: 1 }, description: 'Very distinguished. Possibly borrowed from a magician.' },
  { id: 'cowboy', name: 'Cowboy hat', icon: '~', cost: 20_000, costGrowth: 2.5, drain: 0.25, unlock: { acts: 2 }, description: 'Yeehaw, but quietly: this is an office.' },
  { id: 'cap', name: 'Thinking cap', icon: '^', cost: 200_000, costGrowth: 4, combo: 1, unlock: { texts: 1 }, description: 'It whirs faintly while its wearer thinks.' },
  { id: 'crown', name: 'Crown', icon: 'W', cost: 10_000_000, costGrowth: 5, points: 0.25, speed: 0.25, unlock: { texts: 2 }, description: 'Heavy is the head that wears it. Heavier is the price.' },
  { id: 'halo', name: 'Halo', icon: 'o', cost: 10_000_000_000, costGrowth: 10, points: 0.5, speed: 0.5, drain: 0.5, unlock: { texts: 3 }, description: 'Nobody knows where it came from. It hums.' },
];

/**
 * Dyes for hats: any monkey's hat can be dyed one of these colours (ANSI
 * codes, so any terminal shows them), for Sentences: dye.cost x
 * dye.costGrowth per hat already dyed. Just for looks.
 */
export const hatColors = [
  { id: 'red', name: 'Red', ansi: 31 },
  { id: 'green', name: 'Green', ansi: 32 },
  { id: 'yellow', name: 'Yellow', ansi: 33 },
  { id: 'blue', name: 'Blue', ansi: 34 },
  { id: 'magenta', name: 'Magenta', ansi: 35 },
  { id: 'cyan', name: 'Cyan', ansi: 36 },
];
export const dye = { cost: 100, costGrowth: 1.5 }; // x per hat already dyed

export const departmentRules = {
  // Halved (Justin, 2026-10-20: too many departments with too many monkeys get cluttered); managers' upgrades were made bigger to make up for it.
  monkeysToOpen: [0, 5, 10, 15],
  maxTypists: 2, // typing monkeys per department, plus one manager (Justin, 2027-01-01: try 2 so each monkey matters more; was 5). Old saves keep any extra
};

/**
 * The sonnet department, opened last (after all three play genres). Verse
 * lines aren't sentences, so sonnets pay mostly in Lines: linesPerLine for
 * each new line written (no Sentences), a smaller points bonus (line word
 * points x words, not words squared), and finishing a sonnet pays
 * linesPerSonnetLine Lines per line in it instead of scene and act bonuses.
 */
export const sonnetRewards = {
  linesPerLine: 2,
  linesPerSonnetLine: 1,
};

/**
 * Manager monkeys: a department that has had minDepartmentMonkeys typists
 * opens its manager's chair for good (at most one manager per department),
 * hired new or promoted from its typists. A manager stops typing and
 * instead keeps its department aimed at the first unwritten line it can
 * spell with your letters: it pins that line and fills your word slots with
 * its words. If several departments have managers, the first department's
 * manager sets the word slots (there's one set of slots). Managers can be
 * upgraded with Sentences.
 */
export const managers = {
  minDepartmentMonkeys: 2, // = maxTypists: a full department opens its manager's chair (was 3 of 5)
  // One upgrade does it all (Justin, 2026-10-19: "combine the manager
  // upgrades", "make them cost sentences"): each adds bonusPerLevel to the
  // points of every monkey in the manager's department (x1.1, x1.2, ...),
  // sentencePerLevel to its Sentences base and speedPerLevel to its slot
  // speed. Upgrades are expensive, since one upgrades the whole department:
  // the n-th costs bananasPerMonkey Bananas per monkey in the department
  // x upgradeCostGrowth^(n-1) (Justin, 2026-12-15: Bananas, not Sentences, since Sentences dry up once the
  // alphabet is full and left the word slots out of reach for good). Placeholders.
  bonusPerLevel: 0.25, // x2.5 (Justin, 2026-10-20: with half-size departments, make manager upgrades more lucrative)
  // Sentences (Justin, 2026-10-18): a manager multiplies the Sentences its
  // department's chains pay, like the word combo: x1 plus sentencePerLevel for
  // each upgrade as its base, then +sentenceGood for each chain holding a
  // grammatical sentence (see grammar.ts) and -sentenceBad for each without
  // one, never below the base. Placeholders.
  sentencePerLevel: 0.25,
  sentenceGood: 0.2,
  sentenceBad: 0.1,
  bananasPerMonkey: 1_000_000,
  // Justin 2026-12-15: the first text after about a week. Sim seed 1 (bot, no player): x1.5 38h, x1.6 ~60h,
  // x1.65 92h, x1.7 125h, x1.8 well past 200h, x2 stalls (the last, longest lines need ~14 slots, level 40).
  upgradeCostGrowth: 1.75,
  // Managers change their department's word slots one at a time, one change
  // every secondsPerSlot seconds divided by their speed (Justin, 2026-10-16:
  // "they should change the slots one at a time with a certain delay in
  // between each change"). Speed is x1, plus speedPerLevel for each upgrade,
  // plus its office's furniture and feng shui (managerOffice). Placeholders.
  secondsPerSlot: 30,
  speedPerLevel: 0.5,
  // One upgrade, the Manager level (Justin, 2026-12-04: "one upgrade that did both the bonus and the word
  // slot, but the word slots came every few levels spread out"): a typing manager gets its first word slot
  // at level 1, then one more every slotEvery levels, up to wordSlots.maxSlots. Staff managers' levels add
  // a perk every slotEvery levels the same way (see staffManagers).
  slotEvery: 3,
  // Managers tire like typists (Justin, 2026-12-04): a worn-out manager's level bonus falls to tiredBonus of
  // itself, and a typing manager's slot changes slow down as a typist's typing does (energy.maxSlowdown).
  tiredBonus: 0.5,
};

/**
 * Managers of staff departments (Justin, 2026-12-04): R&D, Monkey Resources,
 * Marketing and Codebreaking each take one manager on top of their workers,
 * promoted from its own Senior workers like a typing manager (tier 2). It
 * keeps its desk in the department's room. Its Manager level (Bananas, as a
 * typing manager's) raises its department's work by perLevel each level, and
 * every managers.slotEvery levels gives a perk: R&D one more project in its
 * queue, Monkey Resources one more candidate, Marketing one more published
 * play it markets itself, Codebreaking one more character of a lock worked
 * out. Its bonus fades as it tires (managers.tiredBonus). Accounting has no
 * manager for now (Justin, 2026-12-05). Placeholders.
 */
export const staffManagers = {
  departments: ['research', 'hr', 'marketing', 'codebreaking'],
  minWorkers: 2, // workers a staff department needs before one can be promoted (= maxStaff, Justin 2027-01-01; was 3 of 4)
  perLevel: { research: 0.1, hr: 0.01, marketing: 0.1, codebreaking: 0.1 } as Record<string, number>, // research speed, happiness, royalties, tries
  bananasPerMonkey: 1_000_000, // Manager level price, as typing managers' (managers.bananasPerMonkey, upgradeCostGrowth)
};

/** Letters per typewriter line until a front end sets its own (the terminal sets it to reach the screen's edge). */
export const lineWidth = 60;

/**
 * Word slots, a manager upgrade bought with Lines (Justin, 2026-12-02: slots
 * unlock with a department's manager, as one of its upgrade options; before,
 * the player bought and set them once they owned 13 letters). Each slot
 * locks one position in a chain (1st word, 2nd word, ...) to a word, which
 * the department's manager sets to its line's words. A demoted manager's
 * slots go with its upgrades.
 * Each department has its own slots, up to maxSlots (the longest play line
 * has 14 words, so every line can be slotted); a department's n-th slot
 * costs baseCost x costGrowth^(n-1) Lines, rounded up. Prices stay below the
 * Lines that the lines a department can slot pay (2026-10-14 balance pass):
 * doubling prices left the slot ladder waiting on lines too long to write.
 */
export const wordSlots = {
  baseCost: 1,
  costGrowth: 1.5, // 1, 2, 3, 4, 6, 8, 12, 18, 26, 39, 58, 87, 130, 195
  maxSlots: 14,
};

/** How many play lines can be pinned to the home screen. */
export const maxPinnedLines = 5;

/** Longest name a player can give a monkey. */
export const maxMonkeyNameLength = 12;

/**
 * Names new monkeys get on their own (Justin, 2026-10-14: "automatically name
 * all the monkeys random names... famous monkeys or monkey inspired names").
 * Each fits maxMonkeyNameLength; players can still rename any monkey.
 */
export const monkeyNames = [
  'Wukong', 'George', 'King Kong', 'Donkey Kong', 'Diddy Kong', 'Dixie Kong', 'Cranky Kong', 'Funky Kong', 'Tiny Kong',
  'Caesar', 'Cornelius', 'Zira', 'Koba', 'Maurice', 'Rafiki', 'Abu', 'Marcel', 'Bubbles', 'Clyde', 'Cheeta',
  'Mojo Jojo', 'Hanuman', 'Koko', 'Kanzi', 'Harambe', 'Ham', 'Enos', 'Able', 'Baker', 'Albert',
  'Nim Chimpsky', 'Bonzo', 'Magilla', 'Grape Ape', 'Mighty Joe', 'Momo', 'Jack', 'Kiki', 'Darwin', 'Judy',
  'Boots', 'Spike', 'Pippi', 'Bobo', 'Lancelot', 'Tarzan', 'Kong', 'Chim-Chim', 'Iago', 'Mr Teeny',
];

/**
 * Parody names (Justin, 2026-10-15: "king kong could be bing bong... sometimes
 * it can be the real name sometimes... a semi-rhyming or sorta similar
 * sounding parody"): a new monkey gets a parody of one of monkeyNames with
 * this chance, and always once every real name is taken. A parody swaps the
 * sounds before the first vowel of every word for one of `onsets` (Kong ->
 * Bong, Abu -> Babu); words with no vowel, like Mr, stay.
 */
export const parodyNames = {
  chance: 0.3,
  onsets: ['B', 'D', 'F', 'G', 'H', 'J', 'L', 'M', 'N', 'P', 'R', 'S', 'T', 'W', 'Z', 'Bl', 'Br', 'Ch', 'Fl', 'Gr', 'Sh', 'Sn', 'Sp', 'Wh'],
};

/**
 * How a typist's energy shows on the home screen: green above `green` percent,
 * yellow above `yellow`, red at or below it, and Resting (blue) on a break.
 */
export const energyColors = { green: 80, yellow: 20 };

// Offline progress is capped so a long absence doesn't break balance.
export const maxOfflineSeconds = 8 * 60 * 60;

// Offline time is simulated letter by letter up to this many letters; beyond
// that, the rest is estimated from the simulated part so loading stays quick.
export const maxOfflineLetters = 200_000;

/**
 * At most this many letters a second are simulated one by one while playing,
 * shared across all monkeys. Faster typing than that is credited by scaling
 * up the points and words of the letters that were simulated (as offline
 * progress does), so huge speeds don't slow the game down.
 */
export const maxSimulatedLettersPerSecond = 4000;

/**
 * Tutorial tips (Justin, 2026-12-15: "major unlocks can have a popup with a
 * short explanation"; playtesters didn't find the office or monkey screens,
 * or that rooms move and doors and hallways can be built). Each shows once,
 * the first time its moment comes (see noteTips in logic.ts), in this order
 * of priority. `page`: [enter] goes there. Real instructions, not story.
 */
export const tips: { id: string; title: string; text: string[]; page?: 'office' | 'monkeys' | 'research' | 'texts' | 'company' | 'shop' }[] = [
  {
    id: 'office',
    title: 'Your office',
    text: [
      'Every monkey needs a desk, and desks need floor space. The Office page ([o], or [tab]) shows the map: your rooms, who sits where, and the furniture.',
      'On the map you can build rooms [r], grow a room a square at a time [x], move a room [m], put in doors [d] and hallways [h], and buy furniture [f]. Furniture makes monkeys happier and less tired. [/] lists every key.',
    ],
    page: 'office',
  },
  {
    id: 'monkeys',
    title: 'Your monkeys',
    text: [
      'The Monkeys page ([m], or [tab]) lists everyone with their job, pay, stats and hat. Choose one and press [enter] to rename it, move it, give it a hat or promote it.',
      'Faster typing, raises and training are in the shop\'s Upgrades store.',
    ],
    page: 'monkeys',
  },
  {
    id: 'manager',
    title: 'A manager',
    text: [
      'The Typing Department can have a manager now. Promote a Senior typist (Staff store) once there is a manager\'s office for it on the office map.',
      'A manager picks a line within reach and steers its typists toward it with word slots, and its levels raise everyone\'s pay.',
    ],
  },
  {
    id: 'lab',
    title: 'Research and Development',
    text: [
      'You can build an R&D lab on the office map ([o], then [r]). Researchers work on projects that open new departments and improve the office.',
      'Projects only move while researchers are at work: hire them in the Staff store. The Research page ([tab]) lists the projects.',
    ],
    page: 'office',
  },
  {
    id: 'hr',
    title: 'Monkey Resources',
    text: [
      'A Monkey Resources Department can be built. Its staff find better candidates to hire, show their stats and traits, and bargain prices down.',
      'It works only with monkeys in it.',
    ],
  },
  {
    id: 'accounting',
    title: 'Accounting',
    text: ['An Accounting Department can be built. Its clerks pay the paychecks and the rent for you, at a discount, so nothing waits on you to sign it.'],
  },
  {
    id: 'marketing',
    title: 'Marketing',
    text: ['A Marketing Department can be built. Marketers market the plays you have published as Folios and earn royalties in credits, the real-world money the Bank deals in.'],
  },
  {
    id: 'codebreaking',
    title: 'Codebreaking',
    text: ['A Codebreaking Department can be built. Its codebreakers work on one thing at a time: a locked safe, a telegram, a paid message or a foreign alphabet. Choose their focus in the Staff store.'],
  },
  {
    id: 'library',
    title: 'The Library',
    text: ['A Library can be built. It shelves every finished text, and full galleries raise your earnings. Every office shares one Library.'],
  },
  {
    id: 'goal',
    title: 'A finished text',
    text: ['The Typing Department finished its text. Choose its next goal on the Texts page ([tab]): open a text you own and choose "Make it the goal" in its shop ([space]). New texts cost Lines.'],
    page: 'texts',
  },
  {
    id: 'bank',
    title: 'The Bank and new branches',
    text: [
      'The office can run itself now. Promote a manager to regional manager on the Company page ([tab]): it hires, promotes and upgrades on its own.',
      'With a regional manager and enough credits from the Bank, you can open a new branch to type another text. Your manager takes it over, and another manager takes its place here.',
    ],
    page: 'company',
  },
];
